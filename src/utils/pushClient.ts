import { registerAppServiceWorker } from '../hooks/usePWAInstall';
import { supabase } from '../lib/supabase';
import type {
  HabitFrequency,
  HabitItem,
  NotificationCategories,
  PlannerTask,
  ReminderSourceType,
  RoutineTask,
} from '../types/daybb';
import { ptBedtimeToHHMM } from './notifications';

const PUSH_AUTH_KEY = 'daybb_push_auth_v1';
const IDB_NAME = 'daybb_push_db';
const IDB_VERSION = 1;
const IDB_STORE_AUTH = 'auth';
const IDB_STORE_QUEUE = 'pending_actions';

export const DEFAULT_NOTIFICATION_CATEGORIES: NotificationCategories = {
  routine: true,
  task: true,
  habit: true,
  bedtime: true,
};

export type DevicePlatform = 'ios' | 'android' | 'desktop' | 'unknown';

export interface PushAuthCredentials {
  subscriptionId: string;
  deviceToken: string;
}

export interface PendingBackgroundAction {
  type: 'complete';
  taskId: string;
  sourceType: ReminderSourceType;
  createdAt?: string;
}

export interface ServerReminder {
  id: string;
  sourceType: ReminderSourceType;
  title: string;
  description: string;
  emoji: string;
  reminderTime?: string;
  targetDate?: string;
  frequency?: HabitFrequency;
  enabled: boolean;
  completed: boolean;
  snoozeUntilIso?: string | null;
  recurrence: 'daily';
  updatedAt: string;
}

export interface PushServerStatus {
  vapidConfigured: boolean;
  keySource: 'env' | 'missing';
  vapidConfigError: string | null;
  storageType: string;
  storageReady: boolean;
  supabaseConfigured?: boolean;
  serviceRoleConfigured?: boolean;
  schedulerActive: boolean;
  schedulerIntervalSec: number;
  cronProtected: boolean;
  totalSubscriptions: number;
  totalActiveReminders: number;
  lastDispatchAt: string | null;
  serverTimeUtc: string;
}

export interface PushCompatibility {
  platform: DevicePlatform;
  isIOS: boolean;
  iosVersion: number | null;
  isStandalone: boolean;
  hasNotificationApi: boolean;
  hasServiceWorker: boolean;
  hasPushManager: boolean;
  supported: boolean;
  needsIOSInstall: boolean;
  reason?: string;
}

export interface PushSyncResult {
  ok: boolean;
  code?:
    | 'synced'
    | 'permission-needed'
    | 'denied'
    | 'needs-ios-install'
    | 'unsupported'
    | 'server-unconfigured'
    | 'error';
  message?: string;
  reminders?: ServerReminder[];
  lastPushAt?: string | null;
  lastError?: string | null;
  linkedToAccount?: boolean;
}

function openPushDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE_AUTH)) {
          db.createObjectStore(IDB_STORE_AUTH);
        }
        if (!db.objectStoreNames.contains(IDB_STORE_QUEUE)) {
          db.createObjectStore(IDB_STORE_QUEUE, { keyPath: 'id', autoIncrement: true });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function mirrorAuthToIndexedDb(creds: PushAuthCredentials | null): Promise<void> {
  const db = await openPushDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_AUTH, 'readwrite');
      const store = tx.objectStore(IDB_STORE_AUTH);
      if (creds) store.put(creds, 'device');
      else store.delete('device');
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/**
 * Drains background notification actions (e.g. "Concluir" tapped while app was closed)
 * so localStorage state stays in sync before the next push schedule upload.
 */
export async function drainPendingBackgroundActions(): Promise<PendingBackgroundAction[]> {
  const db = await openPushDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_QUEUE, 'readwrite');
      const store = tx.objectStore(IDB_STORE_QUEUE);
      const getAllReq = store.getAll();
      getAllReq.onsuccess = () => {
        const items = (getAllReq.result ?? []) as PendingBackgroundAction[];
        if (items.length > 0) {
          store.clear();
        }
        resolve(items);
      };
      getAllReq.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

function loadPushAuth(): PushAuthCredentials | null {
  try {
    const raw = window.localStorage.getItem(PUSH_AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PushAuthCredentials>;
    if (
      typeof parsed.subscriptionId === 'string' &&
      parsed.subscriptionId.length >= 16 &&
      typeof parsed.deviceToken === 'string' &&
      parsed.deviceToken.length >= 16
    ) {
      return {
        subscriptionId: parsed.subscriptionId,
        deviceToken: parsed.deviceToken,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function savePushAuth(creds: PushAuthCredentials): void {
  try {
    window.localStorage.setItem(PUSH_AUTH_KEY, JSON.stringify(creds));
  } catch {
    // Ignore storage quota errors
  }
  void mirrorAuthToIndexedDb(creds);
}

function clearPushAuth(): void {
  try {
    window.localStorage.removeItem(PUSH_AUTH_KEY);
  } catch {
    // Ignore
  }
  void mirrorAuthToIndexedDb(null);
}

async function getSupabaseBearerHeader(): Promise<Record<string, string>> {
  if (!supabase) return {};
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

async function authHeaders(extra?: Record<string, string>): Promise<Record<string, string>> {
  const creds = loadPushAuth();
  const bearer = await getSupabaseBearerHeader();
  return {
    'Content-Type': 'application/json',
    ...bearer,
    ...(creds
      ? {
          'x-daybb-device-id': creds.subscriptionId,
          'x-daybb-device-token': creds.deviceToken,
        }
      : {}),
    ...extra,
  };
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function detectPushCompatibility(): PushCompatibility {
  if (typeof window === 'undefined') {
    return {
      platform: 'unknown',
      isIOS: false,
      iosVersion: null,
      isStandalone: false,
      hasNotificationApi: false,
      hasServiceWorker: false,
      hasPushManager: false,
      supported: false,
      needsIOSInstall: false,
    };
  }

  const ua = window.navigator.userAgent || '';
  const uaLower = ua.toLowerCase();
  const isIOS = /iphone|ipad|ipod/.test(uaLower);
  const isAndroid = /android/.test(uaLower);
  const platform: DevicePlatform = isIOS ? 'ios' : isAndroid ? 'android' : 'desktop';

  let iosVersion: number | null = null;
  if (isIOS) {
    const match = /OS (\d+)[_.](\d+)/i.exec(ua);
    if (match) {
      iosVersion = parseFloat(`${match[1]}.${match[2]}`);
    }
  }

  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;

  const hasNotificationApi = 'Notification' in window;
  const hasServiceWorker = 'serviceWorker' in navigator;
  const hasPushManager = 'PushManager' in window;

  if (isIOS && !isStandalone) {
    return {
      platform,
      isIOS,
      iosVersion,
      isStandalone,
      hasNotificationApi,
      hasServiceWorker,
      hasPushManager,
      supported: false,
      needsIOSInstall: true,
      reason:
        iosVersion !== null && iosVersion < 16.4
          ? 'No iPhone, notificações Push exigem iOS 16.4 ou superior.'
          : 'No iPhone/iPad, adicione o DAYBB à Tela de Início para receber Push com o app fechado.',
    };
  }

  if (isIOS && iosVersion !== null && iosVersion < 16.4) {
    return {
      platform,
      isIOS,
      iosVersion,
      isStandalone,
      hasNotificationApi,
      hasServiceWorker,
      hasPushManager,
      supported: false,
      needsIOSInstall: false,
      reason: 'Atualize para o iOS 16.4 ou superior para usar notificações Push.',
    };
  }

  const supported = hasNotificationApi && hasServiceWorker && hasPushManager;
  return {
    platform,
    isIOS,
    iosVersion,
    isStandalone,
    hasNotificationApi,
    hasServiceWorker,
    hasPushManager,
    supported,
    needsIOSInstall: false,
    reason: supported
      ? undefined
      : 'Este navegador não oferece suporte completo a notificações Push em segundo plano.',
  };
}

/**
 * Reuses the single centralized Service Worker registration in usePWAInstall.ts.
 */
export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  return registerAppServiceWorker();
}

export async function fetchPushServerStatus(): Promise<PushServerStatus | null> {
  try {
    const res = await fetch('/api/push/status');
    if (!res.ok) return null;
    return (await res.json()) as PushServerStatus;
  } catch {
    return null;
  }
}

export interface UnifiedReminderPayload {
  id: string;
  sourceType: ReminderSourceType;
  title: string;
  description: string;
  emoji: string;
  reminderTime?: string;
  targetDate?: string;
  frequency?: HabitFrequency;
  enabled: boolean;
  completed: boolean;
}

const PRIORITY_EMOJI: Record<PlannerTask['priority'], string> = {
  alta: '🔥',
  media: '📝',
  baixa: '🌿',
};

/**
 * Unifies Routine trail tasks, PlannerTasks (with date & time), HabitItems (with time & weekday frequency),
 * and Bedtime wind-down into a single list synced to `daybb_push_reminders`, respecting category toggles.
 */
export function buildUnifiedReminders(params: {
  routineTasks: RoutineTask[];
  plannerTasks: PlannerTask[];
  habits: HabitItem[];
  todayKey: string;
  bedtime?: string;
  categories?: NotificationCategories;
}): UnifiedReminderPayload[] {
  const cats = params.categories ?? DEFAULT_NOTIFICATION_CATEGORIES;
  const list: UnifiedReminderPayload[] = [];

  for (const t of params.routineTasks) {
    if (!t.reminderTime) continue;
    list.push({
      id: t.id,
      sourceType: 'routine',
      title: t.title,
      description: t.description,
      emoji: t.emoji,
      reminderTime: t.reminderTime,
      enabled: cats.routine && (t.reminderEnabled ?? true),
      completed: t.completed,
    });
  }

  for (const task of params.plannerTasks) {
    if (!task.time) continue;
    // Skip past-date tasks so we don't bloat the server reminder table
    if (task.date < params.todayKey) continue;
    list.push({
      id: task.id,
      sourceType: 'task',
      title: task.title,
      description: task.description || 'Lembrete da sua tarefa agendada.',
      emoji: PRIORITY_EMOJI[task.priority] ?? '📝',
      reminderTime: task.time,
      targetDate: task.date,
      enabled: cats.task && (task.reminderEnabled ?? true),
      completed: task.completed,
    });
  }

  for (const habit of params.habits) {
    if (!habit.scheduledTime) continue;
    const freqLabel =
      habit.frequency === 'dias-uteis'
        ? 'Dias úteis'
        : habit.frequency === 'fds'
        ? 'Fim de semana'
        : 'Diário';
    list.push({
      id: habit.id,
      sourceType: 'habit',
      title: habit.title,
      description: `Hábito ${freqLabel.toLowerCase()} · Que tal concluir agora?`,
      emoji: habit.emoji || '✨',
      reminderTime: habit.scheduledTime,
      frequency: habit.frequency,
      enabled: cats.habit && (habit.reminderEnabled ?? true),
      completed: habit.completedDates.includes(params.todayKey),
    });
  }

  if (params.bedtime) {
    const bedHHMM = params.bedtime.includes(':')
      ? params.bedtime
      : ptBedtimeToHHMM(params.bedtime);
    list.push({
      id: 'daybb-bedtime',
      sourceType: 'bedtime',
      title: 'Hora de descansar',
      description: 'Deixe o celular de lado para dormir mais leve e acordar bem.',
      emoji: '🌙',
      reminderTime: bedHHMM,
      enabled: cats.bedtime,
      completed: false,
    });
  }

  return list;
}

export async function ensurePushSubscription(): Promise<{
  subscription: PushSubscription | null;
  code?: PushSyncResult['code'];
  message?: string;
}> {
  const compat = detectPushCompatibility();
  if (compat.needsIOSInstall) {
    return { subscription: null, code: 'needs-ios-install', message: compat.reason };
  }
  if (!compat.supported) {
    return { subscription: null, code: 'unsupported', message: compat.reason };
  }
  if (Notification.permission === 'denied') {
    return {
      subscription: null,
      code: 'denied',
      message: 'Permissão bloqueada nas configurações do navegador ou celular.',
    };
  }
  if (Notification.permission !== 'granted') {
    return {
      subscription: null,
      code: 'permission-needed',
      message: 'Ative a permissão de notificações para inscrever este aparelho.',
    };
  }

  try {
    const reg = (await registerServiceWorker()) ?? (await navigator.serviceWorker.ready);
    const keyRes = await fetch('/api/push/public-key');
    if (keyRes.status === 503) {
      return {
        subscription: null,
        code: 'server-unconfigured',
        message: 'As chaves VAPID ainda não estão disponíveis no servidor.',
      };
    }
    if (!keyRes.ok) {
      return { subscription: null, code: 'error', message: 'Falha ao obter chave pública VAPID.' };
    }
    const { publicKey } = (await keyRes.json()) as { publicKey?: string };
    if (!publicKey) {
      return {
        subscription: null,
        code: 'server-unconfigured',
        message: 'Chave pública VAPID ausente no servidor.',
      };
    }

    const existing = await reg.pushManager.getSubscription();
    if (existing) {
      return { subscription: existing };
    }

    const created = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
    return { subscription: created };
  } catch (err) {
    return {
      subscription: null,
      code: 'error',
      message:
        err instanceof Error
          ? err.message
          : 'Não foi possível inscrever este dispositivo para Push.',
    };
  }
}

export interface SyncSchedulePayload {
  reminders: UnifiedReminderPayload[];
  sleepModeEnabled: boolean;
  bedtime: string;
  notificationsEnabled: boolean;
  forceResubscribe?: boolean;
}

export async function subscribeAndSyncDevice(
  payload: SyncSchedulePayload
): Promise<PushSyncResult> {
  const compat = detectPushCompatibility();
  const subResult = await ensurePushSubscription();
  if (!subResult.subscription) {
    return {
      ok: false,
      code: subResult.code ?? 'error',
      message: subResult.message,
    };
  }

  try {
    const subscription = subResult.subscription;
    const creds = loadPushAuth();
    const bearer = await getSupabaseBearerHeader();
    const res = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...bearer,
        ...(creds && !payload.forceResubscribe
          ? { 'x-daybb-device-token': creds.deviceToken }
          : {}),
      },
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        platform: compat.platform,
        tzOffsetMinutes: new Date().getTimezoneOffset(),
        notificationsEnabled: payload.notificationsEnabled,
        sleepModeEnabled: payload.sleepModeEnabled,
        bedtime: payload.bedtime,
        reminders: payload.reminders,
      }),
    });

    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as { error?: string };
      return {
        ok: false,
        code: res.status === 503 ? 'server-unconfigured' : 'error',
        message: errBody.error ?? 'Falha ao salvar inscrição no servidor.',
      };
    }

    const data = (await res.json()) as {
      ok?: boolean;
      subscriptionId?: string;
      deviceToken?: string;
      linkedToAccount?: boolean;
    };
    if (data.subscriptionId && data.deviceToken) {
      savePushAuth({
        subscriptionId: data.subscriptionId,
        deviceToken: data.deviceToken,
      });
    }

    const list = await fetchServerReminders();
    return {
      ok: true,
      code: 'synced',
      linkedToAccount: data.linkedToAccount,
      reminders: list?.reminders,
      lastPushAt: list?.lastPushAt,
      lastError: list?.lastError,
    };
  } catch {
    return {
      ok: false,
      code: 'error',
      message: 'Erro de conexão ao registrar o dispositivo no servidor.',
    };
  }
}

export async function syncScheduleWithServer(
  payload: SyncSchedulePayload
): Promise<PushSyncResult> {
  const creds = loadPushAuth();
  if (!creds) {
    return subscribeAndSyncDevice(payload);
  }
  // Ensure IndexedDB always mirrors active credentials for Service Worker background actions
  void mirrorAuthToIndexedDb(creds);

  const compat = detectPushCompatibility();
  const subResult = await ensurePushSubscription();
  if (!subResult.subscription) {
    return {
      ok: false,
      code: subResult.code ?? 'error',
      message: subResult.message,
    };
  }

  try {
    const res = await fetch('/api/push/sync', {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify({
        subscription: subResult.subscription.toJSON(),
        platform: compat.platform,
        tzOffsetMinutes: new Date().getTimezoneOffset(),
        notificationsEnabled: payload.notificationsEnabled,
        sleepModeEnabled: payload.sleepModeEnabled,
        bedtime: payload.bedtime,
        reminders: payload.reminders,
      }),
    });

    if (res.status === 401) {
      clearPushAuth();
      return subscribeAndSyncDevice({ ...payload, forceResubscribe: true });
    }

    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as { error?: string };
      return {
        ok: false,
        code: res.status === 503 ? 'server-unconfigured' : 'error',
        message: errBody.error ?? 'Falha ao sincronizar horários no servidor.',
      };
    }

    const data = (await res.json()) as {
      subscriptionId?: string;
      deviceToken?: string;
      linkedToAccount?: boolean;
      reminders?: ServerReminder[];
      lastPushAt?: string | null;
      lastError?: string | null;
    };
    if (data.subscriptionId && data.deviceToken) {
      savePushAuth({
        subscriptionId: data.subscriptionId,
        deviceToken: data.deviceToken,
      });
    }

    return {
      ok: true,
      code: 'synced',
      linkedToAccount: data.linkedToAccount,
      reminders: data.reminders,
      lastPushAt: data.lastPushAt,
      lastError: data.lastError,
    };
  } catch {
    return {
      ok: false,
      code: 'error',
      message: 'Sem conexão com o servidor para sincronizar lembretes.',
    };
  }
}

export async function fetchServerReminders(): Promise<{
  reminders: ServerReminder[];
  lastPushAt: string | null;
  lastError: string | null;
} | null> {
  const creds = loadPushAuth();
  if (!creds) return null;
  try {
    const res = await fetch('/api/push/reminders', {
      method: 'GET',
      headers: await authHeaders(),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      reminders?: ServerReminder[];
      lastPushAt?: string | null;
      lastError?: string | null;
    };
    return {
      reminders: data.reminders ?? [],
      lastPushAt: data.lastPushAt ?? null,
      lastError: data.lastError ?? null,
    };
  } catch {
    return null;
  }
}

export async function updateServerReminder(
  id: string,
  patch: {
    sourceType?: ReminderSourceType;
    title?: string;
    description?: string;
    emoji?: string;
    reminderTime?: string | null;
    targetDate?: string | null;
    frequency?: HabitFrequency | null;
    enabled?: boolean;
    completed?: boolean;
    clearSnooze?: boolean;
  }
): Promise<boolean> {
  if (!loadPushAuth()) return false;
  try {
    const res = await fetch(`/api/push/reminders/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: await authHeaders(),
      body: JSON.stringify(patch),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function snoozeServerReminder(
  id: string,
  minutes = 5
): Promise<{ ok: boolean; snoozeUntilIso?: string; error?: string }> {
  if (!loadPushAuth()) {
    return { ok: false, error: 'Dispositivo ainda não inscrito para Push no servidor.' };
  }
  try {
    const res = await fetch(`/api/push/reminders/${encodeURIComponent(id)}/snooze`, {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify({ minutes }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      snoozeUntilIso?: string;
      error?: string;
    };
    if (!res.ok) return { ok: false, error: data.error ?? 'Não foi possível adiar o lembrete.' };
    return { ok: Boolean(data.ok), snoozeUntilIso: data.snoozeUntilIso };
  } catch {
    return { ok: false, error: 'Erro de rede ao adiar o lembrete.' };
  }
}

export async function deleteServerReminder(id: string): Promise<boolean> {
  if (!loadPushAuth()) return false;
  try {
    const res = await fetch(`/api/push/reminders/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: await authHeaders(),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function sendServerTestPush(opts?: {
  title?: string;
  body?: string;
  taskId?: string;
  sourceType?: ReminderSourceType;
  emoji?: string;
}): Promise<{ ok: boolean; error?: string; statusCode?: number }> {
  const subResult = await ensurePushSubscription();
  if (!subResult.subscription) {
    return {
      ok: false,
      error: subResult.message ?? 'Ative e permita as notificações primeiro.',
    };
  }

  try {
    const res = await fetch('/api/push/test', {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify({
        subscription: subResult.subscription.toJSON(),
        title: opts?.title,
        body: opts?.body,
        taskId: opts?.taskId,
        sourceType: opts?.sourceType ?? 'routine',
        emoji: opts?.emoji,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
      statusCode?: number;
      expired?: boolean;
    };
    if (data.expired) {
      clearPushAuth();
    }
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        statusCode: res.status,
        error: data.error ?? 'O servidor de Push não conseguiu entregar o aviso.',
      };
    }
    return { ok: true, statusCode: data.statusCode };
  } catch {
    return {
      ok: false,
      error: 'Erro de conexão ao disparar notificação Push real.',
    };
  }
}

export async function unsubscribePush(): Promise<void> {
  try {
    if (loadPushAuth()) {
      await fetch('/api/push/unsubscribe', {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify({}),
      }).catch(() => {});
    }
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      if (existing) {
        await existing.unsubscribe();
      }
    }
  } catch {
    // Ignore silently
  } finally {
    clearPushAuth();
  }
}

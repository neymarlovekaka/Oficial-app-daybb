import crypto from 'crypto';
import * as webpush from 'web-push';
import type { PushSubscription } from 'web-push';
import {
  getPushRepository,
  getSupabaseConfigStatus,
  verifySupabaseAccessToken,
} from './pushRepository.js';
import {
  hashSubscriptionEndpoint,
  verifyDeviceToken,
  type DevicePlatform,
  type HabitFrequency,
  type PersistentReminder,
  type ReminderSourceType,
  type StoredDeviceRecord,
} from './pushStore.js';

export const SCHEDULER_INTERVAL_MS = 20_000;
const MAX_SUBSCRIPTIONS = 2500;
const MAX_REMINDERS_PER_DEVICE = 120;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const IS_PROD = process.env.NODE_ENV === 'production';

// Configure VAPID strictly from environment Secrets — never hardcode or expose the private key.
const envPublic = process.env.VAPID_PUBLIC_KEY?.trim() || '';
const envPrivate = process.env.VAPID_PRIVATE_KEY?.trim() || '';
const rawSubject = process.env.VAPID_SUBJECT?.trim() || 'mailto:contato@daybb.app';
const vapidSubject =
  rawSubject.startsWith('mailto:') || rawSubject.startsWith('https://')
    ? rawSubject
    : `mailto:${rawSubject}`;
const cronSecret = process.env.CRON_SECRET?.trim() || '';

let vapidConfigured = false;
let vapidPublicKey = '';
let vapidConfigError: string | null = null;

if (envPublic && envPrivate) {
  try {
    webpush.setVapidDetails(vapidSubject, envPublic, envPrivate);
    vapidConfigured = true;
    vapidPublicKey = envPublic;
    console.log('[DAYBB Push] VAPID configurado com sucesso via variáveis de ambiente.');
  } catch (err) {
    vapidConfigError = err instanceof Error ? err.message : 'Chaves VAPID inválidas.';
    console.error('[DAYBB Push] Erro ao inicializar chaves VAPID:', vapidConfigError);
  }
} else {
  vapidConfigError = 'VAPID_PUBLIC_KEY e/ou VAPID_PRIVATE_KEY não configuradas no ambiente.';
  console.warn(
    '[DAYBB Push] Chaves VAPID ausentes no ambiente. Defina VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY e VAPID_SUBJECT para ativar notificações Push reais.'
  );
}

let dispatchInFlight = false;

const ALLOWED_PUSH_HOST_SUFFIXES = [
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
  'push.services.mozilla.com',
  'push.apple.com',
  'notify.windows.com',
  'wns.windows.com',
  'android.googleapis.com',
];

function getHeader(headers: Record<string, string | string[] | undefined>, name: string): string | undefined {
  const lower = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lower) {
      return Array.isArray(v) ? v[0] : v;
    }
  }
  return undefined;
}

function isValidPushEndpoint(raw: unknown): raw is string {
  if (typeof raw !== 'string' || raw.length > 2048) return false;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return ALLOWED_PUSH_HOST_SUFFIXES.some(
      (suffix) => host === suffix || host.endsWith(`.${suffix}`)
    );
  } catch {
    return false;
  }
}

function sanitizeSubscription(raw: unknown): PushSubscription | null {
  if (!raw || typeof raw !== 'object') return null;
  const sub = raw as Record<string, unknown>;
  if (!isValidPushEndpoint(sub.endpoint)) return null;
  const keys = sub.keys as Record<string, unknown> | undefined;
  if (!keys || typeof keys.p256dh !== 'string' || typeof keys.auth !== 'string') return null;
  if (keys.p256dh.length < 16 || keys.p256dh.length > 256) return null;
  if (keys.auth.length < 8 || keys.auth.length > 256) return null;
  return {
    endpoint: sub.endpoint,
    keys: {
      p256dh: keys.p256dh,
      auth: keys.auth,
    },
  };
}

function sanitizePlatform(raw: unknown): DevicePlatform {
  if (raw === 'ios' || raw === 'android' || raw === 'desktop') return raw;
  return 'unknown';
}

function sanitizeSourceType(raw: unknown): ReminderSourceType {
  if (raw === 'task' || raw === 'habit' || raw === 'bedtime') return raw;
  return 'routine';
}

function sanitizeFrequency(raw: unknown): HabitFrequency | undefined {
  if (raw === 'diario' || raw === 'dias-uteis' || raw === 'fds') return raw;
  return undefined;
}

function sanitizeDateKey(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return DATE_RE.test(trimmed) ? trimmed : undefined;
}

function sanitizeTime(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim().replace('h', ':');
  if (TIME_RE.test(trimmed)) return trimmed;
  return undefined;
}

function sanitizeReminder(raw: unknown): PersistentReminder | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Record<string, unknown>;
  if (typeof t.id !== 'string' || typeof t.title !== 'string') return null;
  const id = t.id.trim().slice(0, 80);
  const title = t.title.trim().slice(0, 80);
  if (!id || !title) return null;
  const snoozeRaw = t.snoozeUntilIso;
  const snoozeUntilIso =
    snoozeRaw === null
      ? null
      : typeof snoozeRaw === 'string' && Number.isFinite(Date.parse(snoozeRaw))
      ? snoozeRaw
      : undefined;

  return {
    id,
    sourceType: sanitizeSourceType(t.sourceType),
    title,
    description: typeof t.description === 'string' ? t.description.trim().slice(0, 180) : '',
    emoji: typeof t.emoji === 'string' ? t.emoji.trim().slice(0, 8) || '🌸' : '🌸',
    reminderTime: sanitizeTime(t.reminderTime),
    targetDate: sanitizeDateKey(t.targetDate),
    frequency: sanitizeFrequency(t.frequency),
    enabled: t.enabled === undefined ? true : Boolean(t.enabled),
    completed: Boolean(t.completed),
    snoozeUntilIso,
    recurrence: 'daily',
    updatedAt: new Date().toISOString(),
  };
}

function sanitizeReminders(raw: unknown): PersistentReminder[] {
  if (!Array.isArray(raw)) return [];
  const result: PersistentReminder[] = [];
  for (const item of raw.slice(0, MAX_REMINDERS_PER_DEVICE)) {
    const clean = sanitizeReminder(item);
    if (clean) result.push(clean);
  }
  return result;
}

function normalizeBedtime(raw: unknown): string {
  if (typeof raw !== 'string') return '22:30';
  const cleaned = raw.trim().replace('h', ':');
  if (TIME_RE.test(cleaned)) return cleaned;
  const match = /^(\d{1,2}):(\d{1,2})$/.exec(cleaned);
  if (!match) return '22:30';
  const hh = String(Math.min(23, Math.max(0, parseInt(match[1], 10)))).padStart(2, '0');
  const mm = String(Math.min(59, Math.max(0, parseInt(match[2], 10)))).padStart(2, '0');
  return `${hh}:${mm}`;
}

function sanitizeTzOffset(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num < -840 || num > 840) return 180; // default BRT (UTC-3)
  return Math.round(num);
}

function matchesHabitFrequency(frequency: HabitFrequency | undefined, dayOfWeek: number): boolean {
  if (!frequency || frequency === 'diario') return true;
  if (frequency === 'dias-uteis') return dayOfWeek >= 1 && dayOfWeek <= 5;
  if (frequency === 'fds') return dayOfWeek === 0 || dayOfWeek === 6;
  return true;
}

function buildReminderTitle(rem: PersistentReminder): string {
  if (rem.sourceType === 'task') return `${rem.emoji} Tarefa: ${rem.title}`;
  if (rem.sourceType === 'habit') return `${rem.emoji} Hábito: ${rem.title}`;
  if (rem.sourceType === 'bedtime') return `🌙 ${rem.title}`;
  return `${rem.emoji} Hora de: ${rem.title}`;
}

function buildReminderBody(rem: PersistentReminder): string {
  if (rem.description) return rem.description;
  if (rem.sourceType === 'task') return 'Chegou a hora da sua tarefa! Toque para concluir ou adiar.';
  if (rem.sourceType === 'habit') return 'Mais um passinho no seu hábito de hoje. A Ivi acredita em você!';
  return 'A Ivi está torcendo por você! Toque para ver sua trilha.';
}

function extractDeviceCredentials(
  headers: Record<string, string | string[] | undefined>,
  body: Record<string, unknown>
): { subscriptionId?: string; deviceToken?: string } {
  const headerId = getHeader(headers, 'x-daybb-device-id')?.trim();
  const headerToken = getHeader(headers, 'x-daybb-device-token')?.trim();
  const bodyId = typeof body.subscriptionId === 'string' ? body.subscriptionId.trim() : undefined;
  const bodyToken = typeof body.deviceToken === 'string' ? body.deviceToken.trim() : undefined;
  return {
    subscriptionId: headerId || bodyId,
    deviceToken: headerToken || bodyToken,
  };
}

async function authenticateDevice(
  headers: Record<string, string | string[] | undefined>,
  body: Record<string, unknown>
): Promise<{ record: StoredDeviceRecord | null; verifiedUserId: string | null }> {
  const repo = getPushRepository();
  const verifiedUserId = await verifySupabaseAccessToken(getHeader(headers, 'authorization'));
  const { subscriptionId, deviceToken } = extractDeviceCredentials(headers, body);
  if (!subscriptionId || !deviceToken) {
    return { record: null, verifiedUserId };
  }
  const record = await repo.getById(subscriptionId);
  if (!record) return { record: null, verifiedUserId };
  if (!verifyDeviceToken(deviceToken, record.deviceTokenHash)) {
    return { record: null, verifiedUserId };
  }
  // If both JWT and record owner exist, enforce strict account ownership
  if (verifiedUserId && record.userId && record.userId !== verifiedUserId) {
    return { record: null, verifiedUserId };
  }
  return { record, verifiedUserId };
}

function verifyCronSecret(headers: Record<string, string | string[] | undefined>): boolean {
  if (!cronSecret) return false;
  const authHeader = getHeader(headers, 'authorization')?.trim() || '';
  const bearer = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const candidate = bearer || getHeader(headers, 'x-cron-secret')?.trim() || '';
  if (!candidate) return false;
  const a = Buffer.from(crypto.createHash('sha256').update(candidate).digest('hex'), 'hex');
  const b = Buffer.from(crypto.createHash('sha256').update(cronSecret).digest('hex'), 'hex');
  return crypto.timingSafeEqual(a, b);
}

async function sendPushNotification(
  subscriptionId: string,
  subscription: PushSubscription,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; statusCode?: number; error?: string; expired?: boolean }> {
  const repo = getPushRepository();
  if (!vapidConfigured) {
    return {
      ok: false,
      statusCode: 503,
      error: 'Servidor sem chaves VAPID configuradas.',
    };
  }

  try {
    const result = await webpush.sendNotification(subscription, JSON.stringify(payload), {
      TTL: 60 * 60, // 1 hour retry window if phone is offline/restarting
      urgency: 'high',
    });
    await repo.recordPushOutcome(subscriptionId, true);
    return { ok: true, statusCode: result.statusCode };
  } catch (err: unknown) {
    const statusCode =
      err && typeof err === 'object' && 'statusCode' in err
        ? Number((err as { statusCode?: number }).statusCode)
        : 0;
    const message =
      err &&
      typeof err === 'object' &&
      'body' in err &&
      typeof (err as { body?: unknown }).body === 'string'
        ? (err as { body: string }).body.slice(0, 140)
        : err instanceof Error
        ? err.message
        : 'Falha ao entregar notificação Push.';

    if (statusCode === 404 || statusCode === 410) {
      await repo.deleteSubscription(subscriptionId);
      return {
        ok: false,
        statusCode,
        expired: true,
        error: 'Inscrição do dispositivo expirou e foi removida.',
      };
    }

    await repo.recordPushOutcome(subscriptionId, false, message);
    return { ok: false, statusCode: statusCode || 500, error: message };
  }
}

export async function dispatchDueReminders(source: 'interval' | 'cron'): Promise<{
  checkedDevices: number;
  sentCount: number;
  failedCount: number;
  source: string;
}> {
  if (dispatchInFlight || !vapidConfigured) {
    return { checkedDevices: 0, sentCount: 0, failedCount: 0, source };
  }

  dispatchInFlight = true;
  let checkedDevices = 0;
  let sentCount = 0;
  let failedCount = 0;

  try {
    const repo = getPushRepository();
    const nowUtc = Date.now();
    const devices = await repo.listAll();
    checkedDevices = devices.length;

    for (const entry of devices) {
      if (!entry.notificationsEnabled) continue;

      // Convert UTC timestamp into user's saved local clock
      const localMs = nowUtc - entry.tzOffsetMinutes * 60 * 1000;
      const local = new Date(localMs);
      const dateKey = `${local.getUTCFullYear()}-${String(local.getUTCMonth() + 1).padStart(
        2,
        '0'
      )}-${String(local.getUTCDate()).padStart(2, '0')}`;
      const hhmm = `${String(local.getUTCHours()).padStart(2, '0')}:${String(
        local.getUTCMinutes()
      ).padStart(2, '0')}`;
      const dayOfWeek = local.getUTCDay(); // 0=Sun..6=Sat

      for (const rem of entry.reminders) {
        if (!rem.enabled || rem.completed) continue;

        // 1) Persistent server-side snooze dispatch
        if (rem.snoozeUntilIso) {
          const snoozeTs = Date.parse(rem.snoozeUntilIso);
          if (Number.isFinite(snoozeTs) && snoozeTs <= nowUtc) {
            const snoozeKey = `snooze:${entry.subscriptionId}:${rem.id}:${rem.snoozeUntilIso}`;
            if (!(await repo.hasDispatched(snoozeKey))) {
              await repo.markDispatched(snoozeKey);
              await repo.clearSnooze(entry.subscriptionId, rem.id);
              const out = await sendPushNotification(entry.subscriptionId, entry.subscription, {
                title: `${rem.emoji} Lembrete adiado: ${rem.title}`,
                body: rem.description || 'Passaram os minutinhos! A Ivi está esperando você.',
                icon: '/pwa-192x192.png',
                badge: '/pwa-192x192.png',
                tag: `daybb-${rem.sourceType}-${rem.id}`,
                taskId: rem.id,
                sourceType: rem.sourceType,
                timeLabel: hhmm,
                emoji: rem.emoji,
                url: '/',
              });
              if (out.ok) sentCount += 1;
              else failedCount += 1;
              continue;
            }
          }
        }

        // 2) Scheduled dispatch by reminder source type
        if (!rem.reminderTime || rem.reminderTime !== hhmm) continue;

        if (rem.sourceType === 'task') {
          if (!rem.targetDate || rem.targetDate !== dateKey) continue;
        } else if (rem.sourceType === 'habit') {
          if (!matchesHabitFrequency(rem.frequency, dayOfWeek)) continue;
        }

        const key = `${rem.sourceType}:${entry.subscriptionId}:${dateKey}:${rem.id}:${rem.reminderTime}`;
        if (!(await repo.hasDispatched(key))) {
          await repo.markDispatched(key);
          const out = await sendPushNotification(entry.subscriptionId, entry.subscription, {
            title: buildReminderTitle(rem),
            body: buildReminderBody(rem),
            icon: '/pwa-192x192.png',
            badge: '/pwa-192x192.png',
            tag: `daybb-${rem.sourceType}-${rem.id}`,
            taskId: rem.id,
            sourceType: rem.sourceType,
            timeLabel: hhmm,
            emoji: rem.emoji,
            url: '/',
          });
          if (out.ok) sentCount += 1;
          else failedCount += 1;
        }
      }

      // 3) Bedtime wind-down fallback (only when client has not synced an explicit 'bedtime' reminder row)
      const hasExplicitBedtimeReminder = entry.reminders.some((r) => r.sourceType === 'bedtime');
      if (!hasExplicitBedtimeReminder && entry.sleepModeEnabled && entry.bedtime === hhmm) {
        const bedKey = `bed:${entry.subscriptionId}:${dateKey}:${entry.bedtime}`;
        if (!(await repo.hasDispatched(bedKey))) {
          await repo.markDispatched(bedKey);
          const out = await sendPushNotification(entry.subscriptionId, entry.subscription, {
            title: '🌙 Hora de descansar',
            body: 'Seu modo sono começou! Deixe o celular de lado para dormir mais leve.',
            icon: '/pwa-192x192.png',
            badge: '/pwa-192x192.png',
            tag: 'daybb-bedtime',
            sourceType: 'bedtime',
            timeLabel: hhmm,
            emoji: '🌙',
            url: '/',
          });
          if (out.ok) sentCount += 1;
          else failedCount += 1;
        }
      }
    }
  } finally {
    dispatchInFlight = false;
  }

  return { checkedDevices, sentCount, failedCount, source };
}

function serializePublicDevice(record: StoredDeviceRecord) {
  return {
    subscriptionId: record.subscriptionId,
    platform: record.platform,
    tzOffsetMinutes: record.tzOffsetMinutes,
    notificationsEnabled: record.notificationsEnabled,
    sleepModeEnabled: record.sleepModeEnabled,
    bedtime: record.bedtime,
    linkedToAccount: Boolean(record.userId),
    reminders: record.reminders,
    lastPushAt: record.lastPushAt ?? null,
    lastError: record.lastError ?? null,
    updatedAt: record.updatedAt,
  };
}

export interface PushApiResponse {
  status: number;
  json: Record<string, unknown>;
}

/**
 * Framework-agnostic router for all `/api/push/*` endpoints.
 * Shared identically between local Express (`server.ts`) and Vercel Serverless (`/api/push.ts`).
 */
export async function handlePushRequest(params: {
  method: string;
  route: string; // e.g. "status", "public-key", "reminders/abc/snooze"
  headers: Record<string, string | string[] | undefined>;
  body: Record<string, unknown>;
}): Promise<PushApiResponse> {
  const method = params.method.toUpperCase();
  const route = params.route.replace(/^\/+|\/+$/g, '');
  const body = params.body ?? {};
  const headers = params.headers ?? {};
  const repo = getPushRepository();

  try {
    // GET /api/push/status
    if (method === 'GET' && (route === 'status' || route === '')) {
      const [ready, stats] = await Promise.all([repo.isReady(), repo.getStats()]);
      const sb = getSupabaseConfigStatus();
      return {
        status: 200,
        json: {
          vapidConfigured,
          keySource: vapidConfigured ? 'env' : 'missing',
          vapidConfigError: vapidConfigured ? null : vapidConfigError,
          storageType: repo.storageType,
          storageReady: ready,
          supabaseConfigured: sb.supabaseConfigured,
          serviceRoleConfigured: sb.serviceRoleConfigured,
          schedulerActive: vapidConfigured,
          schedulerIntervalSec: Math.round(SCHEDULER_INTERVAL_MS / 1000),
          cronProtected: Boolean(cronSecret),
          totalSubscriptions: stats.totalSubscriptions,
          totalActiveReminders: stats.totalActiveReminders,
          lastDispatchAt: stats.lastDispatchAt,
          serverTimeUtc: new Date().toISOString(),
        },
      };
    }

    // GET /api/push/public-key
    if (method === 'GET' && route === 'public-key') {
      if (!vapidConfigured || !vapidPublicKey) {
        return {
          status: 503,
          json: {
            error:
              'Notificações Push não configuradas: defina VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY no servidor.',
          },
        };
      }
      return { status: 200, json: { publicKey: vapidPublicKey } };
    }

    // POST /api/push/subscribe
    if (method === 'POST' && route === 'subscribe') {
      if (!vapidConfigured) {
        return {
          status: 503,
          json: {
            error: 'Chaves VAPID ausentes no servidor. Configure as Secrets para inscrever dispositivos.',
          },
        };
      }

      const subscription = sanitizeSubscription(body.subscription);
      if (!subscription) {
        return {
          status: 400,
          json: { error: 'Assinatura de push inválida ou provedor não autorizado.' },
        };
      }

      const verifiedUserId = await verifySupabaseAccessToken(getHeader(headers, 'authorization'));
      const existingToken =
        getHeader(headers, 'x-daybb-device-token')?.trim() ||
        (typeof body.deviceToken === 'string' ? body.deviceToken.trim() : undefined);

      const reminders = Array.isArray(body.reminders)
        ? sanitizeReminders(body.reminders)
        : Array.isArray(body.tasks)
        ? sanitizeReminders(body.tasks)
        : undefined;

      const outcome = await repo.upsertSubscription({
        subscription,
        userId: verifiedUserId,
        platform: sanitizePlatform(body.platform),
        tzOffsetMinutes: sanitizeTzOffset(body.tzOffsetMinutes),
        notificationsEnabled: Boolean(body.notificationsEnabled ?? true),
        sleepModeEnabled: Boolean(body.sleepModeEnabled ?? true),
        bedtime: normalizeBedtime(body.bedtime),
        reminders,
        existingToken,
        maxSubscriptions: MAX_SUBSCRIPTIONS,
      });

      if ('limitReached' in outcome) {
        return { status: 429, json: { error: 'Limite de dispositivos inscritos atingido.' } };
      }

      return {
        status: outcome.created ? 201 : 200,
        json: {
          ok: true,
          subscriptionId: outcome.record.subscriptionId,
          deviceToken: outcome.deviceToken,
          linkedToAccount: Boolean(outcome.record.userId),
          remindersCount: outcome.record.reminders.length,
        },
      };
    }

    // POST /api/push/sync
    if (method === 'POST' && route === 'sync') {
      if (!vapidConfigured) {
        return { status: 503, json: { error: 'Chaves VAPID ausentes no servidor.' } };
      }

      const subscription = sanitizeSubscription(body.subscription);
      const { record, verifiedUserId } = await authenticateDevice(headers, body);

      if (!record && subscription) {
        const subId = hashSubscriptionEndpoint(subscription.endpoint);
        const existingBySub = await repo.getById(subId);
        if (!existingBySub) {
          const created = await repo.upsertSubscription({
            subscription,
            userId: verifiedUserId,
            platform: sanitizePlatform(body.platform),
            tzOffsetMinutes: sanitizeTzOffset(body.tzOffsetMinutes),
            notificationsEnabled: Boolean(body.notificationsEnabled ?? true),
            sleepModeEnabled: Boolean(body.sleepModeEnabled ?? true),
            bedtime: normalizeBedtime(body.bedtime),
            reminders: sanitizeReminders(body.reminders ?? body.tasks),
            maxSubscriptions: MAX_SUBSCRIPTIONS,
          });
          if ('limitReached' in created) {
            return { status: 429, json: { error: 'Limite de dispositivos atingido.' } };
          }
          return {
            status: 200,
            json: {
              ok: true,
              subscriptionId: created.record.subscriptionId,
              deviceToken: created.deviceToken,
              linkedToAccount: Boolean(created.record.userId),
              reminders: created.record.reminders,
            },
          };
        }
        return {
          status: 401,
          json: { error: 'Credenciais do dispositivo ausentes ou inválidas.' },
        };
      }

      if (!record) {
        return { status: 401, json: { error: 'Dispositivo não autorizado.' } };
      }

      const reminders = sanitizeReminders(body.reminders ?? body.tasks);
      const updated = await repo.syncDevice(record.subscriptionId, {
        userId: verifiedUserId ?? record.userId ?? null,
        subscription: subscription ?? undefined,
        platform: body.platform ? sanitizePlatform(body.platform) : undefined,
        tzOffsetMinutes: sanitizeTzOffset(body.tzOffsetMinutes),
        notificationsEnabled: Boolean(body.notificationsEnabled ?? record.notificationsEnabled),
        sleepModeEnabled: Boolean(body.sleepModeEnabled ?? record.sleepModeEnabled),
        bedtime: normalizeBedtime(body.bedtime ?? record.bedtime),
        reminders,
      });

      if (!updated) {
        return { status: 404, json: { error: 'Dispositivo não encontrado.' } };
      }

      return { status: 200, json: { ok: true, ...serializePublicDevice(updated) } };
    }

    // GET /api/push/reminders
    if (method === 'GET' && route === 'reminders') {
      const { record } = await authenticateDevice(headers, body);
      if (!record) return { status: 401, json: { error: 'Dispositivo não autorizado.' } };
      return { status: 200, json: { ok: true, ...serializePublicDevice(record) } };
    }

    // POST /api/push/reminders
    if (method === 'POST' && route === 'reminders') {
      const { record } = await authenticateDevice(headers, body);
      if (!record) return { status: 401, json: { error: 'Dispositivo não autorizado.' } };
      if (record.reminders.length >= MAX_REMINDERS_PER_DEVICE) {
        return {
          status: 400,
          json: { error: 'Limite de lembretes atingido para este dispositivo.' },
        };
      }
      const reminder = sanitizeReminder(body.reminder ?? body);
      if (!reminder) return { status: 400, json: { error: 'Dados do lembrete inválidos.' } };
      const saved = await repo.upsertReminder(record.subscriptionId, reminder);
      return { status: 201, json: { ok: true, reminder: saved } };
    }

    // POST /api/push/reminders/:id/snooze
    const snoozeMatch = /^reminders\/([^/]+)\/snooze$/.exec(route);
    if (method === 'POST' && snoozeMatch) {
      const { record } = await authenticateDevice(headers, body);
      if (!record) return { status: 401, json: { error: 'Dispositivo não autorizado.' } };
      const reminderId = decodeURIComponent(snoozeMatch[1]).trim().slice(0, 80);
      const minutesRaw = Number(body.minutes ?? 5);
      const minutes = Number.isFinite(minutesRaw)
        ? Math.min(60, Math.max(1, Math.round(minutesRaw)))
        : 5;
      const snoozeUntilIso = new Date(Date.now() + minutes * 60 * 1000).toISOString();

      const updated = await repo.updateReminder(record.subscriptionId, reminderId, {
        enabled: true,
        snoozeUntilIso,
      });

      if (!updated) {
        return { status: 404, json: { error: 'Lembrete não encontrado para adiar.' } };
      }

      return { status: 200, json: { ok: true, reminder: updated, snoozeUntilIso, minutes } };
    }

    // PATCH or DELETE /api/push/reminders/:id
    const remMatch = /^reminders\/([^/]+)$/.exec(route);
    if (remMatch && method === 'PATCH') {
      const { record } = await authenticateDevice(headers, body);
      if (!record) return { status: 401, json: { error: 'Dispositivo não autorizado.' } };
      const reminderId = decodeURIComponent(remMatch[1]).trim().slice(0, 80);
      const patch: Partial<Omit<PersistentReminder, 'id' | 'recurrence'>> = {};

      if (typeof body.title === 'string') {
        const t = body.title.trim().slice(0, 80);
        if (t) patch.title = t;
      }
      if (typeof body.description === 'string') {
        patch.description = body.description.trim().slice(0, 180);
      }
      if (typeof body.emoji === 'string') {
        patch.emoji = body.emoji.trim().slice(0, 8) || '🌸';
      }
      if ('sourceType' in body) {
        patch.sourceType = sanitizeSourceType(body.sourceType);
      }
      if ('targetDate' in body) {
        patch.targetDate = body.targetDate === null ? undefined : sanitizeDateKey(body.targetDate);
      }
      if ('frequency' in body) {
        patch.frequency = body.frequency === null ? undefined : sanitizeFrequency(body.frequency);
      }
      if ('reminderTime' in body) {
        patch.reminderTime =
          body.reminderTime === null || body.reminderTime === ''
            ? undefined
            : sanitizeTime(body.reminderTime);
      }
      if (typeof body.enabled === 'boolean') {
        patch.enabled = body.enabled;
      }
      if (typeof body.completed === 'boolean') {
        patch.completed = body.completed;
        if (body.completed) patch.snoozeUntilIso = null;
      }
      if (body.clearSnooze === true || body.snoozeUntilIso === null) {
        patch.snoozeUntilIso = null;
      }

      const updated = await repo.updateReminder(record.subscriptionId, reminderId, patch);
      if (!updated) {
        return { status: 404, json: { error: 'Lembrete não encontrado no servidor.' } };
      }
      return { status: 200, json: { ok: true, reminder: updated } };
    }

    if (remMatch && method === 'DELETE') {
      const { record } = await authenticateDevice(headers, body);
      if (!record) return { status: 401, json: { error: 'Dispositivo não autorizado.' } };
      const reminderId = decodeURIComponent(remMatch[1]).trim().slice(0, 80);
      const removed = await repo.deleteReminder(record.subscriptionId, reminderId);
      if (!removed) return { status: 404, json: { error: 'Lembrete não encontrado.' } };
      return { status: 200, json: { ok: true, deletedId: reminderId } };
    }

    // POST /api/push/unsubscribe
    if (method === 'POST' && route === 'unsubscribe') {
      const { record } = await authenticateDevice(headers, body);
      if (!record) {
        return {
          status: 401,
          json: { error: 'Dispositivo não autorizado para cancelar inscrição.' },
        };
      }
      await repo.deleteSubscription(record.subscriptionId);
      return { status: 200, json: { ok: true, removed: true } };
    }

    // POST /api/push/test
    if (method === 'POST' && route === 'test') {
      if (!vapidConfigured) {
        return { status: 503, json: { ok: false, error: 'Chaves VAPID não configuradas no servidor.' } };
      }

      const { record } = await authenticateDevice(headers, body);
      const fallbackSub = sanitizeSubscription(body.subscription);
      const targetSub = record?.subscription ?? fallbackSub;
      const targetId =
        record?.subscriptionId ??
        (fallbackSub ? hashSubscriptionEndpoint(fallbackSub.endpoint) : '');

      if (!targetSub || !targetId) {
        return {
          status: 400,
          json: { ok: false, error: 'Dispositivo ainda não inscrito para Push.' },
        };
      }

      const title =
        typeof body.title === 'string' && body.title.trim()
          ? body.title.trim().slice(0, 80)
          : '🐰 Oi! Sou a Ivi!';
      const msgBody =
        typeof body.body === 'string' && body.body.trim()
          ? body.body.trim().slice(0, 180)
          : 'Notificação Push real enviada pelo servidor do DAYBB!';
      const taskId = typeof body.taskId === 'string' ? body.taskId.slice(0, 80) : undefined;
      const emoji = typeof body.emoji === 'string' ? body.emoji.slice(0, 8) : '🐰';
      const sourceType = sanitizeSourceType(body.sourceType);

      const result = await sendPushNotification(targetId, targetSub, {
        title,
        body: msgBody,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag: 'daybb-test',
        taskId,
        sourceType,
        emoji,
        timeLabel: 'Agora',
        url: '/',
      });

      if (!result.ok) {
        return { status: result.expired ? 410 : 502, json: { ...result } };
      }
      return { status: 200, json: { ...result } };
    }

    // POST /api/push/dispatch-due (external cron)
    if (route === 'dispatch-due') {
      if (method !== 'POST') {
        return {
          status: 405,
          json: {
            error: 'Método não permitido. Use POST para chamar /api/push/dispatch-due.',
          },
        };
      }
      if (IS_PROD && !cronSecret) {
        return {
          status: 503,
          json: {
            error:
              'CRON_SECRET não configurado. Configure esta variável para usar agendador externo em produção.',
          },
        };
      }
      if (cronSecret && !verifyCronSecret(headers)) {
        return { status: 401, json: { error: 'Token de cron inválido.' } };
      }
      const summary = await dispatchDueReminders('cron');
      return { status: 200, json: { ok: true, ...summary } };
    }

    return { status: 404, json: { error: 'Rota de push não encontrada.' } };
  } catch (err) {
    console.error('[DAYBB PushCore] Erro ao processar rota:', route, err);
    return {
      status: 500,
      json: { error: 'Erro interno ao processar notificação Push.' },
    };
  }
}

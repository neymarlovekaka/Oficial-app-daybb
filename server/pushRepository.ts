import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { PushSubscription } from 'web-push';
import {
  PersistentPushStore,
  generateDeviceToken,
  hashDeviceToken,
  hashSubscriptionEndpoint,
  verifyDeviceToken,
  type DevicePlatform,
  type HabitFrequency,
  type PersistentReminder,
  type ReminderSourceType,
  type StoredDeviceRecord,
} from './pushStore.js';

export interface UpsertSubscriptionParams {
  subscription: PushSubscription;
  userId?: string | null;
  platform: DevicePlatform;
  tzOffsetMinutes: number;
  notificationsEnabled: boolean;
  sleepModeEnabled: boolean;
  bedtime: string;
  reminders?: PersistentReminder[];
  existingToken?: string;
  maxSubscriptions: number;
}

export interface SyncDeviceUpdates {
  userId?: string | null;
  subscription?: PushSubscription;
  platform?: DevicePlatform;
  tzOffsetMinutes: number;
  notificationsEnabled: boolean;
  sleepModeEnabled: boolean;
  bedtime: string;
  reminders: PersistentReminder[];
}

export interface PushRepository {
  readonly storageType: 'supabase' | 'local-json-fallback';
  isReady(): Promise<boolean>;
  getStats(): Promise<{
    totalSubscriptions: number;
    totalActiveReminders: number;
    lastDispatchAt: string | null;
  }>;
  listAll(): Promise<StoredDeviceRecord[]>;
  getById(subscriptionId: string): Promise<StoredDeviceRecord | null>;
  upsertSubscription(
    params: UpsertSubscriptionParams
  ): Promise<{ record: StoredDeviceRecord; deviceToken: string; created: boolean } | { limitReached: true }>;
  syncDevice(subscriptionId: string, updates: SyncDeviceUpdates): Promise<StoredDeviceRecord | null>;
  upsertReminder(subscriptionId: string, reminder: PersistentReminder): Promise<PersistentReminder | null>;
  updateReminder(
    subscriptionId: string,
    reminderId: string,
    patch: Partial<Omit<PersistentReminder, 'id' | 'recurrence'>>
  ): Promise<PersistentReminder | null>;
  deleteReminder(subscriptionId: string, reminderId: string): Promise<boolean>;
  clearSnooze(subscriptionId: string, reminderId: string): Promise<void>;
  deleteSubscription(subscriptionId: string): Promise<boolean>;
  recordPushOutcome(subscriptionId: string, ok: boolean, errorMessage?: string): Promise<void>;
  hasDispatched(key: string): Promise<boolean>;
  markDispatched(key: string): Promise<void>;
}

const SUBS_TABLE = 'daybb_push_subscriptions';
const REMINDERS_TABLE = 'daybb_push_reminders';
const LOG_TABLE = 'daybb_push_dispatch_log';

function getServerSupabaseUrl(): string {
  return (
    process.env.SUPABASE_URL?.trim() ||
    process.env.vite_supabase_url?.trim() ||
    process.env.VITE_SUPABASE_URL?.trim() ||
    ''
  );
}

function getServerServiceRoleKey(): string {
  return process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';
}

function getServerAnonKey(): string {
  return (
    process.env.vite_supabase_anon_key?.trim() ||
    process.env.VITE_SUPABASE_ANON_KEY?.trim() ||
    ''
  );
}

export function getSupabaseConfigStatus() {
  const url = getServerSupabaseUrl();
  const serviceRoleKey = getServerServiceRoleKey();
  const anonKey = getServerAnonKey();
  return {
    supabaseConfigured: Boolean(url),
    serviceRoleConfigured: Boolean(url && serviceRoleKey),
    jwtVerificationAvailable: Boolean(url && (serviceRoleKey || anonKey)),
  };
}

let cachedAuthClient: SupabaseClient | null = null;
let cachedAuthClientKey = '';

export async function verifySupabaseAccessToken(
  authHeader: string | undefined
): Promise<string | null> {
  if (!authHeader) return null;
  const trimmed = authHeader.trim();
  if (!trimmed.toLowerCase().startsWith('bearer ')) return null;
  const token = trimmed.slice(7).trim();
  if (!token || token.length < 20) return null;

  const url = getServerSupabaseUrl();
  const key = getServerServiceRoleKey() || getServerAnonKey();
  if (!url || !key) return null;

  const cacheKey = `${url}::${key.slice(0, 12)}`;
  if (!cachedAuthClient || cachedAuthClientKey !== cacheKey) {
    cachedAuthClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    cachedAuthClientKey = cacheKey;
  }

  try {
    const { data, error } = await cachedAuthClient.auth.getUser(token);
    if (error || !data?.user?.id) return null;
    return data.user.id;
  } catch {
    return null;
  }
}

interface SubRow {
  subscription_id: string;
  user_id: string | null;
  device_token_hash: string;
  endpoint: string;
  p256dh: string;
  auth_key: string;
  platform: DevicePlatform;
  tz_offset_minutes: number;
  notifications_enabled: boolean;
  sleep_mode_enabled: boolean;
  bedtime: string;
  last_push_at: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

interface RemRow {
  subscription_id: string;
  reminder_id: string;
  user_id: string | null;
  source_type: ReminderSourceType;
  title: string;
  description: string;
  emoji: string;
  reminder_time: string | null;
  target_date: string | null;
  frequency: HabitFrequency | null;
  enabled: boolean;
  completed: boolean;
  snooze_until: string | null;
  updated_at: string;
}

function rowToReminder(row: RemRow): PersistentReminder {
  return {
    id: row.reminder_id,
    sourceType:
      row.source_type === 'task' || row.source_type === 'habit' || row.source_type === 'bedtime'
        ? row.source_type
        : 'routine',
    title: row.title,
    description: row.description ?? '',
    emoji: row.emoji || '🌸',
    reminderTime: row.reminder_time ?? undefined,
    targetDate: row.target_date ?? undefined,
    frequency: row.frequency ?? undefined,
    enabled: Boolean(row.enabled),
    completed: Boolean(row.completed),
    snoozeUntilIso: row.snooze_until ?? null,
    recurrence: 'daily',
    updatedAt: row.updated_at,
  };
}

function reminderToRow(
  subscriptionId: string,
  userId: string | null | undefined,
  r: PersistentReminder
): RemRow {
  return {
    subscription_id: subscriptionId,
    reminder_id: r.id,
    user_id: userId ?? null,
    source_type: r.sourceType,
    title: r.title,
    description: r.description ?? '',
    emoji: r.emoji || '🌸',
    reminder_time: r.reminderTime ?? null,
    target_date: r.targetDate ?? null,
    frequency: r.frequency ?? null,
    enabled: Boolean(r.enabled),
    completed: Boolean(r.completed),
    snooze_until: r.snoozeUntilIso ?? null,
    updated_at: r.updatedAt || new Date().toISOString(),
  };
}

function rowToDeviceRecord(row: SubRow, reminders: PersistentReminder[]): StoredDeviceRecord {
  return {
    subscriptionId: row.subscription_id,
    userId: row.user_id,
    deviceTokenHash: row.device_token_hash,
    subscription: {
      endpoint: row.endpoint,
      keys: {
        p256dh: row.p256dh,
        auth: row.auth_key,
      },
    },
    platform: row.platform,
    tzOffsetMinutes: row.tz_offset_minutes,
    notificationsEnabled: Boolean(row.notifications_enabled),
    sleepModeEnabled: Boolean(row.sleep_mode_enabled),
    bedtime: row.bedtime,
    reminders,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastPushAt: row.last_push_at,
    lastError: row.last_error,
  };
}

class SupabasePushRepository implements PushRepository {
  public readonly storageType = 'supabase' as const;
  private client: SupabaseClient;
  private lastPruneAt = 0;

  constructor(url: string, serviceRoleKey: string) {
    this.client = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  public async isReady(): Promise<boolean> {
    try {
      const { error } = await this.client.from(SUBS_TABLE).select('subscription_id').limit(1);
      return !error;
    } catch {
      return false;
    }
  }

  public async getStats() {
    const [subsRes, remRes, logRes] = await Promise.all([
      this.client.from(SUBS_TABLE).select('subscription_id', { count: 'exact', head: true }),
      this.client
        .from(REMINDERS_TABLE)
        .select('reminder_id', { count: 'exact', head: true })
        .eq('enabled', true)
        .eq('completed', false),
      this.client
        .from(LOG_TABLE)
        .select('dispatched_at')
        .order('dispatched_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
    return {
      totalSubscriptions: subsRes.count ?? 0,
      totalActiveReminders: remRes.count ?? 0,
      lastDispatchAt: (logRes.data as { dispatched_at?: string } | null)?.dispatched_at ?? null,
    };
  }

  private async fetchRemindersForSub(subscriptionId: string): Promise<PersistentReminder[]> {
    const { data, error } = await this.client
      .from(REMINDERS_TABLE)
      .select('*')
      .eq('subscription_id', subscriptionId);
    if (error || !data) return [];
    return (data as RemRow[]).map(rowToReminder);
  }

  public async listAll(): Promise<StoredDeviceRecord[]> {
    const [subsRes, remsRes] = await Promise.all([
      this.client.from(SUBS_TABLE).select('*'),
      this.client.from(REMINDERS_TABLE).select('*'),
    ]);
    if (subsRes.error || !subsRes.data) return [];

    const bySub = new Map<string, PersistentReminder[]>();
    if (!remsRes.error && remsRes.data) {
      for (const row of remsRes.data as RemRow[]) {
        const list = bySub.get(row.subscription_id) ?? [];
        list.push(rowToReminder(row));
        bySub.set(row.subscription_id, list);
      }
    }

    return (subsRes.data as SubRow[]).map((sub) =>
      rowToDeviceRecord(sub, bySub.get(sub.subscription_id) ?? [])
    );
  }

  public async getById(subscriptionId: string): Promise<StoredDeviceRecord | null> {
    const { data, error } = await this.client
      .from(SUBS_TABLE)
      .select('*')
      .eq('subscription_id', subscriptionId)
      .maybeSingle();
    if (error || !data) return null;
    const reminders = await this.fetchRemindersForSub(subscriptionId);
    return rowToDeviceRecord(data as SubRow, reminders);
  }

  private async replaceReminders(
    subscriptionId: string,
    userId: string | null | undefined,
    incoming: PersistentReminder[]
  ): Promise<PersistentReminder[]> {
    const existing = await this.fetchRemindersForSub(subscriptionId);
    const prevMap = new Map(existing.map((r) => [r.id, r]));
    const nowIso = new Date().toISOString();

    const merged = incoming.map((item) => {
      const prev = prevMap.get(item.id);
      return {
        ...item,
        snoozeUntilIso:
          item.snoozeUntilIso !== undefined
            ? item.snoozeUntilIso
            : prev?.snoozeUntilIso ?? null,
        updatedAt: nowIso,
      };
    });

    const keepIds = new Set(merged.map((r) => r.id));
    const toDelete = existing.filter((r) => !keepIds.has(r.id)).map((r) => r.id);

    if (toDelete.length > 0) {
      await this.client
        .from(REMINDERS_TABLE)
        .delete()
        .eq('subscription_id', subscriptionId)
        .in('reminder_id', toDelete);
    }

    if (merged.length > 0) {
      const rows = merged.map((r) => reminderToRow(subscriptionId, userId, r));
      await this.client
        .from(REMINDERS_TABLE)
        .upsert(rows, { onConflict: 'subscription_id,reminder_id' });
    }

    return merged;
  }

  public async upsertSubscription(params: UpsertSubscriptionParams) {
    const subscriptionId = hashSubscriptionEndpoint(params.subscription.endpoint);
    const existing = await this.getById(subscriptionId);
    const nowIso = new Date().toISOString();

    if (!existing) {
      const { count } = await this.client
        .from(SUBS_TABLE)
        .select('subscription_id', { count: 'exact', head: true });
      if ((count ?? 0) >= params.maxSubscriptions) {
        return { limitReached: true as const };
      }
    }

    const canReuseToken =
      existing && verifyDeviceToken(params.existingToken, existing.deviceTokenHash);
    const deviceToken =
      canReuseToken && params.existingToken ? params.existingToken : generateDeviceToken();
    const deviceTokenHash = hashDeviceToken(deviceToken);
    const nextUserId = params.userId !== undefined ? params.userId : existing?.userId ?? null;

    const { error } = await this.client.from(SUBS_TABLE).upsert(
      {
        subscription_id: subscriptionId,
        user_id: nextUserId,
        device_token_hash: deviceTokenHash,
        endpoint: params.subscription.endpoint,
        p256dh: params.subscription.keys.p256dh,
        auth_key: params.subscription.keys.auth,
        platform: params.platform,
        tz_offset_minutes: params.tzOffsetMinutes,
        notifications_enabled: params.notificationsEnabled,
        sleep_mode_enabled: params.sleepModeEnabled,
        bedtime: params.bedtime,
        last_error: null,
        updated_at: nowIso,
        created_at: existing?.createdAt ?? nowIso,
      },
      { onConflict: 'subscription_id' }
    );

    if (error) {
      throw new Error(`Falha ao salvar inscrição no Supabase: ${error.message}`);
    }

    const nextReminders = params.reminders
      ? await this.replaceReminders(subscriptionId, nextUserId, params.reminders)
      : existing?.reminders ?? [];

    const record: StoredDeviceRecord = {
      subscriptionId,
      userId: nextUserId,
      deviceTokenHash,
      subscription: params.subscription,
      platform: params.platform,
      tzOffsetMinutes: params.tzOffsetMinutes,
      notificationsEnabled: params.notificationsEnabled,
      sleepModeEnabled: params.sleepModeEnabled,
      bedtime: params.bedtime,
      reminders: nextReminders,
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      lastPushAt: existing?.lastPushAt ?? null,
      lastError: null,
    };

    return { record, deviceToken, created: !existing };
  }

  public async syncDevice(
    subscriptionId: string,
    updates: SyncDeviceUpdates
  ): Promise<StoredDeviceRecord | null> {
    const existing = await this.getById(subscriptionId);
    if (!existing) return null;
    const nowIso = new Date().toISOString();
    const nextUserId = updates.userId !== undefined ? updates.userId : existing.userId ?? null;
    const nextSub = updates.subscription ?? existing.subscription;

    const { error } = await this.client
      .from(SUBS_TABLE)
      .update({
        user_id: nextUserId,
        endpoint: nextSub.endpoint,
        p256dh: nextSub.keys.p256dh,
        auth_key: nextSub.keys.auth,
        platform: updates.platform ?? existing.platform,
        tz_offset_minutes: updates.tzOffsetMinutes,
        notifications_enabled: updates.notificationsEnabled,
        sleep_mode_enabled: updates.sleepModeEnabled,
        bedtime: updates.bedtime,
        updated_at: nowIso,
      })
      .eq('subscription_id', subscriptionId);

    if (error) return null;

    const mergedReminders = await this.replaceReminders(
      subscriptionId,
      nextUserId,
      updates.reminders
    );

    return {
      ...existing,
      userId: nextUserId,
      subscription: nextSub,
      platform: updates.platform ?? existing.platform,
      tzOffsetMinutes: updates.tzOffsetMinutes,
      notificationsEnabled: updates.notificationsEnabled,
      sleepModeEnabled: updates.sleepModeEnabled,
      bedtime: updates.bedtime,
      reminders: mergedReminders,
      updatedAt: nowIso,
    };
  }

  public async upsertReminder(
    subscriptionId: string,
    reminder: PersistentReminder
  ): Promise<PersistentReminder | null> {
    const existing = await this.getById(subscriptionId);
    if (!existing) return null;
    const row = reminderToRow(subscriptionId, existing.userId, reminder);
    const { error } = await this.client
      .from(REMINDERS_TABLE)
      .upsert(row, { onConflict: 'subscription_id,reminder_id' });
    if (error) return null;
    return reminder;
  }

  public async updateReminder(
    subscriptionId: string,
    reminderId: string,
    patch: Partial<Omit<PersistentReminder, 'id' | 'recurrence'>>
  ): Promise<PersistentReminder | null> {
    const { data: current, error: fetchErr } = await this.client
      .from(REMINDERS_TABLE)
      .select('*')
      .eq('subscription_id', subscriptionId)
      .eq('reminder_id', reminderId)
      .maybeSingle();
    if (fetchErr || !current) return null;

    const dbPatch: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (patch.sourceType !== undefined) dbPatch.source_type = patch.sourceType;
    if (patch.title !== undefined) dbPatch.title = patch.title;
    if (patch.description !== undefined) dbPatch.description = patch.description;
    if (patch.emoji !== undefined) dbPatch.emoji = patch.emoji;
    if ('reminderTime' in patch) dbPatch.reminder_time = patch.reminderTime ?? null;
    if ('targetDate' in patch) dbPatch.target_date = patch.targetDate ?? null;
    if ('frequency' in patch) dbPatch.frequency = patch.frequency ?? null;
    if (patch.enabled !== undefined) dbPatch.enabled = patch.enabled;
    if (patch.completed !== undefined) dbPatch.completed = patch.completed;
    if ('snoozeUntilIso' in patch) dbPatch.snooze_until = patch.snoozeUntilIso ?? null;

    const { data: updated, error } = await this.client
      .from(REMINDERS_TABLE)
      .update(dbPatch)
      .eq('subscription_id', subscriptionId)
      .eq('reminder_id', reminderId)
      .select('*')
      .single();
    if (error || !updated) return null;
    return rowToReminder(updated as RemRow);
  }

  public async deleteReminder(subscriptionId: string, reminderId: string): Promise<boolean> {
    const { data, error } = await this.client
      .from(REMINDERS_TABLE)
      .delete()
      .eq('subscription_id', subscriptionId)
      .eq('reminder_id', reminderId)
      .select('reminder_id');
    return !error && Array.isArray(data) && data.length > 0;
  }

  public async clearSnooze(subscriptionId: string, reminderId: string): Promise<void> {
    await this.client
      .from(REMINDERS_TABLE)
      .update({ snooze_until: null, updated_at: new Date().toISOString() })
      .eq('subscription_id', subscriptionId)
      .eq('reminder_id', reminderId);
  }

  public async deleteSubscription(subscriptionId: string): Promise<boolean> {
    const { data, error } = await this.client
      .from(SUBS_TABLE)
      .delete()
      .eq('subscription_id', subscriptionId)
      .select('subscription_id');
    return !error && Array.isArray(data) && data.length > 0;
  }

  public async recordPushOutcome(
    subscriptionId: string,
    ok: boolean,
    errorMessage?: string
  ): Promise<void> {
    const nowIso = new Date().toISOString();
    const patch = ok
      ? { last_push_at: nowIso, last_error: null }
      : { last_error: (errorMessage ?? 'Falha ao enviar push').slice(0, 180) };
    await this.client.from(SUBS_TABLE).update(patch).eq('subscription_id', subscriptionId);
  }

  public async hasDispatched(key: string): Promise<boolean> {
    const { data } = await this.client
      .from(LOG_TABLE)
      .select('dispatch_key')
      .eq('dispatch_key', key)
      .maybeSingle();
    return Boolean(data);
  }

  public async markDispatched(key: string): Promise<void> {
    await this.client
      .from(LOG_TABLE)
      .upsert(
        { dispatch_key: key, dispatched_at: new Date().toISOString() },
        { onConflict: 'dispatch_key' }
      );
    // Periodically prune old entries (>48h)
    const now = Date.now();
    if (now - this.lastPruneAt > 60 * 60 * 1000) {
      this.lastPruneAt = now;
      await this.client.rpc('daybb_prune_push_dispatch_log').then(
        () => {},
        () => {}
      );
    }
  }
}

class LocalJsonPushRepository implements PushRepository {
  public readonly storageType = 'local-json-fallback' as const;
  private store: PersistentPushStore;

  constructor() {
    this.store = new PersistentPushStore();
  }

  public async isReady(): Promise<boolean> {
    return this.store.isReady();
  }

  public async getStats() {
    return {
      totalSubscriptions: this.store.countSubscriptions(),
      totalActiveReminders: this.store.countActiveReminders(),
      lastDispatchAt: this.store.getLastDispatchAt(),
    };
  }

  public async listAll() {
    return this.store.listAll();
  }

  public async getById(subscriptionId: string) {
    return this.store.getById(subscriptionId);
  }

  public async upsertSubscription(params: UpsertSubscriptionParams) {
    return this.store.upsertSubscription(params);
  }

  public async syncDevice(subscriptionId: string, updates: SyncDeviceUpdates) {
    return this.store.syncDevice(subscriptionId, updates);
  }

  public async upsertReminder(subscriptionId: string, reminder: PersistentReminder) {
    return this.store.upsertReminder(subscriptionId, reminder);
  }

  public async updateReminder(
    subscriptionId: string,
    reminderId: string,
    patch: Partial<Omit<PersistentReminder, 'id' | 'recurrence'>>
  ) {
    return this.store.updateReminder(subscriptionId, reminderId, patch);
  }

  public async deleteReminder(subscriptionId: string, reminderId: string) {
    return this.store.deleteReminder(subscriptionId, reminderId);
  }

  public async clearSnooze(subscriptionId: string, reminderId: string) {
    this.store.clearSnooze(subscriptionId, reminderId);
  }

  public async deleteSubscription(subscriptionId: string) {
    return this.store.deleteSubscription(subscriptionId);
  }

  public async recordPushOutcome(subscriptionId: string, ok: boolean, errorMessage?: string) {
    this.store.recordPushOutcome(subscriptionId, ok, errorMessage);
  }

  public async hasDispatched(key: string) {
    return this.store.hasDispatched(key);
  }

  public async markDispatched(key: string) {
    this.store.markDispatched(key);
  }
}

let singletonRepo: PushRepository | null = null;

export function getPushRepository(): PushRepository {
  if (singletonRepo) return singletonRepo;
  const url = getServerSupabaseUrl();
  const serviceRoleKey = getServerServiceRoleKey();
  if (url && serviceRoleKey) {
    singletonRepo = new SupabasePushRepository(url, serviceRoleKey);
    console.log('[DAYBB Push] Armazenamento conectado ao Supabase.');
  } else {
    singletonRepo = new LocalJsonPushRepository();
    console.warn(
      '[DAYBB Push] SUPABASE_SERVICE_ROLE_KEY não configurada — usando arquivo JSON local como fallback de desenvolvimento.'
    );
  }
  return singletonRepo;
}

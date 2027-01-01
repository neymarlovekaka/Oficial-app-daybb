import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { PushSubscription } from 'web-push';

export type DevicePlatform = 'ios' | 'android' | 'desktop' | 'unknown';
export type ReminderSourceType = 'routine' | 'task' | 'habit' | 'bedtime';
export type HabitFrequency = 'diario' | 'dias-uteis' | 'fds';

export interface PersistentReminder {
  id: string;
  sourceType: ReminderSourceType;
  title: string;
  description: string;
  emoji: string;
  reminderTime?: string; // HH:MM in user's local timezone
  targetDate?: string; // YYYY-MM-DD (used for 'task')
  frequency?: HabitFrequency; // used for 'habit'
  enabled: boolean; // false = paused/canceled without deleting
  completed: boolean;
  snoozeUntilIso?: string | null; // Persistent server-side snooze timestamp
  recurrence: 'daily';
  updatedAt: string;
}

export interface StoredDeviceRecord {
  subscriptionId: string;
  userId?: string | null;
  deviceTokenHash: string;
  subscription: PushSubscription;
  platform: DevicePlatform;
  tzOffsetMinutes: number;
  notificationsEnabled: boolean;
  sleepModeEnabled: boolean;
  bedtime: string; // HH:MM
  reminders: PersistentReminder[];
  createdAt: string;
  updatedAt: string;
  lastPushAt?: string | null;
  lastError?: string | null;
}

interface PushStoreSchema {
  version: 1;
  subscriptions: Record<string, StoredDeviceRecord>;
  dispatchLog: Record<string, string>; // key -> ISO timestamp
  lastDispatchAt: string | null;
}

const DEFAULT_BASE_DIR = path.resolve(process.cwd(), 'data');

function resolveStorePath(): string {
  const configured = process.env.PUSH_STORE_PATH?.trim();
  if (!configured) {
    return path.resolve(DEFAULT_BASE_DIR, 'push-store.json');
  }
  const resolved = path.resolve(configured);
  // Prevent accidental directory traversal outside cwd, /data or /tmp
  const cwd = path.resolve(process.cwd());
  const allowedRoots = [cwd, '/data', '/tmp'];
  const isAllowed = allowedRoots.some(
    (root) => resolved === root || resolved.startsWith(`${root}${path.sep}`)
  );
  if (!isAllowed) {
    throw new Error('PUSH_STORE_PATH inválido: deve estar dentro do projeto, /data ou /tmp.');
  }
  return resolved;
}

export function hashSubscriptionEndpoint(endpoint: string): string {
  return crypto.createHash('sha256').update(endpoint).digest('hex').slice(0, 32);
}

export function generateDeviceToken(): string {
  return crypto.randomBytes(24).toString('hex');
}

export function hashDeviceToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function verifyDeviceToken(token: string | undefined, expectedHash: string): boolean {
  if (!token || typeof token !== 'string' || token.length < 16 || token.length > 128) {
    return false;
  }
  const candidateHash = hashDeviceToken(token);
  const a = Buffer.from(candidateHash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function normalizeStoredReminder(raw: Partial<PersistentReminder> & { id: string; title: string }): PersistentReminder {
  return {
    id: raw.id,
    sourceType:
      raw.sourceType === 'task' || raw.sourceType === 'habit' || raw.sourceType === 'bedtime'
        ? raw.sourceType
        : 'routine',
    title: raw.title,
    description: raw.description ?? '',
    emoji: raw.emoji || '🌸',
    reminderTime: raw.reminderTime,
    targetDate: raw.targetDate,
    frequency:
      raw.frequency === 'diario' || raw.frequency === 'dias-uteis' || raw.frequency === 'fds'
        ? raw.frequency
        : undefined,
    enabled: raw.enabled ?? true,
    completed: Boolean(raw.completed),
    snoozeUntilIso: raw.snoozeUntilIso ?? null,
    recurrence: 'daily',
    updatedAt: raw.updatedAt ?? new Date().toISOString(),
  };
}

function emptyStore(): PushStoreSchema {
  return {
    version: 1,
    subscriptions: {},
    dispatchLog: {},
    lastDispatchAt: null,
  };
}

export class PersistentPushStore {
  public readonly filePath: string;
  private state: PushStoreSchema;
  private ready = false;

  constructor() {
    this.filePath = resolveStorePath();
    this.state = emptyStore();
    this.load();
  }

  public isReady(): boolean {
    return this.ready;
  }

  private load(): void {
    try {
      const dir = path.dirname(this.filePath);
      fs.mkdirSync(dir, { recursive: true });
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<PushStoreSchema>;
        if (parsed && typeof parsed === 'object' && parsed.subscriptions) {
          const normalizedSubs: Record<string, StoredDeviceRecord> = {};
          for (const [k, rec] of Object.entries(parsed.subscriptions)) {
            normalizedSubs[k] = {
              ...rec,
              userId: rec.userId ?? null,
              reminders: Array.isArray(rec.reminders)
                ? rec.reminders.map((r) => normalizeStoredReminder(r))
                : [],
            };
          }
          this.state = {
            version: 1,
            subscriptions: normalizedSubs,
            dispatchLog:
              parsed.dispatchLog && typeof parsed.dispatchLog === 'object'
                ? parsed.dispatchLog
                : {},
            lastDispatchAt:
              typeof parsed.lastDispatchAt === 'string' ? parsed.lastDispatchAt : null,
          };
        }
      } else {
        this.persist();
      }
      this.ready = true;
    } catch (err) {
      console.error('[DAYBB PushStore] Falha ao carregar armazenamento local:', err);
      this.state = emptyStore();
      this.ready = false;
    }
  }

  private persist(): void {
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    const serialized = JSON.stringify(this.state, null, 2);
    fs.writeFileSync(tmpPath, serialized, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, this.filePath);
    this.ready = true;
  }

  public countSubscriptions(): number {
    return Object.keys(this.state.subscriptions).length;
  }

  public countActiveReminders(): number {
    let count = 0;
    for (const entry of Object.values(this.state.subscriptions)) {
      if (!entry.notificationsEnabled) continue;
      count += entry.reminders.filter(
        (r) => r.enabled && !r.completed && (r.reminderTime || r.snoozeUntilIso)
      ).length;
      if (entry.sleepModeEnabled && entry.bedtime) count += 1;
    }
    return count;
  }

  public getLastDispatchAt(): string | null {
    return this.state.lastDispatchAt;
  }

  public listAll(): StoredDeviceRecord[] {
    return Object.values(this.state.subscriptions);
  }

  public getById(subscriptionId: string): StoredDeviceRecord | null {
    return this.state.subscriptions[subscriptionId] ?? null;
  }

  public upsertSubscription(params: {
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
  }): { record: StoredDeviceRecord; deviceToken: string; created: boolean } | { limitReached: true } {
    const subscriptionId = hashSubscriptionEndpoint(params.subscription.endpoint);
    const existing = this.state.subscriptions[subscriptionId];
    const nowIso = new Date().toISOString();

    if (!existing && this.countSubscriptions() >= params.maxSubscriptions) {
      return { limitReached: true };
    }

    const canReuseToken =
      existing && verifyDeviceToken(params.existingToken, existing.deviceTokenHash);
    const deviceToken =
      canReuseToken && params.existingToken ? params.existingToken : generateDeviceToken();
    const deviceTokenHash = hashDeviceToken(deviceToken);

    let nextReminders: PersistentReminder[];
    if (params.reminders) {
      const prevMap = new Map(existing?.reminders.map((r) => [r.id, r]) ?? []);
      nextReminders = params.reminders.map((incoming) => {
        const prev = prevMap.get(incoming.id);
        return {
          ...incoming,
          snoozeUntilIso:
            incoming.snoozeUntilIso !== undefined
              ? incoming.snoozeUntilIso
              : prev?.snoozeUntilIso ?? null,
          updatedAt: nowIso,
        };
      });
    } else {
      nextReminders = existing?.reminders ?? [];
    }

    const record: StoredDeviceRecord = {
      subscriptionId,
      userId: params.userId !== undefined ? params.userId : existing?.userId ?? null,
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

    this.state.subscriptions[subscriptionId] = record;
    this.persist();
    return { record, deviceToken, created: !existing };
  }

  public syncDevice(
    subscriptionId: string,
    updates: {
      userId?: string | null;
      subscription?: PushSubscription;
      platform?: DevicePlatform;
      tzOffsetMinutes: number;
      notificationsEnabled: boolean;
      sleepModeEnabled: boolean;
      bedtime: string;
      reminders: PersistentReminder[];
    }
  ): StoredDeviceRecord | null {
    const existing = this.state.subscriptions[subscriptionId];
    if (!existing) return null;
    const nowIso = new Date().toISOString();

    const prevMap = new Map(existing.reminders.map((r) => [r.id, r]));
    const mergedReminders = updates.reminders.map((incoming) => {
      const prev = prevMap.get(incoming.id);
      return {
        ...incoming,
        snoozeUntilIso:
          incoming.snoozeUntilIso !== undefined
            ? incoming.snoozeUntilIso
            : prev?.snoozeUntilIso ?? null,
        updatedAt: nowIso,
      };
    });

    if (updates.userId !== undefined) {
      existing.userId = updates.userId;
    }
    existing.subscription = updates.subscription ?? existing.subscription;
    existing.platform = updates.platform ?? existing.platform;
    existing.tzOffsetMinutes = updates.tzOffsetMinutes;
    existing.notificationsEnabled = updates.notificationsEnabled;
    existing.sleepModeEnabled = updates.sleepModeEnabled;
    existing.bedtime = updates.bedtime;
    existing.reminders = mergedReminders;
    existing.updatedAt = nowIso;

    this.persist();
    return existing;
  }

  public upsertReminder(subscriptionId: string, reminder: PersistentReminder): PersistentReminder | null {
    const entry = this.state.subscriptions[subscriptionId];
    if (!entry) return null;
    const idx = entry.reminders.findIndex((r) => r.id === reminder.id);
    if (idx >= 0) {
      entry.reminders[idx] = reminder;
    } else {
      entry.reminders.push(reminder);
    }
    entry.updatedAt = new Date().toISOString();
    this.persist();
    return reminder;
  }

  public updateReminder(
    subscriptionId: string,
    reminderId: string,
    patch: Partial<Omit<PersistentReminder, 'id' | 'recurrence'>>
  ): PersistentReminder | null {
    const entry = this.state.subscriptions[subscriptionId];
    if (!entry) return null;
    const idx = entry.reminders.findIndex((r) => r.id === reminderId);
    if (idx < 0) return null;
    const next: PersistentReminder = {
      ...entry.reminders[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    entry.reminders[idx] = next;
    entry.updatedAt = next.updatedAt;
    this.persist();
    return next;
  }

  public deleteReminder(subscriptionId: string, reminderId: string): boolean {
    const entry = this.state.subscriptions[subscriptionId];
    if (!entry) return false;
    const before = entry.reminders.length;
    entry.reminders = entry.reminders.filter((r) => r.id !== reminderId);
    if (entry.reminders.length === before) return false;
    entry.updatedAt = new Date().toISOString();
    this.persist();
    return true;
  }

  public clearSnooze(subscriptionId: string, reminderId: string): void {
    const entry = this.state.subscriptions[subscriptionId];
    if (!entry) return;
    const target = entry.reminders.find((r) => r.id === reminderId);
    if (!target) return;
    target.snoozeUntilIso = null;
    target.updatedAt = new Date().toISOString();
    this.persist();
  }

  public deleteSubscription(subscriptionId: string): boolean {
    if (!this.state.subscriptions[subscriptionId]) return false;
    delete this.state.subscriptions[subscriptionId];
    this.persist();
    return true;
  }

  public recordPushOutcome(subscriptionId: string, ok: boolean, errorMessage?: string): void {
    const entry = this.state.subscriptions[subscriptionId];
    if (!entry) return;
    const nowIso = new Date().toISOString();
    if (ok) {
      entry.lastPushAt = nowIso;
      entry.lastError = null;
    } else {
      entry.lastError = (errorMessage ?? 'Falha ao enviar push').slice(0, 180);
    }
    this.persist();
  }

  public hasDispatched(key: string): boolean {
    return Boolean(this.state.dispatchLog[key]);
  }

  public markDispatched(key: string): void {
    const nowIso = new Date().toISOString();
    this.state.dispatchLog[key] = nowIso;
    this.state.lastDispatchAt = nowIso;
    this.pruneDispatchLog();
    this.persist();
  }

  private pruneDispatchLog(): void {
    const cutoff = Date.now() - 48 * 60 * 60 * 1000;
    const next: Record<string, string> = {};
    for (const [k, iso] of Object.entries(this.state.dispatchLog)) {
      const ts = Date.parse(iso);
      if (Number.isFinite(ts) && ts >= cutoff) {
        next[k] = iso;
      }
    }
    const keys = Object.keys(next);
    if (keys.length > 5000) {
      const sorted = keys
        .map((k) => ({ k, ts: Date.parse(next[k]) }))
        .sort((a, b) => b.ts - a.ts)
        .slice(0, 5000);
      const trimmed: Record<string, string> = {};
      for (const item of sorted) trimmed[item.k] = next[item.k];
      this.state.dispatchLog = trimmed;
    } else {
      this.state.dispatchLog = next;
    }
  }
}

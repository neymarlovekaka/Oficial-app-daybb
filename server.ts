import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as webpush from 'web-push';
import type { PushSubscription } from 'web-push';
import {
  PersistentPushStore,
  hashSubscriptionEndpoint,
  verifyDeviceToken,
  type DevicePlatform,
  type PersistentReminder,
  type StoredDeviceRecord,
} from './server/pushStore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const SCHEDULER_INTERVAL_MS = 20_000;
const MAX_SUBSCRIPTIONS = 1000;
const MAX_REMINDERS_PER_DEVICE = 60;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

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
    console.log('[DAYBB Push] VAPID configurado com sucesso via Secrets do ambiente.');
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

const pushStore = new PersistentPushStore();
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
  const id = t.id.trim().slice(0, 64);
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
    title,
    description: typeof t.description === 'string' ? t.description.trim().slice(0, 180) : '',
    emoji: typeof t.emoji === 'string' ? t.emoji.trim().slice(0, 8) || '🌸' : '🌸',
    reminderTime: sanitizeTime(t.reminderTime),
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

function extractDeviceCredentials(req: Request): { subscriptionId?: string; deviceToken?: string } {
  const headerId = req.header('x-daybb-device-id')?.trim();
  const headerToken = req.header('x-daybb-device-token')?.trim();
  const bodyId = typeof req.body?.subscriptionId === 'string' ? req.body.subscriptionId.trim() : undefined;
  const bodyToken = typeof req.body?.deviceToken === 'string' ? req.body.deviceToken.trim() : undefined;
  return {
    subscriptionId: headerId || bodyId,
    deviceToken: headerToken || bodyToken,
  };
}

function authenticateDevice(req: Request): StoredDeviceRecord | null {
  const { subscriptionId, deviceToken } = extractDeviceCredentials(req);
  if (!subscriptionId || !deviceToken) return null;
  const record = pushStore.getById(subscriptionId);
  if (!record) return null;
  if (!verifyDeviceToken(deviceToken, record.deviceTokenHash)) return null;
  return record;
}

function verifyCronSecret(req: Request): boolean {
  if (!cronSecret) return false;
  const authHeader = req.header('authorization')?.trim() || '';
  const bearer = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const candidate = bearer || req.header('x-cron-secret')?.trim() || '';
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
    pushStore.recordPushOutcome(subscriptionId, true);
    return { ok: true, statusCode: result.statusCode };
  } catch (err: unknown) {
    const statusCode =
      err && typeof err === 'object' && 'statusCode' in err
        ? Number((err as { statusCode?: number }).statusCode)
        : 0;
    const message =
      err && typeof err === 'object' && 'body' in err && typeof (err as { body?: unknown }).body === 'string'
        ? (err as { body: string }).body.slice(0, 140)
        : err instanceof Error
        ? err.message
        : 'Falha ao entregar notificação Push.';

    if (statusCode === 404 || statusCode === 410) {
      pushStore.deleteSubscription(subscriptionId);
      return {
        ok: false,
        statusCode,
        expired: true,
        error: 'Inscrição do dispositivo expirou e foi removida.',
      };
    }

    pushStore.recordPushOutcome(subscriptionId, false, message);
    return { ok: false, statusCode: statusCode || 500, error: message };
  }
}

async function dispatchDueReminders(source: 'interval' | 'cron'): Promise<{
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
    const nowUtc = Date.now();
    const devices = pushStore.listAll();
    checkedDevices = devices.length;

    for (const entry of devices) {
      if (!entry.notificationsEnabled) continue;

      // Convert UTC timestamp into user's saved local clock
      const localMs = nowUtc - entry.tzOffsetMinutes * 60 * 1000;
      const local = new Date(localMs);
      const dateKey = `${local.getUTCFullYear()}-${String(local.getUTCMonth() + 1).padStart(2, '0')}-${String(
        local.getUTCDate()
      ).padStart(2, '0')}`;
      const hhmm = `${String(local.getUTCHours()).padStart(2, '0')}:${String(
        local.getUTCMinutes()
      ).padStart(2, '0')}`;

      for (const rem of entry.reminders) {
        if (!rem.enabled || rem.completed) continue;

        // 1) Persistent server-side snooze dispatch
        if (rem.snoozeUntilIso) {
          const snoozeTs = Date.parse(rem.snoozeUntilIso);
          if (Number.isFinite(snoozeTs) && snoozeTs <= nowUtc) {
            const snoozeKey = `snooze:${entry.subscriptionId}:${rem.id}:${rem.snoozeUntilIso}`;
            if (!pushStore.hasDispatched(snoozeKey)) {
              pushStore.markDispatched(snoozeKey);
              pushStore.clearSnooze(entry.subscriptionId, rem.id);
              const out = await sendPushNotification(entry.subscriptionId, entry.subscription, {
                title: `${rem.emoji} Lembrete adiado: ${rem.title}`,
                body: rem.description || 'Passaram os minutinhos! A Ivi está esperando você.',
                icon: '/pwa-192x192.png',
                badge: '/pwa-192x192.png',
                tag: `daybb-task-${rem.id}`,
                taskId: rem.id,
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

        // 2) Daily scheduled reminder dispatch (idempotent across server restarts)
        if (rem.reminderTime && rem.reminderTime === hhmm) {
          const key = `daily:${entry.subscriptionId}:${dateKey}:${rem.id}:${rem.reminderTime}`;
          if (!pushStore.hasDispatched(key)) {
            pushStore.markDispatched(key);
            const out = await sendPushNotification(entry.subscriptionId, entry.subscription, {
              title: `${rem.emoji} Hora de: ${rem.title}`,
              body: rem.description || 'A Ivi está torcendo por você! Toque para ver sua trilha.',
              icon: '/pwa-192x192.png',
              badge: '/pwa-192x192.png',
              tag: `daybb-task-${rem.id}`,
              taskId: rem.id,
              timeLabel: hhmm,
              emoji: rem.emoji,
              url: '/',
            });
            if (out.ok) sentCount += 1;
            else failedCount += 1;
          }
        }
      }

      // 3) Bedtime wind-down reminder
      if (entry.sleepModeEnabled && entry.bedtime === hhmm) {
        const bedKey = `bed:${entry.subscriptionId}:${dateKey}:${entry.bedtime}`;
        if (!pushStore.hasDispatched(bedKey)) {
          pushStore.markDispatched(bedKey);
          const out = await sendPushNotification(entry.subscriptionId, entry.subscription, {
            title: '🌙 Hora de descansar',
            body: 'Seu modo sono começou! Deixe o celular de lado para dormir mais leve.',
            icon: '/pwa-192x192.png',
            badge: '/pwa-192x192.png',
            tag: 'daybb-bedtime',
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

// Persistent in-process scheduler tick (works whenever server process is running).
// On scale-to-zero hosts, pair this with an external cron calling POST /api/push/dispatch-due.
setInterval(() => {
  void dispatchDueReminders('interval');
}, SCHEDULER_INTERVAL_MS);

function serializePublicDevice(record: StoredDeviceRecord) {
  return {
    subscriptionId: record.subscriptionId,
    platform: record.platform,
    tzOffsetMinutes: record.tzOffsetMinutes,
    notificationsEnabled: record.notificationsEnabled,
    sleepModeEnabled: record.sleepModeEnabled,
    bedtime: record.bedtime,
    reminders: record.reminders,
    lastPushAt: record.lastPushAt ?? null,
    lastError: record.lastError ?? null,
    updatedAt: record.updatedAt,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  // Safe non-sensitive status metadata (NEVER exposes private keys, endpoints, or tokens)
  app.get('/api/push/status', (_req, res) => {
    res.json({
      vapidConfigured,
      keySource: vapidConfigured ? 'env' : 'missing',
      vapidConfigError: vapidConfigured ? null : vapidConfigError,
      storageType: 'persistent-json-file',
      storageReady: pushStore.isReady(),
      schedulerActive: vapidConfigured,
      schedulerIntervalSec: Math.round(SCHEDULER_INTERVAL_MS / 1000),
      cronProtected: Boolean(cronSecret),
      totalSubscriptions: pushStore.countSubscriptions(),
      totalActiveReminders: pushStore.countActiveReminders(),
      lastDispatchAt: pushStore.getLastDispatchAt(),
      serverTimeUtc: new Date().toISOString(),
    });
  });

  app.get('/api/push/public-key', (_req, res) => {
    if (!vapidConfigured || !vapidPublicKey) {
      res.status(503).json({
        error: 'Notificações Push não configuradas: defina VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY no servidor.',
      });
      return;
    }
    res.json({ publicKey: vapidPublicKey });
  });

  app.post('/api/push/subscribe', (req, res) => {
    if (!vapidConfigured) {
      res.status(503).json({
        error: 'Chaves VAPID ausentes no servidor. Configure as Secrets para inscrever dispositivos.',
      });
      return;
    }

    const subscription = sanitizeSubscription(req.body?.subscription);
    if (!subscription) {
      res.status(400).json({ error: 'Assinatura de push inválida ou provedor não autorizado.' });
      return;
    }

    const existingToken =
      req.header('x-daybb-device-token')?.trim() ||
      (typeof req.body?.deviceToken === 'string' ? req.body.deviceToken.trim() : undefined);

    const reminders = Array.isArray(req.body?.reminders)
      ? sanitizeReminders(req.body.reminders)
      : Array.isArray(req.body?.tasks)
      ? sanitizeReminders(req.body.tasks)
      : undefined;

    const outcome = pushStore.upsertSubscription({
      subscription,
      platform: sanitizePlatform(req.body?.platform),
      tzOffsetMinutes: sanitizeTzOffset(req.body?.tzOffsetMinutes),
      notificationsEnabled: Boolean(req.body?.notificationsEnabled ?? true),
      sleepModeEnabled: Boolean(req.body?.sleepModeEnabled ?? true),
      bedtime: normalizeBedtime(req.body?.bedtime),
      reminders,
      existingToken,
      maxSubscriptions: MAX_SUBSCRIPTIONS,
    });

    if ('limitReached' in outcome) {
      res.status(429).json({ error: 'Limite de dispositivos inscritos atingido.' });
      return;
    }

    res.status(outcome.created ? 201 : 200).json({
      ok: true,
      subscriptionId: outcome.record.subscriptionId,
      deviceToken: outcome.deviceToken,
      remindersCount: outcome.record.reminders.length,
    });
  });

  app.post('/api/push/sync', (req, res) => {
    if (!vapidConfigured) {
      res.status(503).json({ error: 'Chaves VAPID ausentes no servidor.' });
      return;
    }

    const subscription = sanitizeSubscription(req.body?.subscription);
    let record = authenticateDevice(req);

    // If renewing from the browser with the same live PushSubscription, verify endpoint hash matches
    if (!record && subscription) {
      const subId = hashSubscriptionEndpoint(subscription.endpoint);
      const existingBySub = pushStore.getById(subId);
      if (!existingBySub) {
        const created = pushStore.upsertSubscription({
          subscription,
          platform: sanitizePlatform(req.body?.platform),
          tzOffsetMinutes: sanitizeTzOffset(req.body?.tzOffsetMinutes),
          notificationsEnabled: Boolean(req.body?.notificationsEnabled ?? true),
          sleepModeEnabled: Boolean(req.body?.sleepModeEnabled ?? true),
          bedtime: normalizeBedtime(req.body?.bedtime),
          reminders: sanitizeReminders(req.body?.reminders ?? req.body?.tasks),
          maxSubscriptions: MAX_SUBSCRIPTIONS,
        });
        if ('limitReached' in created) {
          res.status(429).json({ error: 'Limite de dispositivos atingido.' });
          return;
        }
        res.json({
          ok: true,
          subscriptionId: created.record.subscriptionId,
          deviceToken: created.deviceToken,
          reminders: created.record.reminders,
        });
        return;
      }
      res.status(401).json({ error: 'Credenciais do dispositivo ausentes ou inválidas.' });
      return;
    }

    if (!record) {
      res.status(401).json({ error: 'Dispositivo não autorizado.' });
      return;
    }

    const reminders = sanitizeReminders(req.body?.reminders ?? req.body?.tasks);
    const updated = pushStore.syncDevice(record.subscriptionId, {
      subscription: subscription ?? undefined,
      platform: req.body?.platform ? sanitizePlatform(req.body.platform) : undefined,
      tzOffsetMinutes: sanitizeTzOffset(req.body?.tzOffsetMinutes),
      notificationsEnabled: Boolean(req.body?.notificationsEnabled ?? record.notificationsEnabled),
      sleepModeEnabled: Boolean(req.body?.sleepModeEnabled ?? record.sleepModeEnabled),
      bedtime: normalizeBedtime(req.body?.bedtime ?? record.bedtime),
      reminders,
    });

    if (!updated) {
      res.status(404).json({ error: 'Dispositivo não encontrado.' });
      return;
    }

    res.json({
      ok: true,
      ...serializePublicDevice(updated),
    });
  });

  app.get('/api/push/reminders', (req, res) => {
    const record = authenticateDevice(req);
    if (!record) {
      res.status(401).json({ error: 'Dispositivo não autorizado.' });
      return;
    }
    res.json({
      ok: true,
      ...serializePublicDevice(record),
    });
  });

  app.post('/api/push/reminders', (req, res) => {
    const record = authenticateDevice(req);
    if (!record) {
      res.status(401).json({ error: 'Dispositivo não autorizado.' });
      return;
    }
    if (record.reminders.length >= MAX_REMINDERS_PER_DEVICE) {
      res.status(400).json({ error: 'Limite de lembretes atingido para este dispositivo.' });
      return;
    }
    const reminder = sanitizeReminder(req.body?.reminder ?? req.body);
    if (!reminder) {
      res.status(400).json({ error: 'Dados do lembrete inválidos.' });
      return;
    }
    const saved = pushStore.upsertReminder(record.subscriptionId, reminder);
    res.status(201).json({ ok: true, reminder: saved });
  });

  app.patch('/api/push/reminders/:id', (req, res) => {
    const record = authenticateDevice(req);
    if (!record) {
      res.status(401).json({ error: 'Dispositivo não autorizado.' });
      return;
    }
    const reminderId = req.params.id.trim().slice(0, 64);
    const patch: Partial<Omit<PersistentReminder, 'id' | 'recurrence'>> = {};

    if (typeof req.body?.title === 'string') {
      const t = req.body.title.trim().slice(0, 80);
      if (t) patch.title = t;
    }
    if (typeof req.body?.description === 'string') {
      patch.description = req.body.description.trim().slice(0, 180);
    }
    if (typeof req.body?.emoji === 'string') {
      patch.emoji = req.body.emoji.trim().slice(0, 8) || '🌸';
    }
    if ('reminderTime' in (req.body ?? {})) {
      patch.reminderTime =
        req.body.reminderTime === null || req.body.reminderTime === ''
          ? undefined
          : sanitizeTime(req.body.reminderTime);
    }
    if (typeof req.body?.enabled === 'boolean') {
      patch.enabled = req.body.enabled;
    }
    if (typeof req.body?.completed === 'boolean') {
      patch.completed = req.body.completed;
      if (req.body.completed) {
        patch.snoozeUntilIso = null;
      }
    }
    if (req.body?.clearSnooze === true || req.body?.snoozeUntilIso === null) {
      patch.snoozeUntilIso = null;
    }

    const updated = pushStore.updateReminder(record.subscriptionId, reminderId, patch);
    if (!updated) {
      res.status(404).json({ error: 'Lembrete não encontrado no servidor.' });
      return;
    }
    res.json({ ok: true, reminder: updated });
  });

  app.post('/api/push/reminders/:id/snooze', (req, res) => {
    const record = authenticateDevice(req);
    if (!record) {
      res.status(401).json({ error: 'Dispositivo não autorizado.' });
      return;
    }
    const reminderId = req.params.id.trim().slice(0, 64);
    const minutesRaw = Number(req.body?.minutes ?? 5);
    const minutes = Number.isFinite(minutesRaw) ? Math.min(60, Math.max(1, Math.round(minutesRaw))) : 5;
    const snoozeUntilIso = new Date(Date.now() + minutes * 60 * 1000).toISOString();

    const updated = pushStore.updateReminder(record.subscriptionId, reminderId, {
      enabled: true,
      snoozeUntilIso,
    });

    if (!updated) {
      res.status(404).json({ error: 'Lembrete não encontrado para adiar.' });
      return;
    }

    res.json({ ok: true, reminder: updated, snoozeUntilIso, minutes });
  });

  app.delete('/api/push/reminders/:id', (req, res) => {
    const record = authenticateDevice(req);
    if (!record) {
      res.status(401).json({ error: 'Dispositivo não autorizado.' });
      return;
    }
    const reminderId = req.params.id.trim().slice(0, 64);
    const removed = pushStore.deleteReminder(record.subscriptionId, reminderId);
    if (!removed) {
      res.status(404).json({ error: 'Lembrete não encontrado.' });
      return;
    }
    res.json({ ok: true, deletedId: reminderId });
  });

  app.post('/api/push/unsubscribe', (req, res) => {
    const record = authenticateDevice(req);
    if (record) {
      pushStore.deleteSubscription(record.subscriptionId);
      res.json({ ok: true, removed: true });
      return;
    }
    res.status(401).json({ error: 'Dispositivo não autorizado para cancelar inscrição.' });
  });

  app.post('/api/push/test', async (req, res) => {
    if (!vapidConfigured) {
      res.status(503).json({
        ok: false,
        error: 'Chaves VAPID não configuradas no servidor.',
      });
      return;
    }

    const record = authenticateDevice(req);
    const fallbackSub = sanitizeSubscription(req.body?.subscription);
    const targetSub = record?.subscription ?? fallbackSub;
    const targetId =
      record?.subscriptionId ?? (fallbackSub ? hashSubscriptionEndpoint(fallbackSub.endpoint) : '');

    if (!targetSub || !targetId) {
      res.status(400).json({ ok: false, error: 'Dispositivo ainda não inscrito para Push.' });
      return;
    }

    const title =
      typeof req.body?.title === 'string' && req.body.title.trim()
        ? req.body.title.trim().slice(0, 80)
        : '🐰 Oi! Sou a Ivi!';
    const body =
      typeof req.body?.body === 'string' && req.body.body.trim()
        ? req.body.body.trim().slice(0, 180)
        : 'Notificação Push real enviada pelo servidor do DAYBB!';
    const taskId = typeof req.body?.taskId === 'string' ? req.body.taskId.slice(0, 64) : undefined;
    const emoji = typeof req.body?.emoji === 'string' ? req.body.emoji.slice(0, 8) : '🐰';

    const result = await sendPushNotification(targetId, targetSub, {
      title,
      body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: 'daybb-test',
      taskId,
      emoji,
      timeLabel: 'Agora',
      url: '/',
    });

    if (!result.ok) {
      res.status(result.expired ? 410 : 502).json(result);
      return;
    }

    res.json(result);
  });

  // External cron trigger endpoint (e.g. Cloud Scheduler hitting every minute)
  // Always requires CRON_SECRET in production to prevent unauthorized sweeps.
  app.post('/api/push/dispatch-due', async (req, res) => {
    if (IS_PROD && !cronSecret) {
      res.status(503).json({
        error: 'CRON_SECRET não configurado. Configure esta variável para usar agendador externo em produção.',
      });
      return;
    }
    if (cronSecret && !verifyCronSecret(req)) {
      res.status(401).json({ error: 'Token de cron inválido.' });
      return;
    }
    const summary = await dispatchDueReminders('cron');
    res.json({ ok: true, ...summary });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[DAYBB] Server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();

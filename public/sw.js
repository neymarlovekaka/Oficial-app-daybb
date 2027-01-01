const CACHE_NAME = 'daybb-cache-v4';
const CORE_ASSETS = [
  '/',
  '/manifest.webmanifest',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
  '/assets/ivi/ivi_avatar_clean.png',
];

const IDB_NAME = 'daybb_push_db';
const IDB_VERSION = 1;
const IDB_STORE_AUTH = 'auth';
const IDB_STORE_QUEUE = 'pending_actions';

function openPushDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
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
    req.onerror = () => reject(req.error);
  });
}

async function readDeviceAuthFromDb() {
  try {
    const db = await openPushDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE_AUTH, 'readonly');
      const req = tx.objectStore(IDB_STORE_AUTH).get('device');
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function queuePendingAction(action) {
  try {
    const db = await openPushDb();
    await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE_QUEUE, 'readwrite');
      tx.objectStore(IDB_STORE_QUEUE).add({
        ...action,
        createdAt: new Date().toISOString(),
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore IDB errors silently
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/node_modules/')
  ) {
    return;
  }

  // Always prefer fresh network for HTML navigations, JS, and CSS so new updates show up immediately
  const isAppShell =
    request.mode === 'navigate' ||
    request.destination === 'document' ||
    request.destination === 'script' ||
    request.destination === 'style' ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.css');

  if (isAppShell) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match('/')))
    );
    return;
  }

  // Static images/icons/manifest: fast cache + background refresh
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((res) => {
          if (res && res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});

// Real Background Web Push notification handler (fires even when the browser/app is closed)
self.addEventListener('push', (event) => {
  let payload = {
    title: 'Lembrete da Ivi',
    body: 'Que tal fazer uma pausa gentil e conferir sua rotina?',
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: 'daybb-reminder',
    url: '/',
    taskId: undefined,
    sourceType: 'routine',
    emoji: '🐰',
    timeLabel: 'Agora',
  };

  if (event.data) {
    try {
      const data = event.data.json();
      payload = { ...payload, ...data };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  const isBedtime = payload.sourceType === 'bedtime';
  const options = {
    body: payload.body,
    icon: payload.icon || '/pwa-192x192.png',
    badge: payload.badge || '/pwa-192x192.png',
    tag: payload.tag || 'daybb-reminder',
    renotify: true,
    vibrate: [120, 60, 120],
    data: {
      url: payload.url || '/',
      taskId: payload.taskId || null,
      sourceType: payload.sourceType || 'routine',
      title: payload.title,
      body: payload.body,
      emoji: payload.emoji || '🐰',
      timeLabel: payload.timeLabel || 'Agora',
    },
    actions:
      payload.taskId && !isBedtime
        ? [
            { action: 'complete', title: 'Concluir' },
            { action: 'snooze', title: 'Adiar 5m' },
          ]
        : [{ action: 'open', title: 'Abrir DAYBB' }],
  };

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(payload.title, options),
      self.clients
        .matchAll({ type: 'window', includeUncontrolled: true })
        .then((clientsArr) => {
          for (const client of clientsArr) {
            client.postMessage({
              type: 'DAYBB_PUSH_RECEIVED',
              payload: {
                taskId: payload.taskId || undefined,
                sourceType: payload.sourceType || 'routine',
                title: payload.title,
                body: payload.body,
                emoji: payload.emoji || '🐰',
                timeLabel: payload.timeLabel || 'Agora',
              },
            });
          }
        })
        .catch(() => {}),
    ])
  );
});

async function executeBackgroundAction(action, taskId, sourceType) {
  const creds = await readDeviceAuthFromDb();
  if (!creds || !creds.subscriptionId || !creds.deviceToken) {
    return false;
  }

  const headers = {
    'Content-Type': 'application/json',
    'x-daybb-device-id': creds.subscriptionId,
    'x-daybb-device-token': creds.deviceToken,
  };

  try {
    if (action === 'complete') {
      const res = await fetch(`/api/push/reminders/${encodeURIComponent(taskId)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ completed: true, clearSnooze: true }),
      });
      if (!res.ok) return false;
      await queuePendingAction({ type: 'complete', taskId, sourceType });
      return true;
    }

    if (action === 'snooze') {
      const res = await fetch(`/api/push/reminders/${encodeURIComponent(taskId)}/snooze`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ minutes: 5 }),
      });
      if (!res.ok) return false;
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const action = event.action;
  const taskId = data.taskId || null;
  const sourceType = data.sourceType || 'routine';

  event.waitUntil(
    (async () => {
      const clientsArr = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      // Background complete / snooze without forcing the app to open when closed
      if ((action === 'complete' || action === 'snooze') && taskId) {
        if (clientsArr.length > 0) {
          for (const client of clientsArr) {
            client.postMessage({
              type: action === 'complete' ? 'DAYBB_COMPLETE_TASK' : 'DAYBB_SNOOZE_TASK',
              taskId,
              sourceType,
            });
          }
          // Still confirm server-side right away so state stays consistent
          await executeBackgroundAction(action, taskId, sourceType);
          return;
        }

        const handled = await executeBackgroundAction(action, taskId, sourceType);
        if (handled) {
          return;
        }
      }

      // Default tap (or fallback when offline/no credentials): focus or open app
      let targetUrl = data.url || '/';
      if (action === 'complete' && taskId) {
        targetUrl = `/?completeTask=${encodeURIComponent(taskId)}&sourceType=${encodeURIComponent(sourceType)}`;
      } else if (action === 'snooze' && taskId) {
        targetUrl = `/?snoozeTask=${encodeURIComponent(taskId)}&sourceType=${encodeURIComponent(sourceType)}`;
      }

      for (const client of clientsArr) {
        if ('focus' in client) {
          await client.focus();
          client.postMessage({
            type:
              action === 'complete'
                ? 'DAYBB_COMPLETE_TASK'
                : action === 'snooze'
                ? 'DAYBB_SNOOZE_TASK'
                : 'DAYBB_OPEN_APP',
            taskId,
            sourceType,
          });
          return;
        }
      }
      if (self.clients.openWindow) {
        await self.clients.openWindow(targetUrl);
      }
    })()
  );
});

// Notify open clients when the browser rotates the push subscription endpoint
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsArr) => {
      for (const client of clientsArr) {
        client.postMessage({ type: 'DAYBB_PUSH_SUBSCRIPTION_CHANGED' });
      }
    })
  );
});

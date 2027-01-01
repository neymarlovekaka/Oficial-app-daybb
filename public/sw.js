const CACHE_NAME = 'daybb-cache-v3';
const CORE_ASSETS = [
  '/',
  '/manifest.webmanifest',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
  '/assets/ivi/ivi_avatar_clean.png',
];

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
    body: 'Que tal fazer uma pausa gentil e conferir sua trilha?',
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: 'daybb-reminder',
    url: '/',
    taskId: undefined,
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
      title: payload.title,
      body: payload.body,
      emoji: payload.emoji || '🐰',
      timeLabel: payload.timeLabel || 'Agora',
    },
    actions: payload.taskId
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

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const action = event.action;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsArr) => {
      let targetUrl = data.url || '/';
      if (action === 'complete' && data.taskId) {
        targetUrl = `/?completeTask=${encodeURIComponent(data.taskId)}`;
      } else if (action === 'snooze' && data.taskId) {
        targetUrl = `/?snoozeTask=${encodeURIComponent(data.taskId)}`;
      }

      for (const client of clientsArr) {
        if ('focus' in client) {
          client.focus();
          client.postMessage({
            type:
              action === 'complete'
                ? 'DAYBB_COMPLETE_TASK'
                : action === 'snooze'
                ? 'DAYBB_SNOOZE_TASK'
                : 'DAYBB_OPEN_APP',
            taskId: data.taskId || null,
          });
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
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

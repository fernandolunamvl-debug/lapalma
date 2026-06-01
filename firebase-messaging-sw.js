importScripts('https://www.gstatic.com/firebasejs/10.7.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.7.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey:"AIzaSyCzTX5zfCuEn2hOpGcWe04Zr2NhFvkx56g",
  authDomain:"la-palma-v3.firebaseapp.com",
  projectId:"la-palma-v3",
  storageBucket:"la-palma-v3.firebasestorage.app",
  messagingSenderId:"1037411348846",
  appId:"1:1037411348846:web:fcacdf3fb4ecd82d9b917f"
});

const messaging = firebase.messaging();

// ── Cache ──
const CACHE_NAME = 'lapalma-menu-v10';
const STATIC_ASSETS = ['/icon-192.png','/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(STATIC_ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME && k !== 'lp-push-data').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.hostname.includes('firebaseio.com')) return;
  if (url.hostname.includes('googleapis.com')) return;
  if (url.hostname.includes('gstatic.com')) return;
  if (url.hostname.includes('firebasestorage.googleapis.com')) return;
  if (e.request.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/')) {
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
    return;
  }
  if (url.pathname.match(/\.(png|jpg|jpeg|gif|webp|svg|woff2?|ttf|eot|css)$/) || url.hostname === 'cdnjs.cloudflare.com' || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE_NAME).then(cache => cache.put(e.request, c)); } return r; });
    }));
    return;
  }
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE_NAME).then(cache => cache.put(e.request, c)); } return r; }).catch(() => caches.match(e.request)));
});

// ── Background push: data-only message → we show the notification ──
messaging.onBackgroundMessage((payload) => {
  const data = payload.data || {};
  const title = data.title || 'La Palma';
  const telefono = data.telefono || '';

  // Save telefono in cache for iOS fallback
  if (telefono) {
    caches.open('lp-push-data').then(cache => {
      cache.put('/__track_tel__', new Response(telefono));
    }).catch(() => {});
  }

  const options = {
    body: data.body || '',
    icon: self.location.origin + '/icon-192.png',
    badge: self.location.origin + '/icon-192.png',
    vibrate: [200, 100, 200],
    tag: 'lapalma-order',
    renotify: true,
    requireInteraction: true,
    data: { telefono: telefono }
  };

  // Add image if present
  if (data.imageUrl) {
    options.image = data.imageUrl;
  }

  return self.registration.showNotification(title, options);
});

// ── Notification click: open tracker ──
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const telefono = e.notification.data?.telefono || '';
  const url = telefono ? '/?track=' + encodeURIComponent(telefono) : '/';

  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windowClients => {
      // Find existing app window (not POS/panel/admin)
      for (const client of windowClients) {
        if (client.url.includes(self.location.origin) &&
            !client.url.includes('/pos/') &&
            !client.url.includes('/panel/') &&
            !client.url.includes('/admin/')) {
          return client.navigate(url).then(c => c.focus());
        }
      }
      // No window open
      return clients.openWindow(url);
    })
  );
});

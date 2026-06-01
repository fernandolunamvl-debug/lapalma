const CACHE_NAME = 'lapalma-menu-v5';
const STATIC_ASSETS = ['/icon-192.png','/icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE_NAME).then(c=>c.addAll(STATIC_ASSETS)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE_NAME).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if(e.request.method!=='GET') return;
  const url=new URL(e.request.url);
  // No interceptar la sección de diamantes: tiene su propio service worker
  if(url.pathname.startsWith('/diamantes')) return;
  if(url.hostname.includes('firebaseio.com')) return;
  if(url.hostname.includes('googleapis.com')&&!url.hostname.includes('firebasestorage')) return;
  if(url.hostname.includes('gstatic.com')) return;
  if(e.request.mode==='navigate'||url.pathname.endsWith('.html')||url.pathname.endsWith('/')) {
    e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)));
    return;
  }
  // Imágenes (locales o de Firebase Storage) + fonts/css: cache-first
  if(url.pathname.match(/\.(png|jpg|jpeg|gif|webp|svg|woff2?|ttf|eot|css)$/)||url.hostname==='firebasestorage.googleapis.com'||url.hostname==='cdnjs.cloudflare.com'||url.hostname==='fonts.googleapis.com'||url.hostname==='fonts.gstatic.com') {
    e.respondWith(caches.match(e.request).then(cached=>{
      if(cached) return cached;
      return fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(CACHE_NAME).then(cache=>cache.put(e.request,c));}return r;});
    }));
    return;
  }
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(CACHE_NAME).then(cache=>cache.put(e.request,c));}return r;}).catch(()=>caches.match(e.request)));
});

// Push notification click - open tracker with phone number
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const telefono = e.notification.data?.telefono || '';
  const url = telefono ? '/?track=' + encodeURIComponent(telefono) : '/';
  e.waitUntil(clients.openWindow(url));
});

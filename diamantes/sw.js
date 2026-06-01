const CACHE_NAME = 'lapalma-diamantes-v1';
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
  // Nunca cachear Firestore/Firebase: precios y pedidos siempre frescos
  if(url.hostname.includes('firebaseio.com')) return;
  if(url.hostname.includes('googleapis.com')&&!url.hostname.includes('firebasestorage')) return;
  if(url.hostname.includes('gstatic.com')) return;
  // HTML/navegación: network-first (siempre intenta versión fresca)
  if(e.request.mode==='navigate'||url.pathname.endsWith('.html')||url.pathname.endsWith('/')) {
    e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)));
    return;
  }
  // Íconos, fuentes, css: cache-first
  if(url.pathname.match(/\.(png|jpg|jpeg|gif|webp|svg|woff2?|ttf|eot|css)$/)||url.hostname==='fonts.googleapis.com'||url.hostname==='fonts.gstatic.com') {
    e.respondWith(caches.match(e.request).then(cached=>{
      if(cached) return cached;
      return fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(CACHE_NAME).then(cache=>cache.put(e.request,c));}return r;});
    }));
    return;
  }
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(CACHE_NAME).then(cache=>cache.put(e.request,c));}return r;}).catch(()=>caches.match(e.request)));
});

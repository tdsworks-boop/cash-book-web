// Keeps a copy of the app so it opens without internet. The network always wins when it is there,
// so a new version shows on the next open. Books and entries are never stored here.
const CACHE = 'cashbook-v16';
const CORE = ['/', '/app.js', '/lib/supabase.js', '/manifest.webmanifest', '/fonts/figtree-latin.woff2', '/fonts/figtree-latin-ext.woff2',
  '/icons/icon-192.png', '/lib/jspdf.umd.min.js', '/lib/jspdf.plugin.autotable.min.js', '/lib/cbfont.js', '/lib/devafont.js', '/lib/exceljs.min.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const key = e.request.mode === 'navigate' ? '/' : u.pathname;
  const net = fetch(e.request).then(r => {
    if (r.ok && r.type === 'basic' && !r.redirected) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(key, copy))); }
    return r;
  });
  const saved = () => caches.match(key);
  const slow = new Promise(r => setTimeout(r, 4000)).then(saved);
  e.respondWith(Promise.race([net.catch(saved), slow.then(r => r || net)]).then(r => r || Response.error()));
});

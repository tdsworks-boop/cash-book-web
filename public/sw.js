// Keeps a copy of the app so it opens without internet. The network always wins when it is there,
// so a new version shows on the next open. Books and entries are never stored here.
// The app's page is /app. The front door (/) shows the landing page to visitors, and the app to
// everyone who has opened the app in this browser before, as it did when the app lived at /.
const CACHE = 'cashbook-v33', VISITOR = 'rezgari-visitor', APP = '/app';
const CORE = [APP, '/app.js', '/lib/supabase.js', '/manifest.webmanifest', '/fonts/figtree-latin.woff2', '/fonts/figtree-latin-ext.woff2',
  '/icons/icon-192.png', '/lib/jspdf.umd.min.js', '/lib/jspdf.plugin.autotable.min.js', '/lib/cbfont.js', '/lib/devafont.js', '/lib/exceljs.min.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== VISITOR).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const page = e.request.mode === 'navigate';
  // the landing page is never kept: it needs the internet, the app doesn't
  if (u.pathname.startsWith('/welcome')) return;
  if (page && u.pathname === '/') {
    e.respondWith(caches.has(VISITOR).then(v => v ? fetch(e.request).catch(() => serve(new Request(APP), APP, e)) : serve(new Request(APP), APP, e)));
    return;
  }
  e.respondWith(serve(e.request, page ? APP : u.pathname, e));
});
function serve(req, key, e) {
  const net = fetch(req).then(r => {
    if (r.ok && r.type === 'basic' && !r.redirected) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(key, copy))); }
    return r;
  });
  const saved = () => caches.match(key);
  const slow = new Promise(r => setTimeout(r, 4000)).then(saved);
  return Promise.race([net.catch(saved), slow.then(r => r || net)]).then(r => r || Response.error());
}

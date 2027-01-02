// Keeps a copy of the app so it opens without internet. The network always wins when it is there,
// so a new version shows on the next open. Books and entries are never stored here.
// The app's page is /app. The front door (/) is always asked from the network: its door.js sends people
// who are signed in, or have books here, on to /app. Without internet, or when it is very slow, / is the app,
// which shows its sign-in page to anyone signed out.
const CACHE = 'cashbook-v34', APP = '/app';
const CORE = [APP, '/app.js', '/lib/supabase.js', '/manifest.webmanifest', '/fonts/figtree-latin.woff2', '/fonts/figtree-latin-ext.woff2',
  '/icons/icon-192.png', '/lib/jspdf.umd.min.js', '/lib/jspdf.plugin.autotable.min.js', '/lib/cbfont.js', '/lib/devafont.js', '/lib/exceljs.min.js', '/welcome/door.js', '/signin/signin.js', '/signin/signin.css'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), p = u.pathname;
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // the landing page is never kept: it needs the internet, the app doesn't
  if (p.startsWith('/welcome') && p !== '/welcome/door.js') return;
  // only the app's own page is kept as the app. Any other page is passed on, with the app in its place offline
  if (e.request.mode === 'navigate' && p !== APP) e.respondWith(pass(e.request));
  else e.respondWith(serve(e.request, p, e));
});
function pass(req) {
  const net = fetch(req), app = () => caches.match(APP);
  const slow = new Promise(r => setTimeout(r, 4000)).then(app);
  return Promise.race([net.catch(app), slow.then(r => r || net)]).then(r => r || Response.error());
}
function serve(req, key, e) {
  const net = fetch(req).then(r => {
    if (r.ok && r.type === 'basic' && !r.redirected) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(key, copy))); }
    return r;
  });
  const saved = () => caches.match(key);
  const slow = new Promise(r => setTimeout(r, 4000)).then(saved);
  return Promise.race([net.catch(saved), slow.then(r => r || net)]).then(r => r || Response.error());
}

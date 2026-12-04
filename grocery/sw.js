// Offline support for the billing app and the online shop page.
// Pages: try the internet first (so updates arrive), fall back to the saved copy.
// Other files (scripts, icons): use the saved copy, refresh it in the background.
const CACHE = 'grocery-v8.9';
const FILES = ['./', 'index.html', 'shop.html', 'pay.html', 'scanner.html', 'passbook.html', 'owner.html', 'rider.html', 'zxing.min.js', 'xlsx.full.min.js', 'icon-192.png', 'icon-512.png', 'app.webmanifest', 'shop.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.add(f).catch(() => {})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return; // sync server, fonts, CDNs: straight to the internet
  const page = r.mode === 'navigate' || /\.html?$/.test(u.pathname) || u.pathname.endsWith('/');
  if (page) {
    e.respondWith(Promise.race([fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(u.pathname, cp)); } return res; }), new Promise((_, rej) => setTimeout(rej, 6000))])
      .catch(() => caches.match(u.pathname).then(m => m || caches.match(r, {ignoreSearch: true})).then(m => m || caches.match('index.html'))));
    return;
  }
  e.respondWith(caches.match(r, {ignoreSearch: true}).then(m => { const net = fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); } return res; }); return m || net; }));
});

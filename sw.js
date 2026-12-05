// Offline support for the billing app and the online shop page.
// Pages: try the internet first (so updates arrive), fall back to the saved copy.
// Other files (scripts, icons): use the saved copy, refresh it in the background.
const CACHE = 'grocery-v9.8';
const FILES = ['./', 'index.html', 'passbook.html', 'owner.html', 'zxing.min.js', 'xlsx.full.min.js', 'icon-192.png', 'icon-512.png', 'app.webmanifest', 'owner.webmanifest', 'owner-192.png', 'owner-512.png', 'passbook.webmanifest', 'passbook-192.png', 'passbook-512.png', 'qrcode.min.js'];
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
// Owner View phone notifications: the push is empty — the phone fetches the locked alert and unlocks it with its own key.
const nb = s => { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
function nIdb() { return new Promise((res, rej) => { const r = indexedDB.open('ownerview', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
async function nGet(k) { try { const d = await nIdb(); return await new Promise(res => { const q = d.transaction('k').objectStore('k').get(k); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }); } catch (e) { return null; } }
async function nAlert() {
  const n = await nGet('notify'); if (!n || !n.k) return {t: 'Shop alert', b: 'Open Owner View to see it.'};
  try {
    const r = await fetch(n.api + '/a/' + n.id, {cache: 'no-store'}); if (!r.ok) throw 0; const p = (await r.text()).split('.');
    const pt = new Uint8Array(await crypto.subtle.decrypt({name: 'AES-GCM', iv: nb(p[0])}, n.k, nb(p[1]))), body = pt.subarray(1);
    let txt; if (pt[0]) { const st = new Blob([body]).stream().pipeThrough(new DecompressionStream('gzip')); txt = await new Response(st).text(); } else txt = new TextDecoder().decode(body);
    return JSON.parse(txt);
  } catch (e) { return {t: n.shop || 'Shop alert', b: 'Open Owner View to see it.'}; }
}
self.addEventListener('push', e => {
  e.waitUntil(nAlert().then(a => self.registration.showNotification(a.t || 'Shop alert', {body: a.b || '', tag: a.tag || 'shop', renotify: true, icon: 'owner-192.png', badge: 'owner-192.png', data: {url: 'owner.html'}})));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(L => { for (const c of L) if (/owner\.html/.test(c.url)) return c.focus(); return self.clients.openWindow('owner.html'); }));
});

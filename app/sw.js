/* Transcity offline cache (browser service worker; no library). Stores the app shell and the static timetables after the
 * first load so planning works without signal. Network first for the page itself, cache first for everything else. */
const CACHE = 'transcity-v1.8.3';
const SHELL = ['./', 'index.html', 'css/tokens.css', 'css/app.css', 'js/kit.js', 'js/map-config.js', 'js/map.js', 'js/backend.js', 'js/admin.js', 'css/v1.css', 'css/admin.css', 'data/cities-in.json', 'geo/mumbai-basemap.json', 'vendor/images/marker-icon.png', 'js/app.js', 'vendor/leaflet.js', 'vendor/leaflet.css', 'manifest.webmanifest', 'img/transcity-logo-lockup-192.png', 'img/transcity-logo-lockup-512.png', 'img/favicon.svg', 'img/favicon.ico', 'img/favicon-32.png', 'img/apple-touch-icon.png'];
const DATA = ['data/data.json?v=1.8.3', 'data/unified.json?v=1.8.3', 'data/platforms.json?v=1.8.3', 'data/pune/data.json?v=1.8.3', 'data/pune/unified.json?v=1.8.3', 'data/pune/platforms.json?v=1.8.3', 'data/msrtc.json?v=1.8.3', 'engine/transcity-engine.js', 'engine/transcity-advisor.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => Promise.all([...SHELL, ...DATA].map(u => c.add(u).catch(() => null))))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // the API is never cached: profiles, switches and analytics always go to the server
  if (u.pathname.startsWith('/api/')) return;
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html')))); return; }
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; })));
});

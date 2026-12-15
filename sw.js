// App-shell cache so the app opens offline. Network-first, so updates show up right away.
const CACHE = 'kenta-v4';
const SHELL = ['./', 'index.html', 'styles.css', 'manifest.webmanifest', 'js/app.js', 'js/db.js', 'js/curriculum.js',
  'js/gemini.js', 'js/audio.js', 'js/prompts.js', 'js/live.js', 'js/mic-worklet.js', 'js/srs.js', 'js/lessons.js', 'js/decks.js',
  'js/decks/index.js', 'js/decks/section11.js',
  'vendor/ts-fsrs.mjs', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request)));
});

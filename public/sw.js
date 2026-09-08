// App-shell cache so the app opens (and works offline) without a network round trip.
// Bump CACHE_NAME whenever a cached asset changes so clients pick up the new version.
const CACHE_NAME = 'filament-organize-v1';
const ASSETS = [
  '.',
  'index.html',
  'style.css',
  'app.js',
  'db.js',
  'schema.sql',
  'manifest.json',
  'vendor/sql.js/sql-wasm.js',
  'vendor/sql.js/sql-wasm.wasm',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  event.respondWith(caches.match(event.request).then((cached) => cached || fetch(event.request)));
});

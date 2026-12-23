const CACHE_NAME = 'caderno-docente-v1.1.1';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './js/app.js',
  './js/icons.js',
  './js/crypto.js',
  './js/storage.js',
  './js/defaults.js',
  './js/utils.js',
  './js/views/today.js',
  './js/views/groups.js',
  './js/views/gradebook.js',
  './js/views/planning.js',
  './js/views/scheduler.js',
  './js/views/calendar.js',
  './js/views/settings.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Never cache API / sync requests
  if (url.pathname.includes('/.netlify/functions/') || event.request.method !== 'GET') {
    return;
  }

  // Only handle same-origin assets
  if (url.origin !== self.location.origin) {
    return;
  }

  // Network-first when online (so updates apply immediately), cache fallback when offline
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});

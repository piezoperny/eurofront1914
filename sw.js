const CACHE_NAME = 'eurofront1914-v17.0.2';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './icons/favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './js/core/constants.js',
  './js/maps/europe1914.js',
  './js/maps/europe1917.js',
  './js/maps/balkan1912.js',
  './js/engine/map-builder.js',
  './js/engine/state.js',
  './js/engine/immersion.js',
  './js/engine/ministry.js',
  './js/engine/diplomacy.js',
  './js/engine/economy.js',
  './js/engine/espionage-news.js',
  './js/engine/combat-nav.js',
  './js/engine/ai.js',
  './js/render/sprites.js',
  './js/render/canvas.js',
  './js/ui/hud.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      await Promise.all(
        PRECACHE_ASSETS.map(url =>
          fetch(new Request(url, { cache: 'reload' })).then(res => {
            if (!res.ok) throw new Error(`Failed to precache ${url}: ${res.status}`);
            return cache.put(url, res);
          })
        )
      );
      // Activate immediately on first install; wait for user confirmation on updates so active battles are never interrupted
      if (!self.registration.active) {
        await self.skipWaiting();
      }
    })
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key.startsWith('eurofront1914-') && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(cached => {
      if (cached) return cached;
      return fetch(req)
        .then(res => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => {
          if (req.mode === 'navigate') {
            return caches.match('./index.html');
          }
          throw new Error('Offline cache miss');
        });
    })
  );
});

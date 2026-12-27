const CACHE_NAME = 'folix-v2.0.0';

const PRECACHE_ASSETS = [
  '/',
  '/tools',
  '/editor',
  '/image',
  '/word',
  '/excel',
  '/powerpoint',
  '/batch',
  '/compare',
  '/forms',
  '/manifest.json',
  '/favicon.ico',
  '/icon.png',
  '/hero-suite.webp',
  '/hero-suite-light.webp',
  '/hero-tools.webp',
  '/hero-tools-light.webp',
  '/engines/pdf.worker.min.mjs',
];

// Install Service Worker and precache core shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
      .catch((err) => {
        console.warn('Precache failed for some assets, continuing offline registration:', err);
      })
  );
});

// Activate and purge legacy caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (key.startsWith("folix-") && key !== CACHE_NAME) {
              return caches.delete(key);
            }
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

// Stale-while-revalidate fetch strategy
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // Only handle GET requests and http/https scheme
  if (url.origin !== self.location.origin || request.method !== 'GET' || !url.protocol.startsWith('http')) {
    return;
  }

  // Handle document workers & static media with cache-first
  if (
    url.pathname.endsWith('.mjs') ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.ico') ||
    url.pathname.endsWith('.svg') ||
    url.pathname.includes('/_next/static/')
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        });
      })
    );
    return;
  }

  // Network first with cache fallback for HTML pages
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        // Offline root fallback
        return caches.match('/');
      })
  );
});

/**
 * Service worker for the door scanner (/scan only). It lets the scanner page open with no signal.
 *
 * Cached: the /scan page itself and Next.js's versioned static files (/_next/static).
 * NEVER cached: API answers (another origin; they carry names), anything else on the site.
 * Guest data for offline use lives in IndexedDB, managed by the page (src/lib/scanner/store.ts).
 */
const CACHE = 'sns-scan-v1';
const SHELL = '/scan';

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        fetch(SHELL, { credentials: 'same-origin', cache: 'no-store' }).then((response) =>
          cacheable(response) ? cache.put(SHELL, response) : undefined,
        ),
      )
      .catch(() => undefined),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

/** Only plain same-origin 200s: never a redirect to the sign-in page or an error page. */
function cacheable(response) {
  return response && response.ok && response.type === 'basic' && !response.redirected;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // The scanner page: network first (always the latest), the saved copy when there's no signal.
  if (request.mode === 'navigate' && (url.pathname === SHELL || url.pathname.startsWith(`${SHELL}/`))) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (cacheable(response)) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(SHELL, copy));
          }
          return response;
        })
        .catch(() => caches.match(SHELL).then((cached) => cached || Response.error())),
    );
    return;
  }

  // Versioned build files never change: cache first.
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (cacheable(response)) {
              const copy = response.clone();
              caches.open(CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
  }
});

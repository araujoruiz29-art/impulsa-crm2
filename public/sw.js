// Lightweight installable PWA Service Worker for impulsa CRM.
// Passes all navigations, redirects, API calls, and cross-origin requests natively to the browser
// so auth redirects (307 -> /login) and live CRM data never fail with ERR_FAILED.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", () => {
  // Intentionally delegate to native browser networking without event.respondWith
  // so 307 redirects, Meta SDK scripts, and uncached routes never resolve to undefined.
});

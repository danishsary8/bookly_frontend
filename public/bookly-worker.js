/* global self, caches */
const cacheName = "bookly-offline-v1";
const offlinePage = "/bookly-offline.html";

self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.add(new Request(offlinePage, { cache: "reload", credentials: "omit" })),
  ));
});

// Let an update activate after tabs using the old worker close.
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith("bookly-offline-") && key !== cacheName)
    .map(key => caches.delete(key)))));
});

self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET" || request.mode !== "navigate") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname !== "/" || url.search) return;
  event.respondWith(fetch(request).catch(async error => {
    const cache = await caches.open(cacheName);
    const fallback = await cache.match(offlinePage);
    if (fallback) return fallback;
    throw error;
  }));
});

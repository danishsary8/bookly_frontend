/*
 * Bookly service worker. Its only job is to make the shop installable
 * (Chrome / Edge on Android and desktop). It does not cache anything: every
 * request goes to the network exactly as without it, so prices, stock and
 * new releases are never stale. Page navigations that fail while offline
 * fall back to a short offline message.
 */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(
      () =>
        new Response(
          '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bookly</title><body style="margin:0;display:grid;place-items:center;min-height:100vh;font-family:system-ui,sans-serif;background:#F6F7FB;color:#0E1335;text-align:center;padding:24px"><div><h1 style="font-size:22px">You\'re offline</h1><p>Check your connection, then try again.</p></div>',
          { headers: { "Content-Type": "text/html; charset=utf-8" } },
        ),
    ),
  );
});

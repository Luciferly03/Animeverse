const CACHE_NAME = "animeverse-shell-v109";
const APP_SHELL = [
  "/",
  "/index.html",
  "/canonical.js?v=20270101-p4a-unslop-v1",
  "/auth.js?v=20270101-p4a-unslop-v1",
  "/manga-bridge.js?v=20270101-p4a-unslop-v1",
  "/styles.css?v=20270101-p4a-unslop-v1",
  "/app.js?v=20261231-p3-5-library-v1",
  "/library-ux.js?v=20261231-p3-5-library-v1",
  "/library-ux.css?v=20261231-p3-5-library-v1",
  "/avatar-studio.js?v=20261231-p3-avatar-v1",
  "/sync.js?v=20261231-p3-avatar-v1",
  "/profile.js?v=20261231-p3-avatar-v1",
  "/profile-showcase.js?v=20270101-p4a-unslop-v1",
  "/profile-showcase.css?v=20270101-p4a-unslop-v1",
  "/friends.js?v=20261231-p1-v2",
  "/chat.js?v=20270101-p4a-unslop-v1",
  "/manifest.json",
  "/icons/animeverse.svg",
  "/sw-update.js?v=20270101-p4a-unslop-v1",
  "/sw-update.css?v=20270101-p4a-unslop-v1",
  "/custom-lists.js?v=20261227-pr94-v1",
  "/motion.js?v=20261230-pr110-v1",
  "/custom-lists.css?v=20261227-pr94-v1"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith("animeverse-shell-") && key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  // Always prefer the newest app shell. Fall back to the last known-good HTML
  // only when the network is unavailable (offline/PWA use).
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put("/index.html", response.clone());
        }
        return response;
      } catch {
        return (await caches.match("/index.html")) || Response.error();
      }
    })());
    return;
  }

  // Revalidate JS and CSS on every online request. This prevents a deploy from
  // mixing a newly served HTML shell with stale cache-first application code.
  if (request.destination === "script" || request.destination === "style") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request, { cache: "no-store" });
        if (response.ok && response.type === "basic") {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      } catch {
        return (await caches.match(request)) || Response.error();
      }
    })());
    return;
  }

  // Images, fonts, and other static assets remain cache-first for offline speed.
  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
        const response = await fetch(request);
    if (response.ok && response.type === "basic") {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response.clone());
    }
    return response;
  })());
});

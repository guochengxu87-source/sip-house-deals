const CACHE_NAME = "sip-pwa-v3-cb8a0dba";
const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./manifest.webmanifest",
  "./data/core.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then(async (keys) => {
      const oldKeys = keys.filter((k) => k.startsWith("sip-pwa-") && k !== CACHE_NAME);
      await Promise.all(oldKeys.map((k) => caches.delete(k)));
      await self.clients.claim();
      if (oldKeys.length) {
        const list = await self.clients.matchAll({ type: "window" });
        list.forEach((client) => client.postMessage({ type: "PWA_UPDATED", version: CACHE_NAME }));
      }
    })
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

async function networkFirst(req, fallbackUrl) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const netResp = await fetch(req);
    if (netResp && netResp.ok) {
      cache.put(req, netResp.clone());
    }
    return netResp;
  } catch (err) {
    const cached = await cache.match(req);
    if (cached) return cached;
    if (fallbackUrl) {
      const fb = await cache.match(fallbackUrl);
      if (fb) return fb;
    }
    throw err;
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(req);
  if (cached) return cached;
  const netResp = await fetch(req);
  if (netResp && netResp.ok) {
    cache.put(req, netResp.clone());
  }
  return netResp;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    event.respondWith(networkFirst(req, "./index.html"));
    return;
  }
  if (url.pathname.endsWith(".webp") || url.pathname.includes("/icons/")) {
    event.respondWith(cacheFirst(req));
    return;
  }
  if (url.pathname.endsWith(".json") || url.pathname.endsWith(".css") || url.pathname.endsWith(".js") || url.pathname.endsWith(".webmanifest")) {
    event.respondWith(networkFirst(req));
  }
});

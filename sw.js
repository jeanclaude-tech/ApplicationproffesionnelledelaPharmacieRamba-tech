
const CACHE_NAME = "ramba-erp-v2";
const SUPABASE_CDN =
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    await cache.addAll([
      "./",
      "./index.html",
      "./manifest.json",
      "./icon.svg"
    ]);

    // Kubika Supabase JS igihe internet ihari
    try {
      const response = await fetch(SUPABASE_CDN);
      if (response.ok) {
        await cache.put(SUPABASE_CDN, response);
      }
    } catch (error) {
      console.log("CDN non disponible");
    }

    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();

    await Promise.all(
      keys
        .filter(key =>
          key.startsWith("ramba-erp-") &&
          key !== CACHE_NAME
        )
        .map(key => caches.delete(key))
    );

    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET") return;

  // Ntukabike amakuru ya Supabase
  if (url.hostname.includes("supabase.co")) return;

  const isApp = url.origin === self.location.origin;
  const isCDN = url.href.startsWith(
    "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"
  );

  if (!isApp && !isCDN) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        return await caches.match("./index.html") ||
               await caches.match("./");
      })
    );
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);

    if (cached) return cached;

    try {
      const response = await fetch(request);

      if (response.ok) {
        await cache.put(request, response.clone());
      }

      return response;
    } catch (error) {
      return new Response("Offline - ressource indisponible", {
        status: 503
      });
    }
  })());
});

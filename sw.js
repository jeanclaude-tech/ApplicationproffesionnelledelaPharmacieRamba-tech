
const CACHE_NAME = "ramba-erp-offline-v3";

const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon.svg"
];

const SUPABASE_CDN =
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";

// INSTALL
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    // Kubika amafayili y'ingenzi
    for (const file of APP_SHELL) {
      try {
        const response = await fetch(file);
        if (response.ok) {
          await cache.put(file, response);
        }
      } catch (error) {
        console.log("Fichier non disponible:", file);
      }
    }

    // Kubika Supabase JS
    try {
      const response = await fetch(SUPABASE_CDN);

      if (response.ok) {
        await cache.put(SUPABASE_CDN, response);
      }
    } catch (error) {
      console.log("Supabase CDN indisponible");
    }

    await self.skipWaiting();
  })());
});

// ACTIVATE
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

// FETCH
self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Ntitubike amakuru ya Supabase API
  if (
    url.hostname.includes("supabase.co") &&
    !url.hostname.includes("cdn.jsdelivr.net")
  ) {
    return;
  }

  const isLocal = url.origin === self.location.origin;
  const isSupabaseCDN =
    url.origin === "https://cdn.jsdelivr.net" &&
    url.pathname.startsWith("/npm/@supabase/supabase-js@2");

  if (!isLocal && !isSupabaseCDN) return;

  // Pages: network first, offline fallback
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);

        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put("./index.html", response.clone());
        }

        return response;
      } catch (error) {
        return (
          await caches.match("./index.html") ||
          await caches.match("./")
        );
      }
    })());

    return;
  }

  // CSS, JS, images and other local resources
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);

    if (cached) {
      // Kuvugurura cache iyo internet ihari
      fetch(request).then(response => {
        if (response.ok) {
          cache.put(request, response);
        }
      }).catch(() => {});

      return cached;
    }

    try {
      const response = await fetch(request);

      if (response.ok) {
        await cache.put(request, response.clone());
      }

      return response;
    } catch (error) {
      return new Response(
        "Ressource indisponible hors ligne.",
        {
          status: 503,
          headers: {
            "Content-Type": "text/plain; charset=utf-8"
          }
        }
      );
    }
  })());
});

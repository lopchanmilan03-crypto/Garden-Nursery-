/* Garden Restaurant Ops — installable PWA shell cache */
const CACHE = "garden-ops-v16";
const PRECACHE = [
  "/",
  "/admin",
  "/employee",
  "/kitchen",
  "/cashier",
  "/manifest.webmanifest",
  "/brand/garden-mark-128.png",
  "/payments/esewa-qr.jpg",
  "/icons/v2/icon-192.png",
  "/icons/v2/icon-512.png",
  "/icons/v2/apple-touch-icon.png",
  "/icons/v2/maskable-512.png",
  "/favicon.ico",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        Promise.all(
          PRECACHE.map((url) =>
            cache.add(url).catch(() => {
              /* skip missing / auth-blocked routes */
            }),
          ),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

function putCache(request, response) {
  if (!response || !response.ok) return response;
  const copy = response.clone();
  caches.open(CACHE).then((cache) => cache.put(request, copy));
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache the worker script or API / RSC flight traffic.
  if (
    url.pathname === "/sw.js" ||
    url.pathname.startsWith("/api/") ||
    (url.pathname.includes("/_next/") &&
      !url.pathname.startsWith("/_next/static/"))
  ) {
    return;
  }

  // App shell / navigations: network first, cache fallback
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((res) => putCache(request, res))
        .catch(() =>
          caches.match(request).then((r) => r || caches.match("/")),
        ),
    );
    return;
  }

  // Built static assets + icons + fonts: cache first
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.endsWith(".woff2") ||
    url.pathname === "/manifest.webmanifest"
  ) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => putCache(request, res)),
      ),
    );
  }
});

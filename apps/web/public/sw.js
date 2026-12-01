// The service worker makes ManaWorks Vault installable. Pages always come from the server, so sign-in and
// updates take effect at once; only the install metadata and artwork are kept for offline use.
const CACHE_NAME = "mana-vault-shell-v4";
const STATIC_FILES = ["/manifest.webmanifest", "/brand.css", "/icon.svg", "/icon-192.png", "/icon-512.png"];

self.addEventListener("install", (event) => {
  // Reused URLs may still have a fresh HTTP response from the previous installation.
  const assets = STATIC_FILES.map((path) => new Request(path, { cache: "reload" }));
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(assets)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || !STATIC_FILES.includes(url.pathname)) return;
  event.respondWith(caches.match(request, { cacheName: CACHE_NAME }).then((cached) => cached || fetch(request)));
});

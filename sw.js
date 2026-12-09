/* CodeIn City · Service Worker cache-first ringan untuk kepingan Lukisan Dipanggang Dunia v4.
   Membuat perpindahan antar-area ulang & kunjungan kedua instan tanpa unduhan ulang. */
const VERSI = "codein-dunia-v4-1";

self.addEventListener("install", e => {
  e.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k.startsWith("codein-dunia-") && k !== VERSI).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const u = new URL(e.request.url);
  if (u.origin !== self.location.origin) return;
  const cacheable = u.pathname.includes("/assets/dunia-v4/") || u.pathname.includes("/assets/maps/");
  if (!cacheable) return;
  e.respondWith(
    caches.open(VERSI).then(c =>
      c.match(e.request).then(hit => {
        if (hit) return hit;
        return fetch(e.request).then(res => {
          if (res && res.ok) c.put(e.request, res.clone());
          return res;
        });
      })
    )
  );
});

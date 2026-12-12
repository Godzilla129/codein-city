/* CodeIn City · Service Worker ringan untuk Lukisan Dipanggang Dunia v4.
   - Kepingan lukisan (assets/dunia-v4/<area>/<lapis>/c_*.webp?v=<sidik>): cache-first. Alamatnya memuat sidik lukisan
     dari manifest, jadi lukisan baru selalu punya alamat baru dan tidak pernah tertukar dengan versi lama.
   - manifest.json, peta .tmj, dan pratinjau: network-first (cadangan cache saat luring). Dulu semuanya cache-first
     tanpa versi, sehingga pengunjung lama terus melihat lukisan & tabrakan lama setelah peta diperbarui. */
const VERSI = "codein-dunia-v4-4";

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

function cacheDulu(req) {
  return caches.open(VERSI).then(c =>
    c.match(req).then(hit => hit || fetch(req).then(res => {
      if (res && res.ok) c.put(req, res.clone());
      return res;
    }))
  );
}

function jaringanDulu(req) {
  return caches.open(VERSI).then(c =>
    fetch(req).then(res => {
      if (res && res.ok) c.put(req, res.clone());
      return res;
    }).catch(() => c.match(req).then(hit => hit || Response.error()))
  );
}

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const u = new URL(e.request.url);
  if (u.origin !== self.location.origin) return;
  const p = u.pathname;
  if (p.includes("/assets/dunia-v4/") && /\/(bawah|atas)\/c_\d+_\d+\.(webp|png)$/.test(p) && u.searchParams.has("v")) {
    e.respondWith(cacheDulu(e.request));
    return;
  }
  if (p.includes("/assets/dunia-v4/") || p.includes("/assets/maps/")) {
    e.respondWith(jaringanDulu(e.request));
  }
});

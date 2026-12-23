/* CodeIn City · masuk kota. Mengganti layar logo: kotanya terbentuk dari kotak besar, lalu menajam sampai jadi piksel aslinya.
   Dipakai di dua tempat supaya sambungannya tidak terlihat:
     - beranda (js/situs/beranda.js): kamera 3D masuk ke gerbang, petanya pecah jadi kotak, lalu ditutup kota dengan kotak yang sama besar
     - kota (kota.html, js/main.js): layar yang sama tampil lagi, menajam mengikuti kemajuan memuat, lalu terlepas kotak demi kotak
   Yang digambar adalah tempat pemain akan muncul, dengan zoom yang sama persis dengan kamera kota. */
const Masuk = (() => {
  const L = 1984, T = 1376, MULAI = [992, 688], KECIL = 8, KECIL_URL = "/assets/dunia-v4/kota/kecil.webp";      // peta mini: 1 piksel = 8 piksel dunia
  const TAHAP = [64, 32, 16, 8, 4, 2, 1], jepit = (v, a, b) => v < a ? a : v > b ? b : v, tenang = matchMedia("(prefers-reduced-motion: reduce)");
  let kanvas = null, c = null, kecil = null, balok = 64, titik = null, asli = null, keping = [], jamPaksa = null;

  /* ---------- yang sama dengan kamera dan langit di js/kota.js ---------- */
  function zoomLuar(sw, sh) {
    if (sh > sw) return jepit(Math.floor((sw / 320) * 20) / 20, 1, 2.5);                                     // potret: minimal 20 ubin mendatar
    if (sh <= 520) return jepit(Math.round(Math.min(sw / 540, sh / 260) * 4) / 4, 1.25, 2);                  // ponsel rebah
    return jepit(Math.round(Math.min(sw / 620, sh / 320) * 4) / 4, 1.5, 3.5);                                // laptop dan tablet
  }
  function fase(h) {
    if (h >= 18.5 || h < 5) return {nama: "Malam", warna: 0x4a55a0, alfa: .8, lampu: true};
    if (h >= 17) return {nama: "Senja", warna: 0xffab7d, alfa: .45, lampu: false};
    if (h < 6.5) return {nama: "Fajar", warna: 0xd9b8e8, alfa: .4, lampu: true};
    return {nama: "Siang", warna: 0xffffff, alfa: 0, lampu: false};
  }
  function jam() {
    if (jamPaksa === null) { const p = new URLSearchParams(location.search).get("jam"); jamPaksa = p !== null && p !== "" && Number.isFinite(+p) ? ((+p % 24) + 24) % 24 : -1; }
    if (jamPaksa >= 0) return jamPaksa; const d = new Date(); return (d.getUTCHours() + 7 + d.getUTCMinutes() / 60) % 24;
  }
  function posisi() {
    try { const p = JSON.parse(localStorage.getItem("codein-city-posisi-2")); if (p && p.x > 0 && p.x < L && p.y > 0 && p.y < T && Date.now() - p.t < 864e5) return [p.x, p.y]; } catch (e) { /* penyimpanan diblokir */ }
    return MULAI;
  }

  /* ---------- gambar ---------- */
  function bidang() {
    const sw = innerWidth, sh = innerHeight, z = zoomLuar(sw, sh), lv = sw / z, tv = sh / z, [px, py] = titik || (titik = posisi());
    return {z, lv, tv, x: L > lv ? jepit(px - lv / 2, 0, L - lv) : (L - lv) / 2, y: T > tv ? jepit(py - tv / 2, 0, T - tv) : (T - tv) / 2};
  }
  function lukis() {
    if (!kanvas || !kecil) return; const {z, lv, tv, x, y} = bidang(), b = balok, gx = Math.floor(x / b) * b, gy = Math.floor(y / b) * b, n = Math.ceil((x + lv - gx) / b), m = Math.ceil((y + tv - gy) / b);
    kanvas.width = n; kanvas.height = m; Object.assign(kanvas.style, {width: `${n * b * z}px`, height: `${m * b * z}px`, transform: `translate(${(gx - x) * z}px,${(gy - y) * z}px)`});
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; c.fillStyle = "#141830"; c.fillRect(0, 0, n, m);
    if (b < KECIL && asli) for (const k of keping) c.drawImage(k.i, (k.x - gx) / b, (k.y - gy) / b, k.w / b, k.h / b);
    else {      // kotak besar: diperkecil bertahap supaya warnanya rata-rata, bukan titik yang kebetulan kena
      let s = kecil, u = KECIL; while (u * 2 <= b) { const k = document.createElement("canvas"); k.width = Math.ceil(s.width / 2); k.height = Math.ceil(s.height / 2); const g = k.getContext("2d"); g.imageSmoothingEnabled = true; g.drawImage(s, 0, 0, s.width / 2, s.height / 2); s = k; u *= 2; }
      c.imageSmoothingEnabled = b >= KECIL ? false : true; c.drawImage(s, -gx / b, -gy / b, L / b, T / b);
    }
    const f = fase(jam()); if (f.alfa) { c.save(); c.globalCompositeOperation = "multiply"; c.globalAlpha = f.alfa; c.fillStyle = "#" + f.warna.toString(16).padStart(6, "0"); c.fillRect(0, 0, n, m); c.restore(); }
  }
  const gambar = src => new Promise((ok, gagal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = gagal; i.src = src; });
  const muatKecil = () => muatKecil.janji || (muatKecil.janji = gambar(KECIL_URL).then(i => { kecil = i; }).catch(() => { muatKecil.janji = null; throw new Error("peta mini"); }));
  /** Kepingan lukisan di sekitar pemain. Alamatnya sama dengan yang dipakai js/lukisan.js, jadi tidak diunduh dua kali. */
  async function muatAsli() {
    const r = await fetch("/assets/dunia-v4/kota/manifest.json", {headers: {Accept: "application/json"}, cache: "no-cache"}), m = await r.json(), {x, y, lv, tv} = bidang(), v = String(m.versi || m.sha256 || "").slice(0, 12), h = [];
    for (const lapis of ["bawah", "atas"]) for (const k of m[lapis]) if (k.x < x + lv && k.x + k.w > x && k.y < y + tv && k.y + k.h > y) h.push(gambar(`/assets/dunia-v4/kota/${lapis}/${k.id}.webp${v ? `?v=${v}` : ""}`).then(i => ({i, x: k.x, y: k.y, w: k.w, h: k.h})));
    keping = await Promise.all(h); asli = true;
  }

  function buat(induk) {
    kanvas = document.createElement("canvas"); kanvas.className = "layar-piksel"; kanvas.setAttribute("aria-hidden", "true"); c = kanvas.getContext("2d"); induk.append(kanvas); addEventListener("resize", lukis); return kanvas;
  }
  function buang() { removeEventListener("resize", lukis); if (kanvas) kanvas.remove(); kanvas = null; }

  /* ---------- di halaman kota ---------- */
  let layar = null, teks = null, maju = 0, tahap = 0, jeda = 0, terbuka = false, lukisanSiap = false, dengar = [];
  function langkah() {      // satu tingkat lebih tajam, mengikuti kemajuan memuat dan tidak lebih cepat dari 110 md per tingkat
    if (terbuka) return; if (!layar) { jeda = setTimeout(langkah, 60); return; } const batas = maju >= 1 && asli ? TAHAP.length - 1 : maju > .75 && asli ? 5 : maju > .5 && asli ? 4 : maju > .2 ? 3 : maju > .05 ? 2 : 1;
    if (tahap < batas) { tahap++; balok = TAHAP[tahap]; lukis(); } jeda = setTimeout(langkah, tenang.matches ? 400 : 110);
  }
  /** Dijalankan dari <head>. Kotak-kotaknya digambar saat itu juga di elemen <html>, lalu dipindah ke layar masuk begitu elemennya terbaca,
      jadi tampilan pertama halaman ini sudah berisi kota dan tidak ada kedipan warna polos di antara dua halaman. */
  function mulai() {
    buat(document.documentElement); let dariBeranda = false; const pasangLayar = () => { layar = document.getElementById("memuat-awal"); if (layar) layar.prepend(kanvas); return !!layar; };
    if (!pasangLayar()) { const m = new MutationObserver(() => { if (pasangLayar()) m.disconnect(); }); m.observe(document.documentElement, {childList: true, subtree: true}); }
    try { const p = JSON.parse(sessionStorage.getItem("codein-masuk")); sessionStorage.removeItem("codein-masuk"); dariBeranda = !!p && Date.now() - p.t < 15000 && p.l === innerWidth; if (dariBeranda && p.d) pasang(p); } catch (e) { /* tidak apa-apa */ }
    tahap = dariBeranda ? 2 : 0; balok = TAHAP[tahap]; muatKecil().then(() => { lukis(); jeda = setTimeout(langkah, 160); }).catch(() => { /* latar gelap dan tulisannya tetap tampil */ }); muatAsli().catch(() => { asli = null; });
  }
  function kemajuan(v) { maju = Math.max(maju, v); teks = teks || (layar && layar.querySelector(":scope > p")); if (teks && !terbuka) teks.textContent = v >= 1 ? "Kota siap" : `Memuat kota ${Math.round(v * 100)}%`; }
  function siapLukisan() { lukisanSiap = true; dengar.forEach(f => f()); dengar = []; }
  /** Dipanggil saat pemain sudah berdiri di kota: tunggu gambarnya tajam, lalu lepas kotak demi kotak sampai yang terlihat kota yang hidup. */
  async function buka() {
    if (terbuka || !layar) return; kemajuan(1);
    await Promise.race([Promise.all([lukisanSiap || new Promise(ok => dengar.push(ok)), new Promise(ok => { const t = setInterval(() => { if (tahap >= TAHAP.length - 1 || !kecil || asli === null && maju >= 1 && tahap >= 3) { clearInterval(t); ok(); } }, 60); })]), new Promise(ok => setTimeout(ok, 3500))]);
    terbuka = true; clearTimeout(jeda); layar.classList.add("lepas"); const tamat = () => { removeEventListener("resize", lukis); layar.remove(); layar = null; kanvas = null; keping = []; };
    if (tenang.matches || !kecil) { tamat(); return; }
    const {z, x, y} = bidang(), u = 16, b = balok, gx = Math.floor(x / b) * b, gy = Math.floor(y / b) * b, W = kanvas.width * b, H = kanvas.height * b, K = [], mx = innerWidth / z / 2 + x - gx, my = innerHeight / z / 2 + y - gy;
    for (let j = -((gy % u) + u) % u; j < H; j += u) for (let i = -((gx % u) + u) % u; i < W; i += u) K.push([i, j, Math.hypot(i - mx, j - my) / Math.hypot(W, H) * 1.5 + Math.random() * .55]);      // dari pemain ke tepi
    K.sort((p, q) => p[2] - q[2]); const awal = performance.now(), akhir = K.at(-1)[2]; let n = 0;
    (function bingkai(t) { if (!layar) return; const s = (t - awal) / 720 * akhir; while (n < K.length && K[n][2] <= s) { const k = K[n++]; c.clearRect(Math.floor(k[0] / b), Math.floor(k[1] / b), Math.ceil(u / b), Math.ceil(u / b)); } if (n < K.length) requestAnimationFrame(bingkai); else tamat(); })(awal);
  }
  /** Posisi tersimpan dari peta versi lama tidak dipakai kota, jadi gambarnya ikut pindah ke titik mulai. */
  function cocokkan(p) { const q = p ? [p.x, p.y] : MULAI; if (!titik || Math.hypot(titik[0] - q[0], titik[1] - q[1]) > 1) { titik = q; asli = false; keping = []; muatAsli().then(lukis).catch(() => { asli = null; }); lukis(); } }

  /* ---------- di beranda ---------- */
  /** Siapkan penutup: kota dengan kotak yang sama besar dengan yang tampil pertama di /kota. */
  async function siapkan() { await muatKecil(); }
  function tutupi(induk) { if (!kecil) return null; titik = posisi(); balok = 16; buat(induk); lukis(); return kanvas; }
  /** Titipkan kotak-kotak yang sedang tampil ke halaman kota, supaya layar pertamanya langsung sama tanpa menunggu gambar apa pun. */
  function tandai() {
    try {
      const p = {t: Date.now(), l: innerWidth}; if (kanvas) { const g = c.getImageData(0, 0, kanvas.width, kanvas.height).data; let d = ""; for (let i = 0; i < g.length; i += 4) d += String.fromCharCode(g[i], g[i + 1], g[i + 2]); Object.assign(p, {n: kanvas.width, m: kanvas.height, g: {width: kanvas.style.width, height: kanvas.style.height, transform: kanvas.style.transform}, d: btoa(d)}); }
      sessionStorage.setItem("codein-masuk", JSON.stringify(p));
    } catch (e) { /* tidak apa-apa */ }
  }
  function pasang(p) {
    const d = atob(p.d), g = new ImageData(p.n, p.m); for (let i = 0, k = 0; k < d.length; i += 4) { g.data[i] = d.charCodeAt(k++); g.data[i + 1] = d.charCodeAt(k++); g.data[i + 2] = d.charCodeAt(k++); g.data[i + 3] = 255; }
    kanvas.width = p.n; kanvas.height = p.m; Object.assign(kanvas.style, p.g); c.putImageData(g, 0, 0);
  }
  return {zoomLuar, fase, mulai, kemajuan, siapLukisan, buka, cocokkan, siapkan, tutupi, tandai, buang, menutup: () => !!layar && !terbuka, ukuranKotak: () => 16 * bidang().z, keadaan: () => ({tahap, balok, maju, asli: !!asli, lukisanSiap, terbuka})};
})();

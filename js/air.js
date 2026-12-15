/* CodeIn City · animasi air lembut untuk sungai, kanal, danau, dan laut (Misi 31).
   Menggunakan spritesheet piksel 0% AI (assets/sprites/riak-air.png, dibuat deterministik lewat
   tools/dunia-v4/buat_air_v4.py) dan daftar titik air terbuka murni (assets/sprites/air-v4.json)
   yang diverifikasi bebas dari jembatan, dermaga, perahu, dan teratai.
   - Hanya merender titik air di dalam batas kamera aktif (cam.worldView) lewat kolam tetap <= 48 sprite
     pada satu tekstur tunggal (<= +1 draw call WebGL).
   - Dimatikan otomatis pada mode ?hemat=1 / perangkat hemat maupun prefers-reduced-motion: reduce.
   - Tidak menyentuh tekstur keping panggangan Dunia v4 (depth 0.8, tepat di atas bawah 0.5 dan di bawah pemain). */

const Air = (() => {
  const batasKolam = () => (window.innerWidth <= 900 ? 28 : 36);
  const LANGKAH_MS = 140;          // ritme pembaruan ~7 Hz: tenang, tidak berkedip cepat, hemat CPU
  const MARJIN = 14;               // piksel cadangan di luar tepi worldView agar tidak muncul mendadak
  const mqTenang = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;

  let dataPeta = null;             // hasil fetch assets/sprites/air-v4.json ({peta: {kota: [[x,y,jenis,fase], ...]}})
  let memuat = null;
  let aktifObj = null;             // {sc, ruang, titik, kolam, waktu, sisa, terakhirTerlihat, camX, camY, camW, camH}

  const hemat = () => typeof Kota !== "undefined" && Kota.hemat && Kota.hemat();
  const tenang = () => !!(mqTenang && mqTenang.matches);
  const alasanMati = () => (hemat() ? "hemat" : (tenang() ? "reduced-motion" : null));

  function muatData() {
    if (dataPeta) return Promise.resolve(dataPeta);
    if (memuat) return memuat;
    const v = (typeof KOTA !== "undefined" && KOTA.versiPeta) ? `?v=${KOTA.versiPeta}` : "";
    memuat = fetch(`assets/sprites/air-v4.json${v}`, {headers: {Accept: "application/json"}})
      .then(r => (r.ok ? r.json() : null))
      .then(d => { dataPeta = d && d.peta ? d.peta : {}; return dataPeta; })
      .catch(() => { dataPeta = {}; return dataPeta; });
    return memuat;
  }

  // Cadangan aman apabila air-v4.json belum tersedia: baca petak air interior dari lapisan tanah .tmj
  function cadanganDariPeta(sc) {
    const peta = sc && sc.peta;
    if (!peta) return [];
    const l = peta.getLayer("tanah");
    if (!l) return [];
    const w = peta.width, h = peta.height, T = KOTA.ubin || 16;
    const air = (tx, ty) => {
      if (tx < 0 || ty < 0 || tx >= w || ty >= h) return false;
      const t = peta.getTileAt(tx, ty, false, "tanah");
      return !!(t && t.properties && t.properties.air);
    };
    const out = [];
    for (let ty = 1; ty < h - 1; ty += 2) {
      for (let tx = 1 + ((ty >> 1) & 1); tx < w - 1; tx += 2) {
        if (air(tx, ty) && air(tx - 1, ty) && air(tx + 1, ty) && air(tx, ty - 1) && air(tx, ty + 1)) {
          const hval = (tx * 131 + ty * 97) & 0xFF;
          out.push([tx * T + 8, ty * T + 8, hval % 4 === 0 ? 1 : 0, hval & 15]);
        }
      }
    }
    return out;
  }

  function lepas() {
    if (!aktifObj) return;
    for (const s of aktifObj.kolam) if (s && s.active) s.destroy();
    aktifObj = null;
  }

  function pasang() {
    lepas();
    if (alasanMati()) return;
    const sc = typeof Kota !== "undefined" && Kota.adegan ? Kota.adegan() : null;
    if (!sc || !sc.peta || !Kota.luar() || !sc.textures.exists("riak-air")) return;
    const ruang = Kota.kamar();

    const siapkan = petaObj => {
      if (alasanMati()) return;
      const scKini = Kota.adegan();
      if (!scKini || scKini !== sc || !sc.sys || !sc.sys.isActive() || Kota.kamar() !== ruang) return;
      const titik = (petaObj && Array.isArray(petaObj[ruang]) && petaObj[ruang].length)
        ? petaObj[ruang] : cadanganDariPeta(sc);
      if (!titik.length) return;
      const kolam = [], nMax = batasKolam();
      for (let i = 0; i < nMax; i++) {
        kolam.push(sc.add.image(0, 0, "riak-air", 0).setDepth(0.8).setVisible(false));
      }
      aktifObj = {
        sc, ruang, titik, kolam,
        waktu: 0, sisa: 0, terakhirTerlihat: 0, tintAkhir: -1,
        camX: -1e9, camY: -1e9, camW: 0, camH: 0,
      };
      sc.events.once("shutdown", () => { if (aktifObj && aktifObj.sc === sc) lepas(); });
      perbarui(LANGKAH_MS);
    };

    if (dataPeta) siapkan(dataPeta);
    else muatData().then(siapkan);
  }

  // Pencarian biner indeks pertama dengan y >= yMin (titik terurut menaik menurut y)
  function batasBawahY(titik, yMin) {
    let lo = 0, hi = titik.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (titik[mid][1] < yMin) lo = mid + 1; else hi = mid;
    }
    return lo;
  }

  function warnaFase() {
    const f = typeof Kota !== "undefined" && Kota.fase ? Kota.fase() : "Siang";
    if (f === "Malam") return {tint: 0xb8ddff, dasar: 0.14, ayun: 0.09, kilau: 0.22};
    if (f === "Sore")  return {tint: 0xffe6c7, dasar: 0.22, ayun: 0.12, kilau: 0.34};
    return {tint: 0xffffff, dasar: 0.25, ayun: 0.14, kilau: 0.42};
  }

  function perbarui(dt) {
    if (!aktifObj) return;
    const o = aktifObj;
    if (!o.sc || !o.sc.sys || !o.sc.sys.isActive()) { lepas(); return; }
    o.waktu += dt * 0.001;
    o.sisa -= dt;

    const cam = o.sc.cameras && o.sc.cameras.main;
    if (!cam) return;
    const v = cam.worldView;
    const geser = Math.abs(v.x - o.camX) > 2 || Math.abs(v.y - o.camY) > 2 || Math.abs(v.width - o.camW) > 2 || Math.abs(v.height - o.camH) > 2;
    if (o.sisa > 0 && !geser) return;
    o.sisa = LANGKAH_MS;
    o.camX = v.x; o.camY = v.y; o.camW = v.width; o.camH = v.height;

    const x0 = v.x - MARJIN, x1 = v.right + MARJIN;
    const y0 = v.y - MARJIN, y1 = v.bottom + MARJIN;
    const titik = o.titik, kolam = o.kolam, nKolam = kolam.length;
    const t = o.waktu;
    const w = warnaFase();
    const gantiTint = w.tint !== o.tintAkhir;
    if (gantiTint) {
      o.tintAkhir = w.tint;
      for (let i = 0; i < nKolam; i++) kolam[i].setTint(w.tint);
    }

    // Kumpulkan indeks titik di dalam kamera; jika lebih banyak dari kapasitas kolam, pilih merata (stride)
    let i0 = batasBawahY(titik, y0);
    let i1 = i0;
    let cocok = 0;
    while (i1 < titik.length && titik[i1][1] <= y1) {
      const x = titik[i1][0];
      if (x >= x0 && x <= x1) cocok++;
      i1++;
    }

    const langkah = cocok > nKolam ? Math.ceil(cocok / nKolam) : 1;
    let dipakai = 0, hitung = 0;
    for (let i = i0; i < i1 && dipakai < nKolam; i++) {
      const item = titik[i];
      const ax = item[0];
      if (ax < x0 || ax > x1) continue;
      if ((hitung++ % langkah) !== 0) continue;

      const ay = item[1], jenis = item[2], fase = item[3];
      const fRad = fase * 0.392699;          // 2*PI / 16
      const s = kolam[dipakai++];

      let frame, alfa, dx;
      if (jenis === 1) {
        // Kilau lembut: muncul pelan lalu meredup halus (tidak berkedip keras)
        const siklus = (t * 0.42 + fase * 0.19) % 1;
        const kurva = Math.sin(siklus * Math.PI);
        frame = 4 + (Math.floor(siklus * 4) & 3);
        alfa = 0.06 + kurva * kurva * w.kilau;
        dx = 0;
      } else if (jenis === 2) {
        // Riak laut tenang (Pantai Panjang): geser mendatar landai
        frame = 8 + (Math.floor(t * 1.9 + fase * 0.35) & 3);
        alfa = w.dasar + Math.sin(t * 1.15 + fRad) * w.ayun;
        dx = Math.round(Math.sin(t * 0.75 + fRad) * 1.5);
      } else {
        // Riak arus sungai / kanal / danau
        frame = Math.floor(t * 2.1 + fase * 0.4) & 3;
        alfa = w.dasar + Math.sin(t * 1.35 + fRad) * w.ayun;
        dx = Math.round(Math.sin(t * 0.9 + fRad));
      }

      if (s.frame.name !== String(frame)) s.setFrame(frame);
      if (s.x !== ax + dx || s.y !== ay) s.setPosition(ax + dx, ay);
      s.setAlpha(alfa);
      if (!s.visible) s.setVisible(true);
    }

    for (let j = dipakai; j < nKolam; j++) {
      if (kolam[j].visible) kolam[j].setVisible(false);
    }
    o.terlihat = dipakai;
    o.terakhirTerlihat = dipakai;
  }

  function info() {
    const alasan = alasanMati();
    return {
      aktif: !alasan && !!aktifObj,
      nonaktifAlasan: alasan,
      terlihat: aktifObj ? aktifObj.terakhirTerlihat : 0,
      kolam: aktifObj ? aktifObj.kolam.length : 0,
      totalTitik: aktifObj ? aktifObj.titik.length : 0,
      ruang: aktifObj ? aktifObj.ruang : (typeof Kota !== "undefined" && Kota.kamar ? Kota.kamar() : null),
    };
  }

  if (mqTenang && mqTenang.addEventListener) {
    mqTenang.addEventListener("change", () => { if (alasanMati()) lepas(); else pasang(); });
  }

  if (typeof Kota !== "undefined") {
    Kota.saatSiap(() => { aktifObj = null; setTimeout(pasang, 0); });
    Kota.tiapBingkai(perbarui);
  }

  return {info, pasang, lepas};
})();

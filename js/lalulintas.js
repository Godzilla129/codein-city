/* CodeIn City · delman dan sepeda yang masuk dan keluar lewat gerbang kota.
   Dunia v4 (Des 2026): peta panggang tidak lagi punya layer "rute", jadi jalurnya dihitung sendiri saat peta dimuat:
   ubin jalan tanah/plaza (layer "tanah" = 1) dan jembatan kayu (487) yang tidak tertabrak, dari satu mulut jalan di tepi peta
   ke mulut jalan lainnya (A* 4 arah, lalu diringkas menjadi titik belok). Layer "rute" lama tetap dipakai bila ada.
   Kendaraan berhenti kalau ada orang (pemain, warga, pengunjung lain) atau kendaraan lain di depannya,
   dan membunyikan bel atau menyapa kalau terlalu lama menunggu. Kendaraan tidak menabrak dan tidak mendorong siapa pun. */

const LaluLintas = (() => {
  // Kota 2.0: tidak ada mobil lagi. Delman dan sepeda digambar tools/gambar_benda.py (atlas gedung.png, frame mobil-<jenis>-<arah>).
  // laju = piksel per detik, bunyi = balon saat lama tertahan orang di depannya.
  const JENIS = [
    {atlas: "delman", laju: 40, bunyi: "Permisi, delman lewat!"},
    {atlas: "delman", laju: 40, bunyi: "Hiya, permisi!"},
    {atlas: "sepeda", laju: 52, bunyi: "Kring kring!"},
    {atlas: "sepeda", laju: 52, bunyi: "Kring kring!"},
  ];
  // dua gambar per arah: langkah 0 dan langkah 1 (kaki kuda, kayuhan, jari-jari roda), berganti tiap beberapa piksel
  const gambar = (j, arah, langkah = 0) => ["benda", `mobil-${JENIS[j].atlas}-${arah}${langkah ? "-1" : ""}`];
  const LANGKAH = {delman: 7, sepeda: 5};       // piksel per pergantian langkah
  const RUANG = {kota: 4, perumahan: 2};   // peta yang punya lalu lintas (pantai: jalannya pasir pantai, jadi tanpa kendaraan)
  // Zona pejalan kaki (Misi 28): plaza tempat warga berkumpul tidak boleh dilewati delman/sepeda.
  // [x0, y0, x1, y1] dalam piksel dunia. Kendaraan memakai jalan pinggir kota saja.
  const PEJALAN = {
    kota: [
      [800, 440, 1224, 812],    // Alun-alun (lingkaran plaza + tangga utara + bangku)
      [846, 176, 1144, 372],    // Plaza Menara Jam
      [1500, 524, 1764, 668],   // Plaza Bursa (pelataran Galeri Investasi GI FT); jalan timur di selatannya tetap terbuka
      [1672, 800, 1976, 1008],  // Pasar CodeIn (dua baris lapak)
      [648, 760, 812, 860],     // Halaman Arcade
    ],
    perumahan: [
      [826, 696, 1064, 844],    // Plaza Balai Desa
    ],
  };
  const T = KOTA.ubin;
  let MAKS = 4;
  let adegan = null, rute = [], mobil = [], tunggu = 0;
  let ruangKini = "";
  Kota.saatSiap(({adegan: sc, ruang, peta}) => {
    ruangKini = ruang;
    mobil = [];                                   // sprite lama ikut hilang saat peta berganti
    adegan = RUANG[ruang] ? sc : null;
    if (!adegan) return;
    MAKS = Kota.hemat() ? Math.ceil(RUANG[ruang] / 2) : RUANG[ruang];
    const lapis = peta.getObjectLayer("rute");
    rute = (lapis ? lapis.objects : []).filter(o => o.polyline).map(o => o.polyline.map(q => ({x: o.x + q.x, y: o.y + q.y})));
    if (!rute.length) {
      try { rute = ruteOtomatis(peta); } catch (e) { rute = []; }
    }
    tunggu = 800;
  });

  /* ---------- rute otomatis dari ubin jalan ---------- */
  function ruteOtomatis(peta) {
    const W = peta.width, H = peta.height;
    if (!peta.getLayer("tanah")) return [];
    const blokir = new Uint8Array(W * H);
    const padat = peta.getObjectLayer("padat");
    for (const o of padat ? padat.objects : []) {
      const x0 = Math.max(0, Math.floor(o.x / T)), y0 = Math.max(0, Math.floor(o.y / T));
      const x1 = Math.min(W - 1, Math.floor((o.x + Math.max(1, o.width) - 1) / T)), y1 = Math.min(H - 1, Math.floor((o.y + Math.max(1, o.height) - 1) / T));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) blokir[y * W + x] = 1;
    }
    // 1 = jalan/plaza/jembatan, 2 = rumput yang bisa dilalui (hanya untuk menyambung celah pendek antar-jalan)
    const jalan = new Uint8Array(W * H);
    for (const [x0, y0, x1, y1] of PEJALAN[ruangKini] || []) {
      for (let y = Math.max(0, Math.floor(y0 / T)); y <= Math.min(H - 1, Math.floor(y1 / T)); y++)
        for (let x = Math.max(0, Math.floor(x0 / T)); x <= Math.min(W - 1, Math.floor(x1 / T)); x++) blokir[y * W + x] = 1;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const t = peta.getTileAt(x, y, true, "tanah"), k = peta.getLayer("tabrakan") ? peta.getTileAt(x, y, true, "tabrakan") : null;
      if (!t || t.index <= 0 || (t.properties && t.properties.air) || t.index === 562) continue;
      if ((k && k.index > 0) || blokir[y * W + x]) continue;
      jalan[y * W + x] = (t.index === 1 || t.index === 487) ? 1 : 2;
    }
    // rumput hanya boleh dipakai paling jauh 2 ubin dari jalan (menyambung celah pendek, misalnya memutari pohon di tepi jalan), bukan memotong lapangan
    const dekatJalan = (x, y) => { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < W && b < H && jalan[b * W + a] === 1) return true; } return false; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (jalan[y * W + x] === 2 && !dekatJalan(x, y)) jalan[y * W + x] = 0;
    // ubin jalan dengan tetangga jalan di keempat sisi = tengah jalan (lebih murah), tepi jalan lebih mahal, rumput mahal sekali
    const biaya = (x, y) => {
      if (x < 0 || y < 0 || x >= W || y >= H || !jalan[y * W + x]) return 0;
      if (jalan[y * W + x] === 2) return 14;
      let n = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < W && b < H && jalan[b * W + a] === 1) n++; }
      return n === 4 ? 1 : 3;
    };
    // mulut jalan di tepi peta: deret ubin jalan bersambung di sisi kiri/kanan/atas/bawah, ambil tengahnya
    const mulut = [];
    const deret = (pts) => {
      let run = [];
      const tutup = () => { if (run.length >= 2) mulut.push(run[Math.floor(run.length / 2)]); run = []; };
      for (const p of pts) { if (jalan[p[1] * W + p[0]] === 1) run.push(p); else tutup(); }
      tutup();
    };
    deret([...Array(H).keys()].map(y => [0, y]));
    deret([...Array(H).keys()].map(y => [W - 1, y]));
    deret([...Array(W).keys()].map(x => [x, 0]));
    deret([...Array(W).keys()].map(x => [x, H - 1]));
    const hasil = [];
    for (let i = 0; i < mulut.length; i++) for (let j = 0; j < mulut.length; j++) {
      if (i === j) continue;
      const jl = aBintang(mulut[i], mulut[j], W, H, biaya);
      if (!jl || jl.length < 12) continue;
      hasil.push(ringkas(jl));
    }
    return hasil;
  }
  function aBintang(a, b, W, H, biaya) {
    const kunci = (x, y) => y * W + x, mulai = kunci(a[0], a[1]), akhir = kunci(b[0], b[1]);
    const g = new Float32Array(W * H).fill(Infinity), asal = new Int32Array(W * H).fill(-1), antre = [[0, mulai]];
    g[mulai] = 0;
    const masuk = item => {
      antre.push(item);
      for (let i = antre.length - 1; i > 0;) { const q = (i - 1) >> 1; if (antre[q][0] <= antre[i][0]) break; [antre[q], antre[i]] = [antre[i], antre[q]]; i = q; }
    };
    const keluar = () => {
      const atas = antre[0], ekor = antre.pop();
      if (antre.length) {
        antre[0] = ekor;
        for (let i = 0;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < antre.length && antre[l][0] < antre[m][0]) m = l; if (r < antre.length && antre[r][0] < antre[m][0]) m = r; if (m === i) break; [antre[m], antre[i]] = [antre[i], antre[m]]; i = m; }
      }
      return atas;
    };
    let langkah = 0;
    while (antre.length && langkah++ < 60000) {
      const [, c] = keluar();
      if (c === akhir) {
        const jl = [];
        for (let k = c; k !== -1; k = asal[k]) jl.push([k % W, Math.floor(k / W)]);
        return jl.reverse();
      }
      const cx = c % W, cy = Math.floor(c / W);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy, k = biaya(nx, ny);
        if (!k) continue;
        const n = kunci(nx, ny), gn = g[c] + k;
        if (gn < g[n]) { g[n] = gn; asal[n] = c; masuk([gn + Math.abs(nx - b[0]) + Math.abs(ny - b[1]), n]); }
      }
    }
    return null;
  }
  // tangga-tangga 1 ubin (jalan diagonal) dijadikan satu garis miring: kendaraan melaju mulus, tidak zig-zag
  function ringkas(jl) {
    const pt = ([x, y]) => ({x: x * T + T / 2, y: y * T + T - 2});
    const keluar = [pt(jl[0])];
    let i = 0;
    while (i < jl.length - 1) {
      let j = i + 1;
      // perpanjang selama arah rata-rata tetap searah (lurus atau tangga teratur)
      while (j + 1 < jl.length) {
        const dx = jl[j + 1][0] - jl[i][0], dy = jl[j + 1][1] - jl[i][1], n = j + 1 - i;
        const lurus = dx === 0 || dy === 0;
        const tangga = Math.abs(Math.abs(dx) - Math.abs(dy)) <= 1 && n <= 24;
        if (!lurus && !tangga) break;
        if (lurus && Math.abs(dx) + Math.abs(dy) !== n) break;
        j++;
      }
      keluar.push(pt(jl[j]));
      i = j;
    }
    // titik awal & akhir digeser sedikit keluar layar supaya kendaraan muncul/hilang di balik tepi peta
    const geser = (p, q) => { const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy) || 1; return {x: p.x + dx / d * 24, y: p.y + dy / d * 24}; };
    if (keluar.length >= 2) {
      keluar[0] = geser(keluar[0], keluar[1]);
      keluar[keluar.length - 1] = geser(keluar[keluar.length - 1], keluar[keluar.length - 2]);
    }
    return keluar;
  }

  function muncul() {
    const bebas = rute.filter(r => !mobil.some(m => Math.hypot(m.s.x - r[0].x, m.s.y - r[0].y) < 90));
    if (!bebas.length) return;
    const r = bebas[Math.floor(Math.random() * bebas.length)], jenis = Math.floor(Math.random() * JENIS.length);
    const s = adegan.add.image(r[0].x, r[0].y, ...gambar(jenis, "kanan")).setOrigin(.5, 1);
    mobil.push({s, r, ke: 1, jenis, arah: "", diam: 0, klakson: false, jarak: 0, langkah: 0});
  }

  // ada sesuatu di depan kendaraan? Diukur dari titik tengah bodi, searah laju.
  function terhalang(m, ux, uy, orangKota, orangLain) {
    const cx = m.s.x, cy = m.s.y - 8;
    const depan = (x, y, jauh, lebar) => { const dx = x - cx, dy = y - cy, f = dx * ux + dy * uy; return f > -6 && f < jauh && Math.abs(dx * uy - dy * ux) < lebar; };
    for (let i = 0; i < orangKota.length; i++) if (depan(orangKota[i].x, orangKota[i].y, 34, 14)) return "orang";
    for (let i = 0; i < orangLain.length; i++) if (depan(orangLain[i].x, orangLain[i].y, 34, 14)) return "orang";
    for (let i = 0; i < mobil.length; i++) {
      const o = mobil[i];
      if (o !== m && depan(o.s.x, o.s.y - 8, 46, 12) && (o.s.x - cx) * ux + (o.s.y - 8 - cy) * uy > 4) return "mobil";
    }
    return "";
  }

  Kota.tiapBingkai(dt => {
    if (!adegan) return;
    tunggu -= dt;
    if (tunggu <= 0) { if (mobil.length < MAKS) muncul(); tunggu = 3500 + Math.random() * 6000; }
    const orangKota = Kota.orang();
    const orangLain = typeof Ramai !== "undefined" ? Ramai.orang() : [];
    for (const m of mobil.slice()) {
      const t = m.r[m.ke], dx = t.x - m.s.x, dy = t.y - m.s.y, sisa = Math.hypot(dx, dy);
      const arah = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "kiri" : "kanan") : (dy < 0 ? "atas" : "bawah");
      const langkahKini = Math.floor(m.jarak / LANGKAH[JENIS[m.jenis].atlas]) % 2;
      if (arah !== m.arah || langkahKini !== m.langkah) { m.arah = arah; m.langkah = langkahKini; m.s.setTexture(...gambar(m.jenis, arah, langkahKini)); }
      m.s.setDepth(10 + m.s.y - 3);
      const ux = sisa ? dx / sisa : 0, uy = sisa ? dy / sisa : 0, halang = terhalang(m, ux, uy, orangKota, orangLain);
      // dua kendaraan yang saling menunggu di persimpangan: setelah 6 detik yang satu jalan terus
      if (halang === "orang" || (halang === "mobil" && m.diam < 6000)) {
        m.diam += dt;
        if (halang === "orang" && m.diam > 2600 && !m.klakson) { m.klakson = true; Kota.balon(m.s, JENIS[m.jenis].bunyi, 1800); }
        continue;
      }
      if (!halang) { m.diam = 0; m.klakson = false; }
      const langkah = JENIS[m.jenis].laju * dt / 1000;
      m.jarak += langkah;
      if (sisa <= langkah) {
        m.s.setPosition(t.x, t.y);
        if (++m.ke >= m.r.length) { m.s.destroy(); mobil = mobil.filter(x => x !== m); }      // keluar lewat gerbang
      } else { m.s.x += ux * langkah; m.s.y += uy * langkah; }
    }
  });

  return {jumlah: () => mobil.length, rute: () => rute};
})();

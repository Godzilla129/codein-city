/* CodeIn City · Bertani di Dunia (Misi 24b) + Kelola Cepat (Tahap 5):
   - Lapisan dinamis sejajar grid petak di atas Zona Ladang Blok Utara (tx=109..116, ty=17..22, 8x6)
     dan Blok Selatan (tx=96..107, ty=83..88, 12x6) di Desa Warga (ruang === "perumahan"),
     menutup lukisan diam tanpa mengubah 1 bit pun file kepingan lukisan v4 maupun polos!
   - Menampilkan kondisi petak asli dari API v44: rumput, batu, tunggul/ranting, gulma,
     tanah dicangkul (kering & basah), bibit -> tumbuh -> siap panen, layu, mati, dan penanda pemilik.
   - Lahan tak bertuan / tamu tampil sebagai lahan liar alami.
   - Pemain berjalan ke petak, melihat sorotan petak di depannya, memilih alat di hotbar bawah (1-7),
     lalu memakai alat lewat E / klik (desktop) atau tombol aksi / ketuk petak (HP 390x844).
   - Jendela grid lama tetap tersedia melalui tombol "Kelola cepat". */

const Ladang = (() => {
  const lokal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const API = ((lokal && new URLSearchParams(location.search).get("api")) || KOTA.news).replace(/\/+$/, "");
  const T = KOTA.ubin; // 16 px
  const OL = "#38362f";

  // Koordinat grid dunia sejajar persis dengan Zona Ladang Blok Utara & Selatan pada 14-desa-warga-v4-polos.png
  // cover = area meadow penutup lukisan diam di sekitar grid (skip = kotak yang dibiarkan asli, mis. Kandang Ayam Selatan)
  const ZONA = {
    utara: {
      nama: "Zona Ladang Blok Utara",
      tx0: 109, ty0: 17, lebar: 8, tinggi: 6,
      cover: {tx0: 108, ty0: 16, w: 12, h: 10}, // tx 108..119, ty 16..25 (menutup semua petak contoh diam, jaga Pondok/Kandang/Sumur)
      skip: [],
      papan: {x: 113 * 16, y: 16 * 16 - 2},
      orangSawah: {tx: 117, ty: 19},
    },
    selatan: {
      nama: "Zona Ladang Blok Selatan",
      tx0: 96, ty0: 83, lebar: 12, tinggi: 6,
      cover: {tx0: 96, ty0: 82, w: 12, h: 8}, // tx 96..107, ty 82..89 (Des 2026: berhenti 1 ubin di bawah grid supaya jalan desa ty 90..92 tidak tertutup)
      skip: [],
      clearPx: [{x: 1676, y: 82 * 16, w: 29, h: 16}], // potong tepat di piksel dinding Kandang Ayam Selatan (x 1676..1705) agar utuh 100% & petak diam tertutup bersih!
      papan: {x: 102 * 16, y: 82 * 16 - 2},
      orangSawah: null,
    },
  };

  // Hotbar bawah: 7 alat/aksi + tombol Kelola cepat
  const HOTBAR = [
    {id: "sabit",   label: "Sabit",   ikon: "🌿", kunci: "1", alat: "sabit",    aksi: "bersih"},
    {id: "kapak",   label: "Kapak",   ikon: "🪓", kunci: "2", alat: "kapak",    aksi: "bersih"},
    {id: "palu",    label: "Palu",    ikon: "🔨", kunci: "3", alat: "palu",     aksi: "bersih"},
    {id: "cangkul", label: "Cangkul", ikon: "⛏️", kunci: "4", alat: "cangkul",  aksi: "cangkul"},
    {id: "bibit",   label: "Bibit",   ikon: "🌱", kunci: "5", alat: null,       aksi: "tanam"},
    {id: "siram",   label: "Siram",   ikon: "🚿", kunci: "6", alat: "penyiram", aksi: "siram"},
    {id: "panen",   label: "Panen",   ikon: "🧺", kunci: "7", alat: null,       aksi: "panen"},
  ];

  const MODE_LIST = [
    ["bersih", "🌿 Bersih"],
    ["cangkul", "⛏️ Cangkul"],
    ["tanam", "🌱 Tanam"],
    ["siram", "🚿 Siram"],
    ["panen", "🧺 Panen"],
  ];

  const BIBIT_UI = [
    {kode: "kangkung",   nama: "Kangkung",  harga: 3,  musim: "semua"},
    {kode: "cabai",      nama: "Cabai",     harga: 6,  musim: "semua"},
    {kode: "tomat",      nama: "Tomat",     harga: 8,  musim: "semua"},
    {kode: "jagung",     nama: "Jagung",    harga: 10, musim: "semua"},
    {kode: "semangka",   nama: "Semangka",  harga: 15, musim: "semua"},
    {kode: "melon_emas", nama: "Melon",     harga: 24, musim: "kemarau"},
    {kode: "nanas",      nama: "Nanas",     harga: 30, musim: "kemarau"},
    {kode: "ubi_ungu",   nama: "Ubi Ungu",  harga: 20, musim: "hujan"},
    {kode: "stroberi",   nama: "Stroberi",  harga: 28, musim: "hujan"},
  ];

  const AOE_ALAT = {
    cangkul:  {1: [1, 1], 2: [3, 1], 3: [3, 2]},
    penyiram: {1: [1, 1], 2: [3, 1], 3: [3, 3]},
    sabit:    {1: [1, 1], 2: [2, 2], 3: [3, 3]},
    kapak:    {1: [1, 1], 2: [1, 1], 3: [1, 1]},
    palu:     {1: [1, 1], 2: [1, 1], 3: [1, 1]},
  };

  const RINTANGAN_INFO = {
    gulma:          {alat: "sabit", min: 1, nama: "gulma"},
    sampah_tanaman: {alat: "sabit", min: 1, nama: "tanaman mati"},
    ranting_liar:   {alat: "kapak", min: 1, nama: "ranting liar"},
    tunggul_kecil:  {alat: "kapak", min: 1, nama: "tunggul kecil"},
    tunggul_keras:  {alat: "kapak", min: 2, nama: "tunggul keras"},
    tunggul_tua:    {alat: "kapak", min: 3, nama: "tunggul tua"},
    batu_liar:      {alat: "palu",  min: 1, nama: "batu liar"},
    batu_kerikil:   {alat: "palu",  min: 1, nama: "batu kerikil"},
    batu_sedang:    {alat: "palu",  min: 2, nama: "batu sedang"},
    batu_besar:     {alat: "palu",  min: 3, nama: "batu besar"},
  };

  const ARAH_VEC = {kiri: [-1, 0], kanan: [1, 0], atas: [0, -1], bawah: [0, 1]};

  let data = null;
  let blokKini = "utara";
  let modeKini = "cangkul";
  let alatAktif = "cangkul"; // id di HOTBAR
  let bibitKini = "kangkung";
  let pilihBibitBuka = false;
  let pemilikKini = new URLSearchParams(location.search).get("ladang") || null;
  let sibuk = false;

  // Objek Phaser untuk lapisan dunia dinamis (dibuat ulang tiap masuk perumahan)
  let adegan = null;
  let kanvasObj = {};     // blok -> {key, tex, img}
  let sorotGfx = null;
  let papanLabels = [];
  let targetKini = null;  // {blok, gx, gy, tx, ty, sel}
  let dekatLadang = false;
  let pulseT = 0;

  // Hash deterministik ringan untuk tekstur rumput & lahan liar
  function hash2(a, b, s = 0) {
    let x = ((a * 374761393) ^ (b * 668265263) ^ (s * 1442695041)) >>> 0;
    x = Math.imul(x ^ (x >>> 13), 1274126177) >>> 0;
    return (x ^ (x >>> 16)) >>> 0;
  }

  /* =========================================================================
     1. GAMBAR PIKSEL 16x16 SELARAS PERSIS DENGAN MOCKUP v4 (buat_mockup_v3.py)
     ========================================================================= */
  function gambarRumput(c, x0, y0, tx, ty, dalamGrid) {
    // Palet tepat dari kepingan 14-desa-warga-v4-polos.png (#84c557, #87ca5a, #73ae4c) -> sambungan tepi tak terlihat!
    const h = hash2(tx, ty, 17);
    const dasar = dalamGrid
      ? ((tx + ty) % 2 === 0 ? "#87ca5a" : "#84c557")
      : "#84c557";
    c.fillStyle = dasar;
    c.fillRect(x0, y0, T, T);
    // Detail helai rumput halus deterministik
    if ((h & 7) === 0) {
      c.fillStyle = "#73ae4c";
      c.fillRect(x0 + 3 + (h % 7), y0 + 5 + ((h >> 3) % 6), 1, 3);
      c.fillRect(x0 + 5 + (h % 7), y0 + 6 + ((h >> 3) % 6), 1, 2);
    } else if ((h & 15) === 1) {
      c.fillStyle = "#96d468";
      c.fillRect(x0 + 4 + (h % 8), y0 + 4 + ((h >> 4) % 7), 2, 1);
    } else if (!dalamGrid && (h & 31) === 2) {
      c.fillStyle = (h & 64) ? "#ffe588" : "#f7a8c8";
      c.fillRect(x0 + 6 + (h % 5), y0 + 6 + ((h >> 2) % 5), 2, 2);
    }
  }

  function gambarPatok(c, x0, y0) {
    c.fillStyle = OL;
    c.fillRect(x0 + 5, y0 + 3, 6, 5);
    c.fillRect(x0 + 6, y0 + 7, 4, 8);
    c.fillStyle = "#ba884e";
    c.fillRect(x0 + 7, y0 + 7, 2, 7);
    c.fillStyle = "#f6cc58";
    c.fillRect(x0 + 6, y0 + 4, 4, 3);
  }

  function gambarGulma(c, x0, y0) {
    c.fillStyle = OL;
    c.fillRect(x0 + 3, y0 + 8, 10, 6);
    c.fillRect(x0 + 4, y0 + 5, 3, 4);
    c.fillRect(x0 + 9, y0 + 4, 3, 5);
    c.fillStyle = "#3e8a34";
    c.fillRect(x0 + 4, y0 + 9, 8, 4);
    c.fillRect(x0 + 5, y0 + 6, 2, 4);
    c.fillRect(x0 + 10, y0 + 5, 2, 5);
    c.fillStyle = "#62b84a";
    c.fillRect(x0 + 5, y0 + 6, 1, 2);
    c.fillRect(x0 + 10, y0 + 5, 1, 2);
  }

  function gambarRanting(c, x0, y0) {
    // Cabang diagonal seperti draw_debris_16("branch")
    c.strokeStyle = OL; c.lineWidth = 4;
    c.beginPath(); c.moveTo(x0 + 3, y0 + 12); c.lineTo(x0 + 13, y0 + 5); c.stroke();
    c.strokeStyle = "#9c683a"; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x0 + 3, y0 + 12); c.lineTo(x0 + 13, y0 + 5); c.stroke();
    c.strokeStyle = "#8a5a30"; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x0 + 7, y0 + 9); c.lineTo(x0 + 11, y0 + 12); c.stroke();
  }

  function gambarTunggul(c, x0, y0, tier) {
    const pad = tier >= 3 ? 1 : (tier === 2 ? 2 : 3);
    const w = T - pad * 2;
    const bark = tier >= 3 ? "#5e3b22" : (tier === 2 ? "#744a2a" : "#8a5c34");
    const top = tier >= 3 ? "#b88a56" : (tier === 2 ? "#c89c66" : "#d8ae76");
    c.fillStyle = OL;
    c.fillRect(x0 + pad - 1, y0 + 5, w + 2, 10);
    c.fillStyle = bark;
    c.fillRect(x0 + pad, y0 + 8, w, 6);
    c.fillStyle = top;
    c.fillRect(x0 + pad, y0 + 5, w, 4);
    c.fillStyle = "#9a6c3e";
    c.fillRect(x0 + 7, y0 + 6, 2, 2);
    if (tier >= 2) {
      // Aksen lumut / serat keras penanda butuh Kapak Tembaga / Perak
      c.fillStyle = tier >= 3 ? "#4b9044" : "#5e3b22";
      c.fillRect(x0 + pad, y0 + 11, 3, 2);
      if (tier >= 3) { c.fillStyle = "#e8c468"; c.fillRect(x0 + 11, y0 + 10, 2, 2); }
    }
  }

  function gambarBatu(c, x0, y0, tier) {
    const pad = tier >= 3 ? 1 : (tier === 2 ? 2 : 3);
    const w = T - pad * 2;
    const body = tier >= 3 ? "#6c7278" : (tier === 2 ? "#80868a" : "#9a9c98");
    const hi = tier >= 3 ? "#a4acb4" : (tier === 2 ? "#b4b8b8" : "#c6c8c2");
    c.fillStyle = OL;
    c.fillRect(x0 + pad, y0 + 5, w, 9);
    c.fillRect(x0 + pad - 1, y0 + 7, w + 2, 6);
    c.fillStyle = body;
    c.fillRect(x0 + pad + 1, y0 + 6, w - 2, 7);
    c.fillRect(x0 + pad, y0 + 7, w, 5);
    c.fillStyle = hi;
    c.fillRect(x0 + pad + 2, y0 + 6, Math.max(3, w - 5), 3);
    if (tier >= 3) {
      // Kilau bijih perak penanda butuh Palu Perak
      c.fillStyle = "#d8e6f2";
      c.fillRect(x0 + 10, y0 + 10, 2, 2);
    }
  }

  function gambarTanah(c, x0, y0, basah, conn) {
    // Palet identik piksel dengan draw_soil_tile pada 14-desa-warga-v4-polos.png + autotile mulus antar petak!
    const bg  = basah ? "#7b5234" : "#c5a375";
    const hi  = basah ? "#916540" : "#dab88c";
    const fur = basah ? "#533c29" : "#a98759";
    const edge = "#533c29";
    const up = !!(conn && conn.up), dn = !!(conn && conn.dn);
    const lt = !!(conn && conn.lt), rt = !!(conn && conn.rt);

    const xL = lt ? 0 : 2, xR = rt ? T : T - 2;
    const yT = up ? 0 : 2, yB = dn ? T : T - 2;
    const oL = lt ? 0 : 1, oR = rt ? T : T - 1;
    const oT = up ? 0 : 1, oB = dn ? T : T - 1;

    // Bingkai luar gelap HANYA pada sisi yang berbatasan dengan rumput (menyatu mulus antar petak dicangkul)
    c.fillStyle = edge;
    if (!up) c.fillRect(x0 + oL, y0 + 1, oR - oL, 1);
    if (!dn) c.fillRect(x0 + oL, y0 + T - 2, oR - oL, 1);
    if (!lt) c.fillRect(x0 + 1, y0 + oT, 1, oB - oT);
    if (!rt) c.fillRect(x0 + T - 2, y0 + oT, 1, oB - oT);

    // Isi tanah utama menyambung penuh ke tepi petak tetangga
    c.fillStyle = bg;
    c.fillRect(x0 + xL, y0 + yT, xR - xL, yB - yT);

    // Alur bajakan kontinu lintas petak
    for (const fy of [4, 8, 12]) {
      if (fy - 1 >= yT && fy - 1 < yB) {
        c.fillStyle = hi;
        c.fillRect(x0 + xL, y0 + fy - 1, xR - xL, 1);
      }
      if (fy >= yT && fy < yB) {
        c.fillStyle = fur;
        c.fillRect(x0 + xL, y0 + fy, xR - xL, 1);
      }
    }

    // Sudut dalam halus untuk ladang berbentuk huruf L
    c.fillStyle = edge;
    if (up && lt && conn && !conn.ul) c.fillRect(x0, y0, 2, 2);
    if (up && rt && conn && !conn.ur) c.fillRect(x0 + T - 2, y0, 2, 2);
    if (dn && lt && conn && !conn.dl) c.fillRect(x0, y0 + T - 2, 2, 2);
    if (dn && rt && conn && !conn.dr) c.fillRect(x0 + T - 2, y0 + T - 2, 2, 2);
  }

  function gambarMati(c, x0, y0) {
    // Ranting kering cokelat-kelabu menyilang & remah daun kering (0 hijau, 0 tetes air -> kontras tegas!)
    c.fillStyle = "#5a4638";
    c.fillRect(x0 + 3, y0 + 10, 10, 4);
    // Garis luar ranting silang
    c.fillStyle = OL;
    c.fillRect(x0 + 3, y0 + 5, 4, 3);
    c.fillRect(x0 + 9, y0 + 4, 4, 3);
    c.fillRect(x0 + 5, y0 + 7, 6, 4);
    c.fillRect(x0 + 3, y0 + 10, 4, 3);
    c.fillRect(x0 + 9, y0 + 10, 4, 3);
    // Ranting rapuh cokelat-abu
    c.fillStyle = "#8a7158";
    c.fillRect(x0 + 4, y0 + 6, 2, 2);
    c.fillRect(x0 + 6, y0 + 8, 4, 2);
    c.fillRect(x0 + 10, y0 + 5, 2, 2);
    c.fillRect(x0 + 4, y0 + 11, 2, 1);
    c.fillRect(x0 + 10, y0 + 11, 2, 1);
    // Ujung sekam kering pucat
    c.fillStyle = "#bca689";
    c.fillRect(x0 + 4, y0 + 6, 1, 1);
    c.fillRect(x0 + 11, y0 + 5, 1, 1);
    c.fillRect(x0 + 7, y0 + 8, 2, 1);
    // Remah kering di tanah
    c.fillStyle = "#6c5544";
    c.fillRect(x0 + 2, y0 + 12, 2, 1);
    c.fillRect(x0 + 12, y0 + 12, 2, 1);
  }

  function gambarLayu(c, x0, y0) {
    // Tanaman layu kuning-kecokelatan terkulai jatuh ke kanan-kiri + tetes pengingat air biru cerah!
    // Retak tanah kering halus
    c.fillStyle = "#8f6838";
    c.fillRect(x0 + 3, y0 + 12, 3, 1);
    c.fillRect(x0 + 10, y0 + 13, 3, 1);
    // Siluet terkulai (outline gelap)
    c.fillStyle = OL;
    c.fillRect(x0 + 5, y0 + 4, 5, 5);   // puncak batang melengkung
    c.fillRect(x0 + 2, y0 + 7, 4, 5);   // daun kiri terkulai ke bawah
    c.fillRect(x0 + 8, y0 + 7, 5, 5);   // daun kanan terkulai ke bawah
    c.fillRect(x0 + 6, y0 + 9, 3, 4);   // pangkal batang
    // Isi daun kuning-oker layu (sangat kontras dari hijau segar & dari abu-cokelat mati!)
    c.fillStyle = "#c99628";
    c.fillRect(x0 + 6, y0 + 5, 3, 4);
    c.fillRect(x0 + 3, y0 + 8, 2, 3);
    c.fillRect(x0 + 9, y0 + 8, 3, 3);
    c.fillStyle = "#edd058";            // kilau kuning pucat layu
    c.fillRect(x0 + 6, y0 + 5, 2, 2);
    c.fillRect(x0 + 3, y0 + 8, 1, 2);
    c.fillRect(x0 + 10, y0 + 8, 2, 1);
    c.fillStyle = "#8c5f18";            // bayangan bawah terkulai
    c.fillRect(x0 + 7, y0 + 10, 1, 3);
    c.fillRect(x0 + 3, y0 + 10, 2, 1);
    c.fillRect(x0 + 10, y0 + 10, 2, 1);
    // Tetes pengingat air biru cerah di kanan atas (penanda masih bisa diselamatkan dengan disiram)
    c.fillStyle = OL;
    c.fillRect(x0 + 11, y0 + 1, 4, 6);
    c.fillStyle = "#3ec2ff";
    c.fillRect(x0 + 12, y0 + 2, 2, 4);
    c.fillStyle = "#e2f8ff";
    c.fillRect(x0 + 12, y0 + 2, 1, 2);
  }

  function gambarTanaman(c, x0, y0, s) {
    if (s.layu) { gambarLayu(c, x0, y0); return; }
    const tahap = s.siap_panen ? 3 : (s.hari_tumbuh <= 0 ? 1 : 2);
    if (tahap === 1) {
      // Bibit baru ditanam
      c.fillStyle = "#f2dca4";
      c.fillRect(x0 + 4, y0 + 9, 2, 2);
      c.fillRect(x0 + 9, y0 + 10, 2, 2);
      c.fillStyle = "#74d048";
      c.fillRect(x0 + 7, y0 + 7, 2, 3);
      return;
    }
    if (tahap === 2) {
      // Tumbuh (sprout hijau segar, makin rimbun saat >= 50%)
      const besar = s.butuh_hari > 0 && (s.hari_tumbuh / s.butuh_hari) >= 0.5;
      c.fillStyle = OL;
      c.fillRect(x0 + (besar ? 4 : 5), y0 + (besar ? 5 : 6), besar ? 8 : 6, besar ? 7 : 6);
      c.fillStyle = "#58b842";
      c.fillRect(x0 + (besar ? 5 : 6), y0 + (besar ? 6 : 7), besar ? 6 : 4, besar ? 5 : 4);
      c.fillStyle = "#8ee46c";
      c.fillRect(x0 + 6, y0 + (besar ? 6 : 7), besar ? 4 : 2, 2);
      return;
    }
    // Tahap 3: SIAP PANEN — selaras persis dengan crop mockup v4!
    const k = s.tanaman;
    if (k === "jagung") {
      c.fillStyle = OL; c.fillRect(x0 + 4, y0 + 1, 8, 12);
      c.fillStyle = "#4aac3e"; c.fillRect(x0 + 5, y0 + 2, 6, 10);
      c.fillStyle = "#fcd648"; c.fillRect(x0 + 6, y0 + 3, 4, 6);
      c.fillStyle = "#f2c044"; c.fillRect(x0 + 7, y0 + 1, 2, 2);
    } else if (k === "tomat") {
      c.fillStyle = OL; c.fillRect(x0 + 2, y0 + 2, 12, 11);
      c.fillStyle = "#3a9e3c"; c.fillRect(x0 + 3, y0 + 3, 10, 9);
      c.fillStyle = "#ee3e36";
      c.fillRect(x0 + 4, y0 + 4, 3, 3); c.fillRect(x0 + 9, y0 + 5, 3, 3); c.fillRect(x0 + 6, y0 + 8, 3, 3);
    } else if (k === "cabai") {
      c.fillStyle = OL; c.fillRect(x0 + 2, y0 + 2, 12, 11);
      c.fillStyle = "#40a43a"; c.fillRect(x0 + 3, y0 + 3, 10, 9);
      c.fillStyle = "#f8342a";
      c.fillRect(x0 + 4, y0 + 5, 2, 3); c.fillRect(x0 + 8, y0 + 4, 2, 3); c.fillRect(x0 + 10, y0 + 8, 2, 3); c.fillRect(x0 + 5, y0 + 9, 2, 3);
    } else if (k === "kangkung") {
      // Rumpun hijau membulat segar seperti kubis/kangkung mockup v4
      c.fillStyle = OL;
      c.fillRect(x0 + 3, y0 + 3, 10, 10);
      c.fillRect(x0 + 2, y0 + 4, 12, 8);
      c.fillStyle = "#48b644";
      c.fillRect(x0 + 3, y0 + 4, 10, 8);
      c.fillStyle = "#6ad856";
      c.fillRect(x0 + 4, y0 + 4, 8, 6);
      c.fillStyle = "#96ec78";
      c.fillRect(x0 + 5, y0 + 5, 5, 3);
    } else if (k === "semangka") {
      c.fillStyle = OL; c.fillRect(x0 + 3, y0 + 3, 10, 10);
      c.fillStyle = "#3d8c3c"; c.fillRect(x0 + 4, y0 + 4, 8, 8);
      c.fillStyle = "#1e5420"; c.fillRect(x0 + 6, y0 + 4, 1, 8); c.fillRect(x0 + 9, y0 + 4, 1, 8);
      c.fillStyle = "#8ee46c"; c.fillRect(x0 + 5, y0 + 5, 2, 2);
    } else if (k === "melon_emas") {
      c.fillStyle = OL; c.fillRect(x0 + 3, y0 + 3, 10, 10);
      c.fillStyle = "#f8d056"; c.fillRect(x0 + 4, y0 + 4, 8, 8);
      c.fillStyle = "#d6a630"; c.fillRect(x0 + 7, y0 + 4, 2, 8);
      c.fillStyle = "#3e9836"; c.fillRect(x0 + 6, y0 + 2, 4, 2);
    } else if (k === "nanas") {
      c.fillStyle = OL; c.fillRect(x0 + 4, y0 + 5, 8, 8);
      c.fillStyle = "#e59d2e"; c.fillRect(x0 + 5, y0 + 6, 6, 6);
      c.fillStyle = "#f5ce63"; c.fillRect(x0 + 6, y0 + 7, 2, 2); c.fillRect(x0 + 8, y0 + 9, 2, 2);
      c.fillStyle = "#388e3c"; c.fillRect(x0 + 5, y0 + 2, 6, 4);
    } else if (k === "ubi_ungu") {
      c.fillStyle = OL; c.fillRect(x0 + 2, y0 + 3, 12, 10);
      c.fillStyle = "#489a3e"; c.fillRect(x0 + 3, y0 + 3, 10, 6);
      c.fillStyle = "#8a4ba8"; c.fillRect(x0 + 4, y0 + 7, 8, 5);
      c.fillStyle = "#c89ae0"; c.fillRect(x0 + 5, y0 + 8, 3, 2);
    } else if (k === "stroberi") {
      c.fillStyle = OL; c.fillRect(x0 + 2, y0 + 2, 12, 11);
      c.fillStyle = "#3d9140"; c.fillRect(x0 + 3, y0 + 3, 10, 9);
      c.fillStyle = "#e33b52";
      c.fillRect(x0 + 4, y0 + 6, 3, 3); c.fillRect(x0 + 9, y0 + 6, 3, 3); c.fillRect(x0 + 6, y0 + 9, 3, 3);
      c.fillStyle = "#fff5e4"; c.fillRect(x0 + 7, y0 + 4, 2, 2);
    } else {
      c.fillStyle = OL; c.fillRect(x0 + 3, y0 + 3, 10, 10);
      c.fillStyle = "#62b84a"; c.fillRect(x0 + 4, y0 + 4, 8, 8);
    }
    // Kilau panen keemasan di pojok kiri atas
    c.fillStyle = "#fff4a8";
    c.fillRect(x0 + 2, y0 + 2, 2, 2);
  }

  function gambarOrangSawah(c, x0, y0) {
    // Orang-orangan sawah kayu khas mockup v4
    c.fillStyle = OL;
    c.fillRect(x0 + 6, y0 + 10, 4, 18);
    c.fillRect(x0 + 1, y0 + 13, 14, 4);
    c.fillStyle = "#b0763c";
    c.fillRect(x0 + 7, y0 + 11, 2, 16);
    c.fillStyle = "#4a84b8";
    c.fillRect(x0 + 5, y0 + 13, 6, 8);
    c.fillStyle = "#f2cc58";
    c.fillRect(x0 + 2, y0 + 7, 12, 4);
    c.fillRect(x0 + 4, y0 + 4, 8, 3);
  }

  // Kondisi lahan liar deterministik (saat tamu belum login / petak belum dimiliki siapa pun)
  function jenisLiar(blok, gx, gy) {
    const h = hash2(gx + (blok === "utara" ? 11 : 53), gy + 7, 99) % 100;
    if (h < 18) return "gulma";
    if (h < 28) return "ranting_liar";
    if (h < 36) return "tunggul_kecil";
    if (h < 44) return "batu_kerikil";
    return "rumput";
  }

  function dalamSkip(z, tx, ty) {
    return z.skip.some(r => tx >= r.tx0 && tx <= r.tx1 && ty >= r.ty0 && ty <= r.ty1);
  }

  function gambarZona(blok) {
    const obj = kanvasObj[blok];
    if (!obj || !adegan) return;
    const z = ZONA[blok], cov = z.cover;
    const c = obj.tex.getContext();
    c.clearRect(0, 0, cov.w * T, cov.h * T);

    // 1. Tutup lukisan diam di sekitar zona ladang dengan padang rumput selaras mockup v4
    for (let dy = 0; dy < cov.h; dy++) {
      for (let dx = 0; dx < cov.w; dx++) {
        const tx = cov.tx0 + dx, ty = cov.ty0 + dy;
        if (dalamSkip(z, tx, ty)) continue;
        const dalamGrid = tx >= z.tx0 && tx < z.tx0 + z.lebar && ty >= z.ty0 && ty < z.ty0 + z.tinggi;
        gambarRumput(c, dx * T, dy * T, tx, ty, dalamGrid);
      }
    }
    if (z.clearPx) {
      for (const r of z.clearPx) c.clearRect(r.x - cov.tx0 * T, r.y - cov.ty0 * T, r.w, r.h);
    }

    // 2. Bingkai halus zona petak & 4 patok kayu sudut (penanda batas lahan buka-sendiri)
    const gx0 = (z.tx0 - cov.tx0) * T, gy0 = (z.ty0 - cov.ty0) * T;
    const gw = z.lebar * T, gh = z.tinggi * T;
    c.strokeStyle = "rgba(186, 162, 92, 0.72)";
    c.lineWidth = 2;
    c.strokeRect(gx0 - 2, gy0 - 2, gw + 4, gh + 4);

    // Patok sudut di luar bingkai (hanya kalau tidak masuk area skip; untuk blok rapat, pasang tanda sudut halus)
    for (const [stx, sty] of [
      [z.tx0 - 1, z.ty0 - 1], [z.tx0 + z.lebar, z.ty0 - 1],
      [z.tx0 - 1, z.ty0 + z.tinggi], [z.tx0 + z.lebar, z.ty0 + z.tinggi],
    ]) {
      const sdx = stx - cov.tx0, sdy = sty - cov.ty0;
      if (sdx >= 0 && sdx < cov.w && sdy >= 0 && sdy < cov.h && !dalamSkip(z, stx, sty)) {
        gambarPatok(c, sdx * T, sdy * T);
      }
    }
    if (z.tx0 === cov.tx0) {
      // Patok mini di 4 sudut bingkai grid (Blok Selatan) agar tidak menimpa jerami/kandang sekitar
      for (const [mx, my] of [[gx0, gy0 - 5], [gx0 + gw - 5, gy0 - 5], [gx0, gy0 + gh + 1], [gx0 + gw - 5, gy0 + gh + 1]]) {
        c.fillStyle = OL; c.fillRect(mx, my, 5, 4);
        c.fillStyle = "#f6cc58"; c.fillRect(mx + 1, my + 1, 3, 2);
      }
    }

    // 3. Gambar tiap petak asli dari API v44 (atau lahan liar bila tamu)
    const petakMap = new Map();
    const blokData = data && !data.tamu && data.blok && data.blok[blok];
    if (blokData && Array.isArray(blokData.petak)) {
      for (const s of blokData.petak) petakMap.set(`${s.gx},${s.gy}`, s);
    }

    const liar = !blokData;
    const jenisDi = (x, y) => {
      if (x < 0 || y < 0 || x >= z.lebar || y >= z.tinggi) return null;
      if (liar) return jenisLiar(blok, x, y);
      const cell = petakMap.get(`${x},${y}`);
      return cell ? cell.jenis : "rumput";
    };
    const adalahTanah = (x, y) => {
      const j = jenisDi(x, y);
      return j === "cangkul_kosong" || j === "tanaman" || j === "sampah_tanaman";
    };
    for (let gy = 0; gy < z.tinggi; gy++) {
      for (let gx = 0; gx < z.lebar; gx++) {
        const px = (z.tx0 + gx - cov.tx0) * T;
        const py = (z.ty0 + gy - cov.ty0) * T;
        const s = petakMap.get(`${gx},${gy}`);
        const jenis = liar ? jenisLiar(blok, gx, gy) : (s ? s.jenis : "rumput");
        const conn = {
          up: adalahTanah(gx, gy - 1), dn: adalahTanah(gx, gy + 1),
          lt: adalahTanah(gx - 1, gy), rt: adalahTanah(gx + 1, gy),
          ul: adalahTanah(gx - 1, gy - 1), ur: adalahTanah(gx + 1, gy - 1),
          dl: adalahTanah(gx - 1, gy + 1), dr: adalahTanah(gx + 1, gy + 1),
        };

        if (jenis === "rumput") {
          // Grid tipis super lembut agar batas petak terbaca saat berjalan di ladang
          c.strokeStyle = "rgba(74, 126, 44, 0.22)";
          c.lineWidth = 1;
          c.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
        } else if (jenis === "cangkul_kosong") {
          gambarTanah(c, px, py, !!(data && data.cuaca_basah_hari_ini), conn);
        } else if (jenis === "tanaman" && s) {
          const basah = !!(s.tersiram_hari_ini || (data && data.cuaca_basah_hari_ini));
          gambarTanah(c, px, py, basah && !s.layu, conn);
          gambarTanaman(c, px, py, s);
        } else if (jenis === "sampah_tanaman") {
          gambarTanah(c, px, py, false, conn);
          gambarMati(c, px, py);
        } else if (jenis === "gulma") {
          gambarGulma(c, px, py);
        } else if (jenis === "ranting_liar") {
          gambarRanting(c, px, py);
        } else if (jenis === "tunggul_kecil") {
          gambarTunggul(c, px, py, 1);
        } else if (jenis === "tunggul_keras") {
          gambarTunggul(c, px, py, 2);
        } else if (jenis === "tunggul_tua") {
          gambarTunggul(c, px, py, 3);
        } else if (jenis === "batu_liar" || jenis === "batu_kerikil") {
          gambarBatu(c, px, py, 1);
        } else if (jenis === "batu_sedang") {
          gambarBatu(c, px, py, 2);
        } else if (jenis === "batu_besar") {
          gambarBatu(c, px, py, 3);
        }
      }
    }

    // 4. Orang-orangan sawah Blok Utara tetap berdiri ramah di pinggir timur
    if (z.orangSawah) {
      const osx = (z.orangSawah.tx - cov.tx0) * T, osy = (z.orangSawah.ty - cov.ty0) * T;
      gambarOrangSawah(c, osx, osy);
    }

    obj.tex.refresh();
  }

  function gambarSemuaZona() {
    if (!adegan || Kota.ruang() !== "perumahan") return;
    gambarZona("utara");
    gambarZona("selatan");
    perbaruiPapanPemilik();
    perbaruiHotbar();
  }

  function perbaruiPapanPemilik() {
    papanLabels.forEach(t => { try { Kota.lepaskan(t); } catch (e) {} });
    papanLabels = [];
    if (!adegan || Kota.ruang() !== "perumahan") return;

    let teks, cls;
    if (!data || data.tamu) {
      teks = "🌱 Lahan Liar · Masuk untuk bertani";
      cls = "papan ladang-papan liar";
    } else if (data.milik_sendiri) {
      const nm = (data.pemilik && data.pemilik.nama) || "Warga";
      const kuo = data.kuota ? ` (${data.kuota.dipakai}/${data.kuota.maks})` : "";
      const titip = data.titip_ladang && data.titip_ladang.aktif_hari_ini ? " · 🛡️ Titip" : "";
      teks = `🏡 Ladang ${nm}${kuo}${titip}`;
      cls = "papan ladang-papan milik";
    } else {
      const nm = (data.pemilik && data.pemilik.nama) || "Tetangga";
      teks = `🔒 Ladang ${nm} · Hanya Baca`;
      cls = "papan ladang-papan tamu";
    }

    for (const bk of ["utara", "selatan"]) {
      const z = ZONA[bk];
      const d = el("div", cls, teks);
      papanLabels.push(Kota.tempelkan(d, () => [z.papan.x, z.papan.y]));
    }
  }

  /* =========================================================================
     2. SOROTAN PETAK DI DEPAN PEMAIN, DETEKSI AKSI, & PARTIKEL UMPAN BALIK
     ========================================================================= */
  function cariSelDiTile(tx, ty) {
    for (const bk of ["utara", "selatan"]) {
      const z = ZONA[bk];
      if (tx >= z.tx0 && tx < z.tx0 + z.lebar && ty >= z.ty0 && ty < z.ty0 + z.tinggi) {
        const gx = tx - z.tx0, gy = ty - z.ty0;
        const bData = data && !data.tamu && data.blok && data.blok[bk];
        const sel = bData && bData.petak ? bData.petak[gy * z.lebar + gx] : {
          blok: bk, gx, gy, jenis: jenisLiar(bk, gx, gy), tanaman: "", hari_tumbuh: 0, butuh_hari: 0,
          siap_panen: false, layu: false, tersiram_hari_ini: false, nama_tanaman: "",
        };
        return {blok: bk, gx, gy, tx, ty, sel};
      }
    }
    return null;
  }

  function hitungTargetPemain() {
    if (!adegan || Kota.ruang() !== "perumahan") return null;
    const pos = Kota.posisi();
    if (!pos) return null;
    const [dx, dy] = ARAH_VEC[pos.arah] || [0, 1];
    // 1) Utamakan petak 1 langkah (16 px) di depan arah hadap pemain
    const ftx = Math.floor((pos.x + dx * T) / T), fty = Math.floor((pos.y + dy * T) / T);
    const depan = cariSelDiTile(ftx, fty);
    if (depan) return depan;
    // 2) Cadangan: petak tepat di bawah kaki pemain
    const ctx = Math.floor(pos.x / T), cty = Math.floor(pos.y / T);
    return cariSelDiTile(ctx, cty);
  }

  function cekDekatZona() {
    if (!adegan || Kota.ruang() !== "perumahan") return false;
    const pos = Kota.posisi();
    if (!pos) return false;
    const tx = pos.x / T, ty = pos.y / T;
    for (const bk of ["utara", "selatan"]) {
      const z = ZONA[bk];
      if (tx >= z.tx0 - 5 && tx <= z.tx0 + z.lebar + 5 && ty >= z.ty0 - 5 && ty <= z.ty0 + z.tinggi + 5) {
        return bk;
      }
    }
    return false;
  }

  function gambarSorotan(dt) {
    if (!sorotGfx || !adegan || Kota.ruang() !== "perumahan") return;
    sorotGfx.clear();

    const zonaDekat = cekDekatZona();
    const berubahDekat = Boolean(zonaDekat) !== dekatLadang;
    dekatLadang = Boolean(zonaDekat);
    if (zonaDekat) blokKini = zonaDekat;
    if (berubahDekat) {
      document.body.classList.toggle("di-ladang", dekatLadang);
      perbaruiHotbar();
    }

    targetKini = hitungTargetPemain();
    perbaruiInfoPetak();
    if (!targetKini) return;

    pulseT += dt;
    const alpha = matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 0.9
      : (0.65 + 0.3 * Math.sin(pulseT * 0.008));

    const z = ZONA[targetKini.blok];
    const hb = HOTBAR.find(x => x.id === alatAktif) || HOTBAR[3];
    const milikSendiri = !!(data && !data.tamu && data.milik_sendiri);
    const warna = !data || data.tamu ? 0xffe478 : (!milikSendiri ? 0xe05347 : 0xffe26a);

    // Hitung pratinjau jangkauan AoE (Tembaga/Perak) bila memegang alat ber-AoE
    let aw = 1, ah = 1;
    if (milikSendiri && hb.alat && data.alat) {
      const tier = data.alat[hb.alat] || 0;
      if (tier > 0 && AOE_ALAT[hb.alat] && AOE_ALAT[hb.alat][tier]) {
        [aw, ah] = AOE_ALAT[hb.alat][tier];
      }
    }
    const maxW = Math.min(aw, z.lebar - targetKini.gx);
    const maxH = Math.min(ah, z.tinggi - targetKini.gy);
    const rx = targetKini.tx * T, ry = targetKini.ty * T;

    // Isi lembut pada seluruh area AoE
    sorotGfx.fillStyle(warna, 0.16 * alpha);
    sorotGfx.fillRect(rx, ry, maxW * T, maxH * T);
    // Garis luar AoE + garis tebal petak utama di depan pemain
    if (maxW > 1 || maxH > 1) {
      sorotGfx.lineStyle(1, warna, 0.65 * alpha);
      sorotGfx.strokeRect(rx + 0.5, ry + 0.5, maxW * T - 1, maxH * T - 1);
    }
    sorotGfx.lineStyle(2, warna, alpha);
    sorotGfx.strokeRect(rx + 1, ry + 1, T - 2, T - 2);
  }

  function partikelPetak(tx, ty, warna) {
    if (!adegan || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cx = tx * T + 8, cy = ty * T + 8;
    for (let i = 0; i < 6; i++) {
      const dot = adegan.add.rectangle(cx + (Math.random() - 0.5) * 6, cy + (Math.random() - 0.5) * 6, 3, 3, warna).setDepth(500);
      adegan.tweens.add({
        targets: dot,
        x: dot.x + (Math.random() - 0.5) * 18,
        y: dot.y - 6 - Math.random() * 12,
        alpha: 0,
        duration: 380 + Math.random() * 140,
        onComplete: () => dot.destroy(),
      });
    }
  }

  function teksTargetAksi(tgt) {
    if (!tgt) return null;
    if (!data || data.tamu) return "🌱 Lahan Liar (Masuk untuk bertani)";
    if (!data.milik_sendiri) return `🔒 Ladang ${(data.pemilik && data.pemilik.nama) || "Warga"} (Hanya Baca)`;
    const hb = HOTBAR.find(x => x.id === alatAktif) || HOTBAR[3];
    const s = tgt.sel;
    if (hb.id === "bibit") {
      const bi = BIBIT_UI.find(x => x.kode === bibitKini) || BIBIT_UI[0];
      return `🌱 Tanam ${bi.nama} (${tgt.gx},${tgt.gy})`;
    }
    if (hb.id === "panen" && s && s.siap_panen) return `🧺 Panen ${s.nama_tanaman}!`;
    if (hb.id === "siram" && s && s.layu) return `🚿 Selamatkan ${s.nama_tanaman} (LAYU)!`;
    return `${hb.ikon} ${hb.label} petak (${tgt.gx},${tgt.gy})`;
  }

  function targetAksi() {
    if (!adegan || Kota.ruang() !== "perumahan") return null;
    targetKini = hitungTargetPemain();
    if (!targetKini) return null;
    return {
      kunci: `ld:${targetKini.blok}:${targetKini.gx}:${targetKini.gy}:${alatAktif}:${bibitKini}:${data && data.milik_sendiri ? 1 : 0}`,
      teks: teksTargetAksi(targetKini),
      jalankan: () => pakaiAlatDi(targetKini.blok, targetKini.gx, targetKini.gy),
    };
  }

  async function pakaiAlatDi(blok, gx, gy) {
    if (sibuk) return;
    if (!Akun.sudahWarga() || !data || data.tamu) {
      Kota.kabar("Ini lahan liar — masuk dulu dengan akun Google untuk mulai bertani!");
      if (typeof Akun !== "undefined" && Akun.pastikan) Akun.pastikan("Bertani di Desa Warga", () => muat().then(gambarSemuaZona));
      return;
    }
    if (!data.milik_sendiri) {
      Kota.kabar(`Petak ini milik ${(data.pemilik && data.pemilik.nama) || "warga lain"} — hanya pemilik yang bisa mengolahnya.`);
      if (typeof Suara !== "undefined") Suara.putar("pintu-terkunci", 0.45);
      return;
    }

    const z = ZONA[blok];
    const bData = data.blok && data.blok[blok];
    const s = bData && bData.petak ? bData.petak[gy * z.lebar + gx] : null;
    const hb = HOTBAR.find(x => x.id === alatAktif) || HOTBAR[3];
    const alatMap = data.alat || {};

    // Validasi ramah sebelum kirim ke server agar umpan balik instan & 0 error tak perlu
    if (hb.alat && !(alatMap[hb.alat] >= 1)) {
      Kota.kabar(`Belum punya ${hb.label}! Beli dulu di Toko Alat Mbak Dewi.`);
      if (typeof Suara !== "undefined") Suara.putar("ui-batal", 0.4);
      return;
    }
    if (hb.aksi === "bersih") {
      const rInfo = s && RINTANGAN_INFO[s.jenis];
      if (!rInfo) {
        Kota.kabar("Tidak ada gulma, ranting, tunggul, atau batu di petak ini.");
        return;
      }
      if (rInfo.alat !== hb.alat) {
        const namaAlat = {sabit: "Sabit", kapak: "Kapak", palu: "Palu"}[rInfo.alat];
        Kota.kabar(`Pakai ${namaAlat} untuk membersihkan ${rInfo.nama} ini!`);
        return;
      }
      if ((alatMap[rInfo.alat] || 0) < rInfo.min) {
        const tierNm = {1: "Dasar", 2: "Tembaga", 3: "Perak"}[rInfo.min];
        Kota.kabar(`Butuh ${hb.label} ${tierNm} dari Toko Alat untuk membersihkan ${rInfo.nama}.`);
        return;
      }
    } else if (hb.aksi === "cangkul") {
      if (s && s.jenis !== "rumput") {
        Kota.kabar(s.jenis === "cangkul_kosong" ? "Tanah sudah dicangkul — ganti ke Bibit (5) untuk menanam!" : "Bersihkan dulu rintangan di petak ini sebelum mencangkul.");
        return;
      }
    } else if (hb.aksi === "tanam") {
      if (s && s.jenis !== "cangkul_kosong") {
        Kota.kabar("Cangkul dulu tanah menjadi petak kosong sebelum menanam bibit!");
        return;
      }
    } else if (hb.aksi === "siram") {
      if (!s || s.jenis !== "tanaman") {
        Kota.kabar("Tidak ada tanaman untuk disiram di petak ini.");
        return;
      }
      if (s.tersiram_hari_ini) {
        Kota.kabar(`${s.nama_tanaman} sudah disiram hari ini.`);
        return;
      }
    } else if (hb.aksi === "panen") {
      if (!s || s.jenis !== "tanaman") {
        Kota.kabar("Tidak ada tanaman di petak ini.");
        return;
      }
      if (!s.siap_panen) {
        Kota.kabar(`${s.nama_tanaman} belum siap panen (${s.hari_tumbuh}/${s.butuh_hari} hari siram).`);
        return;
      }
    }

    sibuk = true;
    try {
      const payload = {aksi: hb.aksi, blok, gx, gy};
      if (hb.aksi === "tanam") payload.bibit = bibitKini;
      const h = await Akun.kirim("/api/ladang/aksi", payload);
      if (typeof Ramai !== "undefined" && Ramai.aturGiat) Ramai.aturGiat("kebun", 2600);
      if (typeof Suara !== "undefined") Suara.putar(hb.aksi === "panen" ? "hadiah" : "ui-klik", 0.45);
      const col = {bersih: 0x74d048, cangkul: 0xb07a4a, tanam: 0xffe26a, siram: 0x52c4f7, panen: 0xffe478}[hb.aksi] || 0xffe478;
      for (const [nx, ny] of (h.terkena || [[gx, gy]])) {
        partikelPetak(z.tx0 + nx, z.ty0 + ny, col);
      }
      await Promise.all([muat(), Ekonomi.muat()]);
      gambarSemuaZona();
      Kota.segarkanAksi();
      if (h.hasil && h.hasil.length) {
        Kota.kabar(`Berhasil! Dapat ${h.hasil.join(", ")} masuk tas.`);
      } else if (hb.aksi === "siram" && s && s.layu) {
        Kota.kabar(`${s.nama_tanaman} yang layu berhasil diselamatkan!`);
      }
    } catch (e) {
      Kota.kabar(e.message || "Aksi ladang tidak bisa dijalankan di petak ini.");
    } finally {
      sibuk = false;
    }
  }

  // Klik / ketuk langsung pada petak ladang di dunia (desktop & layar sentuh)
  function klikDunia(wx, wy) {
    if (!adegan || Kota.ruang() !== "perumahan") return false;
    const tx = Math.floor(wx / T), ty = Math.floor(wy / T);
    const hit = cariSelDiTile(tx, ty);
    if (!hit) return false;
    const pos = Kota.posisi();
    if (!pos) return true;
    const dist = Math.hypot((tx * T + 8) - pos.x, (ty * T + 8) - pos.y);
    if (dist > 56) {
      Kota.kabar("Berjalanlah mendekat ke petak itu dulu lalu klik atau tekan E!");
      return true;
    }
    pakaiAlatDi(hit.blok, hit.gx, hit.gy);
    return true;
  }

  /* =========================================================================
     3. HOTBAR BAWAH RAMAH HP (390x844) & DESKTOP + PEMILIH BIBIT SEBARIS
     ========================================================================= */
  function pastikanHotbarDOM() {
    let wrap = $("ladang-hotbar");
    if (wrap) return wrap;
    wrap = el("div", "ladang-hotbar");
    wrap.id = "ladang-hotbar";
    wrap.hidden = true;
    wrap.setAttribute("role", "toolbar");
    wrap.setAttribute("aria-label", "Alat bertani di dunia");
    document.body.append(wrap);
    return wrap;
  }

  function perbaruiInfoPetak() {
    const infoEl = $("ladang-petak-info");
    if (!infoEl) return;
    const hb = HOTBAR.find(x => x.id === alatAktif) || HOTBAR[3];
    const alatTag = hb.id === "bibit"
      ? `${hb.ikon} ${BIBIT_UI.find(x => x.kode === bibitKini)?.nama || "Bibit"}`
      : `${hb.ikon} ${hb.label}`;
    if (!targetKini) {
      infoEl.textContent = data && !data.tamu
        ? (data.milik_sendiri ? `${alatTag} · Jalan ke petak ladang` : `Hanya Baca · Ladang ${(data.pemilik && data.pemilik.nama) || ""}`)
        : "Lahan Liar · Masuk untuk membuka ladangmu";
      return;
    }
    const s = targetKini.sel;
    const [, ket] = ikonSel(s);
    const own = !data || data.tamu ? "Lahan Liar" : (data.milik_sendiri ? alatTag : `Milik ${(data.pemilik && data.pemilik.nama) || "Tetangga"} (Baca)`);
    infoEl.textContent = `${own} · (${targetKini.gx},${targetKini.gy}) ${ket}`;
  }

  function perbaruiHotbar() {
    const wrap = pastikanHotbarDOM();
    const tampil = adegan && Kota.ruang() === "perumahan" && dekatLadang;
    const stripAktif = !!(tampil && pilihBibitBuka && alatAktif === "bibit" && data && !data.tamu && data.milik_sendiri);
    wrap.hidden = !tampil;
    document.body.classList.toggle("ladang-bibit-buka", stripAktif);
    if (!tampil) return;

    wrap.replaceChildren();
    const infoEl = el("div", "ladang-petak-info");
    infoEl.id = "ladang-petak-info";
    wrap.append(infoEl);
    perbaruiInfoPetak();

    const m = (data && data.musim) || (typeof Sosial !== "undefined" ? Sosial.musim() : {kode: "kemarau"});

    // Strip pemilih bibit musiman (muncul tepat di atas hotbar bila alat aktif = bibit)
    if (pilihBibitBuka && alatAktif === "bibit" && data && !data.tamu && data.milik_sendiri) {
      const strip = el("div", "ladang-bibit-strip");
      for (const bi of BIBIT_UI) {
        if (bi.musim !== "semua" && bi.musim !== m.kode) continue;
        const b = el("button", "tbl ladang-bibit-btn" + (bibitKini === bi.kode ? " aktif" : ""), `${bi.nama} (${bi.harga})`);
        b.type = "button";
        b.dataset.bibit = bi.kode;
        b.onclick = () => {
          bibitKini = bi.kode;
          pilihBibitBuka = false;
          perbaruiHotbar();
          Kota.segarkanAksi();
        };
        strip.append(b);
      }
      wrap.append(strip);
    }

    const baris = el("div", "ladang-hotbar-baris");

    // Mode kunjungan hanya-baca (petak milik warga lain)
    if (data && !data.tamu && !data.milik_sendiri) {
      const bBack = el("button", "tbl utama ladang-hb-btn", "🏡 Kembali ke Ladangku");
      bBack.type = "button";
      bBack.onclick = () => lihatPemilik(null);
      const bQuick = el("button", "tbl ladang-hb-btn", "📋 Kelola cepat");
      bQuick.type = "button";
      bQuick.onclick = () => buka({id: blokKini === "selatan" ? "ladang-selatan" : "ladang-utara"});
      baris.append(bBack, bQuick);
      wrap.append(baris);
      return;
    }

    const alatMap = (data && !data.tamu && data.alat) || {};
    for (const item of HOTBAR) {
      const tier = item.alat ? (alatMap[item.alat] || 0) : 1;
      const terkunci = item.alat && (!data || data.tamu || tier < 1);
      const aktif = alatAktif === item.id;
      const btn = el("button", "tbl ladang-hb-btn" + (aktif ? " aktif" : "") + (terkunci ? " terkunci" : ""));
      btn.type = "button";
      btn.dataset.alat = item.id;
      btn.setAttribute("aria-pressed", String(aktif));
      btn.setAttribute("aria-label", `${item.label}${terkunci ? " (terkunci)" : ""}`);
      btn.title = `${item.label}${item.alat && tier > 0 ? ` T${tier}` : ""}`;
      let sub = item.id === "bibit"
        ? (BIBIT_UI.find(x => x.kode === bibitKini)?.nama || "Bibit")
        : (item.alat ? (tier > 0 ? `T${tier}` : "🔒") : item.label);
      btn.append(el("span", "hb-ikon", item.ikon), el("span", "hb-teks", sub), el("kbd", "hb-kunci", item.kunci));
      btn.onclick = () => pilihAlat(item.id, item.id === "bibit");
      baris.append(btn);
    }

    const bQuick = el("button", "tbl ladang-hb-btn kelola");
    bQuick.type = "button";
    bQuick.id = "btn-kelola-cepat";
    bQuick.setAttribute("aria-label", "Kelola cepat ladang");
    bQuick.title = "Kelola cepat";
    bQuick.append(el("span", "hb-ikon", "📋"), el("span", "hb-teks", "Kelola cepat"));
    bQuick.onclick = () => buka({id: blokKini === "selatan" ? "ladang-selatan" : "ladang-utara"});
    baris.append(bQuick);

    wrap.append(baris);
  }

  function pilihAlat(id, toggleBibit = false) {
    if (!HOTBAR.some(x => x.id === id)) return;
    if (toggleBibit && alatAktif === "bibit") pilihBibitBuka = !pilihBibitBuka;
    else pilihBibitBuka = (id === "bibit");
    alatAktif = id;
    perbaruiHotbar();
    Kota.segarkanAksi();
  }

  async function lihatPemilik(kode) {
    pemilikKini = kode || null;
    await muat(pemilikKini);
    gambarSemuaZona();
    Kota.segarkanAksi();
    if (pemilikKini && data && data.pemilik) {
      Kota.kabar(`Berkunjung ke Ladang ${data.pemilik.nama} (hanya baca).`);
    } else {
      Kota.kabar("Kembali ke ladang milikmu sendiri.");
    }
  }

  /* =========================================================================
     4. SIKLUS HIDUP PHASER & DATA API v44 (ZERO PERUBAHAN SERVER!)
     ========================================================================= */
  async function muat(pemilik = pemilikKini) {
    try {
      const qs = pemilik ? `?pemilik=${encodeURIComponent(pemilik)}` : "";
      data = Akun.sudahWarga()
        ? await Akun.ambil("/api/ladang" + qs)
        : await fetch(API + "/api/ladang" + qs, {headers: {Accept: "application/json"}}).then(r => r.ok ? r.json() : null);
    } catch (e) { /* biarkan data lama */ }
    return data;
  }

  function pasangDiDunia(sc) {
    adegan = sc;
    kanvasObj = {};
    papanLabels = [];
    targetKini = null;
    dekatLadang = false;
    document.body.classList.remove("di-ladang", "ladang-bibit-buka");
    const wrap = $("ladang-hotbar");
    if (wrap) wrap.hidden = true;

    if (Kota.ruang() !== "perumahan") return;

    // Buat 2 tekstur kanvas dinamis ringan (1 per blok) tepat di atas lukisan v4
    for (const bk of ["utara", "selatan"]) {
      const z = ZONA[bk], cov = z.cover;
      const key = `ladang-tex-${bk}`;
      if (sc.textures.exists(key)) sc.textures.remove(key);
      const tex = sc.textures.createCanvas(key, cov.w * T, cov.h * T);
      const img = sc.add.image(cov.tx0 * T, cov.ty0 * T, key).setOrigin(0, 0).setDepth(2.0);
      kanvasObj[bk] = {key, tex, img};
    }
    sorotGfx = sc.add.graphics().setDepth(4.5);

    // Gambar kondisi awal (lahan liar bila belum selesai fetch), lalu segarkan dari API v44
    gambarSemuaZona();
    muat().then(() => {
      if (adegan === sc && Kota.ruang() === "perumahan") gambarSemuaZona();
    });

    sc.events.once("shutdown", () => {
      if (adegan === sc) adegan = null;
      kanvasObj = {};
      sorotGfx = null;
      papanLabels = [];
      targetKini = null;
      dekatLadang = false;
      document.body.classList.remove("di-ladang", "ladang-bibit-buka");
      const w = $("ladang-hotbar");
      if (w) w.hidden = true;
    });
  }

  Kota.saatSiap(({adegan: sc}) => pasangDiDunia(sc));
  Kota.tiapBingkai(dt => {
    if (adegan && Kota.ruang() === "perumahan") gambarSorotan(dt);
  });
  if (typeof Akun !== "undefined" && Akun.saatBerubah) {
    Akun.saatBerubah(() => {
      if (adegan && Kota.ruang() === "perumahan") muat().then(gambarSemuaZona);
    });
  }

  /* =========================================================================
     5. JENDELA "KELOLA CEPAT" (GRID MODAL LAMA) + TITIP + KANDANG + KOTAK KIRIM
     ========================================================================= */
  function ikonSel(s) {
    switch (s.jenis) {
      case "rumput": return ["", "Rumput bersih"];
      case "cangkul_kosong": return ["🟫", "Tanah dicangkul (kosong 3 hr -> rumput)"];
      case "gulma": return ["🌿", "Gulma (Sabit)"];
      case "sampah_tanaman": return ["🥀", "Tanaman mati (Sabit)"];
      case "ranting_liar":
      case "tunggul_kecil": return ["🪵", "Ranting/tunggul kecil (Kapak Dasar)"];
      case "tunggul_keras": return ["🪵", "Tunggul keras (Kapak Tembaga)"];
      case "tunggul_tua": return ["🪵", "Tunggul tua (Kapak Perak)"];
      case "batu_liar":
      case "batu_kerikil": return ["🪨", "Batu kerikil (Palu Dasar)"];
      case "batu_sedang": return ["🪨", "Batu sedang (Palu Tembaga)"];
      case "batu_besar": return ["🪨", "Batu besar (Palu Perak)"];
      case "tanaman":
        if (s.layu) return ["🍂", `${s.nama_tanaman}: LAYU (${s.hari_kering} hr kering — siram untuk menyelamatkan!)`];
        if (s.siap_panen) return ["🌾", `${s.nama_tanaman}: SIAP PANEN!`];
        return [s.tersiram_hari_ini ? "💧" : "🌱", `${s.nama_tanaman} (${s.hari_tumbuh}/${s.butuh_hari} hr siram)`];
      default: return ["?", s.jenis];
    }
  }

  function pilihAksiOtomatis(s) {
    if (s.jenis === "tanaman") {
      if (s.siap_panen) return "panen";
      if (!s.tersiram_hari_ini) return "siram";
    }
    return modeKini;
  }

  async function renderLadang() {
    const d = data;
    if (!d) {
      Panel.buka("Kelola Cepat Ladang", [el("p", "redup", "Data ladang belum bisa dimuat.")], [{teks: "Tutup"}]);
      return;
    }
    if (d.tamu) {
      Panel.buka("🌱 Zona Ladang Buka-Sendiri", [
        el("p", null, "Di Blok Utara dan Blok Selatan Desa Warga, setiap warga bisa membuka ladang bebas hingga 120 petak langsung di atas peta, menanam bibit musiman Kemarau/Hujan, dan merawat ayam di Lumbung Tani."),
        el("p", "redup", "Masuk dengan akun Google untuk mulai membuka ladangmu sendiri (hanya pemilik yang bisa mengolah petaknya)."),
      ], [{teks: "Tutup"}]);
      return;
    }

    const m = d.musim || {kode: "kemarau", nama: "Musim Kemarau", hari_musim: 1};
    const b = d.blok[blokKini] || d.blok.utara;
    const titip = d.titip_ladang || {};
    const milikSendiri = !!d.milik_sendiri;
    const isi = [];

    const infoBar = el("div", "ladang-info");
    infoBar.append(
      el("b", null, `${milikSendiri ? "Kelola Cepat · Ladang Milikmu" : "Berkunjung (Hanya Baca)"} · Pemilik: ${(d.pemilik && d.pemilik.nama) || "Warga"}`),
      el("span", "redup", `Kuota petak: ${d.kuota.dipakai}/${d.kuota.maks} · ${m.nama} hari ${m.hari_musim}/14` +
        (d.cuaca_basah_hari_ini ? " · 🌧️ Hujan Bengkulu (otomatis tersiram!)" : "") +
        (titip.aktif_hari_ini ? " · 🛡️ Titip Ladang AKTIF (beku)" : ""))
    );
    isi.push(infoBar);

    const tabBar = el("div", "peta-tabs");
    for (const [bk, bNama] of [["utara", "Blok Utara (8×6)"], ["selatan", "Blok Selatan (12×6)"]]) {
      const tb = el("button", "tbl peta-tab" + (blokKini === bk ? " aktif" : ""), bNama);
      tb.type = "button";
      tb.onclick = () => { blokKini = bk; renderLadang(); };
      tabBar.append(tb);
    }
    isi.push(tabBar);

    if (milikSendiri) {
      const alatBar = el("div", "peta-chips");
      for (const [mk, label] of MODE_LIST) {
        const btn = el("button", "tbl peta-chip" + (modeKini === mk ? " aktif" : ""), label);
        btn.type = "button";
        btn.dataset.mode = mk;
        btn.onclick = () => { modeKini = mk; renderLadang(); };
        alatBar.append(btn);
      }
      isi.push(alatBar);

      if (modeKini === "tanam") {
        const bibBar = el("div", "peta-chips");
        for (const bi of BIBIT_UI) {
          if (bi.musim !== "semua" && bi.musim !== m.kode) continue;
          const bb = el("button", "tbl peta-chip" + (bibitKini === bi.kode ? " aktif" : ""), `${bi.nama} (${bi.harga})`);
          bb.type = "button";
          bb.dataset.bibit = bi.kode;
          bb.onclick = () => { bibitKini = bi.kode; renderLadang(); };
          bibBar.append(bb);
        }
        isi.push(bibBar);
      }
    }

    const bungkus = el("div", "ladang-bungkus");
    const grid = el("div", "ladang-grid");
    grid.style.gridTemplateColumns = `repeat(${b.lebar}, 44px)`;
    for (const s of b.petak) {
      const [simbol, ket] = ikonSel(s);
      const cls = [
        "ladang-sel",
        `j-${s.jenis}`,
        s.siap_panen ? "siap" : "",
        s.layu ? "layu" : "",
        s.tersiram_hari_ini ? "basah" : "",
      ].filter(Boolean).join(" ");
      const cell = el("button", cls, simbol);
      cell.type = "button";
      cell.title = `(${s.gx},${s.gy}) ${ket}`;
      cell.setAttribute("aria-label", `Petak ${s.gx},${s.gy}: ${ket}`);
      cell.dataset.gx = String(s.gx);
      cell.dataset.gy = String(s.gy);
      cell.disabled = !milikSendiri;
      cell.onclick = async () => {
        const aksi = pilihAksiOtomatis(s);
        cell.disabled = true;
        try {
          const payload = {aksi, blok: blokKini, gx: s.gx, gy: s.gy};
          if (aksi === "tanam") payload.bibit = bibitKini;
          const h = await Akun.kirim("/api/ladang/aksi", payload);
          if (typeof Suara !== "undefined") Suara.putar(aksi === "panen" ? "hadiah" : "ui-klik", 0.45);
          await Promise.all([muat(), Ekonomi.muat()]);
          gambarSemuaZona();
          if (h.hasil && h.hasil.length) Kota.kabar(`Dapat ${h.hasil.join(", ")}!`);
          renderLadang();
        } catch (e) {
          cell.disabled = false;
          Kota.kabar(e.message || "Aksi ladang tidak bisa dilakukan di petak ini.");
        }
      };
      grid.append(cell);
    }
    bungkus.append(grid);
    isi.push(bungkus);

    const a = d.alat || {};
    isi.push(el("p", "redup kecil-biasa",
      `Tip: Kamu bisa langsung berjalan ke petak di peta dan memakai alat lewat hotbar bawah (1–7, E/klik)! ` +
      `Alatmu: Cangkul T${a.cangkul || 0} · Penyiram T${a.penyiram || 0} · Sabit T${a.sabit || 0} · Kapak T${a.kapak || 0} · Palu T${a.palu || 0}.`));

    const tombol = [];
    if (milikSendiri) {
      tombol.push({teks: `🛡️ Titip Ladang (${titip.sisa_bulan ?? 7}/7)`, aksi: () => bukaTitip()});
      tombol.push({teks: "🐔 Kandang Ayam", aksi: () => bukaKandang()});
      tombol.push({teks: "📦 Kotak Kirim", aksi: () => bukaKotakKirim()});
      tombol.push({teks: "⛏️ Toko Alat", aksi: () => typeof TokoAlat !== "undefined" && TokoAlat.buka()});
      const tetangga = typeof Perumahan !== "undefined" && Perumahan.data && Object.values(Perumahan.data() || {})
        .filter(k => k && k.pemilik && k.pemilik.kode && (!d.pemilik || k.pemilik.kode !== d.pemilik.kode));
      if (tetangga && tetangga.length) {
        tombol.push({teks: "👀 Lihat Tetangga", aksi: () => bukaDaftarTetangga(tetangga)});
      }
    } else {
      tombol.push({teks: "🏡 Kembali ke Ladangku", utama: true, aksi: () => { Panel.tutup(); lihatPemilik(null); }});
    }
    tombol.push({teks: "Tutup"});
    Panel.buka(`📋 Kelola Cepat · ${b.nama}`, isi, tombol);
  }

  function bukaDaftarTetangga(daftar) {
    const ul = el("ul", "misi-daftar");
    for (const k of daftar.slice(0, 12)) {
      const li = el("li", "misi-kartu");
      const meta = el("div", "misi-meta");
      meta.append(el("b", null, k.pemilik.nama), el("span", "redup", `Kavling ${k.kode} · Mode hanya baca`));
      const bLihat = el("button", "tbl", "👀 Lihat di Dunia");
      bLihat.type = "button";
      bLihat.onclick = () => { Panel.tutup(); lihatPemilik(k.pemilik.kode); };
      li.append(meta, bLihat);
      ul.append(li);
    }
    Panel.buka("👀 Kunjungi Ladang Tetangga", [
      el("p", null, "Pilih tetangga untuk melihat kondisi ladangnya secara langsung di Desa Warga (hanya baca — tidak bisa diolah)."),
      ul,
    ], [{teks: "Kembali", aksi: () => renderLadang()}, {teks: "Tutup"}]);
  }

  async function buka(p) {
    if (p && p.id === "ladang-selatan") blokKini = "selatan";
    else if (p && p.id === "ladang-utara") blokKini = "utara";
    await muat();
    gambarSemuaZona();
    renderLadang();
  }

  async function bukaTitip() {
    const d = await muat();
    if (!d || d.tamu) { buka(); return; }
    const t = d.titip_ladang || {};
    const isi = [
      el("p", null, "Titip Ladang membekukan seluruh timer kerusakan ladang (tidak layu, tidak mati, tidak kembali rumput, tidak tumbuh gulma) saat ujian atau mudik."),
      el("p", null, `Kuota bulan ini: ${t.dipakai_bulan_ini || 0}/${t.maks_bulan || 7} hari terpakai (sisa ${t.sisa_bulan ?? 7} hari).`),
      el("p", "redup", "Anti-curang: hari yang sudah berjalan tetap terhitung 1 hari penuh walau diakhiri lebih awal; otomatis berakhir tanpa cron."),
    ];
    if (t.tanggal_aktif && t.tanggal_aktif.length) {
      isi.push(el("p", "kecil", `Tanggal aktif: ${t.tanggal_aktif.join(", ")}`));
    }
    const tombol = [];
    if ((t.sisa_bulan || 0) >= 1) {
      for (const hari of [1, 3, Math.min(7, t.sisa_bulan)]) {
        if (hari > (t.sisa_bulan || 0)) continue;
        if (tombol.some(x => x._hari === hari)) continue;
        tombol.push({
          _hari: hari,
          teks: `Aktifkan ${hari} Hari`,
          utama: hari === Math.min(7, t.sisa_bulan),
          aksi: async () => {
            try {
              const h = await Akun.kirim("/api/ladang/titip", {hari, mulai: "hari_ini"});
              if (typeof Suara !== "undefined") Suara.putar("hadiah", 0.5);
              await muat();
              gambarSemuaZona();
              Kota.kabar(`Titip Ladang aktif untuk ${h.tanggal.length} hari!`);
              bukaTitip();
            } catch (e) { Kota.kabar(e.message || "Gagal mengaktifkan Titip Ladang."); }
          },
        });
      }
    }
    if (t.tanggal_aktif && t.tanggal_aktif.length > 1) {
      tombol.push({
        teks: "Batalkan Hari Mendatang",
        aksi: async () => {
          try {
            const h = await Akun.kirim("/api/ladang/titip/batal", {});
            await muat();
            gambarSemuaZona();
            Kota.kabar(h.pesan || "Tanggal mendatang dibatalkan.");
            bukaTitip();
          } catch (e) { Kota.kabar(e.message || "Gagal membatalkan."); }
        },
      });
    }
    tombol.push({teks: "Kembali ke Kelola Cepat", aksi: () => renderLadang()});
    Panel.buka("🛡️ Titip Ladang", isi, tombol);
  }

  async function bukaKandang() {
    const d = await muat();
    if (!d || d.tamu) {
      Panel.buka("🐔 Lumbung Tani & Kandang Ayam", [el("p", "redup", "Masuk dengan akun Google untuk memelihara hingga 2 ekor ayam penghasil telur harian!")], [{teks: "Tutup"}]);
      return;
    }
    const k = d.kandang || {maks: 2, harga_berikut: 180, ayam: []};
    const isi = [
      el("p", null, `Kapasitas Kandang Ayam: ${k.ayam.length}/${k.maks} ekor. Beri pakan & elus 1×/hari WIB → telur siap setelah 4 jam (harga jual 12 koin).`),
      el("p", "redup", "Tenang: ayam tidak pernah sakit atau mati walau kamu absen lama."),
    ];
    if (k.ayam.length) {
      const ul = el("ul", "misi-daftar");
      for (const a of k.ayam) {
        const li = el("li", "misi-kartu");
        const meta = el("div", "misi-meta");
        meta.append(el("b", null, `🐔 ${a.nama} (Slot ${a.slot})`), el("span", "redup", a.status + (a.sisa_menit ? ` · ±${a.sisa_menit} mnt` : "")));
        li.append(meta);
        if (a.telur_siap) {
          const bAmbil = el("button", "tbl utama", "🥚 Ambil Telur");
          bAmbil.type = "button";
          bAmbil.onclick = async () => {
            bAmbil.disabled = true;
            try {
              await Akun.kirim("/api/kandang/ambil", {slot: a.slot});
              if (typeof Suara !== "undefined") Suara.putar("hadiah", 0.55);
              await Ekonomi.muat();
              Kota.kabar(`Dapat 1× Telur ayam segar dari ${a.nama}!`);
              bukaKandang();
            } catch (e) { bAmbil.disabled = false; Kota.kabar(e.message || "Belum bisa mengambil telur."); }
          };
          li.append(bAmbil);
        } else if (!a.sudah_pakan) {
          const bPakan = el("button", "tbl utama", "🌾 Pakan & Elus");
          bPakan.type = "button";
          bPakan.onclick = async () => {
            bPakan.disabled = true;
            try {
              const h = await Akun.kirim("/api/kandang/rawat", {slot: a.slot});
              if (typeof Suara !== "undefined") Suara.putar("hadiah", 0.45);
              await Ekonomi.muat();
              Kota.kabar(`${h.nama} senang! Telur siap dalam 4 jam (pakan: ${h.sumber_pakan}).`);
              bukaKandang();
            } catch (e) { bPakan.disabled = false; Kota.kabar(e.message || "Belum bisa memberi pakan."); }
          };
          li.append(bPakan);
        } else {
          li.append(el("span", "lencana-langka sedang", "Kenyang"));
        }
        ul.append(li);
      }
      isi.push(ul);
    }
    const tombol = [];
    if (k.ayam.length < k.maks && k.harga_berikut > 0) {
      tombol.push({
        teks: `Beli Ayam ${k.ayam.length + 1} (${k.harga_berikut} koin)`,
        utama: true,
        aksi: async () => {
          try {
            const h = await Akun.kirim("/api/kandang/beli", {nama: `Ayam ${k.ayam.length + 1}`});
            if (typeof Suara !== "undefined") Suara.putar("hadiah", 0.6);
            await Ekonomi.muat();
            Kota.kabar(`${h.nama} masuk kandang!`);
            bukaKandang();
          } catch (e) { Kota.kabar(e.message || "Belum bisa membeli ayam."); }
        },
      });
    }
    tombol.push({teks: "Tutup"});
    Panel.buka("🐔 Lumbung Tani & Kandang Ayam", isi, tombol);
  }

  async function bukaKotakKirim() {
    if (!Akun.sudahWarga()) {
      Panel.buka("📦 Kotak Kirim", [
        el("p", null, "Jual hasil panen, telur, ikan, dan barang pungut dengan 1 ketuk! Cair instan 90% ke dompet + 10% biaya kurir masuk Kas Markas (jual langsung di Pasar CodeIn tetap 100%)."),
        el("p", "redup", "Masuk dengan akun Google untuk memakai Kotak Kirim."),
      ], [{teks: "Tutup"}]);
      return;
    }
    const dom = await Ekonomi.muat();
    const calon = (dom && dom.tas || []).filter(b =>
      ["ikan", "panen", "pungut", "ternak"].includes(b.jenis) && b.harga > 0 && (b.jumlah - (b.terkunci || 0)) > 0
    );
    let bruto = 0;
    const ul = el("ul", "misi-daftar");
    for (const b of calon) {
      const jml = b.jumlah - (b.terkunci || 0);
      const half = Math.min(jml, b.jumlah_setengah || 0);
      const sub = (jml - half) * b.harga + half * Math.max(1, Math.floor(b.harga / 2));
      bruto += sub;
      const li = el("li", "misi-kartu");
      const meta = el("div", "misi-meta");
      meta.append(Barang.ikon(b.barang), el("b", null, `${b.nama} × ${jml}`));
      li.append(meta, el("span", "redup", `${sub} koin`));
      ul.append(li);
    }
    const fee = bruto > 0 ? Math.max(1, Math.ceil(bruto * 0.10)) : 0;
    const neto = Math.max(0, bruto - fee);
    const isi = [
      el("p", null, "Kirim hasil panen, telur, ikan, dan barang pungut sekali ketuk (90% langsung masuk dompet, 10% biaya kurir otomatis masuk Kas Markas)."),
    ];
    if (!calon.length) {
      isi.push(el("p", "redup", "Tasmu belum berisi hasil panen, telur, ikan, atau barang pungut yang siap dikirim."));
      Panel.buka("📦 Kotak Kirim", isi, [{teks: "Tutup"}]);
      return;
    }
    isi.push(ul, el("p", null, `Estimasi: Bruto ${bruto} koin − biaya kurir ${fee} koin (Kas Markas) = +${neto} koin ke dompet.`));
    Panel.buka("📦 Kotak Kirim", isi, [
      {
        teks: `Kirim Semua (+${neto} koin)`,
        utama: true,
        aksi: async () => {
          try {
            const h = await Akun.kirim("/api/kotak-kirim/jual", {semua: true});
            if (typeof Suara !== "undefined") Suara.putar("hadiah", 0.6);
            await Ekonomi.muat();
            Panel.tutup();
            Kota.kabar(`Kotak Kirim cair +${h.dapat} koin! (+${h.fee_kurir} koin masuk Kas Markas)`);
          } catch (e) { Kota.kabar(e.message || "Gagal mengirim lewat Kotak Kirim."); }
        },
      },
      {teks: "Tutup"},
    ]);
  }

  return {
    buka, bukaTitip, bukaKandang, bukaKotakKirim, muat, lihatPemilik,
    pilihAlat, klikDunia, targetAksi,
    diDekatLadang: () => dekatLadang,
    target: () => targetKini,
    zona: () => ZONA,
    status: () => ({data, alatAktif, bibitKini, pemilikKini, dekatLadang, target: targetKini}),
  };
})();

/* CodeIn City · Lihat Peta (Dunia v4: Opsi A — Dunia, Pusat Kota, Hutan, Desa Warga, Pantai).
   Tanpa minimap pojok di mobile 390x844 (Keputusan 6A). Semua target sentuh >= 44x44 px.
   Memakai gambar pratinjau.webp / peta-dunia.webp secara lazy-load (0 B saat startup!).
   Teks dari API wajib lewat textContent / el(), dilarang innerHTML. */

const PetaMini = (() => {
  const AREA = [
    {kunci: "dunia", nama: "Dunia", w: 1020, h: 570},
    {kunci: "kota", nama: "Pusat Kota", w: 1984, h: 1376},
    {kunci: "hutan", nama: "Hutan", w: 2112, h: 1472},
    {kunci: "perumahan", nama: "Desa Warga", w: 2432, h: 1696},
    {kunci: "pantai", nama: "Pantai", w: 2112, h: 1472},
  ];
  const INTERIOR_INDUK = {
    markas: ["kota", "markas", "Markas CodeIn"],
    galeri: ["kota", "galeri", "Galeri Showcase"],
    redaksi: ["kota", "news", "CodeIn News"],
    toko: ["kota", "toko", "Toko Mbak Tika"],
    komunitas: ["kota", "galeri-komunitas", "Galeri Komunitas"],
    toko_alat: ["kota", "toko-alat", "Toko Alat Mbak Dewi"],
    arcade: ["kota", "game-center", "Game Center CodeIn"],
    gi: ["kota", "galeri-investasi", "Galeri Investasi GI FT"],
    rumah: ["perumahan", null, "Rumah Warga"],
  };

  // Pin utama yang selalu terjamin ada di tiap area (meski .tmj target belum di-lazy-load)
  const PIN_BAWAAN = {
    kota: [
      {id: "menara-jam", nama: "Menara Jam Server", kat: "gedung", x: 992, y: 210, pintuId: "menara-jam", ket: "Bukit Pengetahuan · Jam WIB & status server"},
      {id: "aetheria", nama: "Aetheria Observatory", kat: "gedung", x: 328, y: 150, pintuId: "aetheria", ket: "Teras atas barat"},
      {id: "galeri", nama: "Galeri Showcase", kat: "gedung", x: 1626, y: 150, pintuId: "galeri", ket: "Pameran karya anggota CodeIn"},
      {id: "markas", nama: "Markas CodeIn", kat: "gedung", x: 696, y: 560, pintuId: "markas", ket: "Kak Rani, Patung Pendiri & Kas Markas"},
      {id: "game-center", nama: "Game Center CodeIn", kat: "gedung", x: 768, y: 816, pintuId: "game-center", ket: "3 mesin arcade klasik · Mas Raka"},
      {id: "warkop", nama: "Warkop CodeIn", kat: "gedung", x: 1008, y: 874, pintuId: "warkop", ket: "Dek tepi sungai & kincir mikro-hidro"},
      {id: "news", nama: "CodeIn News", kat: "gedung", x: 202, y: 558, pintuId: "news", ket: "Kantor Redaksi Eko, Tekno & Rina"},
      {id: "proyek-1", nama: "Rumah Karya", kat: "rumah", x: 416, y: 496, pintuId: "proyek-1", ket: "Etalase situs proyek anggota"},
      {id: "galeri-komunitas", nama: "Galeri Komunitas", kat: "gedung", x: 1248, y: 552, pintuId: "galeri-komunitas", ket: "Foto kegiatan komunitas CodeIn"},
      {id: "galeri-investasi", nama: "Galeri Investasi GI FT", kat: "gedung", x: 1632, y: 476, pintuId: "galeri-investasi", ket: "Edukasi pasar modal & kuis Cek 2L"},
      {id: "pasar", nama: "Pasar CodeIn", kat: "gedung", x: 1824, y: 888, pintuId: "pasar", ket: "11 lapak warga, Bu Sayur & Mas Bakso"},
      {id: "toko", nama: "Toko Mbak Tika", kat: "gedung", x: 1612, y: 944, pintuId: "toko", ket: "Perabot rumah & jual hasil"},
      {id: "toko-alat", nama: "Toko Alat Mbak Dewi", kat: "gedung", x: 1110, y: 1152, pintuId: "toko-alat", ket: "Alat tani, upgrade, bibit musim & pakan"},
      {id: "kebun", nama: "Kebun Kota (K01-K12)", kat: "lahan", x: 296, y: 1054, pintuId: "kebun", ket: "12 lahan sewa kebun tengah kota"},
      {id: "dermaga-jumat", nama: "Dermaga Lomba Jumat", kat: "acara", x: 1214, y: 1054, titik: [1214, 1054, "kiri"], ket: "Spot mancing & Turnamen Jumat 20.00 WIB"},
      {id: "gerbang-barat", nama: "Ke Hutan Bengkulu", kat: "gedung", x: 48, y: 672, pintuId: "gerbang-barat", ket: "Gerbang Barat -> Hutan Bengkulu"},
      {id: "gerbang-timur", nama: "Ke Desa Warga", kat: "gedung", x: 1936, y: 768, pintuId: "gerbang-timur", ket: "Gerbang Timur -> Desa Warga (A01-A24)"},
      {id: "gerbang-selatan", nama: "Ke Pantai Panjang", kat: "gedung", x: 992, y: 1336, pintuId: "gerbang-selatan", ket: "Gerbang Selatan -> Pantai Panjang"},
    ],
    hutan: [
      {id: "gerbang-kota", nama: "Ke Pusat Kota", kat: "gedung", x: 2054, y: 828, pintuId: "gerbang-kota", ket: "Gerbang Timur -> Pusat Kota"},
      {id: "gerbang-pantai", nama: "Ke Pantai Panjang", kat: "gedung", x: 1696, y: 1430, pintuId: "gerbang-pantai", ket: "Jalur Pesisir Selatan -> Pantai Panjang"},
      {id: "bukit-tambang", nama: "Bukit Tambang (Terkunci)", kat: "gedung", x: 476, y: 236, pintuId: "bukit-tambang", ket: "Terowongan Tahap 3 · Belum dibuka"},
      {id: "gardu-pandang", nama: "Gardu Pandang Bukit", kat: "gedung", x: 1716, y: 296, pintuId: "gardu-pandang", ket: "Balkon pandang timur laut & relay surya"},
      {id: "curup-kembar", nama: "Curup Kembar", kat: "gedung", x: 900, y: 610, pintuId: "curup-kembar", ket: "Air terjun kembar & dermaga pancing"},
      {id: "beringin-purba", nama: "Pulau Beringin Purba", kat: "gedung", x: 1008, y: 944, pintuId: "beringin-purba", ket: "Pulau tengah sungai berjembatan kembar"},
      {id: "rafflesia", nama: "Cagar Rafflesia Arnoldii", kat: "acara", x: 444, y: 1084, pintuId: "rafflesia", ket: "Bunga langka Bengkulu & papan konservasi"},
      {id: "saung-surya", nama: "Saung Surya & Kemah", kat: "gedung", x: 1516, y: 736, pintuId: "saung-surya", ket: "Perkemahan rimba & Kotak Kirim"},
      {id: "pungut-jamur", nama: "Lembah Foraging", kat: "lahan", x: 430, y: 720, pintuId: "pungut-jamur", ket: "Jamur, ranting, buah & madu harian"},
      {id: "pungut-herba", nama: "Sendang Kancil & Herba", kat: "lahan", x: 1456, y: 1120, pintuId: "pungut-herba", ket: "Mata air hutan bambu & herba liar"},
    ],
    pantai: [
      {id: "gerbang-kota", nama: "Ke Pusat Kota", kat: "gedung", x: 1004, y: 36, pintuId: "gerbang-kota", ket: "Gerbang Utara -> Pusat Kota"},
      {id: "gerbang-desa", nama: "Ke Desa Warga", kat: "gedung", x: 1680, y: 36, pintuId: "gerbang-desa", ket: "Jalur Pesisir Timur -> Desa Warga"},
      {id: "gerbang-hutan", nama: "Ke Hutan Bengkulu", kat: "gedung", x: 210, y: 478, pintuId: "gerbang-hutan", ket: "Jalur Pesisir Barat -> Hutan Bengkulu"},
      {id: "toko-umpan", nama: "Kios Umpan Bu Mina", kat: "gedung", x: 324, y: 432, pintuId: "toko-umpan", ket: "Umpan, jaring & ikan asin"},
      {id: "toko-pancing", nama: "Toko Pancing Pak Ikan", kat: "gedung", x: 608, y: 442, pintuId: "toko-pancing", ket: "Alat pancing & info ombak"},
      {id: "toko-tpi", nama: "Bengkel Joran & TPI", kat: "gedung", x: 1486, y: 394, pintuId: "toko-tpi", ket: "Lelang ikan, bengkel joran & Kotak Kirim"},
      {id: "mercusuar", nama: "Mercusuar Surya", kat: "gedung", x: 1880, y: 752, pintuId: "mercusuar", ket: "Tanjung batu & sorot lampu malam"},
      {id: "dermaga-utama", nama: "Dermaga Panjang Utama", kat: "acara", x: 992, y: 1180, pintuId: "dermaga-utama", ket: "Spot mancing laut dalam"},
      {id: "dermaga-barat", nama: "Dermaga Nelayan Barat", kat: "gedung", x: 484, y: 864, pintuId: "dermaga-barat", ket: "Pelabuhan kapal nelayan"},
      {id: "pungut-kerang", nama: "Pesisir Kerang & Kelapa", kat: "lahan", x: 872, y: 826, pintuId: "pungut-kerang", ket: "Pungut harian kerang & kelapa pantai"},
    ],
    perumahan: [
      {id: "gerbang-kota", nama: "Ke Pusat Kota", kat: "gedung", x: 52, y: 820, pintuId: "gerbang-kota", ket: "Gerbang Barat -> Pusat Kota"},
      {id: "gerbang-pantai", nama: "Ke Pantai Panjang", kat: "gedung", x: 976, y: 1656, pintuId: "gerbang-pantai", ket: "Jalur Selatan -> Pantai Panjang"},
      {id: "balai-desa", nama: "Pendopo Balai Desa", kat: "gedung", x: 944, y: 664, pintuId: "balai-desa", ket: "Pusat desa · Pak Darto & Papan Info"},
      {id: "warung-sari", nama: "Warung Bu Sari", kat: "gedung", x: 1157, y: 608, pintuId: "warung-sari", ket: "Kelontong & bibit desa"},
      {id: "kedai-budi", nama: "Kedai Kopi Pak Budi", kat: "gedung", x: 1347, y: 608, pintuId: "kedai-budi", ket: "Kopi hangat & roti desa"},
      {id: "koperasi-tani", nama: "Koperasi Tani", kat: "gedung", x: 1252, y: 1100, pintuId: "koperasi-tani", ket: "Pos panen & Kotak Kirim"},
      {id: "lumbung-tani", nama: "Lumbung & Kandang Ayam", kat: "lahan", x: 1374, y: 1394, pintuId: "lumbung-tani", ket: "Ternak ayam & Kotak Kirim"},
      {id: "ladang-utara", nama: "Lahan Buka-Sendiri Utara", kat: "lahan", x: 1868, y: 344, pintuId: "ladang-utara", ket: "Zona bertani bebas Blok Utara"},
      {id: "ladang-selatan", nama: "Lahan Buka-Sendiri Selatan", kat: "lahan", x: 1732, y: 1396, pintuId: "ladang-selatan", ket: "Zona bertani bebas Blok Selatan"},
      {id: "dermaga-teratai", nama: "Danau Teratai Timur", kat: "gedung", x: 1868, y: 912, pintuId: "dermaga-teratai", ket: "Dermaga perahu & mancing danau"},
    ],
  };

  // Koordinat 24 rumah warga A01-A24 di Desa Warga v4 (untuk pin Rumah)
  const RUMAH_POS = {
    A01: [286, 286], A02: [530, 272], A03: [754, 256], A04: [216, 510], A05: [562, 540], A06: [300, 720],
    A07: [1166, 252], A08: [1372, 260], A09: [1554, 264], A10: [2216, 278], A11: [2266, 522], A12: [1714, 678],
    A13: [1964, 628], A14: [2272, 732], A15: [2266, 1146], A16: [220, 986], A17: [512, 988], A18: [272, 1238],
    A19: [570, 1226], A20: [384, 1522], A21: [724, 1530], A22: [1650, 1120], A23: [2046, 1536], A24: [2216, 1380],
  };

  let tabAktif = "kota";
  let filterAktif = "semua";
  let zoom2x = false;
  let terpilih = null;
  let timer = null;
  let elWadah = null;

  const ekst = () => (typeof Lukisan !== "undefined" ? Lukisan.ekstensi() : "webp");

  function tabAwal() {
    const r = Kota.ruang();
    if (AREA.some(a => a.kunci === r)) return r;
    const ind = INTERIOR_INDUK[r];
    return ind ? ind[0] : "kota";
  }

  function posisiSayaDi(tab) {
    const r = Kota.ruang(), p = Kota.posisi();
    if (!p) return null;
    if (r === tab) return {x: p.x, y: p.y, ket: "Posisimu sekarang"};
    const ind = INTERIOR_INDUK[r];
    if (ind && ind[0] === tab) {
      if (r === "rumah" && typeof Perumahan !== "undefined" && Perumahan.kini && Perumahan.kini()) {
        const xy = RUMAH_POS[Perumahan.kini()];
        if (xy) return {x: xy[0], y: xy[1], ket: `Di dalam rumah ${Perumahan.kini()}`};
      }
      const pin = (PIN_BAWAAN[tab] || []).find(m => m.id === ind[1]);
      if (pin) return {x: pin.x, y: pin.y, ket: `Di dalam ${ind[2]}`};
    }
    return null;
  }

  function kumpulPin(tab) {
    const out = [];
    for (const m of PIN_BAWAAN[tab] || []) out.push({...m});

    // Rumah warga A01-A24 di Desa Warga
    if (tab === "perumahan") {
      const raw = (typeof Perumahan !== "undefined" && Perumahan.data) ? Perumahan.data() : null;
      const punya = (typeof Perumahan !== "undefined" && Perumahan.milikku) ? Perumahan.milikku() : null;
      const byKode = new Map(Array.isArray(raw) ? raw.map(k => [k.kode, k]) : Object.entries(raw || {}));
      for (const [kode, [x, y]] of Object.entries(RUMAH_POS)) {
        const k = byKode.get(kode);
        const milikku = punya && punya.kode === kode;
        const nama = k && k.pemilik ? (milikku ? `Rumahku (${kode})` : `Rumah ${k.pemilik.nama} (${kode})`) : `Kavling ${kode}`;
        const ket = k && k.pemilik
          ? (k.terkunci ? `Terkunci · ${kode}` : `Terbuka untuk tamu · ${kode}`)
          : "Kavling kosong · bisa ditempati";
        out.push({
          id: "kav-" + kode,
          nama,
          kat: "rumah",
          sub: milikku ? "rumahku" : (k && k.pemilik ? (k.terkunci ? "kunci" : "teman") : "kosong"),
          x,
          y,
          pintuId: "kav-" + kode,
          ket,
        });
      }
    }

    // Warga online dari Ramai.semua() (0 PII — hanya nama panggilan publik)
    if (typeof Ramai !== "undefined" && Ramai.semua) {
      for (const w of Ramai.semua()) {
        if (w.ruang === tab) {
          out.push({
            id: "warga-" + w.id,
            nama: w.nama,
            kat: "warga",
            x: w.x,
            y: w.y,
            titik: [w.x, w.y + 12, "atas"],
            ket: "Warga sedang online di area ini",
          });
        }
      }
    }

    // Acara terbuka (GET /api/acara) dipetakan ke gedung di Pusat Kota
    if (tab === "kota" && typeof Acara !== "undefined" && Acara.terbuka) {
      const acara = Acara.terbuka() || [];
      for (const a of acara) {
        const t = String(a.tempat || "").toLowerCase();
        const pid = t.includes("markas") ? "markas"
          : t.includes("arcade") || t.includes("game") ? "game-center"
          : t.includes("investasi") || t.includes("gi") ? "galeri-investasi"
          : t.includes("komunitas") ? "galeri-komunitas"
          : t.includes("galeri") ? "galeri"
          : t.includes("redaksi") || t.includes("news") ? "news"
          : "menara-jam";
        const ref = (PIN_BAWAAN.kota || []).find(m => m.id === pid) || {x: 992, y: 656};
        out.push({
          id: "acara-" + a.id,
          nama: a.judul || "Acara CodeIn",
          kat: "acara",
          x: ref.x + 14,
          y: ref.y - 14,
          pintuId: pid,
          ket: `${a.tanggal || ""} ${a.jam || ""} · ${a.tempat || "Pusat Kota"}`.trim(),
        });
      }
    }
    return out;
  }

  function lolosFilter(m) {
    if (filterAktif === "semua") return m.sub !== "kosong";
    return m.kat === filterAktif;
  }

  function pergiKe(m) {
    if (!m) return;
    if (typeof Suara !== "undefined") Suara.putar("ui-klik", 0.45);
    tutupTimer();
    Panel.tutup();
    if (m.areaTujuan) {
      Kota.keTempat(m.areaTujuan, m.pintuId || null, m.titik || null);
      return;
    }
    Kota.keTempat(tabAktif, m.pintuId || null, m.titik || null);
  }

  function bangunDunia(wrap, kartu) {
    const stage = el("div", "peta-kanvas peta-dunia");
    const img = document.createElement("img");
    img.src = `assets/dunia-v4/peta-dunia.${ekst()}`;
    img.alt = "Peta Dunia CodeIn City v4: Barat Hutan Bengkulu, Tengah Pusat Kota, Timur Desa Warga, Selatan Pantai Panjang";
    img.className = "peta-img";
    stage.append(img);

    // 4 Hotspot area + Bukit Tambang terkunci sesuai layout 00-peta-dunia.png (2040x1140)
    const hotspots = [
      {id: "d-hutan", nama: "Hutan Bengkulu", areaTujuan: "hutan", left: 16.8, top: 33.8, ket: "Barat · Rimba Purba, Curup Kembar, Rafflesia & Foraging", badge: "132×92"},
      {id: "d-kota", nama: "Pusat Kota", areaTujuan: "kota", left: 48.5, top: 33.8, ket: "Tengah · Alun-alun, 12 Gedung, Game Center & Toko Alat", badge: "124×86"},
      {id: "d-desa", nama: "Desa Warga", areaTujuan: "perumahan", left: 81.7, top: 33.6, ket: "Timur · 24 Rumah A01-A24, Lahan Buka-Sendiri & Lapangan", badge: "152×106"},
      {id: "d-pantai", nama: "Pantai Panjang", areaTujuan: "pantai", left: 48.5, top: 77.0, ket: "Selatan · 3 Toko Pancing/TPI, 10 Kapal, Dermaga & Mercusuar", badge: "132×92"},
      {id: "d-tambang", nama: "Bukit Tambang", areaTujuan: null, left: 13.0, top: 7.0, ket: "Utara Hutan · Terkunci (Tahap 3)", badge: "🔒"},
    ];
    const ruangKini = tabAwal();
    for (const h of hotspots) {
      const btn = el("button", "peta-zona-btn" + (h.areaTujuan === ruangKini ? " kini" : "") + (!h.areaTujuan ? " kunci" : ""));
      btn.type = "button";
      btn.style.left = h.left + "%";
      btn.style.top = h.top + "%";
      btn.setAttribute("aria-label", h.nama);
      btn.append(el("span", "peta-zona-nama", h.nama), el("span", "peta-zona-sub", h.areaTujuan === ruangKini ? "Kamu di sini" : h.badge));
      btn.onclick = () => {
        terpilih = h;
        isiKartu(kartu, h, true);
      };
      stage.append(btn);
    }
    wrap.append(stage);
  }

  function isiKartu(kartu, m, dariDunia = false) {
    kartu.replaceChildren();
    if (!m) {
      kartu.append(el("div", "peta-kartu-teks", null));
      kartu.firstChild.append(el("b", null, "Ketuk penanda di peta"), el("span", "redup", "Pilih gedung, rumah, lahan, atau warga untuk lompat cepat."));
      return;
    }
    const teks = el("div", "peta-kartu-teks");
    teks.append(el("b", null, m.nama), el("span", "redup", m.ket || ""));
    kartu.append(teks);

    if (dariDunia && m.areaTujuan) {
      const grp = el("div", "peta-kartu-aksi");
      const bLihat = el("button", "tbl", "Lihat area");
      bLihat.type = "button";
      bLihat.onclick = () => { tabAktif = m.areaTujuan; terpilih = null; render(); };
      const bPergi = el("button", "tbl utama", "Ke sana");
      bPergi.type = "button";
      bPergi.onclick = () => pergiKe(m);
      grp.append(bLihat, bPergi);
      kartu.append(grp);
    } else if (!dariDunia) {
      const bPergi = el("button", "tbl utama", "Ke sana");
      bPergi.type = "button";
      bPergi.onclick = () => pergiKe(m);
      kartu.append(bPergi);
    }
  }

  function render() {
    if (!elWadah) return;
    elWadah.replaceChildren();

    // 1. Tab 5 area (Dunia + 4 Area Opsi A)
    const tabs = el("div", "peta-tabs");
    tabs.setAttribute("role", "tablist");
    for (const a of AREA) {
      const b = el("button", "tbl peta-tab" + (tabAktif === a.kunci ? " aktif" : ""), a.nama);
      b.type = "button";
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", String(tabAktif === a.kunci));
      b.onclick = () => { tabAktif = a.kunci; terpilih = null; zoom2x = false; render(); };
      tabs.append(b);
    }
    elWadah.append(tabs);

    // 2. Konteks lokasi saat di interior
    const r = Kota.ruang();
    const ind = INTERIOR_INDUK[r];
    if (ind) {
      const ctxBar = el("div", "peta-konteks");
      ctxBar.append(el("span", null, `Di dalam ${ind[2]}`));
      const bKeluar = el("button", "tbl", `Keluar ke ${ind[0] === "perumahan" ? "Desa Warga" : "Pusat Kota"}`);
      bKeluar.type = "button";
      bKeluar.onclick = () => { tutupTimer(); Panel.tutup(); Kota.keTempat(ind[0], ind[1] || null); };
      ctxBar.append(bKeluar);
      elWadah.append(ctxBar);
    }

    // Kartu pratinjau bawah (dipasang di akhir, dibuat duluan untuk callback)
    const kartu = el("div", "peta-kartu");

    if (tabAktif === "dunia") {
      const frame = el("div", "peta-bingkai");
      bangunDunia(frame, kartu);
      elWadah.append(frame);
      isiKartu(kartu, terpilih, true);
      elWadah.append(kartu);
      return;
    }

    // 3. Chip filter (Semua, Gedung, Warga, Rumah, Acara, Lahan)
    const semuaPin = kumpulPin(tabAktif);
    const nWarga = semuaPin.filter(m => m.kat === "warga").length;
    const nAcara = semuaPin.filter(m => m.kat === "acara").length;
    const chips = el("div", "peta-chips");
    for (const [k, lbl] of [
      ["semua", "Semua"],
      ["gedung", "Gedung"],
      ["warga", nWarga ? `Warga (${nWarga})` : "Warga"],
      ["rumah", "Rumah"],
      ["lahan", "Lahan"],
      ["acara", nAcara ? `Acara (${nAcara})` : "Acara"],
    ]) {
      const c = el("button", "tbl peta-chip" + (filterAktif === k ? " aktif" : ""), lbl);
      c.type = "button";
      c.onclick = () => { filterAktif = k; terpilih = null; render(); };
      chips.append(c);
    }
    elWadah.append(chips);

    // 4. Kanvas peta area dengan gambar pratinjau asli Dunia v4 + pin HTML 44x44
    const info = AREA.find(a => a.kunci === tabAktif) || AREA[1];
    const frame = el("div", "peta-bingkai" + (zoom2x ? " zoom2x" : ""));
    const stage = el("div", "peta-kanvas");
    stage.style.aspectRatio = `${info.w} / ${info.h}`;

    const img = document.createElement("img");
    img.src = `assets/dunia-v4/${tabAktif}/pratinjau.${ekst()}`;
    img.alt = `Peta ${info.nama}`;
    img.className = "peta-img";
    stage.append(img);

    const bZoom = el("button", "tbl peta-zoom", zoom2x ? "1×" : "2×");
    bZoom.type = "button";
    bZoom.setAttribute("aria-label", zoom2x ? "Perkecil peta" : "Perbesar peta 2 kali");
    bZoom.onclick = () => { zoom2x = !zoom2x; render(); };
    frame.append(bZoom);

    // Pin penanda terfilter
    for (const m of semuaPin) {
      if (!lolosFilter(m)) continue;
      const u = Math.max(2, Math.min(98, (m.x / info.w) * 100));
      const v = Math.max(3, Math.min(97, (m.y / info.h) * 100));
      const cls = "peta-pin kat-" + m.kat + (m.sub ? " sub-" + m.sub : "") + (terpilih && terpilih.id === m.id ? " dipilih" : "");
      const pin = el("button", cls);
      pin.type = "button";
      pin.style.left = u.toFixed(2) + "%";
      pin.style.top = v.toFixed(2) + "%";
      pin.title = m.nama;
      pin.setAttribute("aria-label", m.nama);
      pin.append(el("i", "peta-dot"));
      pin.onclick = () => {
        terpilih = m;
        stage.querySelectorAll(".peta-pin.dipilih").forEach(x => x.classList.remove("dipilih"));
        pin.classList.add("dipilih");
        isiKartu(kartu, m, false);
      };
      stage.append(pin);
    }

    // Pin Posisi Saya (selalu tampil di atas)
    const saya = posisiSayaDi(tabAktif);
    if (saya) {
      const u = Math.max(2, Math.min(98, (saya.x / info.w) * 100));
      const v = Math.max(3, Math.min(97, (saya.y / info.h) * 100));
      const ps = el("span", "peta-saya");
      ps.style.left = u.toFixed(2) + "%";
      ps.style.top = v.toFixed(2) + "%";
      ps.title = saya.ket;
      stage.append(ps);
    }

    frame.append(stage);
    elWadah.append(frame);

    // 5. Legenda ringkas
    const leg = el("p", "peta-legenda redup", "● Saya   ● Warga   ■ Gedung   ★ Rumahku   ▲ Lahan   ! Acara");
    elWadah.append(leg);

    // 6. Kartu pratinjau bawah
    isiKartu(kartu, terpilih, false);
    elWadah.append(kartu);
  }

  function tutupTimer() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  function buka(tab) {
    tabAktif = tab && AREA.some(a => a.kunci === tab) ? tab : tabAwal();
    filterAktif = "semua";
    zoom2x = false;
    terpilih = null;
    if (typeof Perumahan !== "undefined" && Perumahan.muat && (!Perumahan.data || !Perumahan.data())) {
      Perumahan.muat().then(() => { if (Panel.terbuka()) render(); }).catch(() => {});
    }
    elWadah = el("div", "peta-modal");
    render();
    const tombol = [
      {teks: "Daftar", aksi: () => { tutupTimer(); Panel.tempat(); }},
    ];
    if (typeof RumahProyek !== "undefined" && RumahProyek.formulir) {
      tombol.push({teks: "Hosting proyek", aksi: () => { tutupTimer(); RumahProyek.formulir(); }});
    }
    if (typeof Perumahan !== "undefined" && Perumahan.milikku && Perumahan.milikku()) {
      tombol.push({teks: "Pulang ke rumahku", aksi: () => { tutupTimer(); Perumahan.pulang(); }});
    }
    tombol.push({teks: "Tutup", utama: true, aksi: tutupTimer});
    Panel.buka("Peta Dunia CodeIn City", [elWadah], tombol);
    tutupTimer();
    timer = setInterval(() => {
      if (!Panel.terbuka()) { tutupTimer(); return; }
      if (tabAktif !== "dunia") render();
    }, 2500);
  }

  return {buka, area: () => AREA};
})();

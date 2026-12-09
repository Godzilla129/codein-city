/* CodeIn City · Bertani Bebas (Zona Ladang Blok Utara & Selatan Desa Warga),
   Lahan Rusak, Titip Ladang (maks 7 hari/bulan), Kandang Ayam, & Kotak Kirim (90% + 10% Kas Markas). */

const Ladang = (() => {
  const lokal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const API = ((lokal && new URLSearchParams(location.search).get("api")) || KOTA.news).replace(/\/+$/, "");

  const MODE_LIST = [
    ["bersih", "🌿 Bersih"],
    ["cangkul", "⛏️ Cangkul"],
    ["tanam", "🌱 Tanam"],
    ["siram", "🚿 Siram"],
    ["panen", "🧺 Panen"],
  ];

  const BIBIT_UI = [
    {kode: "kangkung",   nama: "Kangkung (3)",   musim: "semua"},
    {kode: "cabai",      nama: "Cabai (6)",      musim: "semua"},
    {kode: "tomat",      nama: "Tomat (8)",      musim: "semua"},
    {kode: "jagung",     nama: "Jagung (10)",    musim: "semua"},
    {kode: "semangka",   nama: "Semangka (15)",  musim: "semua"},
    {kode: "melon_emas", nama: "Melon (24)",     musim: "kemarau"},
    {kode: "nanas",      nama: "Nanas (30)",     musim: "kemarau"},
    {kode: "ubi_ungu",   nama: "Ubi Ungu (20)",  musim: "hujan"},
    {kode: "stroberi",   nama: "Stroberi (28)",  musim: "hujan"},
  ];

  let data = null;
  let blokKini = "utara";
  let modeKini = "cangkul";
  let bibitKini = "kangkung";
  let pemilikKini = null; // null = ladang sendiri

  async function muat(pemilik = pemilikKini) {
    try {
      const qs = pemilik ? `?pemilik=${encodeURIComponent(pemilik)}` : "";
      data = Akun.sudahWarga()
        ? await Akun.ambil("/api/ladang" + qs)
        : await fetch(API + "/api/ladang" + qs, {headers: {Accept: "application/json"}}).then(r => r.ok ? r.json() : null);
    } catch (e) { /* keep old data */ }
    return data;
  }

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
        if (s.siap_panen) return ["🌾", `${s.nama_tanaman}: SIAP PANEN!`];
        if (s.layu) return ["🍂", `${s.nama_tanaman}: LAYU (${s.hari_kering} hr kering — siram untuk menyelamatkan!)`];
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
      Panel.buka("Zona Ladang Desa Warga", [el("p", "redup", "Data ladang belum bisa dimuat.")], [{teks: "Tutup"}]);
      return;
    }
    if (d.tamu) {
      Panel.buka("🌱 Zona Ladang Buka-Sendiri", [
        el("p", null, "Di Blok Utara dan Blok Selatan Desa Warga, setiap warga bisa membuka ladang bebas hingga 120 petak, menanam bibit musiman Kemarau/Hujan, dan merawat ayam di Lumbung Tani."),
        el("p", "redup", "Masuk dengan akun Google untuk mulai membuka ladangmu sendiri (hanya pemilik yang bisa mengolah petaknya)."),
      ], [{teks: "Tutup"}]);
      return;
    }

    const m = d.musim || {kode: "kemarau", nama: "Musim Kemarau", hari_musim: 1};
    const b = d.blok[blokKini] || d.blok.utara;
    const titip = d.titip_ladang || {};
    const milikSendiri = !!d.milik_sendiri;
    const isi = [];

    // Header info pemilik, kuota, musim, hujan, & Titip Ladang
    const infoBar = el("div", "ladang-info");
    infoBar.append(
      el("b", null, `${milikSendiri ? "Ladang Milikmu" : "Berkunjung (Hanya Baca)"} · Pemilik: ${(d.pemilik && d.pemilik.nama) || "Warga"}`),
      el("span", "redup", `Kuota petak: ${d.kuota.dipakai}/${d.kuota.maks} · ${m.nama} hari ${m.hari_musim}/14` +
        (d.cuaca_basah_hari_ini ? " · 🌧️ Hujan Bengkulu (otomatis tersiram!)" : "") +
        (titip.aktif_hari_ini ? " · 🛡️ Titip Ladang AKTIF (beku)" : ""))
    );
    isi.push(infoBar);

    // Tab Blok Utara / Blok Selatan
    const tabBar = el("div", "peta-tabs");
    for (const [bk, bNama] of [["utara", "Blok Utara (8×6)"], ["selatan", "Blok Selatan (12×6)"]]) {
      const tb = el("button", "tbl peta-tab" + (blokKini === bk ? " aktif" : ""), bNama);
      tb.type = "button";
      tb.onclick = () => { blokKini = bk; renderLadang(); };
      tabBar.append(tb);
    }
    isi.push(tabBar);

    // Bilah Mode Alat (khusus pemilik)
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
          const bb = el("button", "tbl peta-chip" + (bibitKini === bi.kode ? " aktif" : ""), bi.nama);
          bb.type = "button";
          bb.dataset.bibit = bi.kode;
          bb.onclick = () => { bibitKini = bi.kode; renderLadang(); };
          bibBar.append(bb);
        }
        isi.push(bibBar);
      }
    }

    // Grid petak ladang responsif (scroll horizontal mulus di HP 390px, tiap tombol >= 44x44 px)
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

    // Ringkasan aturan lahan rusak + alat yang dimiliki
    const a = d.alat || {};
    isi.push(el("p", "redup kecil-biasa",
      `Alatmu: Cangkul T${a.cangkul || 0} · Penyiram T${a.penyiram || 0} · Sabit T${a.sabit || 0} · Kapak T${a.kapak || 0} · Palu T${a.palu || 0}. ` +
      `Tanah kosong 3 hr -> rumput; tak disiram 2 hr -> layu (selamatkan dengan siram), 4 hr -> mati; absen 7+ hr -> gulma liar. Koin & alat tidak pernah hilang.`));

    const tombol = [];
    if (milikSendiri) {
      tombol.push({teks: `🛡️ Titip Ladang (${titip.sisa_bulan ?? 7}/7)`, aksi: () => bukaTitip()});
      tombol.push({teks: "🐔 Kandang Ayam", aksi: () => bukaKandang()});
      tombol.push({teks: "📦 Kotak Kirim", aksi: () => bukaKotakKirim()});
      tombol.push({teks: "⛏️ Toko Alat", aksi: () => typeof TokoAlat !== "undefined" && TokoAlat.buka()});
    }
    tombol.push({teks: "Tutup"});
    Panel.buka(`🌱 ${b.nama}`, isi, tombol);
  }

  async function buka(p) {
    pemilikKini = null;
    if (p && p.id === "ladang-selatan") blokKini = "selatan";
    else if (p && p.id === "ladang-utara") blokKini = "utara";
    await muat();
    renderLadang();
  }

  // ---------- Titip Ladang ----------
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
            Kota.kabar(h.pesan || "Tanggal mendatang dibatalkan.");
            bukaTitip();
          } catch (e) { Kota.kabar(e.message || "Gagal membatalkan."); }
        },
      });
    }
    tombol.push({teks: "Kembali ke Ladang", aksi: () => renderLadang()});
    Panel.buka("🛡️ Titip Ladang", isi, tombol);
  }

  // ---------- Kandang Ayam (Lumbung Tani) ----------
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

  // ---------- Kotak Kirim (90% instan ke dompet + 10% Kas Markas) ----------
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

  return {buka, bukaTitip, bukaKandang, bukaKotakKirim, muat};
})();

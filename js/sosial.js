/* CodeIn City · Dunia Hidup (Tahap 4):
   - Siklus 2 musim tropis Bengkulu (Kemarau / Hujan, 28 hari WIB)
   - Persahabatan NPC terpilih (Hati 0-3, sapa +15/hr, beri hadiah +45/+25/+10/-5, hadiah H3 soulbound)
   - Titik pungut harian (Hutan cap 4/hari, Pantai cap 3/hari) & konservasi Rafflesia mingguan (+25 koin + lencana). */

const Sosial = (() => {
  const lokal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const API = ((lokal && new URLSearchParams(location.search).get("api")) || KOTA.news).replace(/\/+$/, "");

  const TITIK_INFO = {
    "pungut-jamur":   {area: "hutan",  barang: "jamur_hutan",    nama: "Jamur Rimba",         harga: 10},
    "pungut-ranting": {area: "hutan",  barang: "ranting_kering", nama: "Ranting & Kayu",      harga: 2},
    "pungut-buah":    {area: "hutan",  barang: "buah_hutan",     nama: "Buah & Madu Hutan",   harga: 14},
    "pungut-herba":   {area: "hutan",  barang: "herba_liar",     nama: "Herba Liar Sendang",  harga: 11},
    "pungut-kerang":  {area: "pantai", barang: "kerang_pantai",  nama: "Kerang Pantai",       harga: 12},
    "pungut-kelapa":  {area: "pantai", barang: "kelapa_muda",    nama: "Kelapa Muda Pesisir", harga: 16},
  };

  let dataNpc = null;
  let dataPungut = null;
  let tandaPungut = [];

  // Perhitungan musim tropis lokal (identik dengan services/sosial.py: EPOCH 2026-01-01, 28 hari WIB)
  function musimLokal() {
    const nowWib = Date.now() + 7 * 3600 * 1000;
    const epochWib = Date.UTC(2026, 0, 1);
    const hariKe = Math.floor((nowWib - epochWib) / 86400000);
    const siklus = ((hariKe % 28) + 28) % 28 + 1;
    const kode = siklus <= 14 ? "kemarau" : "hujan";
    return {
      kode,
      nama: kode === "kemarau" ? "Musim Kemarau" : "Musim Hujan",
      hari_siklus: siklus,
      hari_musim: kode === "kemarau" ? siklus : siklus - 14,
      festival: siklus === 28,
    };
  }

  function musim() {
    return (dataNpc && dataNpc.musim) || (dataPungut && dataPungut.musim) || musimLokal();
  }

  function infoNpc(npcId) {
    return (dataNpc && dataNpc.npc && dataNpc.npc[npcId]) || null;
  }

  async function muat() {
    try {
      const ambil = Akun.sudahWarga()
        ? path => Akun.ambil(path)
        : path => fetch(API + path, {headers: {Accept: "application/json"}}).then(r => r.ok ? r.json() : null);
      const [n, p] = await Promise.all([ambil("/api/sosial/npc").catch(() => null), ambil("/api/pungut/status").catch(() => null)]);
      if (n && n.npc) dataNpc = n;
      if (p && p.kuota) dataPungut = p;
      gambarTandaPungut();
    } catch (e) { /* offline fallback tetap aman */ }
  }

  function hatiTeks(n) {
    const k = Math.max(0, Math.min(3, n | 0));
    return "♥".repeat(k) + "♡".repeat(3 - k);
  }

  // Dialog persahabatan untuk 5 NPC hati (Mbak Tika, Pak Ikan, Bu Sayur, Pak Darto, Mbak Dewi).
  // tombolUtama: array tombol fungsi utama NPC tersebut (mis. Buka Toko, Jual Ikan, Info Perumahan).
  function bukaNpc(npcId, nama, ucapan, tombolUtama = []) {
    const st = infoNpc(npcId);
    const hati = st ? st.hati : 0;
    const poin = st ? st.poin : 0;
    const m = musim();
    const isi = [
      el("p", "kecil", `${hatiTeks(hati)} · Hati ${hati}/3 (${poin}/300) · ${m.nama} hari ${m.hari_musim}/14`),
      el("p", null, ucapan),
    ];
    if (st && st.tip) isi.push(el("p", "redup", `💡 ${st.tip}`));

    // Catat sapaan harian otomatis (fire-and-forget) jika warga login & belum sapa hari ini
    if (Akun.sudahWarga() && (!st || !st.sapa_hari_ini)) {
      Akun.kirim("/api/sosial/sapa", {npc_id: npcId}).then(h => {
        if (h && dataNpc && dataNpc.npc && dataNpc.npc[npcId]) {
          Object.assign(dataNpc.npc[npcId], {poin: h.poin, hati: h.hati, sapa_hari_ini: true, tip: h.tip || dataNpc.npc[npcId].tip});
        }
        if (h && h.delta > 0) Kota.kabar(`${nama}: +${h.delta} poin persahabatan (${hatiTeks(h.hati)})`);
        if (h && h.hadiah_h3) {
          if (typeof Suara !== "undefined") Suara.putar("hadiah", 0.65);
          Kota.kabar(`Hadiah Hati 3 dari ${nama}: ${h.hadiah_h3.nama} masuk tas!`);
          Ekonomi.muat();
        }
      }).catch(() => {});
    }

    const tombol = [...tombolUtama];
    if (Akun.sudahWarga()) {
      const kadoDone = st && st.kado_hari_ini;
      const globalPenuh = dataNpc && (dataNpc.kado_hari_ini >= (dataNpc.kado_maks || 2));
      if (!kadoDone && !globalPenuh) {
        tombol.push({teks: "🎁 Beri Hadiah", aksi: () => pilihKado(npcId, nama)});
      } else {
        isi.push(el("p", "redup", kadoDone ? `Sudah memberi hadiah ke ${nama} hari ini.` : "Batas hadiah harian (2/2) sudah terpakai."));
      }
    } else {
      isi.push(el("p", "redup", "Masuk dengan akun Google untuk menaikkan Hati (0–3) dan memberi hadiah harian."));
    }
    tombol.push({teks: "Tutup"});
    Panel.buka(`${nama} · ${hatiTeks(hati)}`, isi, tombol);
  }

  async function pilihKado(npcId, nama) {
    const dom = await Ekonomi.muat();
    const calon = (dom && dom.tas || []).filter(b =>
      b.jenis !== "perabot" && b.jenis !== "bahan" && (b.jumlah - (b.terkunci || 0)) >= 1
    );
    const isi = [el("p", null, `Pilih 1 barang dari tasmu untuk diberikan ke ${nama} (batas 1×/NPC & 2 hadiah/hari WIB):`)];
    if (!calon.length) {
      isi.push(el("p", "redup", "Tasmu belum berisi ikan, panen, telur, atau hasil pungut yang bisa dihadiahkan."));
      Panel.buka(`Beri Hadiah · ${nama}`, isi, [{teks: "Tutup"}]);
      return;
    }
    const ul = el("ul", "misi-daftar");
    for (const b of calon) {
      const li = el("li", "misi-kartu");
      const meta = el("div", "misi-meta");
      meta.append(Barang.ikon(b.barang), el("b", null, `${b.nama} (×${b.jumlah - (b.terkunci || 0)})`));
      const btn = el("button", "tbl utama", "Beri");
      btn.type = "button";
      btn.onclick = async () => {
        btn.disabled = true;
        try {
          const h = await Akun.kirim("/api/sosial/kado", {npc_id: npcId, barang: b.barang});
          if (typeof Suara !== "undefined") Suara.putar(h.delta >= 25 ? "hadiah" : "dialog-blip", 0.55);
          await Promise.all([muat(), Ekonomi.muat()]);
          const pesan = [
            el("p", null, `"${h.ucapan}"`),
            el("p", "kecil", `${hatiTeks(h.hati)} · Poin ${h.poin}/300 (${h.delta >= 0 ? "+" : ""}${h.delta}) · Hadiah hari ini ${h.kado_hari_ini}/${h.kado_maks}`),
          ];
          if (h.hadiah_h3) {
            pesan.push(el("p", null, `🎉 Hati 3 tercapai! ${nama} menghadiahkan ${h.hadiah_h3.nama} (perabot kenang-kenangan permanen di tasmu).`));
          }
          Panel.buka(`${nama} · ${hatiTeks(h.hati)}`, pesan, [{teks: "Tutup"}]);
        } catch (e) {
          btn.disabled = false;
          Kota.kabar(e.message || "Belum bisa memberi hadiah.");
        }
      };
      li.append(meta, btn);
      ul.append(li);
    }
    isi.push(ul);
    Panel.buka(`Beri Hadiah · ${nama}`, isi, [{teks: "Batal"}]);
  }

  // ---------- Titik Pungut (Hutan & Pantai) ----------
  function bukaPungut(p) {
    const info = TITIK_INFO[p.id];
    if (!info) return;
    const st = dataPungut && dataPungut.titik && dataPungut.titik[p.id];
    const kuota = dataPungut && dataPungut.kuota && dataPungut.kuota[info.area];
    const sudah = !!(st && st.diambil);
    const isi = [
      el("p", null, `Titik pungut alami di ${info.area === "hutan" ? "Hutan Bengkulu" : "Pantai Panjang"}: ${info.nama} (nilai jual ${info.harga} koin).`),
    ];
    if (kuota) {
      isi.push(el("p", "redup", `Kuota pungut ${info.area === "hutan" ? "Hutan" : "Pantai"} hari ini: ${kuota.dipakai}/${kuota.maks} (tumbuh ulang harian WIB).`));
    }
    if (!Akun.sudahWarga()) {
      isi.push(el("p", "redup", "Masuk dengan akun Google untuk memungut bahan alami ke tasmu."));
      Panel.buka(info.nama, isi, [{teks: "Tutup"}]);
      return;
    }
    if (sudah) {
      isi.push(el("p", "redup", "Sudah kamu pungut hari ini. Kembali lagi besok pagi WIB!"));
      Panel.buka(info.nama, isi, [{teks: "Tutup"}]);
      return;
    }
    Panel.buka(info.nama, isi, [
      {
        teks: `Pungut ${info.nama}`,
        utama: true,
        aksi: async () => {
          try {
            const h = await Akun.kirim("/api/pungut/ambil", {titik_id: p.id});
            if (typeof Suara !== "undefined") Suara.putar("hadiah", 0.5);
            await Promise.all([muat(), Ekonomi.muat()]);
            Panel.tutup();
            Kota.kabar(`Dapat 1× ${h.nama}! (${h.dipakai}/${h.maks} kuota ${h.area})`);
          } catch (e) {
            Kota.kabar(e.message || "Belum bisa memungut di sini.");
          }
        },
      },
      {teks: "Tutup"},
    ]);
  }

  // ---------- Konservasi Bunga Rafflesia ----------
  function bukaRafflesia() {
    const raf = dataPungut && dataPungut.rafflesia;
    const isi = [
      el("p", null, "Bunga Rafflesia Arnoldii, puspa langka kebanggaan Bengkulu, sedang mekar di Cagar Hutan Bengkulu!"),
      el("p", "redup", "Rafflesia adalah flora dilindungi (tidak dipetik dan tidak dijual). Dokumentasikan temuanmu untuk meraih Lencana Penjelajah Rafflesia dan insentif konservasi +25 koin (1× per minggu WIB)."),
    ];
    if (!Akun.sudahWarga()) {
      isi.push(el("p", "redup", "Masuk dengan akun Google untuk mencatat temuan Rafflesia ke profil lencanamu."));
      Panel.buka("🌺 Rafflesia Arnoldii", isi, [{teks: "Tutup"}]);
      return;
    }
    if (raf && raf.sudah_temu) {
      isi.push(el("p", null, `✓ Sudah kamu dokumentasikan minggu ini (${raf.minggu_iso}). Terima kasih ikut menjaga kelestariannya!`));
      Panel.buka("🌺 Rafflesia Arnoldii", isi, [{teks: "Tutup"}]);
      return;
    }
    Panel.buka("🌺 Rafflesia Arnoldii", isi, [
      {
        teks: "Dokumentasikan (+25 koin)",
        utama: true,
        aksi: async () => {
          try {
            const h = await Akun.kirim("/api/pungut/rafflesia", {});
            if (typeof Suara !== "undefined") Suara.putar("hadiah", 0.65);
            await Promise.all([muat(), Ekonomi.muat()]);
            Panel.buka("🌺 Rafflesia Terdokumentasi!", [
              el("p", null, h.pesan),
              ...(h.lencana ? [el("p", "kecil", `🏅 Lencana baru diraih: ${h.lencana.nama}!`)] : []),
            ], [{teks: "Tutup"}]);
          } catch (e) {
            Kota.kabar(e.message || "Gagal mencatat temuan Rafflesia.");
          }
        },
      },
      {teks: "Tutup"},
    ]);
  }

  // Penanda kilau halus untuk titik pungut yang masih tersedia hari ini (hanya di Hutan & Pantai)
  function gambarTandaPungut() {
    tandaPungut.forEach(o => { try { o.destroy(); } catch (e) {} });
    tandaPungut = [];
    const sc = Kota.adegan(), r = Kota.ruang();
    if (!sc || (r !== "hutan" && r !== "pantai")) return;
    const diambil = new Set((dataPungut && dataPungut.diambil) || []);
    for (const p of Kota.pintu()) {
      if (p.tujuan !== "pungut" && p.tujuan !== "rafflesia") continue;
      if (p.tujuan === "pungut" && diambil.has(p.id)) continue;
      if (p.tujuan === "rafflesia" && dataPungut && dataPungut.rafflesia && dataPungut.rafflesia.sudah_temu) continue;
      const cx = p.x + p.w / 2, cy = p.y + p.h / 2 - 4;
      const warna = p.tujuan === "rafflesia" ? 0xff7058 : 0xffe478;
      const dot = sc.add.circle(cx, cy, 3, warna, 0.85).setDepth(12 + cy);
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
        sc.tweens.add({targets: dot, alpha: 0.25, scale: 1.4, duration: 900, yoyo: true, repeat: -1});
      }
      tandaPungut.push(dot);
    }
  }

  Kota.saatSiap(() => {
    gambarTandaPungut();
    muat();
  });
  if (typeof Akun !== "undefined" && Akun.saatBerubah) Akun.saatBerubah(muat);

  return {muat, musim, infoNpc, hatiTeks, bukaNpc, bukaPungut, bukaRafflesia};
})();

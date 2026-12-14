/* CodeIn City · "ramai": pengunjung lain terlihat di kota, dan obrolan singkat antar pengunjung.
   Tersambung lewat WebSocket ke layanan kecil di server CodeIn (KOTA.live). Layanan itu hanya meneruskan pesan:
   tidak ada riwayat obrolan yang disimpan, dan batas kirim serta saringan kata dijalankan di server.
   Kalau layanan tidak terjangkau, kota tetap jalan seperti biasa (sendirian), dan kolom obrolan disembunyikan.
   Semua teks dari server ditulis lewat textContent, jadi tidak bisa menyisipkan HTML. */

const Ramai = (() => {
  // ?live=ws://127.0.0.1:8790 hanya berlaku saat kota dibuka dari komputer sendiri (untuk uji coba)
  const lokal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const q = new URLSearchParams(location.search);
  const ALAMAT = (lokal && q.has("live")) ? q.get("live") : KOTA.live;
  const ARAH = Kota.ARAH, MAKS_BARIS = 40;
  const RUANG_SAH = new Set(["kota", "markas", "galeri", "redaksi", "perumahan", "toko", "komunitas", "hutan", "pantai", "toko_alat", "arcade", "gi"]);
  const GIAT_SAH = new Set(["diam", "jalan", "mancing", "kebun", "duduk", "baca"]);
  const IKON_GIAT = {
    mancing: [
      "............",
      "..oooooooo..",
      ".oWWWWWWWWo.",
      ".oW..bb..Wo.",
      ".oW.bCCb.Wo.",
      ".oWbbCCbbWo.",
      ".oW.bCCb.Wo.",
      ".oW..bb.rWo.",
      ".oWWWWWWWWo.",
      "..oooooooo..",
      ".....oo.....",
      "............",
    ],
    kebun: [
      "............",
      "..oooooooo..",
      ".oWWWWWWWWo.",
      ".oW.gg.ggWo.",
      ".oWgGGgGGWo.",
      ".oW.gGGg.Wo.",
      ".oW..gG..Wo.",
      ".oW.kkkk.Wo.",
      ".oWWWWWWWWo.",
      "..oooooooo..",
      ".....oo.....",
      "............",
    ],
    duduk: [
      "............",
      "..oooooooo..",
      ".oWWWWWWWWo.",
      ".oW..ss..Wo.",
      ".oW.kkkk.Wo.",
      ".oW.kKKkWWo.",
      ".oW.kKKk.Wo.",
      ".oW.kkkk.Wo.",
      ".oWWWWWWWWo.",
      "..oooooooo..",
      ".....oo.....",
      "............",
    ],
    baca: [
      "............",
      "..oooooooo..",
      ".oWWWWWWWWo.",
      ".oWkkWWkkWo.",
      ".oWkEkkEkWo.",
      ".oWkEkkEkWo.",
      ".oWkkWWkkWo.",
      ".oW..kk..Wo.",
      ".oWWWWWWWWo.",
      "..oooooooo..",
      ".....oo.....",
      "............",
    ],
  };
  const PALET_GIAT = {
    o: "#38362f", W: "#FCF8F1", b: "#1E6F9F", C: "#66C7F4", r: "#D94336",
    g: "#2E7D32", G: "#66BB6A", k: "#6D4C41", K: "#A1887F", s: "#9E9E9E", E: "#E8D7B9",
  };
  const ruangTakDikenal = new Set();

  let ws = null, tersambung = false, jeda = 2000, kunciProfil = "", idSaya = 0, jumlah = 0, adegan = null;
  let terakhir = {t: 0, x: -1, y: -1, a: -1, j: -1, g: ""};
  let giatSementara = "", giatAkhir = 0;
  const lain = new Map();        // id -> {n, k, r, x, y, a, j, g, tx, ty, s: sprite, label, giatSpr, joranGfx, hapusBalon}

  const kirim = o => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };

  function normRuang(r) {
    if (typeof r === "string" && (RUANG_SAH.has(r) || /^rumah-[A-Z]\d{2}$/.test(r))) return r;
    const kunci = String(r);
    if (!ruangTakDikenal.has(kunci)) {
      ruangTakDikenal.add(kunci);
      console.warn(`[Ramai] ruang tidak dikenal (${kunci}), fallback ke "kota".`);
    }
    return "kota";
  }
  function normGiat(g) {
    return typeof g === "string" && GIAT_SAH.has(g) ? g : "diam";
  }
  function aturGiat(giat, durasiMs = 2500) {
    const g = normGiat(giat);
    if (g === "diam" || g === "jalan") { giatSementara = ""; giatAkhir = 0; return; }
    giatSementara = g;
    giatAkhir = durasiMs > 0 ? performance.now() + durasiMs : Infinity;
  }
  function giatSendiri(jalan) {
    if (typeof Mancing !== "undefined" && Mancing.aktif && Mancing.aktif()) return "mancing";
    if (giatSementara && performance.now() < giatAkhir) return giatSementara;
    giatSementara = "";
    if (typeof Panel !== "undefined" && Panel.terbuka && Panel.terbuka()) return "baca";
    return jalan ? "jalan" : "diam";
  }
  function siapkanIkonGiat(sc) {
    if (!sc || !sc.textures) return;
    for (const [nama, baris] of Object.entries(IKON_GIAT)) {
      const key = "giat-" + nama;
      if (sc.textures.exists(key)) continue;
      const cv = sc.textures.createCanvas(key, 12, 12);
      const ctx = cv.getContext();
      for (let y = 0; y < baris.length; y++) {
        for (let x = 0; x < baris[y].length; x++) {
          const w = PALET_GIAT[baris[y][x]];
          if (w) { ctx.fillStyle = w; ctx.fillRect(x, y, 1, 1); }
        }
      }
      cv.refresh();
    }
  }

  /* ---------- sambungan ---------- */
  function sambung() {
    const p = Kota.profil(), q = Kota.posisi();
    if (!ALAMAT || !p || !q || ws) return;
    kunciProfil = p.nama + "|" + p.karakter;
    try { ws = new WebSocket(ALAMAT); } catch (e) { ws = null; return; }
    const ini = ws;
    ini.onopen = () => {
      const q = Kota.posisi();
      if (!q) return;
      const g = giatSendiri(!!q.jalan);
      const msg = {t: "gabung", n: p.nama, k: p.karakter, r: Kota.kamar(), x: Math.round(q.x), y: Math.round(q.y)};
      if (g !== "diam") msg.g = g;
      kirim(msg);
      terakhir = {t: 0, x: -1, y: -1, a: -1, j: -1, g};
    };
    ini.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (_) { return; } if (m && typeof m === "object") terima(m); };
    ini.onclose = () => {
      if (ws !== ini) return;
      ws = null; tersambung = false;
      for (const o of lain.values()) buang(o);
      lain.clear(); tampil();
      setTimeout(sambung, jeda); jeda = Math.min(jeda * 2, 30000);        // coba lagi: 2, 4, 8 ... paling lama 30 detik
    };
  }

  function terima(m) {
    if (m.t === "halo") {
      // Bersihkan daftar lama sebelum membangun ulang agar reconnect tidak pernah meninggalkan sprite ganda
      for (const o of lain.values()) buang(o);
      lain.clear();
      idSaya = m.id; tersambung = true; jeda = 2000; jumlah = m.jumlah || 1;
      (m.orang || []).forEach(tambah);
      tampil();
    } else if (m.t === "masuk" && m.o) {
      tambah(m.o); jumlah = m.jumlah || jumlah; tampil();
      const baru = lain.get(m.o.id);
      if (baru) baris(null, `${baru.n} masuk kota.`);
    } else if (m.t === "keluar") {
      const o = lain.get(m.id);
      if (o) { baris(null, `${o.n} pergi.`); buang(o); lain.delete(m.id); }
      jumlah = m.jumlah || jumlah; tampil();
    } else if (m.t === "gerak") {
      const o = lain.get(m.id);
      if (o) {
        o.tx = +m.x || 0; o.ty = +m.y || 0; o.a = m.a & 3; o.j = m.j ? 1 : 0;
        if (m.g !== undefined) {
          o.g = normGiat(m.g);
          segarkanGiat(o);
        } else if (o.j && (o.g === "mancing" || o.g === "duduk" || o.g === "baca")) {
          // Jika server lama tidak mengirim field g saat kegiatan berakhir dan pemain mulai berjalan lagi
          o.g = "jalan";
          segarkanGiat(o);
        }
      }
    } else if (m.t === "ruang") {
      const o = lain.get(m.id);
      if (o) {
        o.r = normRuang(m.r); o.x = o.tx = +m.x || 0; o.y = o.ty = +m.y || 0;
        if (m.g !== undefined) o.g = normGiat(m.g);
        else o.g = "diam";
        buang(o); pasang(o);
      }
    } else if (m.t === "obrol") {
      const teks = String(m.s || "").slice(0, 200);
      if (m.id === idSaya) { baris(Kota.profil().nama, teks, true); Kota.ucap(teks); }
      else {
        const o = lain.get(m.id);
        baris(String(m.n || (o && o.n) || "?").slice(0, 16), teks);
        if (typeof Suara !== "undefined") Suara.putar("notif-chat", 0.38);
        if (o && o.s) { if (o.hapusBalon) o.hapusBalon(); o.hapusBalon = Kota.balon(o.s, teks, 6000); }
      }
    } else if (m.t === "tolak") baris(null, String(m.s || "Pesan tidak terkirim.").slice(0, 200));
  }

  /* ---------- pengunjung lain di peta ---------- */
  function tambah(d) {
    if (!d || d.id === undefined || d.id === idSaya) return;
    if (lain.has(d.id)) buang(lain.get(d.id));
    const o = {
      n: String(d.n || "?").slice(0, 16),
      k: Math.min(KOTA.karakter.length - 1, Math.max(0, d.k | 0)),
      r: normRuang(d.r),
      x: +d.x || 0, y: +d.y || 0, a: d.a & 3, j: d.j ? 1 : 0,
      g: normGiat(d.g),
      s: null, label: null, giatSpr: null, joranGfx: null, hapusBalon: null,
    };
    o.tx = o.x; o.ty = o.y;
    lain.set(d.id, o); pasang(o);
  }
  function segarkanGiat(o) {
    if (!adegan || !o.s || !o.s.active) return;
    const pakaiIkon = o.g && IKON_GIAT[o.g];
    if (pakaiIkon) {
      siapkanIkonGiat(adegan);
      const key = "giat-" + o.g;
      if (!o.giatSpr || !o.giatSpr.active) {
        o.giatSpr = adegan.add.image(o.s.x, o.s.y - 22, key).setOrigin(0.5, 1);
      } else if (o.giatSpr.texture.key !== key) {
        o.giatSpr.setTexture(key);
      }
      o.giatSpr.setVisible(true);
    } else if (o.giatSpr) {
      o.giatSpr.destroy(); o.giatSpr = null;
    }
    if (o.g === "mancing") {
      if (!o.joranGfx || !o.joranGfx.active) o.joranGfx = adegan.add.graphics();
    } else if (o.joranGfx) {
      o.joranGfx.destroy(); o.joranGfx = null;
    }
  }
  function gambarJoranLain(o, kini) {
    const g = o.joranGfx, s = o.s;
    if (!g || !g.active || !s || !s.active) return;
    g.clear();
    if (!s.visible || !Kota.terlihat(s.x, s.y)) return;
    const ar = ARAH[o.a] || "bawah";
    const [ox, oy] = ar === "kiri" ? [-5, -5] : ar === "kanan" ? [5, -5] : ar === "atas" ? [4, -7] : [-4, -4];
    const [ux, uy] = ar === "kiri" ? [-15, -10] : ar === "kanan" ? [15, -10] : ar === "atas" ? [6, -18] : [-6, -14];
    const [px, py] = ar === "kiri" ? [-24, 2] : ar === "kanan" ? [24, 2] : ar === "atas" ? [0, -22] : [0, 22];
    const ayun = Math.sin(kini * 0.0045 + (o.k || 0)) * 1.2;
    const sx0 = s.x + ox, sy0 = s.y + oy;
    const tipX = s.x + ux, tipY = s.y + uy + ayun * 0.35;
    const bobX = s.x + px, bobY = s.y + py + ayun;
    // Joran kayu gelap + ujung lentur
    g.lineStyle(2, 0x5c3a21, 1);
    g.lineBetween(sx0, sy0, tipX, tipY);
    // Senar pancing tipis
    g.lineStyle(1, 0xe8f4f8, 0.9);
    g.lineBetween(tipX, tipY, bobX, bobY);
    // Riak air & pelampung merah-putih
    g.lineStyle(1, 0xffffff, 0.5);
    g.strokeEllipse(bobX, bobY + 1, 7 + Math.abs(ayun) * 2, 3);
    g.fillStyle(0xd94336, 1); g.fillRect(Math.round(bobX - 1), Math.round(bobY - 2), 3, 2);
    g.fillStyle(0xfcf8f1, 1); g.fillRect(Math.round(bobX - 1), Math.round(bobY), 3, 2);
    g.setDepth(10 + Math.max(s.y, bobY) + 1);
  }
  // sprite hanya dibuat untuk pengunjung yang berada di peta yang sama
  function pasang(o) {
    if (!adegan || o.s || o.r !== Kota.kamar()) return;
    o.s = adegan.add.sprite(o.x, o.y, "orang", Kota.frame(o.k, ARAH[o.a], 0)).setOrigin(.5, .8);
    o.s.setDepth(10 + o.s.y);
    o.label = Kota.buatNama(o.s, o.n, "#C8ECFF", () => (o.g && IKON_GIAT[o.g]) ? 12 : 4);
    segarkanGiat(o);
  }
  function buang(o) {
    if (o.hapusBalon) { o.hapusBalon(); o.hapusBalon = null; }
    if (o.label) { Kota.lepaskan(o.label); o.label = null; }
    if (o.giatSpr) { if (o.giatSpr.active) o.giatSpr.destroy(); o.giatSpr = null; }
    if (o.joranGfx) { if (o.joranGfx.active) o.joranGfx.destroy(); o.joranGfx = null; }
    if (o.s) { o.x = o.s.x; o.y = o.s.y; if (o.s.active) o.s.destroy(); o.s = null; }
  }

  Kota.saatSiap(({adegan: sc}) => {
    adegan = sc;
    for (const o of lain.values()) {
      if (o.hapusBalon) { o.hapusBalon(); o.hapusBalon = null; }
      o.s = null; o.label = null; o.giatSpr = null; o.joranGfx = null;
      pasang(o);
    }
    const q = Kota.posisi();
    if (tersambung && q) kirim({t: "ruang", r: Kota.kamar(), x: Math.round(q.x), y: Math.round(q.y)});
    terakhir.x = -1;
  });

  Kota.tiapBingkai(dt => {
    const p = Kota.profil(), q = Kota.posisi();
    if (!p || !q) return;
    if (!ws && !kunciProfil) sambung();                                           // pertama kali punya profil
    else if (ws && kunciProfil !== p.nama + "|" + p.karakter) { jeda = 300; ws.close(); }       // nama atau karakter diganti: masuk ulang

    // kirim posisi sendiri, paling sering 10 kali per detik dan hanya kalau berubah (field g hanya dikirim saat status kegiatan berubah)
    const kini = performance.now(), x = Math.round(q.x), y = Math.round(q.y), a = ARAH.indexOf(q.arah), j = q.jalan ? 1 : 0;
    const g = giatSendiri(!!q.jalan);
    const ubahGerak = x !== terakhir.x || y !== terakhir.y || a !== terakhir.a || j !== terakhir.j;
    const ubahGiat = g !== terakhir.g;
    if (tersambung && kini - terakhir.t >= 100 && (ubahGerak || ubahGiat)) {
      const msg = {t: "gerak", x, y, a, j};
      if (ubahGiat) msg.g = g;
      kirim(msg);
      terakhir = {t: kini, x, y, a, j, g};
    }
    // pengunjung lain bergerak halus menuju posisi terakhir yang dikabarkan server
    for (const o of lain.values()) {
      const s = o.s;
      if (!s) continue;
      const dx = o.tx - s.x, dy = o.ty - s.y, jauh = Math.hypot(dx, dy);
      if (jauh > 64) s.setPosition(o.tx, o.ty);
      else if (jauh > .5) {
        const langkah = Math.min(jauh, KOTA.kecepatan * 1.3 * dt / 1000);
        s.x += dx / jauh * langkah; s.y += dy / jauh * langkah;
        s.anims.play(`jalan-${o.k}-${ARAH[o.a]}`, true);
      } else { s.anims.stop(); s.setFrame(Kota.frame(o.k, ARAH[o.a], 0)); }
      s.setDepth(10 + s.y);
      if (o.giatSpr && o.giatSpr.active) {
        const naik = o.g === "duduk" ? 0 : Math.sin(kini * 0.005 + (o.k || 0)) * 1;
        o.giatSpr.setPosition(s.x, s.y - 24 + naik).setDepth(10 + s.y + 2);
      }
      if (o.joranGfx) gambarJoranLain(o, kini);
    }
  });

  /* ---------- tampilan: jumlah orang dan obrolan ---------- */
  function tampil() {
    const mengintip = typeof Gerbang !== "undefined" && Gerbang.mengintip();
    $("ramai").hidden = !tersambung;
    $("obrol").hidden = !(tersambung || mengintip);
    const po = $("petunjuk-obrol");
    if (po) po.hidden = !tersambung;          // petunjuk "Obrol: Enter" hanya muncul kalau obrolan memang bisa dipakai
    $("ramai-teks").textContent = jumlah > 1 ? `${jumlah} orang di kota` : "Kamu sendirian di kota";
  }
  // nama = null untuk kabar dari kota (masuk, pergi, pesan ditolak)
  function baris(nama, teks, saya) {
    const log = $("obrol-log"), li = el("li", nama ? (saya ? "saya" : "") : "kabar");
    if (nama) li.append(el("b", null, nama));
    li.append(el("span", null, teks));
    log.append(li);
    while (log.children.length > MAKS_BARIS) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
    setTimeout(() => li.classList.add("lama"), 16000);        // baris lama memudar; muncul lagi saat kolom obrolan dibuka
  }
  $("obrol-form").addEventListener("submit", e => {
    e.preventDefault();
    const isi = $("obrol-isi"), teks = isi.value.trim();
    if (teks && tersambung) kirim({t: "obrol", s: teks.slice(0, 120)});
    isi.value = ""; isi.blur();                               // kembali ke permainan setelah mengirim
  });
  const presetEl = $("obrol-preset");
  if (presetEl) {
    presetEl.addEventListener("click", e => {
      const btn = e.target.closest("button[data-preset]");
      if (!btn) return;
      btn.blur();
      const teks = btn.dataset.preset;
      if (!teks) return;
      if (typeof Gerbang !== "undefined" && Gerbang.mengintip() && !Akun.sudahWarga()) {
        Akun.pastikan("Ngobrol bareng warga di kota", () => {});
        return;
      }
      if (tersambung) {
        if (typeof Suara !== "undefined") Suara.putar("ui-klik", 0.35);
        kirim({t: "obrol", s: teks.slice(0, 120)});
      } else {
        Kota.kabar(alasan());
      }
    });
  }
  $("obrol-isi").addEventListener("keydown", e => { if (e.key === "Escape") { e.target.blur(); e.stopPropagation(); } });
  $("obrol-isi").addEventListener("focus", () => { const log = $("obrol-log"); log.scrollTop = log.scrollHeight; });

  const alasan = () => !ALAMAT ? "Obrolan tidak tersedia di kota ini."
    : "Obrolan lagi menyambung ke server. Kamu tetap bisa keliling kota dulu.";

  return {
    fokus: () => { if (tersambung) $("obrol-isi").focus(); },
    orang: () => [...lain.values()].filter(o => o.s).map(o => o.s),
    semua: () => [...lain.entries()].map(([id, o]) => ({id, nama: o.n, k: o.k, ruang: o.r, giat: o.g, x: o.s ? o.s.x : o.tx, y: o.s ? o.s.y : o.ty})),
    aturGiat,
    tersambung: () => tersambung, jumlah: () => jumlah, segarkanTampil: tampil,
    alasan,
  };
})();

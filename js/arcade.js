/* CodeIn City · Game Center Controller (Tahap 6):
   Lazy-load 3 mini-game <canvas> (< 30 KB tiap game), jeda loop & input Phaser saat bermain,
   teardown nol-kebocoran (AbortController + cancelAnimationFrame), sesi start->finish server,
   papan skor harian/mingguan, dan meja penukaran Tiket Arcade Mas Raka. */

window.ArcadeGames = window.ArcadeGames || {};

const Arcade = (() => {
  const lokal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const API = ((lokal && new URLSearchParams(location.search).get("api")) || KOTA.news).replace(/\/+$/, "");

  const META = {
    ular:   {nama: "Ular Piksel",       berkas: "js/arcade/ular.js",   desc: "Kumpulkan bit kode hijau, hindari dinding dan ekor sendiri.",
             cara: "Panah atau WASD untuk berbelok. Di HP, geser papan atau pakai tombol arah."},
    burung: {nama: "Burung Engine",     berkas: "js/arcade/burung.js", desc: "Ketuk / Spasi untuk melompat melewati tiang server!",
             cara: "Burungnya langsung jatuh begitu mulai. Tekan Spasi atau ketuk layar supaya tetap terbang."},
    kode:   {nama: "Tebak Output Kode", berkas: "js/arcade/kode.js",   desc: "Tebak hasil eksekusi potongan kode sebelum waktu habis!",
             cara: "Delapan soal, waktunya 45 detik. Pilih keluaran yang benar."},
  };

  let aktif = false;
  let modalEl = null;
  let gameInst = null;
  let sesiKini = null;
  let terakhirMulai = 0;
  let muatJanji = {};

  Kota.tahan(() => aktif);
  // Escape menutup permainan, sama seperti semua dialog lain di kota
  addEventListener("keydown", e => {
    if (!aktif || e.key !== "Escape") return;
    e.preventDefault(); e.stopImmediatePropagation(); tutup();
  }, true);

  function muatSkrip(kode) {
    if (window.ArcadeGames[kode]) return Promise.resolve(window.ArcadeGames[kode]);
    if (muatJanji[kode]) return muatJanji[kode];
    muatJanji[kode] = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = META[kode].berkas;
      s.onload = () => window.ArcadeGames[kode] ? resolve(window.ArcadeGames[kode]) : reject(new Error("Game tidak terdaftar"));
      s.onerror = () => { delete muatJanji[kode]; reject(new Error("Gagal memuat mini-game")); };
      document.head.appendChild(s);
    });
    return muatJanji[kode];
  }

  function tutup() {
    if (gameInst && typeof gameInst.destroy === "function") {
      try { gameInst.destroy(); } catch (e) {}
    }
    gameInst = null;
    sesiKini = null;
    if (modalEl) {
      modalEl.remove();
      modalEl = null;
    }
    aktif = false;
    Kota.jeda(false);
  }

  async function bukaMesin(kode) {
    if (!META[kode]) return;
    tutup();
    Panel.tutup();
    aktif = true;
    Kota.jeda(true);

    const tirai = el("div", "tirai arcade-tirai");
    tirai.id = "arcade-modal";
    const kotak = el("section", "kotak arcade-kotak");
    kotak.setAttribute("role", "dialog");
    kotak.setAttribute("aria-modal", "true");
    kotak.setAttribute("aria-label", META[kode].nama);

    const head = el("div", "arcade-head");
    const judul = el("h2", null, `🕹️ ${META[kode].nama}`);
    const status = el("span", "arcade-skor", "Skor: 0");
    const btnTutup = el("button", "tbl arcade-tutup", "✕ Tutup");
    btnTutup.type = "button";
    btnTutup.onclick = tutup;
    head.append(judul, status, btnTutup);

    const info = el("p", "redup arcade-info", Akun.sudahWarga()
      ? `${META[kode].desc} · Cap gabungan: 15 koin/hari WIB.`
      : `${META[kode].desc} · Mode Latihan Tamu (masuk Google untuk klaim koin & papan skor).`);

    const panggung = el("div", "arcade-panggung");
    const kanvas = document.createElement("canvas");
    kanvas.className = "arcade-canvas";
    panggung.append(kanvas);

    const kontrol = el("div", "arcade-kontrol");
    const hasilBox = el("div", "arcade-hasil");
    hasilBox.hidden = true;

    kotak.append(head, info, panggung, kontrol, hasilBox);
    tirai.append(kotak);
    document.body.append(tirai);
    modalEl = tirai;

    let modul;
    try {
      modul = await muatSkrip(kode);
    } catch (e) {
      info.textContent = "Mini-game belum bisa dimuat. Coba lagi sebentar.";
      return;
    }
    if (!aktif || !modalEl) return;

    // Permainan baru berjalan setelah pemain menekan Mulai. Dulu langsung jalan saat dialog dibuka: ular menabrak dinding
    // dalam 1,3 detik, sebelum pemain sempat membaca caranya.
    const awal = el("div", "arcade-awal");
    const bMulai = el("button", "tbl utama besar", "Mulai main");
    bMulai.type = "button";
    bMulai.onclick = () => { awal.remove(); bMulai.blur(); mulaiRonde(); };
    awal.append(el("p", null, META[kode].cara), bMulai);
    panggung.append(awal);
    bMulai.focus();

    async function mulaiRonde() {
      hasilBox.hidden = true;
      hasilBox.replaceChildren();
      sesiKini = null;
      status.textContent = "Skor: 0";
      if (Akun.sudahWarga() && (Date.now() - terakhirMulai) >= 3200) {
        terakhirMulai = Date.now();
        try {
          sesiKini = await Akun.kirim("/api/arcade/mulai", {game: kode});
        } catch (e) {
          Kota.kabar(e.message || "Mode latihan sementara (jeda sesi).");
        }
      }
      if (!aktif || !modalEl) return;
      if (gameInst && typeof gameInst.destroy === "function") {
        try { gameInst.destroy(); } catch (e) {}
      }
      gameInst = modul.mount({
        canvas: kanvas,
        controls: kontrol,
        onScore: s => { status.textContent = `Skor: ${s}`; },
        sfx: (nama, vol) => { if (typeof Suara !== "undefined") Suara.putar(nama, vol || 0.45); },
        onFinish: async ({skor, durasi_ms}) => {
          status.textContent = `Skor akhir: ${skor}`;
          hasilBox.hidden = false;
          hasilBox.replaceChildren(el("p", null, `Permainan selesai! Skor: ${skor} (${(durasi_ms / 1000).toFixed(1)} dtk).`));
          if (Akun.sudahWarga() && sesiKini && sesiKini.session_id) {
            const pStatus = el("p", "redup", "Menyimpan skor ke server…");
            hasilBox.append(pStatus);
            try {
              const res = await Akun.kirim("/api/arcade/selesai", {
                session_id: sesiKini.session_id,
                skor: Math.max(0, Math.floor(skor)),
                durasi_ms: Math.max(0, Math.floor(durasi_ms)),
              });
              sesiKini = null;
              await Ekonomi.muat();
              pStatus.textContent = `✓ Tercatat! +${res.koin_dapat} koin (${res.koin_hari_ini}/${res.koin_maks} cap harian) · +${res.tiket_dapat} tiket (total ${res.tiket} tiket).`;
              if (res.koin_dapat > 0 && typeof Suara !== "undefined") Suara.putar("hadiah", 0.55);
            } catch (e) {
              pStatus.textContent = `Catatan server: ${e.message || "Skor tidak memenuhi syarat minimal."}`;
            }
          }
          const bar = el("div", "baris-tombol");
          const bUlang = el("button", "tbl utama", "Main Lagi");
          bUlang.type = "button";
          bUlang.onclick = mulaiRonde;
          const bKeluar = el("button", "tbl", "Kembali ke Game Center");
          bKeluar.type = "button";
          bKeluar.onclick = tutup;
          bar.append(bUlang, bKeluar);
          hasilBox.append(bar);
        },
      });
    }
  }

  async function bukaPapan() {
    let d = null;
    try {
      d = Akun.sudahWarga()
        ? await Akun.ambil("/api/arcade/papan")
        : await fetch(API + "/api/arcade/papan", {headers: {Accept: "application/json"}}).then(r => r.ok ? r.json() : null);
    } catch (e) {}
    if (!d) {
      Panel.buka("🏆 Papan Skor Arcade", [el("p", "redup", "Papan skor belum bisa dimuat.")], [{teks: "Tutup"}]);
      return;
    }
    const isi = [
      el("p", "kecil", `Hari ${d.hari} · Minggu ${d.minggu_iso} · Cap koin arcade: ${d.koin_hari_ini}/${d.koin_maks} · Tiketmu: ${d.tiket}`),
    ];
    for (const [g, m] of Object.entries(META)) {
      isi.push(el("h3", null, m.nama));
      const hList = (d.harian && d.harian[g]) || [];
      const mList = (d.mingguan && d.mingguan[g]) || [];
      if (!hList.length && !mList.length) {
        isi.push(el("p", "redup", "Belum ada skor tercatat. Jadilah juara pertama!"));
      } else {
        const ol = el("ol", "juara");
        for (const r of (hList.length ? hList : mList).slice(0, 5)) {
          ol.append(el("li", null, `${r.nama}: ${r.skor} poin${hList.length ? " (hari ini)" : " (minggu ini)"}`));
        }
        isi.push(ol);
      }
    }
    Panel.buka("🏆 Papan Skor Game Center", isi, [{teks: "Tutup"}]);
  }

  async function bukaTokoTiket() {
    let d = null;
    try {
      d = Akun.sudahWarga()
        ? await Akun.ambil("/api/arcade/toko")
        : await fetch(API + "/api/arcade/toko", {headers: {Accept: "application/json"}}).then(r => r.ok ? r.json() : null);
    } catch (e) {}
    if (!d) {
      Panel.buka("🎟️ Meja Tiket Mas Raka", [el("p", "redup", "Katalog tiket belum bisa dimuat.")], [{teks: "Tutup"}]);
      return;
    }
    const warga = Akun.sudahWarga();
    const isi = [
      el("p", null, "Halo! Aku Mas Raka. Tukarkan Tiket Arcade hasil bermainmu dengan perabot eksklusif untuk rumahmu di Desa Warga!"),
      el("p", "kecil", `Saldo tiketmu: ${d.tiket} tiket · Semua hadiah bersifat permanen (soulbound, tidak bisa dijual jadi koin).`),
    ];
    const ul = el("ul", "misi-daftar");
    for (const h of d.hadiah || []) {
      const li = el("li", "misi-kartu");
      const meta = el("div", "misi-meta");
      meta.append(el("b", null, h.nama), el("span", "redup", `${h.tiket} tiket · letak: ${h.letak}`));
      li.append(meta);
      if (warga) {
        const btn = el("button", "tbl utama", `Tukar ${h.tiket}🎟️`);
        btn.type = "button";
        btn.disabled = d.tiket < h.tiket;
        btn.onclick = async () => {
          btn.disabled = true;
          try {
            const res = await Akun.kirim("/api/arcade/tukar", {barang: h.barang});
            if (typeof Suara !== "undefined") Suara.putar("hadiah", 0.65);
            await Ekonomi.muat();
            Kota.kabar(`Berhasil tukar ${res.nama}! Masuk tas (permanen).`);
            bukaTokoTiket();
          } catch (e) { btn.disabled = false; Kota.kabar(e.message || "Tiket belum cukup."); }
        };
        li.append(btn);
      } else {
        li.append(el("span", "lencana-langka sedang", `${h.tiket} tiket`));
      }
      ul.append(li);
    }
    isi.push(ul);
    Panel.buka("🎟️ Meja Tiket Mas Raka", isi, [{teks: "🏆 Papan Skor", aksi: bukaPapan}, {teks: "Tutup"}]);
  }

  return {bukaMesin, bukaPapan, bukaTokoTiket, tutup, aktif: () => aktif};
})();

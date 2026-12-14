/* CodeIn City · koin dan tas warga, dan jual hasil tangkapan ke pedagang Pasar CodeIn.
   Data ada di CodeIn News (dashboard/services/ekonomi.py):
     GET  /api/dompet          -> {koin, tas: [{barang, nama, jenis, jumlah, harga, langka}]}
     POST /api/pasar/jual      -> {jenis: "ikan"}: jual semua barang jenis itu ke pedagangnya
     GET  /api/mancing/juara   -> papan juara mancing hari ini (publik)
   Tombol tas di bilah atas hanya tampil untuk warga (sudah masuk dengan akun Google). */

const Ekonomi = (() => {
  const lokal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const API = ((lokal && new URLSearchParams(location.search).get("api")) || KOTA.news).replace(/\/+$/, "");
  let data = null;          // {koin, tas}; null = bukan warga atau belum dimuat

  function tampil() {
    const b = $("btn-tas");
    b.hidden = !data;
    // di bilah atas: ringkas mulai 10 ribu (12rb) supaya tombol lain tetap muat di HP
    if (data) { $("hud-koin").textContent = data.koin >= 10000 ? Math.floor(data.koin / 1000) + "rb" : data.koin.toLocaleString("id-ID"); b.title = `Tas: ${data.koin} koin (tombol I)`; }
  }
  async function muat() {
    if (!Akun.sudahWarga()) { data = null; tampil(); return null; }
    try {
      const d = await Akun.ambil("/api/dompet");
      // server lama (sebelum v27) tidak punya dompet: tombol tas tetap tersembunyi
      if (d && typeof d.koin === "number" && Array.isArray(d.tas)) data = d;
    } catch (e) { /* biarkan data lama */ }
    tampil();
    return data;
  }
  // ikan hasil tangkapan langsung masuk tas di layar, tanpa menunggu muat ulang
  function tambah(b) {
    if (!data) return;
    const ada = data.tas.find(x => x.barang === b.kode);
    if (ada) {
      ada.jumlah++;
      if (b.setengah) ada.jumlah_setengah = (ada.jumlah_setengah || 0) + 1;
    } else {
      data.tas.push({barang: b.kode, nama: b.nama, jenis: "ikan", jumlah: 1, jumlah_setengah: b.setengah ? 1 : 0, harga: b.harga, langka: b.langka});
    }
  }

  const koin = n => `${n.toLocaleString("id-ID")} koin`;
  function nilaiBarang(b) {
    if (!b.harga) return 0;
    const half = Math.min(b.jumlah, b.jumlah_setengah || 0), full = Math.max(0, b.jumlah - half);
    return full * b.harga + half * Math.max(1, Math.floor(b.harga / 2));
  }
  function barisBarang(b) {
    const li = el("li", "barang");
    const gambar = b.jenis === "perabot" ? Tata.ikon(b.barang, 32) : Barang.ikon(b.barang);
    const nilai = b.jenis === "perabot" ? "perabot" : b.harga ? koin(nilaiBarang(b)) : "tidak laku";
    const half = Math.min(b.jumlah, b.jumlah_setengah || 0);
    li.append(gambar, el("span", null, `${b.nama} × ${b.jumlah}` + (half ? ` (${half}× 50%)` : "")), el("span", "redup", nilai));
    return li;
  }
  const KATA = {ikan: {barang: "ikan", cara: "Mancing dulu di sungai, kolam, atau Pantai Panjang, nanti kubeli."},
                panen: {barang: "hasil kebun", cara: "Tanam sayur dan buah di kebun rumah, Kebun Kota, atau Ladang Desa, nanti panennya kubeli."},
                pungut: {barang: "hasil pungut alam", cara: "Pungut jamur, buah hutan, herba, kerang, atau kelapa di Hutan & Pantai, nanti kubeli."},
                ternak: {barang: "telur ayam", cara: "Pelihara ayam di Lumbung Tani Desa Warga untuk mendapatkan telur segar."}};
  async function juara() {
    try {
      const r = await fetch(API + "/api/mancing/juara", {headers: {Accept: "application/json"}});
      return r.ok ? await r.json() : null;
    } catch (e) { return null; }
  }
  function isiJuara(j) {
    if (!j || !j.juara.length) return [el("p", "redup", "Belum ada yang mancing hari ini. Jadilah yang pertama!")];
    const ol = el("ol", "juara");
    for (const w of j.juara) ol.append(el("li", null, `${w.nama}: ${w.ekor} tangkapan, senilai ${koin(w.nilai)}`));
    const isi = [ol];
    if (j.terlangka) isi.push(el("p", "redup", `Tangkapan paling langka: ${j.terlangka.ikan} oleh ${j.terlangka.nama}.`));
    return isi;
  }

  /* ---------- tas: inventaris, misi harian & pekan warga, lencana bertingkat, rekor & turnamen ---------- */
  const TAB = [["semua", "Semua"], ["ikan", "Ikan"], ["panen", "Kebun"], ["perabot", "Perabot"], ["misi", "Misi"], ["lencana", "Lencana"], ["rekor", "Rekor"]];
  const JUAL_KE = {ikan: "Pak Ikan", panen: "Bu Sayur", pungut: "Bu Sayur", ternak: "Bu Sayur"};
  const IKON_LENCANA = {
    "penghuni-subdomain": "assets/sprites/lencana/badge-proyek.png",
    "kreator-baliho": "assets/sprites/lencana/badge-proyek.png",
    "melek-pasar-modal": "assets/sprites/lencana/badge-investasi.png",
    "lulus-spm-gi-ft": "assets/sprites/lencana/badge-investasi.png",
    "hadir-acara": "assets/sprites/lencana/badge-sharing.png",
  };
  let tabKini = "semua", pilihKini = null;
  let misiKini = null, profilKini = null, rekorKini = null, turnamenKini = null, juaraKini = null;
  const ikonBarang = (b, besar) => b.jenis === "perabot" ? Tata.ikon(b.barang, besar ? 56 : 36) : Barang.ikon(b.barang, besar ? "ikon-barang besar" : "ikon-barang");
  const kelangkaan = b => b.jenis === "ikan" ? b.langka : "umum";

  function rincian(b) {
    const kotak = el("div", "rincian-barang");
    if (!b) { kotak.append(el("p", "redup", "Pilih slot untuk melihat rinciannya.")); return kotak; }
    const kepala = el("div", "rincian-kepala"), teks = el("div");
    teks.append(el("b", null, b.nama), el("span", `lencana-langka ${kelangkaan(b)}`, b.jenis === "perabot" ? "perabot" : b.jenis === "panen" ? "hasil kebun" : Barang.langka(b.langka)));
    kepala.append(ikonBarang(b, true), teks);
    kotak.append(kepala, el("p", null, `Dimiliki × ${b.jumlah}`));
    const tombol = [];
    if (b.jenis === "perabot") {
      kotak.append(el("p", "redup", "Perabot dipasang lewat Tata rumah di dalam rumahmu. Perabot bawaan starter rumah bersifat permanen (tidak bisa dijual)."));
      if (Kota.ruang() === "rumah" && Perumahan.pemilikKini()) tombol.push(["Tata rumah", () => { Panel.tutup(); Tata.mulai(); }]);
    } else {
      const half = Math.min(b.jumlah, b.jumlah_setengah || 0);
      const total = nilaiBarang(b);
      kotak.append(el("p", null, b.harga ? `Harga normal ${koin(b.harga)} · total jual ${koin(total)}` + (half ? ` (${half}× tangkapan 11–20 bernilai 50%)` : "") : "Tidak laku dijual. Tapi kalau dibawa ke pasar, pedagangnya mau membuangkan."));
      kotak.append(el("p", "redup", `Dijual ke ${JUAL_KE[b.jenis]} di Pasar CodeIn, timur Taman Kota.`));
      tombol.push(["Ke Pasar CodeIn", () => { Panel.tutup(); Kota.keTempat("kota", "toko"); Kota.kabar(`${JUAL_KE[b.jenis]} ada di lapak pasar, sebelah kanan toko ini.`); }]);
    }
    if (tombol.length) {
      const baris = el("div", "baris-tombol");
      for (const [label, fn] of tombol) { const t = el("button", "tbl", label); t.type = "button"; t.onclick = fn; baris.append(t); }
      kotak.append(baris);
    }
    return kotak;
  }
  function grid(barang) {
    const g = el("div", "inventaris"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "Isi tas");
    const kolom = innerWidth > 480 ? 6 : 5, slot = Math.max(kolom * 4, Math.ceil(barang.length / kolom) * kolom);
    let fokus = null;
    barang.forEach(b => {
      const t = el("button", "slot"); t.type = "button"; t.dataset.langka = kelangkaan(b);
      t.setAttribute("aria-label", `${b.nama}, ${b.jumlah}`); t.setAttribute("aria-pressed", String(pilihKini === b.barang)); t.title = b.nama;
      t.append(ikonBarang(b), el("span", "jumlah", b.jumlah > 999 ? "999+" : String(b.jumlah)));
      t.onclick = () => { pilihKini = b.barang; gambarTas(t.dataset.i); };
      t.dataset.i = String(g.childElementCount);
      if (pilihKini === b.barang) fokus = t;
      g.append(t);
    });
    for (let i = barang.length; i < slot; i++) { const k = el("div", "slot kosong"); k.setAttribute("aria-hidden", "true"); g.append(k); }
    // panah memindah fokus antarslot
    g.addEventListener("keydown", e => {
      const geser = {ArrowRight: 1, ArrowLeft: -1, ArrowDown: kolom, ArrowUp: -kolom}[e.key];
      if (!geser) return;
      const semua = [...g.querySelectorAll("button.slot")], i = semua.indexOf(document.activeElement);
      if (i < 0) return;
      e.preventDefault(); e.stopPropagation();
      const j = Math.max(0, Math.min(semua.length - 1, i + geser));
      semua[j].focus();
    });
    return [g, fokus];
  }
  function isiMisi() {
    if (!misiKini) return [el("p", "redup", "Memuat misi harian & Pekan Warga…")];
    const out = [el("h3", null, `Misi Harian (${misiKini.tanggal || "Hari ini"})`)];
    const ul = el("ul", "misi-daftar");
    for (const m of misiKini.harian || []) {
      const li = el("li", "misi-kartu");
      const teks = el("div", "misi-meta");
      teks.append(el("b", null, m.judul), el("span", "redup", `Progres ${m.progres}/${m.target} · +${m.koin} koin`));
      li.append(teks);
      if (m.diklaim) {
        li.append(el("span", "lencana-langka sedang", "Diklaim"));
      } else if (m.selesai) {
        const b = el("button", "tbl utama", `Klaim +${m.koin}`); b.type = "button";
        b.onclick = async () => {
          b.disabled = true;
          try {
            const h = await Akun.kirim("/api/misi/klaim", {kode: m.kode});
            if (typeof Suara !== "undefined") Suara.putar("hadiah", 0.6);
            if (data && typeof h.koin === "number") { data.koin = h.koin; tampil(); }
            m.diklaim = true;
            Kota.kabar(`+${h.koin_dapat || m.koin} koin dari misi harian!`);
            gambarTas();
          } catch (e) { b.disabled = false; Kota.kabar(e.message || "Belum bisa klaim."); }
        };
        li.append(b);
      } else {
        li.append(el("span", "redup", "Berjalan"));
      }
      ul.append(li);
    }
    out.push(ul);
    const pw = misiKini.pekan_warga;
    if (pw) {
      out.push(el("h3", null, `Pekan Warga (${pw.minggu_iso || "Minggu ini"})`));
      const kartu = el("div", "misi-kartu pekan");
      const meta = el("div", "misi-meta");
      meta.append(
        el("b", null, `Aktif ${pw.jumlah_hari}/${pw.target} hari (+${pw.koin} koin)`),
        el("span", "redup", "Cukup aktif 4 dari 7 hari minggu ini — hari bolong TIDAK me-reset progres!")
      );
      kartu.append(meta);
      if (pw.diklaim) kartu.append(el("span", "lencana-langka sedang", "Diklaim"));
      else if (pw.bisa_klaim) {
        const b = el("button", "tbl utama", `Klaim +${pw.koin}`); b.type = "button";
        b.onclick = async () => {
          b.disabled = true;
          try {
            const h = await Akun.kirim("/api/misi/pekan-klaim", {});
            if (typeof Suara !== "undefined") Suara.putar("hadiah", 0.6);
            if (data && typeof h.koin === "number") { data.koin = h.koin; tampil(); }
            pw.diklaim = true;
            Kota.kabar(`+${h.koin_dapat || pw.koin} koin Pekan Warga!`);
            gambarTas();
          } catch (e) { b.disabled = false; Kota.kabar(e.message || "Belum bisa klaim."); }
        };
        kartu.append(b);
      } else {
        kartu.append(el("span", "redup", `Kurang ${Math.max(0, pw.target - pw.jumlah_hari)} hari`));
      }
      out.push(kartu);
    }
    return out;
  }

  function isiLencana() {
    const lokalLencana = (typeof Profil !== "undefined" && Profil.lencana) ? Profil.lencana() : [];
    if (!profilKini && !lokalLencana.length) return [el("p", "redup", "Memuat lencana pencapaian…")];
    const dariServer = (profilKini && Array.isArray(profilKini.lencana)) ? profilKini.lencana : [];
    const ada = new Set(dariServer.map(l => l.kode));
    const daftar = [...dariServer, ...lokalLencana.filter(l => !ada.has(l.kode))];
    const out = [el("p", "redup", "Lencana Pencapaian bertingkat (Perunggu / Perak / Emas) — tanpa XP atau level.")];
    if (!daftar.length) {
      out.push(el("p", null, "Belum ada lencana. Mancing, berkebun, ikut acara, atau kirim karya untuk meraih lencana pertamamu!"));
      return out;
    }
    const ul = el("ul", "lencana-daftar");
    for (const l of daftar) {
      const li = el("li", "lencana-baris");
      const src = IKON_LENCANA[l.kode];
      if (src) {
        const im = el("img"); im.src = src; im.alt = ""; im.width = 40; im.height = 40; im.onerror = () => im.remove();
        li.append(im);
      } else {
        li.append(el("span", `lencana-tingkat t-${l.tingkat || 1}`, l.tingkat_label || `T${l.tingkat || 1}`));
      }
      const meta = el("div", "lencana-meta");
      meta.append(
        el("b", null, `${l.nama || l.kode} (${l.tingkat_label || "Perunggu"})`),
        el("span", "redup", l.deskripsi || "")
      );
      li.append(meta);
      ul.append(li);
    }
    out.push(ul);
    return out;
  }

  function isiRekor() {
    const out = [];
    if (turnamenKini) {
      out.push(el("h3", null, "Turnamen Mancing Jumat (20.00–20.30 WIB)"));
      const box = el("div", "rincian-barang");
      box.append(
        el("p", null, turnamenKini.aktif ? "Sedang berlangsung sekarang!" : "Jadwal otomatis setiap Jumat pukul 20.00–20.30 WIB."),
        el("p", "redup", `Kas Markas: ${(turnamenKini.kas_markas || 0).toLocaleString("id-ID")} koin · Pot hadiah: ${(turnamenKini.hadiah_pot || 0).toLocaleString("id-ID")} koin (20% × (saldo − 200)).`)
      );
      if (turnamenKini.rekor_pribadi_mode) {
        box.append(el("p", "catatan-tamu", "Peserta < 2: mode Rekor Pribadi aktif (0 koin keluar dari Kas Markas)."));
      }
      if (Array.isArray(turnamenKini.papan) && turnamenKini.papan.length) {
        const ol = el("ol", "juara");
        for (const p of turnamenKini.papan.slice(0, 5)) ol.append(el("li", null, `${p.nama}: ${p.nama_ikan || p.ikan} (${p.berat_gram} g)`));
        box.append(ol);
      }
      out.push(box);
    }
    const pribadi = (rekorKini && rekorKini.pribadi) || (profilKini && profilKini.rekor_ikan) || [];
    out.push(el("h3", null, "Rekor Ikan Pribadiku"));
    if (!pribadi.length) out.push(el("p", "redup", "Belum ada catatan rekor ikan pribadi."));
    else {
      const ul = el("ul", "tas");
      for (const r of pribadi) {
        const li = el("li", "barang");
        li.append(Barang.ikon(r.ikan), el("span", null, r.nama_ikan || r.ikan), el("span", "redup", `${r.berat_gram} g · ${r.panjang_cm} cm`));
        ul.append(li);
      }
      out.push(ul);
    }
    const kota = (rekorKini && (rekorKini.terbesar || rekorKini.per_spesies)) || [];
    out.push(el("h3", null, "Rekor Terbesar Kota"));
    if (!kota.length) out.push(el("p", "redup", "Belum ada catatan rekor kota."));
    else {
      const ul = el("ul", "tas");
      for (const r of kota.slice(0, 10)) {
        const li = el("li", "barang");
        li.append(Barang.ikon(r.ikan), el("span", null, `${r.nama_ikan || r.ikan} · ${r.nama_warga}`), el("span", "redup", `${r.berat_gram} g · ${r.panjang_cm} cm`));
        ul.append(li);
      }
      out.push(ul);
    }
    out.push(el("h3", null, "Juara Mancing Hari Ini"));
    out.push(...isiJuara(juaraKini));
    return out;
  }

  function gambarTas(fokusSlot) {
    const tab = el("div", "tab-tas"); tab.setAttribute("role", "tablist"); tab.setAttribute("aria-label", "Kategori tas");
    let fokus = null;
    for (const [k, label] of TAB) {
      const n = k === "semua" ? data.tas.length : ["misi", "lencana", "rekor"].includes(k) ? 0 : data.tas.filter(b => b.jenis === k).length;
      const t = el("button", "tab", label); t.type = "button"; if (n) t.title = `${n} jenis barang`; t.setAttribute("role", "tab"); t.setAttribute("aria-selected", String(k === tabKini));
      t.onclick = () => { tabKini = k; gambarTas(); };
      if (k === tabKini && fokusSlot === undefined) fokus = t;
      tab.append(t);
    }
    const kepala = el("div", "kepala-tas");
    const koinEl = el("span", "koin-besar");
    koinEl.append(Ikon.el("ikon-koin", "Koin"), document.createTextNode(" " + koin(data.koin)));
    kepala.append(koinEl);
    const isi = [kepala, tab];
    if (tabKini === "misi") isi.push(...isiMisi());
    else if (tabKini === "lencana") isi.push(...isiLencana());
    else if (tabKini === "rekor") isi.push(...isiRekor());
    else {
      const barang = data.tas.filter(b => tabKini === "semua" || b.jenis === tabKini);
      if (!barang.find(b => b.barang === pilihKini)) pilihKini = barang.length ? barang[0].barang : null;
      const [g, f] = grid(barang);
      isi.push(g, rincian(barang.find(b => b.barang === pilihKini)));
      if (!barang.length) isi.push(el("p", "redup", tabKini === "perabot" ? "Perabot dibeli di Toko Mbak Tika." :
        tabKini === "panen" ? "Tanam bibit di kebun halaman rumahmu di Perumahan CodeIn." : "Cari dermaga sungai di kota atau danau di Perumahan CodeIn, lalu tekan Mancing."));
      if (fokusSlot !== undefined) fokus = f;
    }
    Panel.buka("Tas & Pencapaian", isi, [{teks: "Tutup"}], fokus || undefined);
  }
  async function tas(tabAwal) {
    if (tabAwal) tabKini = tabAwal;
    await muat();
    if (!data) { Akun.pastikan("Tas dan koin", () => tas(tabAwal)); return; }
    const [j, m, pr, rk, tr] = await Promise.all([
      juara(),
      Akun.ambil("/api/misi").catch(() => null),
      Akun.ambil("/api/profil").catch(() => null),
      Mancing.infoRekor().catch(() => null),
      Mancing.infoTurnamen().catch(() => null),
    ]);
    juaraKini = j; misiKini = m; profilKini = pr; rekorKini = rk; turnamenKini = tr;
    gambarTas();
  }

  // pedagang yang membeli barang (def.beli = jenis barang). Ucapannya diambil dari jadwal (ucapan pertama).
  async function pedagang(def, ucapan) {
    const salam = el("p", null, ucapan || `Aku ${def.nama}.`);
    if (!Akun.sudahWarga()) {
      Panel.buka(def.nama, [salam, el("p", null, `Mau jual ${KATA[def.beli].barang}? Masuk dulu sebagai warga supaya punya tas dan koin.`)],
        [{teks: "Masuk sebagai warga", utama: true, aksi: () => Akun.pastikan(`Jual ${KATA[def.beli].barang}`, () => pedagang(def, ucapan))}, {teks: "Nanti saja"}]);
      return;
    }
    await muat();
    const barang = (data ? data.tas : []).filter(b => b.jenis === def.beli);
    if (!barang.length) {
      Panel.buka(def.nama, [salam, el("p", null, `Kamu belum bawa ${KATA[def.beli].barang}. ${KATA[def.beli].cara}`)], [{teks: "Siap"}]);
      return;
    }
    const total = barang.reduce((n, b) => n + nilaiBarang(b), 0), ul = el("ul", "tas");
    barang.forEach(b => ul.append(barisBarang(b)));
    Panel.buka(def.nama, [salam, el("p", null, def.beli === "ikan" ? "Coba kulihat tangkapanmu…" : "Coba kulihat hasil kebunmu…"), ul, el("p", null, `Semuanya kubeli ${koin(total)}.`)], [
      {teks: `Jual semua (${koin(total)})`, utama: true, aksi: () => jual(def)}, {teks: "Nanti dulu"}]);
  }
  async function jual(def) {
    try {
      const h = await Akun.kirim("/api/pasar/jual", {jenis: def.beli});
      if (data) { data.koin = h.koin; data.tas = data.tas.filter(b => b.jenis !== def.beli); }
      tampil();
      if (h.dapat && typeof Suara !== "undefined") Suara.putar("toko-koin", 0.55);
      Panel.buka(def.nama, [el("p", null, h.dapat ? `Terima kasih! Ini ${koin(h.dapat)} untukmu.` : "Isinya sampah semua, hehe. Kubuang saja, ya."),
        el("p", "koin-besar", `Koinmu sekarang ${koin(h.koin)}`)], [{teks: "Siap"}]);
    } catch (e) { Kota.kabar("Belum terjual: " + e.message); }
  }

  $("btn-tas").onclick = () => { $("btn-tas").blur(); tas(); };
  // tombol I membuka tas, seperti di game
  addEventListener("keydown", e => {
    if (e.code !== "KeyI" || e.repeat || e.ctrlKey || e.metaKey || e.altKey || Panel.terbuka() || Kota.ditahan()) return;
    if (e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (!Akun.sudahWarga()) return;
    e.preventDefault(); tas();
  });
  Akun.saatBerubah(k => { if (k !== "memuat") muat(); });

  return {muat, tambah, tas, bukaTab: t => tas(t), pedagang, koin: () => data && data.koin};
})();

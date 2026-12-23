/* CodeIn · Ruang Anggota: satu halaman setelah login. Semua data milik anggota itu sendiri, dari API yang sudah dipakai kota:
     GET /api/proyekku        pengajuan dan proyeknya (status, server, deploy GitHub)
     GET /api/acara, /saya    jadwal, dan acara yang sudah ia daftar
     GET /api/profil          koin, lencana, sejak kapan
     GET /api/misi            misi harian dan pekan ini
   Halaman ini hanya membaca. Mengubah proyek dilakukan di /hosting/<nama>, mendaftar acara di /acara. */
(() => {
  const {el, ambil, memuat, kosong, galat, selesai, tglPanjang, tglPendek} = Situs;
  const $ = id => document.getElementById(id), BAGIAN = ["rg-memuat", "rg-masuk", "rg-nama", "rg-isi"];
  const lihat = id => BAGIAN.forEach(b => { $(b).hidden = b !== id; });
  const tautan = (teks, href, kelas, luar) => { const a = el("a", kelas, teks); a.href = href; if (luar) { a.target = "_blank"; a.rel = "noopener"; } return a; };
  const RUNTIME = {node: "Node.js", python: "Python", php: "PHP"}, DB = {sqlite: "SQLite", mariadb: "MariaDB"};
  const tahu = {proyek: null, acara: null, kota: null};

  /* ---------- langkah pertama: hanya yang bisa dibuktikan dari datanya, dan hilang kalau semua sudah ---------- */
  function langkah() {
    if (Object.values(tahu).some(v => v === null)) return;
    const L = [["Buat akun anggota", true], ["Daftarkan proyek pertamamu", tahu.proyek, "/hosting#daftar"], ["Daftar satu acara", tahu.acara, "/acara"], ["Masuk ke CodeIn City", tahu.kota, "/kota"]];
    $("rg-mulai").hidden = L.every(l => l[1]);
    $("rg-langkah").replaceChildren(...L.map(([teks, sudah, href]) => {
      const li = el("li", sudah ? "sudah" : ""); li.append(sudah || !href ? el("span", null, teks) : tautan(teks, href), el("span", "sr", sudah ? " (sudah)" : " (belum)")); return li;
    }));
  }

  function kartuProyek(p) {
    const k = el("article", "rg-kartu"), kepala = el("div", "rg-kartu-kepala"), tayang = p.status === "approved";
    kepala.append(el("h3", null, p.judul || p.nama), el("span", "tanda" + (tayang ? " full" : p.status === "pending" ? " minggu" : ""), p.status_label || p.status));
    k.append(kepala);
    if (p.alamat) k.append(tautan(p.alamat.replace(/^https?:\/\//, ""), p.alamat, "data", true));
    const paket = p.tipe === "full" ? ["Full", [RUNTIME[p.runtime], p.versi].filter(Boolean).join(" "), DB[p.db]] : [p.tipe === "statis" ? "Statis" : "Jenis ditentukan admin"], s = p.server, rinci = [paket.filter(Boolean).join(", ")];
    if (s && Number.isFinite(s.disk_mb) && s.disk_maks_mb) rinci.push(`penyimpanan ${Math.round(s.disk_mb)} dari ${s.disk_maks_mb} MB`);
    k.append(el("p", "redup", rinci.join(" · ")));
    const g = s && s.deploy;
    if (g && g.status === "menunggu-kunci") k.append(el("p", "pesan-form", `Repo ${g.repo} belum bisa dibaca. Tempel deploy key dari pesan admin di Settings, Deploy keys repo itu.`));
    else if (g && g.galat) k.append(el("p", "pesan-form", g.galat));
    if (g && g.commit) { const d = el("p", "rg-deploy", "Yang tayang: commit "); d.append(el("span", "data", g.commit), document.createTextNode(` dari ${g.repo}${g.pesan ? `, ${g.pesan}` : ""}`)); k.append(d); }
    if (p.status === "pending") k.append(el("p", null, "Admin akan mengirim petunjuk akses lewat WhatsApp atau email setelah ditinjau."));
    if (tayang) { const b = el("div", "baris-tombol"); b.append(tautan("Kelola domain dan deploy", `/hosting/${encodeURIComponent(p.nama)}`, "tbl kecil")); if (p.file_browser) b.append(tautan("Buka File Browser", p.file_browser, "tbl kecil", true)); k.append(b); }
    return k;
  }
  async function proyek() {
    const w = $("rg-proyek"); memuat(w, "Memuat proyekmu…");
    try {
      const daftar = (await Warga.minta("GET", "/api/proyekku")).proyek || []; tahu.proyek = daftar.length > 0; langkah();
      if (!daftar.length) { kosong(w, "Belum ada proyek. Situs tugas kuliah, portofolio, atau aplikasi pertamamu boleh tayang di sini, gratis."); return; }
      w.replaceChildren(...daftar.map(kartuProyek)); selesai(w);
    } catch (e) { galat(w, "Proyekmu belum bisa dimuat: " + Warga.pesan(e), proyek); }
  }
  async function acara() {
    const w = $("rg-acara"); memuat(w, "Memuat acara…");
    try {
      const [a, s] = await Promise.all([ambil("/api/acara"), Warga.minta("GET", "/api/acara/saya")]), ikut = s.terdaftar || {}, hari = new Date().toLocaleDateString("sv-SE", {timeZone: "Asia/Jakarta"});
      const daftar = (a.acara || []).filter(x => x.tanggal >= hari).slice(0, 4); tahu.acara = Object.keys(ikut).length > 0; langkah();
      if (!daftar.length) { kosong(w, "Belum ada acara terjadwal.", tautan("Lihat acara sebelumnya", "/acara")); return; }
      const ul = el("ul", "rg-acara");
      for (const x of daftar) { const li = el("li"), i = el("div"); i.append(el("h3", null, x.judul), el("p", "redup", [tglPanjang(x.tanggal), x.jam].filter(Boolean).join(", "))); li.append(i, ikut[x.id] ? el("span", "tanda full", "Terdaftar") : tautan(x.buka ? "Daftar" : "Lihat", `/acara#acara-${x.id}`, "tbl kecil")); ul.append(li); }
      w.replaceChildren(ul); selesai(w);
    } catch (e) { galat(w, "Acara belum bisa dimuat: " + Warga.pesan(e), acara); }
  }
  async function kota() {
    const w = $("rg-kota"); memuat(w, "Memuat kegiatanmu…");
    try {
      const [p, m] = await Promise.all([Warga.minta("GET", "/api/profil"), Warga.minta("GET", "/api/misi")]);
      tahu.kota = p.koin !== null && p.koin !== undefined; langkah();
      if (p.sejak) $("rg-sejak").textContent = `Anggota sejak ${tglPendek(p.sejak)}`;
      const dl = el("dl", "rg-angka"), baris = (a, b) => { const d = el("div"); d.append(el("dt", null, a), el("dd", "data", b)); dl.append(d); };
      if (tahu.kota) baris("Koin", Number(p.koin).toLocaleString("id-ID"));
      baris("Lencana", String((p.lencana || []).length));
      const pk = m.pekan_warga; if (pk) baris("Hari aktif pekan ini", `${pk.jumlah_hari} dari ${pk.target}`);
      const ul = el("ul", "rg-misi"); for (const x of m.harian || []) ul.append(el("li", x.selesai ? "sudah" : "", `${x.judul}${x.selesai ? (x.diklaim ? "" : `, ambil ${x.koin} koin di kota`) : ""}`));
      w.replaceChildren(dl, ...(ul.children.length ? [el("h3", null, "Misi hari ini"), ul] : []), tautan("Masuk CodeIn City", "/kota", "tbl kecil")); selesai(w);
    } catch (e) { galat(w, "Kegiatanmu di kota belum bisa dimuat: " + Warga.pesan(e), kota); }
  }

  function tampilkan(w) {
    $("rg-sapa").textContent = `Halo, ${w.nama}`;
    $("rg-orang").style.backgroundPosition = `${-1 * 64}px ${-(w.karakter % 13) * 3 * 64}px`;       // lembar orang.png 4x: kolom 1 = menghadap depan
    if (w.sejak) $("rg-sejak").textContent = `Anggota sejak ${tglPendek(w.sejak)}`;
    lihat("rg-isi"); proyek(); acara(); kota();
  }
  async function periksa() {
    lihat("rg-memuat"); $("rg-memuat").textContent = "Memeriksa akunmu…";
    try {
      const w = await Warga.kenali();
      if (w.perluNama) { lihat("rg-nama"); $("rg-nama").elements.nama.focus(); return; }
      tampilkan(w);
    } catch (e) { lihat("rg-masuk"); $("rg-pesan-masuk").textContent = "Akunmu belum bisa diperiksa. " + Warga.pesan(e); }
  }

  $("rg-btn-masuk").addEventListener("click", async () => {
    const b = $("rg-btn-masuk"); b.disabled = true; $("rg-pesan-masuk").textContent = "";
    try {
      const salah = await Warga.masukGoogle();
      if (salah || !Warga.adaAkun()) { $("rg-pesan-masuk").textContent = salah; return; }
      await periksa();
    } finally { b.disabled = false; }
  });
  $("rg-nama").addEventListener("submit", async ev => {
    ev.preventDefault(); const f = ev.target, nama = f.elements.nama.value.trim(), p = $("rg-pesan-nama"), b = f.querySelector("button");
    if (nama.length < 2) { p.textContent = "Namanya minimal 2 huruf."; f.elements.nama.focus(); return; }
    b.disabled = true; p.textContent = "";
    try { tampilkan(await Warga.simpanNama(nama)); } catch (e) { p.textContent = Warga.pesan(e); } finally { b.disabled = false; }
  });
  $("rg-keluar").addEventListener("click", async () => { await Warga.keluar(); lihat("rg-masuk"); $("rg-btn-masuk").focus(); });

  Warga.siapkan().then(() => Warga.adaAkun() ? periksa() : lihat("rg-masuk"))
    .catch(() => { lihat("rg-masuk"); $("rg-btn-masuk").disabled = true; $("rg-pesan-masuk").textContent = "Login belum bisa dimuat. Periksa internetmu, lalu muat ulang halaman."; });
})();

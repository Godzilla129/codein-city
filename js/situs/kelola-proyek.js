/* CodeIn · kelola proyek dari halaman /hosting/<nama>: domain sendiri (custom domain) dan status deploy GitHub,
   khusus pemilik. Syaratnya warga CodeIn yang login dan memang pemilik proyek itu. Halaman ini hanya menampilkan;
   penjaganya di server:
     GET    /api/proyekku/<nama>          detail proyek, termasuk status deploy (404 kalau bukan pemilik)
     GET    /api/proyekku/<nama>/domain   status domain proyek (404 kalau bukan pemilik)
     POST   /api/proyekku/<nama>/domain   ajukan domain (disetujui admin, kuota dan anti-spam di server)
     DELETE /api/proyekku/<nama>/domain   batalkan pengajuan atau lepas domain
   Pengunjung yang pernah masuk di halaman luar dicek otomatis (Firebase dimuat di latar): pemilik langsung melihat
   panelnya. Selain itu yang tampil hanya ajakan kecil "Masuk sebagai pemilik". */
const KelolaProyek = (() => {
  const {el, tglPendek} = Situs;
  let wadah = null, isi = null, nama = "", diminta = false, giliran = 0;

  function tombol(teks, kelas, aksi) {
    const b = el("button", "tbl" + (kelas ? " " + kelas : ""), teks); b.type = "button"; b.addEventListener("click", aksi); return b;
  }
  function tampil(...anak) { isi.replaceChildren(...anak); }
  function sedang(teks) { tampil(el("p", "status-data", teks)); }

  function sapaAkun() {
    const w = Warga.saya(), p = el("p", "akun-kelola");
    p.append(document.createTextNode(`Masuk sebagai warga ${w.nama}. `), tombol("Keluar", "kecil", async () => { await Warga.keluar(); awal(); }));
    return p;
  }

  /* ---------- sebelum masuk ---------- */
  function awal(pesan) {
    wadah.hidden = false;
    const ajak = tombol("Masuk sebagai pemilik", "", masukDiminta);
    tampil(el("p", null, "Pemilik proyek ini bisa memasang domain sendiri (misalnya app.domainmu.com, lengkap dengan HTTPS otomatis) dan melihat status deploy."),
      el("div", "baris-tombol"), ...(pesan ? [el("p", "pesan-form", pesan)] : []));
    isi.querySelector(".baris-tombol").append(ajak);
  }
  async function masukDiminta() {
    diminta = true;
    sedang("Menyiapkan login…");
    try { await Warga.siapkan(); } catch (e) { awal("Login belum bisa dimuat. Periksa internetmu, lalu coba lagi."); return; }
    if (Warga.adaAkun()) { await periksa(); return; }
    // klik kedua membuka jendela Google langsung (pop-up yang dibuka sesudah memuat berkas diblokir browser)
    const lanjut = tombol("Lanjut dengan Google", "utama", async () => {
      lanjut.disabled = true;
      const salah = await Warga.masukGoogle();
      lanjut.disabled = false;
      if (salah || !Warga.adaAkun()) { pesan.textContent = salah; return; }
      await periksa();
    });
    const pesan = el("p", "pesan-form"); pesan.setAttribute("role", "alert");
    const baris = el("div", "baris-tombol"); baris.append(lanjut, tombol("Batal", "", () => awal()));
    tampil(el("p", null, "Masuk dengan akun Google yang kamu pakai sebagai warga CodeIn waktu mendaftarkan proyek ini."), baris, pesan);
    lanjut.focus();
  }

  /* ---------- sesudah masuk: pastikan warga dan pemilik ---------- */
  async function periksa() {
    sedang("Memeriksa akunmu…");
    let w;
    try { w = await Warga.kenali(); }
    catch (e) { awal(diminta ? "Akunmu belum bisa diperiksa: " + Warga.pesan(e) : ""); return; }
    if (w.perluNama) {
      if (!diminta) { awal(); return; }
      const b = el("div", "baris-tombol"); b.append(tombol("Ganti akun", "", gantiAkun));
      tampil(el("p", null, "Akun Google ini belum terdaftar sebagai warga CodeIn, jadi belum punya proyek di sini. Masuk dengan akun yang kamu pakai saat mendaftarkan proyek."), b);
      return;
    }
    await muatDomain();
  }
  async function gantiAkun() { await Warga.keluar(); diminta = true; await masukDiminta(); }

  async function muatDomain() {
    sedang("Memuat status domain…");
    let d;
    try { d = await Warga.minta("GET", `/api/proyekku/${encodeURIComponent(nama)}/domain`); }
    catch (e) {
      if (e.status === 404) {
        if (!diminta) { awal(); return; }
        const b = el("div", "baris-tombol"); b.append(tombol("Ganti akun", "", gantiAkun));
        tampil(sapaAkun(), el("p", null, "Proyek ini bukan milik akun wargamu. Panel ini hanya untuk pemiliknya."), b);
        return;
      }
      if (e.status === 401 || e.status === 403) { awal(e.message); return; }
      const b = el("div", "baris-tombol"); b.append(tombol("Coba lagi", "", muatDomain));
      tampil(el("p", "pesan-form", "Status domain belum bisa dimuat: " + Warga.pesan(e)), b);
      return;
    }
    wadah.hidden = false;
    tulis(d);
  }

  /* ---------- status domain ---------- */
  function salin(teks) {
    const b = tombol("Salin", "kecil", async () => {
      try { await navigator.clipboard.writeText(teks); b.textContent = "Tersalin"; }
      catch (e) { b.textContent = "Salin manual"; }
      setTimeout(() => { b.textContent = "Salin"; }, 1800);
    });
    b.setAttribute("aria-label", `Salin ${teks}`);
    return b;
  }

  function tulis(d) {
    const dom = d.domain, st = dom && dom.status;
    const bagian = [sapaAkun(), el("h3", null, "Domain sendiri")];
    const hidup = st === "menunggu" || st === "proses" || st === "aktif" || st === "hapus-tertunda";
    if (hidup) {
      const kepala = el("p", "status-domain");
      kepala.append(el("b", null, dom.domain), document.createTextNode(` · ${dom.status_label}`));
      bagian.push(kepala);
    }
    if (st === "menunggu") {
      bagian.push(el("p", "redup", "Admin CodeIn akan meninjau domain ini. Setelah disetujui, petunjuk DNS muncul di sini."));
      const b = el("div", "baris-tombol"); b.append(tombol("Batalkan pengajuan", "", () => lepas("Batalkan pengajuan domain ini?"))); bagian.push(b);
    } else if (st === "proses") {
      bagian.push(el("p", null, "Pasang satu record ini di pengelola DNS domainmu (registrar atau Cloudflare-mu sendiri):"));
      const tabel = el("dl", "dns-kelola");
      const baris = (k, v, bisaSalin) => { tabel.append(el("dt", null, k)); const dd = el("dd"); dd.append(el("code", null, v)); if (bisaSalin) dd.append(salin(v)); tabel.append(dd); };
      baris("Jenis", "CNAME", false);
      baris("Nama host", dom.dns.nama_host || "@", true);
      baris("Tujuan", dom.dns.tujuan, true);
      bagian.push(tabel);
      bagian.push(el("p", "redup", "Kalau domainmu memakai Cloudflare, matikan proxy (awan abu-abu) untuk record ini. Setelah DNS tersambung, sertifikat HTTPS terbit sendiri, biasanya dalam beberapa menit sampai beberapa jam."
        + (dom.batas_validasi ? ` Batas pemasangan: ${tglPendek(dom.batas_validasi)}.` : "")));
      if (dom.galat) bagian.push(el("p", "pesan-form", `Catatan pemeriksaan terakhir: ${dom.galat}`));
      const b = el("div", "baris-tombol"); b.append(tombol("Cek lagi", "utama", muatDomain), tombol("Lepas domain", "", () => lepas("Lepas domain ini? Pengajuan harus diulang dari awal kalau mau dipasang lagi.")));
      bagian.push(b);
    } else if (st === "aktif") {
      const a = el("a", null, dom.url); a.href = dom.url; a.rel = "noopener";
      const p = el("p"); p.append(document.createTextNode(`Tayang${dom.aktif_sejak ? " sejak " + tglPendek(dom.aktif_sejak) : ""} di `), a, document.createTextNode(`. Alamat ${nama}.${Situs.DOMAIN} tetap bisa dipakai.`));
      bagian.push(p);
      const b = el("div", "baris-tombol"); b.append(tombol("Lepas domain", "", () => lepas("Lepas domain ini dari proyekmu? Situsnya tetap tayang di alamat codeinhub.my.id."))); bagian.push(b);
    } else if (st === "hapus-tertunda") {
      bagian.push(el("p", "redup", "Domain sedang dilepas. Muat ulang halaman ini sebentar lagi."));
    } else {
      if (st === "ditolak") {
        bagian.push(el("p", "pesan-form", `Pengajuan ${dom.domain} ditolak: ${dom.alasan || "tanpa alasan"}.` + (dom.catatan ? ` Catatan admin: ${dom.catatan}` : "")));
      } else if (st === "kedaluwarsa") {
        bagian.push(el("p", "redup", `Pengajuan ${dom.domain} kedaluwarsa karena DNS-nya tidak dipasang sampai batas waktu. Silakan ajukan lagi.`));
      }
      bagian.push(d.buka ? formulir() : el("p", "redup", "Pendaftaran domain sendiri sedang ditutup admin. Coba lagi nanti."));
    }
    tampil(...bagian);
    muatDeploy();
  }

  /* ---------- deploy GitHub dan berkas (proyek Full) ---------- */
  async function muatDeploy() {
    const ke = ++giliran;
    let p;
    try { p = await Warga.minta("GET", `/api/proyekku/${encodeURIComponent(nama)}`); }
    catch (e) { return; }                             // bagian tambahan: kalau gagal, panel domain tetap utuh
    if (ke !== giliran || p.tipe !== "full") return;
    const kotak = el("div", "kelola-deploy");
    kotak.append(el("h3", null, "Server proyek"));
    const g = p.server && p.server.deploy;
    if (g) {
      const kepala = el("p");
      kepala.append(document.createTextNode("Deploy dari GitHub: "), el("code", null, g.repo), document.createTextNode(` · branch ${g.cabang}`));
      kotak.append(kepala);
      if (g.status === "menunggu-kunci") {
        kotak.append(el("p", "pesan-form", "Deploy key belum ditambahkan di repo, atau repo tidak bisa dibaca. Kuncinya ada di pesan persetujuan dari admin CodeIn: tempel di Settings, Deploy keys repo itu, tanpa centang Allow write access."));
      } else if (g.galat) {
        kotak.append(el("p", "pesan-form", g.galat));
      }
      if (g.commit) {
        kotak.append(el("p", "redup", `Versi yang tayang: commit ${g.commit}${g.pesan ? ` (${g.pesan})` : ""}.`
          + (g.terakhir ? ` Diperiksa ${tglPendek(g.terakhir)}.` : "")));
      }
    } else {
      kotak.append(el("p", "redup", "Proyek ini belum tersambung ke GitHub. Kode diunggah lewat File Browser."));
    }
    if (p.file_browser) {
      const b = el("div", "baris-tombol"), a = el("a", "tbl", "Buka File Browser");
      a.href = p.file_browser; a.rel = "noopener"; a.target = "_blank";
      b.append(a); kotak.append(b);
    }
    isi.append(kotak);
  }

  function formulir() {
    const f = el("form", "form-isian"); f.noValidate = true;
    const label = el("label", null, "Domain yang mau dipakai");
    const input = el("input"); Object.assign(input, {type: "text", name: "domain", maxLength: 120, placeholder: "app.domainmu.com", spellcheck: false, autocomplete: "off"});
    input.setAttribute("inputmode", "url");
    label.append(input);
    const jebak = el("input", "jebak"); Object.assign(jebak, {type: "text", name: "website", tabIndex: -1, autocomplete: "off"}); jebak.setAttribute("aria-hidden", "true");
    const pesan = el("p", "pesan-form"); pesan.setAttribute("role", "alert");
    const kirim = el("button", "tbl utama", "Ajukan domain"); kirim.type = "submit";
    const baris = el("div", "baris-tombol"); baris.append(kirim);
    f.append(el("p", "redup", `Pakai subdomain dari domain milikmu, misalnya app.domainmu.com atau www.domainmu.com (domain utamanya saja belum bisa). Setelah admin menyetujui, kamu tinggal memasang satu record CNAME. Gratis.`),
      label, jebak, pesan, baris);
    f.addEventListener("submit", async ev => {
      ev.preventDefault();
      const dom = input.value.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
      if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(dom) || dom.split(".").length < 3) {
        pesan.textContent = "Tulis subdomainnya saja, misalnya app.domainmu.com."; input.focus(); return;
      }
      kirim.disabled = true; kirim.textContent = "Mengirim…"; pesan.textContent = "";
      try {
        await Warga.minta("POST", `/api/proyekku/${encodeURIComponent(nama)}/domain`, {domain: dom, website: jebak.value});
        await muatDomain();
      } catch (e) {
        pesan.textContent = Warga.pesan(e); input.focus();
        kirim.disabled = false; kirim.textContent = "Ajukan domain";
      }
    });
    return f;
  }

  async function lepas(tanya) {
    if (!confirm(tanya)) return;
    sedang("Memproses…");
    try { await Warga.minta("DELETE", `/api/proyekku/${encodeURIComponent(nama)}/domain`); }
    catch (e) { alert(Warga.pesan(e)); }
    await muatDomain();
  }

  /* ---------- dipasang oleh proyek.js setelah proyeknya tampil ---------- */
  function pasang(tempat, p) {
    nama = p.nama;
    wadah = el("section", "kelola"); wadah.setAttribute("aria-labelledby", "kelola-judul");
    const h = el("h2", null, "Kelola proyek"); h.id = "kelola-judul";
    isi = el("div", "kelola-isi"); isi.setAttribute("aria-live", "polite");
    wadah.append(h, isi);
    tempat.append(wadah);
    if (Warga.pernahMasuk()) {                       // pernah masuk di halaman luar: cek diam-diam, tampil hanya untuk pemilik
      wadah.hidden = true;
      Warga.siapkan().then(() => Warga.adaAkun() ? periksa() : awal()).catch(() => awal());
    } else awal();
  }
  return {pasang};
})();

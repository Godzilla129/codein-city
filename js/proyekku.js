/* CodeIn City · Panel Proyekku (hanya baca).
   Menampilkan status pengajuan hosting, alamat proyek, alamat File Browser (paket Full),
   dan panduan menetap dari satu sumber teks di KOTA.panduanHosting (js/config.js).
   Aturan keras:
   - Hanya baca (GET /api/proyekku dan GET /api/proyekku/<nama>).
   - Tidak ada tombol kendali untuk anggota (mulai ulang, reset sandi, ekstrak, hapus, nonaktifkan).
   - Sandi File Browser dan kunci upload tidak pernah ditampilkan di sini.
   - Tanpa login: tampilkan ajakan masuk yang ramah, bukan error. */

const Proyekku = (() => {
  const NAMA_RUNTIME = {node: "Node.js", python: "Python", php: "PHP (Laravel)"};
  const NAMA_DB = {sqlite: "SQLite", mariadb: "MariaDB"};

  function teksPaket(p) {
    if (p.tipe === "belum-tahu") return "Belum ditentukan (admin yang akan memilihkan paket)";
    if (p.tipe === "full") {
      const rt = p.runtime && NAMA_RUNTIME[p.runtime] ? NAMA_RUNTIME[p.runtime] : "runtime ditentukan admin";
      const db = p.db && NAMA_DB[p.db] ? NAMA_DB[p.db] : "SQLite";
      const pkt = p.paket ? ` · paket ${p.paket}` : "";
      return `Full (${rt} + ${db}${pkt})`;
    }
    return "Statis (HTML, CSS, JS / hasil build)";
  }

  function buatTautan(url, label) {
    const a = el("a", "tautan", label || url.replace(/^https?:\/\//, ""));
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.style.overflowWrap = "anywhere";
    a.style.wordBreak = "break-word";
    return a;
  }

  function kotakStatus(p) {
    const cls = p.status === "approved" ? "gi-sertifikat-box"
      : p.status === "rejected" ? "gi-pemisah"
      : "gi-disclaimer";
    const box = el("div", cls);
    box.style.overflowWrap = "anywhere";
    const judul = el("b", null, p.status_label || (p.status === "approved" ? "Disetujui" : p.status === "rejected" ? "Ditolak" : "Menunggu ditinjau admin"));
    box.append(judul);
    if (p.status === "pending") {
      box.append(el("span", "redup", "Pengajuanmu sudah masuk antrean admin CodeIn. Setelah ditinjau, admin akan mengirim petunjuk akses lewat WhatsApp atau email."));
    } else if (p.status === "rejected") {
      box.append(el("span", "redup", "Kalau sudah diperbaiki, kamu bisa mendaftar lagi lewat formulir Hosting proyek."));
    }
    return box;
  }

  function blokPanduanStatis() {
    const src = KOTA.panduanHosting && KOTA.panduanHosting.statis;
    if (!src) return el("p", "redup", "Panduan hosting statis belum tersedia.");
    const wrap = el("div", "gi-kartu");
    wrap.style.marginBottom = "10px";
    wrap.append(el("b", null, src.judul || "Panduan Hosting Statis"));
    if (src.ringkas) wrap.append(el("p", "redup", src.ringkas));
    const ol = el("ol", "daftar-aturan");
    ol.style.overflowWrap = "anywhere";
    for (const step of src.langkah || []) ol.append(el("li", null, step));
    wrap.append(ol);
    if ((src.catatan || []).length) {
      const ul = el("ul", "daftar-aturan");
      ul.style.overflowWrap = "anywhere";
      for (const c of src.catatan) ul.append(el("li", null, c));
      wrap.append(ul);
    }
    return wrap;
  }

  function blokPanduanFull(runtime, db) {
    const src = KOTA.panduanHosting && KOTA.panduanHosting.full;
    if (!src) return el("p", "redup", "Panduan hosting full belum tersedia.");
    const wrap = el("div", "gi-kartu");
    wrap.style.marginBottom = "10px";
    wrap.append(el("b", null, src.judul || "Panduan Hosting Full"));
    if (src.ringkas) wrap.append(el("p", "redup", src.ringkas));

    const rtMap = src.runtime || {};
    if (runtime && rtMap[runtime]) {
      const pRt = el("p", null, rtMap[runtime]);
      pRt.style.overflowWrap = "anywhere";
      wrap.append(pRt);
    } else {
      const ulRt = el("ul", "daftar-aturan");
      ulRt.style.overflowWrap = "anywhere";
      for (const [k, v] of Object.entries(rtMap)) {
        const li = el("li");
        li.append(el("b", null, (NAMA_RUNTIME[k] || k) + ": "), document.createTextNode(v));
        ulRt.append(li);
      }
      if (ulRt.children.length) wrap.append(ulRt);
    }

    const dbMap = src.db || {};
    if (db && dbMap[db]) {
      const pDb = el("p", null, dbMap[db]);
      pDb.style.overflowWrap = "anywhere";
      wrap.append(pDb);
    } else if (!runtime) {
      for (const v of Object.values(dbMap)) {
        const pDb = el("p", "redup", v);
        pDb.style.overflowWrap = "anywhere";
        wrap.append(pDb);
      }
    }

    if ((src.aturan || []).length) {
      const ul = el("ul", "daftar-aturan");
      ul.style.overflowWrap = "anywhere";
      for (const a of src.aturan) ul.append(el("li", null, a));
      wrap.append(ul);
    }
    return wrap;
  }

  function panduan() {
    const isi = [
      el("p", "redup", "Panduan ini bisa dibuka kapan saja supaya tidak hilang di riwayat WhatsApp."),
      blokPanduanStatis(),
      blokPanduanFull(null, null),
    ];
    const tombol = [];
    if (typeof Akun !== "undefined" && Akun.sudahWarga()) {
      tombol.push({teks: "← Kembali ke Proyekku", aksi: buka});
    }
    if (typeof RumahProyek !== "undefined" && RumahProyek.formulir) {
      tombol.push({teks: "Daftar hosting proyek", utama: true, aksi: () => RumahProyek.formulir()});
    }
    tombol.push({teks: "Tutup"});
    Panel.buka("Panduan Hosting CodeIn", isi, tombol);
  }

  function kartuRingkas(p) {
    const li = el("li");
    li.style.gap = "6px";
    const kepala = el("div");
    kepala.style.display = "flex";
    kepala.style.flexWrap = "wrap";
    kepala.style.alignItems = "baseline";
    kepala.style.justifyContent = "space-between";
    kepala.style.gap = "6px";
    const namaEl = el("b", null, p.judul || p.nama);
    namaEl.style.overflowWrap = "anywhere";
    kepala.append(namaEl, el("span", "redup", `${p.nama}.${KOTA.domain}`));
    li.append(kepala);

    li.append(kotakStatus(p));
    const meta = el("p", "redup", `Paket: ${teksPaket(p)}`);
    meta.style.margin = "0";
    meta.style.overflowWrap = "anywhere";
    li.append(meta);

    if (p.status === "approved" && p.alamat) {
      const barisUrl = el("p");
      barisUrl.style.margin = "0";
      barisUrl.style.overflowWrap = "anywhere";
      barisUrl.append(el("span", "redup", "Alamat proyek: "), buatTautan(p.alamat));
      li.append(barisUrl);
    }
    if (p.status === "approved" && p.file_browser) {
      const barisFb = el("p");
      barisFb.style.margin = "0";
      barisFb.style.overflowWrap = "anywhere";
      barisFb.append(el("span", "redup", "File Browser: "), buatTautan(p.file_browser));
      li.append(barisFb);
    }

    const baris = el("div", "baris-tombol");
    baris.style.marginTop = "4px";
    const btnDetail = el("button", "tbl kecil-tbl", "Detail & panduan");
    btnDetail.type = "button";
    btnDetail.onclick = () => detail(p.nama);
    baris.append(btnDetail);
    if (p.status === "approved" && p.alamat) {
      const aSitus = el("a", "tbl kecil-tbl", "Buka situs ↗");
      aSitus.href = p.alamat;
      aSitus.target = "_blank";
      aSitus.rel = "noopener noreferrer";
      baris.append(aSitus);
    }
    if (p.status === "approved" && p.file_browser) {
      const aFb = el("a", "tbl kecil-tbl", "File Browser ↗");
      aFb.href = p.file_browser;
      aFb.target = "_blank";
      aFb.rel = "noopener noreferrer";
      baris.append(aFb);
    }
    li.append(baris);
    return li;
  }

  async function detail(nama) {
    if (!Akun.sudahWarga()) { tampilAjakanMasuk(); return; }
    Panel.buka("Proyekku", [el("p", "redup", "Memuat detail proyek…")], [{teks: "← Kembali", aksi: buka}, {teks: "Tutup"}]);
    let p;
    try {
      p = await Akun.ambil("/api/proyekku/" + encodeURIComponent(nama));
    } catch (err) {
      if (err.status === 401) { tampilAjakanMasuk(); return; }
      const msg = err instanceof TypeError
        ? "Server CodeIn News sedang tidak bisa dihubungi. Coba lagi sebentar, ya."
        : (err.message || "Detail proyek tidak bisa dimuat.");
      Panel.buka("Proyekku", [el("p", "pesan", msg)], [{teks: "← Kembali", aksi: buka}, {teks: "Tutup"}]);
      return;
    }

    const isi = [];
    const sub = el("p", "redup", `${p.nama}.${KOTA.domain} · ${teksPaket(p)}`);
    sub.style.overflowWrap = "anywhere";
    isi.push(sub, kotakStatus(p));

    if (p.deskripsi) {
      const d = el("p", "proyek-desk", p.deskripsi);
      isi.push(d);
    }

    if (p.status === "approved") {
      const info = el("div", "gi-kartu");
      info.style.marginBottom = "10px";
      info.style.overflowWrap = "anywhere";
      info.append(el("b", null, "Alamat & cara pakai akses"));
      if (p.alamat) {
        const pAlamat = el("p");
        pAlamat.append(el("span", "redup", "Alamat proyek: "), buatTautan(p.alamat));
        info.append(pAlamat);
      }
      if (p.tipe === "full" && p.file_browser) {
        const pFb = el("p");
        pFb.append(el("span", "redup", "Alamat File Browser: "), buatTautan(p.file_browser));
        info.append(pFb);
        info.append(el("p", "redup", "Masuk ke File Browser memakai pengguna dan sandi yang dikirim admin lewat WhatsApp atau email. Sandi tidak ditampilkan di panel ini."));
      } else if (p.tipe === "statis") {
        const pUnggah = el("p");
        pUnggah.append(el("span", "redup", "Halaman unggah zip: "), buatTautan(`https://rumah.${KOTA.domain}`, `rumah.${KOTA.domain}`));
        info.append(pUnggah);
        info.append(el("p", "redup", "Masukkan kunci upload yang dikirim admin lewat WhatsApp atau email. Kunci upload tidak ditampilkan di panel ini."));
      }
      if (p.server && typeof p.server.disk_mb === "number") {
        info.append(el("p", "redup", `Status server: ${p.server.status || "-"} · disk terpakai ${p.server.disk_mb} dari ${p.server.disk_maks_mb} MB.`));
      }
      isi.push(info);
    }

    // Panduan menetap dari KOTA.panduanHosting (satu sumber dengan pesan WhatsApp server)
    if (p.tipe === "full") {
      isi.push(blokPanduanFull(p.runtime, p.db));
    } else if (p.tipe === "statis") {
      isi.push(blokPanduanStatis());
    } else {
      isi.push(el("p", "redup", "Paket proyek ini sedang ditentukan admin. Sambil menunggu, kamu bisa membaca panduan di bawah:"));
      isi.push(blokPanduanStatis(), blokPanduanFull(null, null));
    }

    const tombol = [{teks: "← Kembali ke Proyekku", aksi: buka}];
    if (p.status === "approved" && p.alamat) tombol.push({teks: "Buka situs ↗", utama: true, href: p.alamat});
    if (p.status === "approved" && p.file_browser) tombol.push({teks: "File Browser ↗", href: p.file_browser});
    tombol.push({teks: "Tutup"});
    Panel.buka(`Proyekku · ${p.judul || p.nama}`, isi, tombol);
  }

  function tampilAjakanMasuk() {
    if (typeof Akun !== "undefined" && Akun.keadaan() === "mati") {
      Panel.buka("Proyekku", [
        el("p", null, "Panel Proyekku menampilkan status pengajuan hosting dan panduan proyek milikmu."),
        el("p", "redup", "Login warga sedang disiapkan. Sambil menunggu, kamu tetap bisa membaca panduan hosting."),
      ], [{teks: "Panduan hosting", utama: true, aksi: panduan}, {teks: "Tutup"}]);
      return;
    }
    Panel.buka("Proyekku", [
      el("p", null, "Yuk masuk dulu dengan akun Google untuk melihat daftar proyek, status pengajuan, dan panduan hosting milikmu."),
      el("p", "redup", "Gratis dan cukup sekali. Email akunmu hanya terlihat oleh admin CodeIn."),
    ], [
      {teks: "Masuk dengan Google", utama: true, aksi: () => Akun.pastikan("Buka Proyekku", buka)},
      {teks: "Panduan hosting", aksi: panduan},
      {teks: "Tutup"},
    ]);
  }

  async function buka() {
    if (typeof Akun === "undefined" || !Akun.sudahWarga()) {
      if (typeof Akun !== "undefined" && Akun.keadaan() === "memuat") {
        Panel.buka("Proyekku", [el("p", "redup", "Memeriksa akun…")], [{teks: "Tutup"}]);
        await Akun.tunggu();
        if (!Akun.sudahWarga()) { tampilAjakanMasuk(); return; }
      } else {
        tampilAjakanMasuk();
        return;
      }
    }
    Panel.buka("Proyekku", [el("p", "redup", "Memuat daftar proyekmu…")], [{teks: "Tutup"}]);
    let data;
    try {
      data = await Akun.ambil("/api/proyekku");
    } catch (err) {
      if (err.status === 401) { tampilAjakanMasuk(); return; }
      const msg = err instanceof TypeError
        ? "Server CodeIn News sedang tidak bisa dihubungi. Coba lagi sebentar, ya."
        : (err.message || "Daftar proyek belum bisa dimuat.");
      Panel.buka("Proyekku", [el("p", "pesan", msg)], [
        {teks: "Coba lagi", utama: true, aksi: buka},
        {teks: "Panduan hosting", aksi: panduan},
        {teks: "Tutup"},
      ]);
      return;
    }

    const daftar = Array.isArray(data && data.proyek) ? data.proyek : [];
    const isi = [];
    if (!daftar.length) {
      isi.push(
        el("p", null, "Kamu belum punya pengajuan proyek hosting."),
        el("p", "redup", `Anggota CodeIn bisa menghosting situs statis atau aplikasi backend gratis di namaproyek.${KOTA.domain}.`)
      );
    } else {
      isi.push(el("p", "redup", `${daftar.length} proyek/pengajuan milikmu. Sandi dan kunci upload tetap dikirim admin lewat WhatsApp atau email, tidak ditampilkan di sini.`));
      const ul = el("ul", "galeri");
      for (const p of daftar) ul.append(kartuRingkas(p));
      isi.push(ul);
    }

    const tombol = [];
    if (typeof RumahProyek !== "undefined" && RumahProyek.formulir) {
      tombol.push({teks: "Daftar hosting proyek", utama: !daftar.length, aksi: () => RumahProyek.formulir()});
    }
    tombol.push({teks: "Panduan hosting", aksi: panduan}, {teks: "Tutup"});
    Panel.buka("Proyekku", isi, tombol);
  }

  return {buka, detail, panduan};
})();

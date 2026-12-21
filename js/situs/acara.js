/* CodeIn · halaman Acara & Galeri.
   - Jadwal dari /api/acara. Pendaftaran tamu ke /api/acara/<id>/daftar-tamu (sama dengan papan pengumuman di kota;
     server membatasi per IP dan satu nomor per acara). Pendaftaran dari peramban ini diingat di localStorage
     "codein-acara-tamu", kunci yang sama dengan kota, supaya tidak mendaftar dua kali.
   - Album dari /api/galeri-komunitas/album, foto dari /api/galeri-komunitas/<id>/kecil|besar. */
(() => {
  const {el, ambil, kirim, memuat, kosong, galat, selesai, tglPanjang, foto} = Situs;
  const $ = id => document.getElementById(id);
  const hariIni = new Date().toLocaleDateString("sv-SE", {timeZone: "Asia/Jakarta"});
  let tamu = {};
  try { tamu = JSON.parse(localStorage.getItem("codein-acara-tamu") || "{}") || {}; } catch (e) { tamu = {}; }
  const simpanTamu = () => { try { localStorage.setItem("codein-acara-tamu", JSON.stringify(tamu)); } catch (e) { /* mode privat */ } };
  let acaraDipilih = null, pemicu = null;

  /* ---------- dialog: tutup dengan tombol, Escape (bawaan dialog), atau klik latar; fokus kembali ke pemicunya ---------- */
  for (const d of document.querySelectorAll("dialog")) {
    d.addEventListener("click", e => { if (e.target === d || e.target.closest("[data-tutup]")) d.close(); });
    d.addEventListener("close", () => { if (pemicu) pemicu.focus(); });
  }
  const bukaDialog = (d, dari) => { pemicu = dari; d.showModal(); };

  function kalender(tgl) {
    const t = new Date(tgl + "T00:00:00+07:00"), opsi = {timeZone: "Asia/Jakarta"};
    const k = el("div", "kalender"); k.setAttribute("aria-hidden", "true");
    k.append(el("b", null, t.toLocaleDateString("id-ID", {...opsi, month: "short"})),
      el("span", null, t.toLocaleDateString("id-ID", {...opsi, day: "numeric"})),
      el("small", null, t.toLocaleDateString("id-ID", {...opsi, weekday: "short"})));
    return k;
  }

  function kartu(a, pertama, sudahLewat) {
    const li = el("li"), c = el("article", "kartu-acara" + (pertama ? " pertama" : ""));
    li.id = `acara-${a.id}`;
    const tengah = el("div");
    tengah.append(el("h3", null, a.judul), el("p", "redup", [tglPanjang(a.tanggal), a.jam, a.tempat].filter(Boolean).join(" · ")));
    if (a.ringkas) tengah.append(el("p", null, a.ringkas));
    if (pertama && a.deskripsi && a.deskripsi !== a.ringkas) tengah.append(el("p", null, a.deskripsi));
    const aksi = el("div", "aksi");
    if (!sudahLewat) {
      const kursi = a.kuota ? (a.sisa === 0 ? "Kursi penuh" : `Sisa ${a.sisa} dari ${a.kuota} kursi`) : (a.buka ? "Kursi tidak dibatasi" : "");
      if (kursi) tengah.append(el("p", "kursi", kursi));
      if (tamu[String(a.id)]) {
        aksi.append(el("p", "kursi", `Kamu terdaftar, pendaftar ke-${tamu[String(a.id)]}.`));
      } else if (a.buka) {
        const b = el("button", "tbl" + (pertama ? " utama" : ""), "Daftar acara ini"); b.type = "button";
        b.onclick = () => bukaDaftar(a, b);
        aksi.append(b);
      } else {
        aksi.append(el("p", "redup", "Pendaftaran ditutup"));
      }
    }
    c.append(kalender(a.tanggal), tengah, aksi);
    li.append(c);
    return li;
  }

  async function muatJadwal() {
    const w = $("jadwal");
    memuat(w, "Memuat jadwal acara…");
    try {
      const semua = (await ambil("/api/acara")).acara || [];
      const datang = semua.filter(a => a.tanggal >= hariIni);
      const lewat = semua.filter(a => a.tanggal < hariIni).reverse().slice(0, 6);
      if (!datang.length) {
        const l = el("a", null, "Ikuti @codein_community di Instagram"); l.href = "https://www.instagram.com/codein_community/"; l.rel = "noopener";
        kosong(w, "Belum ada acara terjadwal. Pengumuman acara berikutnya muncul di sini.", l);
      } else {
        const ul = el("ul", "daftar-acara");
        datang.forEach((a, i) => ul.append(kartu(a, i === 0, false)));
        w.replaceChildren(ul); selesai(w);
      }
      $("lewat-wadah").hidden = !lewat.length;
      if (lewat.length) { const ul = el("ul", "daftar-acara"); lewat.forEach(a => ul.append(kartu(a, false, true))); $("lewat").replaceChildren(ul); }
      if (location.hash.startsWith("#acara-")) { const t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
    } catch (e) {
      galat(w, "Jadwal acara belum bisa dimuat karena CodeIn News sedang tidak bisa dihubungi.", muatJadwal);
    }
  }

  function bukaDaftar(a, dari) {
    acaraDipilih = a;
    $("dlg-daftar-judul").textContent = `Daftar ${a.judul}`;
    $("dlg-daftar-kapan").textContent = [tglPanjang(a.tanggal), a.jam, a.tempat].filter(Boolean).join(" · ");
    $("pesan-daftar").textContent = ""; $("pesan-daftar").className = "pesan-form";
    bukaDialog($("dlg-daftar"), dari);
    $("form-daftar").elements.nama.focus();
  }

  $("form-daftar").addEventListener("submit", async e => {
    e.preventDefault();
    const f = e.target.elements, pesan = $("pesan-daftar"), a = acaraDipilih;
    const isi = {nama: f.nama.value.trim(), wa: f.wa.value.trim(), pengalaman: (f.pengalaman.value || ""), catatan: f.catatan.value.trim(), situs: f.situs.value};
    if (isi.nama.length < 2) { pesan.textContent = "Tulis nama lengkapmu dulu."; f.nama.focus(); return; }
    if (!/^(\+?62|0)8[\d\s-]{8,16}$/.test(isi.wa)) { pesan.textContent = "Nomor WhatsApp belum benar. Contoh: 081234567890."; f.wa.focus(); return; }
    if (!isi.pengalaman) { pesan.textContent = "Pilih pengalamanmu dulu."; f.pengalaman[0].focus(); return; }
    const btn = $("btn-kirim-daftar"); btn.disabled = true; btn.textContent = "Mengirim…";
    try {
      const h = await kirim(`/api/acara/${a.id}/daftar-tamu`, isi);
      tamu[String(a.id)] = h.urut; simpanTamu();
      pesan.className = "pesan-form ok";
      pesan.textContent = `Terdaftar, kamu pendaftar ke-${h.urut}${h.kuota ? " dari " + h.kuota : ""}. Admin CodeIn akan menghubungimu lewat WhatsApp.`;
      e.target.reset();
      muatJadwal();
    } catch (er) {
      pesan.className = "pesan-form";
      pesan.textContent = er instanceof TypeError ? "Belum terkirim: CodeIn News sedang tidak bisa dihubungi. Isianmu masih ada." : `Belum terkirim: ${er.message}`;
      if (er.status === 409) muatJadwal();
    } finally {
      btn.disabled = false; btn.textContent = "Kirim pendaftaran";
    }
  });

  /* ---------- galeri ---------- */
  async function muatAlbum() {
    const w = $("album");
    memuat(w, "Memuat album…");
    try {
      const album = (await ambil("/api/galeri-komunitas/album")).filter(a => (a.photos || []).length);
      if (!album.length) { kosong(w, "Belum ada album kegiatan. Foto acara berikutnya akan dipajang di sini."); return; }
      const ul = el("ul", "album-grid");
      for (const a of album) {
        const li = el("li"), b = el("button", "album"); b.type = "button";
        const sampul = el("span", "sampul"), img = el("img");
        img.src = foto(a.cover_foto_id || a.photos[0].id); img.alt = ""; img.loading = "lazy";
        sampul.append(img);
        const teks = el("span", "teks");
        teks.append(el("b", null, a.judul || "Kegiatan CodeIn"), el("span", "redup", [a.tanggal ? tglPanjang(a.tanggal) : "", `${a.photo_count || a.photos.length} foto`].filter(Boolean).join(" · ")));
        b.append(sampul, teks);
        b.onclick = () => bukaAlbum(a, b);
        li.append(b); ul.append(li);
      }
      w.replaceChildren(ul); selesai(w);
    } catch (e) {
      galat(w, "Album belum bisa dimuat karena CodeIn News sedang tidak bisa dihubungi.", muatAlbum);
    }
  }

  function bukaAlbum(a, dari) {
    $("dlg-album-judul").textContent = a.judul || "Kegiatan CodeIn";
    const isi = $("dlg-album-isi");
    isi.replaceChildren(...a.photos.map(f => {
      const l = el("a"); l.href = foto(f.id, "besar"); l.target = "_blank"; l.rel = "noopener";
      l.setAttribute("aria-label", `${f.judul || "Foto"}, buka ukuran besar di tab baru`);
      const img = el("img"); img.src = foto(f.id); img.alt = f.judul || ""; img.loading = "lazy";
      l.append(img); return l;
    }));
    bukaDialog($("dlg-album"), dari);
  }

  muatJadwal(); muatAlbum();
})();

/* CodeIn · isi hidup beranda. Semuanya dari API publik CodeIn News; kalau datanya tidak ada, bagian itu jujur bilang kosong.
   - /api/kota/ramai    jumlah orang di kota sekarang (null = layanan obrolan mati)
   - /api/cuaca         cuaca Bengkulu, juga menurunkan hujan di kota hidup
   - /api/kota/menara   status server
   - /api/rumah         proyek anggota yang tayang
   - /api/clusters      kabar paling ramai 24 jam terakhir
   - /api/kota/warta    ringkasan kegiatan warga dan acara
   - /api/acara         acara terdekat
   - /api/galeri-komunitas/album  foto kegiatan terbaru */
(() => {
  const {el, ambil, memuat, kosong, galat, selesai, tglPanjang, foto, kalender, DOMAIN} = Situs;
  const $ = id => document.getElementById(id);
  const NEWS = "https://news.codeinhub.my.id/";
  const tautan = (teks, href, kelas) => { const a = el("a", kelas, teks); a.href = href; return a; };

  function jam() {
    const h = KotaHidup.jamWib(), t = `${String(Math.floor(h)).padStart(2, "0")}.${String(Math.floor(h % 1 * 60)).padStart(2, "0")}`;
    $("st-jam").textContent = `${t} WIB`; $("jam-besar").textContent = t;
  }

  async function ramai() {
    let teks = "Belum terbaca";
    try {
      const d = await ambil("/api/kota/ramai", 6000);
      if (typeof d.orang === "number") teks = d.orang === 0 ? "Lagi sepi" : `${d.orang} sedang jalan-jalan`;
    } catch (e) { /* tetap "Belum terbaca" */ }
    $("st-ramai").textContent = teks;
  }

  async function cuaca() {
    let teks = "Belum terbaca";
    try {
      const d = await ambil("/api/cuaca", 6000);
      if (d && d.teks && Number.isFinite(d.suhu)) { teks = `${d.teks}, ${Math.round(d.suhu)}°C`; KotaHidup.aturCuaca(d.intensitas); }
    } catch (e) { /* tetap "Belum terbaca" */ }
    $("st-cuaca").textContent = teks;
  }

  async function menara() {
    try {
      const d = await ambil("/api/kota/menara", 8000);
      if (d && typeof d.sehat === "boolean") $("status-server").textContent = d.sehat
        ? "Menara ini juga papan status server CodeIn. Sekarang semua layanannya normal."
        : `Menara ini juga papan status server CodeIn. Sekarang ${d.normal} dari ${d.jumlah} pemeriksaannya normal.`;
    } catch (e) { /* kalimat bawaannya tetap benar */ }
  }

  async function proyek() {
    const w = $("proyek-tayang");
    memuat(w, "Memuat proyek yang tayang…");
    try {
      const d = await ambil("/api/rumah"), daftar = (Array.isArray(d) ? d : []).filter(p => p && p.nama);
      if (!daftar.length) { kosong(w, "Belum ada proyek yang tayang. Yang pertama bisa jadi punyamu."); return; }
      daftar.sort((a, b) => (b.minggu_ini - a.minggu_ini) || (b.apresiasi_count || 0) - (a.apresiasi_count || 0));
      const ul = el("ul", "proyek-tayang");
      for (const p of daftar.slice(0, 4)) {
        const li = el("li"), a = tautan(null, `/hosting/${encodeURIComponent(p.nama)}`);
        a.append(el("b", null, p.judul || p.nama), el("span", null, p.domain || `${p.nama}.${DOMAIN}`));
        li.append(a); ul.append(li);
      }
      w.replaceChildren(ul);
      if (daftar.length > 4) w.append(el("p", "redup", `Dan ${daftar.length - 4} proyek lain di direktori.`));
      selesai(w);
    } catch (e) { galat(w, "Daftar proyek belum bisa dimuat karena CodeIn News sedang tidak bisa dihubungi.", proyek); }
  }

  async function kabar() {
    const w = $("kabar-ramai");
    memuat(w, "Memuat kabar…");
    try {
      const d = (await ambil("/api/clusters?hours=24&top=3")) || [];
      const daftar = (Array.isArray(d) ? d : []).filter(k => k && k.title).slice(0, 3);
      if (!daftar.length) { kosong(w, "Belum ada kabar yang ramai dalam 24 jam terakhir."); return; }
      const ol = el("ol", "kabar-ramai");
      for (const k of daftar) {
        const li = el("li");
        li.append(el("b", null, k.title), el("span", null, [k.category, k.item_count > 1 ? `${k.item_count} berita` : ""].filter(Boolean).join(" · ")));
        ol.append(li);
      }
      w.replaceChildren(ol); selesai(w);
    } catch (e) { galat(w, "Kabarnya belum bisa dimuat.", kabar); }
  }

  async function warta() {
    const w = $("warta");
    memuat(w, "Memuat warta kota…");
    try {
      const d = await ambil("/api/kota/warta"), butir = (d.butir || d.warta || []).filter(b => b && b.teks);
      if (!butir.length) { kosong(w, "Belum ada warta kota hari ini."); return; }
      const ul = el("ul", "warta-kota");
      for (const b of butir) { const li = el("li"); li.append(el("b", null, b.judul), document.createTextNode(b.teks)); ul.append(li); }
      w.replaceChildren(ul); selesai(w);
    } catch (e) { galat(w, "Warta kota belum bisa dimuat.", warta); }
  }

  async function acaraDekat() {
    const w = $("acara-dekat");
    memuat(w, "Memuat acara…");
    try {
      const daftar = (await ambil("/api/acara")).acara || [];
      const hariIni = new Date().toLocaleDateString("sv-SE", {timeZone: "Asia/Jakarta"});
      const a = daftar.find(x => x.buka && x.tanggal >= hariIni) || daftar.find(x => x.tanggal >= hariIni);
      if (!a) {
        kosong(w, "Belum ada acara terjadwal. Pengumuman berikutnya muncul di sini dan di Instagram @codein_community.", tautan("Lihat acara sebelumnya", "/acara"));
        return;
      }
      const kotak = el("article", "acara-kartu"), isi = el("div");
      isi.append(el("h3", null, a.judul), el("p", null, [tglPanjang(a.tanggal), a.jam].filter(Boolean).join(", ")));
      if (a.tempat) isi.append(el("p", "redup", a.tempat));
      isi.append(el("p", "kursi", a.kuota ? (a.sisa === 0 ? "Kursi sudah penuh" : `Sisa ${a.sisa} dari ${a.kuota} kursi`) : (a.buka ? "Pendaftaran terbuka" : "Pendaftaran ditutup")),
        tautan(a.buka ? "Daftar acara ini" : "Lihat detail acara", `/acara#acara-${a.id}`, "tbl utama"));
      kotak.append(kalender(a.tanggal), isi);
      w.replaceChildren(kotak); selesai(w);
    } catch (e) { galat(w, "Jadwal acara belum bisa dimuat karena CodeIn News sedang tidak bisa dihubungi.", acaraDekat); }
  }

  async function fotoTerbaru() {
    const w = $("foto-terbaru");
    try {
      const album = await ambil("/api/galeri-komunitas/album");
      const semua = (Array.isArray(album) ? album : []).flatMap(a => (a.photos || []).map(f => ({...f, album: a.judul})));
      semua.sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)) || b.id - a.id);
      if (!semua.length) { w.replaceChildren(); return; }         // tidak ada foto: cukup tautan ke album, tanpa kotak kosong
      const strip = el("div", "foto-strip");
      for (const f of semua.slice(0, 3)) {
        const a = tautan(null, "/acara#galeri"), img = el("img");
        img.src = foto(f.id); img.alt = f.judul || `Foto kegiatan ${f.album || "CodeIn"}`; img.loading = "lazy";
        img.width = f.lebar || 400; img.height = f.tinggi || 300;
        a.append(img); strip.append(a);
      }
      w.replaceChildren(strip); selesai(w);
    } catch (e) { galat(w, "Foto kegiatan belum bisa dimuat.", fotoTerbaru); }
  }

  jam(); setInterval(jam, 15000);
  ramai(); setInterval(() => { if (!document.hidden) ramai(); }, 60000);
  cuaca(); menara(); proyek(); kabar(); warta(); acaraDekat(); fotoTerbaru();
})();

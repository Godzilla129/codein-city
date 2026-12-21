/* CodeIn · Beranda. Semua isi dinamis dari API publik CodeIn News; kalau tidak ada data, bagian itu jujur bilang kosong.
   - /api/kota/ramai   jumlah orang di kota sekarang (null = layanan obrolan mati: keterangannya disembunyikan)
   - /api/cuaca        cuaca Bengkulu sekarang untuk papan diorama
   - /api/rumah        jumlah proyek tayang (hanya angka sungguhan)
   - /api/acara        acara terdekat yang masih buka
   - /api/kota/warta   tiga butir warta kota dari data kemarin
   - /api/galeri-komunitas/album  foto kegiatan terbaru */
(() => {
  const {el, ambil, memuat, kosong, galat, selesai, tglPanjang, foto, kalender} = Situs;
  const $ = id => document.getElementById(id);

  // pratinjau kota siang atau malam sesuai jam WIB (sama dengan gerbang kota)
  const jamWib = Number(new Intl.DateTimeFormat("en-GB", {timeZone: "Asia/Jakarta", hour: "numeric", hour12: false}).format(new Date()));
  if (jamWib < 6 || jamWib >= 18) {
    $("pratinjau").src = "/assets/pratinjau-kota-malam.png";
    $("pratinjau").alt = "Alun-alun CodeIn City di malam hari, lampu jalan menyala di sekitar menara jam.";
  }

  async function ramai() {
    try {
      const d = await ambil("/api/kota/ramai", 6000);
      if (typeof d.orang === "number") {
        $("ramai-teks").textContent = d.orang === 0 ? "Kota sedang sepi" : `${d.orang} orang di kota sekarang`;
        $("ramai").classList.remove("menunggu");
      }
    } catch (e) { /* layanan ramai tidak wajib */ }
    if ($("ramai").classList.contains("menunggu")) $("ramai").style.visibility = "hidden";   // tetap memegang tempatnya: papan tidak melompat
  }

  // cuaca Bengkulu sekarang (data Open-Meteo lewat CodeIn News); gagal = kalimat bawaan tetap tampil
  async function cuaca() {
    try {
      const d = await ambil("/api/cuaca", 6000);
      if (d && d.teks && Number.isFinite(d.suhu)) $("cuaca-sapa").textContent = `Bengkulu sekarang ${String(d.teks).toLowerCase()}, ${Math.round(d.suhu)}°C. Cuaca di kota ikut berubah.`;
    } catch (e) { /* biarkan kalimat bawaan */ }
  }

  async function jumlahProyek() {
    try {
      const d = await ambil("/api/rumah", 8000);
      const n = Array.isArray(d) ? d.length : (d.proyek || []).length;
      if (n > 0) $("jumlah-proyek").textContent = `Lihat ${n} proyek yang sudah tayang`;
    } catch (e) { /* teks bawaan tetap benar tanpa angka */ }
  }

  async function acaraDekat() {
    const w = $("acara-dekat");
    memuat(w, "Memuat acara…");
    try {
      const daftar = (await ambil("/api/acara")).acara || [];
      const hariIni = new Date().toLocaleDateString("sv-SE", {timeZone: "Asia/Jakarta"});
      const a = daftar.find(x => x.buka && x.tanggal >= hariIni) || daftar.find(x => x.tanggal >= hariIni);
      if (!a) {
        const l = el("a", null, "Lihat acara sebelumnya dan foto kegiatan"); l.href = "/acara";
        kosong(w, "Belum ada acara terjadwal. Pengumuman acara berikutnya muncul di sini dan di Instagram @codein_community.", l);
        return;
      }
      const kotak = el("article", "acara-dekat");
      kotak.append(kalender(a.tanggal), el("p", "tgl", [tglPanjang(a.tanggal), a.jam].filter(Boolean).join(", ")), el("h3", null, a.judul));
      if (a.ringkas) kotak.append(el("p", null, a.ringkas));
      if (a.tempat) kotak.append(el("p", "redup", a.tempat));
      const kursi = a.kuota ? (a.sisa === 0 ? "Kursi sudah penuh" : `Sisa ${a.sisa} dari ${a.kuota} kursi`) : (a.buka ? "Pendaftaran terbuka" : "Pendaftaran ditutup");
      kotak.append(el("p", "kursi", kursi));
      const l = el("a", "tbl utama", a.buka ? "Daftar acara ini" : "Lihat detail acara"); l.href = `/acara#acara-${a.id}`;
      kotak.append(l);
      w.replaceChildren(kotak); selesai(w);
    } catch (e) {
      galat(w, "Jadwal acara belum bisa dimuat karena CodeIn News sedang tidak bisa dihubungi.", acaraDekat);
    }
  }

  async function warta() {
    const w = $("warta");
    memuat(w, "Memuat warta kota…");
    try {
      const d = await ambil("/api/kota/warta");
      const butir = (d.butir || d.warta || []).filter(b => b && b.teks);
      if (!butir.length) { kosong(w, "Belum ada warta kota hari ini."); return; }
      const ul = el("ul", "warta");
      for (const b of butir) { const li = el("li"); li.append(el("b", null, b.judul + ": "), document.createTextNode(b.teks)); ul.append(li); }
      w.replaceChildren(ul); selesai(w);
    } catch (e) {
      galat(w, "Warta kota belum bisa dimuat.", warta);
    }
  }

  async function fotoTerbaru() {
    const w = $("foto-terbaru");
    memuat(w, "Memuat foto…");
    try {
      const album = await ambil("/api/galeri-komunitas/album");
      const semua = (Array.isArray(album) ? album : []).flatMap(a => (a.photos || []).map(f => ({...f, album: a.judul})));
      semua.sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)) || b.id - a.id);
      const tiga = semua.slice(0, 3);
      if (!tiga.length) { kosong(w, "Foto kegiatan akan muncul di sini setelah acara berikutnya."); return; }
      const strip = el("div", "foto-strip");
      for (const f of tiga) {
        const a = el("a"); a.href = "/acara#galeri";
        const img = el("img"); img.src = foto(f.id); img.alt = f.judul || `Foto kegiatan ${f.album || "CodeIn"}`; img.loading = "lazy";
        img.width = f.lebar || 400; img.height = f.tinggi || 300;
        a.append(img); strip.append(a);
      }
      w.replaceChildren(strip); selesai(w);
    } catch (e) {
      galat(w, "Foto kegiatan belum bisa dimuat.", fotoTerbaru);
    }
  }

  ramai(); cuaca(); jumlahProyek(); acaraDekat(); warta(); fotoTerbaru();
})();

/* CodeIn City · Galeri Komunitas: ruang pamer foto kegiatan CodeIn per album dari CodeIn News.
     GET /api/galeri-komunitas/album            -> [{id, judul, tanggal, room_number, visible_in_city, photo_count, photos:[...]}]
     GET /api/galeri-komunitas                  -> cadangan bila endpoint album belum aktif
     GET /api/galeri-komunitas/<id>/kecil|besar -> JPEG (sudah tanpa metadata)
   Tiap album yang tampak di kota menempati satu ruang (Ruang 01 paling dekat pintu masuk, terbaru dulu).
   Album yang disembunyikan tidak ditampilkan. Gambar diambil lewat fetch lalu ditampilkan dari blob (sesuai CSP kota). */

const Komunitas = (() => {
  const lokal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const API = ((lokal && new URLSearchParams(location.search).get("api")) || KOTA.news).replace(/\/+$/, "");
  let albums = [], foto = [], keadaan = "memuat", terakhir = 0;
  const bingkai = new Map();            // nomor bingkai (1..8) -> elemen papan foto
  const plakat = new Map();             // nomor ruang (1..4) -> elemen papan plakat album
  const gambar = new Map();             // "id/ukuran" -> Promise<objectURL>

  const rapikanFoto = d => Array.isArray(d) ? d.filter(f => f && Number.isInteger(f.id) && /^\d{4}-\d{2}-\d{2}$/.test(f.tanggal || ""))
    .map(f => ({id: f.id, judul: String(f.judul || "").slice(0, 90), tanggal: f.tanggal, lebar: +f.lebar || 4, tinggi: +f.tinggi || 3})) : [];

  const rapikanAlbum = d => Array.isArray(d)
    ? d.filter(a => a && Number.isInteger(a.id) && a.visible_in_city !== false)
      .map((a, idx) => {
        const daftarFoto = rapikanFoto(a.photos);
        return {
          id: a.id,
          judul: String(a.judul || "Album kegiatan").slice(0, 90),
          tanggal: /^\d{4}-\d{2}-\d{2}$/.test(a.tanggal || "") ? a.tanggal : "",
          ruang: Number.isInteger(a.room_number) && a.room_number > 0 ? a.room_number : idx + 1,
          coverId: Number.isInteger(a.cover_foto_id) ? a.cover_foto_id : (daftarFoto[0] ? daftarFoto[0].id : null),
          fotos: daftarFoto,
        };
      })
    : [];

  function susunUlangFoto() {
    foto = [];
    for (const a of albums) {
      for (const f of a.fotos) foto.push(f);
    }
  }

  async function muat() {
    terakhir = Date.now();
    try {
      const r = await fetch(API + "/api/galeri-komunitas/album", {headers: {Accept: "application/json"}});
      if (r.ok) {
        albums = rapikanAlbum(await r.json());
        susunUlangFoto();
        keadaan = "siap";
      } else if (r.status === 404) {
        // Cadangan otomatis bila server CodeIn News masih memakai versi sebelum v41
        const rf = await fetch(API + "/api/galeri-komunitas", {headers: {Accept: "application/json"}});
        if (!rf.ok) throw new Error(rf.status);
        const daftar = rapikanFoto(await rf.json());
        albums = daftar.length ? [{id: 0, judul: "Galeri Komunitas", tanggal: "", ruang: 1, coverId: daftar[0].id, fotos: daftar}] : [];
        foto = daftar;
        keadaan = "siap";
      } else {
        throw new Error(r.status);
      }
    } catch (e) {
      if (keadaan !== "siap") keadaan = "gagal";
    }
    plakat.forEach((e, n) => gambarPlakat(e, n));
    bingkai.forEach((e, n) => gambarBingkai(e, n));
  }

  function url(f, ukuran) {
    const k = f.id + "/" + ukuran;
    if (!gambar.has(k)) gambar.set(k, fetch(`${API}/api/galeri-komunitas/${f.id}/${ukuran}`)
      .then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); })
      .then(b => URL.createObjectURL(b))
      .catch(e => { gambar.delete(k); throw e; }));
    return gambar.get(k);
  }
  function pasangGambar(img, f, ukuran) {
    img.alt = f.judul || "Foto kegiatan CodeIn";
    url(f, ukuran).then(u => { img.src = u; }).catch(() => { img.replaceWith(el("span", "foto-gagal", "Foto belum bisa dimuat.")); });
  }
  const tanggalTeks = t => t ? new Date(t + "T00:00:00+07:00").toLocaleDateString("id-ID", {day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta"}) : "Arsip sebelumnya";
  const nomorRuang = n => "Ruang " + String(n).padStart(2, "0");

  /* ---------- papan plakat ruang & foto di dinding ---------- */
  function gambarPlakat(e, n) {
    const a = albums[n - 1];
    if (!a) {
      e.classList.add("kosong");
      e.replaceChildren(
        el("span", "ruang-no", nomorRuang(n)),
        el("span", "pw-catatan", keadaan === "memuat" ? "Memuat…" : keadaan === "gagal" ? "Belum terjangkau" : "Menunggu album")
      );
      return;
    }
    e.classList.remove("kosong");
    e.replaceChildren(
      el("span", "ruang-no", nomorRuang(a.ruang)),
      el("b", "ruang-judul", a.judul),
      el("span", "ruang-jml", `${a.fotos.length} foto`)
    );
  }

  function buatPlakat(b) {
    const e = el("div", "pw ruang-album");
    e.style.setProperty("--pw", b.w); e.style.setProperty("--ph", b.h);
    plakat.set(b.urutan, e);
    gambarPlakat(e, b.urutan);
    if (Date.now() - terakhir > 60000) muat();
    return e;
  }

  function fotoUntukBingkai(n) {
    const ruangIdx = Math.floor((n - 1) / 2);
    const slotIdx = (n - 1) % 2;
    const a = albums[ruangIdx];
    return a ? {albumIdx: ruangIdx, album: a, fotoIdx: slotIdx, foto: a.fotos[slotIdx] || null} : {albumIdx: ruangIdx, album: null, fotoIdx: slotIdx, foto: null};
  }

  function gambarBingkai(e, n) {
    const info = fotoUntukBingkai(n);
    const f = info.foto;
    if (!f) {
      e.classList.add("kosong");
      e.replaceChildren(el("span", "pw-catatan", keadaan === "memuat" ? "Memuat foto…"
        : keadaan === "gagal" ? "Galeri belum bisa dihubungi."
        : info.album ? "Belum ada foto di bingkai ini." : "Ruang ini menunggu album kegiatan berikutnya."));
      return;
    }
    e.classList.remove("kosong");
    const img = el("img"); pasangGambar(img, f, "kecil");
    e.replaceChildren(img, el("span", "foto-cap", f.judul || tanggalTeks(f.tanggal)));
  }

  function buat(b) {
    const e = el("div", "pw foto");
    e.style.setProperty("--pw", b.w); e.style.setProperty("--ph", b.h);
    bingkai.set(b.urutan, e);
    gambarBingkai(e, b.urutan);
    if (Date.now() - terakhir > 60000) muat();
    return e;
  }
  function bersih() { bingkai.clear(); plakat.clear(); }

  /* ---------- dialog: satu foto besar, isi satu ruang album, dan katalog semua ruang ---------- */
  function lihatDalamAlbum(albumIdx, fotoIdx) {
    const a = albums[albumIdx];
    if (!a || !a.fotos.length) { bukaRuang(albumIdx); return; }
    const f = a.fotos[fotoIdx];
    if (!f) { bukaRuang(albumIdx); return; }
    const img = el("img", "foto-besar"); img.width = f.lebar; img.height = f.tinggi;
    pasangGambar(img, f, "besar");
    const isi = [img, el("p", "redup", `${nomorRuang(a.ruang)} · ${a.judul} · ${tanggalTeks(f.tanggal)} · foto ${fotoIdx + 1} dari ${a.fotos.length}`)];
    const tombol = [];
    if (fotoIdx > 0) tombol.push({teks: "Sebelumnya", aksi: () => lihatDalamAlbum(albumIdx, fotoIdx - 1)});
    if (fotoIdx < a.fotos.length - 1) tombol.push({teks: "Berikutnya", utama: true, aksi: () => lihatDalamAlbum(albumIdx, fotoIdx + 1)});
    tombol.push({teks: nomorRuang(a.ruang), aksi: () => bukaRuang(albumIdx)}, {teks: "Semua ruang", aksi: album}, {teks: "Tutup"});
    Panel.buka(f.judul || a.judul, isi, tombol);
  }

  function lihatBingkai(n) {
    const info = fotoUntukBingkai(n);
    if (info.foto) { lihatDalamAlbum(info.albumIdx, info.fotoIdx); return; }
    if (info.album) { bukaRuang(info.albumIdx); return; }
    album();
  }

  // Tetap pertahankan Komunitas.lihat(i) untuk kartu foto terbaru di Gerbang CodeIn (js/gerbang.js)
  function lihat(i) {
    const f = foto[i];
    if (!f) { album(); return; }
    for (let ai = 0; ai < albums.length; ai++) {
      const fi = albums[ai].fotos.findIndex(x => x.id === f.id);
      if (fi >= 0) { lihatDalamAlbum(ai, fi); return; }
    }
    album();
  }

  function bukaRuang(albumIdx) {
    const a = albums[albumIdx];
    if (!a) { album(); return; }
    const judul = `${nomorRuang(a.ruang)} · ${a.judul}`;
    const ket = el("p", "redup", `${tanggalTeks(a.tanggal)} · ${a.fotos.length} foto kegiatan.`);
    if (!a.fotos.length) {
      Panel.buka(judul, [ket, el("p", null, "Belum ada foto yang diunggah ke album ini.")], [{teks: "Semua ruang", aksi: album}, {teks: "Tutup"}]);
      return;
    }
    const grid = el("div", "album");
    a.fotos.forEach((f, fi) => {
      const b = el("button", "album-foto"); b.type = "button"; b.title = f.judul || tanggalTeks(f.tanggal);
      const img = el("img"); img.width = 160; img.height = Math.round(160 * f.tinggi / f.lebar);
      pasangGambar(img, f, "kecil");
      b.append(img, el("span", null, f.judul || tanggalTeks(f.tanggal)));
      b.onclick = () => lihatDalamAlbum(albumIdx, fi);
      grid.append(b);
    });
    const tombol = [];
    if (albumIdx > 0) tombol.push({teks: "Ruang sebelumnya", aksi: () => bukaRuang(albumIdx - 1)});
    if (albumIdx < albums.length - 1) tombol.push({teks: "Ruang berikutnya", utama: true, aksi: () => bukaRuang(albumIdx + 1)});
    tombol.push({teks: "Semua ruang", aksi: album}, {teks: "Tutup"});
    Panel.buka(judul, [ket, grid], tombol);
  }

  function album() {
    if (!albums.length) {
      Panel.buka("Ruang Galeri Komunitas", [el("p", null, keadaan === "gagal" ? "Album belum bisa dimuat. Coba lagi sebentar lagi."
        : "Belum ada album foto yang dibuka. Admin CodeIn akan mengunggah foto kegiatan setelah acara berikutnya.")], [{teks: "Tutup"}]);
      if (keadaan !== "memuat") muat();
      return;
    }
    const daftar = el("div", "album-ruang-daftar");
    albums.forEach((a, idx) => {
      const b = el("button", "album-ruang-kartu"); b.type = "button";
      const sampul = el("div", "album-ruang-sampul");
      const fCover = a.fotos.find(x => x.id === a.coverId) || a.fotos[0];
      if (fCover) {
        const img = el("img"); pasangGambar(img, fCover, "kecil");
        sampul.append(img);
      } else {
        sampul.append(el("span", "redup", "Kosong"));
      }
      const meta = el("div", "album-ruang-meta");
      meta.append(
        el("span", "album-ruang-no", nomorRuang(a.ruang)),
        el("b", null, a.judul),
        el("span", "redup", `${tanggalTeks(a.tanggal)} · ${a.fotos.length} foto`)
      );
      b.append(sampul, meta);
      b.onclick = () => bukaRuang(idx);
      daftar.append(b);
    });
    Panel.buka("Ruang Galeri Komunitas", [
      el("p", "redup", `${albums.length} ruang pamer aktif (album terbaru paling dekat pintu masuk). Pilih ruang untuk melihat fotonya.`),
      daftar,
    ], [{teks: "Tutup"}]);
  }

  Kota.saatSiap(({ruang}) => { if (ruang === "komunitas" && Date.now() - terakhir > 60000) muat(); });
  const awal = muat();
  const siap = () => awal.then(() => foto);
  return {buat, buatPlakat, bersih, lihat, lihatBingkai, bukaRuang, album, siap, pasangGambar, jumlah: () => foto.length};
})();

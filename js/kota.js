/* CodeIn City · adegan (Phaser 3). Satu adegan dipakai untuk semua peta: kota, Perumahan CodeIn, interior Markas, Galeri,
   Kantor Redaksi, dan rumah warga (satu peta "rumah" untuk semua rumah; pemiliknya diatur js/perumahan.js).
   Peta dibaca dari assets/maps/<nama>.tmj (dibuat dan diubah dengan Tiled):
     layer ubin  : tanah, jalan, bangunan, hiasan (di bawah karakter), atas (di atas karakter),
                   tabrakan (tidak digambar; setiap ubin di layer ini tidak bisa dilewati)
     layer objek : benda (gambar dari atlas assets/sprites/gedung.png: gedung ikonik dan pohon hutan; titik = pojok kiri bawah,
                   diurutkan menurut tepi bawahnya; properti bingkai/laju = gambar berganti, misalnya bendera berkibar),
                   pintu (kotak interaksi; properti id, aksi, tujuan, ke, penghuni, label_x, label_y, tanpa_label),
                   titik (mulai, lampu, patung, pancuran), papan (kotak papan HTML; properti id, urutan, tiang),
                   rute (garis jalur kendaraan, dipakai lalulintas.js)
   aksi pintu: pindah = buka alamat web, masuk/keluar = ganti peta, panel = buka dialog (tujuan "sapa" = menyapa warga "penghuni").
   Warga dan jadwal hariannya diurus js/warga.js; Eko, Tekno, dan Rina di Kantor Redaksi diurus js/redaksi.js. Titik "patung" punya properti jenis (lihat KOTA.patung).
   Teks nama gedung, nama karakter, balon ucapan, dan isi papan digambar sebagai elemen HTML di atas kanvas supaya tajam. */

const Kota = (() => {
  const T = KOTA.ubin;
  const KOLOM = {kiri: 0, bawah: 1, atas: 2, kanan: 3};          // kolom arah di orang.png (susunan karakter Kenney)
  const ARAH = ["bawah", "kiri", "kanan", "atas"];               // nomor arah yang dikirim lewat jaringan
  const muatDengar = []; let sudahMuat = false;        // kemajuan memuat aset pertama kali (ditampilkan di gerbang)
  const PETA = ["kota", "markas", "galeri", "redaksi", "perumahan", "rumah", "toko", "komunitas", "hutan", "pantai", "toko_alat", "arcade", "gi"];
  const LUAR = ["kota", "perumahan", "hutan", "pantai"];         // peta di luar ruangan: ada langit malam dan lampu jalan
  // assets/sprites/orang.png (tools/gambar_orang.py): tiap karakter 4 kolom arah x 3 baris langkah, k = urutan karakter
  const frame = (k, arah, langkah) => (k * 3 + langkah) * 4 + KOLOM[arah];
  const tenang = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let adegan = null, gameRef = null, pemain = null, profil = null, arah = "bawah", jalan = false, pernahJalan = false, pindah = false, ruang = "kota";
  let pintu = [], papan = [], dekat = null, tempel = [], namaKanvas = [], lapisanMalam = null, cahaya = [], kunang = [], sorotMercusuar = null, faseKini = null, balonSaya = null;
  let langkahJeda = 0, langkahGiliran = 0, dijeda = false;
  const tekan = new Set();          // tombol keyboard yang sedang ditekan
  const saatSiapList = [], tiapBingkaiList = [];      // dipanggil berkas lain (lalulintas.js, ramai.js)

  /* ---------- waktu: siang dan malam mengikuti jam WIB ---------- */
  const JAM_PAKSA = (() => {
    const paksa = new URLSearchParams(location.search).get("jam");       // ?jam=21 untuk mencoba suasana malam
    return (paksa !== null && paksa !== "" && Number.isFinite(+paksa)) ? ((+paksa % 24) + 24) % 24 : null;
  })();
  function jamWIB() {
    if (JAM_PAKSA !== null) return JAM_PAKSA;
    const d = new Date();
    return (d.getUTCHours() + 7 + d.getUTCMinutes() / 60) % 24;
  }
  // pagi, siang, sore, atau malam menurut KOTA.waktu (dipakai jadwal warga dan tulisan di bilah atas)
  function waktu() {
    const h = jamWIB(), urut = KOTA.waktu;
    let kini = urut[urut.length - 1];
    for (const w of urut) if (h >= w.mulai) kini = w;
    return h < urut[0].mulai ? urut[urut.length - 1] : kini;
  }
  // warna langit dan lampu (lebih halus dari pembagian waktu: ada fajar dan senja)
  function fase() {
    const h = jamWIB();
    if (h >= 18.5 || h < 5) return {nama: "Malam", warna: 0x4a55a0, alfa: .8, lampu: true};
    if (h >= 17) return {nama: "Senja", warna: 0xffab7d, alfa: .45, lampu: false};
    if (h < 6.5) return {nama: "Fajar", warna: 0xd9b8e8, alfa: .4, lampu: true};
    return {nama: "Siang", warna: 0xffffff, alfa: 0, lampu: false};
  }
  // cuaca Bengkulu (js/cuaca.js): label ikon & suhu di bilah atas, dan lampu jalan ikut menyala saat mendung atau hujan
  let cuacaKini = {ikon: "", ikonCadangan: "", suhu: null, judul: "", lampu: false, kunang: true};
  function terapkanWaktu() {
    const f = fase(), h = jamWIB(), jj = String(Math.floor(h)).padStart(2, "0"), mm = String(Math.floor(h % 1 * 60)).padStart(2, "0");
    const jamEl = $("jam");
    if (cuacaKini.suhu !== null && cuacaKini.ikon) {
      jamEl.replaceChildren(
        document.createTextNode(`${waktu().nama} · ${jj}.${mm} WIB · `),
        Ikon.el(cuacaKini.ikon, cuacaKini.ikonCadangan || ""),
        document.createTextNode(` ${cuacaKini.suhu}°`)
      );
    } else {
      jamEl.textContent = `${waktu().nama} · ${jj}.${mm} WIB`;
    }
    jamEl.title = cuacaKini.judul;
    document.body.dataset.fase = f.nama;          // dipakai CSS: baliho di luar sedikit meredup saat langit gelap
    const lampu = f.lampu || cuacaKini.lampu, kunci = `${f.nama}|${lampu}|${cuacaKini.kunang}`;
    if (!adegan || !lapisanMalam || faseKini === kunci) return;
    faseKini = kunci;
    lapisanMalam.setFillStyle(f.warna, f.alfa);
    cahaya.forEach(c => c.setVisible(lampu).setAlpha(f.lampu ? .55 : .28));      // siang yang mendung: cahaya lampu lebih lembut
    kunang.forEach(k => k.setVisible(f.nama === "Malam" && cuacaKini.kunang));
    if (sorotMercusuar) sorotMercusuar.setVisible(lampu);
  }
  function aturCuaca(c) { cuacaKini = {...cuacaKini, ...c}; terapkanWaktu(); }
  // Jarak label nama dari puncak kepala harus identik saat cerah maupun hujan (maks <= 12 px layar, tidak dikali zoom)
  const angkatNama = () => 0;
  const JARAK_NAMA_LAYAR = 6; // piksel layar tetap di atas puncak kepala karakter (baik z=2 mobile maupun z=4 desktop)
  // Label nama selalu di atas atap/kanopi/papan dan lapisan malam (Des 2026): label yang terpotong papan BERITA
  // atau tenggelam gelap malam lebih membingungkan daripada label yang mengambang di atas atap.
  const DEPTH_NAMA = 7100;

  function puncakKepala(sprite) {
    return sprite.y - (sprite.displayHeight || T) * (sprite.originY || 0.8) + 2;
  }

  /* ---------- label nama karakter di dalam kanvas Phaser (ikut depth-sort & tertutup tajuk/atap `atas` depth 5000!) ---------- */
  function buatNama(sprite, teks, warna = "#ffffff", jarakLayarFn = null, besar = false) {
    const sc = adegan;
    const res = Math.min(2, Math.max(1, Math.ceil(window.devicePixelRatio || 1)));
    const z = (sc.cameras && sc.cameras.main && sc.cameras.main.zoom) || 2;
    const gap = Math.min(12, Math.max(0, typeof jarakLayarFn === "function" ? jarakLayarFn() : JARAK_NAMA_LAYAR));
    const txt = sc.add.text(sprite.x, puncakKepala(sprite) - gap / z, String(teks || ""), {
      fontFamily: '"IBM Plex Sans Condensed", system-ui, sans-serif',
      fontSize: besar ? "13px" : "12px",
      fontStyle: "600",
      color: warna,
      stroke: "#1b1410",
      strokeThickness: 3,
      padding: {left: 1, right: 1, top: 1, bottom: 1},
    }).setOrigin(0.5, 1).setResolution(res);
    txt.setScale(1 / z).setDepth(DEPTH_NAMA + (sprite.depth || 10) / 1e5);
    const rec = {
      sprite, txt, jarakLayarFn, sembunyi: false,
      setTeks(v) { txt.setText(String(v || "")); },
      setTampil(ya) { rec.sembunyi = !ya; if (txt.active) txt.setVisible(ya && sprite.visible); },
      // Kompatibilitas kecil bagi modul yang menyetel label.elemen.hidden / textContent
      elemen: {
        get hidden() { return rec.sembunyi; },
        set hidden(v) { rec.setTampil(!v); },
        get textContent() { return txt.text; },
        set textContent(v) { rec.setTeks(v); },
      },
    };
    namaKanvas.push(rec);
    return rec;
  }
  function lepasNama(rec) {
    if (!rec) return;
    if (rec.txt && rec.txt.active) rec.txt.destroy();
    namaKanvas = namaKanvas.filter(x => x !== rec);
  }
  function perbaruiNamaKanvas() {
    if (!adegan || !namaKanvas.length) return;
    const cam = adegan.cameras.main, v = cam.worldView, z = cam.zoom || 2, invZ = 1 / z;
    const minX = v.x - 48, maxX = v.right + 48, minY = v.y - 48, maxY = v.bottom + 48;
    const tampil = [];
    for (const r of namaKanvas) {
      if (!r.txt || !r.txt.active || !r.sprite || !r.sprite.active) continue;
      if (r.sembunyi || !r.sprite.visible || !r.txt.text) {
        if (r.txt.visible) r.txt.setVisible(false);
        continue;
      }
      const gapLayar = Math.min(12, Math.max(0, typeof r.jarakLayarFn === "function" ? r.jarakLayarFn() : JARAK_NAMA_LAYAR));
      const wx = r.sprite.x, wy = puncakKepala(r.sprite) - gapLayar * invZ;
      const masuk = wx >= minX && wx <= maxX && wy >= minY && wy <= maxY;
      if (!masuk) {
        if (r.txt.visible) r.txt.setVisible(false);
        continue;
      }
      if (!r.txt.visible) r.txt.setVisible(true);
      const dp = DEPTH_NAMA + r.sprite.depth / 1e5;
      if (r._invZ !== invZ) { r._invZ = invZ; r.txt.setScale(invZ); }
      if (r._dp !== dp) { r._dp = dp; r.txt.setDepth(dp); }
      tampil.push({r, wx, wy, hw: (r.txt.width * invZ) / 2 + 2, h: 13 * invZ});
    }
    // Cegah dua label nama karakter saling bertumpuk di layar
    if (tampil.length > 1) {
      tampil.sort((a, b) => b.wy - a.wy || a.wx - b.wx);
      const dipasang = [];
      for (const it of tampil) {
        let y = it.wy;
        for (let iter = 0; iter < 4; iter++) {
          let bentrok = false;
          for (const p of dipasang) {
            if (Math.abs(it.wx - p.wx) < it.hw + p.hw && Math.abs(y - p.y) < Math.max(it.h, p.h)) {
              y = p.y - Math.max(it.h, p.h);
              bentrok = true;
            }
          }
          if (!bentrok) break;
        }
        it.y = y;
        dipasang.push(it);
        if (it.r._x !== it.wx || it.r._y !== y) { it.r._x = it.wx; it.r._y = y; it.r.txt.setPosition(it.wx, y); }
      }
    } else if (tampil.length === 1) {
      const it = tampil[0];
      if (it.r._x !== it.wx || it.r._y !== it.wy) { it.r._x = it.wx; it.r._y = it.wy; it.r.txt.setPosition(it.wx, it.wy); }
    }
  }

  /* ---------- teks HTML yang menempel pada titik di dunia (viewport culling + jepit tepi + anti-tumpuk) ---------- */
  function tempelkan(elemen, ambilPosisi) {
    $("label").append(elemen);
    const cls = elemen.classList;
    const t = {elemen, ambilPosisi, _tampil: undefined, _w: 0, _h: 0, _teks: "", _sx: NaN, _sy: NaN,
               _papan: cls.contains("papan"), _balon: cls.contains("balon")};
    tempel.push(t);
    return t;
  }
  function lepaskan(t) {
    if (!t) return;
    if (t.txt) { lepasNama(t); return; }
    t.elemen.remove();
    tempel = tempel.filter(x => x !== t);
  }
  function aturPosTempel(t, x, y) {
    if (t._sx === x && t._sy === y) return;
    t._sx = x; t._sy = y;
    t.elemen.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
  }
  function perbaruiTempel() {
    perbaruiNamaKanvas();
    const cam = adegan.cameras.main, v = cam.worldView, z = cam.zoom;
    const viewW = adegan.scale.width, viewH = adegan.scale.height;
    const minX = v.x - 96, maxX = v.right + 96, minY = v.y - 96, maxY = v.bottom + 96;
    const papanAktif = [];
    for (const t of tempel) {
      const [wx, wy] = t.ambilPosisi();
      const masuk = wx >= minX && wx <= maxX && wy >= minY && wy <= maxY;
      if (!masuk) {
        if (t._tampil !== false) { t._tampil = false; t.elemen.style.display = "none"; }
        continue;
      }
      if (t._tampil !== true) { t._tampil = true; t.elemen.style.display = ""; t._sx = NaN; }
      let sx = Math.round((wx - v.x) * z), sy = Math.round((wy - v.y) * z);
      if (t._papan) {
        const teks = t.elemen.textContent;
        if (!t._w || t._teks !== teks) {
          t._w = t.elemen.offsetWidth || 84; t._h = t.elemen.offsetHeight || 22; t._teks = teks;
        }
        const w = t._w, h = t._h;
        // Jepit horizontal & vertikal ringan hanya untuk label yang jangkarnya memang di dalam layar agar tak terpotong tepi viewport
        const dalamLayar = wx >= v.x && wx <= v.right && wy >= v.y && wy <= v.bottom;
        if (dalamLayar) {
          sx = Math.max(Math.ceil(w / 2) + 6, Math.min(viewW - Math.ceil(w / 2) - 6, sx));
          sy = Math.max(h + 62, Math.min(viewH - 8, sy));
        }
        papanAktif.push({t, sx, sy, w, h, syAsal: sy});
      } else if (t._balon) {
        const teks = t.elemen.textContent;
        if (!t._w || t._teks !== teks) { t._w = t.elemen.offsetWidth || 120; t._teks = teks; }
        const w = t._w;
        sx = Math.max(Math.ceil(w / 2) + 8, Math.min(viewW - Math.ceil(w / 2) - 8, sx));
        sy = Math.max(58, Math.min(viewH - 12, sy));
        aturPosTempel(t, sx, sy);
      } else {
        aturPosTempel(t, sx, sy);
      }
    }
    // Anti-tumpuk vertikal ringan antar label bangunan (.papan) yang berdekatan di layar
    if (papanAktif.length > 1) {
      papanAktif.sort((a, b) => b.sy - a.sy || a.sx - b.sx);
      const ditempatkan = [];
      for (const p of papanAktif) {
        let y = p.sy;
        for (let iter = 0; iter < 3; iter++) {
          let kena = false;
          for (const q of ditempatkan) {
            if (Math.abs(p.sx - q.sx) < (p.w + q.w) / 2 + 4 && y > q.y - q.h - 3 && y - p.h < q.y + 3) {
              const geser = q.y - q.h - 4;
              if (p.syAsal - geser <= 24 * z && geser >= p.h + 56) {
                y = geser;
                kena = true;
              }
            }
          }
          if (!kena) break;
        }
        p.y = y;
        ditempatkan.push(p);
        aturPosTempel(p.t, p.sx, Math.round(y));
      }
    } else if (papanAktif.length === 1) {
      const p = papanAktif[0];
      aturPosTempel(p.t, p.sx, p.sy);
    }
  }
  // balon ucapan di atas sebuah sprite; hilang sendiri. Mengembalikan fungsi untuk menghapusnya lebih awal.
  function balon(sprite, teks, lama = 5200) {
    const b = el("div", "balon", teks), t = tempelkan(b, () => {
      const z = (adegan && adegan.cameras && adegan.cameras.main && adegan.cameras.main.zoom) || 2;
      return [sprite.x, puncakKepala(sprite) - 22 / z];
    });
    const waktu = setTimeout(() => lepaskan(t), lama);
    return () => { clearTimeout(waktu); lepaskan(t); };
  }

  // Patung dibuat dari gambar karakter: tiap piksel diganti warna bahan (perunggu atau batu) sesuai terangnya.
  const BAHAN = {perunggu: [[58, 40, 24], [112, 80, 42], [166, 124, 66], [214, 176, 108]],
                 batu: [[64, 62, 70], [112, 110, 118], [162, 160, 166], [214, 212, 216]]};
  function teksturPatung(sc, jenis) {
    const kunci = "patung-" + jenis, cfg = KOTA.patung[jenis] || KOTA.patung.pemula;
    if (sc.textures.exists(kunci)) return kunci;
    const f = frame(cfg.karakter, "bawah", 0);
    const kanvas = sc.textures.createCanvas(kunci, T, T), c = kanvas.getContext();
    c.drawImage(sc.textures.get("orang").getSourceImage(), (f % 4) * T, Math.floor(f / 4) * T, T, T, 0, 0, T, T);
    const d = c.getImageData(0, 0, T, T), tangga = BAHAN[cfg.bahan] || BAHAN.perunggu;
    for (let i = 0; i < d.data.length; i += 4) {
      if (!d.data[i + 3]) continue;
      const terang = (d.data[i] * .3 + d.data[i + 1] * .59 + d.data[i + 2] * .11) / 255, w = tangga[Math.min(3, Math.floor(terang * 4))];
      d.data[i] = w[0]; d.data[i + 1] = w[1]; d.data[i + 2] = w[2];
    }
    c.putImageData(d, 0, 0); kanvas.refresh();
    return kunci;
  }

  // huruf LED 3 x 5 untuk ticker CodeIn News (setiap huruf 15 bit, baris demi baris dari atas)
  const HURUF_LED = {A: "010101111101101", B: "110101110101110", C: "011100100100011", D: "110101101101110", E: "111100110100111",
    F: "111100110100100", G: "011100101101011", H: "101101111101101", I: "111010010010111", J: "001001001101010", K: "101101110101101",
    L: "100100100100111", M: "101111111101101", N: "110101101101101", O: "010101101101010", P: "110101110100100", Q: "010101101110011",
    R: "110101110101101", S: "011100010001110", T: "111010010010010", U: "101101101101111", V: "101101101101010", W: "101101111111101",
    X: "101101010101101", Y: "101101010010010", Z: "111001010100111", "0": "111101101101111", "1": "010110010010111",
    "2": "110001010100111", "3": "110001010001110", "4": "101101111001001", "5": "111100110001110", "6": "011100111101111",
    "7": "111001010010010", "8": "111101111101111", "9": "111101111001110", ",": "000000000010100", ".": "000000000000010",
    "!": "010010010000010", "-": "000000111000000", ":": "000010000010000", "*": "000000010000000", " ": "000000000000000"};
  // tulis teks berulang ke tekstur kanvas (supaya bisa berjalan tanpa putus); mengembalikan lebar satu putaran
  function tulisLED(sc, kunci, teks) {
    const lebar = teks.length * 4;
    if (!sc.textures.exists(kunci)) {
      const kanvas = sc.textures.createCanvas(kunci, lebar + 220, 7), c = kanvas.getContext();
      for (let ulang = 0; ulang * lebar < lebar + 220; ulang++) [...teks].forEach((h, i) => {
        const bit = HURUF_LED[h] || HURUF_LED[" "];
        c.fillStyle = h === "*" ? "#4fc3f7" : "#fcaf5f";
        for (let b = 0; b < 15; b++) if (bit[b] === "1") c.fillRect(ulang * lebar + i * 4 + (b % 3), 1 + Math.floor(b / 3), 1, 1);
      });
      kanvas.refresh();
    }
    return lebar;
  }

  class Adegan extends Phaser.Scene {
    constructor() { super("kota"); }
    init(d) { this.kunciPeta = d && PETA.includes(d.peta) ? d.peta : "kota"; this.dariPintu = (d && d.pintu) || null; this.titikTujuan = (d && d.titik) || null; }

    preload() {
      this.load.on("progress", v => muatDengar.forEach(f => f(v)));
      this.load.once("complete", () => { sudahMuat = true; muatDengar.forEach(f => f(1)); });
      // Lazy-load peta non-aktif: muat HANYA peta awal saat preload!
      const awal = this.kunciPeta || "kota";
      if (!this.cache.tilemap.exists(awal)) this.load.tilemapTiledJSON(awal, `assets/maps/${awal}.tmj?v=${KOTA.versiPeta}`);
      if (typeof Lukisan !== "undefined" && Lukisan.terdaftar(awal)) Lukisan.ambilManifest(awal);
      if (!this.textures.exists("ubin")) {
        this.load.image("ubin", "assets/tiles/urban.png");
        this.load.spritesheet("orang", "assets/sprites/orang.png", {frameWidth: T, frameHeight: T});
        this.load.image("ruang", "assets/tiles/ruang.png");
        this.load.atlas("benda", "assets/sprites/gedung.png", "assets/sprites/gedung.json");
        this.load.spritesheet("hewan", "assets/sprites/hewan.png", {frameWidth: T, frameHeight: T});
        this.load.spritesheet("riak-air", "assets/sprites/riak-air.png", {frameWidth: 16, frameHeight: 8});
        if (Array.isArray(KOTA.warga) && KOTA.warga.some(w => w.tambahan)) {
          this.load.spritesheet("orang-tambahan", "assets/sprites/orang_tambahan.png", {frameWidth: T, frameHeight: T});
        }
      }
    }

    create() {
      // sisa peta sebelumnya (label HTML, label kanvas, papan, tombol aksi) dibuang dulu
      tempel.forEach(t => t.elemen.remove()); tempel = []; namaKanvas = []; Papan.bersih();
      dekat = null; $("aksi").hidden = true; lapisanMalam = null; cahaya = []; kunang = []; sorotMercusuar = null; faseKini = null; balonSaya = null;
      adegan = this; ruang = this.kunciPeta; pindah = false;
      const dalam = !LUAR.includes(ruang);
      document.body.dataset.ruang = ruang;

      const peta = this.make.tilemap({key: ruang});
      this.peta = peta;                    // js/mancing.js membaca petak air dari sini
      const dipanggang = typeof Lukisan !== "undefined" && Lukisan.terdaftar(ruang);
      const ubin = [peta.addTilesetImage("urban", "ubin", T, T, 1, 2), peta.addTilesetImage("ruang", "ruang", T, T, 1, 2)].filter(Boolean);
      ["tanah", "jalan", "bangunan", "hiasan"].forEach((n, i) => {
        if (!peta.getLayer(n)) return;
        const l = peta.createLayer(n, ubin).setDepth(i);
        if (dipanggang) l.setVisible(false);   // lukisan dipanggang menggambar permukaan & lapisan atas 1:1
      });
      if (peta.getLayer("atas")) {
        const la = peta.createLayer("atas", ubin).setDepth(5000);
        if (dipanggang) la.setVisible(false);
      }
      const tabrakan = peta.createLayer("tabrakan", ubin).setVisible(false);
      tabrakan.setCollisionByExclusion([-1]);
      const lebar = peta.widthInPixels, tinggi = peta.heightInPixels;
      this.physics.world.setBounds(0, 0, lebar, tinggi);

      // objek dari peta
      const prop = o => Object.fromEntries((o.properties || []).map(p => [p.name, p.value]));
      const lapis = n => { const l = peta.getObjectLayer(n); return l ? l.objects : []; };
      pintu = lapis("pintu").map(o => {
        const p = prop(o);
        return {id: p.id, nama: o.name, aksi: p.aksi, tujuan: p.tujuan || "", ke: p.ke || "", penghuni: p.penghuni || "",
                kavling: p.kavling || "", kiri: p.kiri || 0, bawah: p.bawah || 0, lahan: p.lahan || "", petak: p.petak ?? null,
                x: o.x, y: o.y, w: o.width, h: o.height,
                lx: p.label_x ?? o.x + o.width / 2, ly: p.label_y ?? o.y - T, tanpaLabel: !!p.tanpa_label};
      });
      papan = lapis("papan").map(o => {
        const p = prop(o);
        return {jenis: o.name, id: p.id || "", urutan: p.urutan || 0, x: o.x, y: o.y, w: o.width, h: o.height, tiang: p.tiang || 0};
      });
      const titik = lapis("titik");
      // benda: gedung ikonik dan pohon. Kedalaman = tepi bawahnya, sama dengan orang, jadi orang bisa lewat di belakangnya.
      for (const o of lapis("benda")) {
        const p = prop(o), g = this.add.image(o.x, o.y, "benda", o.name).setOrigin(0, 1).setDepth(p.datar ? 4 : 10 + o.y + (p.geser || 0));
        if (p.bingkai > 1 && !tenang) {             // gambar bergantian: nama-0, nama-1, ...
          const dasar = o.name.replace(/-\d+$/, "");
          let i = 0;
          this.time.addEvent({delay: p.laju || 400, loop: true, callback: () => { i = (i + 1) % p.bingkai; g.setFrame(`${dasar}-${i}`); }});
        }
      }
      // papan ticker CodeIn News: tulisan LED berjalan yang mengajak masuk (di atas lapisan malam, jadi tetap menyala saat gelap)
      for (const o of titik.filter(o => o.name === "ticker")) {
        const p = prop(o), sapa = {pagi: "SELAMAT PAGI", siang: "SELAMAT SIANG", sore: "SELAMAT SORE", malam: "SELAMAT MALAM"}[waktu().kunci];
        const teks = `${sapa}, WARGA CODEIN CITY! * MAMPIR KE REDAKSI CODEIN NEWS * SAPA EKO, TEKNO, DAN RINA DI MEJANYA * ` +
                     "KABAR EKONOMI, TEKNOLOGI, DAN UMUM TIAP HARI * MASUK LEWAT PINTU KACA DI BAWAH INI * ";
        const kunci = "ticker-" + sapa, w = tulisLED(this, kunci, teks), img = this.add.image(o.x, o.y, kunci).setOrigin(0, 0).setDepth(7004);
        let geser = 0;
        const geserkan = () => { img.setCrop(geser, 0, p.lebar, p.tinggi).setX(o.x - geser); };
        geserkan();
        if (!tenang) this.time.addEvent({delay: 70, loop: true, callback: () => { geser = (geser + 1) % w; geserkan(); }});
      }
      const mulai = titik.find(o => o.name === "mulai") || {x: lebar / 2, y: tinggi / 2};

      // animasi jalan semua karakter (dipakai pemain, warga, dan pengunjung lain)
      for (let k = 0; k < KOTA.lembarOrang; k++) Object.keys(KOLOM).forEach(a => {
        if (!this.anims.exists(`jalan-${k}-${a}`)) this.anims.create({key: `jalan-${k}-${a}`, frameRate: 8, repeat: -1,
          frames: [1, 0, 2, 0].map(l => ({key: "orang", frame: frame(k, a, l)}))});
      });
      if (this.textures.exists("orang-tambahan")) {
        for (let k = 0; k < (KOTA.lembarTambahan || 14); k++) Object.keys(KOLOM).forEach(a => {
          if (!this.anims.exists(`jalan-t-${k}-${a}`)) this.anims.create({key: `jalan-t-${k}-${a}`, frameRate: 8, repeat: -1,
            frames: [1, 0, 2, 0].map(l => ({key: "orang-tambahan", frame: frame(k, a, l)}))});
        });
      }

      // pemain: muncul di titik tujuan (Lihat Peta), di depan pintu yang baru dilewati, posisi terakhir, atau titik mulai
      const kotakPadat = lapis("padat");
      const kenaPadat = (x, y) => kotakPadat.some(o => x + 4 > o.x && x - 4 < o.x + o.width && y + 2.2 > o.y && y - 2.8 < o.y + o.height);
      const asal = this.dariPintu && pintu.find(p => p.id === this.dariPintu);
      let pos = this.titikTujuan ? {x: this.titikTujuan[0], y: this.titikTujuan[1]}
        : (asal ? {x: asal.x + asal.w / 2, y: asal.y + asal.h / 2} : (ruang === "kota" && Profil.muatPosisi()) || mulai);
      if (pos.x < 0 || pos.y < 0 || pos.x > lebar || pos.y > tinggi || tabrakan.getTileAtWorldXY(pos.x, pos.y) || kenaPadat(pos.x, pos.y)) {
        if (asal && !kenaPadat(asal.x + asal.w / 2, asal.y + asal.h + 4)) {
          pos = {x: asal.x + asal.w / 2, y: asal.y + asal.h + 4};
        } else {
          pos = mulai;
        }
      }
      arah = (this.titikTujuan && this.titikTujuan[2]) || (dalam ? "atas" : "bawah");
      pemain = this.physics.add.sprite(pos.x, pos.y, "orang", frame(0, arah, 0)).setOrigin(.5, .8);
      pemain.body.setSize(8, 5).setOffset(4, 10);
      pemain.setCollideWorldBounds(true);
      this.physics.add.collider(pemain, tabrakan);
      // kotak tabrakan kecil di kaki benda (tiang lampu, batang pohon, kaki perabot, dinding gedung): atap dan puncaknya bisa dilewati di belakangnya
      // Buat Zone langsung tanpa memasukkannya ke display list (padat.add tidak menambah ke this.children), sehingga fisika tetap aktif tanpa membebani sortByDepth.
      const padat = this.physics.add.staticGroup();
      for (const o of lapis("padat")) padat.add(new Phaser.GameObjects.Zone(this, o.x + o.width / 2, o.y + o.height / 2, o.width, o.height));
      this.physics.add.collider(pemain, padat);
      this.padat = padat;                  // js/perumahan.js menambah kotak tabrakan rumah warga setelah datanya datang
      this.papanNama = buatNama(pemain, "", "#FFE7A8", null, true);

      // papan HTML (baliho, videotron, pengumuman, papan info). Di luar ruangan papan berdiri di atas dua tiang.
      for (const b of papan) {
        if (!dalam && b.tiang > 0) {
          const bawah = b.y + b.h + b.tiang, g = this.add.graphics().setDepth(10 + bawah - 2);
          const kayu = b.jenis === "pengumuman", gelap = kayu ? 0x5E3F22 : 0x3B2A20, terang = kayu ? 0x9A6B3C : 0x8A7361;
          for (const x of [b.x + 8, b.x + b.w - 12]) {
            g.fillStyle(gelap).fillRect(x, b.y + b.h - 2, 4, b.tiang).fillRect(x - 2, bawah - 3, 8, 3);
            g.fillStyle(terang).fillRect(x + 1, b.y + b.h - 2, 1, b.tiang - 2);
          }
        }
        tempelkan(Papan.buat(b), () => [b.x + b.w / 2, b.y + b.h]);
      }

      // papan nama gedung (zona ladang memakai papan pemilik dinamis dari js/ladang.js)
      for (const p of pintu) {
        if (p.tanpaLabel || p.tujuan === "ladang") continue;
        const kunci = p.tujuan === "kunci";
        const d = el("div", "papan" + (kunci ? " kunci" : "") + (p.aksi === "pindah" || p.aksi === "masuk" ? " utama" : "")
          + (p.tujuan === "rumah" || p.tujuan === "kavling" ? " rumah" : "") + (p.tujuan === "proyek" ? " proyek" : ""), (kunci ? "🔒 " : "") + p.nama);
        p.labelEl = d;                       // rumah proyek mengganti tulisannya setelah data dari CodeIn News datang
        tempelkan(d, () => [p.lx, p.ly]);
      }

      // patung (Si Pemula di alun-alun, Patung Pendiri di Markas) dan pancuran air
      for (const tp of titik.filter(o => o.name === "patung")) {
        const kunci = teksturPatung(this, prop(tp).jenis || "pemula");
        this.add.image(tp.x, tp.y, kunci).setOrigin(.5, 1).setScale(2).setDepth(10 + tp.y);
      }
      titik.filter(o => o.name === "pancuran").forEach((o, i) => {
        const cincin = this.add.ellipse(o.x, o.y + 2, 9, 5).setStrokeStyle(1, 0xffffff, .7).setDepth(4);
        const tetes = this.add.rectangle(o.x, o.y, 2, 3, 0xffffff, .95).setDepth(10 + o.y);
        if (tenang) return;      // pengunjung yang meminta gerak dikurangi melihat pancuran diam
        this.tweens.add({targets: tetes, y: o.y - 9, alpha: .15, duration: 620, yoyo: true, repeat: -1, delay: i * 170, ease: "Sine.easeOut"});
        this.tweens.add({targets: cincin, scaleX: 1.7, scaleY: 1.7, alpha: 0, duration: 1240, repeat: -1, delay: i * 170});
      });

      // malam (hanya di luar ruangan): lapisan warna + cahaya lampu
      if (!dalam) {
        lapisanMalam = this.add.rectangle(lebar / 2, tinggi / 2, lebar, tinggi, 0xffffff, 0).setBlendMode(Phaser.BlendModes.MULTIPLY).setDepth(7000);
        if (!this.textures.exists("cahaya")) {
          const kanvas = this.textures.createCanvas("cahaya", 64, 64), c = kanvas.getContext();
          const g = c.createRadialGradient(32, 32, 2, 32, 32, 32);
          g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(.45, "rgba(255,255,255,.35)"); g.addColorStop(1, "rgba(255,255,255,0)");
          c.fillStyle = g; c.fillRect(0, 0, 64, 64); kanvas.refresh();
        }
        cahaya = titik.filter(o => o.name === "lampu").map(o =>
          this.add.image(o.x, o.y + 6, "cahaya").setBlendMode(Phaser.BlendModes.ADD).setTint(0xffd27a).setAlpha(.55).setDepth(7001).setVisible(false));
        // kunang-kunang malam di sekitar pepohonan dalam kota (mendukung objek benda, titik "kunang", dan tile layer pohon)
        if (!this.textures.exists("kunang")) {
          const kanvas = this.textures.createCanvas("kunang", 5, 5), c = kanvas.getContext();
          c.fillStyle = "rgba(255,236,150,.45)"; c.fillRect(1, 0, 3, 5); c.fillRect(0, 1, 5, 3);
          c.fillStyle = "#fff4b8"; c.fillRect(2, 1, 1, 3); c.fillRect(1, 2, 3, 1); kanvas.refresh();
        }
        const titikKunang = titik.filter(o => o.name === "kunang").map(o => ({x: o.x, y: o.y}));
        const bendaPohon = lapis("benda").filter(o => o.name.startsWith("pohon") && o.x > 4 * T && o.x < lebar - 5 * T && o.y > 6 * T && o.y < tinggi - 4 * T)
          .map(o => ({x: o.x + 8, y: o.y - 14}));
        const POHON_GID = new Set([233, 234, 260, 261, 287, 288, 314, 341]);
        const tilePohon = [];
        if (!titikKunang.length && !bendaPohon.length) {
          const hiasanLayer = peta.getLayer("hiasan");
          const atasLayer = peta.getLayer("atas");
          for (let ty = 6; ty < peta.height - 4; ty++) {
            for (let tx = 5; tx < peta.width - 5; tx++) {
              const th = hiasanLayer && hiasanLayer.data[ty] && hiasanLayer.data[ty][tx];
              const ta = atasLayer && atasLayer.data[ty] && atasLayer.data[ty][tx];
              if ((th && POHON_GID.has(th.index)) || (ta && POHON_GID.has(ta.index))) {
                tilePohon.push({x: tx * T + 8, y: ty * T});
              }
            }
          }
        }
        const pohon = titikKunang.length ? titikKunang : (bendaPohon.length ? bendaPohon : tilePohon);
        for (let i = 0; i < 18 && pohon.length; i++) {
          const o = pohon.splice(Math.floor(Math.random() * pohon.length), 1)[0];
          const k = this.add.image(o.x - 4 + Math.random() * 12, o.y - Math.random() * 14, "kunang").setBlendMode(Phaser.BlendModes.ADD).setDepth(7003).setVisible(false);
          if (!tenang) {
            this.tweens.add({targets: k, alpha: .2, duration: 700 + Math.random() * 900, yoyo: true, repeat: -1, delay: Math.random() * 1000});
            this.tweens.add({targets: k, x: k.x + 10 - Math.random() * 20, y: k.y - 4 - Math.random() * 8, duration: 2600 + Math.random() * 2400, yoyo: true, repeat: -1, ease: "Sine.easeInOut"});
          }
          kunang.push(k);
        }
        // Sorot mercusuar berputar di Pantai Panjang pada malam hari / cuaca gelap
        if (ruang === "pantai") {
          // Sorot berpangkal di ruang lampu puncak menara (titik "mercusuar-sorot" dari ekspor), bukan di pintu bawah
          const pusatSorot = titik.find(o => o.name === "mercusuar-sorot");
          const merc = pusatSorot ? {x: pusatSorot.x - 8, y: pusatSorot.y + 44} : titik.find(o => o.name === "tempat" && prop(o).id === "mercusuar");
          if (merc) {
            if (!this.textures.exists("sorot-mercusuar")) {
              const kv = this.textures.createCanvas("sorot-mercusuar", 220, 120), c = kv.getContext();
              const g = c.createRadialGradient(0, 60, 6, 0, 60, 218);
              g.addColorStop(0, "rgba(255,244,186,0.72)");
              g.addColorStop(0.5, "rgba(255,224,132,0.28)");
              g.addColorStop(1, "rgba(255,212,110,0)");
              c.fillStyle = g;
              c.beginPath(); c.moveTo(0, 60); c.lineTo(220, 8); c.lineTo(220, 112); c.closePath(); c.fill();
              kv.refresh();
            }
            sorotMercusuar = this.add.image(merc.x + 8, merc.y - 44, "sorot-mercusuar")
              .setOrigin(0, 0.5).setBlendMode(Phaser.BlendModes.ADD).setDepth(7002).setRotation(2.55).setVisible(false);
          }
        }
      }
      terapkanWaktu();
      this.time.addEvent({delay: 20000, loop: true, callback: terapkanWaktu});

      // kamera: mengikuti pemain. Kalau peta lebih kecil dari layar pada satu sumbu (ruangan), peta ditaruh di tengah sumbu itu.
      const cam = this.cameras.main;
      cam.setRoundPixels(true);
      const aturKamera = () => {
        const sw = this.scale.width, sh = this.scale.height;
        let z;
        if (sh > sw) {
          // Potret (HP): jamin minimal ~20 ubin mendatar (>= 320 px dunia) agar tidak sempit
          z = Phaser.Math.Clamp(Math.floor((sw / 320) * 20) / 20, 1, 2.5);
        } else if (sh <= 520) {
          // Ponsel mendatar: ~35 ubin mendatar x ~16 ubin vertikal
          z = Phaser.Math.Clamp(Math.round(Math.min(sw / 540, sh / 260) * 4) / 4, 1.25, 2);
        } else {
          // Laptop & tablet mendatar: ~38-40 ubin mendatar di 1080p/1846px (z=3 integer, bukan z=4 terlalu dekat)
          z = Phaser.Math.Clamp(Math.round(Math.min(sw / 620, sh / 320) * 4) / 4, 1.5, 3.5);
        }
        // Ruangan jauh lebih kecil daripada peta luar: dengan zoom luar, isinya cuma seperempat layar HP dan tulisan papannya terpotong.
        // Dekatkan sampai tinggi ruangan mengisi layar (dikurangi bilah atas/bawah), tetapi tetap sisakan minimal 12 ubin mendatar di HP.
        if (dalam) {
          const sisa = sh > sw ? 230 : sh <= 520 ? 20 : 90;
          const muatTinggi = (sh - sisa) / tinggi, muatLebar = Math.max(sw / lebar, sw / (sh > sw ? 200 : 320));
          z = Math.max(z, Phaser.Math.Clamp(Math.floor(Math.min(muatTinggi, muatLebar) * 4) / 4, 1, 4));
        }
        cam.setZoom(z);
        // Pada zoom pecahan (1.2, 1.5, 2.25), roundPixels membulatkan titik asal tiap keping 512x512 sendiri-sendiri
        // sehingga bisa membuka celah 1 px antar chunk saat kamera bergerak; nonaktifkan hanya pada zoom pecahan agar
        // tepi vertex antar chunk identik bit-per-bit (WebGL top-left fill rule = 0 jahitan), tetap aktif di zoom bulat.
        cam.setRoundPixels(Number.isInteger(z));
        $("label").style.setProperty("--z", z);       // ukuran papan HTML mengikuti zoom kamera
        for (const t of tempel) { t._w = 0; t._h = 0; t._sx = NaN; t._sy = NaN; }
        const lv = sw / z, tv = sh / z;
        cam.setBounds(Math.min(0, (lebar - lv) / 2), Math.min(0, (tinggi - tv) / 2), Math.max(lebar, lv), Math.max(tinggi, tv));
        cam.startFollow(pemain, true);
      };
      aturKamera();
      if (dipanggang) {
        Lukisan.aktifkan(this, ruang, pos.x, pos.y, () => tutupKabar("Memuat area…"));
      } else {
        if (typeof Lukisan !== "undefined") Lukisan.bersih(this);
        tutupKabar("Memuat area…");
      }
      this.scale.on("resize", aturKamera);
      this.events.once("shutdown", () => {
        this.scale.off("resize", aturKamera);
        if (typeof Lukisan !== "undefined") Lukisan.bersih(this);
      });
      cam.fadeIn(dalam || this.dariPintu ? 260 : 500, 20, 24, 48);

      if (profil) pakaiProfil();
      if (!this.terpasang) { this.events.on("postupdate", perbaruiTempel); this.terpasang = true; }
      saatSiapList.forEach(f => { try { f({adegan: this, ruang, peta}); } catch (e) { console.error(e); } });
    }

    update(_, dt) {
      // gerak pemain
      let vx = 0, vy = 0;
      if (profil && !pindah && !Panel.terbuka() && !ditahan()) {
        const j = Kendali.arah(), ada = k => tekan.has(k) ? 1 : 0;
        vx = (ada("KeyD") || ada("ArrowRight")) - (ada("KeyA") || ada("ArrowLeft")) || j.x;
        vy = (ada("KeyS") || ada("ArrowDown")) - (ada("KeyW") || ada("ArrowUp")) || j.y;
      }
      const d = Math.hypot(vx, vy);
      if (d > 1) { vx /= d; vy /= d; }
      pemain.setVelocity(vx * KOTA.kecepatan, vy * KOTA.kecepatan);
      const k = profil ? profil.karakter : 0;
      jalan = d > .15;
      if (jalan) {
        arah = Math.abs(vx) > Math.abs(vy) ? (vx < 0 ? "kiri" : "kanan") : (vy < 0 ? "atas" : "bawah");
        pemain.anims.play(`jalan-${k}-${arah}`, true);
        if (typeof Lukisan !== "undefined") Lukisan.tandaiGerak();
        if (!pernahJalan) { pernahJalan = true; $("petunjuk").hidden = true; }
        if ((langkahJeda -= dt) <= 0) {
          langkahJeda = 270;
          langkahGiliran = langkahGiliran ? 0 : 1;
          const sfx = jenisLangkah(pemain.x, pemain.y);
          if (typeof Suara !== "undefined") Suara.putar(`${sfx}-${langkahGiliran + 1}`, 0.25, 180);
        }
      } else { pemain.anims.stop(); pemain.setFrame(frame(k, arah, 0)); langkahJeda = 0; }
      pemain.setDepth(10 + pemain.y);
      if (sorotMercusuar && sorotMercusuar.visible && !tenang) sorotMercusuar.rotation += dt * 0.00045;
      if (typeof Lukisan !== "undefined") {
        Lukisan.perbarui(false, dt);
        Lukisan.perbaruiKanopi(pemain.x, pemain.y);
      }

      cariTerdekat();
      for (const f of tiapBingkaiList) f(dt);
    }
  }

  function jenisLangkah(px, py) {
    if (!adegan || !adegan.peta) return "langkah-batu";
    const peta = adegan.peta, tx = Math.floor(px / T), ty = Math.floor(py / T);
    if (!LUAR.includes(ruang)) {
      return (ruang === "galeri" || ruang === "komunitas" || ruang === "gi") ? "langkah-batu" : "langkah-kayu";
    }
    const jln = peta.getLayer("jalan") ? peta.getTileAt(tx, ty, false, "jalan") : null;
    if (jln && jln.index > 0) {
      return jln.index >= 487 ? "langkah-kayu" : "langkah-batu";
    }
    const tnh = peta.getLayer("tanah") ? peta.getTileAt(tx, ty, false, "tanah") : null;
    if (tnh && tnh.index >= 487) return "langkah-kayu";
    if (tnh && tnh.properties && tnh.properties.rumput) return "langkah-rumput";
    return "langkah-batu";
  }

  // Mode yang menahan pemain di tempat (mancing, menata rumah): pemain tidak berjalan, tombol aksi dan ketukan peta tidak bekerja.
  const penahan = [];
  const ditahan = () => penahan.some(f => f());

  /* ---------- interaksi: pintu atau warga terdekat ---------- */
  function teksAksi(p) {
    if (p.aksi === "pindah" && /^Baca /.test(p.nama)) return p.nama;          // terminal di Kantor Redaksi
    if (p.aksi === "pindah" || p.aksi === "masuk") return `Masuk ${p.nama}`;
    if (p.aksi === "keluar") return "Keluar ke kota";
    if (p.id === "pendiri") return "Baca plakat patung";
    // hanya teks untuk tujuan pintu ini yang dihitung, supaya modul lain yang datanya belum siap tidak ikut terpanggil
    const teks = {kunci: () => "Periksa gedung", baliho: () => ruang === "galeri" ? "Lihat karya" : "Baca baliho", videotron: () => "Lihat kabar ramai",
            rumah: () => "Ketuk pintu", info: () => "Baca papan", sapa: () => `Sapa ${p.penghuni}`, redaksi: () => `Sapa ${p.penghuni}`,
            proyek: () => p.proyek ? `Kunjungi ${p.proyek.judul}` : "Lihat rumah kosong", kavling: () => Perumahan.teksAksi(p), petak: () => Kebun.teksAksi(p),
            bukutamu: () => BukuTamu.teksAksi(p), lahan: () => Lahan.teksAksi(p), kas: () => "Lihat Kas Markas",
            "kunci-rumah": () => Perumahan.teksKunci(), "komputer-proyek": () => "Buka Komputer Proyek",
            menara: () => "Lihat jam dan server", album: () => "Buka katalog album", foto: () => "Lihat foto",
            "ruang-album": () => "Masuk ruang album",
            "galeri-investasi": () => "Lihat Galeri Investasi",
            "gi-istilah": () => "Buka Papan Istilah",
            "gi-kuis": () => "Buka Meja Kuis & SPM",
            "gi-jadwal": () => "Lihat Jadwal SPM",
            "gi-latihan": () => "Buka Meja Latihan",
            pungut: () => `Pungut ${p.nama}`,
            rafflesia: () => "Dokumentasikan Rafflesia",
            "kotak-kirim": () => "Buka Kotak Kirim",
            ladang: () => `Kelola ${p.nama}`,
            kandang: () => "Kelola Kandang Ayam",
            "toko-alat-rak": () => "Buka Rak Toko Alat (24 Jam)",
            "toko-pantai": () => `Kunjungi ${p.nama}`,
            "toko-desa": () => `Kunjungi ${p.nama}`,
            dermaga: () => Mancing.arahAir() ? "Mancing" : `Lihat ${p.nama}`,
            "mesin-arcade": () => `Main ${p.nama}`,
            "papan-arcade": () => "Lihat Papan Skor Arcade",
            "tiket-arcade": () => "Tukar Tiket Arcade"}[p.tujuan];
    return (teks && teks()) || (p.id === "papan" ? "Baca pengumuman" : `Lihat ${p.nama}`);
  }
  function cariTerdekat() {
    let baru = null;
    if (profil && !pindah && !ditahan()) {
      const fx = pemain.x, fy = pemain.body.bottom - 2;
      // zona yang bertumpuk (pintu rumah dan petak kebun di sebelahnya): pilih yang tengahnya paling dekat dengan kaki pemain.
      // Kotak area luas tujuan="ladang" ditaruh sebagai cadangan di belakang sorotan petak ladang dunia (js/ladang.js).
      let p = null, jarak = Infinity, pLadang = null, jarakLadang = Infinity;
      for (const q of pintu) {
        if (!(fx >= q.x && fx <= q.x + q.w && fy >= q.y - 2 && fy <= q.y + q.h + 2)) continue;
        const j = Math.abs(fx - (q.x + q.w / 2));
        if (q.tujuan === "ladang") {
          if (j < jarakLadang) { jarakLadang = j; pLadang = q; }
        } else if (j < jarak) { jarak = j; p = q; }
      }
      if (p) baru = {kunci: "p:" + p.id, pintu: p, teks: teksAksi(p)};
      else {
        const lt = ruang === "perumahan" && typeof Ladang !== "undefined" && Ladang.targetAksi();
        if (lt) baru = {kunci: lt.kunci, ladangAksi: lt.jalankan, teks: lt.teks};
        else {
          const w = Warga.terdekat(pemain.x, pemain.y);
          if (w) baru = {kunci: "w:" + w.def.nama, warga: w, teks: `Sapa ${w.def.nama}`};
          else if (Mancing.bisa()) baru = {kunci: "m:" + arah, mancing: true, teks: "Mancing"};
          else if (ruang === "redaksi") {
            const a = Redaksi.terdekat(pemain.x, pemain.y);
            if (a) baru = {kunci: "r:" + a.def.nama, redaksi: a.def.nama, teks: `Sapa ${a.def.nama}`};
          }
          if (!baru && pLadang) baru = {kunci: "p:" + pLadang.id, pintu: pLadang, teks: "📋 Kelola cepat ladang"};
        }
      }
    }
    if ((baru && baru.kunci) === (dekat && dekat.kunci)) return;
    dekat = baru;
    const b = $("aksi"); b.hidden = !dekat;
    if (dekat) { b.textContent = dekat.teks; b.append(el("kbd", null, "E")); }
  }
  function aksi() {
    if (!dekat || pindah || Panel.terbuka()) return false;
    if (dekat.ladangAksi) dekat.ladangAksi();
    else if (dekat.mancing) Mancing.mulai(); else if (dekat.warga) Warga.sapa(dekat.warga); else if (dekat.redaksi) Redaksi.buka(dekat.redaksi); else lewat(dekat.pintu);
    return true;
  }
  // Ganti peta seketika jika sudah ada di cache, atau lazy-load .tmj via fetch() (ramah Service Worker & bebas konflik LoaderPlugin).
  function gantiPeta(kunci, pintuId, titik) {
    if (pindah || !adegan || !PETA.includes(kunci)) return;
    pindah = true; Kendali.lepas(); tekan.clear();
    if (typeof Lukisan !== "undefined" && Lukisan.terdaftar(kunci)) Lukisan.ambilManifest(kunci);
    if (adegan.cache.tilemap.exists(kunci)) {
      adegan.scene.restart({peta: kunci, pintu: pintuId, titik});
      return;
    }
    kabar("Memuat area…");
    fetch(`assets/maps/${kunci}.tmj?v=${KOTA.versiPeta}`, {headers: {Accept: "application/json"}})
      .then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(data => {
        if (!adegan) return;
        if (!adegan.cache.tilemap.exists(kunci)) {
          adegan.cache.tilemap.add(kunci, {format: Phaser.Tilemaps.Formats.TILED_JSON, data});
        }
        adegan.scene.restart({peta: kunci, pintu: pintuId, titik});
      })
      .catch(() => {
        pindah = false;
        kabar("Area belum bisa dimuat. Coba lagi sebentar.");
      });
  }
  // rumah diketuk: penghuninya di dalam (malam) atau sedang di luar (sebut tempatnya sekarang)
  function rumah(p) {
    const nama = KOTA.warga.filter(w => p.penghuni.includes(w.nama)).map(w => w.nama), isi = [el("p", null, "Tok, tok.")];
    const posisi = nama.map(n => [n, Warga.dimana(n)]).filter(([, d]) => d);
    if (posisi.length && posisi.every(([, d]) => d.diRumah)) {
      isi.push(el("p", null, `${p.penghuni} sudah di rumah, tapi sedang istirahat. Coba lagi besok pagi.`));
    } else {
      isi.push(el("p", null, "Tidak ada yang menjawab."));
      for (const [n, d] of posisi) {
        if (d.diRumah) isi.push(el("p", null, `${n} sudah tidur.`));
        else if (d.pulang) isi.push(el("p", null, `${n} sedang dalam perjalanan pulang.`));
        else isi.push(el("p", null, `${n} sedang di luar${d.ket ? ", " + d.ket : ""}.`));
      }
    }
    Panel.buka(p.nama, isi, [{teks: "Tutup"}]);
  }
  function lewat(p) {
    if (p.aksi === "masuk" || p.aksi === "keluar") {
      if (typeof Suara !== "undefined") Suara.putar(p.aksi === "keluar" ? "pintu-tutup" : "pintu-buka", 0.5);
      // posisi di kota disimpan supaya kalau halaman dimuat ulang di dalam gedung, pengunjung muncul di depan gedung itu
      if (ruang === "kota") Profil.simpanPosisi(p.x + p.w / 2, p.y + p.h / 2);
      gantiPeta(p.tujuan, p.ke || null); return;
    }
    if (p.aksi !== "pindah") {
      if (p.tujuan === "kunci" && typeof Suara !== "undefined") Suara.putar("pintu-terkunci", 0.5);
      if (Papan.tangani(p)) return;
      if (p.tujuan === "rumah") rumah(p);
      else if (p.tujuan === "sapa") Warga.sapaNama(p.penghuni);
      else if (p.tujuan === "proyek") RumahProyek.buka(p);
      else if (p.tujuan === "kavling") Perumahan.buka(p);
      else if (p.tujuan === "petak") Kebun.buka(p);
      else if (p.tujuan === "bukutamu") BukuTamu.buka(p);
      else if (p.tujuan === "lahan") Lahan.buka(p);
      else if (p.tujuan === "kas") Lahan.kas();
      else if (p.tujuan === "kunci-rumah") Perumahan.aturKunci();
      else if (p.tujuan === "redaksi") Redaksi.buka(p.penghuni);
      else if (p.tujuan === "menara") Menara.buka();
      else if (p.tujuan === "album") Komunitas.album();
      else if (p.tujuan === "pungut" && typeof Sosial !== "undefined") Sosial.bukaPungut(p);
      else if (p.tujuan === "rafflesia" && typeof Sosial !== "undefined") Sosial.bukaRafflesia();
      else if (p.tujuan === "kotak-kirim" && typeof Ladang !== "undefined") Ladang.bukaKotakKirim();
      else if (p.tujuan === "ladang" && typeof Ladang !== "undefined") Ladang.buka(p);
      else if (p.tujuan === "kandang" && typeof Ladang !== "undefined") Ladang.bukaKandang();
      else if (p.tujuan === "toko-alat-rak" && typeof TokoAlat !== "undefined") TokoAlat.buka();
      else if (p.tujuan === "mesin-arcade" && typeof Arcade !== "undefined") Arcade.bukaMesin(p.id);
      else if (p.tujuan === "papan-arcade" && typeof Arcade !== "undefined") Arcade.bukaPapan();
      else if (p.tujuan === "tiket-arcade" && typeof Arcade !== "undefined") Arcade.bukaTokoTiket();
      else if (p.tujuan === "gi-istilah" && typeof GI !== "undefined") GI.buka("istilah");
      else if (p.tujuan === "gi-kuis" && typeof GI !== "undefined") GI.buka("kuis");
      else if (p.tujuan === "gi-jadwal" && typeof GI !== "undefined") GI.buka("spm");
      else if (p.tujuan === "gi-latihan" && typeof GI !== "undefined") GI.bukaLatihan();
      else if (p.tujuan === "toko-pantai" || p.tujuan === "toko-desa") Kios.buka(p);
      else if (p.tujuan === "dermaga" && Mancing.arahAir()) Mancing.mulai(Mancing.arahAir());
      else Panel.gedung(KOTA.panel[p.id] ? p.id : p.tujuan, p.nama);
      return;
    }
    pergi(p.tujuan, p.x + p.w / 2, p.y + p.h / 2);
  }
  // Pindah ke halaman lain (CodeIn News). Di kota, posisi disimpan supaya saat kembali pengunjung muncul di tempat yang sama;
  // dari dalam gedung, posisi yang disimpan tetap posisi di depan gedung itu.
  function pergi(alamat, x, y) {
    if (pindah) return;
    pindah = true; Kendali.lepas(); tekan.clear();
    if (ruang === "kota") Profil.simpanPosisi(x, y);
    const u = new URL(alamat);
    u.searchParams.set("dari", "kota"); u.searchParams.set("k", profil.karakter); u.searchParams.set("n", profil.nama);
    const cam = adegan.cameras.main;
    let berangkatSudah = false;
    const berangkat = () => { if (!berangkatSudah) { berangkatSudah = true; location.href = u.href; } };
    cam.once("camerafadeoutcomplete", berangkat);
    setTimeout(berangkat, 600);        // cadangan kalau animasi tertahan
    cam.fadeOut(420, 20, 24, 48);
  }
  // kembali lewat tombol Back: halaman dari cache browser dinyalakan lagi
  addEventListener("pageshow", e => { if (e.persisted && adegan) { pindah = false; adegan.cameras.main.fadeIn(300, 20, 24, 48); } });
  addEventListener("pagehide", () => { if (pemain && profil && !pindah && ruang === "kota") Profil.simpanPosisi(pemain.x, pemain.y); });

  /* ---------- keyboard ---------- */
  // mengetik = fokus di kolom isian. Tombol dan tautan yang sedang fokus tetap boleh memakai Enter dan spasi sendiri,
  // tetapi E selalu untuk aksi (sebelumnya E tidak bekerja kalau fokus tertinggal di tombol Tempat setelah berpindah).
  const mengetik = e => e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
  const diTombol = e => e.target instanceof HTMLElement && /^(BUTTON|A)$/.test(e.target.tagName);
  addEventListener("keydown", e => {
    if (Panel.terbuka() || ditahan() || e.ctrlKey || e.metaKey || e.altKey || mengetik(e)) return;
    if (e.code === "KeyE" || ((e.code === "Space" || e.code === "Enter") && !diTombol(e))) {
      // Dekat trigger aksi: E/Space/Enter menjalankan aksi() terlebih dahulu.
      // Jika tidak ada aksi di dekat pemain, Enter membuka obrolan (atau soft gate ajakan login jika tamu).
      if (e.repeat) { e.preventDefault(); return; }
      if (aksi()) { e.preventDefault(); return; }
      if (e.code === "Enter") {
        if (typeof Gerbang !== "undefined" && Gerbang.mengintip()) {
          if (typeof Akun !== "undefined") Akun.pastikan("Ngobrol dengan warga kota", () => {});
        } else if (typeof Ramai !== "undefined" && Ramai.tersambung()) {
          Ramai.fokus();
        } else if (typeof Ramai !== "undefined") {
          kabar(Ramai.alasan());
        }
      }
      e.preventDefault(); return;
    }
    if (e.code === "KeyT") {
      if (typeof Gerbang !== "undefined" && Gerbang.mengintip()) {
        if (typeof Akun !== "undefined") Akun.pastikan("Ngobrol dengan warga kota", () => {});
        e.preventDefault(); return;
      }
      if (typeof Ramai !== "undefined" && Ramai.tersambung()) { Ramai.fokus(); e.preventDefault(); return; }
    }
    if (ruang === "perumahan" && typeof Ladang !== "undefined" && Ladang.diDekatLadang()) {
      const idx = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7"].indexOf(e.code);
      if (idx >= 0) {
        Ladang.pilihAlat(["sabit", "kapak", "palu", "cangkul", "bibit", "siram", "panen"][idx], idx === 4);
        e.preventDefault(); return;
      }
    }
    tekan.add(e.code);
    if (e.code.startsWith("Arrow")) e.preventDefault();
  });
  addEventListener("keyup", e => tekan.delete(e.code));
  addEventListener("blur", () => tekan.clear());
  $("aksi").onclick = () => { aksi(); $("aksi").blur(); };

  /* ---------- ketuk atau klik papan: isinya bisa dibaca tanpa berjalan mendekat ----------
     Label kuning pintu (masuk gedung, buka CodeIn News) juga bisa diketuk langsung, karena bentuknya memang seperti tombol. */
  let tekanAwal = null;
  $("game").addEventListener("pointerdown", e => { tekanAwal = {x: e.clientX, y: e.clientY, t: e.timeStamp}; });
  $("game").addEventListener("pointerup", e => {
    const a = tekanAwal; tekanAwal = null;
    if (!a || !adegan || !profil || pindah || Panel.terbuka() || ditahan()) return;
    if (Math.hypot(e.clientX - a.x, e.clientY - a.y) > 10 || e.timeStamp - a.t > 500) return;     // geseran = joystick, bukan ketukan
    const kotak = $("game").getBoundingClientRect(), t = adegan.cameras.main.getWorldPoint(e.clientX - kotak.left, e.clientY - kotak.top);
    const b = papan.find(b => t.x >= b.x && t.x <= b.x + b.w && t.y >= b.y && t.y <= b.y + b.h);
    if (b) { Kendali.lepas(); Papan.buka(b); return; }
    const kena = r => e.clientX >= r.left - 4 && e.clientX <= r.right + 4 && e.clientY >= r.top - 4 && e.clientY <= r.bottom + 4;
    const p = pintu.find(p => (p.aksi === "pindah" || p.aksi === "masuk") && p.labelEl && !p.labelEl.hidden && kena(p.labelEl.getBoundingClientRect()));
    if (p) { Kendali.lepas(); lewat(p); return; }
    if (ruang === "perumahan" && typeof Ladang !== "undefined" && Ladang.klikDunia(t.x, t.y)) { Kendali.lepas(); }
  });

  /* ---------- dipakai berkas lain ---------- */
  function pakaiProfil() {
    pemain.setFrame(frame(profil.karakter, arah, 0));
    if (adegan.papanNama && adegan.papanNama.setTeks) adegan.papanNama.setTeks(profil.nama);
    else if (adegan.papanNama) adegan.papanNama.textContent = profil.nama;
  }
  function mulai(p) { profil = p; if (adegan) pakaiProfil(); }
  // Pindah seketika ke depan sebuah pintu (tombol "Ke sana"). Posisi, kamera, label, dan tombol aksi diperbarui saat itu juga;
  // fade-in hanya hiasan dan tidak ditunggu.
  function pindahTitik(x, y, arahBaru = "bawah") {
    if (!pemain || pindah || !adegan) return;
    tekan.clear(); Kendali.lepas();
    pemain.body.reset(x, y);
    arah = arahBaru; pemain.anims.stop(); pemain.setFrame(frame(profil ? profil.karakter : 0, arah, 0)); pemain.setDepth(10 + y);
    const cam = adegan.cameras.main;
    cam.centerOn(x, y); cam.preRender();
    if (typeof Lukisan !== "undefined") {
      Lukisan.perbarui(true, 16);
      Lukisan.perbaruiKanopi(x, y);
    }
    perbaruiTempel(); cariTerdekat();
    cam.fadeIn(220, 20, 24, 48);
  }
  // menghadapkan pemain tanpa berjalan (misalnya ke air saat mulai mancing dari tengah dermaga)
  function hadap(arahBaru) {
    if (!pemain || !(arahBaru in KOLOM)) return;
    arah = arahBaru; pemain.setFrame(frame(profil ? profil.karakter : 0, arah, 0));
  }
  function pindahKe(id) {
    const p = pintu.find(x => x.id === id);
    if (!p || !pemain || pindah) return;
    pindahTitik(p.x + p.w / 2, p.y + p.h / 2, "atas");
  }
  // kabar singkat di tengah atas layar (misalnya "obrolan belum tersambung")
  let waktuKabar = 0;
  function kabar(teks, lama = 3200) {
    if (!teks) return;
    const k = $("kabar-kota"); k.textContent = teks; k.hidden = false;
    clearTimeout(waktuKabar); waktuKabar = setTimeout(() => { k.hidden = true; }, lama);
  }
  function tutupKabar(hanyaJika) {
    const k = $("kabar-kota");
    if (!k || k.hidden) return;
    if (hanyaJika && k.textContent !== hanyaJika) return;
    clearTimeout(waktuKabar);
    waktuKabar = 0;
    k.hidden = true;
  }
  function masuk(id) { const p = pintu.find(x => x.id === id); if (p) lewat(p); }
  // tulisan tombol aksi dihitung ulang (misalnya kavling kosong yang baru saja jadi rumah)
  function segarkanAksi() { dekat = null; cariTerdekat(); }
  // pindah ke peta lain dan muncul di depan pintu pintuId (dipakai "Pulang ke rumahku")
  function keTempat(peta, pintuId, titik) {
    if (!adegan || !PETA.includes(peta)) return;
    Panel.tutup();
    if (peta === ruang && titik) { pindahTitik(titik[0], titik[1], titik[2] || "bawah"); return; }
    if (peta === ruang && pintuId) { pindahKe(pintuId); return; }
    if (ruang === "kota" && pemain) Profil.simpanPosisi(pemain.x, pemain.y);
    gantiPeta(peta, pintuId, titik);
  }
  // kotak tabrakan tambahan (piksel dunia) di peta yang sedang tampil; mengembalikan zonanya supaya bisa dibuang lagi
  function padatkan(x, y, w, h) {
    if (!adegan || !adegan.padat) return null;
    const z = new Phaser.GameObjects.Zone(adegan, x + w / 2, y + h / 2, w, h);
    adegan.padat.add(z);
    return z;
  }
  // Semua pendaftaran lewat Kak Rani: dari mana pun, pemain diantar ke depan meja resepsionis Markas
  function keResepsionis() {
    Panel.tutup();
    if (ruang === "markas") pindahKe("resepsionis"); else gantiPeta("markas", "resepsionis");
  }
  // buka halaman CodeIn News (jalur = "/", "/buku/12", ...) dengan sapaan dari kota
  function bukaNews(jalur) { if (pemain) pergi(KOTA.news.replace(/\/+$/, "") + (jalur || "/"), pemain.x, pemain.y); }
  function ucap(teks) { if (!pemain) return null; if (balonSaya) balonSaya(); balonSaya = balon(pemain, teks, 6000); return balonSaya; }

  // Perangkat hemat (Des 2026): RAM <= 3 GB, inti CPU <= 2, mode hemat data, atau ?hemat=1. Efek hiasan dikurangi
  // (hujan 1 lapis, tanpa burung/asap, kendaraan lebih sedikit) dan bingkai dibatasi 60 fps supaya HP murah tetap lancar & dingin.
  const HEMAT = (() => {
    try {
      if (new URLSearchParams(location.search).get("hemat") === "1") return true;
      const mem = navigator.deviceMemory, cpu = navigator.hardwareConcurrency, c = navigator.connection;
      return (mem && mem <= 3) || (cpu && cpu <= 2) || !!(c && c.saveData);
    } catch (e) { return false; }
  })();
  document.documentElement.classList.toggle("hemat", HEMAT);

  function nyalakan() {
    const game = new Phaser.Game({
      type: Phaser.AUTO, parent: "game", backgroundColor: "#141830", pixelArt: true, roundPixels: true, banner: false,
      scale: {mode: Phaser.Scale.RESIZE}, audio: {noAudio: true}, input: {keyboard: false},
      fps: HEMAT ? {target: 60, limit: 60} : {target: 60},
      render: {powerPreference: HEMAT ? "low-power" : "default", antialias: false},
      // fixedStep false: fisika maju sekali tiap bingkai layar dengan selang waktu sebenarnya. Dengan langkah tetap 60 Hz,
      // layar HP 90/120 Hz menggerakkan pemain hanya di sebagian bingkai, sehingga jalannya terlihat bergetar.
      physics: {default: "arcade", arcade: {fixedStep: false}}, scene: [Adegan],
    });
    gameRef = game;
    // Putar layar (potret <-> lanskap) dan bilah alamat ponsel yang muncul/hilang: beberapa peramban (iOS Safari, WebView)
    // melaporkan ukuran baru terlambat, sehingga kanvas tetap berukuran lama. Ukur ulang beberapa kali setelah perubahan.
    const ukurUlang = () => { for (const t of [60, 300, 800]) setTimeout(() => { try { game.scale.refresh(); } catch (e) { /* adegan belum siap */ } }, t); };
    window.addEventListener("orientationchange", ukurUlang);
    if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener("change", ukurUlang);
    if (window.visualViewport) window.visualViewport.addEventListener("resize", ukurUlang);
    // Hemat baterai & CPU ponsel: jeda adegan saat tab tersembunyi (visibilitychange)
    document.addEventListener("visibilitychange", () => {
      if (!adegan) return;
      if (document.hidden) {
        tekan.clear(); Kendali.lepas();
        if (game.loop) game.loop.sleep();
      } else {
        if (game.loop && !dijeda) game.loop.wake();
      }
    });
    return game;
  }
  // Game Center menjeda kota selama mini-game dimainkan. Jedanya diingat supaya pindah tab lalu kembali tidak menyalakan
  // kota lagi di belakang permainan.
  function jeda(ya) {
    dijeda = !!ya;
    tekan.clear(); Kendali.lepas();
    if (!gameRef || !gameRef.loop) return;
    if (ya) gameRef.loop.sleep(); else gameRef.loop.wake();
  }

  return {
    tahan: f => penahan.push(f), ditahan, jeda, aturCuaca, angkatNama, saatMemuat: f => { muatDengar.push(f); if (sudahMuat) f(1); }, fase: () => fase().nama, jam: jamWIB,
    nyalakan, mulai, hadap, pindahKe, pindahTitik, masuk, keTempat, padatkan, segarkanAksi, keResepsionis, bukaNews, ucap, balon, tempelkan, lepaskan, buatNama, lepasNama, frame, ARAH, waktu, kabar, tutupKabar,
    pintu: () => pintu, ruang: () => ruang, profil: () => profil, adegan: () => adegan, luar: () => LUAR.includes(ruang),
    // nama ruangan untuk layanan obrolan: tiap rumah warga punya ruangannya sendiri (rumah-A07), jadi tamu di rumah yang sama saling terlihat
    kamar: () => ruang === "rumah" && Perumahan.kini() ? "rumah-" + Perumahan.kini() : ruang,
    posisi: () => pemain ? {x: pemain.x, y: pemain.y, arah, jalan} : null,
    // titik dunia (x, y) ada di layar, dengan tepi 48 piksel supaya yang baru akan masuk layar juga dihitung terlihat
    terlihat: (x, y) => { if (!adegan) return false; const v = adegan.cameras.main.worldView; return x > v.x - 48 && x < v.right + 48 && y > v.y - 48 && y < v.bottom + 48; },
    orang: () => pemain ? [pemain, ...Warga.sprites()] : [],                // semua yang perlu dihindari kendaraan
    saatSiap: f => saatSiapList.push(f), tiapBingkai: f => tiapBingkaiList.push(f),
    hemat: () => HEMAT,
  };
})();

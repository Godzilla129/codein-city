/* CodeIn · kota hidup di belakang beranda.

   Peta kota yang sama dengan CodeIn City (keping assets/dunia-v4/kota) digambar di kanvas 2D, tanpa Phaser. Seorang pejalan
   menyusuri jalan dari gedung ke gedung mengikuti guliran halaman, dan kamera mengikutinya. Gulirannya sendiri tetap guliran
   biasa milik browser: tidak ada kecepatan atau arah yang diubah.

   Data yang dipakai asli: jam WIB (siang, senja, malam), cuaca Bengkulu (hujan), dan karakter pengunjung kalau ia pernah
   main ke kota (disimpan js/profil.js). Rutenya dari assets/situs/rute-kota.json (tools/situs/buat_rute.py).

   Menghormati perangkat: gambar berhenti saat tab tersembunyi, 30 fps saat tidak digulir, mutu turun bertahap kalau perangkat
   tidak kuat, dan mode diam (prefers-reduced-motion atau tombol Hentikan gerak) hanya berpindah per perhentian tanpa animasi. */
const KotaHidup = (() => {
  const kanvas = document.getElementById("kota-hidup"), ctx = kanvas.getContext("2d", {alpha: false});
  const wadahPapan = document.getElementById("papan-dunia");
  const BASIS = "/assets/dunia-v4/kota/";
  const KEPING = 512;
  const KOLOM = {kiri: 0, bawah: 1, atas: 2, kanan: 3};
  const SEMPIT = matchMedia("(max-width: 859px) and (max-aspect-ratio: 5/4)");      // sama dengan batas di css/beranda.css; HP rebah memakai papan di samping
  const KUNCI_DIAM = "codein-beranda-diam";

  /* Tiap perhentian: titik dunia yang ditonjolkan, lalu geserannya di layar (pecahan lebar/tinggi) supaya tidak tertutup papan.
     Layar lebar: papan ada di samping. Layar sempit: papan di bawah, jadi gedungnya selalu di paruh atas. */
  const TAMPIL = {
    kota: {fokus: [992, 640], lebar: [.17, -.04], sempit: [0, -.2]},
    markas: {fokus: [700, 560], lebar: [.21, 0], sempit: [0, -.25]},
    hosting: {fokus: [416, 520], lebar: [-.21, 0], sempit: [0, -.25]},
    news: {fokus: [202, 575], lebar: [-.21, 0], sempit: [0, -.25]},
    menara: {fokus: [993, 215], lebar: [0, -.145], sempit: [0, -.24]},
    acara: {fokus: [1244, 552], lebar: [-.21, 0], sempit: [0, -.25]},
    gi: {fokus: [1632, 480], lebar: [.21, -.05], sempit: [0, -.25]},
    malam: {fokus: [1000, 890], lebar: [.2, 0], sempit: [0, -.25]},
  };
  const PAPAN = [["Markas CodeIn", 700, 494, "#apa-itu"], ["Rumah Karya", 416, 454, "/hosting"], ["CodeIn News", 202, 524, "https://news.codeinhub.my.id/"],
    ["Menara Jam Server", 993, 132, "#kota-hidup-ini"], ["Galeri Komunitas", 1244, 486, "/acara#galeri"], ["Galeri Investasi", 1632, 408, "/galeri-investasi"],
    ["Game Center", 768, 768, "/kota"], ["Pasar CodeIn", 1824, 796, "/kota"]];

  let peta = null, versi = "", orang = null, cahaya = null;
  let W = 0, H = 0, dpr = 1, zoom = 1, sempit = false;
  let halte = [], panjang = [], total = 0, jarak = 0, tujuan = 0, pindahHalte = 0;
  let kamera = null, pejalan = {x: 992, y: 700, arah: "bawah", jalan: 0}, karakter = 0;
  let hujan = 0, tingkat = 0, waktuBingkai = [], sejakGulir = 1e9, lewat = false, kotor = true, terakhir = 0, siap = false;
  let tirai = null, pembuka = null, diam = matchMedia("(prefers-reduced-motion: reduce)").matches, malamAkhir = 0;
  const keping = new Map(), tetes = [];
  try { if (localStorage.getItem(KUNCI_DIAM) === "1") diam = true; } catch (e) { /* penyimpanan mati */ }

  const jepit = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const mulus = t => t * t * (3 - 2 * t);
  const jamWib = () => { const d = new Date(); return (d.getUTCHours() + 7 + d.getUTCMinutes() / 60) % 24; };
  // warna langit yang sama dengan js/kota.js di CodeIn City
  function langit() {
    const h = jamWib();
    if (h >= 18.5 || h < 5) return [74, 85, 160, .8];
    if (h >= 17) return [255, 171, 125, .45];
    if (h < 6.5) return [217, 184, 232, .4];
    return hujan ? [150, 165, 195, .35] : [255, 255, 255, 0];
  }

  /* ---------- keping peta: dimuat saat hampir terlihat, dengan alamat yang sama seperti di kota (cache-nya ikut terpakai) ---------- */
  function ambilKeping(lapis, c, r) {
    const kunci = `${lapis}/c_${c}_${r}`;
    let k = keping.get(kunci);
    if (!k) {
      k = {gambar: new Image(), siap: false};
      k.gambar.decoding = "async";
      k.gambar.onload = () => { k.siap = true; kotor = true; };
      k.gambar.src = `${BASIS}${kunci}.webp${versi}`;
      keping.set(kunci, k);
    }
    return k;
  }
  const kolom = () => Math.ceil(peta.lebar / KEPING), baris = () => Math.ceil(peta.tinggi / KEPING);
  function tiapKeping(x0, y0, x1, y1, f) {
    for (let r = Math.max(0, Math.floor(y0 / KEPING)); r <= Math.min(baris() - 1, Math.floor(y1 / KEPING)); r++)
      for (let c = Math.max(0, Math.floor(x0 / KEPING)); c <= Math.min(kolom() - 1, Math.floor(x1 / KEPING)); c++) f(c, r);
  }

  /* ---------- ukuran, kamera, dan hubungan guliran dengan rute ---------- */
  function ukur() {
    const kotak = kanvas.parentElement.getBoundingClientRect();
    W = Math.round(kotak.width); H = Math.round(kotak.height);
    sempit = SEMPIT.matches;
    // tiap piksel peta digambar n x n piksel kanvas (bilangan bulat: ukurannya rata dan tepi keping tidak pernah renggang).
    // Kalau perangkat tidak kuat, n yang turun; besar kotanya di layar tetap sama.
    const layar = Math.min(window.devicePixelRatio || 1, sempit ? 3 : 2);
    const ideal = sempit ? Math.max(1.4, Math.min(W / 270, (H * .42 - 70) / 165)) : jepit(W / 660, 1.5, 4), n = Math.max(1, Math.round(layar * ideal));
    zoom = n / layar;
    dpr = Math.max(1, n - tingkat) / zoom;
    kanvas.width = Math.round(W * dpr); kanvas.height = Math.round(H * dpr);
    halte.forEach(h => {
      // rentang guliran selama pejalan berdiri di sini: saat papannya enak dibaca (sempit: tepi atasnya di 30-62% layar;
      // lebar: papannya di sekitar tengah; menara: papannya menempel di bawah; papan yang lebih tinggi dari layar: selama ia terbaca)
      const k = h.papan.getBoundingClientRect(), atas = k.top + scrollY, bawah = atas + k.height;
      if (sempit) { h.mulai = atas - H * .62; h.akhir = atas - H * .3; }
      else { const pas = h.id === "menara" ? bawah + 36 - H : (atas + bawah) / 2 - H * .54; h.mulai = Math.min(pas - H * .14, atas - H * .45); h.akhir = Math.max(pas + H * .14, bawah - H * .75); }
    });
    if (halte.length) { halte[0].mulai = -1e9; halte[halte.length - 1].akhir = 1e9; }
    kotor = true;
  }
  const lebarLihat = () => W / zoom, tinggiLihat = () => H / zoom;
  function kameraHalte(h) {
    const t = TAMPIL[h.id], g = sempit ? t.sempit : t.lebar;
    return batasi([t.fokus[0] - g[0] * lebarLihat(), t.fokus[1] - g[1] * tinggiLihat()]);
  }
  function batasi([x, y], z = zoom) {
    const lw = W / z / 2, lh = H / z / 2;
    return [peta.lebar < lw * 2 ? peta.lebar / 2 : jepit(x, lw, peta.lebar - lw), peta.tinggi < lh * 2 ? peta.tinggi / 2 : jepit(y, lh, peta.tinggi - lh)];
  }
  // guliran -> jarak di rute, plus perhentian terdekat (dipakai mode diam)
  function bacaGuliran() {
    const y = scrollY;
    let i = 0;
    while (i < halte.length - 1 && y > halte[i + 1].mulai) i++;
    const a = halte[i], b = halte[i + 1];
    if (!b || y <= a.akhir) { tujuan = a.jarak; pindahHalte = i; return; }
    const f = jepit((y - a.akhir) / Math.max(1, b.mulai - a.akhir), 0, 1);
    tujuan = diam ? (f < .5 ? a : b).jarak : lerp(a.jarak, b.jarak, f);
    pindahHalte = i + (diam ? Math.round(f) : f);
  }
  function titikRute(d) {
    let i = 1;
    while (i < panjang.length - 1 && panjang[i] < d) i++;
    const a = peta.rute[i - 1], b = peta.rute[i], f = panjang[i] === panjang[i - 1] ? 0 : (d - panjang[i - 1]) / (panjang[i] - panjang[i - 1]);
    return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), b[0] - a[0], b[1] - a[1]];
  }
  const arahDari = (dx, dy) => Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? "kiri" : "kanan") : (dy < 0 ? "atas" : "bawah");

  /* Lompatan jauh (tautan #acara, tombol End): kamera tidak ngebut melintasi kota. Layar menutup jadi lingkaran di pejalan,
     pindah tempat selagi gelap, lalu membuka lagi, seperti pindah peta di dalam CodeIn City. */
  const JAUH = 900, TUTUP = 240, BUKA = 380;
  function gerakkan(dt) {
    const lama = jarak, kini = terakhir;
    if (diam) tirai = null;
    else if (!tirai && Math.abs(tujuan - jarak) > JAUH) tirai = {t0: kini, buka: false};
    if (tirai && !tirai.buka && kini - tirai.t0 >= TUTUP && sejakGulir > 60) { tirai.buka = true; tirai.t0 = kini; jarak = tujuan; }
    if (tirai && tirai.buka && kini - tirai.t0 >= BUKA) tirai = null;
    jarak = diam ? tujuan : tirai && !tirai.buka ? jarak : lerp(jarak, tujuan, 1 - Math.exp(-dt * 7));
    if (Math.abs(jarak - tujuan) < .3) jarak = tujuan;
    const [x, y, dx, dy] = titikRute(jarak), beda = jarak - lama;
    pejalan.x = x; pejalan.y = y;
    if (Math.abs(beda) > .05) { pejalan.arah = arahDari(dx * Math.sign(beda), dy * Math.sign(beda)); pejalan.jalan += Math.min(Math.abs(beda), 5); }
    else { pejalan.jalan = 0; if (jarak === tujuan && Math.abs(pindahHalte - Math.round(pindahHalte)) < .01) pejalan.arah = pindahHalte < .5 ? "bawah" : "atas"; }
    // kamera: selisih kamera-pejalan di dua perhentian dicampur, jadi tepat di gedung saat berhenti dan mengikuti pejalan di antaranya
    let i = 0;
    while (i < halte.length - 2 && jarak > halte[i + 1].jarak) i++;
    const a = halte[i], b = halte[i + 1], f = mulus(jepit((jarak - a.jarak) / (b.jarak - a.jarak), 0, 1));
    const ka = kameraHalte(a), kb = kameraHalte(b);
    kamera = batasi([x + lerp(ka[0] - a.x, kb[0] - b.x, f), y + lerp(ka[1] - a.y, kb[1] - b.y, f)]);
    malamAkhir = i === halte.length - 2 ? f : 0;
    if (!diam) for (const w of warga) langkahWarga(w, dt);
  }

  /* ---------- warga yang mondar-mandir di rutenya sendiri ---------- */
  let warga = [];
  function siapkanWarga() {
    warga = peta.warga.map((w, i) => {
      const p = [0];
      for (let j = 1; j < w.rute.length; j++) p.push(p[j - 1] + Math.hypot(w.rute[j][0] - w.rute[j - 1][0], w.rute[j][1] - w.rute[j - 1][1]));
      return {k: w.k, rute: w.rute, p, d: p[p.length - 1] * ((i * .37) % 1), arahJalan: i % 2 ? 1 : -1, jeda: i % 3, laju: 17 + (i * 5) % 9, x: 0, y: 0, arah: "bawah", jalan: 0};
    });
    warga.forEach(w => letakWarga(w));
  }
  function letakWarga(w) {
    let i = 1;
    while (i < w.p.length - 1 && w.p[i] < w.d) i++;
    const a = w.rute[i - 1], b = w.rute[i], f = (w.d - w.p[i - 1]) / Math.max(1, w.p[i] - w.p[i - 1]);
    w.x = lerp(a[0], b[0], f); w.y = lerp(a[1], b[1], f);
    if (w.jeda <= 0) w.arah = arahDari((b[0] - a[0]) * w.arahJalan, (b[1] - a[1]) * w.arahJalan);
  }
  function langkahWarga(w, dt) {
    if (w.jeda > 0) { w.jeda -= dt; w.jalan = 0; return; }
    const akhir = w.p[w.p.length - 1];
    w.d += w.laju * dt * w.arahJalan; w.jalan += w.laju * dt;
    if (w.d <= 0 || w.d >= akhir) { w.d = jepit(w.d, 0, akhir); w.arahJalan *= -1; w.jeda = 2 + Math.random() * 5; w.arah = "bawah"; }
    letakWarga(w);
  }

  /* ---------- gambar ---------- */
  function gambarOrang(o, k) {
    const langkah = o.jalan > 0 ? [1, 0, 2, 0][Math.floor(o.jalan / 5) % 4] : 0;
    ctx.fillStyle = "rgba(40,30,20,.22)";
    ctx.beginPath(); ctx.ellipse(o.x, o.y + 1.5, 5, 2, 0, 0, 7); ctx.fill();
    ctx.drawImage(orang, KOLOM[o.arah] * 16, (k * 3 + langkah) * 16, 16, 16, Math.round(o.x * zoom * dpr) / zoom / dpr - 8, Math.round(o.y * zoom * dpr) / zoom / dpr - 12.8, 16, 16);
  }
  function jarumMenara() {
    const m = peta.menara, h = jamWib(), menit = Math.floor(h * 60) % 60;
    const garis = (sudut, p) => { for (let t = 0; t <= p; t += .5) ctx.fillRect(Math.round(m.x + Math.sin(sudut) * t), Math.round(m.y - Math.cos(sudut) * t), 1, 1); };
    ctx.fillStyle = "#3b2a20"; garis((h % 12) / 12 * Math.PI * 2, m.r - 6); garis(menit / 60 * Math.PI * 2, m.r - 3);
    ctx.fillStyle = "#c0473a"; ctx.fillRect(m.x, m.y, 1, 1);
  }
  function gambar(kini, dt) {
    let z = zoom, [cx, cy] = kamera;
    if (pembuka) {
      const f = jepit((kini - pembuka.t0) / 2400, 0, 1), e = 1 - Math.pow(1 - f, 4), muat = Math.max(W / peta.lebar, H / peta.tinggi);
      z = Math.exp(lerp(Math.log(muat), Math.log(zoom), e));
      [cx, cy] = batasi([lerp(peta.lebar / 2, cx, e), lerp(peta.tinggi / 2, cy, e)], z);
      if (f >= 1) { pembuka = null; document.body.classList.remove("membuka"); }
    }
    const zd = z * dpr, ox = Math.round(cx * zd - kanvas.width / 2), oy = Math.round(cy * zd - kanvas.height / 2);
    const x0 = ox / zd, y0 = oy / zd, x1 = x0 + kanvas.width / zd, y1 = y0 + kanvas.height / zd;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#62A145"; ctx.fillRect(0, 0, kanvas.width, kanvas.height);
    ctx.setTransform(zd, 0, 0, zd, -ox, -oy);
    ctx.imageSmoothingEnabled = zd < 1;
    const lapis = n => tiapKeping(x0, y0, x1, y1, (c, r) => { const k = ambilKeping(n, c, r); if (k.siap) ctx.drawImage(k.gambar, c * KEPING, r * KEPING); });
    lapis("bawah");
    if (orang) {
      const semua = tingkat < 3 ? warga.filter(w => w.x > x0 - 16 && w.x < x1 + 16 && w.y > y0 - 8 && w.y < y1 + 20) : [];
      for (const o of [...semua, pejalan].sort((a, b) => a.y - b.y)) gambarOrang(o, o === pejalan ? karakter : o.k);
    }
    lapis("atas");
    if (y0 < peta.menara.y + 20) jarumMenara();
    // langit: warna waktu sekarang, dan malam turun saat pejalan sampai di perhentian terakhir
    const s = langit(), m = malamAkhir, al = lerp(s[3], Math.max(s[3], .8), m), wr = i => lerp(s[3] ? s[i] : 255, [74, 85, 160][i], m);
    if (al > .01) {
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = `rgb(${[0, 1, 2].map(i => Math.round(lerp(255, wr(i), al))).join(",")})`;
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      const terang = Math.max(m, s[0] === 74 ? 1 : hujan ? .45 : 0);
      if (terang > .05) {
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = .6 * terang;
        for (const [lx, ly] of peta.lampu) if (lx > x0 - 34 && lx < x1 + 34 && ly > y0 - 34 && ly < y1 + 34) ctx.drawImage(cahaya, lx - 32, ly - 26);
        if (!hujan && tingkat < 3) for (let i = 0; i < peta.kunang.length; i++) {
          const [kx, ky] = peta.kunang[i], w = diam ? i : kini / 1000 + i * 1.7;
          ctx.globalAlpha = terang * (.35 + .65 * Math.abs(Math.sin(w * 1.3)));
          ctx.fillStyle = "#FFF0A8"; ctx.fillRect(kx + Math.sin(w) * 9, ky + Math.cos(w * .8) * 6, 1.5, 1.5);
        }
        ctx.globalAlpha = 1;
      }
      ctx.globalCompositeOperation = "source-over";
    }
    if (hujan && !diam && tingkat < 3) {
      const n = [0, 70, 150, 240][hujan], lw = x1 - x0, lh = y1 - y0;
      while (tetes.length < n) tetes.push([Math.random(), Math.random(), .8 + Math.random() * .5]);
      tetes.length = n;
      ctx.strokeStyle = "rgba(214,230,255,.55)"; ctx.lineWidth = 1 / Math.max(1, zd / 2); ctx.beginPath();
      for (const t of tetes) {
        t[1] += dt * t[2] * 1.5; t[0] -= dt * .12;
        if (t[1] > 1) { t[1] -= 1; t[0] = Math.random() * 1.15; }
        const a = x0 + t[0] * lw, b = y0 + t[1] * lh; ctx.moveTo(a, b); ctx.lineTo(a - 1.6, b + 9);
      }
      ctx.stroke();
    }
    if (tirai) {
      const f = jepit((kini - tirai.t0) / (tirai.buka ? BUKA : TUTUP), 0, 1), buka = tirai.buka ? f * f : 1 - mulus(f);
      ctx.fillStyle = "#141830"; ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0);
      ctx.arc(pejalan.x, pejalan.y - 6, Math.max(.01, buka * Math.hypot(x1 - x0, y1 - y0)), 0, Math.PI * 2, true); ctx.fill();
    }
    wadahPapan.style.opacity = tirai ? 0 : "";
    // papan nama gedung (HTML, supaya tulisannya tajam)
    for (const p of papanEl) {
      const px = (p.x - cx) * z + W / 2, py = (p.y - cy) * z + H / 2, tampak = !pembuka && px > -90 && px < W + 90 && py > 20 && py < H + 30;
      if (p.tampak !== tampak) { p.tampak = tampak; p.el.style.visibility = tampak ? "visible" : "hidden"; }
      if (tampak) p.el.style.transform = `translate(${Math.round(px)}px,${Math.round(py)}px) translate(-50%,-100%)`;
    }
    if (namaEl) namaEl.style.transform = `translate(${Math.round((pejalan.x - cx) * z + W / 2)}px,${Math.round((pejalan.y - 16 - cy) * z + H / 2)}px) translate(-50%,-100%)`;
  }

  // perangkat yang tidak kuat: turunkan resolusi, lalu batasi 30 fps, lalu buang warga dan hujan (urutan yang paling tidak terasa dulu)
  function pantau(dtMs) {
    if (dtMs > 250) return;
    waktuBingkai.push(dtMs);
    if (waktuBingkai.length < 50) return;
    const rata = waktuBingkai.reduce((a, b) => a + b, 0) / waktuBingkai.length;
    waktuBingkai = [];
    if (rata > 24 && tingkat < 3) { tingkat++; ukur(); }
  }

  function putar(kini) {
    requestAnimationFrame(putar);
    if (!siap || document.hidden) { terakhir = kini; return; }
    const dtMs = kini - terakhir;
    sejakGulir += dtMs;
    if (diam) {
      if (!kotor && jarak === tujuan) { terakhir = kini; return; }
    } else if ((sejakGulir > 500 || tingkat >= 2) && !pembuka && !tirai && jarak === tujuan) {
      lewat = !lewat;
      if (lewat && dtMs < 24) return;                     // diam di tempat: cukup 30 fps
    }
    terakhir = kini;
    if (sejakGulir < 500 && !diam) pantau(dtMs);
    const dt = Math.min(dtMs, 60) / 1000;
    kotor = false;
    gerakkan(dt); gambar(kini, dt);
    // siapkan keping di sekitar supaya tidak muncul mendadak saat digulir
    const lx = lebarLihat(), ly = tinggiLihat();
    for (const n of ["bawah", "atas"]) tiapKeping(kamera[0] - lx, kamera[1] - ly, kamera[0] + lx, kamera[1] + ly, (c, r) => ambilKeping(n, c, r));
  }

  /* ---------- papan nama gedung dan nama pejalan ---------- */
  let papanEl = [], namaEl = null;
  function pasangPapan() {
    papanEl = PAPAN.map(([teks, x, y, href]) => {
      const a = document.createElement("a");
      a.className = "papan-nama"; a.textContent = teks; a.href = href; a.tabIndex = -1;
      wadahPapan.append(a);
      return {el: a, x, y, tampak: null};
    });
    let profil = null;
    try { profil = JSON.parse(localStorage.getItem("codein-city-profil")); } catch (e) { /* belum pernah ke kota */ }
    const k = profil && Number.isInteger(profil.karakter) && profil.karakter >= 0 && profil.karakter < 12 ? profil.karakter : null;
    karakter = k ?? Math.floor(Math.random() * 12);
    // nama hanya untuk pengunjung yang memang memilihnya sendiri di kota ("Pengunjung 123" dibuat otomatis)
    if (k !== null && typeof profil.nama === "string" && profil.nama && !/^Pengunjung \d+$/.test(profil.nama)) {
      namaEl = document.createElement("span"); namaEl.className = "nama-pejalan"; namaEl.textContent = profil.nama.slice(0, 16);
      wadahPapan.append(namaEl);
    }
  }
  function buatCahaya() {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    r.addColorStop(0, "rgba(255,210,122,1)"); r.addColorStop(.45, "rgba(255,210,122,.35)"); r.addColorStop(1, "rgba(255,210,122,0)");
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    return c;
  }

  const muatGambar = src => new Promise((ok, gagal) => { const g = new Image(); g.onload = () => ok(g); g.onerror = () => gagal(new Error(src)); g.src = src; });
  const json = async (src, opsi) => { const r = await fetch(src, opsi); if (!r.ok) throw new Error(src); return r.json(); };

  async function nyalakan() {
    const [rute, manifes, lembar] = await Promise.all([json("/assets/situs/rute-kota.json"), json(BASIS + "manifest.json", {cache: "no-cache"}).catch(() => ({})), muatGambar("/assets/sprites/orang.png")]);
    peta = rute; orang = lembar; cahaya = buatCahaya();
    const v = manifes.versi || manifes.sha256; versi = v ? `?v=${String(v).slice(0, 12)}` : "";
    panjang = [0];
    for (let i = 1; i < peta.rute.length; i++) panjang.push(panjang[i - 1] + Math.hypot(peta.rute[i][0] - peta.rute[i - 1][0], peta.rute[i][1] - peta.rute[i - 1][1]));
    total = panjang[panjang.length - 1];
    halte = peta.halte.map(h => {
      const bagian = document.querySelector(`[data-halte="${h.id}"]`), [x, y] = peta.rute[h.titik];
      return {id: h.id, jarak: panjang[h.titik], x, y, papan: bagian.querySelector(".papan:not(.status-kota)")};
    });
    pasangPapan(); siapkanWarga(); ukur(); bacaGuliran(); jarak = tujuan; gerakkan(0);

    // tunggu keping yang terlihat pertama kali, lalu ganti gambar diam dengan kota hidup
    const hemat = navigator.connection && navigator.connection.saveData;
    const denganPembuka = !diam && !hemat && scrollY < 40 && !location.hash;
    const lx = denganPembuka ? peta.lebar : lebarLihat() / 2, ly = denganPembuka ? peta.tinggi : tinggiLihat() / 2, tunggu = [];
    for (const n of ["bawah", "atas"]) tiapKeping(kamera[0] - lx, kamera[1] - ly, kamera[0] + lx, kamera[1] + ly, (c, r) => {
      const k = ambilKeping(n, c, r);
      if (!k.siap) tunggu.push(new Promise(ok => { k.gambar.addEventListener("load", ok); k.gambar.addEventListener("error", ok); }));
    });
    const semua = await Promise.race([Promise.all(tunggu).then(() => true), new Promise(ok => setTimeout(() => ok(false), 2500))]);
    if (denganPembuka && semua && scrollY < 40) { pembuka = {t0: performance.now()}; document.body.classList.add("membuka"); }
    siap = true; terakhir = performance.now();
    document.body.classList.add("kota-siap");

    addEventListener("scroll", () => { sejakGulir = 0; bacaGuliran(); }, {passive: true});
    new ResizeObserver(() => { ukur(); bacaGuliran(); }).observe(document.getElementById("isi"));
    new ResizeObserver(() => { ukur(); bacaGuliran(); }).observe(kanvas.parentElement);
    requestAnimationFrame(putar);
  }

  /* tombol Hentikan gerak: gerakan latar bisa dimatikan siapa saja, dan pilihannya diingat */
  const tombol = document.getElementById("btn-diam");
  function tulisTombol() { tombol.textContent = diam ? "Jalankan gerak" : "Hentikan gerak"; tombol.setAttribute("aria-pressed", String(diam)); }
  tombol.addEventListener("click", () => {
    diam = !diam; pembuka = null; document.body.classList.remove("membuka");
    try { localStorage.setItem(KUNCI_DIAM, diam ? "1" : "0"); } catch (e) { /* tidak apa-apa */ }
    tulisTombol(); if (siap) bacaGuliran(); kotor = true;
  });
  tulisTombol();

  // gagal (peta tidak terjangkau, kanvas tidak didukung): gambar diam tetap jadi latar, isi halaman tidak terganggu
  const mulai = nyalakan().then(() => { tombol.hidden = false; }).catch(e => console.warn("Kota hidup tidak bisa dijalankan:", e.message));

  return {mulai, jamWib, aturCuaca: n => { hujan = jepit(n | 0, 0, 3); kotor = true; }, keadaan: () => ({tingkat, diam, zoom, jarak, tujuan, total, siap, halte: pindahHalte})};
})();

/* CodeIn · beranda: ceritanya digulir, kameranya menyusuri satu peta dari Bengkulu ke Kampus 1 UMB, ke CodeIn, lalu ke gerbang kota.
   Layar dan bingkai di gedungnya berisi data asli dari API publik CodeIn News:
     /api/rumah  /api/clusters  /api/acara  /api/kota/menara  /api/kota/ramai  /api/galeri-komunitas/album
   Setiap permintaan ke server terlihat sebagai cahaya di jalur serat optiknya (Maket.kirim). Data yang tidak ada ditulis tidak ada. */
(() => {
  const {el, ambil, memuat, kosong, galat, selesai, tglPanjang, foto, kalender, DOMAIN} = Situs;
  const $ = id => document.getElementById(id), jepit = (v, a, b) => v < a ? a : v > b ? b : v, mulus = t => t * t * (3 - 2 * t);
  const tautan = (teks, href, kelas) => { const a = el("a", kelas, teks); a.href = href; return a; };

  /* ---------- perhentian ----------
     titik = yang dilihat (x, y, z), luas = lebar dan tinggi yang harus muat (meter), cahaya: 0 pagi, 1 sore, 2 malam, jalan = letak regu mahasiswa,
     kabel = titik di gedung tempat jalur dari kartunya mendarat */
  const HOP = {
    sambut: {titik: [123.5, -2.45, 0], luas: [268, 164], sempit: [246, 156], cahaya: 0, jalan: 0},
    bengkulu: {titik: [1, -3, 3], luas: [90, 62], sempit: [80, 58], cahaya: 0, jalan: 0, kabel: [-13.6, -1, 5]},
    umb: {titik: [88, -3, 6], luas: [82, 56], sempit: [66, 52], cahaya: 0, jalan: 0, kabel: [78.8, -1.4, 7]},
    kumpul: {titik: [95.4, -21, 1], luas: [24, 17.5], sempit: [17, 15], cahaya: 0, jalan: 3, kabel: [96.7, -22.4, .8]},
    lahir: {titik: [195, -25, 3.4], luas: [40, 27], sempit: [27, 25], cahaya: 1, jalan: 92, kabel: [191.8, -27.6, 4.6]},
    hosting: {titik: [172, -34, 4], luas: [40, 30], sempit: [33, 27], cahaya: 1, jalan: 95, kabel: [182.2, -34, 4.4]},
    news: {titik: [160.6, 9, 15.5], luas: [37, 40], sempit: [35, 40], cahaya: 1, jalan: 98, kabel: [167.2, 6.9, 15.6]},
    galeri: {titik: [209, 8, 5], luas: [50, 34], sempit: [45, 32], cahaya: 1, jalan: 106, kabel: [201.1, 7.6, 3.8]},
    gi: {titik: [218, -35, 5.4], luas: [34, 27], sempit: [31, 25], cahaya: 1.75, jalan: 126, kabel: [208.4, -37, 7.4]},
    gerbang: {titik: [268.5, -6, 6.5], luas: [44, 36], sempit: [38, 34], cahaya: 2, jalan: 187, kabel: [275.5, -.4, 8]},
  };
  const TINGGI_KEPALA = 67, sempit = () => { const [W, H] = Maket.ukuran(); return W < 860 && W < H * 1.25; };
  function pandangan(id) {
    const h = HOP[id], [W, H] = Maket.ukuran(), s = sempit(), [u, v] = Maket.layar(...h.titik), [lw, lh] = s ? h.sempit : h.luas; let x0 = 0, x1 = W, y0 = TINGGI_KEPALA, y1 = H;
    if (s) y1 = H * (id === "sambut" ? .47 : .5);
    else if (id === "sambut") x0 = W * .33;
    else { const p = document.querySelector(`[data-hop="${id}"] .papan`), k = p.getBoundingClientRect(); if (p.classList.contains("kiri")) x0 = k.right + 8; else x1 = k.left - 8; if (x1 - x0 < W * .4) { x0 = 0; x1 = W; } }
    const m = Math.min((x1 - x0) / lw, (y1 - y0) / lh); return {u: u - ((x0 + x1) / 2 - W / 2) / m, v: v + ((y0 + y1) / 2 - H / 2) / m, m};
  }
  let bagian = [], kiniHop = "", jelajah = false, sedangMasuk = false;
  function ukur() {
    const H = innerHeight, s = sempit();
    bagian = [...document.querySelectorAll("[data-hop]")].map(b => {
      const e = b.querySelector(".papan, .ruang-teks"), k = e.getBoundingClientRect(), atas = k.top + scrollY, bawah = atas + k.height, pas = (atas + bawah) / 2 - H * .54;
      return {id: b.dataset.hop, e, lihat: pandangan(b.dataset.hop), ...(s ? {mulai: atas - H * .62, akhir: atas - H * .3} : {mulai: Math.min(pas - H * .12, atas - H * .45), akhir: Math.max(pas + H * .12, bawah - H * .75)})};
    });
    if (bagian.length) { bagian[0].mulai = -1e9; bagian.at(-1).akhir = 1e9; } gulir(true);
  }
  // Halamannya tetap digulir browser seperti biasa; yang mengikuti hanya kamera, cahaya, dan langkah mahasiswanya.
  function gulir(langsung) {
    if (jelajah || sedangMasuk || !bagian.length) return; const y = scrollY; let i = 0; while (i < bagian.length - 1 && y > bagian[i + 1].mulai) i++;
    const a = bagian[i], b = bagian[i + 1]; let f = b && y > a.akhir ? jepit((y - a.akhir) / Math.max(1, b.mulai - a.akhir), 0, 1) : 0; if (Maket.diam()) f = Math.round(f);
    const m = mulus(f), p = a.lihat, q = b ? b.lihat : p, jarak = Math.hypot(q.u - p.u, q.v - p.v), t = {}, lg = langsung === true;
    // di antara dua gedung kameranya mundur dulu supaya perjalanannya terbaca, terutama saat meninggalkan kampus menuju CodeIn
    const mundur = Math.min(1.1, jarak * Math.max(p.m, q.m) / Maket.ukuran()[0] * .34) * Math.sin(m * Math.PI);
    t.m = Math.exp(Math.log(p.m) * (1 - m) + Math.log(q.m) * m - mundur); t.u = p.u + (q.u - p.u) * m; t.v = p.v + (q.v - p.v) * m;
    if (a.id === "kumpul" && b) { const w = Math.sin(m * Math.PI) ** 2 * .75, [u, v] = Maket.layar(95 + 93 * m, -9, 2), [W, H] = Maket.ukuran(); t.u += (u - t.u) * w; t.v += (v - (sempit() ? H * .2 / t.m : 0) - t.v) * w; }      // mengikuti regunya menyeberang
    Maket.arahkan(t, lg); const A = HOP[a.id], B = b ? HOP[b.id] : A; Maket.suasana(A.cahaya + (B.cahaya - A.cahaya) * m, lg); Maket.langkah(A.jalan + (B.jalan - A.jalan) * m, lg);
    const kini = f > .5 && b ? b.id : a.id; if (kini !== kiniHop) { kiniHop = kini; document.body.dataset.kini = kini; nuansa(); segarkan(kini); if (kini === "gi" || kini === "gerbang") siapkanKota(); if (kini === "kumpul" || kini === "lahir") Maket.kirim("jejak"); }
    siapKabel = f < .2 || f > .8; tarikKabel();
  }
  const teks = document.querySelector(".ruang-teks"), luruh = () => teks.style.setProperty("--naik", `${Math.min(scrollY, innerHeight) + Math.min(scrollY, 60)}px`);
  addEventListener("scroll", luruh, {passive: true}); luruh();
  /* ---------- jalur dari kartu ke gedungnya ----------
     Setiap kartu tersambung ke gedung yang dijelaskannya lewat jalur bersudut 45 derajat, seperti jalur di papannya.
     Warnanya emas sebelum CodeIn lahir dan biru sesudahnya. */
  const svg = (n, a) => { const e = document.createElementNS("http://www.w3.org/2000/svg", n); for (const k in a) e.setAttribute(k, a[k]); return e; }, kabel = $("kabel"), KABEL = {};
  for (const id in HOP) if (HOP[id].kabel) { const g = svg("g", {class: "kabel"}), alur = svg("path", {class: "alur", pathLength: 1}), inti = svg("path", {class: "inti", pathLength: 1}), via = svg("circle", {class: "via", r: 7}); g.append(alur, inti, via); kabel.append(g); KABEL[id] = {g, alur, inti, via}; }
  function tarikKabel() {
    for (const b of bagian) {
      const k = KABEL[b.id]; if (!k) continue; const r = b.e.getBoundingClientRect(), aktif = b.id === kiniHop && !jelajah && r.bottom > 110 && r.top < innerHeight - 40; k.g.classList.toggle("nyala", aktif && siapKabel); if (!aktif) continue;
      const [ex, ey] = Maket.dilayar(...HOP[b.id].kabel), tegak = sempit(); let sx, sy, d;
      if (tegak) { sx = jepit(ex, r.left + 40, r.right - 40); sx += ex > r.left + r.width / 2 ? -46 : 46; sy = r.top; const t = 14, q = Math.min(Math.abs(ex - sx), Math.max(0, sy - ey - t)), a = Math.sign(ex - sx); d = `M${sx} ${sy + 2}V${sy - t}l${a * q} ${-q}V${ey}`; }
      else { const kiri = b.e.classList.contains("kiri"), a = kiri ? 1 : -1; sx = kiri ? r.right : r.left; sy = jepit(ey, r.top + 46, Math.min(r.bottom - 46, innerHeight - 60)); sy += sy < r.top + r.height / 2 ? 34 : -34; const t = 22, x1 = sx + a * t, q = Math.min(Math.abs(ey - sy), Math.max(0, a * (ex - x1))); d = `M${sx - a * 2} ${sy}H${x1}l${a * q} ${Math.sign(ey - sy) * q}${q < Math.abs(ey - sy) - .5 ? `V${ey}` : ""}H${ex}`; }
      k.alur.setAttribute("d", d); k.inti.setAttribute("d", d); k.via.setAttribute("cx", ex); k.via.setAttribute("cy", ey);
    }
  }
  let siapKabel = false; Maket.setiapBingkai(tarikKabel);
  const URUT = Object.keys(HOP);
  function nuansa() {      // biru CodeIn baru muncul setelah CodeIn lahir; di gerbang kepala halamannya ikut malam
    const c = Maket.tujuanCahaya ? Maket.tujuanCahaya() : 0; document.body.classList.toggle("sebelum-lahir", !jelajah && URUT.indexOf(kiniHop) < URUT.indexOf("lahir")); document.body.classList.toggle("malam", c > 1.5);
  }

  /* ---------- permintaan yang terlihat ---------- */
  const terakhir = {}, SUMBER = {hosting: "/api/rumah", news: "/api/clusters?hours=24&top=5", galeri: "/api/acara", gerbang: "/api/kota/ramai"}, SERAT = {hosting: "hosting", news: "news", galeri: "acara", gerbang: "kota", gi: "gi"};
  async function minta(id, jalur, batas) { terakhir[id] = Date.now(); const d = await ambil(jalur, batas); Maket.kirim(SERAT[id]); return d; }
  function segarkan(id) { if (id === "gi") Maket.kirim("gi"); if (SUMBER[id] && Date.now() - (terakhir[id] || 0) > 20000) minta(id, SUMBER[id], 6000).catch(() => { /* keadaannya sudah tertulis di papan */ }); }

  /* ---------- isi papan ---------- */
  async function proyek() {
    const w = $("proyek-tayang"); memuat(w, "Memuat proyek yang tayang…");
    try {
      const d = await minta("hosting", SUMBER.hosting), daftar = (Array.isArray(d) ? d : []).filter(p => p && p.nama);
      if (!daftar.length) { kosong(w, "Belum ada proyek yang tayang. Yang pertama bisa jadi punyamu."); return; }
      daftar.sort((a, b) => (b.minggu_ini - a.minggu_ini) || (b.apresiasi_count || 0) - (a.apresiasi_count || 0)); const ul = el("ul", "proyek-tayang");
      for (const p of daftar.slice(0, 3)) { const li = el("li"), a = tautan(null, `/hosting/${encodeURIComponent(p.nama)}`); a.append(el("b", null, p.judul || p.nama), el("span", null, p.domain || `${p.nama}.${DOMAIN}`)); li.append(a); ul.append(li); }
      w.replaceChildren(ul); if (daftar.length > 3) w.append(el("p", "redup", `Dan ${daftar.length - 3} proyek lain di direktori.`)); selesai(w);
    } catch (e) { galat(w, "Daftar proyek belum bisa dimuat karena servernya tidak menjawab.", proyek); }
  }
  async function server() {
    const w = $("status-server");
    try { const d = await ambil("/api/kota/menara", 8000); if (!d || typeof d.jumlah !== "number") throw new Error("bentuk"); w.textContent = d.sehat ? `Server normal: ${d.normal} dari ${d.jumlah} layanan berjalan.` : `${d.normal} dari ${d.jumlah} layanan berjalan, sisanya bermasalah.`; w.classList.toggle("sehat", !!d.sehat); w.classList.toggle("gangguan", !d.sehat); }
    catch (e) { w.textContent = "Status server belum terbaca dari koneksimu."; w.classList.add("gangguan"); }
  }
  async function kabar() {
    const w = $("kabar-ramai"); memuat(w, "Memuat kabar…");
    try {
      const d = await minta("news", SUMBER.news), daftar = (Array.isArray(d) ? d : []).filter(k => k && k.title); layarBerita(daftar);
      if (!daftar.length) { kosong(w, "Belum ada kabar yang ramai dalam 24 jam terakhir."); return; }
      const ol = el("ol", "kabar-ramai"); for (const k of daftar.slice(0, 3)) { const li = el("li"); li.append(el("b", null, k.title), el("span", null, [k.category && k.category[0].toUpperCase() + k.category.slice(1), k.item_count > 1 ? `${k.item_count} berita` : ""].filter(Boolean).join(", "))); ol.append(li); }
      w.replaceChildren(ol); selesai(w);
    } catch (e) { layarBerita([]); galat(w, "Kabarnya belum bisa dimuat.", kabar); }
  }
  async function acaraDekat() {
    const w = $("acara-dekat"); memuat(w, "Memuat acara…");
    try {
      const daftar = (await minta("galeri", SUMBER.galeri)).acara || [], hari = new Date().toLocaleDateString("sv-SE", {timeZone: "Asia/Jakarta"}), a = daftar.find(x => x.buka && x.tanggal >= hari) || daftar.find(x => x.tanggal >= hari);
      if (!a) { kosong(w, "Belum ada acara terjadwal. Pengumuman berikutnya muncul di sini dan di Instagram @codein_community."); return; }
      const kotak = el("article", "acara-kartu"), isi = el("div"); isi.append(el("h4", null, a.judul), el("p", null, [tglPanjang(a.tanggal), a.jam].filter(Boolean).join(", "))); if (a.tempat) isi.append(el("p", "redup", a.tempat));
      isi.append(el("p", "kursi", a.kuota ? (a.sisa === 0 ? "Kursi sudah penuh" : `Sisa ${a.sisa} dari ${a.kuota} kursi`) : (a.buka ? "Pendaftaran terbuka" : "Pendaftaran ditutup")), tautan(a.buka ? "Daftar acara ini" : "Lihat detail acara", `/acara#acara-${a.id}`, "tbl utama")); kotak.append(kalender(a.tanggal), isi); w.replaceChildren(kotak); selesai(w);
    } catch (e) { galat(w, "Jadwal acara belum bisa dimuat karena servernya tidak menjawab.", acaraDekat); }
  }
  async function fotoTerbaru() {
    const w = $("foto-terbaru");
    try {
      const album = await ambil("/api/galeri-komunitas/album"), semua = (Array.isArray(album) ? album : []).flatMap(a => (a.photos || []).map(f => ({...f, album: a.judul}))); semua.sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)) || b.id - a.id); bingkaiFoto(semua);
      if (!semua.length) { w.replaceChildren(); return; }
      const strip = el("div", "foto-strip"); for (const f of semua.slice(0, 3)) { const a = tautan(null, "/acara#galeri"), i = el("img"); i.src = foto(f.id); i.alt = f.judul || `Foto kegiatan ${f.album || "CodeIn"}`; i.loading = "lazy"; i.width = f.lebar || 400; i.height = f.tinggi || 300; a.append(i); strip.append(a); } w.replaceChildren(strip); selesai(w);
    } catch (e) { galat(w, "Foto kegiatan belum bisa dimuat.", fotoTerbaru); }
  }
  async function ramai() { try { const d = await minta("gerbang", SUMBER.gerbang, 6000); $("orang-kota").textContent = typeof d.orang === "number" && d.orang > 0 ? `Sekarang ada ${d.orang} orang di sana.` : ""; } catch (e) { $("orang-kota").textContent = ""; } }

  /* ---------- yang menempel di gedung ---------- */
  const layar = el("div", "layar-berita"); let giliran = 0, isiLayar = [], jamLayar = 0;
  function layarBerita(daftar) { isiLayar = daftar.slice(0, 5); giliran = 0; gantiLayar(); clearInterval(jamLayar); if (isiLayar.length > 1) jamLayar = setInterval(() => { if (!document.hidden && !Maket.diam()) { giliran = (giliran + 1) % isiLayar.length; gantiLayar(); } }, 6000); }
  function gantiLayar() { const k = isiLayar[giliran]; layar.replaceChildren(el("span", "lb-atas", k ? (k.category || "kabar") : "CodeIn News"), el("b", null, k ? k.title : "Belum ada kabar ramai saat ini"), el("span", "lb-bawah", "news.codeinhub.my.id")); }
  function bingkaiFoto(semua) { semua.slice(0, 4).forEach((f, i) => { const b = el("div", "bingkai"), g = el("img"); g.src = foto(f.id); g.alt = ""; g.decoding = "async"; g.onerror = () => b.remove(); b.append(g); Maket.bidang(b, 203.1 + i * 4.75 - 1.93, 7.72, 5.98, 3.86, 4.26); }); }
  const GEDUNG = [["Bengkulu", null, [-6, 12, 12], 0], ["Kampus 1 UMB", null, [86, 14, 19], 0], ["Pantai Panjang", null, [-66, -13, 9]], ["Pulau Tikus", null, [217, -98, 15]], ["CodeIn City", "/kota", [268, 1, 19]], ["Hosting", "/hosting", [166, -29, 13.5]], ["CodeIn News", "https://news.codeinhub.my.id/", [161, 10, 34]], ["Galeri Komunitas", "/acara", [198, 12, 14]], ["Galeri Investasi FT", "/galeri-investasi", [218, -30, 16]]];
  function pasangLabel() { for (const [nama, href, p] of GEDUNG) { const a = el(href ? "a" : "span", "label-gedung", nama); if (href) a.href = href; $("label-dunia").append(a); Maket.label(a, ...p, () => jelajah); } }

  /* ---------- jelajah bebas ---------- */
  const latar = $("latar"), jari = new Map(); let geser = null;
  function aturKamera(c) { const [W, H] = Maket.ukuran(), m = jepit(c.m, Math.min(W / 318, H / 186) * .95, 42); const u = jepit(c.u, -74, 214), v = jepit(c.v, -134, 34); Maket.arahkan({u, v, m}); Maket.suasana(m < Math.min(W / 250, H / 150) * 1.6 ? 0 : u < 92 ? 0 : u < 112 ? (u - 92) / 20 : u < 158 ? 1 : u < 176 ? 1 + (u - 158) / 18 : 2); nuansa(); }
  function zoom(f, x, y) { const c = Maket.tujuan(), [W, H] = Maket.ukuran(), px = (x ?? W / 2) - W / 2, py = H / 2 - (y ?? H / 2), m = c.m * f, u = c.u + px / c.m - px / m, v = c.v + py / c.m - py / m; aturKamera({u, v, m}); }
  let gulirLama = 0;
  function bukaJelajah(b) {
    jelajah = b; if (b) gulirLama = scrollY; document.body.classList.toggle("jelajah", b); $("alat-jelajah").hidden = !b; $("isi").inert = b; document.querySelector(".kaki").inert = b;
    if (b) { const c = Maket.tujuan(), [W, H] = Maket.ukuran(); aturKamera(sempit() ? {u: 126, v: -58, m: W / 130} : {u: 80, v: -44, m: Math.min(W / 318, H / 186)}); $("btn-selesai").focus({preventScroll: true}); } else { scrollTo(0, gulirLama); ukur(); gulir(false); $("btn-jelajah").focus({preventScroll: true}); }
    nuansa();
  }
  latar.addEventListener("pointerdown", e => { if (!jelajah || e.target.closest("a")) return; latar.setPointerCapture(e.pointerId); jari.set(e.pointerId, [e.clientX, e.clientY]); geser = null; });
  latar.addEventListener("pointermove", e => {
    const p = jari.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1], c = Maket.tujuan();
    if (jari.size === 2) { const [q] = [...jari].filter(([k]) => k !== e.pointerId).map(([, v]) => v), d0 = Math.hypot(p[0] - q[0], p[1] - q[1]), d1 = Math.hypot(e.clientX - q[0], e.clientY - q[1]); if (d0 > 10) zoom(d1 / d0, (e.clientX + q[0]) / 2, (e.clientY + q[1]) / 2); const n = Maket.tujuan(); aturKamera({u: n.u - dx / 2 / n.m, v: n.v + dy / 2 / n.m, m: n.m}); }
    else aturKamera({u: c.u - dx / c.m, v: c.v + dy / c.m, m: c.m}); jari.set(e.pointerId, [e.clientX, e.clientY]);
  });
  for (const n of ["pointerup", "pointercancel"]) latar.addEventListener(n, e => jari.delete(e.pointerId));
  latar.addEventListener("wheel", e => { if (!jelajah) return; e.preventDefault(); zoom(Math.exp(-e.deltaY * .0016), e.clientX, e.clientY); }, {passive: false});
  addEventListener("keydown", e => { if (!jelajah) return; const c = Maket.tujuan(), s = 90 / c.m, g = {ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, s], ArrowDown: [0, -s]}[e.key]; if (g) { e.preventDefault(); aturKamera({u: c.u + g[0], v: c.v + g[1], m: c.m}); } else if (e.key === "+" || e.key === "=") zoom(1.35); else if (e.key === "-") zoom(1 / 1.35); else if (e.key === "Escape") bukaJelajah(false); });
  $("btn-jelajah").addEventListener("click", () => bukaJelajah(true)); $("btn-selesai").addEventListener("click", () => bukaJelajah(false)); $("btn-dekat").addEventListener("click", () => zoom(1.5)); $("btn-jauh").addEventListener("click", () => zoom(1 / 1.5));

  /* ---------- masuk CodeIn City ----------
     Tautan ke kota tetap tautan biasa. Kalau petanya hidup, kliknya membawa kamera menembus gerbang dulu, dan 3D-nya berubah jadi piksel
     sampai menyambung dengan layar pertama di /kota (js/masuk.js). Berkas kotanya sudah diambil lebih dulu supaya sambungannya cepat. */
  let sudahDisiapkan = false;
  async function siapkanKota() {
    if (sudahDisiapkan || (navigator.connection && navigator.connection.saveData)) return; sudahDisiapkan = true; Masuk.siapkan().catch(() => { sudahDisiapkan = false; });
    try { const h = new DOMParser().parseFromString(await (await fetch("/kota")).text(), "text/html"); for (const e of h.querySelectorAll("script[src], link[rel=stylesheet]")) { const l = el("link"); l.rel = "prefetch"; l.as = e.src ? "script" : "style"; l.href = new URL(e.getAttribute("src") || e.getAttribute("href"), location.origin + "/kota").pathname; document.head.append(l); } } catch (e) { /* nanti dimuat biasa */ }
  }
  const keKota = e => { const a = e.target instanceof Element && e.target.closest('a[href="/kota"]'); return a || null; };
  for (const n of ["pointerover", "focusin", "touchstart"]) document.addEventListener(n, e => { if (keKota(e)) siapkanKota(); }, {passive: true});
  document.addEventListener("click", async e => {
    const a = keKota(e); if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    if (sedangMasuk || !Maket.siap() || Maket.diam() || matchMedia("(prefers-reduced-motion: reduce)").matches || !document.body.classList.contains("maket-siap")) return;      // klik kedua langsung pindah
    e.preventDefault(); sedangMasuk = true; document.body.classList.add("masuk-kota"); $("kabar-masuk").textContent = "Membuka CodeIn City…"; siapkanKota();
    const siap = await Promise.race([Masuk.siapkan().then(() => true, () => false), new Promise(ok => setTimeout(() => ok(false), 1500))]); if (!siap) { location.assign(a.href); return; }
    await Maket.terobos({kotak: Masuk.ukuranKotak(), saatTutup() { const k = Masuk.tutupi($("tutup-kota")); if (k) requestAnimationFrame(() => $("tutup-kota").classList.add("nyala")); }});
    Masuk.tandai(); location.assign(a.href);
  });
  addEventListener("pageshow", e => { if (!e.persisted) return; sedangMasuk = false; document.body.classList.remove("masuk-kota"); $("tutup-kota").classList.remove("nyala"); $("kabar-masuk").textContent = ""; Masuk.buang(); if (Maket.siap()) { Maket.batalTerobos(); ukur(); } });

  /* ---------- mulai ---------- */
  const tombol = $("btn-diam"), tulisTombol = () => { const d = Maket.diam(); tombol.textContent = d ? "Jalankan gerak" : "Hentikan gerak"; tombol.setAttribute("aria-pressed", String(d)); };
  tombol.addEventListener("click", () => { Maket.aturDiam(!Maket.diam()); tulisTombol(); gulir(true); });
  addEventListener("scroll", () => gulir(false), {passive: true}); new ResizeObserver(ukur).observe($("isi")); addEventListener("resize", () => jelajah ? aturKamera(Maket.tujuan()) : ukur());
  ukur(); const awal = Maket.tujuan();
  const maket = Maket.mulai({pandangan: awal})
    .then(() => { tombol.hidden = false; tulisTombol(); $("btn-jelajah").hidden = false; layar.setAttribute("aria-hidden", "true"); Maket.bidang(layar, 159.8 - 7.4, 6.98, 20.2, 14.8, 8.2); gantiLayar(); pasangLabel(); ukur(); })
    .catch(e => { console.warn("Maket tidak bisa dijalankan:", e.message); });
  // permintaan data berangkat setelah maketnya siap (paling lama menunggu 1,2 detik), supaya cahayanya di jalur serat terlihat
  Promise.race([maket, new Promise(ok => setTimeout(ok, 1200))]).then(() => { proyek(); server(); kabar(); acaraDekat(); fotoTerbaru(); ramai(); });
})();

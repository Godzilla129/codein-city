/* CodeIn · Pusat data piksel di halaman Hosting.
   Satu rak = satu proyek yang tayang (data asli dari /api/rumah). Kiri: rak situs statis (lampu hijau). Kanan: kontainer
   backend di VM tenant (lampu emas). Robot kecil berjalan ke rak secara acak dan "memeriksa"-nya (lampu rak berkedip),
   sebagai gambaran server yang hidup dirawat. Rak bisa diarahkan kursor (nama proyek tampil) dan diklik (halaman proyek).
   Gerak hanya untuk ilustrasi; dimatikan saat prefers-reduced-motion, dan berhenti saat kanvas tidak terlihat.
   Semua digambar di kanvas 320 px lebar lalu diperbesar tajam (image-rendering: pixelated). */
const PusatData = (() => {
  const W = 320, PER_BARIS = 6, RAK_W = 18, RAK_H = 34, JARAK = 5, LORONG = 16;
  const ZONA = {statis: 10, full: 170};              // x awal tiap zona
  const WARNA = {lantai1: "#151A33", lantai2: "#181E3A", rak: "#2B3150", rakTepi: "#0B0E1E", rakSorot: "#E9A23B",
    celah: "#1E2444", statis: "#8FE3B0", full: "#E9A23B", mati: "#3A4166", robot: "#CFCADB", robotGelap: "#6E6A86", mata: "#6FB4FF",
    paket: "#E9A23B", label: "#4A5178"};
  const diam = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sentuh = matchMedia("(hover: none)").matches;        // hanya untuk teks petunjuk awal
  let jariTerakhir = "mouse";                                 // jenis pointer terakhir: sentuhan = ketuk sekali untuk info, ketuk lagi untuk membuka
  const PETUNJUK = sentuh ? "Ketuk sebuah rak untuk melihat proyeknya." : "Arahkan kursor ke sebuah rak untuk melihat proyeknya.";

  let kanvas, ctx, info, rak = [], robot = [], sorot = null, H = 170, jalan = false, terlihat = true, waktuLalu = 0, jadi = false;

  function tata(proyek) {
    const s = proyek.filter(p => p.tipe !== "full"), f = proyek.filter(p => p.tipe === "full");
    const baris = Math.max(2, Math.ceil(s.length / PER_BARIS), Math.ceil(f.length / PER_BARIS));   // minimal 2 baris: ruangan terbaca sebagai pusat data, slot kosong digambar rak mati
    H = 26 + baris * (RAK_H + LORONG + 8) + 8;
    kanvas.height = H;
    rak = [];
    const taruh = (daftar, jenis) => {
      const n = Math.max(daftar.length, baris * PER_BARIS);    // sisa slot digambar rak mati (slot kosong), bukan proyek
      for (let i = 0; i < n; i++) {
        const b = Math.floor(i / PER_BARIS), k = i % PER_BARIS;
        rak.push({x: ZONA[jenis] + k * (RAK_W + JARAK), y: 22 + b * (RAK_H + LORONG + 8), jenis, p: daftar[i] || null,
          kedip: Math.random() * 3, lampu: Array.from({length: 5}, () => Math.random() < .7)});
      }
    };
    taruh(s, "statis"); taruh(f, "full");
    const target = rak.filter(r => r.p);
    const jumlahRobot = Math.min(3, Math.max(1, Math.ceil(target.length / 4)));
    robot = Array.from({length: jumlahRobot}, (_, i) => ({x: 156 + i * 4, y: H - 14, tujuan: null, tunggu: i * 1.2, bawa: false, arah: 1, langkah: 0}));
  }

  function lorongY(r) { return r.y + RAK_H + 5; }

  function pilihTujuan(b) {
    const isi = rak.filter(r => r.p);
    const daftar = isi.length ? isi : rak;
    const r = daftar[Math.floor(Math.random() * daftar.length)];
    // rute: ke koridor tengah, turun/naik ke lorong rak, lalu ke depan rak
    b.rute = [{x: 160, y: b.y}, {x: 160, y: lorongY(r)}, {x: r.x + RAK_W / 2 - 3, y: lorongY(r)}];
    b.tujuan = r; b.bawa = Math.random() < .5;
  }

  function gerak(dt) {
    for (const r of rak) r.kedip += dt;
    for (const b of robot) {
      if (b.tunggu > 0) { b.tunggu -= dt; continue; }
      if (!b.rute || !b.rute.length) {
        if (b.tujuan) { b.tujuan.periksa = 1.2; b.tujuan = null; b.tunggu = 1 + Math.random() * 1.5; continue; }
        pilihTujuan(b); continue;
      }
      const t = b.rute[0], dx = t.x - b.x, dy = t.y - b.y, d = Math.hypot(dx, dy), v = 30 * dt;
      if (d <= v) { b.x = t.x; b.y = t.y; b.rute.shift(); }
      else { b.x += dx / d * v; b.y += dy / d * v; if (Math.abs(dx) > .1) b.arah = Math.sign(dx); }
      b.langkah += dt;
    }
    for (const r of rak) if (r.periksa > 0) r.periksa -= dt;
  }

  function kotak(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }

  function gambar() {
    // lantai ubin besar 16 px: dua nada gelap, cukup untuk terasa "ruang server" tanpa menyaingi rak
    for (let y = 0; y < H; y += 16) for (let x = 0; x < W; x += 16) kotak(x, y, 16, 16, ((x + y) / 16) % 2 ? WARNA.lantai1 : WARNA.lantai2);
    kotak(158, 0, 4, H, "#10142A");                                    // koridor tengah
    for (const r of rak) {
      const aktif = !!r.p, sor = sorot === r;
      kotak(r.x - 1, r.y - 1, RAK_W + 2, RAK_H + 2, sor ? WARNA.rakSorot : WARNA.rakTepi);
      kotak(r.x, r.y, RAK_W, RAK_H, WARNA.rak);
      for (let i = 0; i < 5; i++) {
        const sy = r.y + 3 + i * 6;
        kotak(r.x + 2, sy, RAK_W - 4, 4, WARNA.celah);
        let nyala = aktif && r.lampu[i];
        if (aktif && !diam) nyala = nyala !== (Math.sin(r.kedip * (2 + i) + i) > .85);
        if (r.periksa > 0 && !diam) nyala = Math.floor(r.periksa * 8) % 2 === 0;
        kotak(r.x + RAK_W - 6, sy + 1, 2, 2, nyala ? WARNA[r.jenis] : WARNA.mati);
        kotak(r.x + 4, sy + 1, 6, 1, "#3A4166");
      }
    }
    for (const b of robot) {
      const x = Math.round(b.x), y = Math.round(b.y), ayun = !diam && b.rute && b.rute.length ? Math.floor(b.langkah * 8) % 2 : 0;
      kotak(x, y - 9, 6, 6, WARNA.robot);                               // kepala
      kotak(x + (b.arah > 0 ? 3 : 1), y - 7, 2, 2, WARNA.mata);
      kotak(x + 2, y - 11, 2, 2, WARNA.robotGelap);                      // antena
      kotak(x - 1, y - 3, 8, 4, WARNA.robotGelap);                       // badan
      kotak(x + ayun, y + 1, 2, 2, WARNA.robot); kotak(x + 4 - ayun, y + 1, 2, 2, WARNA.robot);
      if (b.bawa) kotak(x + 6, y - 4, 3, 3, WARNA.paket);
    }
  }

  function putar(t) {
    if (!jalan) return;
    const dt = Math.min(.05, (t - waktuLalu) / 1000 || 0); waktuLalu = t;
    if (terlihat && !document.hidden) { gerak(dt); gambar(); }
    requestAnimationFrame(putar);
  }

  function rakDi(ev) {
    const b = kanvas.getBoundingClientRect(), x = (ev.clientX - b.left) * W / b.width, y = (ev.clientY - b.top) * H / b.height;
    return rak.find(r => r.p && x >= r.x - 1 && x <= r.x + RAK_W + 1 && y >= r.y - 1 && y <= r.y + RAK_H + 1) || null;
  }
  function teksRak(r) {
    const p = r.p;
    const jenis = p.tipe === "full" ? `backend ${({php: "PHP", node: "Node.js", python: "Python"})[p.runtime] || ""} ${p.versi || ""}`.trim() : "situs statis";
    return `${p.judul} · ${p.domain || p.nama + "." + Situs.DOMAIN} · ${jenis}. ${jariTerakhir === "mouse" ? "Klik" : "Ketuk lagi"} untuk membuka halaman proyek.`;
  }

  function mulai(el, elInfo, proyek) {
    kanvas = el; ctx = el.getContext("2d"); info = elInfo;
    tata(proyek);
    if (!jadi) {
      jadi = true;
      kanvas.addEventListener("pointerdown", ev => { jariTerakhir = ev.pointerType || "mouse"; });
      kanvas.addEventListener("pointermove", ev => {
        if (ev.pointerType !== "mouse") return;                // sentuhan juga memicu gerak semu; sorotan dari sentuhan diatur di klik
        jariTerakhir = "mouse";
        const r = rakDi(ev);
        if (r !== sorot) { sorot = r; info.textContent = r ? teksRak(r) : PETUNJUK; if (diam) gambar(); }
        kanvas.style.cursor = r ? "pointer" : "default";
      });
      kanvas.addEventListener("pointerleave", ev => { if (ev.pointerType === "mouse") { sorot = null; if (diam) gambar(); } });
      kanvas.addEventListener("click", ev => {
        const r = rakDi(ev);
        if (!r) return;
        if (jariTerakhir !== "mouse" && r !== sorot) { sorot = r; info.textContent = teksRak(r); if (diam) gambar(); return; }
        location.href = `/hosting/${encodeURIComponent(r.p.nama)}`;
      });
      if ("IntersectionObserver" in window) new IntersectionObserver(e => { terlihat = e[0].isIntersecting; }).observe(kanvas);
    }
    info.textContent = proyek.length ? PETUNJUK : "Belum ada proyek yang tayang. Rak-rak ini menunggu proyek pertamamu.";
    gambar();
    if (!diam && !jalan) { jalan = true; requestAnimationFrame(t => { waktuLalu = t; putar(t); }); }
  }

  return {mulai};
})();

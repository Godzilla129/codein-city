/* CodeIn City · warga, jadwal WIB lintas-area, berteduh saat hujan, dialog kondisional, & satwa 4 area (Dunia v4).
   Jadwal ada di KOTA.warga (config.js), dibagi empat waktu WIB (KOTA.waktu): pagi, siang, sore, malam (+ sub-jendela `setelah`).
   Pathfinding A* membaca layer `tabrakan` (fallback `rintangan`) + seluruh kotak `padat` pada SEMUA peta luar
   (kota, perumahan, hutan, pantai), sehingga 0 NPC dan 0 hewan menembus tabrakan. */

const Warga = (() => {
  const T = KOTA.ubin, JARAK_SAPA = 24;
  const ARAH4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const NAMA_RUANG = {
    kota: "Pusat Kota", perumahan: "Desa Warga", hutan: "Hutan Bengkulu", pantai: "Pantai Panjang",
    toko: "Toko Mbak Tika", toko_alat: "Toko Alat", markas: "Markas CodeIn", galeri: "Galeri Showcase", arcade: "Game Center", gi: "Galeri Investasi GI FT",
  };

  let daftar = [], hewanList = [], hewanPeta = {kucing: [0, 1], "kucing-hitam": [2, 3], anjing: [4, 5]};
  let adegan = null, ruang = "kota", grid = null, airGrid = null, komp = null, W = 0, H = 0;
  let dindingRects = [], pintuRects = [], zonaHewanMap = {};
  let waktuKini = null, jamKini = 0, basahKini = false, cekWaktu = 0;
  let rumah = {};          // nama penghuni -> tile di depan pintu rumahnya
  let tempat = {};         // id titik "tempat" di peta -> tile
  let tamu = [];           // warga tambahan (redaktur CodeIn News yang sedang keliling kota)
  const MIN_JARAK_NPC = 34;      // >= 2 ubin (32 px) + 2 px margin aman antar NPC
  const MIN_JARAK_DINDING = 16;  // >= 1 ubin (16 px) dari dinding bangunan & kotak pintu

  // Baca metadata hewan.json (15 jenis satwa CC0 + piksel internal)
  fetch("assets/sprites/hewan.json", {headers: {Accept: "application/json"}})
    .then(r => r.ok ? r.json() : null)
    .then(d => {
      if (!d) return;
      const sumber = d.hewan || d.sprites || d.jenis || d;
      for (const [k, v] of Object.entries(sumber)) {
        if (Array.isArray(v) && v.length >= 2) hewanPeta[k] = v.slice(0, 2).map(Number);
        else if (v && Array.isArray(v.frames) && v.frames.length >= 2) hewanPeta[k] = v.frames.slice(0, 2).map(Number);
        else if (v && typeof v.frameStart === "number") hewanPeta[k] = [v.frameStart, v.frameStart + 1];
        else if (v && typeof v.start === "number") hewanPeta[k] = [v.start, v.start + 1];
      }
      if (adegan && Kota.luar() && !hewanList.length) buatHewanKota();
    }).catch(() => {});

  const tengah = (x, y) => [x * T + 8, y * T + 12];
  const tileDari = s => [Math.floor(s.x / T), Math.floor(s.y / T)];
  const arahDari = (dx, dy) => Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "kiri" : "kanan") : (dy < 0 ? "atas" : "bawah");
  const acak = (a, b) => a + Math.random() * (b - a);
  const titik = v => typeof v === "string" ? tempat[v] || null : (Array.isArray(v) ? v : null);
  const sedangBasah = () => typeof Cuaca !== "undefined" && typeof Cuaca.basah === "function" && Cuaca.basah();

  /* ---------- peta biaya & tabrakan untuk SEMUA peta luar (tabrakan/rintangan + padat + airGrid) ---------- */
  function bangunGrid(peta) {
    W = peta.width; H = peta.height;
    grid = new Float32Array(W * H);
    airGrid = new Uint8Array(W * H);
    const lajur = new Set(), rute = peta.getObjectLayer("rute");
    for (const o of rute ? rute.objects : []) {
      const pts = (o.polyline || []).map(q => [o.x + q.x, o.y + q.y]);
      for (let i = 1; i < pts.length; i++) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
        if (y0 === y1) {
          const r = Math.floor((y0 - 1) / T);
          for (let x = Math.max(0, Math.floor(Math.min(x0, x1) / T)); x <= Math.min(W - 1, Math.floor(Math.max(x0, x1) / T)); x++) {
            lajur.add(r * W + x); lajur.add((r - 1) * W + x);
          }
        } else {
          const c = Math.floor(x0 / T);
          for (let y = Math.max(0, Math.floor(Math.min(y0, y1) / T)); y <= Math.min(H - 1, Math.floor(Math.max(y0, y1) / T)); y++) {
            lajur.add(y * W + c);
          }
        }
      }
    }
    const namaBlok = peta.getLayer("tabrakan") ? "tabrakan" : (peta.getLayer("rintangan") ? "rintangan" : null);
    const adaTanah = !!peta.getLayer("tanah");
    const adaNaungan = !!peta.getLayer("naungan");
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const keras = namaBlok ? peta.getTileAt(x, y, true, namaBlok) : null;
      const dasar = adaTanah ? peta.getTileAt(x, y, true, "tanah") : null;
      if (dasar && ((dasar.properties && dasar.properties.air) || dasar.index === 562)) {
        airGrid[y * W + x] = 1;
      }
      if (keras && keras.index > 0) { grid[y * W + x] = 0; continue; }
      grid[y * W + x] = lajur.has(y * W + x) ? 5 : (dasar && dasar.properties && dasar.properties.rumput) ? 2 : 1;
      // Ubin naungan (badan tertutup kanopi/atap/tenda): boleh dilewati, tapi biayanya tinggi dan
      // tidak dipilih sebagai tempat berdiri (cocokKetat menolak biaya > 2), jadi NPC tidak tampil setengah badan.
      const teduh = adaNaungan ? peta.getTileAt(x, y, true, "naungan") : null;
      if (teduh && teduh.index > 0) grid[y * W + x] = Math.max(grid[y * W + x], 4);
    }
    // Cap semua kotak objek layer `padat` sebagai 0 (tak boleh dilalui NPC maupun hewan darat)
    dindingRects = [];
    pintuRects = [];
    const padatLap = peta.getObjectLayer("padat");
    for (const o of padatLap ? padatLap.objects : []) {
      const x0 = Math.max(0, Math.floor(o.x / T));
      const y0 = Math.max(0, Math.floor(o.y / T));
      const x1 = Math.min(W - 1, Math.floor(Math.max(o.x, o.x + o.width - 1) / T));
      const y1 = Math.min(H - 1, Math.floor(Math.max(o.y, o.y + o.height - 1) / T));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) grid[y * W + x] = 0;
      // Simpan dinding bangunan / lapak besar untuk jaminan jarak >= 1 ubin dari dinding
      if (o.width >= 24 || o.height >= 24) {
        dindingRects.push([o.x, o.y, o.x + o.width, o.y + o.height]);
      }
    }
    for (const p of Kota.pintu()) {
      if (p.tujuan === "ladang" || p.tujuan === "lahan" || p.w > 120 || p.h > 80) continue;
      pintuRects.push([p.x, p.y, p.x + p.w, p.y + p.h]);
    }
    // Baca poligon ketat zona jelajah hewan (`zona_hewan`) dari .tmj
    zonaHewanMap = {};
    const zhLap = peta.getObjectLayer("zona_hewan");
    for (const o of zhLap ? zhLap.objects : []) {
      const rawPts = Array.isArray(o.polygon) && o.polygon.length >= 3
        ? o.polygon.map(q => [o.x + q.x, o.y + q.y])
        : (o.width > 0 && o.height > 0 ? [[o.x, o.y], [o.x + o.width, o.y], [o.x + o.width, o.y + o.height], [o.x, o.y + o.height]] : null);
      if (!rawPts) continue;
      const pr = Object.fromEntries((o.properties || []).map(p => [p.name, p.value]));
      const id = pr.id || o.name;
      const xs = rawPts.map(p => p[0]), ys = rawPts.map(p => p[1]);
      zonaHewanMap[id] = {
        id, pts: rawPts, air: !!pr.air,
        minX: Math.min(...xs), maxX: Math.max(...xs),
        minY: Math.min(...ys), maxY: Math.max(...ys),
      };
    }
    // Komponen terhubung (connected components)
    komp = new Int32Array(W * H).fill(-1);
    for (let i = 0, n = 0; i < W * H; i++) if (grid[i] && komp[i] < 0) {
      const tumpuk = [i]; komp[i] = n;
      while (tumpuk.length) {
        const c = tumpuk.pop(), cx = c % W, cy = (c / W) | 0;
        for (const [dx, dy] of ARAH4) {
          const nx = cx + dx, ny = cy + dy, k = ny * W + nx;
          if (biaya(nx, ny) && komp[k] < 0) { komp[k] = n; tumpuk.push(k); }
        }
      }
      n++;
    }
  }
  const biaya = (x, y) => (!grid || x < 0 || y < 0 || x >= W || y >= H) ? 0 : grid[y * W + x];
  const adalahAir = (x, y) => !!(airGrid && x >= 0 && y >= 0 && x < W && y < H && airGrid[y * W + x]);

  function jarakKeRect(px, py, r) {
    const dx = Math.max(r[0] - px, 0, px - r[2]);
    const dy = Math.max(r[1] - py, 0, py - r[3]);
    return Math.hypot(dx, dy);
  }
  function bebasDinding(tx, ty) {
    if (!biaya(tx, ty)) return false;
    const [px, py] = tengah(tx, ty);
    for (const r of dindingRects) {
      if (jarakKeRect(px, py, r) < MIN_JARAK_DINDING) return false;
    }
    for (const r of pintuRects) {
      if (px >= r[0] && px <= r[2] && py >= r[1] && py <= r[3]) return false;
    }
    return true;
  }
  function terpisahDariLain(px, py, sendiri, minJarak = MIN_JARAK_NPC) {
    for (const o of daftar) {
      if (o === sendiri || o.diRumah || !o.s || !o.s.visible) continue;
      if (Math.hypot(px - o.s.x, py - o.s.y) < minJarak) return false;
    }
    return true;
  }
  function dalamPoligon(x, y, poly) {
    if (!poly || x < poly.minX || x > poly.maxX || y < poly.minY || y > poly.maxY) return false;
    let inside = false;
    const pts = poly.pts;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-9) + xi)) inside = !inside;
    }
    return inside;
  }

  function cariTileAman([x0, y0], sendiri, r = 0, minJarak = MIN_JARAK_NPC) {
    if (!grid) return [x0, y0];
    const pusat = terdekat([x0, y0], -1, 10) || [x0, y0];
    const kPusat = komp[pusat[1] * W + pusat[0]];
    const cocokKetat = (x, y) => {
      const k = biaya(x, y);
      if (!k || k > 2 || (kPusat >= 0 && komp[y * W + x] !== kPusat)) return false;
      if (!bebasDinding(x, y)) return false;
      const [px, py] = tengah(x, y);
      return terpisahDariLain(px, py, sendiri, minJarak);
    };
    if (r > 0) {
      for (let i = 0; i < 24; i++) {
        const x = pusat[0] + Math.round(acak(-r, r)), y = pusat[1] + Math.round(acak(-r, r));
        if (cocokKetat(x, y)) return [x, y];
      }
    } else if (cocokKetat(pusat[0], pusat[1])) {
      return pusat;
    }
    // Pencarian melingkar terdekat yang memenuhi bebasDinding + terpisahDariLain
    for (let rad = 1; rad <= 10; rad++) {
      let hasil = null, best = Infinity;
      for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
        const x = pusat[0] + dx, y = pusat[1] + dy;
        if (!cocokKetat(x, y)) continue;
        const j = Math.abs(dx) + Math.abs(dy);
        if (j < best) { best = j; hasil = [x, y]; }
      }
      if (hasil) return hasil;
    }
    // Cadangan bila ruang sangat padat: minimal walkable & terpisah >= 32 px
    for (let rad = 0; rad <= 10; rad++) {
      for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
        const x = pusat[0] + dx, y = pusat[1] + dy;
        if (!biaya(x, y) || (kPusat >= 0 && komp[y * W + x] !== kPusat)) continue;
        const [px, py] = tengah(x, y);
        if (terpisahDariLain(px, py, sendiri, 32)) return [x, y];
      }
    }
    return pusat;
  }

  function terdekat([x0, y0], k, maks = 10) {
    if (!grid) return [x0, y0];
    const cocok = (x, y) => biaya(x, y) && (k < 0 || komp[y * W + x] === k);
    if (cocok(x0, y0)) return [x0, y0];
    for (let r = 1; r <= maks; r++) {
      let hasil = null, jarak = Infinity;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !cocok(x0 + dx, y0 + dy)) continue;
        const j = Math.abs(dx) + Math.abs(dy);
        if (j < jarak) { jarak = j; hasil = [x0 + dx, y0 + dy]; }
      }
      if (hasil) return hasil;
    }
    return null;
  }

  function airTerdekat([x0, y0], maks = 14) {
    if (!airGrid) return null;
    if (adalahAir(x0, y0)) return [x0, y0];
    for (let r = 1; r <= maks; r++) {
      let hasil = null, jarak = Infinity;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !adalahAir(x0 + dx, y0 + dy)) continue;
        const j = Math.abs(dx) + Math.abs(dy);
        if (j < jarak) { jarak = j; hasil = [x0 + dx, y0 + dy]; }
      }
      if (hasil) return hasil;
    }
    return null;
  }

  function jalur(a, b) {
    if (!grid) return null;
    if (a[0] === b[0] && a[1] === b[1]) return [];
    const awal = terdekat(a, -1, 4);
    if (!awal) return null;
    b = terdekat(b, komp[awal[1] * W + awal[0]], 12);
    if (!b) return null;
    const kunci = (x, y) => y * W + x, mulai = kunci(awal[0], awal[1]), akhir = kunci(b[0], b[1]);
    if (mulai === akhir) return [];
    const g = new Map([[mulai, 0]]), asal = new Map(), antre = [[0, mulai]];
    const masuk = item => {
      antre.push(item);
      for (let i = antre.length - 1; i > 0;) {
        const p = (i - 1) >> 1;
        if (antre[p][0] <= antre[i][0]) break;
        [antre[p], antre[i]] = [antre[i], antre[p]]; i = p;
      }
    };
    const keluar = () => {
      const atas = antre[0], akhirItem = antre.pop();
      if (antre.length) {
        antre[0] = akhirItem;
        for (let i = 0;;) {
          const l = 2 * i + 1, r = l + 1; let m = i;
          if (l < antre.length && antre[l][0] < antre[m][0]) m = l;
          if (r < antre.length && antre[r][0] < antre[m][0]) m = r;
          if (m === i) break;
          [antre[m], antre[i]] = [antre[i], antre[m]]; i = m;
        }
      }
      return atas;
    };
    let langkah = 0;
    while (antre.length && langkah++ < 22000) {
      const [, c] = keluar();
      if (c === akhir) {
        const hasil = [];
        for (let k = c; k !== mulai; k = asal.get(k)) hasil.push([k % W, Math.floor(k / W)]);
        return hasil.reverse();
      }
      const cx = c % W, cy = Math.floor(c / W), gc = g.get(c);
      for (const [dx, dy] of ARAH4) {
        const nx = cx + dx, ny = cy + dy, k = biaya(nx, ny);
        if (!k) continue;
        const n = kunci(nx, ny), gn = gc + k;
        if (gn < (g.get(n) ?? Infinity)) {
          g.set(n, gn); asal.set(n, c);
          masuk([gn + Math.abs(nx - b[0]) + Math.abs(ny - b[1]), n]);
        }
      }
    }
    return null;
  }

  /* ---------- waktu, jadwal lintas-area, & berteduh saat hujan ---------- */
  function jadwalAktif(def, kunciWaktu = waktuKini, jam = jamKini) {
    if (!def.jadwal) return null;
    const base = def.jadwal[kunciWaktu] || null;
    if (!base) return null;
    if (base.setelah && (jam >= base.setelah.jam || jam < 6)) {
      return {...base, ...base.setelah};
    }
    return base;
  }
  function ruangJadwal(def, j) {
    if (j && j.ruang) return j.ruang;
    if (def.ruang) return def.ruang;
    return (j && j.pulang) ? "perumahan" : "kota";
  }
  function jadwalKini(w) { return jadwalAktif(w.def); }

  function tileSekitar([x0, y0], r) {
    const pusat = terdekat([x0, y0], -1, 10) || [x0, y0];
    if (!r) return pusat;
    const kPusat = grid ? komp[pusat[1] * W + pusat[0]] : -1;
    for (let i = 0; i < 16; i++) {
      const x = pusat[0] + Math.round(acak(-r, r)), y = pusat[1] + Math.round(acak(-r, r));
      const k = biaya(x, y);
      if (k && k <= 2 && (kPusat < 0 || komp[y * W + x] === kPusat)) return [x, y];
    }
    return pusat;
  }

  function sembunyi(w, ya) {
    w.diRumah = ya; w.s.setVisible(!ya); w.label.elemen.hidden = ya;
    if (ya && w.hapusBalon) w.hapusBalon();
  }

  function targetJadwal(w, j) {
    if (!j) return titik(w.def.di);
    if (j.pulang) return rumah[w.def.nama] || null;
    if (basahKini && j.teduh && titik(j.teduh)) {
      w.berteduh = true;
      return cariTileAman(titik(j.teduh), w, 2, MIN_JARAK_NPC + 2);
    }
    w.berteduh = false;
    if (j.rute) {
      const t = titik(j.rute[w.titikRute % j.rute.length]);
      w.titikRute++;
      return t ? cariTileAman(t, w, 1, MIN_JARAK_NPC + 2) : null;
    }
    const base = titik(j.di);
    return base ? cariTileAman(base, w, j.r || 0, MIN_JARAK_NPC + 2) : null;
  }

  function tempatkan(w) {
    const j = jadwalKini(w);
    w.jalur = []; w.titikRute = 0; w.tunggu = acak(300, 2500); w.berteduh = false; w.buntu = 0;
    if (!j) {
      const pt = titik(w.def.di) || [0, 0];
      const aman = grid ? cariTileAman(pt, w, 0, MIN_JARAK_NPC + 2) : pt;
      const [x, y] = tengah(...aman);
      w.s.setPosition(x, y); sembunyi(w, false); return;
    }
    if (j.pulang || ruangJadwal(w.def, j) !== ruang) {
      const r = rumah[w.def.nama];
      if (r) { const [x, y] = tengah(...r); w.s.setPosition(x, y); }
      sembunyi(w, true); return;
    }
    const t = targetJadwal(w, j);
    if (!t) { sembunyi(w, true); return; }
    const aman = grid ? cariTileAman(t, w, 0, MIN_JARAK_NPC + 2) : t;
    const [x, y] = tengah(...aman);
    w.s.setPosition(x, y); sembunyi(w, false);
  }

  function gantiJadwal(w) {
    const j = jadwalKini(w);
    if (!j) return;
    w.giliran = 0; w.titikRute = 0; w.tunggu = acak(0, 2500);
    const cocokRuang = ruangJadwal(w.def, j) === ruang && !j.pulang;
    if (!cocokRuang) { sembunyi(w, true); w.jalur = []; return; }
    if (w.diRumah) {
      tempatkan(w);
      return;
    }
    w.jalur = null;
  }

  function tujuanBerikut(w) {
    const j = jadwalKini(w);
    if (!j || j.pulang || ruangJadwal(w.def, j) !== ruang) return null;
    return targetJadwal(w, j);
  }

  /* ---------- celoteh: warga sesekali bergumam sendiri supaya kota terasa hidup (Des 2026) ---------- */
  const CELOTEH = {
    pagi:  ["Pagi yang cerah!", "Sarapan dulu, ah.", "Udaranya segar sekali.", "Semangat ngoding hari ini!", "Hari ini mau ke mana, ya?"],
    siang: ["Panas juga siang ini.", "Lapar... bakso atau nasi, ya?", "Ramai sekali hari ini.", "Istirahat sebentar dulu.", "Kerjaan hampir beres!"],
    sore:  ["Sore yang tenang.", "Langitnya mulai jingga.", "Habis ini ngopi, ah.", "Capek, tapi senang.", "Pulang lewat sungai, ah."],
    malam: ["Lampu kotanya cantik.", "Dengar jangkrik, nggak?", "Sudah malam saja.", "Kunang-kunangnya keluar!", "Besok lanjut lagi."],
    basah: ["Hujan lagi...", "Untung bawa payung.", "Adem kalau hujan begini.", "Tanaman ladang pasti senang."],
  };
  let tungguCeloteh = acak(4000, 9000);
  function celoteh(dt, pos) {
    if ((tungguCeloteh -= dt) > 0 || !pos || !adegan) return;
    tungguCeloteh = acak(6500, 13000);
    const calon = daftar.filter(w => !w.diRumah && w.s.visible && !w.hapusBalonCeloteh && Kota.terlihat(w.s.x, w.s.y)
      && Phaser.Math.Distance.Between(w.s.x, w.s.y, pos.x, pos.y) > JARAK_SAPA + 8);
    if (!calon.length) return;
    const w = calon[Math.floor(Math.random() * calon.length)];
    const j = jadwalKini(w);
    const sendiri = ((j && j.ucapan) || []).filter(u => u.length <= 46 && !u.includes("{"));
    const pool = (basahKini ? CELOTEH.basah : CELOTEH[waktuKini] || CELOTEH.siang).concat(sendiri);
    const teks = pool[Math.floor(Math.random() * pool.length)];
    w.hapusBalonCeloteh = Kota.balon(w.s, teks, 3200);
    setTimeout(() => { w.hapusBalonCeloteh = null; }, 3300);
  }

  /* ---------- tiap bingkai ---------- */
  function gerak(dt, paksaSim = false) {
    const pos = Kota.posisi(), pf = Kota.profil();
    if (!pos && !paksaSim) return;
    if (pos) {
      for (const w of daftar) {
        if (w.def.pedagang && !w.diRumah) {
          w.label.elemen.hidden = Math.abs(w.s.x - pos.x) > 76 || Math.abs(w.s.y - pos.y) > 60;
        }
      }
    }
    if (!paksaSim && (cekWaktu -= dt) <= 0) {
      cekWaktu = 1000;
      const baru = Kota.waktu().kunci, jamBaru = Math.floor(Kota.jam()), basahBaru = sedangBasah();
      if (baru !== waktuKini || jamBaru !== jamKini || basahBaru !== basahKini) {
        const gantiJam = baru !== waktuKini || jamBaru !== jamKini;
        waktuKini = baru; jamKini = jamBaru; basahKini = basahBaru;
        if (gantiJam) segarkanDaftar();
        else daftar.forEach(gantiJadwal);
        perbaruiVisibilitasHewan();
      }
    }
    for (const w of daftar) {
      const s = w.s;
      if (w.diRumah) { s.setDepth(10 + s.y); continue; }
      const j = jadwalKini(w);
      if (!paksaSim && pf && pos && Phaser.Math.Distance.Between(s.x, s.y, pos.x, pos.y) < JARAK_SAPA) {
        w.arah = arahDari(pos.x - s.x, pos.y - s.y);
        s.anims.stop(); s.setFrame(Kota.frame(w.def.karakter, w.arah, 0)); s.setDepth(10 + s.y); continue;
      }
      if (!j || (!j.rute && !j.r && !w.berteduh && (!w.jalur || !w.jalur.length))) {
        // Penjaga toko/lapak tetap di tempat, tapi sesekali menoleh ke kiri-kanan supaya tidak terlihat seperti patung
        const hadapAsli = (j && j.hadap) || w.def.hadap || "bawah";
        w.idle = (w.idle === undefined ? acak(1500, 6000) : w.idle) - dt;
        if (w.idle <= 0) {
          if (w.arahIdle && w.arahIdle !== hadapAsli) { w.arahIdle = hadapAsli; w.idle = acak(3500, 9000); }
          else { w.arahIdle = ["kiri", "kanan", hadapAsli === "bawah" ? "kiri" : "bawah"][Math.floor(Math.random() * 3)]; w.idle = acak(900, 2200); }
        }
        s.anims.stop(); s.setFrame(Kota.frame(w.def.karakter, w.arahIdle || hadapAsli, 0)); s.setDepth(10 + s.y); continue;
      }
      if (w.tunggu > 0) {
        w.tunggu -= dt;
        if (!w.toleh && w.tunggu < w.tungguAwal / 2) {
          w.toleh = true;
          if (Math.random() < .5) w.arah = ["bawah", "kiri", "kanan", "atas"][Math.floor(Math.random() * 4)];
        }
        s.anims.stop(); s.setFrame(Kota.frame(w.def.karakter, w.arah, 0)); s.setDepth(10 + s.y); continue;
      }
      if (!w.jalur || !w.jalur.length) {
        if (w.jalur && w.sampai) {
          w.sampai = false;
          if (j.pulang) { sembunyi(w, true); continue; }
          w.tunggu = w.tungguAwal = j.rute ? acak(400, 1600) : acak(2200, 6500); w.toleh = false; w.jalur = []; s.setDepth(10 + s.y); continue;
        }
        const tujuan = tujuanBerikut(w), dari = tileDari(s);
        w.jalur = tujuan ? jalur(dari, tujuan) : [];
        if (w.jalur === null) {
          w.jalur = [];
          if (tujuan && !paksaSim && !Kota.terlihat(s.x, s.y) && !Kota.terlihat(...tengah(...tujuan))) {
            const [x, y] = tengah(...tujuan);
            if (terpisahDariLain(x, y, w, MIN_JARAK_NPC)) s.setPosition(x, y);
          }
        }
        w.sampai = true; w.buntu = 0;
        if (!w.jalur.length) { w.tunggu = w.tungguAwal = acak(1500, 4000); w.toleh = false; }
        s.setDepth(10 + s.y);
        continue;
      }
      const [tx, ty] = tengah(...w.jalur[0]), dx = tx - s.x, dy = ty - s.y, sisa = Math.hypot(dx, dy);
      const langkah = (j.laju || 26) * dt / 1000;
      const nx = sisa <= langkah ? tx : s.x + dx / sisa * langkah;
      const ny = sisa <= langkah ? ty : s.y + dy / sisa * langkah;
      // Cegah 2 NPC saling menumpuk (< 2 ubin): mengalah atau cari rute alternatif bersih
      let terhalangNpc = false;
      for (const o of daftar) {
        if (o === w || o.diRumah || !o.s || !o.s.visible) continue;
        const dBaru = Math.hypot(nx - o.s.x, ny - o.s.y);
        if (dBaru < MIN_JARAK_NPC) {
          const dLama = Math.hypot(s.x - o.s.x, s.y - o.s.y);
          if (dBaru <= dLama || dLama >= MIN_JARAK_NPC) { terhalangNpc = true; break; }
        }
      }
      if (terhalangNpc) {
        w.buntu = (w.buntu || 0) + 1;
        s.anims.stop(); s.setFrame(Kota.frame(w.def.karakter, w.arah, 0));
        if (w.buntu >= 2) {
          const alt = cariTileAman(tileDari(s), w, 3, MIN_JARAK_NPC + 4);
          w.jalur = alt ? (jalur(tileDari(s), alt) || []) : [];
          w.sampai = !w.jalur.length;
          w.tunggu = w.tungguAwal = acak(400, 1100);
          w.buntu = 0;
        } else {
          w.tunggu = w.tungguAwal = 350;
        }
        s.setDepth(10 + s.y);
        continue;
      }
      w.buntu = 0;
      if (sisa <= langkah) { s.setPosition(tx, ty); w.jalur.shift(); }
      else {
        s.x = nx; s.y = ny;
        w.arah = arahDari(dx, dy);
        if (!paksaSim) s.anims.play(`${w.animPrefix}-${w.def.karakter}-${w.arah}`, true);
      }
      s.setDepth(10 + s.y);
    }
    if (!paksaSim) celoteh(dt, pos);
    gerakHewan(dt, pos, paksaSim);
  }

  /* ---------- satwa liar & peliharaan: langkah 1-tile kardinal ketat di dalam poligon `zona_hewan` ---------- */
  function hewanTampil(def) {
    if (def.cerahSiang && (waktuKini === "malam" || basahKini)) return false;
    if (def.siangSaja && waktuKini === "malam") return false;
    return true;
  }
  function perbaruiVisibilitasHewan() {
    for (const h of hewanList) {
      if (h.s && h.s.active) h.s.setVisible(hewanTampil(h.def));
    }
  }
  function tileDalamZona(tx, ty, poly, air) {
    if (air ? !adalahAir(tx, ty) : !(biaya(tx, ty) && biaya(tx, ty) <= 2)) return false;
    if (!poly) return true;
    const [cx, cy] = tengah(tx, ty);
    return dalamPoligon(cx, cy, poly);
  }
  function pilihTetanggaHewan(h, pos) {
    const [cx, cy] = tileDari(h.s);
    const [ax, ay] = h.asalTile;
    const rad = h.def.r || 2;
    const calon = [];
    for (const [dx, dy] of ARAH4) {
      const nx = cx + dx, ny = cy + dy;
      if (!h.poly && (Math.abs(nx - ax) > rad || Math.abs(ny - ay) > rad)) continue;
      if (tileDalamZona(nx, ny, h.poly, h.def.air)) calon.push([nx, ny]);
    }
    if (!calon.length) return null;
    // Kancil pemalu: pilih tetangga dalam poligon yang menjauh dari pemain bila pemain terlalu dekat (< 36 px)
    if (h.def.pemalu && pos && Phaser.Math.Distance.Between(h.s.x, h.s.y, pos.x, pos.y) < 36) {
      calon.sort((a, b) => {
        const [axp, ayp] = tengah(...a), [bxp, byp] = tengah(...b);
        return Math.hypot(bxp - pos.x, byp - pos.y) - Math.hypot(axp - pos.x, ayp - pos.y);
      });
      return calon[0];
    }
    return calon[Math.floor(Math.random() * calon.length)];
  }
  function gerakHewan(dt, pos, paksaSim = false) {
    for (const h of hewanList) {
      const s = h.s;
      if (!s || !s.active || !s.visible) continue;
      if (!paksaSim && !Kota.terlihat(s.x, s.y)) { s.setDepth(h.def.air ? 2 : 10 + s.y); continue; }
      if (!paksaSim && h.def.pemalu && pos && Phaser.Math.Distance.Between(s.x, s.y, pos.x, pos.y) < 36) {
        h.tunggu = 0;
      }
      if (h.tunggu > 0) {
        h.tunggu -= dt;
        h.animT += dt;
        if (h.animT > 550) { h.animT = 0; h.fIdx = h.fIdx ? 0 : 1; s.setFrame(h.frames[h.fIdx]); }
        s.setDepth(h.def.air ? 2 : 10 + s.y);
        continue;
      }
      if (!h.target) {
        const nextTile = pilihTetanggaHewan(h, paksaSim ? null : pos);
        if (!nextTile) { h.tunggu = 2500; s.setDepth(h.def.air ? 2 : 10 + s.y); continue; }
        h.target = tengah(nextTile[0], nextTile[1]);
      }
      const dx = h.target[0] - s.x, dy = h.target[1] - s.y, sisa = Math.hypot(dx, dy);
      const laju = (!paksaSim && h.def.pemalu && pos && Phaser.Math.Distance.Between(s.x, s.y, pos.x, pos.y) < 44) ? 26 : (h.def.laju || 12);
      const langkah = laju * dt / 1000;
      if (sisa <= langkah) {
        s.setPosition(h.target[0], h.target[1]);
        h.target = null;
        h.tunggu = acak(1200, 3600);
      } else {
        const nx = s.x + dx / sisa * langkah, ny = s.y + dy / sisa * langkah;
        if (h.poly && !dalamPoligon(nx, ny, h.poly)) {
          h.target = null;
          h.tunggu = 800;
        } else {
          s.x = nx; s.y = ny;
          if (Math.abs(dx) > 0.2) s.setFlipX(dx < 0);
          h.animT += dt;
          if (h.animT > 240) { h.animT = 0; h.fIdx = h.fIdx ? 0 : 1; s.setFrame(h.frames[h.fIdx]); }
        }
      }
      // Pagar pengaman absolut: 0 hewan boleh keluar poligon `zona_hewan`
      if (h.poly && !dalamPoligon(s.x, s.y, h.poly)) {
        const [ax, ay] = tengah(h.asalTile[0], h.asalTile[1]);
        s.setPosition(ax, ay);
        h.target = null;
      }
      s.setDepth(h.def.air ? 2 : 10 + s.y);
    }
  }

  function buatHewanKota() {
    hewanList.forEach(h => { try { h.s.destroy(); } catch (e) {} });
    hewanList = [];
    if (!Kota.luar() || !adegan || !adegan.textures.exists("hewan") || !Array.isArray(KOTA.hewan)) return;
    const tex = adegan.textures.get("hewan");
    const total = Math.max(0, (tex ? tex.frameTotal - 1 : 0));
    if (total < 2) return;
    const dipakai = new Set();
    for (const def of KOTA.hewan) {
      if ((def.ruang || "kota") !== ruang) continue;
      const asal = titik(def.di);
      const poly = (def.zona && zonaHewanMap[def.zona]) || null;
      if (!asal && !poly) continue;
      const frames = hewanPeta[def.jenis] || [0, 1];
      if (frames[0] >= total || frames[1] >= total) continue;
      let startTile = null;
      if (poly) {
        // Kumpulkan semua tile valid strictly di dalam poligon `zona_hewan`
        const valid = [];
        const tx0 = Math.max(0, Math.floor(poly.minX / T)), tx1 = Math.min(W - 1, Math.floor(poly.maxX / T));
        const ty0 = Math.max(0, Math.floor(poly.minY / T)), ty1 = Math.min(H - 1, Math.floor(poly.maxY / T));
        for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
          if (tileDalamZona(tx, ty, poly, def.air)) valid.push([tx, ty]);
        }
        if (valid.length) {
          const cx = asal ? asal[0] : (tx0 + tx1) / 2, cy = asal ? asal[1] : (ty0 + ty1) / 2;
          valid.sort((a, b) => {
            const ua = dipakai.has(`${a[0]},${a[1]}`) ? 1 : 0;
            const ub = dipakai.has(`${b[0]},${b[1]}`) ? 1 : 0;
            if (ua !== ub) return ua - ub;
            return (Math.abs(a[0] - cx) + Math.abs(a[1] - cy)) - (Math.abs(b[0] - cx) + Math.abs(b[1] - cy));
          });
          startTile = valid[0];
        }
      }
      if (!startTile && asal) {
        startTile = def.air ? airTerdekat(asal, 14) : terdekat(asal, -1, 10);
      }
      if (!startTile) continue;
      dipakai.add(`${startTile[0]},${startTile[1]}`);
      const [x, y] = tengah(startTile[0], startTile[1]);
      const s = adegan.add.sprite(x, y, "hewan", frames[0])
        .setOrigin(.5, .85)
        .setDepth(def.air ? 2 : 10 + y)
        .setVisible(hewanTampil(def));
      if (def.air) s.setAlpha(0.82);
      hewanList.push({def, poly, s, frames, asalTile: startTile, fIdx: 0, animT: 0, tunggu: acak(400, 2200), target: null});
    }
  }

  /* ---------- peta dimuat & penyegaran jadwal ---------- */
  function bersihkanDaftar() {
    for (const w of daftar) {
      try { Kota.lepaskan(w.label); } catch (e) {}
      try { w.s.destroy(); } catch (e) {}
      if (w.hapusBalon) w.hapusBalon();
      if (w.hapusBalonCeloteh) { w.hapusBalonCeloteh(); w.hapusBalonCeloteh = null; }
    }
    daftar = [];
  }
  function segarkanDaftar() {
    if (!adegan) return;
    bersihkanDaftar();
    for (const def of KOTA.warga) {
      const j = jadwalAktif(def);
      const cocok = j ? (ruangJadwal(def, j) === ruang && !j.pulang) : ((def.ruang || "kota") === ruang);
      if (cocok) daftar.push(buatWarga(def));
    }
    if (ruang === "kota") {
      tamu.forEach(def => daftar.push(buatWarga(def, true)));
    }
  }

  Kota.saatSiap(({adegan: sc, ruang: r, peta}) => {
    adegan = sc; ruang = r;
    waktuKini = Kota.waktu().kunci;
    jamKini = Math.floor(Kota.jam());
    basahKini = sedangBasah();
    cekWaktu = 1000;
    grid = null; airGrid = null; rumah = {}; tempat = {}; daftar = []; hewanList = [];
    const lap = peta.getObjectLayer("titik");
    for (const o of lap ? lap.objects : []) {
      const id = o.name === "tempat" && (o.properties || []).find(q => q.name === "id");
      if (id) tempat[id.value] = [Math.floor(o.x / T), Math.floor(o.y / T)];
    }
    if (Kota.luar()) {
      bangunGrid(peta);
      for (const p of Kota.pintu()) if (p.tujuan === "rumah") {
        const t = [Math.floor((p.x + p.w / 2) / T), Math.floor(p.y / T)];
        for (const w of KOTA.warga) if (p.penghuni && p.penghuni.includes(w.nama)) rumah[w.nama] = t;
      }
    }
    segarkanDaftar();
    if (Kota.luar()) buatHewanKota();
  });

  function buatWarga(def, keluarDariPintu) {
    const angkat = def.angkat || 0;
    const pakaiTambahan = !!(def.tambahan && adegan.textures.exists("orang-tambahan"));
    const kunciTex = pakaiTambahan ? "orang-tambahan" : "orang";
    const animPrefix = pakaiTambahan ? "jalan-t" : "jalan";
    const s = adegan.add.sprite(0, 0, kunciTex, Kota.frame(def.karakter, def.hadap || "bawah", 0)).setOrigin(.5, .8 + angkat / 16);
    const label = Kota.buatNama(s, def.label || def.nama, def.redaksi ? "#BFF0D8" : "#FFFFFF");
    const w = {def, s, label, animPrefix, arah: def.hadap || "bawah", jalur: [], tunggu: 0, tungguAwal: 0, giliran: 0, titikRute: 0, diRumah: false, berteduh: false, buntu: 0, hapusBalon: null};
    tempatkan(w);
    if (keluarDariPintu && def.dari) {
      const pt = titik(def.dari) || [0, 0];
      const aman = grid ? cariTileAman(pt, w, 1, MIN_JARAK_NPC + 2) : pt;
      const [x, y] = tengah(...aman); s.setPosition(x, y); w.jalur = null; w.tunggu = 0;
    }
    return w;
  }

  function aturTamu(defs) {
    const lama = new Set(tamu.map(d => d.nama)), baru = new Set(defs.map(d => d.nama));
    tamu = defs;
    if (ruang !== "kota" || !adegan) return;
    for (const w of daftar.filter(w => w.def.redaksi && !baru.has(w.def.nama))) {
      Kota.lepaskan(w.label); w.s.destroy(); if (w.hapusBalon) w.hapusBalon();
    }
    daftar = daftar.filter(w => !w.def.redaksi || baru.has(w.def.nama));
    for (const def of defs) if (!lama.has(def.nama) || !daftar.some(w => w.def.nama === def.nama)) daftar.push(buatWarga(def, true));
  }
  Kota.tiapBingkai(gerak);

  /* ---------- disapa pemain (dialog kondisional cuaca/musim/waktu/hati) ---------- */
  function isiUcapan(t) {
    if (t.includes("{kabar}")) { const k = Papan.kabarTeratas(); if (!k) return null; t = t.replace("{kabar}", k); }
    return t.replace("{pengumuman}", (KOTA.panel.papan.daftar || [""])[0]);
  }
  function ucapanKondisional(w, j) {
    const m = typeof Sosial !== "undefined" ? Sosial.musim() : {kode: "kemarau", nama: "Musim Kemarau"};
    if (basahKini && w.berteduh) {
      return `Bengkulu sedang hujan! Aku berteduh sebentar di sini. Untungnya ladang di Desa Warga otomatis tersiram air hujan.`;
    }
    const base = ((j && j.ucapan) || []).map(isiUcapan).filter(Boolean);
    const teksDasar = base.length ? base[w.giliran++ % base.length] : `Halo! Selamat menikmati ${m.nama} di CodeIn City.`;
    if (basahKini && Kota.luar()) {
      return `${teksDasar} (Hujan Bengkulu turun, tanaman ladang ikut tersiram alami!)`;
    }
    if (m.festival) {
      return `Selamat Hari Festival Akhir Siklus! ${teksDasar}`;
    }
    return teksDasar;
  }
  function resepsionis(w) {
    const p = KOTA.panel.papan.daftar || [], kunci = Kota.waktu().kunci;
    const isi = [el("p", null, w.def.salam[kunci] || "Selamat datang di Markas CodeIn!"),
      el("p", null, "Aku Rani, resepsionis Markas. Semua pendaftaran di CodeIn City lewat aku:")];
    const ul = el("ul");
    ul.append(el("li", null, "Hosting proyek: situs, game web, atau portofolio tayang gratis di namaproyek." + KOTA.domain + " dan masuk Direktori Proyek."),
      el("li", null, "Baliho: pajang proyek, acara, atau portofoliomu di baliho kota."));
    const acara = Acara.terbuka();
    if (acara.length) ul.prepend(el("li", null, `Acara: ${acara.map(a => a.judul).join(", ")}. Pendaftarannya juga lewat aku.`));
    isi.push(ul);
    if (Akun.nyala() && !Akun.sudahWarga()) isi.push(el("p", null, "Pendaftaran khusus warga, yaitu anggota yang sudah masuk dengan akun Google. Belum masuk? Nanti aku bantu."));
    if (p.length) isi.push(el("p", "redup", "Pengumuman terbaru: " + p[0]));
    isi.push(el("p", "redup", "Mau ikut membangun kota atau membuka Warkop CodeIn? Sampaikan ke Jull lewat grup WhatsApp CodeIn."));
    Panel.buka("Kak Rani · Resepsionis", isi, [
      ...(acara.length ? [{teks: acara.length > 1 ? "Daftar acara" : `Daftar ${acara[0].judul}`, utama: true, aksi: () => Acara.pilih()}] : []),
      {teks: "Daftar hosting proyek", utama: !acara.length, aksi: () => RumahProyek.formulir()},
      {teks: "Pasang baliho", aksi: () => Papan.formulir(0)},
      {teks: "Direktori proyek", aksi: () => RumahProyek.direktori()},
      ...(typeof TurRani !== "undefined" ? [{teks: "Tur keliling kota", aksi: () => TurRani.mulai(true)}] : []),
      {teks: "Tutup"}]);
  }
  const ANTAR = [["Galeri Komunitas", "galeri-komunitas"], ["Menara Jam", "menara-jam"], ["Pasar CodeIn", "pasar"],
                 ["Markas CodeIn", "markas"], ["Desa Warga", "gerbang-timur"]];
  function pemandu() {
    const sapaan = {pagi: "Selamat pagi!", siang: "Selamat siang!", sore: "Selamat sore!", malam: "Selamat malam!"}[Kota.waktu().kunci] || "Halo!";
    const isi = [el("p", null, `${sapaan} Aku Rani, pemandu CodeIn City. Mau ke mana? Aku antar sampai depan pintunya.`)];
    Panel.buka("Kak Rani · Pemandu Kota", isi, [
      ...ANTAR.map(([teks, pintu], i) => ({teks, utama: i === 0, aksi: () => Kota.keTempat("kota", pintu)})),
      {teks: "Tutup"}]);
  }
  function sapa(w) {
    if (typeof Suara !== "undefined") Suara.putar("dialog-blip", 0.38);
    if (w.def.peran === "pemandu") { pemandu(); return; }
    if (w.def.peran === "resepsionis") { resepsionis(w); return; }
    if (w.def.redaksi) { Redaksi.buka(w.def.redaksi); return; }
    if (w.def.buka) { Papan.tangani({id: w.def.buka, tujuan: ""}); return; }
    if (w.def.peran === "gi_pengurus") {
      const kunci = Kota.waktu().kunci;
      const salam = (w.def.salam && w.def.salam[kunci]) || "Selamat datang di Galeri Investasi GI FT!";
      Panel.buka("Kak Nadya · Pengurus GI FT", [
        el("p", null, salam),
        el("p", null, "Aku Nadya, pengurus GI FT. Sebelum percaya tawaran investasi apa pun, selalu ingat prinsip 2L OJK: Legal (berizin resmi dari OJK/otoritas berwenang) dan Logis (imbal hasil masuk akal serta sesuai risiko pasar)."),
        el("p", "redup", "Di ruangan ini kamu bisa baca Papan Istilah, kerjakan 5 pertemuan Sekolah Pasar Modal di Meja Kuis, cek Jadwal SPM tatap muka, atau kunjungi Meja Latihan."),
      ], [
        {teks: "Buka Papan Istilah", utama: true, aksi: () => typeof GI !== "undefined" && GI.buka("istilah")},
        {teks: "Meja Kuis & SPM (5 Pertemuan)", aksi: () => typeof GI !== "undefined" && GI.buka("kuis")},
        {teks: "Lihat Jadwal SPM", aksi: () => typeof GI !== "undefined" && GI.buka("spm")},
        {teks: "Tutup"},
      ]);
      return;
    }
    if (w.def.peran === "arcade") {
      if (typeof Arcade !== "undefined" && Arcade.bukaTokoTiket) { Arcade.bukaTokoTiket(); return; }
      Panel.buka("Mas Raka · Game Center", [el("p", null, "Halo! Mainkan 3 mesin arcade di sini untuk kumpulkan koin (maks 15/hari) dan Tiket Arcade!")], [{teks: "Tutup"}]);
      return;
    }

    const j = jadwalKini(w);
    const ucapan = ucapanKondisional(w, j);

    // 5 NPC Ekonomi/Desa dengan sistem Hati 0-3 (Mbak Tika, Mbak Dewi, Pak Ikan, Bu Sayur, Pak Darto)
    if (w.def.npcId && typeof Sosial !== "undefined") {
      const tombol = [];
      if (w.def.peran === "kasir") tombol.push({teks: "🛋️ Buka Toko Perabot", utama: true, aksi: () => Toko.kasir()});
      else if (w.def.peran === "toko_alat") tombol.push({teks: "⛏️ Buka Toko Alat", utama: true, aksi: () => typeof TokoAlat !== "undefined" ? TokoAlat.buka() : Kota.kabar("Toko Alat sedang disiapkan.")});
      else if (w.def.peran === "satpam") tombol.push({teks: "🏡 Layanan Desa Warga", utama: true, aksi: () => Perumahan.satpam()});
      else if (w.def.beli) tombol.push({teks: w.def.beli === "ikan" ? "🐟 Jual Ikan" : "🧺 Jual Hasil Panen", utama: true, aksi: () => Ekonomi.pedagang(w.def, ucapan)});
      Sosial.bukaNpc(w.def.npcId, w.def.nama, ucapan, tombol);
      return;
    }

    if (w.def.peran === "satpam") { Perumahan.satpam(); return; }
    if (w.def.peran === "kasir") { Toko.kasir(); return; }
    if (w.def.beli) { Ekonomi.pedagang(w.def, ucapan); return; }
    if (w.hapusBalon) w.hapusBalon();
    w.hapusBalon = Kota.balon(w.s, ucapan);
  }

  return {
    terdekat: (x, y) => daftar.find(w => !w.diRumah && Phaser.Math.Distance.Between(w.s.x, w.s.y, x, y) < JARAK_SAPA) || null,
    sapa, aturTamu,
    sapaNama: nama => { const w = daftar.find(w => w.def.nama === nama); if (w) sapa(w); },
    sprites: () => daftar.filter(w => !w.diRumah).map(w => w.s),
    // Read-only inspection untuk QA & audit tabrakan (Tahap 4)
    daftar: () => daftar.map(w => ({
      nama: w.def.nama, npcId: w.def.npcId || null, ruang, x: Math.round(w.s.x), y: Math.round(w.s.y),
      tx: Math.floor(w.s.x / T), ty: Math.floor(w.s.y / T), diRumah: w.diRumah, berteduh: !!w.berteduh,
    })),
    hewan: () => hewanList.filter(h => h.s && h.s.active && h.s.visible).map(h => ({
      jenis: h.def.jenis, zona: h.def.zona || null, ruang, air: !!h.def.air, x: Math.round(h.s.x), y: Math.round(h.s.y),
      tx: Math.floor(h.s.x / T), ty: Math.floor(h.s.y / T),
      dalamZona: h.poly ? dalamPoligon(h.s.x, h.s.y, h.poly) : true,
    })),
    zonaHewan: () => Object.values(zonaHewanMap),
    // Simulasi gerak dipercepat (untuk Gerbang Uji #2 & #3: 5 menit = 300 detik)
    simulasi(detik = 300, stepMs = 250) {
      const steps = Math.max(1, Math.round((detik * 1000) / stepMs));
      let minJarakNpc = Infinity, pasanganTerdekat = null, hewanKabur = 0, npcTakWalkable = 0;
      for (let i = 0; i < steps; i++) {
        gerak(stepMs, true);
        const aktif = daftar.filter(w => !w.diRumah && w.s && w.s.visible);
        for (let a = 0; a < aktif.length; a++) {
          const sa = aktif[a].s;
          if (grid && !biaya(Math.floor(sa.x / T), Math.floor(sa.y / T))) npcTakWalkable++;
          for (let b = a + 1; b < aktif.length; b++) {
            const sb = aktif[b].s;
            const d = Math.hypot(sa.x - sb.x, sa.y - sb.y);
            if (d < minJarakNpc) {
              minJarakNpc = d;
              pasanganTerdekat = [aktif[a].def.nama, aktif[b].def.nama];
            }
          }
        }
        for (const h of hewanList) {
          if (!h.s || !h.s.active || !h.s.visible) continue;
          if (h.poly && !dalamPoligon(h.s.x, h.s.y, h.poly)) hewanKabur++;
        }
      }
      return {
        ruang, detik, steps,
        jumlahNpc: daftar.filter(w => !w.diRumah).length,
        jumlahHewan: hewanList.filter(h => h.s && h.s.visible).length,
        minJarakNpc: Number.isFinite(minJarakNpc) ? Math.round(minJarakNpc * 10) / 10 : null,
        pasanganTerdekat,
        npcTakWalkable,
        hewanKabur,
      };
    },
    dimana(nama) {
      const def = KOTA.warga.find(d => d.nama === nama);
      if (!def) return null;
      const j = jadwalAktif(def, Kota.waktu().kunci, Math.floor(Kota.jam()));
      if (!j) return {diRumah: false, ruang: def.ruang || "kota", ket: def.ket || ""};
      const rTujuan = ruangJadwal(def, j);
      const w = daftar.find(x => x.def === def);
      return {
        diRumah: w ? w.diRumah : !!j.pulang,
        pulang: !!j.pulang,
        ruang: rTujuan,
        ket: j.ket ? `${j.ket} (${NAMA_RUANG[rTujuan] || rTujuan})` : "",
      };
    },
  };
})();

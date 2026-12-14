/* CodeIn City · "Lukisan Dipanggang" (baked-painting chunk streamer untuk Phaser 3.90.0).
   Memuat kepingan 512x512 WebP lossless (fallback PNG-8) lapis bawah (depth 0.5) & lapis atas
   (tajuk pohon/atap gedung di depth 5000) via native Image() + sc.textures.addImage() sehingga
   100% bebas bentrok Phaser LoaderPlugin, ramah Service Worker, dan bersih melepas tekstur saat pindah peta. */

const Lukisan = (() => {
  const AREA_BAKE = new Set(["kota", "hutan", "pantai", "perumahan", "gi"]);
  const EKST = (() => {
    try {
      const c = document.createElement("canvas");
      c.width = c.height = 1;
      return c.toDataURL("image/webp").indexOf("data:image/webp") === 0 ? "webp" : "png";
    } catch (_) {
      return "png";
    }
  })();

  const manifestCache = new Map();       // area -> Promise<manifest>
  const manifestData = new Map();        // area -> manifest object
  let adegan = null;
  let areaAktif = null;
  let manifestAktif = null;
  let generasi = 0;                      // naik tiap ganti area untuk membatalkan onload lama
  let aktifObj = new Map();              // texKey -> { img, chunk, lapis, area }
  let sedangMuat = new Set();            // texKey sedang diunduh
  const gagal = new Map();               // texKey -> waktu gagal terakhir (jeda coba ulang)
  let sisaAwal = new Set();              // texKey awal di sekitar kamera yang masih ditunggu untuk onSiap
  let onSiapCb = null;                   // dipanggil tepat sekali saat seluruh chunk sekitar kamera selesai dimuat
  let cekJeda = 0;
  let pernahGerak = false;
  let balikKanopi = false;               // true bila pemain sedang di balik tajuk pohon (alpha ~0.52)

  function cekSiapAwal(gen) {
    if (gen !== generasi || !onSiapCb) return;
    if (sisaAwal.size > 0) return;
    const cb = onSiapCb;
    onSiapCb = null;
    try { cb(); } catch (_) {}
  }

  const terdaftar = area => AREA_BAKE.has(area);
  const kunciTex = (area, lapis, id) => `luk-${area}-${lapis}-${id}`;
  // ?v= sidik lukisan dari manifest: kepingan baru otomatis dapat alamat baru, jadi cache Service Worker/peramban
  // tidak pernah lagi menyajikan lukisan lama setelah peta diperbarui (Des 2026).
  const versiKeping = area => { const m = manifestData.get(area), v = m && (m.versi || m.sha256); return v ? `?v=${String(v).slice(0, 12)}` : ""; };
  const urlKeping = (area, lapis, id) => `assets/dunia-v4/${area}/${lapis}/${id}.${EKST}${versiKeping(area)}`;

  async function ambilManifest(area) {
    if (!terdaftar(area)) return null;
    if (manifestData.has(area)) return manifestData.get(area);
    if (!manifestCache.has(area)) {
      manifestCache.set(
        area,
        fetch(`assets/dunia-v4/${area}/manifest.json`, {headers: {Accept: "application/json"}, cache: "no-cache"})
          .then(r => (r.ok ? r.json() : null))
          .then(d => {
            if (d && d.area) manifestData.set(area, d);
            else manifestCache.delete(area);
            return d;
          })
          .catch(() => {
            manifestCache.delete(area);
            return null;
          })
      );
    }
    return manifestCache.get(area);
  }

  function intersect(c, minX, minY, maxX, maxY) {
    return c.x + c.w >= minX && c.x <= maxX && c.y + c.h >= minY && c.y <= maxY;
  }

  function pasangKeping(sc, area, lapis, c) {
    const k = kunciTex(area, lapis, c.id);
    if (aktifObj.has(k) || !sc.textures.exists(k)) return;
    const img = sc.add.image(c.x, c.y, k).setOrigin(0, 0).setDepth(lapis === "atas" ? 5000 : 0.5);
    aktifObj.set(k, {img, chunk: c, lapis, area});
  }

  function lepasKeping(sc, k) {
    const rec = aktifObj.get(k);
    if (rec) {
      if (rec.img && rec.img.active) rec.img.destroy();
      aktifObj.delete(k);
    }
    if (sc && sc.textures && sc.textures.exists(k)) {
      sc.textures.remove(k);
    }
  }

  function bersih(sc) {
    generasi++;
    const targetSc = sc || adegan;
    for (const k of [...aktifObj.keys()]) {
      lepasKeping(targetSc, k);
    }
    if (targetSc && targetSc.textures) {
      for (const k of targetSc.textures.getTextureKeys()) {
        if (k.startsWith("luk-")) targetSc.textures.remove(k);
      }
    }
    aktifObj.clear();
    sedangMuat.clear();
    sisaAwal.clear();
    onSiapCb = null;
    areaAktif = null;
    manifestAktif = null;
    pernahGerak = false;
    balikKanopi = false;
  }

  function unduhKeping(sc, area, lapis, c, gen) {
    const k = kunciTex(area, lapis, c.id);
    if (aktifObj.has(k)) {
      sisaAwal.delete(k);
      cekSiapAwal(gen);
      return;
    }
    if (sedangMuat.has(k)) return;
    // Keping yang baru gagal diunduh tidak dicoba ulang tiap bingkai (dulu bisa ratusan permintaan per detik saat jaringan putus)
    const gagalPada = gagal.get(k);
    if (gagalPada && performance.now() - gagalPada < 4000) {
      if (sisaAwal.delete(k)) cekSiapAwal(gen);
      return;
    }
    if (sc.textures.exists(k)) {
      pasangKeping(sc, area, lapis, c);
      sisaAwal.delete(k);
      cekSiapAwal(gen);
      return;
    }
    sedangMuat.add(k);
    const elImg = new Image();
    elImg.decoding = "async";
    elImg.onload = () => {
      const pasangSesudahDekode = () => {
        sedangMuat.delete(k);
        gagal.delete(k);
        if (gen !== generasi || adegan !== sc || areaAktif !== area || !sc.textures || !sc.add) return;
        if (!sc.textures.exists(k)) {
          const tex = sc.textures.addImage(k, elImg);
          // Keping 512x512 adalah power-of-two sehingga WebGL default memakai gl.REPEAT; pada zoom pecahan
          // koordinat UV di tepi chunk bisa membungkus ke y=0/x=0 dan memunculkan garis jahitan 1 px.
          // Paksa CLAMP_TO_EDGE agar tepi keping tidak pernah melingkar ke sisi seberangnya.
          const gl = sc.game && sc.game.renderer && sc.game.renderer.gl;
          const src = tex && tex.source && tex.source[0];
          const glTex = src && src.glTexture;
          if (gl && glTex) {
            const raw = glTex.webGLTexture || glTex;
            const prev = gl.getParameter(gl.TEXTURE_BINDING_2D);
            gl.bindTexture(gl.TEXTURE_2D, raw);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.bindTexture(gl.TEXTURE_2D, prev);
            if ("wrapS" in glTex) glTex.wrapS = gl.CLAMP_TO_EDGE;
            if ("wrapT" in glTex) glTex.wrapT = gl.CLAMP_TO_EDGE;
          }
        }
        pasangKeping(sc, area, lapis, c);
        sisaAwal.delete(k);
        cekSiapAwal(gen);
      };
      // Dekode WebP di luar main thread sebelum texImage2D agar tidak memicu lonjakan 1 bingkai (33 ms) di HP
      if (typeof elImg.decode === "function") elImg.decode().then(pasangSesudahDekode, pasangSesudahDekode);
      else pasangSesudahDekode();
    };
    elImg.onerror = () => {
      sedangMuat.delete(k);
      gagal.set(k, performance.now());
      sisaAwal.delete(k);
      cekSiapAwal(gen);
    };
    elImg.src = urlKeping(area, lapis, c.id);
  }

  function muatZona(sc, area, man, minX, minY, maxX, maxY, unloadPad) {
    if (!sc || !man || area !== areaAktif) return;
    const gen = generasi;
    for (const [lapis, daftar] of [["bawah", man.bawah], ["atas", man.atas]]) {
      for (const c of daftar) {
        if (!intersect(c, minX, minY, maxX, maxY)) continue;
        unduhKeping(sc, area, lapis, c, gen);
      }
    }

    if (unloadPad > 0) {
      const uMinX = minX - unloadPad, uMinY = minY - unloadPad;
      const uMaxX = maxX + unloadPad, uMaxY = maxY + unloadPad;
      for (const [k, rec] of [...aktifObj.entries()]) {
        if (!intersect(rec.chunk, uMinX, uMinY, uMaxX, uMaxY)) {
          lepasKeping(sc, k);
        }
      }
    }
  }

  function aktifkan(sc, area, fokusX, fokusY, onSiap) {
    bersih(sc);
    adegan = sc;
    if (!terdaftar(area)) {
      if (typeof onSiap === "function") try { onSiap(); } catch (_) {}
      return;
    }
    areaAktif = area;
    onSiapCb = typeof onSiap === "function" ? onSiap : null;
    const gen = generasi;
    const pasang = man => {
      if (gen !== generasi || adegan !== sc || areaAktif !== area) return;
      if (!man) {
        sisaAwal.clear();
        cekSiapAwal(gen);
        return;
      }
      manifestAktif = man;
      const cam = sc.cameras.main;
      const z = cam.zoom || 2;
      const halfW = (sc.scale.width / z) / 2;
      const halfH = (sc.scale.height / z) / 2;
      const rawCx = Number.isFinite(fokusX) ? fokusX : (man.spawn ? man.spawn[0] : man.width / 2);
      const rawCy = Number.isFinite(fokusY) ? fokusY : (man.spawn ? man.spawn[1] : man.height / 2);
      const cx = Math.min(Math.max(rawCx, halfW), Math.max(halfW, man.width - halfW));
      const cy = Math.min(Math.max(rawCy, halfH), Math.max(halfH, man.height - halfH));
      const minX = cx - halfW - 16, minY = cy - halfH - 16, maxX = cx + halfW + 16, maxY = cy + halfH + 16;
      // Catat seluruh chunk (bawah & atas) di sekitar kamera sebelum diunduh agar onSiap baru jalan setelah semuanya siap
      sisaAwal.clear();
      for (const [lapis, daftar] of [["bawah", man.bawah], ["atas", man.atas]]) {
        for (const c of daftar) {
          if (intersect(c, minX, minY, maxX, maxY)) sisaAwal.add(kunciTex(area, lapis, c.id));
        }
      }
      muatZona(sc, area, man, minX, minY, maxX, maxY, 0);
      cekSiapAwal(gen);
    };
    if (manifestData.has(area)) {
      pasang(manifestData.get(area));
    } else {
      ambilManifest(area).then(pasang);
    }
  }

  function perbarui(paksa = false, dt = 16) {
    if (!adegan || !manifestAktif || !areaAktif) return;
    if (!paksa) {
      cekJeda -= dt;
      if (cekJeda > 0) return;
      cekJeda = 120;
    }
    const v = adegan.cameras.main.worldView;
    if (!v || v.width <= 0 || v.height <= 0) return;
    const pad = pernahGerak ? 160 : 16;
    muatZona(adegan, areaAktif, manifestAktif, v.x - pad, v.y - pad, v.right + pad, v.bottom + pad, 640);
  }

  function perbaruiKanopi(px, py) {
    if (!manifestAktif || !Array.isArray(manifestAktif.kanopi) || !manifestAktif.kanopi.length) {
      if (balikKanopi) {
        balikKanopi = false;
        for (const rec of aktifObj.values()) {
          if (rec.lapis === "atas" && rec.img && rec.img.active && rec.img.alpha !== 1) rec.img.setAlpha(1);
        }
      }
      return false;
    }
    const bx0 = px - 5, by0 = py - 13, bx1 = px + 5, by1 = py - 1;
    let kena = false;
    for (const r of manifestAktif.kanopi) {
      if (bx0 < r[0] + r[2] && bx1 > r[0] && by0 < r[1] + r[3] && by1 > r[1]) {
        kena = true;
        break;
      }
    }
    balikKanopi = kena;
    for (const rec of aktifObj.values()) {
      if (rec.lapis !== "atas" || !rec.img || !rec.img.active) continue;
      const c = rec.chunk;
      const dekatPemain = kena && bx0 < c.x + c.w && bx1 > c.x && by0 < c.y + c.h && by1 > c.y;
      const targetAlfa = dekatPemain ? 0.52 : 1;
      if (rec.img.alpha !== targetAlfa) rec.img.setAlpha(targetAlfa);
    }
    return kena;
  }

  function tandaiGerak() { pernahGerak = true; }

  return {
    terdaftar,
    ambilManifest,
    aktifkan,
    perbarui,
    perbaruiKanopi,
    diBalikKanopi: () => balikKanopi,
    tandaiGerak,
    bersih,
    ekstensi: () => EKST,
    manifest: area => manifestData.get(area) || null,
    jumlahAktif: () => aktifObj.size,
    siap: () => !!manifestAktif && sisaAwal.size === 0 && sedangMuat.size === 0,
    debug: () => ({areaAktif, hasMan: !!manifestAktif, balikKanopi, siap: !!manifestAktif && sisaAwal.size === 0 && sedangMuat.size === 0, sisaAwal: sisaAwal.size, kanopiCount: (manifestAktif && manifestAktif.kanopi) ? manifestAktif.kanopi.length : 0, sedang: [...sedangMuat], aktif: [...aktifObj.keys()], gen: generasi}),
  };
})();

/* CodeIn City · "Lukisan Dipanggang" (baked-painting chunk streamer untuk Phaser 3.90.0).
   Memuat kepingan 512x512 WebP lossless (fallback PNG-8) lapis bawah (depth 0.5) & lapis atas
   (tajuk pohon/atap gedung di depth 5000) secara streaming hanya di sekitar kamera aktif,
   dan membersihkan tekstur kepingan area lama saat pindah peta agar memori tetap datar. */

const Lukisan = (() => {
  const AREA_BAKE = new Set(["kota", "hutan", "pantai", "perumahan"]);
  const EKST = (() => {
    try {
      const c = document.createElement("canvas");
      c.width = c.height = 1;
      return c.toDataURL("image/webp").indexOf("data:image/webp") === 0 ? "webp" : "png";
    } catch (_) {
      return "png";
    }
  })();

  const manifestCache = new Map();       // area -> Promise<manifest> | manifest
  const manifestData = new Map();        // area -> manifest object
  let adegan = null;
  let areaAktif = null;
  let manifestAktif = null;
  let aktifObj = new Map();              // texKey -> { img, chunk, lapis }
  let sedangMuat = new Set();            // texKey sedang diunduh Phaser Loader
  let antreUlang = false;
  let cekJeda = 0;
  let pernahGerak = false;

  const terdaftar = area => AREA_BAKE.has(area);
  const kunciTex = (area, lapis, id) => `luk-${area}-${lapis}-${id}`;
  const urlKeping = (area, lapis, id) => `assets/dunia-v4/${area}/${lapis}/${id}.${EKST}`;

  async function ambilManifest(area) {
    if (!terdaftar(area)) return null;
    if (manifestData.has(area)) return manifestData.get(area);
    if (!manifestCache.has(area)) {
      manifestCache.set(
        area,
        fetch(`assets/dunia-v4/${area}/manifest.json`, {headers: {Accept: "application/json"}})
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
    const targetSc = sc || adegan;
    for (const k of [...aktifObj.keys()]) {
      lepasKeping(targetSc, k);
    }
    if (targetSc && targetSc.textures) {
      // Pastikan tidak ada sisa tekstur kepingan area sebelumnya yang tertinggal di TextureManager
      for (const k of targetSc.textures.getTextureKeys()) {
        if (k.startsWith("luk-")) targetSc.textures.remove(k);
      }
    }
    aktifObj.clear();
    sedangMuat.clear();
    antreUlang = false;
    areaAktif = null;
    manifestAktif = null;
    pernahGerak = false;
  }

  function muatZona(sc, area, man, minX, minY, maxX, maxY, unloadPad) {
    if (!sc || !man || area !== areaAktif) return;
    const perlu = [];
    for (const [lapis, daftar] of [["bawah", man.bawah], ["atas", man.atas]]) {
      for (const c of daftar) {
        if (!intersect(c, minX, minY, maxX, maxY)) continue;
        const k = kunciTex(area, lapis, c.id);
        if (aktifObj.has(k)) continue;
        if (sc.textures.exists(k)) {
          pasangKeping(sc, area, lapis, c);
        } else if (!sedangMuat.has(k)) {
          perlu.push({lapis, c, k});
        }
      }
    }

    // Lepas kepingan yang jauh dari layar agar RAM/VRAM tetap datar
    if (unloadPad > 0) {
      const uMinX = minX - unloadPad, uMinY = minY - unloadPad;
      const uMaxX = maxX + unloadPad, uMaxY = maxY + unloadPad;
      for (const [k, rec] of [...aktifObj.entries()]) {
        if (!intersect(rec.chunk, uMinX, uMinY, uMaxX, uMaxY)) {
          lepasKeping(sc, k);
        }
      }
    }

    if (!perlu.length) return;
    if (sc.load.isLoading()) {
      antreUlang = true;
      return;
    }
    for (const item of perlu) {
      sedangMuat.add(item.k);
      sc.load.image(item.k, urlKeping(area, item.lapis, item.c.id));
      sc.load.once(`filecomplete-image-${item.k}`, () => {
        sedangMuat.delete(item.k);
        if (adegan === sc && areaAktif === area) {
          pasangKeping(sc, area, item.lapis, item.c);
        } else if (sc.textures && sc.textures.exists(item.k)) {
          sc.textures.remove(item.k);
        }
      });
    }
    sc.load.once("complete", () => {
      if (antreUlang && adegan === sc && areaAktif === area) {
        antreUlang = false;
        perbarui(true);
      }
    });
    sc.load.start();
  }

  function aktifkan(sc, area, fokusX, fokusY) {
    bersih(sc);
    adegan = sc;
    if (!terdaftar(area)) return;
    areaAktif = area;
    const pasang = man => {
      if (!man || adegan !== sc || areaAktif !== area) return;
      manifestAktif = man;
      const cam = sc.cameras.main;
      const z = cam.zoom || 2;
      const halfW = (sc.scale.width / z) / 2;
      const halfH = (sc.scale.height / z) / 2;
      const cx = Number.isFinite(fokusX) ? fokusX : (man.spawn ? man.spawn[0] : man.width / 2);
      const cy = Number.isFinite(fokusY) ? fokusY : (man.spawn ? man.spawn[1] : man.height / 2);
      // Startup: muat HANYA kepingan yang beririsan langsung dengan viewport awal (hemat kuota startup!)
      muatZona(sc, area, man, cx - halfW - 16, cy - halfH - 16, cx + halfW + 16, cy + halfH + 16, 0);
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

  function tandaiGerak() { pernahGerak = true; }

  return {
    terdaftar,
    ambilManifest,
    aktifkan,
    perbarui,
    tandaiGerak,
    bersih,
    ekstensi: () => EKST,
    manifest: area => manifestData.get(area) || null,
    jumlahAktif: () => aktifObj.size,
  };
})();

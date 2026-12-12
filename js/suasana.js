/* CodeIn City · suasana hidup (Des 2026): hal-hal kecil yang membuat peta luar terasa bernapas.
   - Asap cerobong rumah warga di Desa Warga (pagi, sore, malam; tidak saat hujan deras).
   - Kawanan burung yang sesekali melintas di atas kota pada siang hari yang tidak hujan.
   Semua efek murni hiasan: tidak punya tabrakan, tidak disimpan, dan dibuang saat peta berganti. */

const Suasana = (() => {
  const LUAR = ["kota", "perumahan", "hutan", "pantai"];
  let adegan = null, ruang = null, asal = [], tungguBurung = 0, tungguAsap = 0, objek = [];
  const tenang = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // rumah batu beratap loteng di lukisan Desa Warga v4 tidak bercerobong
  const TANPA_CEROBONG = new Set(["A04", "A05", "A11", "A12", "A18", "A20", "A22", "A24"]);

  function tekstur(sc) {
    if (!sc.textures.exists("suasana-asap")) {
      const g = sc.make.graphics({x: 0, y: 0, add: false});
      g.fillStyle(0xffffff, 1).fillCircle(4, 4, 4);
      g.generateTexture("suasana-asap", 8, 8); g.destroy();
    }
    if (!sc.textures.exists("suasana-burung")) {
      const g = sc.make.graphics({x: 0, y: 0, add: false});
      g.fillStyle(0x2b2633, 1);
      g.fillRect(0, 1, 2, 1); g.fillRect(2, 2, 1, 1); g.fillRect(3, 1, 1, 1); g.fillRect(4, 0, 2, 1);   // sayap terbuka
      g.generateTexture("suasana-burung", 6, 3);
      g.clear().fillStyle(0x2b2633, 1);
      g.fillRect(0, 0, 2, 1); g.fillRect(2, 1, 2, 1); g.fillRect(4, 0, 2, 1);                       // sayap mengepak
      g.generateTexture("suasana-burung-2", 6, 2); g.destroy();
    }
  }

  Kota.saatSiap(({adegan: sc, ruang: r, peta}) => {
    objek = []; asal = [];
    adegan = LUAR.includes(r) ? sc : null; ruang = r;
    if (!adegan || tenang || Kota.hemat()) { adegan = null; return; }   // perangkat hemat: tanpa hiasan
    tekstur(sc);
    tungguBurung = 6000 + Math.random() * 10000;
    tungguAsap = 600;
    if (r === "perumahan") {
      // cerobong rumah warga: sekitar 23 px kanan & 9 px di atas titik label kavling (diukur dari lukisan Desa Warga v4)
      for (const p of Kota.pintu()) {
        if (p.tujuan !== "kavling" || !Number.isFinite(p.lx) || !Number.isFinite(p.ly)) continue;
        if (TANPA_CEROBONG.has(String(p.id || "").replace("kav-", ""))) continue;
        if (Math.random() < .35) continue;                           // tidak semua rumah sedang memasak
        asal.push({x: p.lx + 23, y: p.ly - 9, jeda: Math.random() * 2500});
      }
    }
  });

  function waktuAsap() {
    const k = Kota.waktu().kunci, basah = typeof Cuaca !== "undefined" && Cuaca.basah && Cuaca.basah();
    return !basah && (k === "pagi" || k === "sore" || k === "malam");
  }

  function kepulan(o) {
    const s = adegan.add.image(o.x + (Math.random() * 2 - 1), o.y, "suasana-asap")
      .setDepth(5001).setAlpha(.5).setScale(.45).setTint(0xdedad6);
    objek.push(s);
    adegan.tweens.add({
      targets: s, y: o.y - 22 - Math.random() * 8, x: s.x + 4 + Math.random() * 5, alpha: 0, scale: 1.25,
      duration: 2600 + Math.random() * 900, ease: "Sine.easeOut",
      onComplete: () => { s.destroy(); objek = objek.filter(x => x !== s); },
    });
  }

  function kawanan() {
    const cam = adegan.cameras.main, v = cam.worldView, dariKiri = Math.random() < .5, n = 3 + Math.floor(Math.random() * 3);
    const y0 = v.y + v.height * (.12 + Math.random() * .35), x0 = dariKiri ? v.x - 30 : v.right + 30, x1 = dariKiri ? v.right + 60 : v.x - 60;
    for (let i = 0; i < n; i++) {
      const dy = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 5, dx = Math.ceil(i / 2) * 7 * (dariKiri ? -1 : 1);
      const b = adegan.add.image(x0 + dx, y0 + dy, "suasana-burung").setDepth(6980).setAlpha(.85).setFlipX(!dariKiri);
      objek.push(b);
      let kepak = 0;
      const t = adegan.time.addEvent({delay: 160 + i * 13, loop: true, callback: () => { if (b.active) b.setTexture(++kepak % 2 ? "suasana-burung-2" : "suasana-burung"); }});
      adegan.tweens.add({
        targets: b, x: x1 + dx, y: y0 + dy - 10 + Math.random() * 20, duration: 9000 + Math.random() * 3000,
        onComplete: () => { t.remove(); b.destroy(); objek = objek.filter(x => x !== b); },
      });
    }
  }

  Kota.tiapBingkai(dt => {
    if (!adegan || tenang) return;
    if (asal.length && (tungguAsap -= dt) <= 0) {
      tungguAsap = 380;
      if (waktuAsap()) for (const o of asal) {
        if ((o.jeda -= 380) > 0 || !Kota.terlihat(o.x, o.y)) continue;
        o.jeda = 700 + Math.random() * 900;
        kepulan(o);
      }
    }
    if ((tungguBurung -= dt) <= 0) {
      tungguBurung = 18000 + Math.random() * 22000;
      const basah = typeof Cuaca !== "undefined" && Cuaca.basah && Cuaca.basah();
      if (!basah && (Kota.fase() === "Siang" || Kota.fase() === "Senja")) kawanan();
    }
  });

  return {jumlah: () => objek.length, cerobong: () => asal.length};
})();

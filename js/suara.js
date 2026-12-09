/* CodeIn City · pusat audio terpadu (satu AudioContext untuk musik, hujan, dan efek suara).
   SFX sprite dimuat secara malas (lazy) dari assets/audio/sfx.json setelah interaksi pertama pengunjung.
   Semua efek suara mengikuti tombol Musik di bilah atas (localStorage "codein-city-musik"). */

const Suara = (() => {
  const KUNCI = "codein-city-musik";
  const SUMBER_JSON = "assets/audio/sfx.json";
  const pendengarBangun = [];

  let ac = null;
  let disentuh = false;
  let memuat = false;
  let buffer = null;
  let peta = null;
  const terakhirPutar = {};

  function nyala() {
    if (typeof Musik !== "undefined" && Musik.nyala) return Musik.nyala();
    try { return localStorage.getItem(KUNCI) !== "0"; } catch (e) { return true; }
  }

  function ctx() {
    if (!disentuh) return null;
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ac = new AC(); } catch (e) { ac = null; return null; }
    }
    if (ac && ac.state === "suspended") ac.resume().catch(() => {});
    return ac;
  }

  function pilihAudio(resources) {
    if (!Array.isArray(resources) || !resources.length) return [];
    const probe = document.createElement("audio");
    const bisaOgg = Boolean(probe.canPlayType && probe.canPlayType('audio/ogg; codecs="vorbis"'));
    const ogg = resources.filter(r => /\.ogg($|\?)/i.test(r));
    const mp3 = resources.filter(r => /\.mp3($|\?)/i.test(r));
    const lain = resources.filter(r => !/\.(ogg|mp3)($|\?)/i.test(r));
    return bisaOgg ? [...ogg, ...mp3, ...lain] : [...mp3, ...ogg, ...lain];
  }

  async function muatSprite() {
    if (memuat || buffer) return;
    const c = ctx();
    if (!c) return;
    memuat = true;
    try {
      const r = await fetch(SUMBER_JSON, {headers: {Accept: "application/json"}});
      if (!r.ok) return;
      const d = await r.json();
      if (!d || !d.spritemap) return;
      peta = d.spritemap;
      const kandidat = pilihAudio(d.resources || ["assets/audio/sfx.ogg", "assets/audio/sfx.mp3"]);
      for (const url of kandidat) {
        try {
          const ra = await fetch(url);
          if (!ra.ok) continue;
          const ab = await ra.arrayBuffer();
          buffer = await c.decodeAudioData(ab);
          if (buffer) break;
        } catch (e) { /* coba format cadangan */ }
      }
    } catch (e) {
      /* aset audio belum tersedia atau gagal dimuat: kota tetap berjalan senyap */
    } finally {
      memuat = false;
    }
  }

  function bangun() {
    if (disentuh) {
      if (ac && ac.state === "suspended") ac.resume().catch(() => {});
      if (!buffer && !memuat) muatSprite();
      return;
    }
    disentuh = true;
    ctx();
    muatSprite();
    for (const f of pendengarBangun.splice(0)) {
      try { f(); } catch (e) { /* abaikan */ }
    }
  }

  ["pointerdown", "keydown"].forEach(ev =>
    addEventListener(ev, bangun, {capture: true, passive: true})
  );

  function putar(nama, vol = 0.5, jedaMinMs = 45) {
    if (!nama || !nyala() || document.hidden || !disentuh) return;
    const c = ctx();
    if (!c || !buffer || !peta) return;
    const sp = peta[nama];
    if (!sp || typeof sp.start !== "number" || typeof sp.end !== "number") return;
    const sekarang = performance.now();
    if (jedaMinMs > 0 && terakhirPutar[nama] && sekarang - terakhirPutar[nama] < jedaMinMs) return;
    terakhirPutar[nama] = sekarang;
    try {
      if (c.state === "suspended") c.resume().catch(() => {});
      const src = c.createBufferSource();
      src.buffer = buffer;
      const g = c.createGain();
      g.gain.value = Math.max(0, Math.min(1, vol));
      src.connect(g).connect(c.destination);
      const durasi = Math.max(0.01, sp.end - sp.start);
      src.start(0, Math.max(0, sp.start), durasi);
    } catch (e) { /* abaikan */ }
  }

  function saatBangun(fn) {
    if (disentuh) { try { fn(); } catch (e) {} }
    else pendengarBangun.push(fn);
  }

  return {
    ctx,
    nyala,
    putar,
    bangun,
    saatBangun,
    disentuh: () => disentuh,
    siap: () => Boolean(buffer && peta),
  };
})();

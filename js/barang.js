/* CodeIn City · ikon barang di tas (ikan, dan nanti hasil kebun dan perabot).
   Ikon digambar dari pola 16 x 16 piksel di bawah, dengan warna per barang. Huruf pola:
   o = garis tepi, b = badan, d = perut, f = sirip atau corak, e = putih mata, k = hitam, s = kilap, titik = kosong. */

const Barang = (() => {
  const POLA = {
    ikan: [
      "................", "................", "................", "......oooo......",
      "....oobbbboo.oo.", "...obbbbffbbofo.", "..obekbbbbbbbffo", "..obbbbbbbbbbffo",
      "..oddddddddbofo.", "...oddddddoo.oo.", "....oofffoo.....", "......ooo.......",
      "................", "................", "................", "................"],
    udang: [
      "................", "................", "..........kk....", ".....ooooo..k...",
      "...oobbbbboo.k..", "..obbekbbbbbo...", "..obbbbfbbbbbo..", "...oobbbfbbbbbo.",
      ".....oobbbfbbbo.", "......o.o.oobbo.", "..........obbo..", "..........offo..",
      "...........oo...", "................", "................", "................"],
    belut: [
      "................", "................", "................", "................",
      "..oo............", ".obeoo......oo..", ".obbbboo...obbo.", "..oddbbbooobbbo.",
      "...oodddbbbbdo..", ".....ooodddoo...", "........ooo.....", "................",
      "................", "................", "................", "................"],
    baung: [
      "................", "................", "................", ".....oooooo.....",
      "...oobbbbbbo.oo.", ".o.obekbbbfbbofo", "o..obbbbbbbbbffo", ".o.oddddddbbbffo",
      "...ooodddddbofo.", "......oooofffoo.", "..........ooo...", "................",
      "................", "................", "................", "................"],
    mungkus: [
      "................", "................", "................", "......oooo......",
      "....oobffboo.oo.", "...obekbbbbbofo.", "..obbbbfbbbbffo.", "..odddddddddffo.",
      "...odddddddbofo.", "....ooffffoo.oo.", "......oooo......", "................",
      "................", "................", "................", "................"],
    sandal: [
      "......oooo......", ".....obbbbo.....", "....obbfbbbo....", "....obfbfbbo....",
      "....ofbbbfbo....", "....obbbbbbo....", "....obbbbbbo....", ".....obbbbo.....",
      ".....obbbbo.....", "....obbbbbbo....", "....obbbbbbo....", "....obbbbbbo....",
      ".....obbbbo.....", "......oooo......", "................", "................"],
    kaleng: [
      "................", ".....oooooo.....", "....ossssssoo...", "....obbbbbbo....",
      "....offfffbo....", "....obbbbbbo....", "....offfffbo....", "....obbbbbbo....",
      "....obbbbbbo....", "....ossssssoo...", ".....oooooo.....", "................",
      "................", "................", "................", "................"],
    kangkung: [
      "................", ".......ff.......", "....f.fbbf.f....", "...fbfbbbfbf....",
      "...fbbbdbbbf....", "....fbbdbbf.f...", "..f..fbdbf.fbf..", ".fbf..fdf.fbbf..",
      ".fbbf.fdffbbf...", "..fbbffdfbbf....", "...fbbbdbbf.....", "....ffodoff.....",
      "......ooo.......", "......oso.......", "......ooo.......", "................"],
    cabai: [
      "................", "..........ff....", ".........ff.....", "........fbf.....",
      ".......obbo.....", "......obbbo.....", ".....obbsbo.....", "....obbsbo......",
      "...obbbbo.......", "..obbbbo........", ".obbbbo.........", ".obbbo..........",
      "..ooo...........", "................", "................", "................"],
    tomat: [
      "................", "................", "......f..f......", ".....ffffff.....",
      "....ooffffoo....", "...obbbffbbbo...", "..obsbbbbbbbbo..", "..obsbbbbbbbbo..",
      "..obbbbbbbbbbo..", "..obbbbbbbbbbo..", "...obbbbbbbbo...", "....obbbbbbo....",
      ".....oooooo.....", "................", "................", "................"],
    jagung: [
      "................", "........o.......", ".......obo......", "......obdbo.....",
      ".....obdbdbo....", ".....obbdbbo....", "....fobdbdbof...", "....fobbdbbof...",
      "...ffobdbdbo.f..", "...f.fobdbof.f..", "..f..ffobof..f..", "..f...ffoff..f..",
      "......fffff.....", ".......fff......", "........f.......", "................"],
    semangka: [
      "................", "................", "................", ".oooooooooooooo.",
      ".obbbkbbbbkbbbo.", ".obbbbbbkbbbbbo.", "..obkbbbbbbkbo..", "..obbbbbkbbbbo..",
      "...obbkbbbkbo...", "...osssssssso...", "....offfffffo...", ".....ooooooo....",
      "................", "................", "................", "................"],
    jamur: [
      "................", "................", ".....oooooo.....", "...oobbsbbboo...",
      "..obbsbbbbsbbo..", "..obbbbbbbbbbo..", "..oooooooooooo..", ".....oddddo.....",
      ".....oddddo.....", ".....oddddo.....", ".....oddddo.....", "......oooo......",
      "................", "................", "................", "................"],
    buah: [
      "................", ".......ff.......", "......ffff......", "....ooffffoo....",
      "...obbsbbbbbo...", "..obbsbbbbbbbo..", "..obbbbbbbbbbo..", "..obbbbbbbbbbo..",
      "...obbbbbbbbo...", "....oobbbboo....", "......oooo......", "................",
      "................", "................", "................", "................"],
    ranting: [
      "................", "................", "...........oo...", "..........obbo..",
      "....oo...obbbo..", "...obbo.obbbo...", "....oobobbbo....", ".....obbbbo.....",
      "....obbbo.......", "...obbbo........", "..obbbo.........", "..obbo..........",
      "...oo...........", "................", "................", "................"],
    kerang: [
      "................", "................", ".....oooooo.....", "...oobfdbfboo...",
      "..obbfdbfdbbbo..", "..obbfdbfdbbbo..", "...obfdbfdbbo...", "....obddddbo....",
      ".....oobboo.....", "......oooo......", "................", "................",
      "................", "................", "................", "................"],
    telur: [
      "................", "................", "......oooo......", ".....osbbbo.....",
      "....osbbbbbo....", "....osbbbbbo....", "...obbbbbbbbo...", "...obbbbbbbbo...",
      "...obddddddbo...", "....obddddbo....", ".....oooooo.....", "................",
      "................", "................", "................", "................"],
    batu: [
      "................", "................", "................", ".....oooooo.....",
      "...oobbsbbboo...", "..obbsbbbbbbbo..", "..obbbbbddddbo..", "..obddddddddbo..",
      "...oooooooooo...", "................", "................", "................",
      "................", "................", "................", "................"],
  };
  // [pola, badan, perut, sirip]
  const WARNA = {
    mujair: ["ikan", "#6B7D6A", "#B8C4A8", "#4C5A4A"],
    nila:   ["ikan", "#8494A3", "#D9DEE3", "#C75B4A"],
    lele:   ["ikan", "#4A4540", "#8D8578", "#2E2A26"],
    mas:    ["ikan", "#E8A33B", "#F6D38A", "#C8681E"],
    gurame: ["ikan", "#9B8A6A", "#D8CBA8", "#6F5F42"],
    patin:  ["ikan", "#9AA4AD", "#E3E7EA", "#5F6B76"],
    koi:    ["ikan", "#F3EFE6", "#FFFFFF", "#E8622C"],
    arwana: ["ikan", "#E2B04A", "#F7E29A", "#A8701A"],
    baung:  ["baung", "#5A6D54", "#C9D3BA", "#364533"],
    mungkus:["mungkus", "#457B8C", "#CFE6EE", "#284E5C"],
    udang:  ["udang", "#E9876A", "#F6C1A8", "#C85A3E"],
    belut:  ["belut", "#6A5A3C", "#B9A77E", "#4A3E28"],
    sandal: ["sandal", "#3E7CC9", "#3E7CC9", "#F2F2F2"],
    kaleng: ["kaleng", "#C9473D", "#C9473D", "#F2F2F2"],
    // hasil kebun: [pola, warna utama, warna kedua, daun]
    kangkung: ["kangkung", "#5FAE4E", "#C7E3A4", "#2F6B2A"],
    cabai:    ["cabai", "#D9342B", "#D9342B", "#3E8E3A"],
    tomat:    ["tomat", "#E04A3A", "#E04A3A", "#3E8E3A"],
    jagung:   ["jagung", "#F2C94C", "#D9A21E", "#5FAE4E"],
    semangka: ["semangka", "#E8504A", "#E8504A", "#3E8E3A"],
    melon_emas: ["buah", "#F0B941", "#FCE39A", "#4C9A46"],
    nanas:      ["jagung", "#E59D2E", "#F5CE63", "#388E3C"],
    ubi_ungu:   ["buah", "#8A4BA8", "#C89AE0", "#4A8A40"],
    stroberi:   ["tomat", "#E33B52", "#F78998", "#3D9140"],
    // barang pungut, ternak, & bahan ladang
    jamur_hutan:    ["jamur", "#C9523B", "#EFE3CC", "#F5EFE2"],
    buah_hutan:     ["buah", "#E8A22E", "#F7D36E", "#4A8F42"],
    herba_liar:     ["kangkung", "#45A36A", "#9EE0B5", "#276B45"],
    ranting_kering: ["ranting", "#8A5B36", "#B88454", "#633D22"],
    kerang_pantai:  ["kerang", "#F0C8B6", "#FFF2EC", "#D48872"],
    kelapa_muda:    ["buah", "#5FA84B", "#A7D98B", "#3B702E"],
    rumput_segar:   ["kangkung", "#64B84A", "#B5E69A", "#3B7A2C"],
    batu_kecil:     ["batu", "#8C939B", "#5E656D", "#C4CBD2"],
    telur:          ["telur", "#F5E9D3", "#DEC9A4", "#FFFFFF"],
    pakan_ayam:     ["batu", "#D6A349", "#A8792A", "#F2D28B"],
  };
  const tembolok = {};

  // kanvas 16 x 16 berisi ikon barang (salinan baru tiap dipanggil, supaya bisa ditaruh di banyak tempat)
  // kanvas 16 x 16 berisi gambar barang (dipakai juga js/mancing.js untuk ikan yang melompat keluar dari air)
  function kanvas(kode) {
    const [pola, badan, perut, sirip] = WARNA[kode] || WARNA.kaleng;
    const peta = {o: "#2A211B", b: badan, d: perut, f: sirip, e: "#FFFFFF", k: "#1A1410", s: "#E8E2D6"};
    const c = document.createElement("canvas"); c.width = c.height = 16;
    const g = c.getContext("2d");
    POLA[pola].forEach((baris, y) => [...baris.padEnd(16, ".").slice(0, 16)].forEach((h, x) => { if (peta[h]) { g.fillStyle = peta[h]; g.fillRect(x, y, 1, 1); } }));
    return c;
  }
  function ikon(kode, kelas = "ikon-barang") {
    if (!tembolok[kode]) tembolok[kode] = kanvas(kode).toDataURL();
    const img = new Image(16, 16); img.src = tembolok[kode]; img.alt = ""; img.className = kelas;
    return img;
  }
  const LANGKA = {sampah: "sampah", umum: "umum", sedang: "lumayan", jarang: "jarang", langka: "langka sekali"};

  return {ikon, kanvas, langka: k => LANGKA[k] || k};
})();

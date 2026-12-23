/* CodeIn City · kios dan warung kecil di Pantai Panjang dan Desa Warga. Dulu pintunya hanya membuka satu paragraf; sekarang
   tiap kios menjalankan satu urusan yang memang sudah ada di server:
     toko-pancing   jual ikan (sama dengan Pak Ikan di Pasar CodeIn)
     toko-umpan     turnamen Jumat, juara hari ini, dan antar ke dermaga
     toko-tpi       rekor ikan dan Kotak Kirim
     warung-sari    jual hasil kebun
     kedai-budi     misi hari ini dan warta kota
     koperasi-tani  alat, bibit musim ini, pakan, dan Kotak Kirim */

const Kios = (() => {
  const lokal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const API = ((lokal && new URLSearchParams(location.search).get("api")) || KOTA.news).replace(/\/+$/, "");
  const TUTUP = {teks: "Tutup"};
  const p = teks => el("p", null, teks);

  async function kedai(nama) {
    const salam = p("Duduk dulu. Ini yang lagi ramai diobrolin warga hari ini.");
    const isi = [salam];
    const [misi, warta] = await Promise.all([
      Akun.sudahWarga() ? Akun.ambil("/api/misi").catch(() => null) : null,
      fetch(API + "/api/kota/warta", {headers: {Accept: "application/json"}}).then(r => r.ok ? r.json() : null).catch(() => null),
    ]);
    const harian = misi && Array.isArray(misi.harian) ? misi.harian : [];
    if (harian.length) {
      isi.push(el("h3", null, "Misi hari ini"));
      const ul = el("ul");
      for (const m of harian) ul.append(el("li", null, `${m.judul}: ${m.diklaim ? "hadiah sudah diambil" : m.selesai ? `selesai, +${m.koin} koin menunggu diambil` : `belum, hadiahnya ${m.koin} koin`}`));
      isi.push(ul);
    }
    const butir = (warta && warta.butir || []).filter(b => b && b.teks);
    if (butir.length) {
      isi.push(el("h3", null, "Warta kota"));
      const ul = el("ul");
      for (const b of butir) ul.append(el("li", null, `${b.judul}: ${b.teks}`));
      isi.push(ul);
    }
    if (!harian.length && !butir.length) isi.push(el("p", "redup", "Belum ada obrolan baru. Kabarnya diambil dari CodeIn News, yang sekarang sedang tidak bisa dihubungi."));
    Panel.buka(nama, isi, [{teks: "Buka misi hari ini", utama: true, aksi: () => Ekonomi.bukaTab("misi")}, TUTUP]);
  }

  const DAFTAR = {
    "toko-pancing": () => Ekonomi.pedagang({nama: "Toko Pancing Pak Ikan", beli: "ikan"}, "Tangkapan dari dermaga langsung kutimbang di sini, tidak perlu jauh-jauh ke Pasar CodeIn."),
    "warung-sari": () => Ekonomi.pedagang({nama: "Warung Bu Sari", beli: "panen"}, "Dapur Ibu selalu butuh sayur segar. Bawa hasil kebunmu? Ibu beli semua."),
    "toko-umpan": () => Panel.buka("Kios Umpan Bu Mina", [
      p("Jumat malam pukul 20.00 ada turnamen mancing, hadiahnya dari Kas Markas. Hari lain, yang tangkapannya paling mahal masuk papan juara."),
      p("Kalau Bengkulu hujan, ikan lebih rajin makan umpan.")], [
      {teks: "Mancing di dermaga", utama: true, aksi: () => Kota.keTempat("pantai", "dermaga-utama")},
      {teks: "Turnamen Jumat", aksi: () => Mancing.bukaTurnamen()}, TUTUP]),
    "toko-tpi": () => Panel.buka("Bengkel Joran & TPI", [
      p("Setiap ikan yang naik ke darat dicatat berat dan panjangnya di sini. Punyamu juga."),
      p("Mau cepat? Titipkan tangkapan lewat Kotak Kirim: uangnya cair saat itu juga, dipotong ongkos kurir 10%.")], [
      {teks: "Lihat buku rekor", utama: true, aksi: () => Ekonomi.bukaTab("rekor")},
      {teks: "Kotak Kirim", aksi: () => Ladang.bukaKotakKirim()}, TUTUP]),
    "kedai-budi": () => kedai("Kedai Kopi Pak Budi"),
    "koperasi-tani": () => Panel.buka("Koperasi Tani", [
      p("Koperasi menyimpan alat tani, pakan ayam, dan daftar bibit musim ini. Hasil panen bisa langsung dikirim dari sini.")], [
      {teks: "Alat, bibit, dan pakan", utama: true, aksi: () => TokoAlat.buka()},
      {teks: "Kotak Kirim", aksi: () => Ladang.bukaKotakKirim()}, TUTUP]),
  };

  function buka(pintu) {
    const jalankan = DAFTAR[pintu.id];
    if (jalankan) jalankan();
    else Panel.buka(pintu.nama, [p("Kiosnya sedang tutup.")], [TUTUP]);
  }

  return {buka, daftar: () => Object.keys(DAFTAR)};
})();

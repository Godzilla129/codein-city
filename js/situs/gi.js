/* kelas Sekolah Pasar Modal tatap muka: acara berkategori gi_ft dari /api/acara */
(async () => {
  const w = document.getElementById("kelas-gi"), {el, ambil, memuat, kosong, galat, tglPanjang} = Situs;
  async function muat() {
    memuat(w, "Memuat jadwal kelas…");
    try {
      const hari = new Date().toLocaleDateString("sv-SE", {timeZone: "Asia/Jakarta"});
      const a = ((await ambil("/api/acara")).acara || []).find(x => x.kategori === "gi_ft" && x.tanggal >= hari);
      if (!a) { kosong(w, "Belum ada kelas tatap muka terjadwal. Materinya tetap bisa dipelajari kapan saja di kota."); return; }
      const k = el("div", "acara-dekat");
      k.append(el("p", "tgl", [tglPanjang(a.tanggal), a.jam].filter(Boolean).join(", ")), el("h3", null, a.judul));
      if (a.tempat) k.append(el("p", "redup", a.tempat));
      const l = el("a", "tbl utama", a.buka ? "Daftar kelas ini" : "Lihat detail"); l.href = `/acara#acara-${a.id}`;
      k.append(l); w.replaceChildren(k); w.removeAttribute("aria-busy");
    } catch (e) { galat(w, "Jadwal kelas belum bisa dimuat.", muat); }
  }
  muat();
})();

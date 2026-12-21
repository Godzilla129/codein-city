/* CodeIn · halaman Hosting: pusat data + direktori proyek yang tayang (/api/rumah). */
(() => {
  const {el, ambil, memuat, kosong, galat, selesai, DOMAIN} = Situs;
  const $ = id => document.getElementById(id);
  const NAMA_RT = {php: "PHP", node: "Node.js", python: "Python"};
  let proyek = [], saring = "semua", cari = "";

  const alamat = p => p.domain || `${p.nama}.${DOMAIN}`;
  const teknologi = p => p.tipe === "full" ? [NAMA_RT[p.runtime] || "Backend", p.versi].filter(Boolean).join(" ") : "Statis";

  function kartu(p) {
    const li = el("li"), a = el("a", "proyek" + (p.minggu_ini ? " sorot" : ""));
    a.href = `/hosting/${encodeURIComponent(p.nama)}`;
    const tanda = el("div", "tanda-baris");
    tanda.append(el("span", "tanda" + (p.tipe === "full" ? " full" : ""), teknologi(p)));
    if (p.minggu_ini) tanda.append(el("span", "tanda minggu", "Pilihan minggu ini"));
    a.append(tanda, el("h3", null, p.judul || p.nama));
    if (p.deskripsi) a.append(el("p", null, p.deskripsi));
    const kaki = [p.pemilik ? `oleh ${p.pemilik}` : "", p.apresiasi_count ? `${p.apresiasi_count} apresiasi` : ""].filter(Boolean).join(" · ");
    if (kaki) a.append(el("p", "redup", kaki));
    a.append(el("span", "alamat", alamat(p)));
    li.append(a);
    return li;
  }

  function tulis() {
    const w = $("direktori-isi"), k = cari.trim().toLowerCase();
    const hasil = proyek.filter(p => (saring === "semua" || (saring === "full" ? p.tipe === "full" : p.tipe !== "full"))
      && (!k || [p.judul, p.nama, p.pemilik, p.deskripsi, p.domain].some(x => String(x || "").toLowerCase().includes(k))));
    $("jumlah-hasil").textContent = `${hasil.length} proyek ditampilkan.`;
    if (!proyek.length) {
      const l = el("a", "tbl utama", "Jadi proyek pertama"); l.href = "/kota?ke=hosting";
      kosong(w, "Belum ada proyek yang tayang. Daftarkan proyekmu dan jadilah yang pertama di direktori ini.", l);
      return;
    }
    if (!hasil.length) {
      const b = el("button", "tbl", "Tampilkan semua proyek"); b.type = "button";
      b.onclick = () => { cari = ""; $("cari").value = ""; aturSaring("semua"); };
      kosong(w, k ? `Tidak ada proyek yang cocok dengan "${cari.trim()}".` : "Belum ada proyek jenis ini.", b);
      return;
    }
    const ul = el("ul", "direktori");
    hasil.forEach(p => ul.append(kartu(p)));
    w.replaceChildren(ul); selesai(w);
  }

  function aturSaring(s) {
    saring = s;
    document.querySelectorAll("[data-saring]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.saring === s)));
    tulis();
  }

  async function muat() {
    memuat($("direktori-isi"), "Memuat daftar proyek…");
    $("ringkas-pd").textContent = "Memuat isi pusat data…";
    try {
      const d = await ambil("/api/rumah");
      proyek = (Array.isArray(d) ? d : []).slice().sort((a, b) => (b.minggu_ini - a.minggu_ini) || String(a.judul).localeCompare(String(b.judul), "id"));
      const nFull = proyek.filter(p => p.tipe === "full").length, nStatis = proyek.length - nFull;
      $("ringkas-pd").textContent = proyek.length
        ? `Sekarang ada ${proyek.length} proyek tayang: ${nStatis} situs statis dan ${nFull} aplikasi dengan backend.`
        : "Belum ada proyek yang tayang. Rak pertama menunggu proyekmu.";
      PusatData.mulai($("pusat-data"), $("info-rak"), proyek);
      tulis();
    } catch (e) {
      $("ringkas-pd").textContent = "Isi pusat data belum bisa dimuat karena CodeIn News sedang tidak bisa dihubungi.";
      PusatData.mulai($("pusat-data"), $("info-rak"), []);
      $("info-rak").textContent = "Daftar proyek belum bisa dimuat.";
      galat($("direktori-isi"), "Daftar proyek belum bisa dimuat karena CodeIn News sedang tidak bisa dihubungi.", muat);
    }
  }

  document.querySelectorAll("[data-saring]").forEach(b => b.addEventListener("click", () => aturSaring(b.dataset.saring)));
  $("cari").addEventListener("input", e => { cari = e.target.value; tulis(); });
  muat();
})();

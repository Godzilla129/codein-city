/* CodeIn · daftar catatan rilis (data/rilis.json, ditulis tangan setiap ada yang tayang). Dipakai /rilis; beranda memakai
   berkas yang sama untuk empat yang terbaru. */
(() => {
  const {el, memuat, galat, selesai, tglPendek} = Situs;
  const wadah = document.getElementById("rilis-isi"), saring = document.getElementById("saring-rilis");
  let semua = [], pilih = "Semua";

  function tulis() {
    const ol = el("ol", "rilis");
    for (const r of semua.filter(x => pilih === "Semua" || x.bagian === pilih)) {
      const li = el("li"), t = el("time", "data", tglPendek(r.tanggal)); t.dateTime = r.tanggal;
      const isi = el("div"); isi.append(el("h2", null, r.judul), el("p", null, r.isi), el("span", "tanda", r.bagian));
      li.append(t, isi); ol.append(li);
    }
    wadah.replaceChildren(ol);
  }
  function tulisSaring() {
    saring.replaceChildren(...["Semua", ...new Set(semua.map(r => r.bagian))].map(b => {
      const t = el("button", null, b); t.type = "button"; t.setAttribute("aria-pressed", String(b === pilih));
      t.addEventListener("click", () => { pilih = b; saring.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === t))); tulis(); });
      return t;
    }));
  }
  async function muat() {
    memuat(wadah, "Memuat catatan rilis…");
    try {
      const r = await fetch("/data/rilis.json"); if (!r.ok) throw new Error(r.status);
      semua = await r.json(); tulisSaring(); tulis(); selesai(wadah);
    } catch (e) { galat(wadah, "Catatan rilis belum bisa dimuat. Periksa internetmu.", muat); }
  }
  muat();
})();

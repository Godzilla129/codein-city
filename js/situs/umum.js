/* CodeIn · bagian bersama halaman depan: alamat API, pembuat elemen, ambil JSON, menu HP.
   Data selalu dari CodeIn News (news.codeinhub.my.id). Kalau API tidak terjangkau, halaman menampilkan keadaan galat
   dengan tombol coba lagi; tidak ada angka atau isi karangan. Di localhost bisa diarahkan ke server lain: ?api=http://... */
const Situs = (() => {
  const lokal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const q = new URLSearchParams(location.search);
  const API = ((lokal && q.get("api")) || "https://news.codeinhub.my.id").replace(/\/+$/, "");
  const DOMAIN = "codeinhub.my.id";

  function el(tag, cls, teks) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (teks != null) e.textContent = teks;
    return e;
  }

  async function ambil(jalur, batas = 12000) {
    const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), batas);
    try {
      const r = await fetch(API + jalur, {headers: {Accept: "application/json"}, signal: ctrl.signal});
      if (!r.ok) throw new Error(`server menjawab ${r.status}`);
      return await r.json();
    } finally {
      clearTimeout(t);
    }
  }

  async function kirim(jalur, isi) {
    const r = await fetch(API + jalur, {method: "POST", headers: {"Content-Type": "application/json", "X-NA": "1", Accept: "application/json"},
      body: JSON.stringify(isi)});
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(d.error || `server menjawab ${r.status}`); e.status = r.status; throw e; }
    return d;
  }

  /* Tiga keadaan data (antislop R-27). wadah dikosongkan lalu diisi pesan; ulang = fungsi untuk tombol Coba lagi. */
  function memuat(wadah, teks) {
    wadah.replaceChildren(el("p", "status-data", teks || "Memuat…"));
    wadah.setAttribute("aria-busy", "true");
  }
  function kosong(wadah, teks, aksi) {
    wadah.removeAttribute("aria-busy");
    const p = el("div", "status-data"); p.append(el("p", null, teks));
    if (aksi) p.append(aksi);
    p.firstChild.style.margin = 0;
    wadah.replaceChildren(p);
  }
  function galat(wadah, teks, ulang) {
    wadah.removeAttribute("aria-busy");
    const p = el("div", "status-data galat");
    p.append(el("p", null, teks || "Data belum bisa dimuat karena CodeIn News sedang tidak bisa dihubungi."));
    p.firstChild.style.margin = 0;
    if (ulang) { const b = el("button", "tbl", "Coba lagi"); b.type = "button"; b.onclick = ulang; p.append(b); }
    wadah.replaceChildren(p);
  }
  function selesai(wadah) { wadah.removeAttribute("aria-busy"); }

  const tglPanjang = s => new Date(String(s).slice(0, 10) + "T00:00:00+07:00")
    .toLocaleDateString("id-ID", {timeZone: "Asia/Jakarta", weekday: "long", day: "numeric", month: "long", year: "numeric"});
  const tglPendek = s => new Date(String(s).slice(0, 10) + "T00:00:00+07:00")
    .toLocaleDateString("id-ID", {timeZone: "Asia/Jakarta", day: "numeric", month: "long", year: "numeric"});
  const foto = (id, ukuran = "kecil") => `${API}/api/galeri-komunitas/${encodeURIComponent(id)}/${ukuran}`;

  /* menu HP: tombol Menu membuka/menutup daftar halaman; Escape menutup dan mengembalikan fokus */
  function siapkanMenu() {
    const tombol = document.getElementById("btn-menu"), nav = document.getElementById("nav-utama");
    if (!tombol || !nav) return;
    const atur = buka => { nav.classList.toggle("buka", buka); tombol.setAttribute("aria-expanded", String(buka)); };
    tombol.addEventListener("click", () => atur(!nav.classList.contains("buka")));
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && nav.classList.contains("buka")) { atur(false); tombol.focus(); }
    });
    nav.addEventListener("click", e => { if (e.target.closest("a")) atur(false); });
  }
  document.addEventListener("DOMContentLoaded", siapkanMenu);

  // blok tanggal bergaya kalender sobek (bulan, tanggal, hari); hiasan, tanggal lengkap selalu ada juga sebagai teks
  function kalender(tgl) {
    const t = new Date(tgl + "T00:00:00+07:00"), opsi = {timeZone: "Asia/Jakarta"};
    const k = el("div", "kalender"); k.setAttribute("aria-hidden", "true");
    k.append(el("b", null, t.toLocaleDateString("id-ID", {...opsi, month: "short"})),
      el("span", null, t.toLocaleDateString("id-ID", {...opsi, day: "numeric"})),
      el("small", null, t.toLocaleDateString("id-ID", {...opsi, weekday: "short"})));
    return k;
  }

  return {API, DOMAIN, el, ambil, kirim, memuat, kosong, galat, selesai, tglPanjang, tglPendek, foto, kalender};
})();

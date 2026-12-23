/* CodeIn · halaman satu proyek: /hosting/<nama> (Cloudflare Pages menulis ulang ke proyek.html, lihat _redirects).
   Data dari /api/rumah. Pratinjau memuat situs aslinya di iframe ber-sandbox; kalau situsnya lambat atau menolak
   ditampilkan di dalam bingkai, tombol "Buka situsnya" tetap ada. */
(() => {
  const {el, ambil, memuat, kosong, galat, tglPendek, DOMAIN} = Situs;
  const w = document.getElementById("proyek-isi");
  const NAMA_RT = {php: "PHP", node: "Node.js", python: "Python"};
  const dariJalur = location.pathname.match(/^\/hosting\/([a-z0-9-]{1,40})\/?$/);
  const nama = dariJalur ? dariJalur[1] : (new URLSearchParams(location.search).get("nama") || "").toLowerCase();

  function pratinjau(p) {
    const mon = el("figure", "monitor"); mon.style.margin = 0;
    const bilah = el("div", "bilah");
    bilah.append(el("i"), el("i"), el("i"), el("span", null, p.url.replace(/^https?:\/\//, "")));
    const kaca = el("div", "kaca");
    const tutup = el("div", "tutup-kaca");
    tutup.append(el("p", null, "Memuat pratinjau situs…"));
    const f = el("iframe");
    f.title = `Pratinjau ${p.judul || p.nama}`;
    f.src = p.url;
    f.loading = "lazy";
    f.referrerPolicy = "strict-origin-when-cross-origin";
    f.setAttribute("sandbox", "allow-scripts allow-forms allow-same-origin allow-popups");
    let dimuat = false;
    f.addEventListener("load", () => { dimuat = true; tutup.hidden = true; });
    setTimeout(() => {
      if (dimuat) return;
      const a = el("a", "tbl utama", "Buka situsnya"); a.href = p.url; a.rel = "noopener";
      tutup.replaceChildren(el("p", null, "Pratinjau belum muncul. Bisa jadi servernya sedang menyala dari tidur, atau situsnya tidak mau ditampilkan di dalam bingkai."), a);
    }, 15000);
    kaca.append(f, tutup);
    mon.append(bilah, kaca);
    const cap = el("figcaption", "redup", "Pratinjau langsung dari situs aslinya. Tautan di dalamnya bisa diklik.");
    cap.style.cssText = "padding:10px 4px 12px;color:var(--redup);font-size:.9rem";
    mon.append(cap);
    return mon;
  }

  function tulis(p) {
    document.title = `${p.judul || p.nama} · Proyek anggota CodeIn`;
    const kiri = el("div"), kanan = el("div");
    const tanda = el("div", "tanda-baris");
    const tek = p.tipe === "full" ? [NAMA_RT[p.runtime] || "Backend", p.versi].filter(Boolean).join(" ") : "Situs statis";
    tanda.append(el("span", "tanda" + (p.tipe === "full" ? " full" : ""), tek));
    if (p.minggu_ini) tanda.append(el("span", "tanda minggu", "Pilihan minggu ini"));
    kiri.append(tanda, el("h1", null, p.judul || p.nama));
    kiri.lastChild.style.cssText = "font-size:clamp(2rem, 3vw + 1rem, 3rem);margin-top:12px;overflow-wrap:anywhere";
    if (p.deskripsi) kiri.append(el("p", null, p.deskripsi));
    const dl = el("dl");
    const baris = (k, v) => { if (v == null || v === "") return; dl.append(el("dt", null, k)); const dd = el("dd"); dd.append(v); dl.append(dd); };
    baris("Pembuat", p.pemilik || null);
    const tautan = (url, teks) => { const a = el("a", null, teks); a.href = url; a.rel = "noopener"; return a; };
    const alamat = tautan(p.url, p.nama);
    alamat.append(el("wbr"), `.${DOMAIN}`);        // di layar sempit terpotong sebelum titik, bukan di tengah "my.id"
    baris("Alamat", alamat);
    if (p.domain) baris("Domain sendiri", tautan(`https://${p.domain}`, p.domain));
    baris("Jenis hosting", p.tipe === "full" ? `Full (backend ${tek} di kontainer sendiri)` : "Statis");
    if (p.apresiasi_count) baris("Apresiasi warga", `${p.apresiasi_count}`);
    if (p.diunggah) baris("Pembaruan terakhir", tglPendek(p.diunggah));
    kiri.append(dl);
    const tombol = el("div", "baris-tombol");
    const buka = tautan(p.domain ? `https://${p.domain}` : p.url, "Buka situsnya"); buka.className = "tbl utama";
    const kota = el("a", "tbl", "Beri apresiasi di kota"); kota.href = "/kota";
    tombol.append(buka, kota);
    kiri.append(tombol);
    if (typeof KelolaProyek !== "undefined") KelolaProyek.pasang(kiri, p);        // domain sendiri, khusus pemilik
    kanan.append(pratinjau(p));
    const grid = el("div", "detail"); grid.append(kiri, kanan);
    w.replaceChildren(grid);
    w.removeAttribute("aria-busy");
  }

  async function muat() {
    if (!/^[a-z0-9-]{1,40}$/.test(nama)) { tidakAda(); return; }
    memuat(w, "Memuat proyek…");
    try {
      const d = await ambil("/api/rumah");
      const p = (Array.isArray(d) ? d : []).find(x => x.nama === nama);
      if (!p) { tidakAda(); return; }
      tulis(p);
    } catch (e) {
      galat(w, "Data proyek belum bisa dimuat karena CodeIn News sedang tidak bisa dihubungi.", muat);
    }
  }
  function tidakAda() {
    document.title = "Proyek tidak ditemukan · CodeIn";
    const a = el("a", "tbl", "Lihat semua proyek"); a.href = "/hosting#direktori";
    kosong(w, "Proyek ini tidak ditemukan atau sedang tidak tayang.", a);
  }
  muat();
})();

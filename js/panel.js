/* CodeIn City · dialog (isi gedung, daftar tempat), ikon piksel UI, dan tombol aksi.
   Saat dialog terbuka, permainan dijeda lewat Panel.terbuka(). */

const $ = id => document.getElementById(id);
const el = (tag, cls, teks) => { const e = document.createElement(tag); if (cls) e.className = cls; if (teks != null) e.textContent = teks; return e; };

const Ikon = (() => {
  let atlas = null;
  let memuat = false;

  function terapkan(e, nama, cadangan) {
    if (!e) return;
    e.dataset.ikon = nama || "";
    if (cadangan !== undefined) e.dataset.cadangan = cadangan;
    const pos = atlas && atlas.ikon && nama ? atlas.ikon[nama] : null;
    if (pos && typeof pos.x === "number" && typeof pos.y === "number") {
      const uk = atlas.ukuran || 16;
      const w = atlas.lebar || uk * Object.keys(atlas.ikon).length;
      const h = atlas.tinggi || uk;
      e.classList.add("siap");
      e.textContent = "";
      e.style.backgroundImage = "url(assets/sprites/ikon-ui.png)";
      e.style.backgroundPosition = `-${pos.x}px -${pos.y}px`;
      e.style.backgroundSize = `${w}px ${h}px`;
    } else {
      e.classList.remove("siap");
      e.style.backgroundImage = "";
      e.textContent = e.dataset.cadangan || "";
    }
  }

  function segarkanSemua() {
    document.querySelectorAll(".ikon-px[data-ikon]").forEach(e => terapkan(e, e.dataset.ikon, e.dataset.cadangan));
  }

  async function muat() {
    if (atlas || memuat) return;
    memuat = true;
    try {
      const r = await fetch("assets/sprites/ikon-ui.json", {headers: {Accept: "application/json"}});
      if (!r.ok) return;
      const d = await r.json();
      if (d && d.ikon) {
        atlas = d;
        segarkanSemua();
      }
    } catch (e) { /* pakai teks cadangan bila ikon belum tersedia */ }
    finally { memuat = false; }
  }

  function buat(nama, cadangan = "") {
    const s = el("span", "ikon-px");
    s.setAttribute("aria-hidden", "true");
    terapkan(s, nama, cadangan);
    return s;
  }

  if (document.readyState === "loading") addEventListener("DOMContentLoaded", () => { segarkanSemua(); muat(); });
  else { segarkanSemua(); muat(); }

  return {el: buat, set: terapkan, segarkan: segarkanSemua, siap: () => Boolean(atlas)};
})();

const Panel = (() => {
  let sebelum = null;     // elemen yang punya fokus sebelum dialog dibuka
  let memuatProyekku = null;

  function muatProyekku() {
    if (typeof Proyekku !== "undefined" && Proyekku.buka) return Promise.resolve(Proyekku);
    if (memuatProyekku) return memuatProyekku;
    memuatProyekku = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "js/proyekku.js";
      s.onload = () => resolve(typeof Proyekku !== "undefined" ? Proyekku : null);
      s.onerror = () => { memuatProyekku = null; reject(new Error("Gagal memuat panel Proyekku.")); };
      document.head.append(s);
    });
    return memuatProyekku;
  }
  function bukaProyekku() {
    muatProyekku().then(P => {
      if (P && P.buka) P.buka();
    }).catch(() => {
      buka("Proyekku", [el("p", "pesan", "Panel Proyekku sedang tidak bisa dimuat. Muat ulang halaman lalu coba lagi.")], [{teks: "Tutup"}]);
    });
  }
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", () => { muatProyekku().catch(() => {}); });
  else muatProyekku().catch(() => {});
  const LANDMARK_KOTA = [
    ["menara-jam", "Alun-alun & Menara Jam"],
    ["news", "CodeIn News (Redaksi)"],
    ["markas", "Markas CodeIn"],
    ["galeri", "Galeri Showcase"],
    ["galeri-komunitas", "Galeri Komunitas"],
    ["galeri-investasi", "Galeri Investasi GI FT"],
    ["pasar", "Pasar CodeIn"],
    ["toko", "Toko Mbak Tika"],
    ["kebun", "Kebun Kota"],
    ["gerbang-selatan", "Perumahan CodeIn"],
  ];

  // tombol: [{teks, utama, nonaktif, aksi, href}] (menutup dialog lalu menjalankan aksi). fokus: elemen yang diberi fokus, bawaan = tombol pertama.
  function buka(judul, isi, tombol, fokus) {
    const baruBuka = $("panel").hidden;
    if (baruBuka) sebelum = document.activeElement;      // dialog yang berganti isi tetap ingat fokus semula
    $("panel-judul").textContent = judul;
    $("panel-isi").replaceChildren(...isi);
    const baris = $("panel-tombol"); baris.replaceChildren();
    const daftarTombol = judul === "Peta Dunia CodeIn City"
      ? [...tombol.slice(0, -1), {teks: "Proyekku", aksi: bukaProyekku}, ...tombol.slice(-1)]
      : tombol;
    for (const t of daftarTombol) {
      let b;
      if (t.href) {
        b = el("a", "tbl" + (t.utama ? " utama" : ""), t.teks);
        b.href = t.href; b.target = "_blank"; b.rel = "noopener noreferrer";
        b.onclick = () => { if (typeof Suara !== "undefined") Suara.putar("ui-klik", 0.35); };
      } else {
        b = el("button", "tbl" + (t.utama ? " utama" : ""), t.teks); b.type = "button";
        if (t.nonaktif) b.disabled = true;
        b.onclick = () => {
          if (typeof Suara !== "undefined") Suara.putar("ui-klik", 0.35);
          tutup(true);
          if (t.aksi) t.aksi();
        };
      }
      baris.append(b);
    }
    $("panel").hidden = false;
    $("panel").scrollTop = 0; $("panel-isi").scrollTop = 0;
    if (baruBuka && typeof Suara !== "undefined") Suara.putar("ui-buka", 0.35);
    const targetFokus = fokus || baris.querySelector("button:not(:disabled), a[href]") || baris.querySelector("button");
    if (targetFokus) targetFokus.focus();
  }
  function tutup(senyap) {
    if ($("panel").hidden) return;
    if (!senyap && typeof Suara !== "undefined") Suara.putar("ui-tutup", 0.3);
    // fokus yang tertinggal di kolom formulir membuat tombol jalan (WASD, E) tidak terbaca setelah dialog ditutup
    if ($("panel").contains(document.activeElement)) document.activeElement.blur();
    $("panel").hidden = true;
    if (sebelum && document.contains(sebelum)) sebelum.focus();
  }
  const terbuka = () => !$("panel").hidden || !$("judul").hidden;

  /* Dialog satu gedung, isinya dari KOTA.panel di config.js */
  function gedung(kunci, nama) {
    if (kunci === "komputer-proyek" && typeof RumahProyek !== "undefined") { RumahProyek.komputer(); return; }
    if (kunci === "galeri-investasi" && typeof GI !== "undefined") { GI.buka(); return; }
    const p = KOTA.panel[kunci];
    if (!p) return;
    const isi = (p.isi || []).map(t => el("p", null, t));
    if (p.daftar) { const ul = el("ul"); p.daftar.forEach(t => ul.append(el("li", null, t))); isi.push(ul); }
    const tombol = (p.tombol || [{teks: "Tutup"}]).map((t, i) => ({teks: t.teks, utama: i === 0 && (t.url || t.pintu),
      aksi: t.url ? () => { location.href = t.url; } : t.pintu ? () => Kota.masuk(t.pintu) : null}));
    buka(p.judul || nama, isi, tombol);
  }

  function buatBarisTempat(nama, aksiKlik, labelTombol = "Ke sana") {
    const li = el("li"), b = el("button", "tbl", labelTombol); b.type = "button";
    b.onclick = () => {
      if (typeof Suara !== "undefined") Suara.putar("teleport", 0.45);
      tutup(true);
      if (document.activeElement) document.activeElement.blur();
      aksiKlik();
    };
    li.append(el("span", null, nama), b);
    return li;
  }

  function kategoriKota(p) {
    if (p.tujuan === "rumah" || p.id === "gerbang-selatan" || p.tujuan === "kavling") return "Perumahan & Kavling";
    if (p.id === "kebun" || p.id === "pasar" || p.id === "patung" || p.tujuan === "gerbang") return "Lahan & Alam";
    return "Gedung Utama";
  }

  /* Daftar tempat: cara cepat (dan cara tanpa berjalan) untuk mencapai setiap gedung dan kavling */
  function tempat() {
    const ruangKini = Kota.ruang();
    const isi = [];
    const pulang = Perumahan.tombolPulang();         // "Pulang ke rumahku" (warga) di atas daftar
    if (pulang) isi.push(pulang);

    // saat di dalam ruangan atau perumahan, beri tombol 1-tap keluar ke kota + lompat ke landmark utama
    if (ruangKini !== "kota") {
      const pintuKeluar = Kota.pintu().find(p => p.aksi === "keluar" && p.tujuan === "kota");
      const keKota = el("button", "tbl utama pulang", "Keluar ke Kota");
      keKota.type = "button";
      keKota.onclick = () => {
        if (typeof Suara !== "undefined") Suara.putar("pintu-buka", 0.45);
        tutup(true);
        if (document.activeElement) document.activeElement.blur();
        Kota.keTempat("kota", (pintuKeluar && pintuKeluar.ke) || null);
      };
      isi.push(keKota);
    }

    // Pintu cepat hosting proyek & Proyekku: bisa dibuka dari mana saja di kota tanpa jalan kaki ke Markas
    const barisHosting = el("div", "baris-tombol");
    if (typeof RumahProyek !== "undefined" && RumahProyek.formulir) {
      const btnHosting = el("button", "tbl utama", "Hosting proyek");
      btnHosting.type = "button";
      btnHosting.id = "btn-panel-hosting";
      btnHosting.onclick = () => {
        if (typeof Suara !== "undefined") Suara.putar("ui-klik", 0.35);
        tutup(true);
        RumahProyek.formulir();
      };
      barisHosting.append(btnHosting);
    }
    const btnProyekku = el("button", "tbl", "Proyekku");
    btnProyekku.type = "button";
    btnProyekku.id = "btn-panel-proyekku";
    btnProyekku.onclick = () => {
      if (typeof Suara !== "undefined") Suara.putar("ui-klik", 0.35);
      tutup(true);
      bukaProyekku();
    };
    barisHosting.append(btnProyekku);
    isi.push(barisHosting);

    isi.push(el("p", null, "Pilih tempat untuk langsung berpindah ke depannya."));

    const sudah = new Set();
    const grup = new Map();
    const tambahGrup = (kat, li) => {
      if (!grup.has(kat)) grup.set(kat, el("ul", "tempat"));
      grup.get(kat).append(li);
    };

    for (const p of Kota.pintu()) {
      if (p.tujuan === "petak" || p.tujuan === "bukutamu" || p.tujuan === "lahan") continue;   // petak kebun, kotak surat, lahan kota
      const kunci = `${p.id || ""}|${p.aksi || ""}|${p.tujuan || ""}|${p.nama || ""}`;
      if (sudah.has(kunci)) continue; sudah.add(kunci);
      const nama = p.tujuan === "proyek" && !p.proyek ? `Rumah proyek (${p.id})` : p.nama;
      const kat = ruangKini === "kota"
        ? kategoriKota(p)
        : (p.tujuan === "kavling" ? "Perumahan & Kavling" : "Di ruangan ini");
      tambahGrup(kat, buatBarisTempat(nama, () => Kota.pindahKe(p.id)));
    }

    if (ruangKini === "kota") {
      if (typeof Kota.pindahTitik === "function") {
        tambahGrup("Lahan & Alam", buatBarisTempat("Dermaga Pancing", () => Kota.pindahTitik(81 * 16 + 8, 33 * 16 + 8, "kanan")));
      }
      for (const kat of ["Gedung Utama", "Lahan & Alam", "Perumahan & Kavling"]) {
        const ul = grup.get(kat);
        if (!ul || !ul.children.length) continue;
        isi.push(el("h3", "tempat-kat", kat), ul);
      }
    } else {
      const ulLokal = grup.get("Di ruangan ini");
      if (ulLokal && ulLokal.children.length) isi.push(el("h3", "tempat-kat", "Di lokasi ini"), ulLokal);
      const ulKav = grup.get("Perumahan & Kavling");
      if (ulKav && ulKav.children.length) isi.push(el("h3", "tempat-kat", "Perumahan & Kavling"), ulKav);
      const ulKota = el("ul", "tempat");
      for (const [id, nama] of LANDMARK_KOTA) {
        ulKota.append(buatBarisTempat(nama, () => Kota.keTempat("kota", id)));
      }
      isi.push(el("h3", "tempat-kat", "Landmark Kota Utama"), ulKota);
    }

    const judul = {kota: "Tempat di CodeIn City", markas: "Tempat di Markas CodeIn", galeri: "Tempat di Galeri Showcase", redaksi: "Tempat di Kantor Redaksi", toko: "Di Toko Mbak Tika",
                   perumahan: "Tempat di Perumahan CodeIn", rumah: "Di dalam rumah", komunitas: "Di Galeri Komunitas", gi: "Di Galeri Investasi GI FT"}[ruangKini] || "Tempat";
    buka(judul, isi, [{teks: "Tutup"}]);
  }

  $("panel").addEventListener("click", e => { if (e.target.id === "panel") tutup(); });
  addEventListener("keydown", e => {
    if ($("panel").hidden) return;
    if (e.key === "Escape") { e.preventDefault(); tutup(); }
    if (e.key === "Tab") {    // fokus tetap di dalam dialog
      const f = [...$("panel").querySelectorAll("button, a[href], input, select")].filter(x => !x.disabled && x.tabIndex >= 0);
      if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
    }
  });

  return {buka, tutup, terbuka, gedung, tempat, bukaProyekku};
})();

/* CodeIn City · hosting proyek anggota (CodeIn Rumah).
   Semua anggota bisa menghosting situs proyeknya; pendaftarannya lewat Kak Rani di Markas (js/warga.js).
   Semua situs yang tayang tercantum di Direktori Proyek. Empat rumah di peta (pintu dengan tujuan "proyek": proyek-1
   sampai proyek-4) adalah hadiah untuk proyek unggulan yang dipilih admin, bukan syarat untuk dihosting.
     GET  /api/rumah          -> semua proyek yang sudah tayang; yang dapat rumah membawa id rumahnya
     POST /api/rumah/ajukan   -> pendaftaran hosting, khusus warga yang login (js/akun.js); admin menyetujui di /admin,
                                 lalu mengirim kunci upload (statis) atau akses server (full). Pengajuan memuat jenis hosting:
                                 tipe "statis" (default) atau "full" (backend + database) dengan runtime node|python|php
                                 dan db sqlite|mariadb, plus opsional github (pemilik/repo atau link) dan gh_cabang:
                                 saat disetujui, server langsung ditarik dari repo itu dan deploy key dikirim bersama aksesnya
   Situs proyeknya sendiri disajikan oleh layanan CodeIn Rumah di https://<nama>.codeinhub.my.id. */

const RumahProyek = (() => {
  const lokal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const API = ((lokal && new URLSearchParams(location.search).get("api")) || KOTA.news).replace(/\/+$/, "");
  const DOMAIN = KOTA.domain, SEGAR = 120000;
  const POLA = /^[a-z0-9](?:[a-z0-9-]{1,18}[a-z0-9])$/;
  const DIPESAN = new Set(["www", "news", "live", "rumah", "admin", "api", "mail", "smtp", "imap", "pop", "ftp", "cdn", "static",
    "assets", "kota", "city", "codein", "codeinhub", "ns1", "ns2", "status", "login", "auth", "dashboard"]);
  const RUNTIME = [
    ["node", "Ada package.json → Node.js"],
    ["python", "Ada requirements.txt → Python"],
    ["php", "Ada artisan → PHP (Laravel)"],
    ["belum-tahu", "Tidak yakin → biar admin yang tentukan"],
  ];
  // sama dengan pemeriksaan di server (services/rumah.py baca_github)
  const POLA_GITHUB = /^(?:https?:\/\/)?(?:www\.)?(?:github\.com[/:]|git@github\.com:)?[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?\/[A-Za-z0-9_.-]{1,100}?(?:\.git)?\/?$/;
  const POLA_CABANG = /^[A-Za-z0-9][A-Za-z0-9_./-]{0,99}$/;
  const TIPE_PILIHAN = [
    ["statis", "Situs atau halaman — HTML, CSS, JavaScript, atau hasil build React / Vue / Vite"],
    ["full", "Aplikasi yang punya server sendiri — perlu backend dan database"],
    ["belum-tahu", "Belum tahu / bingung"],
  ];
  let daftar = [], keadaan = "memuat", isian = null, terakhir = 0, memuat = null;

  /* ---------- data (cache sesi ringan + fallback aman) ---------- */
  async function segarkan(paksa = false) {
    if (document.hidden && !paksa) return daftar;
    if (memuat) return memuat;
    if (keadaan === "siap" && !paksa && Date.now() - terakhir < SEGAR) return daftar;
    terakhir = Date.now();
    memuat = (async () => {
      const batas = new AbortController(), waktu = setTimeout(() => batas.abort(), 15000);
      try {
        let d;
        if (typeof Akun !== "undefined" && Akun.sudahWarga()) {
          d = await Akun.ambil("/api/rumah");
        } else {
          const r = await fetch(API + "/api/rumah", {headers: {Accept: "application/json"}, signal: batas.signal});
          if (!r.ok) throw new Error("HTTP " + r.status);
          d = await r.json();
        }
        daftar = Array.isArray(d) ? d.filter(s => s && s.judul && /^https:\/\//.test(s.url || "")) : [];
        keadaan = "siap";
      } catch (e) {
        if (keadaan !== "siap") keadaan = "gagal";
      } finally { clearTimeout(waktu); memuat = null; }
      terapkan();
      return daftar;
    })();
    return memuat;
  }
  // tulis nama proyek di papan nama rumahnya; slot proyek-1..4 yang belum terpasang otomatis diisi karya dari /api/rumah
  function terapkan() {
    if (Kota.ruang() !== "kota") return;
    const pintuProyek = Kota.pintu().filter(p => p.tujuan === "proyek");
    const dipakai = new Set();
    for (const p of pintuProyek) {
      if (!p.namaAsli) p.namaAsli = p.nama;
      const s = daftar.find(d => d.rumah === p.id) || null;
      p.proyek = s;
      if (s) dipakai.add(s.nama || s.judul);
    }
    const sisa = daftar.filter(d => !d.rumah && !dipakai.has(d.nama || d.judul));
    for (const p of pintuProyek) {
      if (!p.proyek && sisa.length) p.proyek = sisa.shift();
      const s = p.proyek;
      p.nama = s ? s.judul : p.namaAsli;
      if (p.labelEl) { p.labelEl.textContent = s ? s.judul : p.namaAsli; p.labelEl.classList.toggle("kosong", !s); }
    }
  }

  /* ---------- dialog ---------- */
  const paragraf = t => el("p", null, t);

  function buka(p) {
    if (keadaan === "memuat" && !daftar.length) segarkan(true).catch(() => {});
    if (p.proyek) {
      const s = p.proyek, isi = [];
      if (s.deskripsi) { const dp = paragraf(s.deskripsi); dp.className = "proyek-desk"; isi.push(dp); }
      if (s.pemilik) isi.push(el("p", "redup", "Penghuni: " + s.pemilik));
      isi.push(el("p", "redup", s.url.replace("https://", "")));
      // situs proyek dibuka di tab baru dengan rel="noopener noreferrer"
      Panel.buka(s.judul, isi, [{teks: "Buka situsnya ↗", utama: true, href: s.url}, {teks: "Tutup"}]);
      return;
    }
    if (keadaan === "gagal") {
      Panel.buka(p.namaAsli || p.nama, [
        el("p", null, "Etalase karya CodeIn City siap menampilkan situs proyek anggota."),
        el("p", "redup", "Daftar proyek live dari CodeIn News belum bisa diambil saat ini. Coba lagi sebentar atau daftar lewat Kak Rani di Markas.")
      ], [{teks: "Antar ke Kak Rani", utama: true, aksi: () => Kota.keResepsionis()}, {teks: "Tutup"}]);
      return;
    }
    Panel.buka(p.namaAsli || p.nama, [
      paragraf("Rumah ini disiapkan untuk proyek unggulan anggota CodeIn, dipilih admin dari proyek yang sudah tayang."),
      paragraf(`Semua proyek bisa dihosting gratis di namaproyek.${DOMAIN} dan tercantum di Direktori Proyek. Kamu bisa langsung daftar di sini atau lewat Kak Rani di Markas CodeIn.`),
    ], [{teks: "Daftar hosting proyek", utama: true, aksi: () => formulir()}, {teks: "Antar ke Kak Rani", aksi: () => Kota.keResepsionis()}, {teks: "Direktori proyek", aksi: direktori}, {teks: "Tutup"}]);
  }

  // dari teks bebas ke subdomain: "Aetheria: Pengembara!" -> "aetheria-pengembara"
  const jadikanNama = t => t.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 20).replace(/-+$/, "");

  function periksa(f) {
    if (f.judul.trim().length < 2) return ["judul", "Nama proyek wajib diisi."];
    if (!POLA.test(f.nama)) return ["nama", "Subdomain 3 sampai 20 huruf kecil, angka, atau tanda minus, tanpa minus di awal atau akhir."];
    if (DIPESAN.has(f.nama)) return ["nama", "Subdomain itu dipakai CodeIn sendiri. Pilih nama lain."];
    if (daftar.some(d => d.nama === f.nama)) return ["nama", "Subdomain itu sudah dipakai proyek lain."];
    if (f.deskripsi.trim().length < 5) return ["deskripsi", "Deskripsi minimal 5 huruf."];
    if (f.pemilik.trim().length < 2) return ["pemilik", "Nama kamu atau timmu wajib diisi."];
    if (f.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) return ["email", "Format email belum benar."];
    const wa = f.wa.replace(/\D/g, "").length;
    if (f.wa.trim() && (wa < 9 || wa > 15)) return ["wa", "Nomor WhatsApp belum benar."];
    if (!["statis", "full", "belum-tahu"].includes(f.tipe)) return ["tipe", "Pilih bentuk proyekmu dulu."];
    if (f.tipe === "full") {
      if (!RUNTIME.some(r => r[0] === f.runtime)) return ["runtime", "Pilih bahasa proyekmu, atau pilih tidak yakin."];
      const gh = f.github.trim(), cabang = f.gh_cabang.trim();
      if (gh && !POLA_GITHUB.test(gh)) return ["github", "Tulis repo sebagai pemilik/nama-repo, atau tempel link GitHub-nya."];
      if (cabang && (!POLA_CABANG.test(cabang) || cabang.includes("..") || /\/\/|\/\.|[/.]$|\.lock$/.test(cabang)))
        return ["gh_cabang", "Nama branch belum benar. Kalau ragu, kosongkan saja (dipakai main)."];
    }
    if (!f.setuju) return ["setuju", "Centang persetujuan Aturan Rumah Proyek dulu."];
    return null;
  }

  function formulir() {
    if (!Akun.sudahWarga()) { Akun.pastikan("Daftar hosting proyek", formulir); return; }
    const FITUR = "Daftar hosting proyek", ULANG = formulir;
    if (!isian) {
      const nama = Akun.warga().nama;
      isian = {judul: "", nama: "", deskripsi: "", pemilik: nama, email: "", wa: "", website: "", setuju: false, namaDiubah: false,
               tipe: "statis", runtime: "belum-tahu", db: "sqlite", github: "", gh_cabang: ""};
    }
    const f = isian;
    const form = el("form", "isian"), medan = {}, pesan = el("p", "pesan"); form.noValidate = true; pesan.setAttribute("role", "status");
    const alamat = el("p", "redup");
    const tulisAlamat = () => { alamat.textContent = f.nama ? `Alamat situsmu: ${f.nama}.${DOMAIN}` : `Alamat situsmu: namaproyek.${DOMAIN}`; };
    const kolom = (label, kunci, maks, tipe, contoh, tambahan) => {
      const l = el("label", null, label), i = el("input");
      i.type = tipe; i.maxLength = maks; i.value = f[kunci]; i.name = kunci; if (contoh) i.placeholder = contoh;
      i.spellcheck = false; i.autocomplete = {pemilik: "name", email: "email", wa: "tel"}[kunci] || "off";
      i.oninput = () => { f[kunci] = i.value; pesan.textContent = ""; if (tambahan) tambahan(i); };
      l.append(i); medan[kunci] = i; return l;
    };
    const kolomJudul = kolom("Nama proyek", "judul", 28, "text", "Maksimal 28 huruf", () => {
      if (!f.namaDiubah) { f.nama = jadikanNama(f.judul); medan.nama.value = f.nama; tulisAlamat(); }      // subdomain mengikuti nama proyek
    });
    const kolomNama = kolom("Subdomain", "nama", 20, "text", "huruf kecil, angka, minus", i => {
      i.value = i.value.toLowerCase().replace(/[^a-z0-9-]/g, ""); f.nama = i.value; f.namaDiubah = true; tulisAlamat();
    });
    tulisAlamat();
    const jebakan = el("input", "jebakan"); jebakan.name = "website"; jebakan.tabIndex = -1; jebakan.autocomplete = "off"; jebakan.setAttribute("aria-hidden", "true");
    jebakan.oninput = () => { f.website = jebakan.value; };
    // persetujuan aturan: wajib dicentang, halaman aturannya ada di layanan CodeIn Rumah
    const setuju = el("label", "setuju"), centang = el("input"), aturan = el("a", null, "Aturan Rumah Proyek");
    centang.type = "checkbox"; centang.name = "setuju"; centang.checked = f.setuju;
    centang.onchange = () => { f.setuju = centang.checked; pesan.textContent = ""; };
    aturan.href = `https://rumah.${DOMAIN}/aturan`; aturan.target = "_blank"; aturan.rel = "noopener noreferrer";
    const teksSetuju = el("span"); teksSetuju.append("Aku sudah membaca dan setuju dengan ", aturan, ".");
    setuju.append(centang, teksSetuju); medan.setuju = centang;
    // Satu pertanyaan berbahasa manusia: bentuk proyek (statis / full / belum-tahu).
    // Pertanyaan bahasa hanya muncul untuk aplikasi berserver sendiri; database tidak ditanyakan ke anggota (default sqlite).
    const jenis = el("fieldset", "pilihan"), rinciJenis = el("p", "redup"), wadahFull = el("div");
    jenis.append(el("legend", "label", "Proyekmu bentuknya apa?"));
    const PENJELAS = {
      statis: "Cocok untuk situs, portofolio, game web, atau hasil build React, Vue, dan Vite. Nanti kamu cukup unggah satu file .zip.",
      full: "Cocok untuk aplikasi yang butuh backend dan database. Admin akan menyiapkan server khusus dan mengirim akses File Browser.",
      "belum-tahu": "Tidak apa-apa! Tulis saja gambaran proyekmu di kolom deskripsi, nanti admin yang bantu menentukan paket hosting yang pas.",
    };
    const tulisJenis = () => { rinciJenis.textContent = PENJELAS[f.tipe] || ""; wadahFull.hidden = f.tipe !== "full"; };
    for (const [nilai, teks] of TIPE_PILIHAN) {
      const lab = el("label", "setuju"), r = el("input"); Object.assign(r, {type: "radio", name: "tipe", value: nilai, checked: f.tipe === nilai});
      lab.style.alignItems = "start";
      lab.style.padding = "4px 0";
      r.onchange = () => { f.tipe = nilai; pesan.textContent = ""; tulisJenis(); };
      lab.append(r, el("span", null, teks)); jenis.append(lab);
      if (!medan.tipe) medan.tipe = r;
    }
    const blokRuntime = el("fieldset", "pilihan");
    blokRuntime.append(el("legend", "label", "Ditulis pakai apa? (lihat file di folder proyekmu)"));
    for (const [nilai, teks] of RUNTIME) {
      const lab = el("label", "setuju"), r = el("input"); Object.assign(r, {type: "radio", name: "runtime", value: nilai, checked: f.runtime === nilai});
      lab.style.alignItems = "start";
      lab.style.padding = "4px 0";
      r.onchange = () => { f.runtime = nilai; pesan.textContent = ""; };
      lab.append(r, el("span", null, teks)); blokRuntime.append(lab);
      if (!medan.runtime) medan.runtime = r;
    }
    // GitHub opsional: kalau diisi, server menarik dari repo itu setiap ada push (deploy key dikirim admin bersama akses)
    const blokGithub = el("div");
    blokGithub.append(
      kolom("Repo GitHub (boleh kosong)", "github", 200, "text", "pemilik/nama-repo atau link GitHub"),
      kolom("Branch (boleh kosong)", "gh_cabang", 100, "text", "main"),
      el("p", "redup", "Kalau diisi, proyekmu tayang sendiri setiap kamu push ke GitHub, tanpa upload manual. Bersama akses server, admin mengirim satu kunci (deploy key) yang cukup kamu tempel sekali di Settings → Deploy keys repo itu. Repo private juga bisa."));
    wadahFull.append(blokRuntime, blokGithub);
    tulisJenis();
    const kirim = el("button", "tbl utama", "Kirim pengajuan"); kirim.type = "submit";
    form.append(kolomJudul, kolomNama, alamat, jenis, rinciJenis, wadahFull,
      kolom("Deskripsi singkat", "deskripsi", 120, "text", "Ceritakan proyekmu secara singkat (maks. 120 huruf)"),
      kolom("Nama kamu atau tim", "pemilik", 40, "text"),
      kolom("Email (boleh kosong)", "email", 80, "email", "nama@email.com"),
      kolom("Nomor WhatsApp (boleh kosong)", "wa", 20, "tel", "08…"),
      el("p", "redup", "Petunjuk akses hosting dikirim admin lewat email atau WhatsApp yang kamu isi. Kalau dua-duanya kosong, admin memakai email akun Google-mu. Hanya admin CodeIn yang bisa melihatnya."));
    form.append(setuju, jebakan, pesan, kirim);
    form.onsubmit = async e => {
      e.preventDefault();
      const salah = periksa(f);
      if (salah) { pesan.textContent = salah[1]; if (medan[salah[0]]) medan[salah[0]].focus(); return; }
      kirim.disabled = true; pesan.textContent = "Mengirim…";
      try {
        const {namaDiubah, ...kirimkan} = f;
        if (kirimkan.tipe === "full") {
          kirimkan.db = "sqlite";
          kirimkan.github = f.github.trim();
          kirimkan.gh_cabang = f.gh_cabang.trim();
          if (!kirimkan.github) { delete kirimkan.github; delete kirimkan.gh_cabang; }
        } else {
          delete kirimkan.runtime;
          delete kirimkan.db;
          delete kirimkan.github;
          delete kirimkan.gh_cabang;
        }
        await Akun.kirim("/api/rumah/ajukan", kirimkan);
        const full = f.tipe === "full", belumTahu = f.tipe === "belum-tahu", pakaiGithub = full && Boolean(f.github.trim());
        const alamatnya = `${f.nama}.${DOMAIN}`;
        isian = null;
        Panel.buka("Pendaftaran terkirim", [paragraf(belumTahu
          ? "Terima kasih. Admin CodeIn akan meninjau deskripsi proyekmu, menentukan paket hosting yang paling pas, lalu mengirim petunjuk aksesnya lewat kontak yang kamu isi, atau ke email akun Google-mu."
          : full
            ? "Terima kasih. Admin CodeIn akan meninjau pendaftaranmu, menyiapkan servernya, lalu mengirim alamat File Browser, pengguna, dan sandinya lewat kontak yang kamu isi, atau ke email akun Google-mu."
              + (pakaiGithub ? " Pesannya juga memuat deploy key: tempel sekali di repo GitHub-mu, setelah itu setiap push tayang sendiri." : "")
            : "Terima kasih. Admin CodeIn akan meninjau pendaftaranmu dan mengirim kunci upload lewat kontak yang kamu isi, atau ke email akun Google-mu."),
          paragraf(belumTahu
            ? `Setelah disetujui admin, proyekmu akan tayang di ${alamatnya} dan masuk Direktori Proyek. Kamu bisa memantau status pengajuan kapan saja di panel Proyekku.`
            : full
              ? `Setelah servernya siap, proyekmu tayang di ${alamatnya} dan masuk Direktori Proyek. Proyek yang bagus bisa dipilih admin untuk dapat rumah di kota.`
              : `Setelah unggahanmu diterbitkan, situsnya tayang di ${alamatnya} dan masuk Direktori Proyek. Proyek yang bagus bisa dipilih admin untuk dapat rumah di kota.`)], [{teks: "Tutup"}]);
      } catch (err) {
        kirim.disabled = false;
        if (err.status === 401) { Akun.pastikan(FITUR, ULANG); return; }
        pesan.textContent = err instanceof TypeError ? "Belum terkirim: CodeIn News sedang tidak bisa dihubungi. Isianmu masih ada, coba lagi sebentar." : "Belum terkirim: " + err.message;
      }
    };
    Panel.buka("Daftar hosting proyek", [paragraf(`Gratis untuk anggota CodeIn. Proyekmu tayang di namaproyek.${DOMAIN} dan masuk Direktori Proyek. Tidak perlu bingung istilah teknis — kalau ragu, pilih "Belum tahu / bingung".`), form], [{teks: "Batal"}], medan.judul);
  }

  async function apresiasi(s, ulang) {
    if (!s || !s.nama) return;
    if (!Akun.sudahWarga()) {
      Akun.pastikan(`Memberi apresiasi untuk ${s.judul}`, () => apresiasi(s, ulang));
      return;
    }
    try {
      const h = await Akun.kirim("/api/rumah/apresiasi", {nama: s.nama});
      s.apresiasi_count = typeof h.apresiasi_count === "number" ? h.apresiasi_count : ((s.apresiasi_count || 0) + (s.sudah_apresiasi ? 0 : 1));
      s.sudah_apresiasi = true;
      if (typeof Suara !== "undefined") Suara.putar("apresiasi", 0.55);
      Kota.kabar(`Kamu mengapresiasi ${s.judul}!`);
      if (ulang) ulang();
    } catch (e) {
      Kota.kabar("Belum berhasil: " + (e instanceof TypeError ? "CodeIn News sedang tidak bisa dihubungi." : e.message));
    }
  }

  async function komputer() {
    if (!daftar.length) await segarkan(true).catch(() => {});
    const kode = typeof Perumahan !== "undefined" ? Perumahan.kini() : null;
    const k = kode && typeof Perumahan !== "undefined" && Perumahan.data() ? Perumahan.data()[kode] : null;
    const pemilik = k && k.pemilik ? k.pemilik : null;
    const proyek = pemilik
      ? daftar.find(d => (d.pemilik_kode && pemilik.kode && d.pemilik_kode === pemilik.kode) ||
                         (d.pemilik && pemilik.nama && d.pemilik.toLowerCase() === pemilik.nama.toLowerCase()))
      : null;
    const pemilikRumah = typeof Perumahan !== "undefined" && Perumahan.pemilikKini();
    if (proyek) {
      const isi = [];
      if (proyek.minggu_ini) isi.push(el("span", "lencana-langka langka", "Proyek Minggu Ini"));
      if (proyek.deskripsi) { const dp = paragraf(proyek.deskripsi); dp.className = "proyek-desk"; isi.push(dp); }
      isi.push(el("p", "redup", `Karya ${proyek.pemilik || (pemilik && pemilik.nama) || "warga"} · ${proyek.url.replace("https://", "")}`));
      isi.push(el("p", "redup", `Apresiasi warga: ${proyek.apresiasi_count || 0} 👍`));
      const tombol = [
        {teks: "Buka situsnya ↗", utama: true, href: proyek.url},
        {teks: proyek.sudah_apresiasi ? `Diapresiasi 👍 (${proyek.apresiasi_count || 0})` : `Apresiasi 👍 (${proyek.apresiasi_count || 0})`,
         nonaktif: !!proyek.sudah_apresiasi, aksi: () => apresiasi(proyek, komputer)},
        {teks: "Tur Karya", aksi: () => turKarya(0)},
        {teks: "Tutup"},
      ];
      Panel.buka(`Komputer Proyek · ${proyek.judul}`, isi, tombol);
      return;
    }
    const ol = el("ol");
    [
      "Siapkan situs statis (index.html atau folder dist hasil build) lalu bungkus jadi 1 file .zip.",
      `Daftar subdomain gratis namaproyek.${DOMAIN} lewat Kak Rani di meja resepsionis Markas CodeIn.`,
      `Unggah file .zip di rumah.${DOMAIN} memakai kunci upload — situs langsung tayang dan muncul di komputer ini!`,
    ].forEach(t => ol.append(el("li", null, t)));
    const isi = [
      el("p", null, `${pemilik ? pemilik.nama : "Penghuni rumah ini"} belum menayangkan proyek di CodeIn Rumah.`),
      el("p", "redup", "Cara hosting proyek gratis untuk warga CodeIn:"),
      ol,
    ];
    const tombol = [{teks: "Tur Karya", utama: true, aksi: () => turKarya(0)}];
    if (pemilikRumah) {
      tombol.push({teks: "Daftar hosting proyek", aksi: () => formulir()});
      tombol.push({teks: "Daftar lewat Kak Rani", aksi: () => Kota.keResepsionis()});
    }
    tombol.push({teks: "Tutup"});
    Panel.buka("Komputer Proyek", isi, tombol);
  }

  async function turKarya(idx = 0) {
    if (!daftar.length) await segarkan(true).catch(() => {});
    if (!daftar.length) {
      Panel.buka("Tur Karya CodeIn", [
        el("p", null, keadaan === "gagal" ? "Daftar karya belum bisa dimuat. Coba lagi sebentar." : "Belum ada proyek anggota yang tayang."),
      ], [{teks: "Antar ke Kak Rani", utama: true, aksi: () => Kota.keResepsionis()}, {teks: "Tutup"}]);
      return;
    }
    const urut = [...daftar].sort((a, b) => (b.minggu_ini ? 1 : 0) - (a.minggu_ini ? 1 : 0) || (b.apresiasi_count || 0) - (a.apresiasi_count || 0));
    const i = ((idx % urut.length) + urut.length) % urut.length;
    const s = urut[i];
    const kartu = el("div", "tur-karya-kartu");
    kartu.append(
      el("p", "kecil", s.minggu_ini ? `★ Proyek Minggu Ini · ${i + 1}/${urut.length}` : `Karya ${i + 1} dari ${urut.length}`),
      el("h3", null, s.judul),
      el("p", "proyek-desk", s.deskripsi || "Karya anggota komunitas CodeIn."),
      el("p", "redup", [s.pemilik && ("oleh " + s.pemilik), s.url.replace("https://", "")].filter(Boolean).join(" · "))
    );
    const nav = el("div", "baris-tombol");
    if (urut.length > 1) {
      const prev = el("button", "tbl", "← Sebelumnya"); prev.type = "button"; prev.onclick = () => turKarya(i - 1);
      const next = el("button", "tbl", "Berikutnya →"); next.type = "button"; next.onclick = () => turKarya(i + 1);
      nav.append(prev, next);
    }
    const ap = el("button", "tbl", s.sudah_apresiasi ? `Diapresiasi 👍 (${s.apresiasi_count || 0})` : `Apresiasi 👍 (${s.apresiasi_count || 0})`);
    ap.type = "button";
    if (s.sudah_apresiasi) ap.disabled = true;
    ap.onclick = () => apresiasi(s, () => turKarya(i));
    nav.append(ap);
    Panel.buka("Tur Karya CodeIn", [kartu, nav], [
      {teks: "Buka situsnya ↗", utama: true, href: s.url},
      {teks: "Semua proyek", aksi: direktori},
      {teks: "Tutup"},
    ]);
  }

  /* ---------- Direktori Proyek: semua situs anggota yang sudah tayang ---------- */
  function direktori() {
    const isi = [];
    if (keadaan !== "siap") isi.push(el("p", "redup", keadaan === "gagal" ? "Direktori belum bisa dimuat. CodeIn News mungkin sedang tidak terjangkau, coba lagi sebentar." : "Memuat direktori…"));
    else if (!daftar.length) isi.push(paragraf("Belum ada proyek yang tayang. Punyamu bisa jadi yang pertama."));
    else {
      isi.push(el("p", "redup", `${daftar.length} proyek anggota yang sudah tayang. Yang bertanda rumah sedang menempati rumah di kota.`));
      const ul = el("ul", "galeri");
      for (const s of [...daftar].sort((a, b) => (b.rumah ? 1 : 0) - (a.rumah ? 1 : 0) || a.judul.localeCompare(b.judul))) {
        const li = el("li"), baris = el("div", "galeri-aksi"), buka = el("a", "tbl kecil-tbl", "Buka situsnya ↗");
        buka.href = s.url; buka.target = "_blank"; buka.rel = "noopener noreferrer";
        baris.append(buka);
        if (s.rumah && Kota.ruang() === "kota") {
          const ke = el("button", "tbl kecil-tbl", "Ke rumahnya"); ke.type = "button";
          ke.onclick = () => { Panel.tutup(); Kota.pindahKe(s.rumah); };
          baris.append(ke);
        }
        li.append(el("b", null, (s.rumah ? "🏠 " : "") + s.judul));
        if (s.deskripsi) { const sp = el("span", "proyek-desk", s.deskripsi); li.append(sp); }
        li.append(el("span", "redup", [s.pemilik && "oleh " + s.pemilik, s.url.replace("https://", ""), `👍 ${s.apresiasi_count || 0}`].filter(Boolean).join(" · ")));
        li.append(baris); ul.append(li);
      }
      isi.push(ul);
    }
    // pendaftaran bisa langsung dibuka dari mana saja; Kak Rani di Markas tetap berfungsi sebagai salah satu pintu
    const daftarkan = {teks: "Daftar hosting proyek", aksi: () => formulir()};
    Panel.buka("Direktori Proyek", isi, [{teks: "Tur Karya", utama: true, aksi: () => turKarya(0)}, daftarkan, {teks: "Tutup"}]);
  }

  Kota.saatSiap(() => terapkan());
  if (typeof Akun !== "undefined" && Akun.saatBerubah) Akun.saatBerubah(k => { if (k !== "memuat") segarkan(true); });
  segarkan();
  setInterval(segarkan, SEGAR);
  addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - terakhir > SEGAR / 2) segarkan(); });

  return {buka, formulir, direktori, komputer, turKarya, daftar: () => daftar};
})();

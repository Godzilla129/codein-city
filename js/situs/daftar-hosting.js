/* CodeIn · Pendaftaran hosting dari halaman /hosting (dulu hanya lewat CodeIn City).
   Alurnya sama dengan formulir di kota dan memakai API yang sama:
     1. Masuk dengan Google dan jadi warga (js/situs/warga.js): warga baru wajib memilih nama dulu.
        Server juga mewajibkannya (warga.wajib_bernama), jadi tanpa akun warga pengajuan selalu ditolak.
     3. POST /api/rumah/ajukan    -> pengajuan; admin menyetujui di /admin, akses dikirim lewat kontak yang diisi
   Pemeriksaan isian sama dengan server (services/rumah.py submit); server tetap pemeriksa terakhir.
   Dialog dibuka dari tombol [data-daftar-hosting], atau otomatis kalau alamatnya /hosting#daftar. */
(() => {
  const {DOMAIN, el} = Situs;
  const $ = id => document.getElementById(id);
  const dlg = $("dlg-hosting");
  if (!dlg) return;

  const KATALOG = {php: ["8.3", "8.4", "8.5"], node: ["20", "22", "24"], python: ["3.12", "3.13", "3.14"]};   // sama dengan tenant.KATALOG
  const BAWAAN = {php: "8.4", node: "22", python: "3.13"};
  const NAMA_RT = {php: "PHP", node: "Node.js", python: "Python"};
  const POLA = /^[a-z0-9](?:[a-z0-9-]{1,18}[a-z0-9])$/;
  const DIPESAN = new Set(["www", "news", "live", "rumah", "admin", "api", "mail", "smtp", "imap", "pop", "ftp", "cdn", "static",
    "assets", "kota", "city", "codein", "codeinhub", "ns1", "ns2", "status", "login", "auth", "dashboard", "saas-origin"]);
  const POLA_GITHUB = /^(?:https?:\/\/)?(?:www\.)?(?:github\.com[/:]|git@github\.com:)?[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?\/[A-Za-z0-9_.-]{1,100}?(?:\.git)?\/?$/;
  const POLA_CABANG = /^[A-Za-z0-9][A-Za-z0-9_./-]{0,99}$/;
  const PENJELAS = {
    statis: "Nanti kamu cukup mengunggah satu file .zip berisi situsmu.",
    full: "Admin menyiapkan server khusus untuk proyekmu dan mengirim akses File Browser.",
    "belum-tahu": "Tidak apa-apa. Ceritakan proyekmu di kolom deskripsi, nanti admin yang bantu menentukan paketnya.",
  };
  let warga = null, pemicu = null, namaDiubah = false;

  /* ---------- tampilan: satu bagian terlihat pada satu waktu ---------- */
  const BAGIAN = ["hs-memuat", "hs-masuk", "hs-nama", "hs-form", "hs-selesai"];
  function lihat(id, fokus) {
    for (const b of BAGIAN) $(b).hidden = b !== id;
    const f = fokus || $(id).querySelector("input:not([type=hidden]):not(.jebak), button");
    if (f && dlg.open) f.focus();
  }
  function memuatTeks(t) { $("hs-memuat").textContent = t; lihat("hs-memuat"); }

  /* ---------- langkah ---------- */
  async function mulai() {
    memuatTeks("Menyiapkan formulir…");
    try { await Warga.siapkan(); }
    catch (e) { memuatTeks("Formulir belum bisa dimuat. Periksa internetmu, lalu buka lagi dialog ini."); return; }
    if (!Warga.adaAkun()) { lihat("hs-masuk"); return; }
    await kenaliWarga();
  }

  async function kenaliWarga() {
    memuatTeks("Memeriksa akunmu…");
    try {
      warga = await Warga.kenali();
    } catch (e) {
      if (e.status === 401 || e.status === 403) { $("hs-pesan-masuk").textContent = e.message; lihat("hs-masuk"); return; }
      memuatTeks("Akunmu belum bisa diperiksa: " + Warga.pesan(e));
      return;
    }
    if (warga.perluNama) { lihat("hs-nama"); return; }      // belum jadi warga: wajib pilih nama dulu
    tampilkanFormulir();
  }

  async function masukGoogle() {
    const pesan = $("hs-pesan-masuk"), tombol = $("hs-btn-masuk");
    pesan.textContent = ""; tombol.disabled = true;
    const salah = await Warga.masukGoogle();
    tombol.disabled = false;
    if (salah || !Warga.adaAkun()) { pesan.textContent = salah; return; }
    await kenaliWarga();
  }

  async function simpanNama(ev) {
    ev.preventDefault();
    const f = ev.target, pesan = $("hs-pesan-nama"), nama = f.elements.nama.value.trim();
    if (nama.length < 3) { pesan.textContent = "Nama warga minimal 3 huruf."; f.elements.nama.focus(); return; }
    const btn = f.querySelector("button[type=submit]"); btn.disabled = true; pesan.textContent = "Menyimpan…";
    try {
      warga = await Warga.simpanNama(nama);
      pesan.textContent = ""; tampilkanFormulir();
    } catch (e) { pesan.textContent = Warga.pesan(e); f.elements.nama.focus(); }
    finally { btn.disabled = false; }
  }

  /* ---------- formulir pendaftaran ---------- */
  const form = $("hs-form"), m = form.elements;
  const jadikanNama = t => t.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 20).replace(/-+$/, "");
  const nilai = n => (form.querySelector(`input[name=${n}]:checked`) || {}).value;
  const bersihkanDomain = v => v.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/\.$/, "");

  const pakaiDomain = () => nilai("alamat") === "sendiri";
  function tulisAlamat() {
    const sub = `${m.nama.value || "namaproyek"}.${DOMAIN}`, dom = bersihkanDomain(m.domain.value);
    $("hs-domain").hidden = !pakaiDomain();
    $("hs-label-sub").textContent = pakaiDomain() ? "Alamat cadangan di codeinhub.my.id" : "Subdomain";
    $("hs-alamat").textContent = pakaiDomain()
      ? `Alamat situsmu: ${dom || "app.domainmu.com"}, dan cadangannya ${sub}`
      : `Alamat situsmu: ${sub}`;
  }
  function tulisJenis() {
    const tipe = nilai("tipe"), rt = nilai("runtime");
    $("hs-jelas-tipe").textContent = PENJELAS[tipe] || "";
    $("hs-full").hidden = tipe !== "full";
    const adaVersi = tipe === "full" && KATALOG[rt];
    $("hs-versi-wadah").hidden = !adaVersi;
    if (adaVersi && $("hs-versi").dataset.rt !== rt) {
      $("hs-versi").replaceChildren(...KATALOG[rt].map(v => {
        const o = el("option", null, `${NAMA_RT[rt]} ${v}${v === BAWAAN[rt] ? " (disarankan)" : ""}`); o.value = v; o.selected = v === BAWAAN[rt]; return o;
      }));
      $("hs-versi").dataset.rt = rt;
    }
  }

  function tampilkanFormulir() {
    $("hs-sapa").textContent = `Masuk sebagai warga ${warga.nama}.`;
    if (!m.pemilik.value) m.pemilik.value = warga.nama;
    $("hs-pesan").textContent = "";
    tulisAlamat(); tulisJenis();
    lihat("hs-form", form.querySelector("input[name=alamat]:checked"));
  }

  function periksa() {
    const judul = m.judul.value.trim(), nama = m.nama.value, email = m.email.value.trim(), wa = m.wa.value.replace(/\D/g, "");
    if (pakaiDomain()) {
      const dom = bersihkanDomain(m.domain.value);
      if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(dom) || dom.split(".").length < 3) return ["domain", "Tulis domainnya sebagai subdomain, misalnya app.domainmu.com."];
      if (dom.endsWith("." + DOMAIN) || dom === DOMAIN) return ["domain", `Untuk alamat ${DOMAIN}, pilih Alamat gratis dari CodeIn saja.`];
    }
    if (judul.length < 2) return ["judul", "Nama proyek wajib diisi (2 sampai 28 huruf)."];
    if (!POLA.test(nama)) return ["nama", "Subdomain 3 sampai 20 huruf kecil, angka, atau tanda minus, tanpa minus di awal atau akhir."];
    if (DIPESAN.has(nama)) return ["nama", "Subdomain itu dipakai CodeIn sendiri. Pilih nama lain."];
    if (m.deskripsi.value.trim().length < 5) return ["deskripsi", "Deskripsi minimal 5 huruf."];
    if (m.pemilik.value.trim().length < 2) return ["pemilik", "Nama kamu atau timmu wajib diisi."];
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return ["email", "Format email belum benar."];
    if (m.wa.value.trim() && (wa.length < 9 || wa.length > 15)) return ["wa", "Nomor WhatsApp belum benar."];
    if (nilai("tipe") === "full") {
      const gh = m.github.value.trim(), cabang = m.gh_cabang.value.trim();
      if (gh && !POLA_GITHUB.test(gh)) return ["github", "Tulis repo sebagai pemilik/nama-repo, atau tempel link GitHub-nya."];
      if (cabang && (!POLA_CABANG.test(cabang) || cabang.includes("..") || /\/\/|\/\.|[/.]$|\.lock$/.test(cabang)))
        return ["gh_cabang", "Nama branch belum benar. Kalau ragu, kosongkan saja (dipakai main)."];
    }
    if (!m.setuju.checked) return ["setuju", "Centang persetujuan Aturan Rumah Proyek dulu."];
    return null;
  }

  async function kirimPendaftaran(ev) {
    ev.preventDefault();
    const pesan = $("hs-pesan"), salah = periksa();
    if (salah) { pesan.textContent = salah[1]; m[salah[0]].focus(); return; }
    const tipe = nilai("tipe");
    const isi = {judul: m.judul.value.trim(), nama: m.nama.value, deskripsi: m.deskripsi.value.trim(), pemilik: m.pemilik.value.trim(),
      email: m.email.value.trim(), wa: m.wa.value.trim(), website: m.website.value, setuju: true, tipe};
    if (pakaiDomain()) isi.domain = bersihkanDomain(m.domain.value);
    if (tipe === "full") {
      isi.runtime = nilai("runtime"); isi.db = "sqlite";
      if (KATALOG[isi.runtime]) isi.versi = $("hs-versi").value;
      if (m.github.value.trim()) { isi.github = m.github.value.trim(); isi.gh_cabang = m.gh_cabang.value.trim(); }
    }
    const btn = $("hs-kirim"); btn.disabled = true; btn.textContent = "Mengirim…"; pesan.textContent = "";
    try {
      const jawab = await Warga.minta("POST", "/api/rumah/ajukan", isi);
      const alamat = isi.domain || `${isi.nama}.${DOMAIN}`;
      // server lama (sebelum v49) tidak mencatat domain: beri tahu supaya diajukan dari halaman proyek setelah tayang
      const domainTercatat = !isi.domain || (jawab && jawab.domain_ingin);
      $("hs-selesai-teks").textContent = tipe === "full"
        ? "Admin CodeIn akan meninjau pendaftaranmu, menyiapkan servernya, lalu mengirim alamat File Browser dan aksesnya lewat kontak yang kamu isi, atau ke email akun Google-mu."
          + (isi.github ? " Pesannya juga memuat deploy key untuk repo GitHub-mu." : "")
        : tipe === "belum-tahu"
          ? "Admin CodeIn akan membaca deskripsi proyekmu, menentukan paket yang paling pas, lalu mengirim petunjuk aksesnya lewat kontak yang kamu isi."
          : "Admin CodeIn akan meninjau pendaftaranmu lalu mengirim kunci upload lewat kontak yang kamu isi, atau ke email akun Google-mu.";
      $("hs-selesai-alamat").textContent = !domainTercatat
        ? `Domain ${isi.domain} belum ikut tercatat. Setelah proyekmu tayang di ${isi.nama}.${DOMAIN}, ajukan domainnya dari halaman proyekmu (Masuk sebagai pemilik).`
        : isi.domain
          ? `Setelah disetujui, pesan dari admin memuat satu record CNAME untuk ${isi.domain}. Begitu kamu pasang, situsmu tayang di ${isi.domain} (cadangannya ${isi.nama}.${DOMAIN}).`
          : `Setelah tayang, alamatnya ${alamat}. Status pengajuan bisa kamu pantau di panel Proyekku di CodeIn City.`;
      form.reset(); namaDiubah = false; tulisAlamat();
      lihat("hs-selesai");
    } catch (e) {
      if (e.status === 401) { lihat("hs-masuk"); $("hs-pesan-masuk").textContent = "Sesi login berakhir. Masuk lagi, isianmu tidak hilang."; return; }
      pesan.textContent = "Belum terkirim: " + Warga.pesan(e);
    } finally { btn.disabled = false; btn.textContent = "Kirim pendaftaran"; }
  }

  m.judul.addEventListener("input", () => { if (!namaDiubah) { m.nama.value = jadikanNama(m.judul.value); tulisAlamat(); } });
  m.nama.addEventListener("input", () => {
    m.nama.value = m.nama.value.toLowerCase().replace(/[^a-z0-9-]/g, ""); namaDiubah = m.nama.value !== ""; tulisAlamat();
  });
  m.domain.addEventListener("input", tulisAlamat);
  form.addEventListener("change", ev => {
    if (ev.target.name === "alamat") { tulisAlamat(); if (pakaiDomain()) m.domain.focus(); }
    if (ev.target.name === "tipe" || ev.target.name === "runtime") tulisJenis();
    $("hs-pesan").textContent = "";
    // pilihan bahasa dan versi muncul di bawah: gulir supaya langsung terlihat, jangan tersembunyi di bawah lipatan dialog
    if (ev.target.name === "tipe" && ev.target.value === "full")
      $("hs-full").scrollIntoView({block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"});
  });
  form.addEventListener("submit", kirimPendaftaran);
  $("hs-nama").addEventListener("submit", simpanNama);
  $("hs-btn-masuk").addEventListener("click", masukGoogle);
  $("hs-ganti-akun").addEventListener("click", async () => { await Warga.keluar(); warga = null; $("hs-pesan-masuk").textContent = ""; lihat("hs-masuk"); });

  /* ---------- buka dan tutup ---------- */
  function buka(dari) {
    pemicu = dari || null;
    if (!dlg.open) dlg.showModal();
    if (!$("hs-selesai").hidden || $("hs-form").hidden) mulai(); else lihat("hs-form", m.judul);
  }
  dlg.addEventListener("click", e => { if (e.target === dlg || e.target.closest("[data-tutup]")) dlg.close(); });
  dlg.addEventListener("close", () => {
    if (location.hash === "#daftar") history.replaceState(null, "", location.pathname + location.search);
    if (pemicu) pemicu.focus();
  });
  document.querySelectorAll("[data-daftar-hosting]").forEach(b => b.addEventListener("click", () => buka(b)));
  if (location.hash === "#daftar") buka();
  window.addEventListener("hashchange", () => { if (location.hash === "#daftar") buka(); });
})();

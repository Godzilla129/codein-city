/* CodeIn · akun warga untuk halaman luar (/hosting dan /hosting/<nama>). Setara js/akun.js di kota, tanpa ketergantungan
   ke kode game. Login Google lewat Firebase (berkasnya baru dimuat saat dibutuhkan); profil warga ada di CodeIn News:
     POST /api/warga/masuk    warga dikenali, atau dibuat (warga baru wajib memilih nama sebelum bisa mendaftar apa pun)
     PUT  /api/warga/profil   menyimpan nama warga
   Sesi login sama dengan di /kota (satu situs, satu penyimpanan Firebase). Penanda "codein-situs-masuk" di localStorage
   hanya dipakai untuk memutuskan apakah Firebase dimuat otomatis di halaman proyek; isinya tidak berisi data akun. */
const Warga = (() => {
  const {API} = Situs;
  // Kunci publik Firebase (sama dengan KOTA.firebase di js/config.js; bukan rahasia, dibatasi domain di Firebase)
  const FIREBASE = {apiKey: "AIzaSyCkoS9aR97PURBoviTtPCdMiPqEH2IwCsM", authDomain: "codein-city.firebaseapp.com",
    projectId: "codein-city", appId: "1:945212767826:web:39ad37be63733b26af698b"};
  const GALAT_GOOGLE = {
    "auth/popup-closed-by-user": "", "auth/cancelled-popup-request": "", "auth/user-cancelled": "",
    "auth/popup-blocked": "Jendela login diblokir browser. Izinkan pop-up untuk codeinhub.my.id, lalu coba lagi.",
    "auth/network-request-failed": "Internet sedang putus. Coba lagi sebentar.",
    "auth/unauthorized-domain": "Alamat ini belum diizinkan untuk login. Kabari admin CodeIn, ya.",
    "auth/too-many-requests": "Terlalu banyak percobaan. Tunggu sebentar, lalu coba lagi.",
  };
  const PENANDA = "codein-situs-masuk";
  let auth = null, janji = null, warga = null;

  const tandai = ada => { try { ada ? localStorage.setItem(PENANDA, "1") : localStorage.removeItem(PENANDA); } catch (e) { /* penyimpanan mati */ } };
  const pernahMasuk = () => { try { return localStorage.getItem(PENANDA) === "1"; } catch (e) { return false; } };

  function muatSkrip(src) {
    return new Promise((ok, gagal) => {
      if (document.querySelector(`script[src="${src}"]`)) { ok(); return; }
      const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => gagal(new Error(src));
      document.head.append(s);
    });
  }
  // Firebase dimuat dan sesi lama dipulihkan. Panggil sebelum tombol "Masuk dengan Google" bisa ditekan, supaya
  // jendela login dibuka langsung oleh klik pengunjung (kalau tidak, browser memblokir pop-up-nya).
  function siapkan() {
    if (janji) return janji;
    janji = (async () => {
      await muatSkrip("/vendor/firebase-app-compat.js");
      await muatSkrip("/vendor/firebase-auth-compat.js");
      if (!firebase.apps.length) firebase.initializeApp(FIREBASE);
      auth = firebase.auth(); auth.languageCode = "id";
      await new Promise(ok => { const lepas = auth.onAuthStateChanged(() => { lepas(); ok(); }); });
      if (!auth.currentUser) tandai(false);
    })();
    janji.catch(() => { janji = null; });
    return janji;
  }

  async function minta(metode, jalur, isi) {
    const u = auth && auth.currentUser;
    if (!u) throw Object.assign(new Error("Masuk dulu dengan akun Google, ya."), {status: 401});
    const r = await fetch(API + jalur, {method: metode, body: isi === undefined ? undefined : JSON.stringify(isi),
      headers: {"Content-Type": "application/json", "X-NA": "1", Authorization: "Bearer " + await u.getIdToken()}});
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(d.error || `Server menolak (kode ${r.status}).`), {status: r.status});
    return d;
  }

  // Masuk dengan Google. Mengembalikan "" kalau berhasil atau dibatalkan, selain itu pesan untuk ditampilkan.
  async function masukGoogle() {
    try {
      const penyedia = new firebase.auth.GoogleAuthProvider();
      penyedia.setCustomParameters({prompt: "select_account"});
      await auth.signInWithPopup(penyedia);
      tandai(true);
      return "";
    } catch (e) {
      return e.code in GALAT_GOOGLE ? GALAT_GOOGLE[e.code] : "Belum bisa masuk: " + (e.message || e.code);
    }
  }

  // Kenali warga dari akun Google yang sedang masuk. Akun yang diblokir atau ditolak server langsung dikeluarkan.
  async function kenali() {
    try {
      warga = await minta("POST", "/api/warga/masuk", {nama: "", karakter: Math.floor(Math.random() * 12)});
      tandai(true);
      return warga;
    } catch (e) {
      if (e.status === 401 || e.status === 403) await keluar();
      throw e;
    }
  }

  async function simpanNama(nama) {
    warga = await minta("PUT", "/api/warga/profil", {nama, karakter: warga ? warga.karakter : 0});
    return warga;
  }

  async function keluar() {
    warga = null; tandai(false);
    if (auth) await auth.signOut().catch(() => {});
  }

  const pesan = e => e instanceof TypeError ? "CodeIn News sedang tidak bisa dihubungi. Coba lagi sebentar." : e.message;

  return {siapkan, minta, masukGoogle, kenali, simpanNama, keluar, pesan, pernahMasuk,
    adaAkun: () => Boolean(auth && auth.currentUser), saya: () => warga,
    sudahWarga: () => Boolean(warga && !warga.perluNama)};
})();

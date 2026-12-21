/* CodeIn City · mulai. Kota dibuka langsung, tanpa layar gerbang (pendaftaran hosting, acara, dan penjelasan komunitas
   ada di halaman luar codeinhub.my.id). Layar memuat tetap tampil sampai kota siap dan status login diketahui:
     - warga yang login  -> langsung masuk sebagai warga (warga baru memilih nama dan karakter dulu)
     - selain itu        -> mode Intip kota, dengan bilah "Masuk dengan Google"
   Uji otomatis di localhost (?uji=1) langsung masuk seperti dulu. */

// alamat lama tombol hosting (/kota?ke=hosting): pendaftaran sekarang ada di halaman Hosting
if (new URLSearchParams(location.search).get("ke") === "hosting") location.replace("/hosting#daftar");

const permainan = Kota.nyalakan();
const layarMuat = document.getElementById("memuat-awal");
const teksMuat = layarMuat.querySelector("p");
let kotaSiap = false;
const kotaSiapJanji = new Promise(selesai => {
  Kota.saatMemuat(v => {
    teksMuat.textContent = v >= 1 ? "Kota siap" : `Memuat CodeIn City… ${Math.round(v * 100)}%`;
    if (v >= 1 && !kotaSiap) { kotaSiap = true; selesai(); }
  });
  setTimeout(selesai, 15000);                               // jangan pernah tertahan di layar memuat
});

async function bukaKota() {
  if (Gerbang.lewati) {
    layarMuat.remove();
    const profilTersimpan = Profil.muat();
    if (profilTersimpan) Judul.masuk(profilTersimpan); else Judul.tampil(null);
    return;
  }
  // status login dipulihkan Firebase dari kunjungan sebelumnya (paling lama 8 detik ditunggu)
  await Promise.all([kotaSiapJanji, Promise.race([Akun.tunggu(), new Promise(r => setTimeout(r, 8000))])]);
  layarMuat.remove();
  const k = Akun.keadaan(), w = Akun.warga();
  if (k === "warga" && w && w.perluNama) {
    Judul.tampil(Profil.muat(), "Pilih nama dan karakter wargamu dulu. " + (Akun.pesan() || ""));
  } else if (k === "warga" && w) {
    Judul.masuk({nama: w.nama, karakter: w.karakter});
  } else {
    Gerbang.mulaiIntip();
    if (k === "galat" && Akun.pesan()) Kota.kabar(Akun.pesan(), 7000);
  }
}
bukaKota();

if (typeof Acara !== "undefined" && Acara.cekHadir) {
  Akun.tunggu().then(() => Acara.cekHadir(true));
}
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

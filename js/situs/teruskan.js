/* Alamat lama CodeIn City: dulu kota ada di codeinhub.my.id/, sekarang di /kota. Tautan dan QR yang sudah tersebar
   (?hadir=KODE untuk absen acara, ?ke=, ?tamu, ?live=, ?cuaca=, ?uji) diteruskan ke kota dengan parameter yang sama.
   Dipasang di <head> beranda supaya beranda tidak sempat tergambar dulu. */
(() => {
  const q = new URLSearchParams(location.search);
  if (["hadir", "ke", "tamu", "live", "cuaca", "uji"].some(k => q.has(k))) location.replace("/kota" + location.search + location.hash);
})();

/* Layar penuh untuk ponsel & tablet (Des 2026).
   Saat HP dimiringkan, bilah alamat peramban memakan seperempat tinggi layar. Tombol ini (hanya muncul di perangkat sentuh yang
   mendukung Fullscreen API, misalnya Chrome Android) menyembunyikan bilah itu. iPhone tidak mendukungnya untuk halaman biasa;
   di sana pengunjung bisa memakai "Tambahkan ke Layar Utama" (manifest.webmanifest membuka kota tanpa bilah alamat). */
const Layar = (() => {
  const el = document.documentElement;
  const minta = el.requestFullscreen || el.webkitRequestFullscreen;
  const keluar = document.exitFullscreen || document.webkitExitFullscreen;
  const aktif = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  const sentuh = matchMedia("(hover:none) and (pointer:coarse)").matches;
  const mandiri = matchMedia("(display-mode: fullscreen), (display-mode: standalone)").matches;
  const btn = document.getElementById("btn-layar");

  function segarkan() {
    if (!btn) return;
    btn.setAttribute("aria-pressed", aktif() ? "true" : "false");
    btn.title = aktif() ? "Keluar layar penuh" : "Layar penuh";
    const sr = btn.querySelector(".sr");
    if (sr) sr.textContent = btn.title;
  }
  function alih() {
    try {
      if (aktif()) keluar.call(document);
      else { const p = minta.call(el, {navigationUI: "hide"}); if (p && p.catch) p.catch(() => {}); }
    } catch (e) { /* peramban menolak, biarkan */ }
  }
  if (btn && minta && sentuh && !mandiri && (document.fullscreenEnabled || document.webkitFullscreenEnabled)) {
    btn.hidden = false;
    btn.addEventListener("click", alih);
    document.addEventListener("fullscreenchange", segarkan);
    document.addEventListener("webkitfullscreenchange", segarkan);
    segarkan();
  }
  return {aktif, alih};
})();

/* CodeIn City · layar judul: pilih karakter dan nama panggilan, dan masuk sebagai warga (js/akun.js). */

const Judul = (() => {
  let pilih = 0;
  const kotak = $("pilih-karakter");

  // gambar wajah karakter diambil dari assets/sprites/orang.png (kolom kedua = menghadap depan, tiap karakter 3 baris)
  function aturMuka(span, k) {
    span.style.backgroundPosition = `calc(var(--s) * -16px) calc(var(--s) * -${k * 48}px)`;
  }
  function tandai() {
    [...kotak.children].forEach((b, i) => { b.setAttribute("aria-checked", String(i === pilih)); b.tabIndex = i === pilih ? 0 : -1; });
  }
  KOTA.karakter.forEach((k, i) => {
    const b = el("button", "kar"); b.type = "button"; b.setAttribute("role", "radio"); b.setAttribute("aria-label", k.nama); b.title = k.nama;
    const m = el("span", "muka"); aturMuka(m, i); b.append(m);
    b.onclick = () => { pilih = i; tandai(); };
    kotak.append(b);
  });
  kotak.addEventListener("keydown", e => {
    const geser = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[e.key];
    if (!geser) return;
    e.preventDefault(); e.stopPropagation();
    pilih = (pilih + geser + KOTA.karakter.length) % KOTA.karakter.length; tandai(); kotak.children[pilih].focus();
  });

  const diJudul = () => !$("judul").hidden;

  // Profil dibuka dari dalam kota: bisa ditutup tanpa mengubah apa pun (Escape, klik di luar, atau tombol Kembali ke kota).
  // Warga baru yang belum punya nama tetap harus memilih nama dulu.
  const bisaBatal = () => !!Kota.profil() && !sibuk && !(Akun.keadaan() === "warga" && Akun.warga().perluNama);
  function batal() {
    if (!diJudul() || !bisaBatal()) return;
    $("judul").hidden = true; $("hud").hidden = false;
    if (document.activeElement) document.activeElement.blur();
  }
  addEventListener("keydown", e => { if (e.key === "Escape" && diJudul() && bisaBatal()) { e.preventDefault(); batal(); } });
  $("judul").addEventListener("click", e => { if (e.target.id === "judul") batal(); });
  $("btn-batal-profil").onclick = batal;

  function masuk(p) {
    if (Akun.keadaan() === "warga") Gerbang.selesaiIntip();
    Profil.simpan(p);
    $("judul").hidden = true; $("hud").hidden = false;
    $("hud-nama").textContent = p.nama; aturMuka($("hud-muka"), p.karakter);
    const desktop = matchMedia("(hover: hover) and (pointer: fine)").matches;
    const pt = $("petunjuk");
    if (desktop) {
      pt.innerHTML = 'Jalan: <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> atau panah · Aksi: <kbd>E</kbd><span id="petunjuk-obrol" hidden> · Obrol: <kbd>Enter</kbd></span>';
    } else {
      pt.textContent = "Sentuh & geser layar untuk jalan · Ketuk tombol di bawah untuk aksi";
    }
    pt.hidden = false;
    Kota.mulai(p);
    if (typeof Ramai !== "undefined" && Ramai.segarkanTampil) Ramai.segarkanTampil();
    if (typeof TurRani !== "undefined" && TurRani.periksa) TurRani.periksa();
    if (document.activeElement) document.activeElement.blur();
  }
  function isi(p) {
    pilih = p ? p.karakter : Math.floor(Math.random() * KOTA.karakter.length);
    $("nama").value = p && !(Akun.keadaan() === "warga" && /^Pengunjung \d+$/.test(p.nama)) ? p.nama : "";
    tandai();
  }
  function tulisLencanaProfil() {
    const box = $("profil-lencana");
    if (!box || typeof Profil === "undefined" || !Profil.lencana) return;
    const daftar = Profil.lencana();
    box.hidden = !daftar.length;
    if (!daftar.length) { box.replaceChildren(); return; }
    const kepala = el("p", "kecil", "Lencana diraih");
    const ul = el("ul", "lencana-daftar");
    for (const l of daftar) {
      const li = el("li", "lencana-baris");
      const im = el("img");
      im.src = l.kode === "lulus-spm-gi-ft" || l.kode === "melek-pasar-modal"
        ? "assets/sprites/lencana/badge-investasi.png"
        : "assets/sprites/lencana/badge-sharing.png";
      im.alt = ""; im.width = 40; im.height = 40; im.onerror = () => im.remove();
      const meta = el("div", "lencana-meta");
      meta.append(el("b", null, l.nama || l.kode), el("span", "redup", l.deskripsi || ""));
      li.append(im, meta);
      ul.append(li);
    }
    box.replaceChildren(kepala, ul);
  }
  // pesanAwal: misalnya "Pilih nama wargamu dulu" saat warga baru belum punya nama
  function tampil(p, pesanAwal) {
    isi(p);
    $("pesan-nama").textContent = pesanAwal || "";
    tulisLencanaProfil();
    tulisAkun(); $("hud").hidden = true; $("judul").hidden = false;
    $("btn-batal-profil").hidden = !bisaBatal();
    $("btn-mulai").textContent = bisaBatal() ? "Simpan" : "Mulai jelajah";
    if (pesanAwal) $("nama").focus();
  }

  /* ---------- bagian akun di layar judul ---------- */
  let sibuk = false;
  function tulisAkun() {
    const k = Akun.keadaan(), w = Akun.warga(), tombol = $("btn-akun");
    $("akun").hidden = k === "mati";
    $("akun").dataset.k = k;
    $("akun-pesan").textContent = k === "warga" && !w.perluNama ? "" : Akun.pesan();
    tombol.disabled = sibuk || k === "memuat";
    $("nama").placeholder = k === "warga" ? "Nama wargamu" : "Kosongkan untuk nama acak";
    const btnLencana = $("btn-profil-lencana");
    if (btnLencana) btnLencana.hidden = !(k === "warga" && w && !w.perluNama);
    if (k === "warga") {
      $("akun-teks").textContent = w.perluNama ? "Kamu sudah masuk. Pilih nama wargamu, lalu tekan Mulai jelajah."
        : `Kamu masuk sebagai warga ${w.nama}. Nama dan karaktermu tersimpan di akunmu.`;
      tombol.textContent = "Keluar dari akun";
    } else if (k === "memuat") {
      $("akun-teks").textContent = "Memeriksa akun…"; tombol.textContent = "Masuk dengan Google";
    } else {
      $("akun-teks").textContent = "Masuk kota wajib login dengan akun Google. Gratis, cukup sekali. Tanpa login kamu hanya bisa mengintip kota.";
      tombol.textContent = k === "galat" ? "Coba masuk lagi" : "Masuk dengan Google";
    }
  }
  $("btn-akun").onclick = async () => {
    if (sibuk) return;
    sibuk = true; tulisAkun();
    if (Akun.keadaan() === "warga") {
      await Akun.keluar();
      if (!Gerbang.lewati) { location.reload(); return; }      // keluar dari akun = kembali ke Gerbang CodeIn
    } else {
      // profil yang sedang diisi dipakai untuk warga baru
      const cek = Profil.cekNama($("nama").value);
      if (cek.ok && $("nama").value.trim()) Profil.simpan({karakter: pilih, nama: cek.nama});
      const salah = await Akun.masuk();
      const w = Akun.warga();
      if (Akun.keadaan() === "warga" && !w.perluNama) isi({nama: w.nama, karakter: w.karakter});
      if (salah) $("akun-pesan").textContent = salah;
    }
    sibuk = false; tulisAkun();
    if (Akun.keadaan() === "warga" && Akun.warga().perluNama) $("nama").focus();
  };

  // Akun berubah (login dipulihkan saat halaman dibuka, masuk, keluar): layar judul dan bilah atas ikut diperbarui
  Akun.saatBerubah((k, w) => {
    $("btn-profil").classList.toggle("warga", k === "warga");
    $("btn-profil").title = k === "warga" ? "Profil warga: ganti karakter, nama, atau keluar" : "Ganti karakter atau nama, atau masuk sebagai warga";
    if (diJudul()) {
      tulisAkun();
      if (k === "warga" && !w.perluNama && !sibuk) isi({nama: w.nama, karakter: w.karakter});
      return;
    }
    const p = Kota.profil();
    if (Gerbang.mengintip() && k !== "warga") return;            // tamu yang sedang mengintip kota memang belum login
    // sesi login habis atau dicabut saat di kota: kembali ke gerbang
    if ((k === "tamu" || k === "galat") && p && !Gerbang.lewati) { Gerbang.tampil(k === "galat" ? Akun.pesan() : "Sesi loginmu sudah berakhir. Masuk lagi, ya."); return; }
    if (k === "warga" && w.perluNama) tampil(Profil.muat(), "Pilih nama wargamu dulu. " + Akun.pesan());
    else if (k === "warga" && p && (Gerbang.mengintip() || p.nama !== w.nama || p.karakter !== w.karakter)) masuk({nama: w.nama, karakter: w.karakter});
  });

  $("form-judul").addEventListener("submit", async e => {
    e.preventDefault();
    if (sibuk) return;
    if (Akun.keadaan() !== "warga" && !Gerbang.lewati && !Gerbang.mengintip()) {          // masuk kota wajib login (kecuali sedang mode intip/uji)
      $("pesan-nama").textContent = "Masuk dengan akun Google dulu, lewat tombol di bawah.";
      $("btn-akun").focus(); return;
    }
    const warga = Akun.keadaan() === "warga", w = Akun.warga();
    if (warga && !$("nama").value.trim()) { $("pesan-nama").textContent = "Isi nama wargamu dulu."; $("nama").focus(); return; }
    const cek = Profil.cekNama($("nama").value);
    if (!cek.ok) { $("pesan-nama").textContent = cek.alasan; $("nama").focus(); return; }
    const p = {karakter: pilih, nama: cek.nama};
    if (warga && (w.perluNama || w.nama !== p.nama || w.karakter !== p.karakter)) {
      sibuk = true; $("btn-mulai").disabled = true; $("pesan-nama").textContent = "Menyimpan ke akunmu…";
      try { await Akun.simpanProfil(p); $("pesan-nama").textContent = ""; }
      catch (err) {
        $("pesan-nama").textContent = err instanceof TypeError ? "Belum tersimpan: CodeIn News sedang tidak bisa dihubungi." : err.message;
        $("nama").focus(); return;
      } finally { sibuk = false; $("btn-mulai").disabled = false; }
    }
    masuk(p);
  });
  $("nama").addEventListener("input", () => { $("pesan-nama").textContent = ""; });
  $("btn-profil").onclick = () => { if (typeof Suara !== "undefined") Suara.putar("ui-klik", 0.35); tampil(Profil.muat()); };
  const btnLencana = $("btn-profil-lencana");
  if (btnLencana) btnLencana.onclick = () => {
    $("judul").hidden = true; $("hud").hidden = false;
    if (typeof Ekonomi !== "undefined") Ekonomi.bukaTab("lencana");
  };
  $("btn-tempat").onclick = () => {
    if (typeof Suara !== "undefined") Suara.putar("ui-klik", 0.35);
    $("btn-tempat").blur();
    if (typeof PetaMini !== "undefined" && PetaMini.buka) PetaMini.buka();
    else Panel.tempat();
  };

  return {tampil, masuk};
})();

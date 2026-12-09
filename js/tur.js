/* CodeIn City · Tur Orientasi Kak Rani (client-only, muncul otomatis 1x untuk tamu baru).
   Disimpan di localStorage "codein-city-tur-rani". Selalu menyediakan tombol Lewati (>= 44x44 px). */

const TurRani = (() => {
  const KUNCI = "codein-city-tur-rani";
  const T = KOTA.ubin;
  const KARAKTER_RANI = 7;

  let aktif = false;
  let langkah = 0;
  let sudahLatihan = false;
  let kartu = null;

  const sudahSelesai = () => {
    try { return localStorage.getItem(KUNCI) === "1"; } catch (e) { return false; }
  };
  const tandaiSelesai = () => {
    try { localStorage.setItem(KUNCI, "1"); } catch (e) { /* abaikan */ }
  };

  function pastikanKartu() {
    if (kartu) return kartu;
    kartu = $("tur-rani");
    return kartu;
  }

  function tutup(simpan = true) {
    aktif = false;
    if (simpan) tandaiSelesai();
    const k = pastikanKartu();
    if (k) k.hidden = true;
  }

  function keDermagaDanMancing() {
    const k = pastikanKartu();
    const cobaTitik = [
      [82 * T + 8, 33 * T + 8, "kanan"],
      [80 * T + 8, 33 * T + 8, "kanan"],
      [40 * T + 8, 31 * T + 8, "kanan"],
    ];
    const mulaiDiKota = () => {
      let tile = null;
      for (const [x, y, a] of cobaTitik) {
        Kota.pindahTitik(x, y, a);
        tile = Mancing.bisa();
        if (tile) break;
      }
      if (!tile) {
        Kota.kabar("Berdiri di tepi air menghadap air, lalu coba mancing latihan.");
        return;
      }
      if (k) k.hidden = true;
      Mancing.latihan(tile, () => {
        sudahLatihan = true;
        if (!aktif) return;
        langkah = 3;
        render();
      });
    };
    if (Kota.ruang() !== "kota") {
      Kota.keTempat("kota", null);
      setTimeout(mulaiDiKota, 380);
    } else {
      mulaiDiKota();
    }
  }

  async function kePerumahanIntip() {
    if (typeof Perumahan !== "undefined" && !Perumahan.data()) {
      await Perumahan.muat().catch(() => {});
    }
    const d = typeof Perumahan !== "undefined" ? Perumahan.data() : null;
    const terbuka = d ? Object.values(d).find(x => x && x.pemilik && !x.terkunci) : null;
    const targetPintu = terbuka ? `kav-${terbuka.kode}` : "gerbang-kota";
    Kota.keTempat("perumahan", targetPintu);
  }

  const LANGKAH = [
    {
      judul: "Menara Jam Server",
      teks: "Halo, aku Kak Rani! Selamat datang di CodeIn City. Geser layar atau pakai WASD/panah untuk jalan, lalu ketuk tombol aksi saat dekat tempat. Menara Jam di alun-alun ini menunjukkan jam WIB dan kesehatan server.",
      aksiLabel: "Lihat Menara Jam",
      aksi: () => {
        if (Kota.ruang() !== "kota") Kota.keTempat("kota", "menara-jam");
        else Kota.pindahKe("menara-jam");
      },
    },
    {
      judul: "Kantor Redaksi",
      teks: "Di utara ada Kantor Redaksi CodeIn News. Eko, Tekno, dan Rina bekerja di dalamnya mengikuti berita nyata yang masuk hari ini.",
      aksiLabel: "Ke Kantor Redaksi",
      aksi: () => {
        if (Kota.ruang() !== "kota") Kota.keTempat("kota", "news");
        else Kota.pindahKe("news");
      },
    },
    {
      judul: "Dermaga Pancing (Latihan)",
      teks: "Yuk coba memancing di Dermaga Sungai! Khusus tur ini kamu bisa 1× latihan lempar kail dan tarik ikan tanpa perlu login.",
      aksiLabel: "Coba Mancing Latihan",
      aksi: () => keDermagaDanMancing(),
    },
    {
      judul: "Perumahan CodeIn",
      teks: "Di selatan ada Perumahan CodeIn! Sebagai tamu, kamu tetap boleh masuk dan mengintip rumah warga yang pintunya terbuka (mode lihat saja).",
      aksiLabel: "Ke Perumahan",
      aksi: () => kePerumahanIntip(),
    },
    {
      judul: "Gabung Jadi Warga",
      teks: "Tur selesai! Masuk dengan akun Google kapan saja untuk punya rumah sendiri, menanam kebun, mengoleksi ikan & koin, dan ngobrol bareng warga.",
      aksiLabel: "Masuk dengan Google",
      aksi: () => {
        tutup(true);
        if (typeof Gerbang !== "undefined") Gerbang.masukKota();
      },
    },
  ];

  function render() {
    const k = pastikanKartu();
    if (!k || !aktif) return;
    if (typeof Mancing !== "undefined" && Mancing.aktif()) {
      k.hidden = true;
      return;
    }
    const item = LANGKAH[langkah];
    if (!item) { tutup(true); return; }

    const muka = k.querySelector(".muka");
    if (muka) muka.style.backgroundPosition = `calc(var(--s) * -16px) calc(var(--s) * -${KARAKTER_RANI * 48}px)`;
    $("tur-langkah").textContent = `${langkah + 1}/${LANGKAH.length} · ${item.judul}`;
    $("tur-teks").textContent = item.teks + (langkah === 2 && sudahLatihan ? " (Latihan sudah selesai, lanjut ke Perumahan!)" : "");

    const tombol = $("tur-aksi");
    tombol.replaceChildren();

    const btnAksi = el("button", "tbl", item.aksiLabel);
    btnAksi.type = "button";
    btnAksi.onclick = () => {
      if (typeof Suara !== "undefined") Suara.putar("ui-klik", 0.35);
      item.aksi();
    };
    tombol.append(btnAksi);

    if (langkah < LANGKAH.length - 1) {
      const btnLanjut = el("button", "tbl utama", "Lanjut");
      btnLanjut.type = "button";
      btnLanjut.onclick = () => {
        if (typeof Suara !== "undefined") Suara.putar("ui-klik", 0.35);
        langkah++;
        render();
      };
      tombol.append(btnLanjut);
    } else {
      const btnSelesai = el("button", "tbl utama", "Selesai");
      btnSelesai.type = "button";
      btnSelesai.onclick = () => {
        if (typeof Suara !== "undefined") Suara.putar("ui-klik", 0.35);
        tutup(true);
      };
      tombol.append(btnSelesai);
    }

    const btnLewati = el("button", "tbl tur-lewati", "Lewati");
    btnLewati.type = "button";
    btnLewati.onclick = () => {
      if (typeof Suara !== "undefined") Suara.putar("ui-batal", 0.3);
      tutup(true);
    };
    tombol.append(btnLewati);

    k.hidden = false;
  }

  function mulai(paksa = false) {
    if (!paksa && sudahSelesai()) return;
    aktif = true;
    langkah = 0;
    sudahLatihan = false;
    render();
  }

  function periksa() {
    if (aktif) {
      render();
      return;
    }
    const tamu = typeof Gerbang !== "undefined" && Gerbang.mengintip() && !Akun.sudahWarga();
    if (Kota.ruang() === "kota" && Kota.adegan() && tamu && !sudahSelesai() && Kota.profil()) {
      setTimeout(() => {
        if (!aktif && !sudahSelesai() && Kota.ruang() === "kota" && Gerbang.mengintip() && Kota.profil()) mulai(false);
      }, 350);
    }
  }

  Kota.saatSiap(() => periksa());

  return {mulai, tutup, periksa, aktif: () => aktif};
})();

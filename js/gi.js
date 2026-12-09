/* CodeIn City · Papan Depan Galeri Investasi GI FT (galeri-investasi).
   100% edukasi literasi pasar modal (POJK No. 6/2026 & UU No. 8/1995): tanpa kode saham nyata atau rekomendasi beli/jual.
   Data utama diambil dari GET /api/gi/materi dan POST /api/gi/kuis, dengan cadangan lokal dari draf materi GI FT. */

const GI = (() => {
  const lokal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const API = ((lokal && new URLSearchParams(location.search).get("api")) || KOTA.news).replace(/\/+$/, "");

  const DISCLAIMER = "EDUKASI LITERASI PASAR MODAL — Materi di ruang ini disusun untuk pengenalan konsep dasar pasar modal & pencegahan investasi bodong bersama GI FT (POJK No. 6/2026 & UU No. 8/1995). Bukan saran, ajakan, maupun rekomendasi membeli atau menjual efek tertentu.";

  const ISTILAH_CADANGAN = [
    {kode: "saham", istilah: "Saham", ringkas: "Bukti kepemilikan modal seseorang atau badan atas suatu perseroan terbatas (perusahaan terbuka).", contoh: "Memiliki 1.000 dari 1.000.000 lembar saham berarti memiliki porsi kepemilikan 0,1% beserta hak suara dalam RUPS sesuai ketentuan."},
    {kode: "obligasi", istilah: "Obligasi", ringkas: "Surat utang jangka menengah atau panjang yang diterbitkan negara maupun korporasi dengan janji pembayaran kupon berkala dan pelunasan pokok saat jatuh tempo.", contoh: "Surat Berharga Negara (SBN) ritel adalah salah satu instrumen obligasi pemerintah."},
    {kode: "reksa-dana", istilah: "Reksa Dana", ringkas: "Wadah yang menghimpun dana masyarakat pemodal untuk diinvestasikan ke portofolio efek oleh Manajer Investasi berizin OJK.", contoh: "Investor pemula sering mempelajari reksa dana pasar uang karena dikelola secara kolektif oleh manajer investasi berizin."},
    {kode: "ihsg", istilah: "IHSG (Indeks Harga Saham Gabungan)", ringkas: "Indikator statistik yang mencerminkan pergerakan rata-rata harga seluruh saham tercatat di Bursa Efek Indonesia sebagai tolok ukur pasar.", contoh: "Kenaikan IHSG menunjukkan nilai gabungan pasar sedang menguat dibanding hari bursa sebelumnya."},
    {kode: "lot", istilah: "Lot (100 Lembar)", ringkas: "Satuan standar perdagangan saham di Bursa Efek Indonesia, di mana 1 lot setara dengan 100 lembar saham.", contoh: "Jika harga per lembar Rp500, maka modal minimum 1 lot adalah 100 × Rp500 = Rp50.000 (di luar biaya transaksi)."},
    {kode: "dividen", istilah: "Dividen", ringkas: "Bagian laba bersih perusahaan yang dibagikan kepada para pemegang saham berdasarkan keputusan RUPS.", contoh: "Tidak semua perusahaan membagikan dividen setiap tahun; sebagian memilih menahan laba untuk ekspansi usaha."},
    {kode: "capital-gain-loss", istilah: "Capital Gain & Capital Loss", ringkas: "Selisih antara harga jual dan harga beli suatu efek. Untung jika harga jual lebih tinggi (capital gain), rugi jika lebih rendah (capital loss).", contoh: "Membeli 1 lot senilai Rp100.000 lalu menjualnya di Rp115.000 menghasilkan capital gain Rp15.000 sebelum pajak dan biaya."},
    {kode: "market-cap", istilah: "Kapitalisasi Pasar (Market Cap)", ringkas: "Nilai total perusahaan terbuka di bursa, dihitung dari harga pasar per lembar dikalikan jumlah seluruh saham beredar.", contoh: "Perusahaan dengan 10 juta lembar saham pada harga Rp1.000/lembar memiliki kapitalisasi pasar Rp10 miliar."},
    {kode: "rdn", istilah: "RDN (Rekening Dana Nasabah)", ringkas: "Rekening bank terpisah atas nama investor sendiri untuk menampung dana transaksi pasar modal.", contoh: "Penyetoran dana investasi sah selalu masuk ke RDN atas nama pribadi, bukan rekening pribadi oknum atau admin grup chat."},
    {kode: "profil-risiko", istilah: "Profil Risiko & Diversifikasi", ringkas: "Pemahaman atas batas kemampuan menanggung risiko kerugian serta penyebaran dana ke beberapa instrumen agar tidak bertumpu pada satu aset.", contoh: "Siapkan dana darurat terlebih dahulu, gunakan uang dingin (bukan pinjaman/pinjol), dan hindari keputusan karena FOMO."},
  ];

  const SOAL_CONTOH = {
    idx: 0,
    pertanyaan: "Apa arti prinsip 2L yang selalu digaungkan OJK untuk mengecek keamanan suatu penawaran investasi?",
    opsi: ["Laba dan Cepat", "Legal dan Logis", "Lengkap dan Luas", "Langsung dan Lunas"],
    kunci: 1,
    penjelasan: "Prinsip 2L OJK berarti Legal (memiliki izin resmi dari otoritas berwenang seperti OJK/Bappebti) dan Logis (imbal hasil masuk akal dan sesuai risiko pasar).",
  };

  let materi = null;
  let tab = "istilah";
  let jawaban = [null, null, null, null, null];
  let hasilKuis = null;
  let contohPilih = null;
  let contohHasil = null;

  async function muatMateri() {
    try {
      const d = Akun.sudahWarga()
        ? await Akun.ambil("/api/gi/materi")
        : await fetch(API + "/api/gi/materi", {headers: {Accept: "application/json"}}).then(r => r.ok ? r.json() : null);
      if (d && Array.isArray(d.istilah)) materi = d;
    } catch (e) { /* pakai cadangan lokal bila server belum terjangkau */ }
    if (!materi) {
      materi = {disclaimer: DISCLAIMER, istilah: ISTILAH_CADANGAN, kuis: [SOAL_CONTOH], sudah_lulus: false, skor_lulus: null};
    }
    return materi;
  }

  function buatBanner(teks) {
    const b = el("div", "gi-disclaimer", teks || DISCLAIMER);
    b.setAttribute("role", "note");
    return b;
  }

  function isiIstilah() {
    const list = (materi && materi.istilah) || ISTILAH_CADANGAN;
    const ul = el("ul", "gi-istilah");
    list.forEach((it, idx) => {
      const li = el("li", "gi-kartu");
      li.append(el("b", null, `${idx + 1}. ${it.istilah || it.nama || ""}`));
      li.append(el("p", null, it.ringkas));
      if (it.contoh) li.append(el("p", "redup", `Contoh: ${it.contoh}`));
      ul.append(li);
    });
    return [ul];
  }

  function isiKuis() {
    const warga = Akun.sudahWarga();
    const out = [];
    if (!warga) {
      out.push(el("p", null, "Pengunjung tamu dapat mencoba 1 soal contoh gratis (0 koin). Masuk dengan akun Google untuk mengerjakan 5 soal lengkap (+25 koin & lencana Melek Pasar Modal)."));
      const box = el("div", "gi-soal");
      box.append(el("b", null, `Contoh Soal: ${SOAL_CONTOH.pertanyaan}`));
      const grup = el("div", "gi-opsi");
      SOAL_CONTOH.opsi.forEach((op, oi) => {
        const b = el("button", "chip", op); b.type = "button";
        b.setAttribute("aria-pressed", String(contohPilih === oi));
        b.onclick = () => { contohPilih = oi; render(); };
        grup.append(b);
      });
      box.append(grup);
      const cek = el("button", "tbl utama", "Cek Jawaban Contoh"); cek.type = "button";
      cek.disabled = contohPilih === null;
      cek.onclick = () => {
        contohHasil = contohPilih === SOAL_CONTOH.kunci;
        if (contohHasil && typeof Suara !== "undefined") Suara.putar("kuis-benar", 0.55);
        render();
      };
      box.append(cek);
      if (contohHasil !== null) {
        box.append(el("p", contohHasil ? "berhasil" : "pesan", (contohHasil ? "Benar! " : "Belum tepat. ") + SOAL_CONTOH.penjelasan));
      }
      out.push(box);
      const loginBtn = el("button", "tbl", "Masuk Google untuk 5 Soal (+25 koin)");
      loginBtn.type = "button";
      loginBtn.onclick = () => Akun.pastikan("Mengerjakan kuis Cek 2L OJK (+25 koin)", () => buka());
      out.push(loginBtn);
      return out;
    }

    if (materi && materi.sudah_lulus) {
      out.push(el("p", "berhasil", `Kamu sudah lulus Kuis Cek 2L OJK (skor ${materi.skor_lulus || 5}/5) dan meraih lencana Melek Pasar Modal.`));
    } else {
      out.push(el("p", null, "Jawab 5 soal prinsip 2L OJK & anti-investasi bodong. Skor ≥ 4/5 memberi +25 koin & lencana Melek Pasar Modal (1×/akun)."));
    }

    if (hasilKuis) {
      out.push(el("p", hasilKuis.lulus ? "berhasil" : "pesan",
        `Skor kamu: ${hasilKuis.skor}/${hasilKuis.total}. ` +
        (hasilKuis.koin_dapat ? `+${hasilKuis.koin_dapat} koin & lencana baru diraih!` : hasilKuis.lulus ? "Lulus!" : "Pelajari pembahasannya lalu coba lagi, ya.")));
      const ulP = el("ul", "gi-istilah");
      (hasilKuis.pembahasan || []).forEach((p, idx) => {
        const li = el("li", "gi-kartu");
        li.append(el("b", null, `Soal ${idx + 1}: ${p.benar ? "Benar" : "Perlu dicek lagi"}`));
        li.append(el("p", null, p.penjelasan || ""));
        ulP.append(li);
      });
      out.push(ulP);
      const ulang = el("button", "tbl", "Ulangi kuis"); ulang.type = "button";
      ulang.onclick = () => { hasilKuis = null; jawaban = [null, null, null, null, null]; render(); };
      out.push(ulang);
      return out;
    }

    const soalList = (materi && Array.isArray(materi.kuis) ? materi.kuis : []);
    if (soalList.length < 5) {
      out.push(el("p", "redup", "Soal kuis lengkap sedang dimuat dari server. Coba muat ulang sebentar lagi."));
      return out;
    }
    soalList.forEach((s, idx) => {
      const box = el("div", "gi-soal");
      box.append(el("b", null, `${idx + 1}. ${s.pertanyaan}`));
      const grup = el("div", "gi-opsi");
      (s.opsi || []).forEach((op, oi) => {
        const b = el("button", "chip", op); b.type = "button";
        b.setAttribute("aria-pressed", String(jawaban[idx] === oi));
        b.onclick = () => { jawaban[idx] = oi; render(); };
        grup.append(b);
      });
      box.append(grup);
      out.push(box);
    });
    const kirim = el("button", "tbl utama", "Kirim Jawaban (5 Soal)");
    kirim.type = "button";
    kirim.disabled = jawaban.slice(0, 5).some(x => x === null);
    kirim.onclick = async () => {
      kirim.disabled = true;
      try {
        const h = await Akun.kirim("/api/gi/kuis", {jawaban: jawaban.slice(0, 5)});
        hasilKuis = h;
        if (h.lulus) {
          if (materi) { materi.sudah_lulus = true; materi.skor_lulus = h.skor; }
          if (typeof Suara !== "undefined") {
            Suara.putar("kuis-benar", 0.6);
            if (Array.isArray(h.lencana_baru) && h.lencana_baru.length) setTimeout(() => Suara.putar("lencana", 0.6), 250);
          }
          if (typeof Ekonomi !== "undefined") Ekonomi.muat();
        } else if (typeof Suara !== "undefined") {
          Suara.putar("ui-batal", 0.4);
        }
        render();
      } catch (e) {
        kirim.disabled = false;
        Kota.kabar(e instanceof TypeError ? "CodeIn News sedang tidak bisa dihubungi." : e.message);
      }
    };
    out.push(kirim);
    return out;
  }

  function isiSPM() {
    const daftar = typeof Acara !== "undefined" && Acara.daftarGI ? Acara.daftarGI() : [];
    if (!daftar.length) {
      return [
        el("p", null, "Belum ada jadwal Sekolah Pasar Modal (SPM) GI FT yang terbuka saat ini."),
        el("p", "redup", "Pantau Papan Pengumuman di alun-alun kota atau hubungi pengurus GI FT & komunitas CodeIn untuk sesi berikutnya."),
      ];
    }
    const ul = el("ul", "tempat");
    for (const a of daftar) {
      const li = el("li");
      const meta = el("div");
      const waktu = [a.tanggal, a.jam_mulai && a.jam_selesai ? `${a.jam_mulai}–${a.jam_selesai} WIB` : a.jam, a.tempat].filter(Boolean).join(" · ");
      meta.append(el("b", null, a.judul), el("span", "redup", " " + waktu));
      const b = el("button", "tbl", a.buka ? "Lihat / Daftar" : "Rincian");
      b.type = "button";
      b.onclick = () => Acara.buka(a);
      li.append(meta, b);
      ul.append(li);
    }
    return [el("p", "redup", "Jadwal resmi Sekolah Pasar Modal (SPM) bersama GI FT:"), ul];
  }

  function render() {
    const tabs = el("div", "tab-tas"); tabs.setAttribute("role", "tablist");
    [["istilah", "10 Istilah"], ["kuis", "Kuis 2L (5 Soal)"], ["spm", "Jadwal SPM"]].forEach(([k, label]) => {
      const b = el("button", "tab", label); b.type = "button";
      b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(tab === k));
      b.onclick = () => { tab = k; render(); };
      tabs.append(b);
    });
    const isi = [
      buatBanner(materi && materi.disclaimer),
      tabs,
      ...(tab === "istilah" ? isiIstilah() : tab === "kuis" ? isiKuis() : isiSPM()),
      buatBanner(materi && materi.disclaimer),
    ];
    Panel.buka("Galeri Investasi GI FT", isi, [{teks: "Tutup"}]);
  }

  async function buka() {
    await muatMateri();
    if (typeof Acara !== "undefined" && Acara.muat) Acara.muat().catch(() => {});
    render();
  }

  return {buka};
})();

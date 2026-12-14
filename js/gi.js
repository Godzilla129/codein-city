/* CodeIn City · Galeri Investasi GI FT (interior gi.tmj & 4 titik interaktif).
   100% edukasi literasi pasar modal (POJK No. 6/2026 & UU No. 8/1995): tanpa kode saham nyata,
   tanpa harga pasar nyata, dan tanpa rekomendasi beli/jual efek.
   - 10 Istilah Pasar Modal (Papan Istilah)
   - Sekolah Pasar Modal 5 Pertemuan berurutan + Kuis 5 Soal/pertemuan + Lencana "Lulus SPM GI FT" + Sertifikat PNG (Meja Kuis)
   - Jadwal SPM tatap muka memakai js/acara.js (Papan Jadwal)
   - Sambungan ke Terminal Latihan Jullmology dengan dialog pemisah wajib & tautan polos (Meja Latihan & Tugas Praktik)
   Semua endpoint (/api/gi/materi, /api/gi/kemajuan, /api/gi/kuis, /api/gi/sertifikat) punya cadangan lokal penuh. */

const GI = (() => {
  const lokal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const API = ((lokal && new URLSearchParams(location.search).get("api")) || KOTA.news).replace(/\/+$/, "");
  const URL_TERMINAL = "https://trading.abijulian.my.id";
  const KUNCI_KEMAJUAN = "codein-city-gi-kemajuan";
  const SYARAT_LULUS = 4;

  const DISCLAIMER = "EDUKASI LITERASI PASAR MODAL — Materi di ruang ini disusun untuk pengenalan konsep dasar pasar modal & pencegahan investasi bodong bersama GI FT (POJK No. 6/2026 & UU No. 8/1995). Bukan saran, ajakan, maupun rekomendasi membeli atau menjual efek tertentu.";

  const TEKS_PEMISAH = "Kamu akan keluar dari ruang edukasi GI FT menuju Jullmology, aplikasi latihan pribadi milik Abi Julian. Di sana dipakai kode saham BEI sungguhan untuk simulasi. Isinya bukan materi resmi GI FT, dan bukan rekomendasi membeli atau menjual efek apa pun.";

  const LENCANA_SPM = {
    kode: "lulus-spm-gi-ft",
    nama: "Lulus SPM GI FT",
    deskripsi: "Menyelesaikan 5 pertemuan Sekolah Pasar Modal GI FT (POJK No. 6/2026 & UU No. 8/1995).",
    tingkat: 3,
    tingkat_label: "Emas",
  };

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

  // 5 Pertemuan Sekolah Pasar Modal GI FT (100% konsep edukasi dari ISTILAH_CADANGAN & draf GI FT, tanpa ticker/angka pasar nyata)
  const PERTEMUAN_CADANGAN = [
    {
      id: 1,
      judul: "Pasar Modal, Peran BEI dan OJK",
      ringkas: "Apa itu pasar modal, peran Bursa Efek Indonesia (BEI) dan Otoritas Jasa Keuangan (OJK), serta mengapa keduanya hadir melindungi masyarakat.",
      materi: [
        "Pasar modal adalah sarana bertemunya pihak yang membutuhkan pendanaan jangka panjang (perusahaan terbuka maupun negara) dengan masyarakat pemodal yang ingin berinvestasi pada instrumen efek, sebagaimana diatur dalam UU No. 8/1995 tentang Pasar Modal.",
        "Bursa Efek Indonesia (BEI) berperan menyelenggarakan dan menyediakan sistem serta sarana perdagangan efek yang teratur, wajar, dan efisien agar transaksi berlangsung transparan.",
        "Otoritas Jasa Keuangan (OJK) mengatur dan mengawasi seluruh lembaga serta kegiatan di pasar modal, termasuk memastikan edukasi literasi dan perlindungan konsumen berjalan sesuai POJK No. 6/2026.",
        "Keberadaan BEI sebagai penyelenggara bursa dan OJK sebagai pengawas independen membuat mekanisme pasar memiliki aturan main jelas, keterbukaan informasi, dan pengawasan hukum bagi investor.",
      ],
      praktik: "Buka Terminal Latihan untuk mengamati antarmuka sistem transaksi simulasi (papan antrean beli-jual dan pencatatan order), lalu bedakan antara ruang edukasi teori GI FT dan aplikasi latihan mandiri.",
      kuis: [
        {
          pertanyaan: "Apa fungsi utama pasar modal menurut kerangka UU No. 8/1995 tentang Pasar Modal?",
          opsi: [
            "Menjamin keuntungan tetap setiap bulan tanpa risiko bagi semua peserta",
            "Mempertemukan pihak yang membutuhkan dana jangka panjang dengan masyarakat pemodal lewat instrumen efek",
            "Menggantikan fungsi tabungan harian di bank umum sepenuhnya",
            "Menentukan harga jual-beli barang kebutuhan pokok di pasar tradisional",
          ],
          kunci: 1,
          penjelasan: "Pasar modal mempertemukan penerbit efek yang membutuhkan pendanaan jangka panjang dengan investor melalui instrumen pasar modal secara teratur.",
        },
        {
          pertanyaan: "Apa peran utama Bursa Efek Indonesia (BEI) dalam ekosistem pasar modal?",
          opsi: [
            "Memberikan jaminan modal investor tidak akan pernah turun",
            "Menyelenggarakan sistem dan sarana perdagangan efek yang teratur, wajar, dan efisien",
            "Mengelola rekening pribadi setiap nasabah secara langsung",
            "Menentukan saham mana yang wajib dibeli oleh investor pemula",
          ],
          kunci: 1,
          penjelasan: "BEI bertindak sebagai penyelenggara pasar yang menyediakan infrastruktur perdagangan efek secara transparan, teratur, wajar, dan efisien.",
        },
        {
          pertanyaan: "Lembaga manakah yang berwenang mengatur dan mengawasi kegiatan pasar modal serta menegakkan POJK No. 6/2026?",
          opsi: [
            "Admin grup chat komunitas",
            "Otoritas Jasa Keuangan (OJK)",
            "Pemilik akun media sosial populer",
            "Penyelenggara undian berhadiah",
          ],
          kunci: 1,
          penjelasan: "OJK adalah otoritas resmi yang mengatur, mengawasi lembaga jasa keuangan, dan melindungi konsumen pasar modal termasuk lewat POJK No. 6/2026.",
        },
        {
          pertanyaan: "Mengapa pemisahan peran antara penyelenggara bursa (BEI) dan pengawas (OJK) penting bagi investor?",
          opsi: [
            "Supaya harga efek selalu naik setiap hari tanpa koreksi",
            "Supaya perdagangan transparan, diawasi secara independen, dan memiliki kepastian hukum",
            "Supaya investor tidak perlu mempelajari risiko investasi",
            "Supaya transaksi bisa dilakukan tanpa identitas resmi",
          ],
          kunci: 1,
          penjelasan: "Pemisahan fungsi penyelenggara dan pengawas menciptakan mekanisme saling kontrol, keterbukaan informasi, dan perlindungan hukum bagi masyarakat.",
        },
        {
          pertanyaan: "Manakah prinsip yang sesuai dengan ruang edukasi literasi pasar modal GI FT berdasarkan POJK No. 6/2026?",
          opsi: [
            "Membagikan sinyal beli-jual saham harian kepada pengunjung",
            "Mengenalkan konsep dasar pasar modal dan pencegahan investasi bodong tanpa rekomendasi transaksi efek tertentu",
            "Mengumpulkan dana pengunjung untuk dikelola bersama secara pribadi",
            "Menjanjikan imbal hasil pasti setelah mengikuti satu sesi kelas",
          ],
          kunci: 1,
          penjelasan: "Ruang edukasi GI FT berfokus pada literasi konsep dasar dan pencegahan investasi bodong, bukan saran atau rekomendasi membeli/menjual efek tertentu.",
        },
      ],
    },
    {
      id: 2,
      judul: "Instrumen & Istilah Dasar Pasar Modal",
      ringkas: "Mengenal tiga instrumen utama (saham, obligasi, reksa dana) beserta istilah lot, IHSG, dividen, capital gain/loss, dan market cap.",
      materi: [
        "Saham adalah bukti kepemilikan modal atas suatu perusahaan terbuka, termasuk hak menghadiri dan bersuara dalam Rapat Umum Pemegang Saham (RUPS) serta potensi dividen dan selisih harga.",
        "Obligasi adalah surat utang jangka menengah atau panjang dari negara (misalnya SBN ritel) maupun korporasi yang menjanjikan kupon berkala dan pelunasan pokok saat jatuh tempo.",
        "Reksa Dana adalah wadah penghimpunan dana masyarakat pemodal untuk diinvestasikan ke dalam portofolio efek (pasar uang, obligasi, atau saham) oleh Manajer Investasi berizin OJK.",
        "Istilah dasar perdagangan di BEI: 1 lot = 100 lembar saham; IHSG adalah indikator statistik rata-rata pergerakan seluruh saham tercatat di BEI; Dividen adalah bagian laba bersih yang dibagikan sesuai keputusan RUPS; Capital Gain/Loss adalah selisih antara harga jual dan harga beli.",
      ],
      praktik: "Kunjungi Terminal Latihan untuk melihat cara satuan lot, perubahan harga simulasi, dan papan transaksi ditampilkan di layar tanpa menggunakan dana sungguhan.",
      kuis: [
        {
          pertanyaan: "Apakah yang dimaksud dengan saham di pasar modal?",
          opsi: [
            "Surat utang jangka pendek dari teman atau kerabat",
            "Bukti kepemilikan modal seseorang atau badan atas suatu perusahaan terbuka",
            "Biaya administrasi bulanan rekening bank",
            "Hadiah poin belanja dari aplikasi ritel",
          ],
          kunci: 1,
          penjelasan: "Saham merupakan bukti penyertaan/kepemilikan modal atas perseroan terbatas (perusahaan terbuka) beserta hak-hak pemegang saham sesuai ketentuan.",
        },
        {
          pertanyaan: "Instrumen berupa surat utang yang diterbitkan negara (seperti SBN ritel) atau korporasi dengan pembayaran kupon berkala disebut…",
          opsi: ["Dividen", "Obligasi", "Lot", "Kapitalisasi pasar"],
          kunci: 1,
          penjelasan: "Obligasi adalah surat utang jangka menengah atau panjang yang memberikan kupon (imbal hasil berkala) dan pelunasan pokok saat jatuh tempo.",
        },
        {
          pertanyaan: "Siapakah yang mengelola portofolio efek di dalam produk Reksa Dana yang sah?",
          opsi: [
            "Manajer Investasi yang memiliki izin resmi dari OJK",
            "Admin grup percakapan tanpa izin usaha",
            "Pembeli acak di media sosial",
            "Pihak yang menjanjikan bunga tetap tanpa laporan",
          ],
          kunci: 0,
          penjelasan: "Reksa Dana menghimpun dana masyarakat untuk dikelola ke dalam portofolio efek oleh Manajer Investasi berizin OJK.",
        },
        {
          pertanyaan: "Di Bursa Efek Indonesia, 1 lot saham setara dengan berapa lembar saham?",
          opsi: ["10 lembar", "50 lembar", "100 lembar", "1.000 lembar"],
          kunci: 2,
          penjelasan: "Satuan standar perdagangan saham di BEI adalah 1 lot = 100 lembar saham.",
        },
        {
          pertanyaan: "Apa arti IHSG dan Dividen secara berturut-turut?",
          opsi: [
            "IHSG = pajak transaksi; Dividen = denda keterlambatan",
            "IHSG = indikator rata-rata pergerakan harga seluruh saham di BEI; Dividen = bagian laba bersih perusahaan yang dibagikan berdasar keputusan RUPS",
            "IHSG = rekening bank nasabah; Dividen = satuan perdagangan 100 lembar",
            "IHSG = surat utang negara; Dividen = potongan biaya sekuritas",
          ],
          kunci: 1,
          penjelasan: "IHSG mengukur pergerakan gabungan pasar saham di BEI, sedangkan dividen adalah bagian laba bersih perusahaan yang dibagikan kepada pemegang saham atas keputusan RUPS.",
        },
      ],
    },
    {
      id: 3,
      judul: "Jalur Resmi Jadi Investor: RDN & Sekuritas Berizin",
      ringkas: "Prosedur resmi bertransaksi lewat Perusahaan Efek (sekuritas) berizin OJK dan kepemilikan Rekening Dana Nasabah (RDN) atas nama sendiri.",
      materi: [
        "Investor ritel tidak menyetor dana langsung ke bursa, melainkan membuka rekening efek melalui Perusahaan Efek (sekuritas) yang berizin resmi OJK dan terdaftar sebagai Anggota Bursa BEI.",
        "Setiap investor resmi akan memperoleh SID (Single Investor Identification) serta RDN (Rekening Dana Nasabah) — rekening bank terpisah atas nama investor sendiri di bank administrator RDN.",
        "Dana yang disimpan di RDN terpisah dari kekayaan perusahaan sekuritas. Oleh karena itu, penyetoran dana investasi yang sah selalu ditransfer ke RDN atas nama pribadi sendiri.",
        "Jangan pernah mentransfer dana investasi ke rekening pribadi mentor, admin grup chat, atau pihak pengajak dengan alasan titip kelola kolektif.",
      ],
      praktik: "Amati tampilan saldo virtual dan riwayat order simulasi di Terminal Latihan untuk memahami alur pencatatan dana transaksi secara tertib.",
      kuis: [
        {
          pertanyaan: "Melalui lembaga manakah masyarakat secara resmi membuka rekening untuk bertransaksi saham di BEI?",
          opsi: [
            "Grup pesan instan yang menawarkan titip dana",
            "Perusahaan Efek (sekuritas) yang berizin resmi OJK dan menjadi Anggota Bursa",
            "Rekening pribadi kenalan yang mengaku ahli pasar",
            "Aplikasi tanpa izin yang hanya beredar lewat tautan acak",
          ],
          kunci: 1,
          penjelasan: "Pembukaan rekening efek yang sah dilakukan lewat Perusahaan Efek (sekuritas) berizin resmi OJK dan terdaftar sebagai Anggota Bursa BEI.",
        },
        {
          pertanyaan: "Apakah yang dimaksud dengan RDN (Rekening Dana Nasabah)?",
          opsi: [
            "Rekening bersama milik admin komunitas untuk mengumpulkan dana anggota",
            "Rekening bank terpisah atas nama investor sendiri untuk menampung dana transaksi pasar modal",
            "Dompet digital tanpa identitas pemilik",
            "Buku catatan utang perusahaan penerbit saham",
          ],
          kunci: 1,
          penjelasan: "RDN adalah rekening bank terpisah atas nama investor sendiri di bank administrator RDN khusus untuk menampung dana transaksi pasar modal.",
        },
        {
          pertanyaan: "Atas nama siapakah rekening tujuan saat menyetor dana investasi pasar modal yang sah?",
          opsi: [
            "Atas nama mentor atau pembicara seminar",
            "Atas nama investor sendiri (pemilik RDN)",
            "Atas nama admin grup percakapan",
            "Atas nama rekening pribadi perorangan lain",
          ],
          kunci: 1,
          penjelasan: "Penyetoran dana investasi yang sah selalu masuk ke RDN atas nama pribadi investor sendiri, bukan rekening pribadi pihak lain.",
        },
        {
          pertanyaan: "Mengapa dana transaksi investor dipisahkan di RDN dan tidak dicampur dengan kas perusahaan sekuritas?",
          opsi: [
            "Agar perusahaan sekuritas bebas memakai dana nasabah kapan saja",
            "Untuk melindungi dana nasabah agar tetap tercatat atas nama investor dan terpisah dari dana operasional sekuritas",
            "Agar transaksi tidak perlu diawasi oleh OJK",
            "Agar investor tidak bisa melihat mutasi dananya sendiri",
          ],
          kunci: 1,
          penjelasan: "Pemisahan dana di RDN merupakan mekanisme perlindungan konsumen agar dana investor tetap atas nama pribadi dan terpisah dari kas operasional sekuritas.",
        },
        {
          pertanyaan: "Seseorang mengajakmu ikut investasi saham dengan syarat mentransfer uang ke rekening pribadi miliknya terlebih dulu. Sikap yang paling tepat adalah…",
          opsi: [
            "Langsung mentransfer nominal kecil agar tidak ketinggalan",
            "Menolak tegas karena penyetoran resmi pasar modal hanya melalui RDN atas nama sendiri di sekuritas berizin OJK",
            "Mengirimkan foto KTP dan PIN bank agar diproses lebih cepat",
            "Mengajak teman lain ikut menyetor ke rekening pribadi tersebut",
          ],
          kunci: 1,
          penjelasan: "Permintaan transfer ke rekening pribadi pihak lain merupakan tanda bahaya besar. Jalur resmi selalu melalui RDN atas nama sendiri.",
        },
      ],
    },
    {
      id: 4,
      judul: "Risiko, Diversifikasi, Uang Dingin & Dana Darurat",
      ringkas: "Memahami profil risiko, menyebar aset (diversifikasi), menyiapkan dana darurat, menggunakan uang dingin, serta menghindari FOMO dan utang.",
      materi: [
        "Di pasar modal yang sah berlaku prinsip sebanding antara risiko dan potensi hasil (high return, high risk). Nilai efek dapat naik (capital gain) maupun turun (capital loss).",
        "Profil Risiko membantu investor mengenali batas kesiapan menanggung fluktuasi nilai — umumnya dikelompokkan menjadi konservatif, moderat, dan agresif.",
        "Diversifikasi berarti menyebar dana ke beberapa instrumen berbeda agar keuangan tidak bergantung pada kinerja satu aset saja.",
        "Fondasi keuangan sehat sebelum belajar berinvestasi: penuhi kebutuhan pokok dan siapkan dana darurat terlebih dulu, gunakan uang dingin (bukan uang belanja atau pinjaman/pinjol), dan hindari keputusan tergesa-gesa akibat FOMO (fear of missing out).",
      ],
      praktik: "Gunakan Terminal Latihan untuk mencoba pencatatan batas risiko simulasi (seperti batas rugi/target) agar terbiasa disiplin mengelola risiko secara sadar.",
      kuis: [
        {
          pertanyaan: "Bagaimana hubungan antara potensi imbal hasil dan risiko pada instrumen pasar modal yang sah?",
          opsi: [
            "Semakin tinggi potensi imbal hasil, umumnya semakin tinggi pula risikonya",
            "Instrumen dengan potensi keuntungan besar selalu bebas dari risiko kerugian",
            "Risiko hanya berlaku untuk obligasi, bukan untuk saham",
            "Harga saham tidak pernah mengalami penurunan (capital loss)",
          ],
          kunci: 0,
          penjelasan: "Dalam investasi yang logis dan legal, potensi imbal hasil selalu berbanding lurus dengan tingkat risikonya (high return, high risk).",
        },
        {
          pertanyaan: "Apa yang dimaksud dengan 'uang dingin' dalam perencanaan investasi yang sehat?",
          opsi: [
            "Uang hasil pinjaman online berbunga tinggi",
            "Uang kebutuhan makan dan biaya kuliah bulan ini",
            "Dana lebih di luar kebutuhan pokok dan dana darurat yang siap dialokasikan sesuai jangka waktu serta profil risiko",
            "Uang tunai yang disimpan tanpa tujuan keuangan",
          ],
          kunci: 2,
          penjelasan: "Uang dingin adalah dana di luar kebutuhan pokok dan dana darurat, bukan dana pinjaman/pinjol, sehingga fluktuasi pasar tidak mengganggu kebutuhan hidup.",
        },
        {
          pertanyaan: "Apa tujuan utama melakukan diversifikasi dalam portofolio?",
          opsi: [
            "Menaruh seluruh tabungan ke satu aset yang sedang viral",
            "Menyebar dana ke beberapa instrumen berbeda agar risiko tidak bertumpu pada satu aset saja",
            "Menghapus seluruh risiko pasar menjadi nol persen",
            "Mempercepat pinjaman dana untuk transaksi",
          ],
          kunci: 1,
          penjelasan: "Diversifikasi membantu mengelola risiko dengan tidak memusatkan seluruh dana pada satu aset atau instrumen tunggal.",
        },
        {
          pertanyaan: "Sebelum mulai menyisihkan dana untuk belajar berinvestasi, fondasi keuangan apa yang sebaiknya disiapkan lebih dulu?",
          opsi: [
            "Mengambil kredit konsumsi sebanyak mungkin",
            "Menyiapkan dana darurat dan memastikan kebutuhan pokok terpenuhi",
            "Mengikuti tren grup chat tanpa memahami produknya",
            "Menjual seluruh perlengkapan penting untuk modal spekulasi",
          ],
          kunci: 1,
          penjelasan: "Dana darurat dan terpenuhinya kebutuhan pokok adalah fondasi utama sebelum seseorang mengalokasikan uang dingin untuk belajar berinvestasi.",
        },
        {
          pertanyaan: "Mengapa mengambil keputusan investasi karena FOMO (takut ketinggalan tren viral) berbahaya?",
          opsi: [
            "Karena membuat keputusan tidak didasari pemahaman produk, profil risiko, maupun kesiapan keuangan",
            "Karena FOMO diwajibkan oleh peraturan bursa",
            "Karena FOMO otomatis menaikkan nilai dividen",
            "Karena FOMO hanya terjadi pada rekening bank biasa",
          ],
          kunci: 0,
          penjelasan: "Keputusan akibat FOMO mengabaikan profil risiko dan pengecekan legalitas, sehingga rentan menimbulkan kerugian maupun terjebak penipuan.",
        },
      ],
    },
    {
      id: 5,
      judul: "Investasi Bodong, Prinsip 2L & Cara Cek Izin",
      ringkas: "Mengenali ciri penipuan investasi/skema ponzi, menerapkan prinsip 2L OJK (Legal & Logis), serta memverifikasi izin lewat kanal resmi OJK.",
      materi: [
        "Prinsip 2L OJK adalah pagar utama sebelum menerima penawaran investasi apa pun: Legal (memiliki izin usaha dan izin penawaran produk dari otoritas berwenang seperti OJK/Bappebti) dan Logis (imbal hasil masuk akal serta sesuai risiko pasar).",
        "Ciri klasik investasi bodong atau skema ponzi: menjanjikan keuntungan tetap tinggi tanpa risiko sama sekali, memberikan bonus besar dari merekrut anggota baru, serta mendesak transfer ke rekening pribadi/oknum.",
        "Tangkapan layar testimoni pencairan dan gambar sertifikat di grup chat sangat mudah dipalsukan dan bukan bukti legalitas.",
        "Cara mengecek izin resmi: selalu verifikasi langsung melalui kanal resmi OJK (Kontak OJK 157 atau situs resmi ojk.go.id) sebelum mengambil keputusan keuangan apa pun.",
      ],
      praktik: "Terapkan sikap kritis 2L saat mencoba Terminal Latihan: pahami batas tegas antara ruang edukasi resmi GI FT dan aplikasi simulasi mandiri, serta jangan pernah mudah percaya pada janji untung instan.",
      kuis: [
        {
          pertanyaan: "Apa arti prinsip 2L yang selalu digaungkan OJK untuk mengecek keamanan suatu penawaran investasi?",
          opsi: ["Laba dan Cepat", "Legal dan Logis", "Lengkap dan Luas", "Langsung dan Lunas"],
          kunci: 1,
          penjelasan: "Prinsip 2L OJK berarti Legal (memiliki izin usaha dan produk resmi dari otoritas berwenang seperti OJK atau Bappebti) dan Logis (imbal hasil yang dijanjikan masuk akal serta sesuai risiko pasar).",
        },
        {
          pertanyaan: "Manakah ciri yang paling patut dicurigai sebagai investasi bodong atau skema ponzi?",
          opsi: [
            "Menjelaskan potensi risiko rugi selain potensi keuntungan",
            "Menjanjikan keuntungan tetap tinggi setiap minggu tanpa risiko sama sekali",
            "Mensyaratkan pembukaan RDN atas nama investor sendiri",
            "Terdaftar dan diawasi langsung oleh OJK",
          ],
          kunci: 1,
          penjelasan: "Di pasar modal yang sah, imbal hasil selalu berbanding lurus dengan risiko (high return, high risk). Janji untung tetap tinggi tanpa risiko serta bonus rekrutmen adalah ciri klasik penipuan investasi.",
        },
        {
          pertanyaan: "Jika mendapat tawaran investasi melalui grup chat yang mengaku berizin resmi, langkah pengecekan pertama yang paling tepat adalah…",
          opsi: [
            "Langsung mentransfer dana kecil untuk mencoba pencairan pertama",
            "Mempercayai tangkapan layar testimoni pencairan dari anggota grup",
            "Mengecek legalitas badan usaha dan produknya melalui kanal resmi OJK (Kontak OJK 157 / situs ojk.go.id)",
            "Meminjam dana lewat pinjol agar tidak ketinggalan kuota promo",
          ],
          kunci: 2,
          penjelasan: "Testimoni dan sertifikat gambar di grup chat sangat mudah dipalsukan. Selalu verifikasi legalitas lembaga dan izin produk langsung melalui saluran resmi OJK (Kontak OJK 157 atau ojk.go.id).",
        },
        {
          pertanyaan: "Saat menyetor dana untuk bertransaksi di pasar modal Indonesia yang resmi, dana tersebut seharusnya masuk ke mana?",
          opsi: [
            "Rekening pribadi mentor atau admin komunitas Telegram",
            "Dompet digital pribadi pihak pengajak agar diproses kolektif",
            "Rekening atas nama yayasan tanpa rincian kustodian",
            "Rekening Dana Nasabah (RDN) atas nama investor sendiri di bank resmi",
          ],
          kunci: 3,
          penjelasan: "Dalam mekanisme pasar modal yang diawasi OJK, dana investor disimpan di RDN atas nama nasabah sendiri yang terpisah dari dana perusahaan sekuritas.",
        },
        {
          pertanyaan: "Sikap keuangan yang sehat sebelum mulai belajar berinvestasi di pasar modal adalah…",
          opsi: [
            "Mengambil pinjaman online berbunga tinggi saat melihat tren naik (FOMO)",
            "Memakai seluruh uang kebutuhan pokok bulan ini agar cepat untung",
            "Menyiapkan dana darurat, memakai uang dingin, dan menyesuaikan instrumen dengan profil risiko",
            "Menaruh seluruh tabungan ke satu aset yang sedang viral di media sosial",
          ],
          kunci: 2,
          penjelasan: "Investasi sehat dimulai dari fondasi keuangan yang aman: siapkan dana darurat, hindari utang/pinjol untuk berspekulasi, pahami profil risiko pribadi, dan hindari FOMO.",
        },
      ],
    },
  ];

  let materi = null;
  let kemajuan = bacaKemajuanLokal();
  let tab = "istilah";
  let pertemuanAktif = 1;
  let jawaban = {};       // { [pertemuanId]: [idx|null, ...] }
  let hasilKuis = {};     // { [pertemuanId]: { skor, total, lulus, pembahasan, koin_dapat, sumber } }
  let sertifikatServer = null;

  /* ---------- penyimpanan kemajuan lokal & sinkronisasi ---------- */
  function bacaKemajuanLokal() {
    try {
      const raw = JSON.parse(localStorage.getItem(KUNCI_KEMAJUAN) || "null");
      if (raw && typeof raw === "object" && raw.pertemuan && typeof raw.pertemuan === "object") {
        return {
          pertemuan: raw.pertemuan,
          lulus_semua: !!raw.lulus_semua,
          tanggal_lulus: raw.tanggal_lulus || null,
          nomor_sertifikat: raw.nomor_sertifikat || null,
        };
      }
    } catch (e) { /* abaikan mode privat */ }
    return {pertemuan: {}, lulus_semua: false, tanggal_lulus: null, nomor_sertifikat: null};
  }

  function simpanKemajuanLokal() {
    try {
      localStorage.setItem(KUNCI_KEMAJUAN, JSON.stringify(kemajuan));
    } catch (e) { /* abaikan */ }
  }

  function gabungKemajuan(srv) {
    if (!srv || typeof srv !== "object") return;
    const pSrv = srv.pertemuan || {};
    for (const [k, v] of Object.entries(pSrv)) {
      if (!v || typeof v !== "object") continue;
      const cur = kemajuan.pertemuan[k] || {};
      kemajuan.pertemuan[k] = {
        lulus: !!(cur.lulus || v.lulus),
        skor: Math.max(Number(cur.skor) || 0, Number(v.skor) || 0),
        total: Number(v.total) || Number(cur.total) || 5,
        selesai_pada: cur.selesai_pada || v.selesai_pada || null,
      };
    }
    if (srv.tanggal_lulus && !kemajuan.tanggal_lulus) kemajuan.tanggal_lulus = srv.tanggal_lulus;
    if (srv.nomor_sertifikat && !kemajuan.nomor_sertifikat) kemajuan.nomor_sertifikat = srv.nomor_sertifikat;
    periksaKelulusanSemua();
    simpanKemajuanLokal();
  }

  function daftarPertemuan() {
    if (materi && Array.isArray(materi.pertemuan) && materi.pertemuan.length >= 5) {
      return materi.pertemuan;
    }
    return PERTEMUAN_CADANGAN;
  }

  function statusPertemuan(id) {
    return kemajuan.pertemuan[String(id)] || {lulus: false, skor: 0, total: 5};
  }

  function pertemuanTerbuka(id) {
    if (id <= 1) return true;
    return !!statusPertemuan(id - 1).lulus;
  }

  function jumlahLulus() {
    return daftarPertemuan().filter(p => statusPertemuan(p.id).lulus).length;
  }

  function semuaLulus() {
    const list = daftarPertemuan();
    return list.length >= 5 && list.every(p => statusPertemuan(p.id).lulus);
  }

  function buatNomorSertifikat(nama, tanggal) {
    const tgl = (tanggal || new Date().toISOString().slice(0, 10)).replace(/-/g, "");
    let hash = 2166136261;
    const teks = `${nama}|${tgl}|GIFT-SPM`;
    for (let i = 0; i < teks.length; i++) {
      hash ^= teks.charCodeAt(i);
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    return `GIFT-SPM-${tgl}-${(hash % 9000 + 1000)}`;
  }

  function namaPeserta() {
    const w = typeof Akun !== "undefined" && Akun.warga ? Akun.warga() : null;
    if (w && w.nama) return w.nama;
    const p = typeof Profil !== "undefined" && Profil.muat ? Profil.muat() : null;
    if (p && p.nama) return p.nama;
    return "Warga CodeIn City";
  }

  function periksaKelulusanSemua() {
    if (!semuaLulus()) return false;
    const baruLulus = !kemajuan.lulus_semua;
    kemajuan.lulus_semua = true;
    if (!kemajuan.tanggal_lulus) kemajuan.tanggal_lulus = new Date().toISOString().slice(0, 10);
    if (!kemajuan.nomor_sertifikat) kemajuan.nomor_sertifikat = buatNomorSertifikat(namaPeserta(), kemajuan.tanggal_lulus);
    if (typeof Profil !== "undefined" && Profil.tambahLencana) {
      Profil.tambahLencana({...LENCANA_SPM, diraih: kemajuan.tanggal_lulus});
    }
    return baruLulus;
  }

  async function ambilCepat(url, opts = {}, ms = 2500) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), ms);
    try {
      const r = await fetch(url, {...opts, signal: ctrl.signal});
      if (!r.ok) return null;
      return await r.json();
    } catch (e) {
      return null;
    } finally {
      clearTimeout(t);
    }
  }

  async function muatMateri() {
    kemajuan = bacaKemajuanLokal();
    try {
      const d = Akun.sudahWarga()
        ? await Promise.race([
            Akun.ambil("/api/gi/materi").catch(() => null),
            new Promise(res => setTimeout(() => res(null), 2500)),
          ])
        : await ambilCepat(API + "/api/gi/materi", {headers: {Accept: "application/json"}});
      if (d && Array.isArray(d.istilah)) materi = d;
    } catch (e) { /* pakai cadangan lokal */ }
    if (!materi) {
      materi = {
        disclaimer: DISCLAIMER,
        istilah: ISTILAH_CADANGAN,
        pertemuan: PERTEMUAN_CADANGAN,
        kuis: PERTEMUAN_CADANGAN[4].kuis,
        sudah_lulus: semuaLulus(),
      };
    }
    if (Akun.sudahWarga()) {
      try {
        const km = await Promise.race([
          Akun.ambil("/api/gi/kemajuan").catch(() => null),
          new Promise(res => setTimeout(() => res(null), 2500)),
        ]);
        if (km) gabungKemajuan(km);
      } catch (e) { /* tetap pakai kemajuan lokal */ }
    }
    periksaKelulusanSemua();
    simpanKemajuanLokal();
    // Pilih pertemuan aktif pertama yang belum lulus (atau 5 bila semua sudah lulus)
    const belum = daftarPertemuan().find(p => pertemuanTerbuka(p.id) && !statusPertemuan(p.id).lulus);
    if (belum) pertemuanAktif = belum.id;
    return materi;
  }

  /* ---------- Paket D: Dialog pemisah wajib sebelum keluar ke Terminal Latihan Jullmology ---------- */
  function bukaPemisah(kembaliFn) {
    const isi = [
      buatBanner(materi && materi.disclaimer),
      el("div", "gi-pemisah", TEKS_PEMISAH),
      el("p", "redup", "Tautan dibuka di tab baru secara polos tanpa mengirim identitas, akun, maupun data warga apa pun dari CodeIn City."),
      buatBanner(materi && materi.disclaimer),
    ];
    const tombol = [
      {teks: "Lanjut ke Jullmology (Tab Baru)", utama: true, href: URL_TERMINAL},
      {teks: kembaliFn ? "Kembali ke Galeri GI FT" : "Tetap di Galeri GI FT", aksi: kembaliFn || null},
    ];
    Panel.buka("Keluar dari Ruang Edukasi GI FT", isi, tombol);
  }

  async function bukaLatihan() {
    await muatMateri();
    const isi = [
      buatBanner(materi && materi.disclaimer),
      el("p", null, "Galeri Investasi GI FT adalah ruang teori dan literasi dasar. Untuk praktik simulasi transaksi (chart, order book, dan manajemen risiko virtual), kamu dapat menggunakan Terminal Latihan di Jullmology."),
      el("div", "gi-pemisah", TEKS_PEMISAH),
      el("p", "redup", "Tautan dibuka di tab baru secara polos tanpa mengirim identitas, token, atau data warga apa pun."),
      buatBanner(materi && materi.disclaimer),
    ];
    Panel.buka("Meja Latihan · Batas Ruang Edukasi", isi, [
      {teks: "Latihan di Terminal (Tab Baru)", utama: true, href: URL_TERMINAL},
      {teks: "Tutup"},
    ]);
  }

  /* ---------- Paket C: Generator Sertifikat PNG (100% kode lokal Canvas 2D) ---------- */
  function gambarSertifikatCanvas(info) {
    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 800;
    const ctx = c.getContext("2d");

    // Latar kertas krem hangat
    ctx.fillStyle = "#FBF6E8";
    ctx.fillRect(0, 0, 1200, 800);

    // Bingkai luar hijau zamrud gelap & lis emas
    ctx.strokeStyle = "#1C4A3A";
    ctx.lineWidth = 20;
    ctx.strokeRect(26, 26, 1148, 748);
    ctx.strokeStyle = "#D4A23A";
    ctx.lineWidth = 4;
    ctx.strokeRect(46, 46, 1108, 708);
    ctx.strokeStyle = "#1C4A3A";
    ctx.lineWidth = 2;
    ctx.strokeRect(56, 56, 1088, 688);

    // Ornamen sudut geometris
    const sudut = [[56, 56], [1144, 56], [56, 744], [1144, 744]];
    ctx.fillStyle = "#D4A23A";
    for (const [sx, sy] of sudut) {
      ctx.fillRect(sx - 8, sy - 8, 16, 16);
      ctx.fillStyle = "#1C4A3A";
      ctx.fillRect(sx - 4, sy - 4, 8, 8);
      ctx.fillStyle = "#D4A23A";
    }

    // Pita atas
    ctx.fillStyle = "#1C4A3A";
    ctx.fillRect(260, 86, 680, 44);
    ctx.fillStyle = "#F8D878";
    ctx.font = "700 22px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("GALERI INVESTASI GI FT  ·  CODEIN CITY", 600, 116);

    // Judul utama
    ctx.fillStyle = "#1F1A14";
    ctx.font = "700 52px Georgia, serif";
    ctx.fillText("SERTIFIKAT KELULUSAN", 600, 200);

    ctx.fillStyle = "#2F5E4E";
    ctx.font = "600 24px system-ui, -apple-system, sans-serif";
    ctx.fillText("Sekolah Pasar Modal (SPM) — 5 Pertemuan Literasi Pasar Modal", 600, 242);

    ctx.fillStyle = "#6B5B4A";
    ctx.font = "400 22px system-ui, -apple-system, sans-serif";
    ctx.fillText("Diberikan kepada", 600, 304);

    // Nama peserta
    ctx.fillStyle = "#1C4A3A";
    ctx.font = "700 46px Georgia, serif";
    ctx.fillText(String(info.nama || "Warga CodeIn City").slice(0, 32), 600, 366);

    // Garis bawah nama
    ctx.strokeStyle = "#D4A23A";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(310, 384);
    ctx.lineTo(890, 384);
    ctx.stroke();

    // Uraian kelulusan & 5 topik
    ctx.fillStyle = "#2E261E";
    ctx.font = "400 21px system-ui, -apple-system, sans-serif";
    ctx.fillText("Telah menyelesaikan seluruh 5 pertemuan dan kuis evaluasi literasi pasar modal:", 600, 430);

    const topik = [
      "1. Pasar Modal, Peran BEI & OJK   ·   2. Instrumen & Istilah Dasar (Saham, Obligasi, Reksa Dana)",
      "3. Jalur Resmi Investor (RDN & Sekuritas Berizin)   ·   4. Risiko, Diversifikasi, Uang Dingin & Dana Darurat",
      "5. Pencegahan Investasi Bodong, Prinsip 2L OJK (Legal & Logis), dan Verifikasi Izin Resmi",
    ];
    ctx.fillStyle = "#4A3F34";
    ctx.font = "500 18px system-ui, -apple-system, sans-serif";
    topik.forEach((t, i) => ctx.fillText(t, 600, 470 + i * 30));

    // Medali emas sederhana di tengah bawah
    ctx.beginPath();
    ctx.arc(600, 616, 42, 0, Math.PI * 2);
    ctx.fillStyle = "#D4A23A";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#1C4A3A";
    ctx.stroke();
    ctx.fillStyle = "#1C4A3A";
    ctx.font = "700 16px system-ui, -apple-system, sans-serif";
    ctx.fillText("LULUS", 600, 611);
    ctx.fillText("SPM GI FT", 600, 631);

    // Tanggal & Nomor Sertifikat (kiri & kanan medali)
    ctx.textAlign = "left";
    ctx.fillStyle = "#5C4E3F";
    ctx.font = "600 17px system-ui, -apple-system, sans-serif";
    ctx.fillText("Tanggal Kelulusan:", 110, 600);
    ctx.fillStyle = "#1F1A14";
    ctx.font = "700 20px system-ui, -apple-system, sans-serif";
    ctx.fillText(info.tanggalLabel, 110, 628);

    ctx.textAlign = "right";
    ctx.fillStyle = "#5C4E3F";
    ctx.font = "600 17px system-ui, -apple-system, sans-serif";
    ctx.fillText("Nomor Sertifikat:", 1090, 600);
    ctx.fillStyle = "#1F1A14";
    ctx.font = "700 20px system-ui, -apple-system, sans-serif";
    ctx.fillText(info.nomor, 1090, 628);

    // Footer disclaimer POJK/UU wajib
    ctx.textAlign = "center";
    ctx.fillStyle = "#6B5B4A";
    ctx.font = "500 15px system-ui, -apple-system, sans-serif";
    ctx.fillText("Edukasi Literasi Pasar Modal · Mengacu POJK No. 6/2026 & UU No. 8/1995 · Bukan saran atau rekomendasi transaksi efek.", 600, 718);
    return c;
  }

  async function infoSertifikat() {
    if (Akun.sudahWarga() && !sertifikatServer) {
      try {
        const s = await Promise.race([
          Akun.ambil("/api/gi/sertifikat").catch(() => null),
          new Promise(res => setTimeout(() => res(null), 2000)),
        ]);
        if (s && s.nomor) sertifikatServer = s;
      } catch (e) { /* cadangan lokal */ }
    }
    const nama = (sertifikatServer && sertifikatServer.nama) || namaPeserta();
    const iso = (sertifikatServer && sertifikatServer.tanggal_lulus) || kemajuan.tanggal_lulus || new Date().toISOString().slice(0, 10);
    const nomor = (sertifikatServer && sertifikatServer.nomor) || kemajuan.nomor_sertifikat || buatNomorSertifikat(nama, iso);
    let tanggalLabel = iso;
    try {
      tanggalLabel = new Date(iso + "T00:00:00+07:00").toLocaleDateString("id-ID", {day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta"});
    } catch (e) { /* pakai ISO */ }
    return {nama, iso, tanggalLabel, nomor};
  }

  async function unduhSertifikatPNG() {
    if (!semuaLulus()) return;
    const info = await infoSertifikat();
    const canvas = gambarSertifikatCanvas(info);
    const namaFile = `sertifikat-spm-gi-ft-${info.iso}.png`;
    if (canvas.toBlob) {
      canvas.toBlob(blob => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = namaFile;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      }, "image/png");
    } else {
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = namaFile;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
    if (typeof Kota !== "undefined" && Kota.kabar) Kota.kabar("Sertifikat SPM GI FT (PNG) berhasil diunduh.");
  }

  /* ---------- penilaian kuis (API + cadangan lokal penuh) ---------- */
  function nilaiLokal(pertemuanObj, jaw) {
    const soal = pertemuanObj.kuis || [];
    let skor = 0;
    const pembahasan = soal.map((s, i) => {
      const benar = jaw[i] === s.kunci;
      if (benar) skor++;
      return {idx: i, benar, penjelasan: s.penjelasan || ""};
    });
    const total = soal.length || 5;
    const lulus = skor >= Math.min(SYARAT_LULUS, total);
    return {pertemuan: pertemuanObj.id, skor, total, lulus, pembahasan, koin_dapat: 0, sumber: "lokal"};
  }

  async function kirimKuisPertemuan(p) {
    const jaw = (jawaban[p.id] || []).slice(0, p.kuis.length);
    let hasil = null;

    if (Akun.sudahWarga()) {
      try {
        const h = await Promise.race([
          Akun.kirim("/api/gi/kuis", {pertemuan: p.id, jawaban: jaw}),
          new Promise((_, rej) => setTimeout(() => rej(new TypeError("timeout")), 3000)),
        ]);
        if (h && typeof h.skor === "number") {
          hasil = {...h, pertemuan: p.id, sumber: "server"};
        }
      } catch (e) {
        // Server offline atau endpoint per-pertemuan belum terpasang -> fallback lokal
        hasil = null;
      }
    }

    if (!hasil) hasil = nilaiLokal(p, jaw);

    hasilKuis[p.id] = hasil;
    if (hasil.lulus) {
      const prev = statusPertemuan(p.id);
      kemajuan.pertemuan[String(p.id)] = {
        lulus: true,
        skor: Math.max(prev.skor || 0, hasil.skor),
        total: hasil.total || 5,
        selesai_pada: prev.selesai_pada || new Date().toISOString().slice(0, 10),
      };
      const baruLulusSemua = periksaKelulusanSemua();
      simpanKemajuanLokal();
      if (Akun.sudahWarga()) {
        Akun.kirim("/api/gi/kemajuan", {
          pertemuan: p.id,
          skor: hasil.skor,
          total: hasil.total || 5,
          lulus: true,
        }).catch(() => {});
      }
      if (typeof Suara !== "undefined") {
        Suara.putar("kuis-benar", 0.6);
        if (baruLulusSemua || (Array.isArray(hasil.lencana_baru) && hasil.lencana_baru.length)) {
          setTimeout(() => Suara.putar("lencana", 0.6), 250);
        }
      }
      if (baruLulusSemua && typeof Kota !== "undefined" && Kota.kabar) {
        Kota.kabar("Selamat! Kamu meraih lencana Lulus SPM GI FT & sertifikat PNG!");
      }
      if (typeof Ekonomi !== "undefined" && hasil.sumber === "server") Ekonomi.muat();
    } else if (typeof Suara !== "undefined") {
      Suara.putar("ui-batal", 0.4);
    }
    render();
  }

  /* ---------- komponen UI ---------- */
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

  function isiPertemuan() {
    const list = daftarPertemuan();
    const out = [];
    const lulusN = jumlahLulus();

    // Ringkasan progres 5 pertemuan
    const ringkas = el("div", "gi-progres");
    ringkas.append(
      el("b", null, `Sekolah Pasar Modal GI FT · ${lulusN}/${list.length} Pertemuan Lulus`),
      el("span", "redup", lulusN >= list.length
        ? "Seluruh 5 pertemuan lulus! Lencana 'Lulus SPM GI FT' sudah tampil di Profil & sertifikat PNG siap diunduh."
        : "Selesaikan pertemuan secara berurutan (skor minimal 4/5 per kuis) untuk membuka pertemuan berikutnya dan meraih lencana + sertifikat PNG.")
    );
    out.push(ringkas);

    // Kartu kelulusan & unduh sertifikat jika semua 5 pertemuan lulus
    if (semuaLulus()) {
      const certBox = el("div", "gi-sertifikat-box");
      certBox.append(
        el("b", null, "Lencana Diraih: Lulus SPM GI FT"),
        el("p", null, "Selamat! Lencana 'Lulus SPM GI FT' kini tampil di menu Profil. Kamu juga bisa mengunduh kartu sertifikat kelulusan resmi dalam format PNG.")
      );
      const tombolCert = el("div", "baris-tombol");
      const btnUnduh = el("button", "tbl utama", "Unduh Sertifikat (PNG)");
      btnUnduh.type = "button";
      btnUnduh.id = "btn-gi-unduh-sertifikat";
      btnUnduh.onclick = () => unduhSertifikatPNG();
      const btnLihatProfil = el("button", "tbl", "Lihat Lencana di Profil");
      btnLihatProfil.type = "button";
      btnLihatProfil.onclick = () => {
        Panel.tutup(true);
        if (typeof Judul !== "undefined" && Judul.tampil) Judul.tampil(Profil.muat());
      };
      tombolCert.append(btnUnduh, btnLihatProfil);
      certBox.append(tombolCert);
      out.push(certBox);
    }

    // Daftar pilih pertemuan (1..5) berurutan
    const nav = el("div", "gi-pertemuan-nav");
    nav.setAttribute("role", "group");
    nav.setAttribute("aria-label", "Daftar pertemuan SPM");
    list.forEach(p => {
      const terbuka = pertemuanTerbuka(p.id);
      const st = statusPertemuan(p.id);
      const label = `${st.lulus ? "✓ " : terbuka ? "" : "🔒 "}P${p.id}`;
      const b = el("button", "chip" + (st.lulus ? " lulus" : ""), label);
      b.type = "button";
      b.disabled = !terbuka;
      b.title = terbuka ? `Pertemuan ${p.id}: ${p.judul}` : `Selesaikan Kuis Pertemuan ${p.id - 1} terlebih dulu`;
      b.setAttribute("aria-pressed", String(pertemuanAktif === p.id));
      b.onclick = () => { pertemuanAktif = p.id; render(); };
      nav.append(b);
    });
    out.push(nav);

    // Detail pertemuan aktif
    const p = list.find(x => x.id === pertemuanAktif) || list[0];
    if (!pertemuanTerbuka(p.id)) {
      out.push(el("p", "pesan", `Pertemuan ${p.id} masih terkunci. Selesaikan kuis Pertemuan ${p.id - 1} (minimal 4/5) terlebih dulu.`));
      return out;
    }

    const st = statusPertemuan(p.id);
    const kepala = el("div", "gi-kartu");
    kepala.append(
      el("b", null, `Pertemuan ${p.id}: ${p.judul}`),
      el("p", "redup", p.ringkas)
    );
    if (st.lulus) {
      kepala.append(el("p", "berhasil", `Lulus Pertemuan ${p.id} (skor terbaik ${st.skor}/${st.total}).`));
    }
    const ulMat = el("ul", "gi-materi-butir");
    (p.materi || []).forEach(m => ulMat.append(el("li", null, m)));
    kepala.append(ulMat);
    out.push(kepala);

    // Bagian Tugas Praktik + Tombol "Latihan di Terminal" (Paket D)
    const prak = el("div", "gi-kartu gi-praktik");
    prak.append(
      el("b", null, `Tugas Praktik · Pertemuan ${p.id}`),
      el("p", null, p.praktik || "Amati penerapan konsep teori pada antarmuka simulasi."),
      el("p", "redup", "Catatan: Galeri GI FT fokus pada teori. Praktik simulasi dibuka terpisah di Terminal Latihan Jullmology.")
    );
    const btnLatih = el("button", "tbl", "Latihan di Terminal");
    btnLatih.type = "button";
    btnLatih.onclick = () => bukaPemisah(() => render());
    prak.append(btnLatih);
    out.push(prak);

    // Bagian Kuis 5 Soal per pertemuan
    const h = hasilKuis[p.id];
    if (h) {
      const next = list.find(x => x.id === p.id + 1);
      out.push(el("p", h.lulus ? "berhasil" : "pesan",
        `Hasil Kuis Pertemuan ${p.id}: ${h.skor}/${h.total}. ` +
        (h.lulus
          ? (next ? `Lulus! Pertemuan ${next.id} kini terbuka.` : "Lulus! Seluruh 5 pertemuan Sekolah Pasar Modal GI FT telah selesai.")
          : "Belum mencapai syarat lulus (minimal 4/5). Baca pembahasannya lalu coba lagi, ya.")));
      const ulP = el("ul", "gi-istilah");
      (h.pembahasan || []).forEach((item, idx) => {
        const li = el("li", "gi-kartu");
        li.append(el("b", null, `Soal ${idx + 1}: ${item.benar ? "Benar" : "Perlu dicek lagi"}`));
        li.append(el("p", null, item.penjelasan || ""));
        ulP.append(li);
      });
      out.push(ulP);
      const baris = el("div", "baris-tombol");
      if (h.lulus && next) {
        const lanjut = el("button", "tbl utama", `Lanjut ke Pertemuan ${next.id}`);
        lanjut.type = "button";
        lanjut.onclick = () => { pertemuanAktif = next.id; render(); };
        baris.append(lanjut);
      }
      const ulang = el("button", "tbl", "Ulangi Kuis Pertemuan Ini");
      ulang.type = "button";
      ulang.onclick = () => {
        delete hasilKuis[p.id];
        jawaban[p.id] = Array((p.kuis || []).length).fill(null);
        render();
      };
      baris.append(ulang);
      out.push(baris);
      return out;
    }

    const soalList = p.kuis || [];
    if (!Array.isArray(jawaban[p.id]) || jawaban[p.id].length !== soalList.length) {
      jawaban[p.id] = Array(soalList.length).fill(null);
    }
    out.push(el("h3", "gi-subjudul", `Kuis Pertemuan ${p.id} (${soalList.length} Soal · Syarat Lulus ≥ ${SYARAT_LULUS}/${soalList.length})`));
    soalList.forEach((s, idx) => {
      const box = el("div", "gi-soal");
      box.append(el("b", null, `${idx + 1}. ${s.pertanyaan}`));
      const grup = el("div", "gi-opsi");
      (s.opsi || []).forEach((op, oi) => {
        const b = el("button", "chip", op);
        b.type = "button";
        b.setAttribute("aria-pressed", String(jawaban[p.id][idx] === oi));
        b.onclick = () => { jawaban[p.id][idx] = oi; render(); };
        grup.append(b);
      });
      box.append(grup);
      out.push(box);
    });
    const kirim = el("button", "tbl utama", `Kirim Jawaban Pertemuan ${p.id}`);
    kirim.type = "button";
    kirim.disabled = jawaban[p.id].some(x => x === null);
    kirim.onclick = () => { kirim.disabled = true; kirimKuisPertemuan(p); };
    out.push(kirim);
    return out;
  }

  function isiSPM() {
    const daftar = typeof Acara !== "undefined" && Acara.daftarGI ? Acara.daftarGI() : [];
    if (!daftar.length) {
      return [
        el("p", null, "Belum ada jadwal tatap muka Sekolah Pasar Modal (SPM) GI FT yang terbuka saat ini."),
        el("p", "redup", "Pantau Papan Pengumuman di alun-alun kota atau hubungi pengurus GI FT & komunitas CodeIn untuk sesi tatap muka berikutnya. Absen hadir tetap melalui sistem Acara CodeIn (+80 koin)."),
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
    return [el("p", "redup", "Jadwal resmi tatap muka Sekolah Pasar Modal (SPM) bersama GI FT (daftar & absen lewat sistem Acara CodeIn):"), ul];
  }

  function render() {
    const tabs = el("div", "tab-tas");
    tabs.setAttribute("role", "tablist");
    [["istilah", "10 Istilah"], ["kuis", "SPM (5 Sesi)"], ["spm", "Jadwal SPM"]].forEach(([k, label]) => {
      const b = el("button", "tab", label);
      b.type = "button";
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", String(tab === k));
      b.onclick = () => { tab = k; render(); };
      tabs.append(b);
    });
    const judulTab = {
      istilah: "Galeri Investasi GI FT · Papan Istilah",
      kuis: "Galeri Investasi GI FT · Sekolah Pasar Modal",
      spm: "Galeri Investasi GI FT · Jadwal SPM",
    }[tab] || "Galeri Investasi GI FT";
    const isi = [
      buatBanner(materi && materi.disclaimer),
      tabs,
      ...(tab === "istilah" ? isiIstilah() : tab === "kuis" ? isiPertemuan() : isiSPM()),
      buatBanner(materi && materi.disclaimer),
    ];
    Panel.buka(judulTab, isi, [{teks: "Tutup"}]);
  }

  async function buka(tabAwal) {
    if (tabAwal && ["istilah", "kuis", "spm"].includes(tabAwal)) tab = tabAwal;
    await muatMateri();
    if (typeof Acara !== "undefined" && Acara.muat) Acara.muat().catch(() => {});
    render();
  }

  return {
    buka,
    bukaLatihan,
    bukaPemisah,
    unduhSertifikatPNG,
    statusKemajuan: () => ({...kemajuan, jumlah_lulus: jumlahLulus(), semua_lulus: semuaLulus()}),
  };
})();

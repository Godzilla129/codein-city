/* CodeIn City · pengaturan dan isi teks.
   Berkas ini yang paling sering diubah: isi papan pengumuman, teks gedung, dan ucapan warga.
   Letak gedung dan pintu TIDAK diatur di sini, tetapi di peta (assets/maps/*.tmj, dibuka dengan Tiled). */

const KOTA = {
  nama: "CodeIn City",
  ubin: 16,                  // ukuran satu tile dalam piksel
  versiPeta: 13,              // naikkan saat tata letak/tabrakan peta berubah: posisi tersimpan lama dibuang & .tmj dimuat ulang (?v=)
  kecepatan: 74,             // kecepatan jalan pemain (piksel dunia per detik)

  // Alamat CodeIn News. Isi baliho dan videotron diambil dari sini, pengajuan baliho juga dikirim ke sini (lihat js/papan.js).
  news: "https://news.codeinhub.my.id",
  // Domain utama. Situs proyek anggota tayang di <nama>.<domain> (lihat js/rumah.js).
  domain: "codeinhub.my.id",

  // Panduan hosting satu sumber (dibaca panel Proyekku di js/proyekku.js dan pesan WhatsApp di dashboard/services/rumah.py).
  // Jaga agar blok di antara penanda tetap valid JSON supaya server Python dapat mem-parse langsung tanpa duplikasi teks.
  /* PANDUAN_HOSTING_MULAI */
  panduanHosting: {
    "statis": {
      "judul": "Panduan Hosting Statis",
      "ringkas": "Untuk situs HTML, CSS, JavaScript, atau hasil build React, Vue, dan Vite.",
      "langkah": [
        "Buka https://rumah.codeinhub.my.id",
        "Masukkan kunci upload yang dikirim admin lewat WhatsApp atau email.",
        "Pilih file .zip berisi situsmu (index.html sebagai halaman utama, maks 25 MB). Untuk React, Vue, atau Vite, zip isi folder hasil build (dist atau build)."
      ],
      "catatan": [
        "Unggahan pertama ditinjau admin dulu. Setelah tayang, proyekmu masuk Direktori Proyek di CodeIn City.",
        "Simpan kunci upload baik-baik dan jangan dibagikan ke orang lain.",
        "Aturan rumah proyek: https://rumah.codeinhub.my.id/aturan"
      ]
    },
    "full": {
      "judul": "Panduan Hosting Full (Backend + Database)",
      "ringkas": "Untuk aplikasi yang punya server sendiri (Node.js, Python, atau PHP) dan database.",
      "runtime": {
        "node": "Kodemu ada di folder app. Kalau ada package.json, dependensi dipasang otomatis dan skrip \"start\" dijalankan (atau server.js).",
        "python": "Kodemu ada di folder app. Kalau ada requirements.txt, dependensi dipasang otomatis. Yang dijalankan: app.py.",
        "php": "Kodemu ada di folder app. Kalau ada folder public, itu yang dilayani PHP. Untuk Laravel, sertakan folder vendor/ di unggahanmu."
      },
      "db": {
        "sqlite": "Database SQLite: file /data/app.db (folder data bersifat permanen).",
        "mariadb": "Database MariaDB: kredensialnya sudah ada di environment aplikasi (DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASS)."
      },
      "aturan": [
        "Aplikasi wajib mendengarkan di 0.0.0.0 pada port dari variabel PORT (8000).",
        "Log aplikasi ada di data/app.log.",
        "Setiap file berubah, aplikasi mulai ulang otomatis.",
        "Untuk Laravel (PHP), folder vendor/ wajib disertakan saat unggah.",
        "PHP hanya mendukung SQLite (MariaDB tersedia untuk Node.js dan Python).",
        "WebSocket belum didukung, dan kuota disk mengikuti paketmu.",
        "Ganti sandi dengan minta ke admin kalau lupa. Simpan sandi File Browser baik-baik dan jangan dibagikan.",
        "Aturan rumah proyek: https://rumah.codeinhub.my.id/aturan"
      ]
    }
  },
  /* PANDUAN_HOSTING_AKHIR */
  // Alamat layanan "ramai" (pengunjung lain dan obrolan, lihat js/ramai.js dan bagian "Layanan ramai" di README). Kosongkan untuk mematikan.
  live: "wss://live.codeinhub.my.id",
  // Login warga (Firebase Authentication, hanya login Google). Isinya disalin dari Firebase Console > Project settings > Your apps.
  // Nilai ini memang publik (ikut tayang di JavaScript); yang menjaga adalah daftar Authorized domains di Firebase dan
  // pemeriksaan token di server CodeIn News. Kosongkan apiKey untuk mematikan login: kota tetap jalan, hanya tanpa fitur warga.
  firebase: {apiKey: "AIzaSyCkoS9aR97PURBoviTtPCdMiPqEH2IwCsM", authDomain: "codein-city.firebaseapp.com",
             projectId: "codein-city", appId: "1:945212767826:web:39ad37be63733b26af698b"},
  // Pilihan warna pita baliho. Harus sama dengan SWATCHES di server CodeIn News (dashboard/services/billboards.py).
  warna: ["#E9A23B", "#2A9D8F", "#E06D53", "#5466D1", "#3E9E5A", "#C94F7C"],

  // Karakter yang bisa dipilih pengunjung. Urutannya = urutan di assets/sprites/orang.png (tools/gambar_orang.py):
  // 0-5 karakter Kenney, 6-11 karakter dari paket CodeIn City Retro yang digambar ulang bergaya Kenney.
  // Karakter 12 (Jull pemula) tidak bisa dipilih: dipakai untuk Patung Pendiri.
  karakter: [
    {nama: "Kaos hijau"}, {nama: "Kaos merah"}, {nama: "Rambut perak"}, {nama: "Helm kuning"}, {nama: "Kepala plontos"}, {nama: "Bando oranye"},
    {nama: "Hoodie biru"}, {nama: "Mahasiswi"}, {nama: "Bocil bertopi"}, {nama: "Ibu warung"}, {nama: "Kakek"}, {nama: "Nenek"},
  ],
  lembarOrang: 13,           // jumlah karakter di orang.png, termasuk yang tidak bisa dipilih
  lembarTambahan: 14,        // jumlah karakter NPC-only di orang_tambahan.png

  // Hewan & satwa Dunia v4 CC0 + piksel internal (hewan.png + hewan.json): jalan santai di 4 area luar dalam poligon `zona_hewan` ketat.
  hewan: [
    // Pusat Kota ("kota")
    {ruang: "kota", jenis: "kucing",       di: "depan-markas", zona: "zona-kucing-markas", r: 2, laju: 12, suara: "Meong~"},
    {ruang: "kota", jenis: "kucing-hitam", di: "pasar-5",      zona: "zona-kucing-pasar",  r: 2, laju: 11, suara: "Meong!"},
    {ruang: "kota", jenis: "anjing",       di: "gazebo",       zona: "zona-anjing-gazebo", r: 2, laju: 14, suara: "Guk!"},
    {ruang: "kota", jenis: "ayam-putih",   di: "kebun",        zona: "kandang-kebun",      r: 2, laju: 10, siangSaja: true, suara: "Petok!"},
    {ruang: "kota", jenis: "ayam-coklat",  di: "kebun",        zona: "kandang-kebun",      r: 2, laju: 10, siangSaja: true, suara: "Petok!"},
    {ruang: "kota", jenis: "burung",       di: "alun-alun",    zona: "zona-burung-alun",   r: 3, laju: 18, siangSaja: true, suara: "Cuit!"},
    {ruang: "kota", jenis: "kupu-kupu",    di: "taman-baliho", zona: "zona-kupu-baliho",   r: 2, laju: 13, cerahSiang: true, suara: "Flap~"},
    {ruang: "kota", jenis: "ikan-merah",   di: "tepi-sungai",  zona: "zona-ikan-sungai",   r: 3, laju: 9,  air: true, suara: "Blub~"},
    // Hutan Bengkulu ("hutan")
    {ruang: "hutan", jenis: "kancil",      di: "sendang-kancil", zona: "zona-kancil-sendang",  r: 3, laju: 16, pemalu: true, suara: "Krusuk~"},
    {ruang: "hutan", jenis: "kancil",      di: "beringin-purba", zona: "zona-kancil-beringin", r: 3, laju: 15, pemalu: true, suara: "Krusuk~"},
    {ruang: "hutan", jenis: "burung",      di: "pos-pemandu",    zona: "zona-burung-pos",      r: 3, laju: 18, siangSaja: true, suara: "Cuit-cuit!"},
    {ruang: "hutan", jenis: "burung",      di: "saung-surya",    zona: "zona-burung-saung",    r: 3, laju: 17, siangSaja: true, suara: "Cuit!"},
    {ruang: "hutan", jenis: "kupu-kupu",   di: "rafflesia",      zona: "zona-kupu-rafflesia",  r: 2, laju: 13, cerahSiang: true, suara: "Flap~"},
    {ruang: "hutan", jenis: "kupu-kupu",   di: "lembah-jamur",   zona: "zona-kupu-jamur",      r: 2, laju: 12, cerahSiang: true, suara: "Flap~"},
    {ruang: "hutan", jenis: "katak",       di: "curup-kembar",   zona: "zona-katak-curup",     r: 2, laju: 8,  suara: "Krok!"},
    {ruang: "hutan", jenis: "ikan-kuning", di: "curup-kembar",   zona: "zona-ikan-curup",      r: 3, laju: 9,  air: true, suara: "Blub~"},
    // Pantai Panjang ("pantai")
    {ruang: "pantai", jenis: "kepiting",    di: "pelataran-pantai", zona: "zona-kepiting-pelataran", r: 2, laju: 13, suara: "Krak-krak!"},
    {ruang: "pantai", jenis: "kepiting",    di: "api-unggun",       zona: "zona-kepiting-api",       r: 2, laju: 14, suara: "Krak!"},
    {ruang: "pantai", jenis: "kepiting",    di: "mercusuar",        zona: "zona-kepiting-mercusuar", r: 2, laju: 12, suara: "Krak-krak!"},
    {ruang: "pantai", jenis: "burung-laut", di: "dermaga-utama",    zona: "zona-burung-dermaga",     r: 3, laju: 20, siangSaja: true, suara: "Kwaak!"},
    {ruang: "pantai", jenis: "burung-laut", di: "piknik-cemara",    zona: "zona-burung-cemara",      r: 3, laju: 19, siangSaja: true, suara: "Kwaak!"},
    {ruang: "pantai", jenis: "kucing",      di: "toko-pancing",     zona: "zona-kucing-pancing",     r: 2, laju: 11, suara: "Meong~"},
    {ruang: "pantai", jenis: "ikan-merah",  di: "dermaga-utama",    zona: "zona-ikan-laut",          r: 4, laju: 10, air: true, suara: "Blub~"},
    {ruang: "pantai", jenis: "ikan-kuning", di: "dermaga-utama",    zona: "zona-ikan-laut",          r: 4, laju: 9,  air: true, suara: "Blub~"},
    // Desa Warga ("perumahan") — ayam strictly dalam kandang, tidak pernah berkeliaran di ladang!
    {ruang: "perumahan", jenis: "ayam-putih",  di: "kandang-lumbung", zona: "kandang-lumbung",     r: 2, laju: 10, suara: "Petok!"},
    {ruang: "perumahan", jenis: "ayam-coklat", di: "kandang-lumbung", zona: "kandang-lumbung",     r: 2, laju: 10, suara: "Petok!"},
    {ruang: "perumahan", jenis: "ayam-hitam",  di: "kandang-utara",   zona: "kandang-utara",       r: 2, laju: 10, suara: "Petok!"},
    {ruang: "perumahan", jenis: "kucing",      di: "warung-sari",     zona: "zona-kucing-warung",  r: 2, laju: 11, suara: "Meong~"},
    {ruang: "perumahan", jenis: "anjing-2",    di: "balai-desa",      zona: "zona-anjing-balai",   r: 2, laju: 14, suara: "Guk!"},
    {ruang: "perumahan", jenis: "katak",       di: "danau-teratai",   zona: "zona-katak-danau",    r: 2, laju: 8,  suara: "Krok!"},
    {ruang: "perumahan", jenis: "kupu-kupu",   di: "lapangan-desa",   zona: "zona-kupu-lapangan",  r: 2, laju: 13, cerahSiang: true, suara: "Flap~"},
    {ruang: "perumahan", jenis: "ikan-merah",  di: "danau-teratai",   zona: "zona-ikan-danau",     r: 3, laju: 9,  air: true, suara: "Blub~"},
  ],

  // Pembagian waktu WIB untuk jadwal warga dan tulisan di bilah atas. mulai = jam mulai (sampai jam mulai waktu berikutnya).
  waktu: [
    {kunci: "pagi",  nama: "Pagi",  mulai: 6},
    {kunci: "siang", nama: "Siang", mulai: 11},
    {kunci: "sore",  nama: "Sore",  mulai: 15},
    {kunci: "malam", nama: "Malam", mulai: 18},
  ],

  // Patung. Kuncinya = properti "jenis" titik "patung" di peta. karakter = gambar karakter yang dijadikan patung.
  patung: {
    pemula:  {karakter: 0, bahan: "perunggu"},     // tengah air mancur alun-alun
    pendiri: {karakter: 12, bahan: "batu"},         // dinding utara Markas CodeIn
  },

  // Isi dialog. Kuncinya = properti "id" pintu di peta (atau properti "tujuan" bila id-nya tidak ada di sini).
  // tombol: {teks, url} membuka alamat, {teks, pintu} masuk lewat pintu itu, tanpa keduanya = tutup.
  // Galeri Showcase, baliho, dan videotron tidak ada di sini: isinya hidup, diambil dari CodeIn News oleh js/papan.js.
  panel: {
    papan: {
      judul: "Papan Pengumuman",
      // tiga yang teratas ikut tampil di papan gabus di kota
      daftar: [
        "Baru: buka lahan di Kebun Kota (100 koin, masuk Kas Markas) dan tulis salam di buku tamu rumah warga lewat kotak suratnya.",
        "CodeIn City 2.0: sungai berjembatan, Menara Jam Server di alun-alun, dan Galeri Komunitas berisi foto kegiatan. Cuacanya ikut cuaca asli Bengkulu.",
        "Kantor Redaksi CodeIn News sudah bisa dimasuki. Lihat Eko, Tekno, dan Rina bekerja, lalu sapa mereka.",
        "Hosting proyek gratis untuk anggota. Daftar di codeinhub.my.id/hosting, lewat tombol Hosting proyek di Peta, atau lewat Kak Rani di Markas.",
        "Di Markas CodeIn sekarang ada Patung Pendiri dan meja resepsionis. Kak Rani yang jaga.",
        "Warga kota punya jadwal harian. Malam hari kebanyakan pulang ke Desa Warga di timur.",
        "Pengunjung lain terlihat dan bisa diajak mengobrol. Tekan Enter untuk mulai menulis.",
        "Warkop CodeIn sengaja dikunci, menunggu anggota yang mau ikut membangun kota ini.",
        "Punya proyek? Pasang di baliho kota, gratis. Daftarnya lewat Kak Rani di meja resepsionis Markas CodeIn.",
        "CodeIn News menerbitkan Buku Harian dua kali sehari: 06.45 dan 16.30 WIB.",
      ],
      tombol: [{teks: "Tutup"}],
    },
    pendiri: {
      judul: "Patung Pendiri",
      // Teks plakat. Silakan diubah sendiri, ini yang dibaca setiap pengunjung baru.
      isi: ["Jull, pendiri Komunitas CodeIn.",
            "CodeIn lahir sebagai tempat belajar bareng dan saling memamerkan karya. Mottonya: Get in, Learn and Grow with CodeIn.",
            "Jull mulai membangun CodeIn City pada November 2026, supaya anggota punya tempat berkumpul selain grup WhatsApp: jalan-jalan, mengobrol, membaca kabar dari CodeIn News, dan memajang karya di baliho.",
            "Patung ini ada supaya setiap pengunjung baru tahu siapa yang memulai. Kotanya sendiri dibangun bersama, oleh siapa saja yang mau ikut."],
      tombol: [{teks: "Tutup"}],
    },
    patung: {
      judul: "Patung Si Pemula",
      isi: ["Patung perunggu seorang pemula yang baru masuk CodeIn.",
            "Di alasnya tertulis: Get in, Learn and Grow with CodeIn."],
      tombol: [{teks: "Tutup"}],
    },
    warkop: {
      judul: "🔒 Warkop CodeIn",
      isi: ["Warkop CodeIn masih dikunci.",
            "Tempat nongkrong ini sengaja disiapkan untuk anggota komunitas yang penasaran dan ingin ikut membantu mengembangkan CodeIn City bersama Jull.",
            "Tertarik ikut membangun? Mampir ke Markas CodeIn dan sapa Kak Rani di meja resepsionis."],
      tombol: [{teks: "Ke Markas CodeIn", pintu: "markas"}, {teks: "Tutup"}],
    },
    gerbang: {
      judul: "Gerbang Kota",
      isi: ["Jalan ke luar kota belum dibuka untuk pejalan kaki.",
            "Delman dan sepeda keluar masuk lewat sini. Kota ini bertambah luas seiring bertambahnya proyek anggota."],
      tombol: [{teks: "Tutup"}],
    },
    "galeri-investasi": {
      judul: "Galeri Investasi GI FT",
      isi: ["Galeri Investasi GI FT sudah dibuka untuk belajar literasi pasar modal, kuis prinsip 2L OJK, dan Sekolah Pasar Modal (SPM) 5 pertemuan."],
      tombol: [{teks: "Tutup"}],
    },
    "kunci-tambang": {
      judul: "🔒 Bukit Tambang (Tahap 3)",
      isi: ["Terowongan Bukit Tambang masih ditutup dengan palang kayu dan gembok pengaman.",
            "Di balik celah batu tampak kilau kristal biru. Tim eksplorasi CodeIn sedang menyiapkan jalur tambang untuk pembaruan tahap berikutnya."],
      tombol: [{teks: "Tutup"}],
    },
    "info-hutan": {
      judul: "Hutan Bengkulu · Rimba Purba",
      isi: ["Hutan tropis Bukit Barisan di sisi barat Pusat Kota. Jelajahi Curup Kembar untuk memancing, Pulau Beringin Purba, Cagar Rafflesia Arnoldii, dan Lembah Foraging untuk memungut bahan alami harian."],
      tombol: [{teks: "Tutup"}],
    },
    "info-pantai": {
      judul: "Mercusuar Surya · Pantai Panjang",
      isi: ["Mercusuar bertenaga surya di Tanjung Batu Pantai Panjang. Malam hari sorot lampunya berputar memandu kapal nelayan Bengkulu yang berlabuh."],
      tombol: [{teks: "Tutup"}],
    },
    "info-desa": {
      judul: "Pendopo Balai Desa Warga",
      isi: ["Pusat keramaian Desa Warga. Di sekitar sini berdiri Warung Bu Sari, Kedai Kopi Pak Budi, Lapangan Hijau Desa, 24 kavling rumah tersebar (A01–A24), serta dua Zona Lahan Buka-Sendiri untuk bertani bebas."],
      tombol: [{teks: "Tutup"}],
    },
    dermaga: {
      judul: "Dermaga Pancing",
      isi: ["Berdiri di tepi dermaga menghadap ke air, lalu tekan tombol Mancing (atau tombol E) untuk melempar kail!"],
      tombol: [{teks: "Tutup"}],
    },
  },

  // Papan di dinding Markas dan Kantor Redaksi. baris = teks singkat di papannya, isi dan daftar = teks lengkap di dialog.
  info: {
    "cara-kerja": {
      judul: "Cara kerja redaksi",
      baris: ["Eko: ekonomi.", "Tekno: teknologi.", "Rina: berita umum."],
      isi: ["Tiga redaktur ini bekerja sesuai kabar yang benar-benar masuk ke CodeIn News, bukan animasi acak."],
      daftar: ["Mengetik di meja: ada kabar baru di bidangnya dalam 25 menit terakhir. Layar komputernya menyala.",
               "Ngopi di dapur: belum ada kabar baru 25 menit sampai 3 jam.",
               "Tertidur di meja: sepi lebih dari 3 jam, biasanya malam atau akhir pekan.",
               "Rapat di meja rapat: ada bagian penting sistem yang bermasalah.",
               "Dua kali sehari, pukul 06.45 dan 16.30 WIB, kabar-kabar itu dirangkum jadi Buku Harian. Sapa redakturnya untuk membaca bukunya."],
    },
    tentang: {
      judul: "Tentang CodeIn",
      baris: ["Komunitas teknologi.", "Belajar bareng, pamer karya.", "Get in, Learn and Grow."],
      isi: ["CodeIn adalah komunitas teknologi tempat belajar bareng dan saling memamerkan karya.",
            "Motto kami: Get in, Learn and Grow with CodeIn.",
            "Mau bergabung atau punya ide kegiatan? Hubungi admin CodeIn lewat grup komunitas.",
            "Kredit kota: karakter dan sebagian ubin dari RPG Urban Pack karya Kenney (CC0), selebihnya digambar sendiri oleh CodeIn. Musik dari High Quality 16-bit RPG Music karya Hydrogene (CC0). Data cuaca dari Open-Meteo."],
    },
    kebun: {
      judul: "Kebun Kota",
      baris: ["12 lahan untuk warga.", "Sewa 100 koin / 14 hari,", "masuk Kas Markas."],
      isi: ["Kebun Kota punya 12 lahan, masing-masing 4 petak. Warga yang sudah memiliki kavling rumah dapat menyewa lahan kosong seharga 100 koin untuk 14 hari; uangnya masuk Kas Markas, kas bersama warga yang saldonya bisa dilihat di peti kas dalam Markas.",
            "Setiap menanam di lahan kota ada pajak tanam 15% dari harga jual panennya, juga untuk Kas Markas. Kebun di halaman rumah tetap bebas pajak.",
            "Satu warga satu lahan. Lahan yang 7 hari tidak ditanami atau dipanen kembali ke kota supaya warga lain kebagian. Pematangnya boleh dilewati siapa saja."],
    },
    pasar: {
      judul: "Pasar CodeIn",
      baris: ["Buka pagi sampai sore.", "Sayur, ikan, jamu, kue,", "bunga, bakso."],
      isi: ["Pasar CodeIn buka dari pagi sampai sore; malam hari pedagangnya pulang, tinggal Mas Bakso yang masih jualan.",
            "Dekati lapaknya untuk melihat nama pedagang, lalu sapa mereka."],
    },
    "info-perumahan": {
      judul: "Perumahan CodeIn",
      baris: ["Blok A: 24 kavling.", "Khusus warga.", "Rumah gratis."],
      isi: ["Perumahan CodeIn adalah tempat tinggal warga, yaitu anggota yang sudah masuk dengan akun Google.",
            "Pilih kavling yang masih kosong (bertanda papan kecil), lalu tempati. Rumah starter langsung berdiri dengan nama dan model pilihanmu. Satu warga satu kavling.",
            "Siapa pun boleh bertamu ke rumah warga. Dari tombol Peta, Pulang ke rumahku mengantarmu langsung ke depan rumah.",
            "Mancing: berdiri di tepi danau atau kolam, menghadap ke air, lalu tekan Mancing. Danau Perumahan punya ikan yang lebih beragam daripada kolam Taman Kota, katanya ada arwana. Hasilnya dijual ke Pak Ikan di Pasar CodeIn."],
      daftar: ["Kotak surat di depan setiap rumah adalah buku tamunya. Tamu yang sudah login boleh menulis satu salam sehari, dan pemilik rumah diberi tahu begitu masuk kota.",
               "Komputer di dalam rumah membuka situs proyek pemiliknya, kalau pemiliknya hosting di CodeIn."],
    },
    rencana: {
      judul: "Rencana kota",
      baris: ["Sudah: empat area, ladang,", "Game Center, Galeri Investasi.", "Berikutnya: Bukit Tambang."],
      isi: ["Kota ini dibangun bertahap."],
      daftar: ["Sudah jadi: kota yang bisa dijelajahi, baliho dan videotron, pengunjung lain dan obrolan, Markas dan Galeri yang bisa dimasuki, warga dengan jadwal pagi sampai malam.",
               "Warkop CodeIn sengaja dikunci sampai ada anggota yang mau ikut membangun kota ini.",
               "Hosting proyek: anggota bisa mendaftar di codeinhub.my.id/hosting, dari Peta, atau lewat Kak Rani di Markas. Proyek unggulan dapat rumah di kota.",
               "Kantor Redaksi CodeIn News: Eko, Tekno, dan Rina bekerja sesuai kabar yang benar-benar masuk.",
               "Desa Warga lewat Gerbang Timur: warga yang masuk dengan akun Google bisa menempati kavling dan mendapat rumah starter.",
               "Mancing dan koin: pancing ikan di kolam Taman Kota, tepi sungai, atau danau Perumahan, jual ke Pak Ikan di Pasar CodeIn. Koinnya dipakai belanja perabot di Toko Mbak Tika.",
               "Kota 2.0: kota bergaya abad pertengahan dengan sungai dan jembatan, delman dan sepeda, Menara Jam Server, Galeri Komunitas, dan cuaca yang mengikuti Bengkulu.",
               "Dunia v4: Hutan Bengkulu, Pantai Panjang, dan Desa Warga dengan ladang bebas, ditambah Game Center dan Galeri Investasi GI FT yang sudah buka.",
               "Berikutnya: terowongan Bukit Tambang di Hutan Bengkulu."],
    },
  },

  // Warga dan jadwal hariannya (lihat js/warga.js). Tempat = id titik "tempat" di peta kota (tools/buat_peta.py), atau tile [x, y].
  //   jadwal.<waktu>: {di: [x, y], r: jarak jalan-jalan kecil di sekitar titik itu (tile), ket, ucapan}
  //                   {rute: [[x, y], ...], laju, ket, ucapan}   berjalan berkeliling melewati titik-titik itu
  //                   {pulang: true}                              pulang dan masuk rumah (rumahnya dicari dari peta)
  //   ket = keterangan tempat, dipakai saat rumahnya diketuk ("Bu Sari sedang di luar, ada di ...").
  //   ucapan = kalimat saat disapa. {kabar} diganti judul kabar paling ramai, {pengumuman} diganti pengumuman terbaru.
  //   ruang = peta selain kota (Markas, Galeri): warga di sana berjaga di satu titik dan tidak punya jadwal.
  //   Redaktur di Kantor Redaksi bukan warga: mereka diatur js/redaksi.js dari data CodeIn News.
  warga: [
    // ---------- 5 NPC Ekonomi & Desa dengan sistem Hati 0-3 ----------
    // Mbak Tika: jaga Toko Mbak Tika pagi-sore, santai di Alun-alun malam awal (18-20.59), pulang >= 21.00
    {nama: "Mbak Tika", npcId: "mbak_tika", karakter: 9, peran: "kasir", jadwal: {
      pagi:  {ruang: "toko", di: [7, 4], hadap: "bawah", ket: "menjaga kasir di Toko Mbak Tika",
              ucapan: ["Selamat pagi! Toko baru buka, silakan lihat-lihat perabot untuk rumahmu di Desa Warga."]},
      siang: {ruang: "toko", di: [7, 4], hadap: "bawah", ket: "menjaga kasir di Toko Mbak Tika",
              ucapan: ["Siang! Mau mempercantik rumah di Desa Warga? Semua perabot ready stok."]},
      sore:  {ruang: "toko", di: [7, 4], hadap: "bawah", ket: "menjaga kasir di Toko Mbak Tika",
              ucapan: ["Sore begini paling pas pilih lampu lantai atau karpet hangat."]},
      malam: {ruang: "kota", di: "alun-alun", r: 2, teduh: "teduh-gazebo", ket: "jalan santai di Alun-alun Pusat Kota",
              ucapan: ["Senangnya lihat Alun-alun ramai lentera malam ini. Rak etalase Toko Mbak Tika tetap buka 24 jam, kok!"],
              setelah: {jam: 21, pulang: true, ruang: "perumahan"}}}},
    // Mbak Dewi: NPC Toko Alat (slot 1 orang_tambahan.png), pagi-sore di Toko Alat, awal malam di depan Toko Alat, pulang >= 21.00
    {nama: "Mbak Dewi", npcId: "mbak_dewi", karakter: 1, peran: "toko_alat", jadwal: {
      pagi:  {ruang: "toko_alat", di: [8, 4], hadap: "bawah", ket: "menjaga kasir di Toko Alat Tani",
              ucapan: ["Selamat pagi di Toko Alat! Butuh cangkul untuk membuka ladang bebas di Desa Warga, atau kantong bibit musim ini?"]},
      siang: {ruang: "toko_alat", di: [8, 4], hadap: "bawah", ket: "menjaga kasir di Toko Alat Tani",
              ucapan: ["Upgrade Penyiram Tembaga bisa siram 3 petak sekaligus, hemat jempol di HP!"]},
      sore:  {ruang: "toko_alat", di: [8, 4], hadap: "bawah", ket: "menjaga kasir di Toko Alat Tani",
              ucapan: ["Sore! Jangan lupa cek bibit musim aktif dan pakan ayam sebelum pulang ke Desa Warga."]},
      malam: {ruang: "kota", di: "depan-toko-alat", r: 1, teduh: "teduh-warkop", ket: "bersantai di depan Toko Alat",
              ucapan: ["Malam! Tenang saja, rak etalase di dalam Toko Alat tetap melayani pembelian bibit dan upgrade 24 jam."],
              setelah: {jam: 21, pulang: true, ruang: "perumahan"}}}},
    // Pak Ikan: pagi di Pantai Panjang (Toko Pancing), siang-malam di Pasar CodeIn (lapak-ikan)
    {nama: "Pak Ikan", npcId: "pak_ikan", karakter: 3, pedagang: true, beli: "ikan", jadwal: {
      pagi:  {ruang: "pantai", di: "toko-pancing", r: 1, hadap: "bawah", ket: "terima ikan segar di Toko Pancing Pantai Panjang",
              ucapan: ["Pagi! Kapal nelayan Pantai Panjang baru merapat. Laut lagi tenang, coba lempar kail dari dermaga kayu!"]},
      siang: {ruang: "kota", di: "lapak-ikan", r: 0, hadap: "bawah", ket: "berjualan ikan di Pasar CodeIn",
              ucapan: ["Dapat ikan dari sungai, hutan, atau Pantai Panjang? Jual ke aku, kubeli 100% harga pas!"]},
      sore:  {ruang: "kota", di: "lapak-ikan", r: 0, hadap: "bawah", ket: "berjualan ikan di Pasar CodeIn",
              ucapan: ["Sore begini ikan sungai Hutan dan danau Desa sering menyambar umpan."]},
      malam: {ruang: "kota", di: "lapak-ikan", r: 0, hadap: "bawah", ket: "jualan ikan bakar malam di Pasar CodeIn",
              ucapan: ["Lapak ikan bakar buka sampai malam! Kalau dapat arwana atau baung, bawa sini ya!"]}}},
    // Bu Sayur: lapak-sayur Pasar CodeIn pagi-malam (membeli panen, pungut, telur 100% tunai)
    {nama: "Bu Sayur", npcId: "bu_sayur", karakter: 9, pedagang: true, beli: "panen", jadwal: {
      pagi:  {ruang: "kota", di: "lapak-sayur", r: 0, hadap: "bawah", ket: "berjualan sayur di Pasar CodeIn",
              ucapan: ["Sayurnya baru dipetik subuh tadi! Bawa hasil panen ladangmu ke sini, kubeli 100% tanpa potongan."]},
      siang: {ruang: "kota", di: "lapak-sayur", r: 0, hadap: "bawah", ket: "berjualan sayur di Pasar CodeIn",
              ucapan: ["Hasil panen, telur ayam, dan jamur hutan semua kubeli di sini!"]},
      sore:  {ruang: "kota", di: "lapak-sayur", r: 0, hadap: "bawah", ket: "berjualan sayur di Pasar CodeIn",
              ucapan: ["Sore-sore ramai warga setor hasil panen dari Desa Warga dan Kebun Kota."]},
      malam: {ruang: "kota", di: "lapak-sayur", r: 0, hadap: "bawah", ket: "jaga lapak sayur malam di Pasar CodeIn",
              ucapan: ["Pasar malam masih buka! Kalau keburu malam di Desa, Kotak Kirim juga bisa dipakai (90% + 10% Kas Markas)."]}}},
    // Pak Darto: Satpam & penjaga Desa Warga (Balai Desa pagi-siang, Danau Teratai sore, ronda malam)
    {nama: "Pak Darto", npcId: "pak_darto", karakter: 4, peran: "satpam", jadwal: {
      pagi:  {ruang: "perumahan", di: "balai-desa", r: 2, teduh: "balai-desa", ket: "berjaga di Balai Desa Warga",
              ucapan: ["Pagi! Selamat datang di Desa Warga. Ada 24 kavling rumah A01–A24 dan dua lembah ladang bebas!"]},
      siang: {ruang: "perumahan", di: "balai-desa", r: 2, teduh: "balai-desa", ket: "memantau Desa Warga",
              ucapan: ["Siang yang sejuk di Desa Warga. Jangan lupa mampir ke Warung Bu Sari dan Kedai Kopi Pak Budi."]},
      sore:  {ruang: "perumahan", di: "danau-teratai", r: 2, teduh: "balai-desa", ket: "patroli tepi Danau Teratai",
              ucapan: ["Sore begini Danau Teratai tenang sekali. Cocok buat mancing sambil tunggu panen ladang."]},
      malam: {ruang: "perumahan", rute: ["balai-desa", "lapangan-desa", "koperasi-tani"], laju: 20, teduh: "balai-desa", ket: "ronda malam di Desa Warga",
              ucapan: ["Ronda malam Desa Warga aman terkendali. Kalau mau mudik, aktifkan Titip Ladang biar tanaman tidak layu!"]}}},

    // ---------- Warga Desa, Hutan, Pantai, & Kota ----------
    // Bu Sari: Warung Bu Sari di Desa Warga (pagi & sore), baca pengumuman di Pusat Kota (siang), pulang malam
    {nama: "Bu Sari", karakter: 2, jadwal: {
      pagi:  {ruang: "perumahan", di: "warung-sari", r: 1, teduh: "warung-sari", ket: "membuka Warung Bu Sari di Desa Warga",
              ucapan: ["Pagi! Warung Bu Sari baru buka, sarapan lontong dan gorengan hangat masih mengepul!"]},
      siang: {ruang: "kota", di: "depan-menara", r: 2, teduh: "teduh-warkop", ket: "membaca kabar di depan Menara Jam",
              ucapan: ["Siang begini aku belanja bahan ke kota sekalian nonton videotron. Yang lagi ramai: {kabar}", "Pengumuman terbaru: {pengumuman}"]},
      sore:  {ruang: "perumahan", di: "warung-sari", r: 1, teduh: "warung-sari", ket: "melayani warga di Warung Bu Sari",
              ucapan: ["Sore ramai warga habis bertani mampir ke warung. Semangat merawat ladangnya, ya!"]},
      malam: {pulang: true, ruang: "perumahan"}}},
    // Pak Budi: Kedai Kopi Pak Budi di Desa Warga (pagi-malam awal)
    {nama: "Pak Budi", karakter: 10, jadwal: {
      pagi:  {ruang: "perumahan", di: "kedai-budi", r: 1, teduh: "kedai-budi", ket: "menyeduh kopi pagi di Kedai Kopi Pak Budi",
              ucapan: ["Pagi! Kopi Robusta Bengkulu baru disangrai. Ngopi dulu sebelum mencangkul ladang!"]},
      siang: {ruang: "perumahan", di: "kedai-budi", r: 1, teduh: "kedai-budi", ket: "melayani Kedai Kopi Pak Budi",
              ucapan: ["Siang terik enaknya es kopi susu di teras kedai sambil lihat Lapangan Hijau Desa."]},
      sore:  {ruang: "perumahan", di: "kedai-budi", r: 1, teduh: "kedai-budi", ket: "ngobrol sore di Kedai Kopi Pak Budi",
              ucapan: ["Sore begini warga sering nongkrong di sini membahas proyek dan hasil panen."]},
      malam: {ruang: "perumahan", di: "kedai-budi", r: 1, teduh: "kedai-budi", ket: "jaga kedai kopi malam di Desa Warga",
              ucapan: ["Kopi malam sambil dengar suara jangkrik Desa Warga. Santai dulu, Nak."],
              setelah: {jam: 22, pulang: true, ruang: "perumahan"}}}},
    // Bu Mina: Kios Umpan & Kelapa di Pantai Panjang (pagi-sore)
    {nama: "Bu Mina", karakter: 11, jadwal: {
      pagi:  {ruang: "pantai", di: "kios-umpan", r: 1, teduh: "kios-umpan", ket: "jaga Kios Umpan Bu Mina di Pantai Panjang",
              ucapan: ["Pagi di Pantai Panjang! Angin lautnya segar sekali. Coba pungut kerang dan kelapa muda di sepanjang pasir!"]},
      siang: {ruang: "pantai", di: "kios-umpan", r: 1, teduh: "kios-umpan", ket: "jaga Kios Umpan Bu Mina di Pantai Panjang",
              ucapan: ["Siang begini kelapa muda pesisir laris manis. Jangan lupa mancing di Dermaga Panjang Utama!"]},
      sore:  {ruang: "pantai", di: "pelataran-pantai", r: 2, teduh: "kios-umpan", ket: "menikmati senja di Pantai Panjang",
              ucapan: ["Senja di Pantai Panjang selalu indah. Sebentar lagi lampu Mercusuar Surya mulai berputar!"]},
      malam: {ruang: "pantai", di: "api-unggun", r: 1, teduh: "kios-umpan", ket: "menghangatkan diri di api unggun Pantai Panjang",
              ucapan: ["Malam di pinggir pantai ditemani api unggun dan sorot mercusuar. Tenang sekali."],
              setelah: {jam: 22, pulang: true, ruang: "perumahan"}}}},
    // Bang Nelayan: TPI & Dermaga Pantai Panjang
    {nama: "Bang Nelayan", karakter: 3, jadwal: {
      pagi:  {ruang: "pantai", di: "tpi-pantai", r: 2, teduh: "tpi-pantai", ket: "menurunkan tangkapan di TPI Pantai Panjang",
              ucapan: ["Baru sandar dari melaut! Tangkapan pagi ini melimpah, Pak Ikan sudah ambil sebagian buat Pasar CodeIn."]},
      siang: {ruang: "pantai", di: "dermaga-utama", r: 1, teduh: "tpi-pantai", ket: "merapikan jaring di Dermaga Utama",
              ucapan: ["Berdiri di ujung dermaga ini menghadap ke laut, lalu tekan Mancing (E) buat melempar kail!"]},
      sore:  {ruang: "pantai", di: "tpi-pantai", r: 2, teduh: "tpi-pantai", ket: "menjaga Bengkel Joran & TPI",
              ucapan: ["Kalau malas balik ke Pasar, hasil tangkapanmu bisa langsung masuk Kotak Kirim Pantai sebelah sini."]},
      malam: {ruang: "pantai", di: "api-unggun", r: 1, teduh: "tpi-pantai", ket: "duduk santai di api unggun pantai",
              ucapan: ["Sorot Mercusuar Surya di timur sana membantu kapal kami pulang setiap malam."]}}},
    // Mas Rimba: Pemandu Konservasi Hutan Bengkulu
    {nama: "Mas Rimba", karakter: 6, jadwal: {
      pagi:  {ruang: "hutan", di: "pos-pemandu", r: 2, teduh: "saung-surya", ket: "menjaga Pos Pemandu Hutan Bengkulu",
              ucapan: ["Selamat pagi di Hutan Bengkulu! Ada 4 titik pungut alami di rimba ini dan Cagar Rafflesia di selatan."]},
      siang: {ruang: "hutan", di: "saung-surya", r: 2, teduh: "saung-surya", ket: "beristirahat di Saung Surya Hutan",
              ucapan: ["Kancil rimba sering terlihat di Sendang Kancil. Jangan lupa dokumentasikan Bunga Rafflesia yang sedang mekar!"]},
      sore:  {ruang: "hutan", di: "rafflesia", r: 2, teduh: "saung-surya", ket: "memantau Cagar Rafflesia Arnoldii",
              ucapan: ["Rafflesia Arnoldii itu flora dilindungi, jadi tidak dipetik. Cukup dokumentasikan untuk lencana dan insentif konservasi."]},
      malam: {ruang: "hutan", di: "saung-surya", r: 1, teduh: "saung-surya", ket: "berjaga malam di Saung Surya Hutan",
              ucapan: ["Malam cerah di Hutan Bengkulu dipenuhi kunang-kunang. Bukit Tambang di utara masih ditutup sementara."]}}},

    // ---------- Warga Kota & Kampung ----------
    {nama: "Bang Jo", karakter: 3, jadwal: {
      pagi:  {ruang: "kota", di: "depan-markas", r: 2, teduh: "teduh-warkop", ket: "di depan Markas CodeIn",
              ucapan: ["Pagi! Markas sudah buka. Mau daftar hosting atau baliho? Kak Rani jaga di meja resepsionis."]},
      siang: {ruang: "kota", di: "depan-galeri-komunitas", r: 2, teduh: "depan-galeri-komunitas", ket: "di depan Galeri Komunitas",
              ucapan: ["Galeri Komunitas penuh foto kegiatan CodeIn, masuk saja!"]},
      sore:  {ruang: "kota", di: "depan-arcade", r: 2, teduh: "depan-arcade", ket: "di depan Game Center CodeIn",
              ucapan: ["Sore begini seru mampir Game Center main Ular Piksel atau Burung Engine bareng Mas Raka!"]},
      malam: {pulang: true, ruang: "perumahan"}}},
    {nama: "Dika", karakter: 6, jadwal: {
      pagi:  {ruang: "kota", di: "taman-baliho", r: 1, teduh: "depan-papan", ket: "duduk di taman baliho",
              ucapan: ["Pagi! Peregangan dulu sambil baca baliho karya anggota CodeIn."]},
      siang: {ruang: "kota", di: "depan-toko", r: 2, teduh: "depan-toko", ket: "di depan Toko Mbak Tika",
              ucapan: ["Aku lagi nabung koin buat beli sofa dan upgrade Penyiram Tembaga di Toko Alat."]},
      sore:  {ruang: "kota", di: "depan-menara", r: 2, teduh: "halte", ket: "di alun-alun, dekat Menara Jam Server",
              ucapan: ["Lampu Menara Jam itu hijau kalau server CodeIn sehat. Tekan Enter untuk ngobrol sama warga lain!"]},
      malam: {pulang: true, ruang: "perumahan"}}},
    {nama: "Pak Harun", karakter: 10, jadwal: {
      pagi:  {ruang: "kota", di: "pos-timur", r: 1, teduh: "pos-timur", ket: "di pos Gerbang Timur menuju Desa Warga",
              ucapan: ["Pagi! Jalan ke timur ini langsung menuju Desa Warga, 24 kavling rumah dan dua zona ladang bebas."]},
      siang: {ruang: "kota", di: "pos-timur", r: 1, teduh: "pos-timur", ket: "di pos Gerbang Timur",
              ucapan: ["Gerbang Barat ke Hutan Bengkulu, Gerbang Selatan ke Pantai Panjang, Gerbang Timur ke Desa Warga!"]},
      sore:  {ruang: "kota", di: "pos-timur", r: 1, teduh: "pos-timur", ket: "di pos Gerbang Timur",
              ucapan: ["Sebentar lagi giliran jaga malam. Tenang, jalanan kota terang oleh lentera."]},
      malam: {ruang: "kota", di: "pos-timur", r: 1, teduh: "pos-timur", ket: "berjaga malam di Gerbang Timur",
              ucapan: ["Malam begini aku jaga gerbang. Kalau hujan, warga yang di luar berteduh di gazebo atau halte."]}}},
    {nama: "Nek Ijah", karakter: 11, jadwal: {
      pagi:  {ruang: "perumahan", rute: ["lapangan-desa", "warung-sari"], laju: 16, teduh: "koperasi-tani", ket: "jalan pagi di Desa Warga",
              ucapan: ["Pagi, Nak. Nenek jalan pagi keliling Desa Warga dulu. Udaranya sejuk sekali."]},
      siang: {ruang: "kota", di: "gazebo", r: 1, teduh: "teduh-gazebo", ket: "istirahat di gazebo dekat toko",
              ucapan: ["Nenek istirahat dulu di gazebo. Adem di sini."]},
      sore:  {ruang: "kota", di: "tepi-sungai", r: 1, teduh: "teduh-gazebo", ket: "menikmati angin di Dermaga Lomba Jumat",
              ucapan: ["Sore begini Nenek suka lihat air sungai mengalir. Coba mancing dari dermaga itu, Nak!"]},
      malam: {pulang: true, ruang: "perumahan"}}},
    {nama: "Rafi", karakter: 8, jadwal: {
      pagi:  {ruang: "kota", di: "depan-news", r: 2, teduh: "teduh-news", ket: "di depan CodeIn News",
              ucapan: ["Pagi! Buku Harian pagi terbit jam 06.45. Masuk saja ke CodeIn News, gratis kok."]},
      siang: {ruang: "kota", rute: ["patung-1", "patung-2", "patung-3", "patung-4"], laju: 38, teduh: "halte", ket: "lari keliling alun-alun",
              ucapan: ["Aku lagi lomba lari keliling alun-alun sama Lia!"]},
      sore:  {ruang: "perumahan", di: "lapangan-desa", r: 2, teduh: "koperasi-tani", ket: "main di Lapangan Hijau Desa",
              ucapan: ["Sore-sore paling seru main bola dan badminton di Lapangan Hijau Desa Warga!"]},
      malam: {pulang: true, ruang: "perumahan"}}},
    {nama: "Lia", karakter: 5, jadwal: {
      pagi:  {ruang: "kota", di: "depan-news-timur", r: 2, teduh: "taman-kolam", ket: "di taman dekat CodeIn News",
              ucapan: ["Pagi! Delman dan sepeda lewat jalan utama, tapi mereka ramah dan selalu berhenti untuk pejalan kaki."]},
      siang: {ruang: "kota", di: "depan-galeri", r: 2, teduh: "depan-galeri", ket: "di depan Galeri Showcase",
              ucapan: ["Aku suka lihat proyek keren anggota di Galeri Showcase dan baliho kota."]},
      sore:  {ruang: "perumahan", di: "koperasi-tani", r: 2, teduh: "lumbung-tani", ket: "main sore di Desa Warga",
              ucapan: ["Desa Warga sekarang luas banget! Habis main mau jajan di Warung Bu Sari."]},
      malam: {pulang: true, ruang: "perumahan"}}},
    {nama: "Om Budi", karakter: 4, jadwal: {
      pagi:  {ruang: "perumahan", rute: ["koperasi-tani", "lumbung-tani"], laju: 20, teduh: "lumbung-tani", ket: "jalan pagi di Desa Warga",
              ucapan: ["Pagi! Jalan kaki dari Koperasi Tani ke Lumbung Tani biar badan bugar."]},
      siang: {ruang: "kota", di: "depan-aetheria", r: 1, teduh: "depan-aetheria", ket: "di depan Aetheria Observatory",
              ucapan: ["Rumah proyek unggulan ada di sini. Daftar hosting gratis lewat Kak Rani di Markas!"]},
      sore:  {ruang: "hutan", di: "curup-kembar", r: 2, teduh: "pos-pemandu", ket: "mancing di Laguna Curup Kembar Hutan Bengkulu",
              ucapan: ["Air sungai Hutan Bengkulu jernih banget! Kalau hujan, ikan baung dan mungkus sering muncul di sini."]},
      malam: {ruang: "kota", rute: ["cincin-1", "cincin-2", "cincin-3", "cincin-4"], laju: 18, teduh: "halte", ket: "jalan santai di bawah lentera alun-alun",
              ucapan: ["Malam-malam jalan santai di bawah lentera Alun-alun. Kunang-kunangnya cantik sekali!"],
              setelah: {jam: 22, pulang: true, ruang: "perumahan"}}}},

    // ---------- Penjaga Gedung Tetap (Non-Hati / Utilitas) ----------
    {nama: "Kak Rani", karakter: 7, ruang: "markas", di: [16, 8], hadap: "bawah", peran: "resepsionis", ket: "di meja resepsionis Markas CodeIn",
     salam: {pagi: "Selamat pagi, selamat datang di Markas CodeIn!", siang: "Selamat siang, selamat datang di Markas CodeIn!",
             sore: "Selamat sore, selamat datang di Markas CodeIn!", malam: "Malam-malam mampir? Markas tetap buka, aku piket malam."}},
    {nama: "Kak Mita", karakter: 1, ruang: "galeri", di: [2, 9], hadap: "bawah", buka: "galeri", ket: "di Galeri Showcase"},
    {nama: "Kak Nadya", karakter: 5, ruang: "gi", di: [8, 11], hadap: "bawah", peran: "gi_pengurus", ket: "menjaga meja edukasi di Galeri Investasi GI FT",
     salam: {pagi: "Selamat pagi! Selamat datang di Galeri Investasi GI FT.",
             siang: "Selamat siang! Selamat datang di Galeri Investasi GI FT.",
             sore: "Selamat sore! Selamat datang di Galeri Investasi GI FT.",
             malam: "Selamat malam! Galeri Investasi GI FT tetap terbuka untuk belajar literasi pasar modal."}},
    {nama: "Mas Raka", karakter: 8, ruang: "arcade", di: [15, 5], hadap: "bawah", peran: "arcade", ket: "menjaga meja tiket di Game Center CodeIn"},

    // ---------- 9 Pedagang Pasar CodeIn + 3 Pembeli + Mas Bakso ----------
    ...[["Pak Buah", 4, "lapak-buah", ["Jeruk manis, pisang, mangga. Mau dicicip dulu?", "Kalau beli sekilo, kukasih bonus satu."]],
        ["Mbak Kain", 5, "lapak-kain", ["Kain batik besurek, khas Bengkulu. Motifnya kaligrafi.", "Cocok buat seragam komunitas, lho."]],
        ["Nek Jamu", 11, "lapak-jamu", ["Jamu kunyit asam, beras kencur. Biar kuat ngoding sampai malam.", "Sudah empat puluh tahun Nenek jualan jamu di sini."]],
        ["Bu Kue", 1, "lapak-kue", ["Kue lapis, klepon, onde-onde. Masih hangat!", "Pesanan untuk acara Markas juga bisa."]],
        ["Pak Mainan", 2, "lapak-mainan", ["Gasing, layangan, kelereng. Mainan zaman dulu, sekarang dicari lagi.", "Rafi tadi beli layangan, katanya buat lomba."]],
        ["Pak Kelapa", 10, "lapak-kelapa", ["Es kelapa muda, segar buat siang bolong.", "Kelapanya dari pesisir Pantai Panjang dan Rejang Lebong."]],
        ["Pak Tahu", 0, "lapak-tahu", ["Tahu dan tempe goreng, baru diangkat. Masih kriuk!", "Tempenya bikinan sendiri, kedelainya pilihan."]],
        ["Bu Rempah", 9, "lapak-rempah", ["Kunyit, jahe, lengkuas, kayu manis. Mau masak apa hari ini?", "Rempah Bengkulu terkenal sampai luar negeri, lho."]],
        ["Mbak Bunga", 7, "lapak-bunga", ["Bunga melati dan mawar, buat hiasan rumah di Desa Warga.", "Rumah baru? Kasih bunga di teras biar segar."]]]
      .map(([nama, karakter, di, ucapan]) => {
        const buka = {ruang: "kota", di, r: 0, hadap: "bawah", ket: "berjualan di Pasar CodeIn", ucapan};
        return {nama, karakter, pedagang: true, angkat: 6, jadwal: {pagi: buka, siang: buka, sore: buka, malam: {pulang: true, ruang: "perumahan"}}};
      }),
    ...[["Bu Ani", 7, ["pasar-1", "pasar-5", "pasar-2", "pasar-3", "pasar-6", "pasar-4"], "teduh-gazebo", "Belanja buat masak siang. Sayur di Bu Sayur paling segar."],
        ["Pak Udin", 0, ["pasar-2", "pasar-1", "pasar-4", "pasar-6", "pasar-3"], "depan-toko-alat", "Cari kelapa muda buat istri. Enak banget kalau lagi Kemarau."],
        ["Tante Rosa", 5, ["pasar-5", "pasar-4", "pasar-3", "pasar-1", "pasar-6"], "depan-galeri-komunitas", "Mau beli kain besurek buat arisan di Balai Desa!"]]
      .map(([nama, karakter, rute, teduh, kata]) => {
        const j = {ruang: "kota", rute, laju: 22, teduh, ket: "berbelanja di Pasar CodeIn", ucapan: [kata]};
        return {nama, karakter, pedagang: true, jadwal: {pagi: j, siang: j, sore: j, malam: {pulang: true, ruang: "perumahan"}}};
      }),
    {nama: "Mas Bakso", karakter: 3, jadwal: {
      pagi:  {ruang: "kota", di: "gerobak-bakso", r: 0, ket: "menyiapkan gerobak bakso di Pasar CodeIn",
              ucapan: ["Pagi! Kuahnya baru dimasak, siang nanti baru siap."]},
      siang: {ruang: "kota", di: "gerobak-bakso", r: 1, ket: "jualan bakso di Pasar CodeIn",
              ucapan: ["Bakso, bakso! Satu mangkuk buat yang lagi ngoding?", "Pelanggan setiaku Eko dari CodeIn News."]},
      sore:  {ruang: "kota", di: "gerobak-bakso", r: 1, ket: "jualan bakso di Pasar CodeIn",
              ucapan: ["Sore ramai, banyak yang pulang dari Markas dan Game Center.", "Yang lagi ramai di videotron: {kabar}"]},
      malam: {ruang: "kota", di: "gerobak-bakso", r: 0, ket: "masih jualan bakso di Pasar CodeIn",
              ucapan: ["Bakso malam paling enak ditemani angin alun-alun dan kunang-kunang."]}}},

    // ---------- Warga keliling (Des 2026): pejalan kaki di keempat peta luar supaya kota terasa hidup ----------
    // Rute = urutan titik "tempat" di peta; warga berjalan dari titik ke titik, berhenti sebentar, lalu lanjut.
    {nama: "Andi", karakter: 0, jadwal: {
      pagi:  {ruang: "kota", rute: ["cincin-1", "cincin-2", "cincin-3", "cincin-4"], laju: 40, teduh: "halte", ket: "jogging pagi keliling Alun-alun",
              ucapan: ["Pagi! Tiga putaran Alun-alun dulu baru ngoding. Badan sehat, kode juga rapi.", "Air mancur Alun-alun paling segar dilihat pagi begini."]},
      siang: {ruang: "kota", rute: ["depan-warkop", "pasar-2", "depan-toko"], laju: 26, teduh: "teduh-warkop", ket: "cari makan siang di Pasar CodeIn",
              ucapan: ["Lagi cari makan siang. Bakso atau nasi di Warkop, ya?", "Yang lagi ramai di videotron: {kabar}"]},
      sore:  {ruang: "perumahan", rute: ["lapangan-desa", "balai-desa", "kedai-budi"], laju: 24, teduh: "kedai-budi", ket: "jalan sore di Desa Warga",
              ucapan: ["Sore di Desa Warga paling enak. Habis ini ngopi di Kedai Pak Budi."]},
      malam: {ruang: "perumahan", di: "kedai-budi", r: 2, teduh: "kedai-budi", ket: "nongkrong malam di Kedai Kopi Pak Budi",
              ucapan: ["Kopi malam Pak Budi juara. Besok jogging lagi, deh."], setelah: {jam: 22, pulang: true, ruang: "perumahan"}}}},
    {nama: "Sinta", karakter: 7, jadwal: {
      pagi:  {ruang: "kota", rute: ["pasar-1", "lapak-buah", "pasar-4", "lapak-bunga"], laju: 20, teduh: "teduh-warkop", ket: "belanja pagi di Pasar CodeIn",
              ucapan: ["Pagi-pagi pasar masih segar. Aku beli buah buat bekal ngoding."]},
      siang: {ruang: "kota", rute: ["depan-galeri", "depan-galeri-komunitas", "depan-gi"], laju: 22, teduh: "depan-galeri-komunitas", ket: "keliling galeri di Pusat Kota",
              ucapan: ["Karya di Galeri Showcase makin keren. Kamu sudah pajang proyekmu?", "Galeri Investasi GI FT baru buka, coba mampir!"]},
      sore:  {ruang: "kota", rute: ["taman-kolam", "tepi-sungai", "depan-warkop"], laju: 20, teduh: "teduh-gazebo", ket: "jalan sore di tepi sungai",
              ucapan: ["Sore begini sungainya berkilau. Pas buat cari ide."]},
      malam: {ruang: "kota", di: "alun-alun", r: 3, teduh: "teduh-gazebo", ket: "menikmati malam di Alun-alun",
              ucapan: ["Malam di Alun-alun, lampunya hangat. Betah lama-lama di sini."], setelah: {jam: 21, pulang: true, ruang: "perumahan"}}}},
    {nama: "Pak Rudi", karakter: 10, jadwal: {
      pagi:  {ruang: "kota", rute: ["depan-news", "depan-papan", "depan-markas", "depan-videotron"], laju: 18, teduh: "teduh-news", ket: "baca kabar pagi keliling kota",
              ucapan: ["Pagi, Nak. Bapak selalu baca Buku Harian CodeIn News sebelum jalan pagi.", "Pengumuman terbaru: {pengumuman}"]},
      siang: {ruang: "kota", di: "gazebo", r: 2, teduh: "teduh-gazebo", ket: "istirahat siang di gazebo",
              ucapan: ["Siang terik, Bapak ngadem dulu di gazebo."]},
      sore:  {ruang: "kota", rute: ["depan-menara", "alun-alun", "dekat-patung"], laju: 18, teduh: "halte", ket: "jalan sore di Alun-alun",
              ucapan: ["Lampu Menara Jam hijau, artinya server CodeIn sehat. Syukurlah."]},
      malam: {pulang: true, ruang: "perumahan"}}},
    {nama: "Reza", karakter: 8, jadwal: {
      pagi:  {ruang: "kota", rute: ["taman-lapangan", "taman-baliho", "taman-kolam"], laju: 36, teduh: "depan-papan", ket: "main kejar-kejaran di taman",
              ucapan: ["Kejar aku kalau bisa! Hehe.", "Kakak sudah coba Ular Piksel di Game Center? Rekorku belum ada yang kalahkan!"]},
      siang: {ruang: "kota", rute: ["depan-arcade", "alun-alun", "depan-arcade", "depan-toko"], laju: 34, teduh: "depan-arcade", ket: "bolak-balik ke Game Center",
              ucapan: ["Koin arcade-ku tinggal sedikit, harus mancing dulu nih."]},
      sore:  {ruang: "perumahan", rute: ["lapangan-desa", "danau-teratai", "lapangan-desa"], laju: 34, teduh: "koperasi-tani", ket: "main bola di Lapangan Desa",
              ucapan: ["Ayo main bola! Kurang satu orang nih."]},
      malam: {ruang: "perumahan", rute: ["lapangan-desa", "balai-desa", "warung-sari"], laju: 30, teduh: "balai-desa", ket: "main petak umpet di Desa Warga",
              ucapan: ["Ssst, aku lagi sembunyi! Jangan bilang-bilang, ya."], setelah: {jam: 21, pulang: true, ruang: "perumahan"}}}},
    {nama: "Kak Nanda", karakter: 9, jadwal: {
      pagi:  {ruang: "kota", rute: ["depan-aetheria", "trotoar-utara-1", "depan-menara", "trotoar-utara-2"], laju: 22, teduh: "halte", ket: "jalan pagi di teras atas",
              ucapan: ["Dari teras atas, kota kelihatan lengkap sampai Pasar CodeIn. Cantik banget."]},
      siang: {ruang: "kota", rute: ["depan-markas", "depan-news-timur", "depan-galeri"], laju: 24, teduh: "teduh-news", ket: "antar berkas ke Markas & Redaksi",
              ucapan: ["Lagi antar berkas proyek ke Markas. Kak Rani di resepsionis lagi sibuk banget."]},
      sore:  {ruang: "pantai", rute: ["pelataran-pantai", "piknik-cemara", "api-unggun"], laju: 22, teduh: "kios-umpan", ket: "menikmati sore di Pantai Panjang",
              ucapan: ["Senja di Pantai Panjang wajib dilihat minimal sekali seminggu!"]},
      malam: {ruang: "pantai", di: "api-unggun", r: 2, teduh: "kios-umpan", ket: "duduk di api unggun pantai",
              ucapan: ["Hangat di dekat api unggun. Dengar ombaknya, deh."], setelah: {jam: 21, pulang: true, ruang: "perumahan"}}}},
    {nama: "Pak Joko", karakter: 2, jadwal: {
      pagi:  {ruang: "perumahan", rute: ["ladang-utara", "lumbung-tani", "ladang-selatan"], laju: 18, teduh: "lumbung-tani", ket: "keliling ladang Desa Warga",
              ucapan: ["Pagi! Cek ladang dulu. Kalau dua hari tidak disiram, tanaman mulai layu, lho.", "Hujan dari langit Bengkulu juga dihitung menyiram. Enak, kan?"]},
      siang: {ruang: "perumahan", rute: ["koperasi-tani", "lumbung-tani"], laju: 18, teduh: "koperasi-tani", ket: "setor panen ke Koperasi Tani",
              ucapan: ["Hasil panen bisa dijual ke Bu Sayur di Pasar CodeIn, atau taruh di Kotak Kirim."]},
      sore:  {ruang: "perumahan", rute: ["ladang-selatan", "danau-teratai"], laju: 18, teduh: "lumbung-tani", ket: "menyiram ladang sore",
              ucapan: ["Sore enaknya menyiram. Airnya tidak cepat menguap."]},
      malam: {ruang: "perumahan", di: "balai-desa", r: 2, teduh: "balai-desa", ket: "ngobrol malam di Balai Desa",
              ucapan: ["Malam begini warga suka kumpul di Balai Desa, cerita soal panen."], setelah: {jam: 21, pulang: true, ruang: "perumahan"}}}},
    {nama: "Bu Rina", karakter: 7, jadwal: {
      pagi:  {ruang: "perumahan", rute: ["warung-sari", "balai-desa", "kedai-budi"], laju: 16, teduh: "warung-sari", ket: "belanja pagi di Desa Warga",
              ucapan: ["Pagi, Nak. Ibu mau beli lontong di Warung Bu Sari dulu."]},
      siang: {ruang: "perumahan", di: "danau-teratai", r: 2, teduh: "balai-desa", ket: "duduk di tepi Danau Teratai",
              ucapan: ["Danau Teratai tenang sekali siang begini. Ikannya sering muncul, coba mancing!"]},
      sore:  {ruang: "kota", rute: ["pasar-3", "lapak-sayur", "pasar-6"], laju: 16, teduh: "teduh-warkop", ket: "belanja sore di Pasar CodeIn",
              ucapan: ["Sayur di lapak Bu Sayur paling segar se-Bengkulu."]},
      malam: {ruang: "perumahan", di: "warung-sari", r: 1, teduh: "warung-sari", ket: "beli gorengan malam di Warung Bu Sari",
              ucapan: ["Gorengan malam Bu Sari masih hangat, lho."], setelah: {jam: 20, pulang: true, ruang: "perumahan"}}}},
    {nama: "Dimas", karakter: 5, jadwal: {
      pagi:  {ruang: "hutan", rute: ["pos-pemandu", "saung-surya", "gardu-pandang"], laju: 24, teduh: "saung-surya", ket: "mendaki pagi di Hutan Bengkulu",
              ucapan: ["Pagi! Dari Gardu Pandang kelihatan seluruh rimba. Jangan lupa bawa minum."]},
      siang: {ruang: "hutan", rute: ["curup-kembar", "beringin-purba", "pos-pemandu"], laju: 22, teduh: "saung-surya", ket: "menjelajah Curup Kembar",
              ucapan: ["Curup Kembar deras banget hari ini. Laguna di bawahnya bagus buat mancing."]},
      sore:  {ruang: "kota", rute: ["depan-warkop", "alun-alun", "depan-arcade"], laju: 24, teduh: "teduh-warkop", ket: "pulang dari hutan lewat Pusat Kota",
              ucapan: ["Baru turun dari Hutan Bengkulu. Kakiku pegal, ngopi dulu di Warkop!"]},
      malam: {pulang: true, ruang: "perumahan"}}},
    {nama: "Mbak Laras", karakter: 5, jadwal: {
      pagi:  {ruang: "hutan", rute: ["rafflesia", "lembah-jamur", "sendang-kancil"], laju: 18, teduh: "saung-surya", ket: "meneliti flora Hutan Bengkulu",
              ucapan: ["Aku lagi mencatat jamur di Lembah Jamur. Jangan dipetik sembarangan, ya!"]},
      siang: {ruang: "hutan", rute: ["sendang-kancil", "rafflesia"], laju: 18, teduh: "saung-surya", ket: "mengamati kancil di Sendang Kancil",
              ucapan: ["Kancil itu pemalu. Jalan pelan-pelan kalau mau lihat dari dekat."]},
      sore:  {ruang: "hutan", rute: ["beringin-purba", "pos-pemandu"], laju: 18, teduh: "saung-surya", ket: "kembali ke Pos Pemandu",
              ucapan: ["Data hari ini cukup. Saatnya kembali ke Pos Pemandu."]},
      malam: {pulang: true, ruang: "perumahan"}}},
    {nama: "Bang Ucok", karakter: 1, jadwal: {
      pagi:  {ruang: "pantai", rute: ["dermaga-utama", "tpi-pantai", "pelataran-pantai"], laju: 22, teduh: "tpi-pantai", ket: "bantu nelayan di Pantai Panjang",
              ucapan: ["Pagi! Bantu angkat ikan dulu di TPI. Lumayan dapat ikan gratis."]},
      siang: {ruang: "pantai", rute: ["mercusuar", "piknik-cemara", "pelataran-pantai"], laju: 24, teduh: "kios-umpan", ket: "jalan-jalan di Pantai Panjang",
              ucapan: ["Mercusuar Surya di timur itu tenaga matahari, lho. Keren, kan?"]},
      sore:  {ruang: "pantai", rute: ["dermaga-utama", "api-unggun", "toko-pancing"], laju: 22, teduh: "tpi-pantai", ket: "mancing sore di dermaga",
              ucapan: ["Sore begini ikan laut sering menyambar. Ayo lempar kail!"]},
      malam: {ruang: "pantai", di: "api-unggun", r: 2, teduh: "tpi-pantai", ket: "bakar ikan di api unggun",
              ucapan: ["Ikan bakar di api unggun, mantap! Mau coba?"], setelah: {jam: 22, pulang: true, ruang: "perumahan"}}}},
    {nama: "Nadia", karakter: 2, jadwal: {
      pagi:  {ruang: "pantai", rute: ["piknik-cemara", "pelataran-pantai", "kios-umpan"], laju: 20, teduh: "kios-umpan", ket: "piknik pagi di Pantai Panjang",
              ucapan: ["Piknik pagi di bawah cemara laut, adem sekali."]},
      siang: {ruang: "kota", rute: ["depan-toko", "depan-toko-alat", "depan-warkop"], laju: 22, teduh: "teduh-warkop", ket: "belanja ke Toko Mbak Tika",
              ucapan: ["Aku mau beli lampu lantai buat rumahku di Desa Warga.", "Pengumuman terbaru: {pengumuman}"]},
      sore:  {ruang: "kota", rute: ["alun-alun", "depan-galeri", "depan-videotron"], laju: 20, teduh: "teduh-gazebo", ket: "jalan sore di Pusat Kota",
              ucapan: ["Sore di Pusat Kota selalu ramai. Senang lihatnya."]},
      malam: {pulang: true, ruang: "perumahan"}}},
    {nama: "Om Hasan", karakter: 10, jadwal: {
      pagi:  {ruang: "kota", rute: ["kebun", "depan-toko-alat", "kebun"], laju: 16, teduh: "teduh-gazebo", ket: "merawat Kebun Kota",
              ucapan: ["Pagi! Kebun Kota ini milik bersama. Rawat baik-baik, ya."]},
      siang: {ruang: "kota", di: "kebun", r: 2, teduh: "teduh-gazebo", ket: "mencabut gulma di Kebun Kota",
              ucapan: ["Gulma tumbuh lagi kalau lahan tujuh hari tidak diurus. Rajin-rajin dicek."]},
      sore:  {ruang: "kota", rute: ["kebun", "taman-kolam", "tepi-sungai"], laju: 16, teduh: "teduh-gazebo", ket: "jalan sore dari Kebun Kota",
              ucapan: ["Habis berkebun, enaknya duduk di tepi kolam."]},
      malam: {pulang: true, ruang: "perumahan"}}},
  ],
};

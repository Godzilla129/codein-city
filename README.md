# CodeIn City (Dunia v4)

Kota kecil bergaya RPG piksel sebagai halaman depan komunitas CodeIn (`codeinhub.my.id`). Di **Dunia v4**, kota berkembang menjadi 4 area luas berkompas **Opsi A** (**Barat: Hutan Bengkulu**, **Tengah: Pusat Kota**, **Timur: Desa Warga / Perumahan**, **Selatan: Pantai Panjang**, ditambah pintu terkunci **Bukit Tambang** untuk tahap selanjutnya) dengan gaya pedesaan abad pertengahan yang berpadu teknologi, arsitektur **"Lukisan Dipanggang"** (*baked-painting* `512×512` lossless WebP streaming 1:1 terhadap mockup v4), bertani bebas ala *Harvest Moon* yang ramah ponsel (`390×844`), dunia hidup berjadwal WIB, dan **Game Center** dengan 3 mesin arcade `< 5 KB` per game.

Situs ini tetap 100% statis: hanya HTML, CSS, dan JavaScript vanilla (Phaser `3.90.0`), tanpa bundler dan tanpa proses build. Data dinamis diambil dari API CodeIn News (`news.codeinhub.my.id`, rilis backend **NewsAgent v44**), layanan ramai (WebSocket pengunjung & obrolan), dan Firebase Authentication (login Google).

## Fitur Dunia v4

- **4 Area Luas & Kompas Opsi A (`Lihat Peta` + Service Worker):**
  - **Pusat Kota (`kota`, `124×86`):** Alun-alun Menara Jam Server, Markas CodeIn, Galeri Showcase, Galeri Komunitas, Galeri Investasi GI FT, Kantor Redaksi CodeIn News, Pasar CodeIn, Kebun Kota (`K01–K12`), Dermaga Lomba Jumat, Toko Mbak Tika, **Toko Alat Mbak Dewi**, dan **Game Center CodeIn**.
  - **Hutan Bengkulu (`hutan`, `132×92`, Gerbang Barat):** Rimba tropis Bukit Barisan, Laguna Curup Kembar (mancing), Pulau Beringin Purba, Saung Surya, 4 titik pungut harian (cap `4/hari`), Cagar **Rafflesia Arnoldii** (konservasi mingguan `+25` koin & lencana `Penjelajah Rafflesia`), serta pintu terkunci **Bukit Tambang (Tahap 3)**.
  - **Pantai Panjang (`pantai`, `132×92`, Gerbang Selatan):** Pesisir luas berkapal nelayan, 3 dermaga pancing, Kios Umpan Bu Mina, Toko Pancing Pak Ikan, TPI & Kotak Kirim Pantai, 2 titik pungut pesisir (cap `3/hari`), dan **Mercusuar Surya** dengan sorot lampu berputar di malam hari.
  - **Desa Warga / Perumahan (`perumahan`, `152×106`, Gerbang Timur):** Pedesaan hijau berhutan & berdanau, Pendopo Balai Desa, Warung Bu Sari, Kedai Kopi Pak Budi, Lapangan Hijau Desa, **24 kavling rumah warga (`A01–A24`)** tersebar alami + 3 petak kebun teras & kotak surat buku tamu, Lumbung Tani & **Kandang Ayam**, serta dua **Zona Ladang Buka-Sendiri (Blok Utara & Selatan)**.
  - **Lihat Peta (`js/peta.js`) & Cache Offline (`sw.js`):** Peta Dunia + peta detail 4 area dengan 6 filter chip, zoom `1×/2×`, dan *fast travel* 2 ketuk lintas area (tanpa minimap pojok di layar HP `390×844`). Kepingan lukisan & `.tmj` di-*cache* otomatis oleh Service Worker (`0 KB` pada kunjungan ulang).
- **Dunia Hidup (NPC Lintas Area, Hati `0–3`, Satwa, & Cuaca Bengkulu):**
  - Jadwal harian WIB lintas-area (`06–11` Pagi, `11–15` Siang, `15–18` Sore, `18–06` Malam + sub-jendela malam awal): misalnya Pak Ikan pagi di Pantai Panjang lalu siang–malam di Pasar CodeIn; Om Budi sore memancing di Hutan Bengkulu; NPC ruang terbuka otomatis **berteduh** saat hujan Bengkulu turun.
  - Sistem persahabatan **Hati `0–3`** khusus 5 NPC Ekonomi/Desa (**Mbak Tika, Pak Ikan, Bu Sayur, Pak Darto, Mbak Dewi**) — sapa harian `+15`, hadiah harian suka/tidak suka (batas `2` hadiah/hari, tolak barang `tas_terkunci`), dan hadiah perabot kenang-kenangan permanen (*soulbound*) di Hati 3. Kak Rani, Eko/Tekno/Rina, dan Mas Raka tetap fokus pada utilitas & berita live.
  - **15 jenis satwa** (`hewan.png`, 0% AI CC0 + piksel internal) di keempat area luar: kucing, anjing, ayam (3 warna), katak, burung hutan, kupu-kupu, kancil pemalu, kepiting pantai, burung laut, serta ikan berenang khusus di ubin air.
- **Bertani Bebas, Lahan Rusak, `Titip Ladang`, Ternak Ayam, & `Kotak Kirim`:**
  - **Toko Alat Mbak Dewi (`toko_alat.tmj` + Rak 24 Jam):** 5 alat (**Cangkul, Penyiram, Sabit, Kapak, Palu**) dengan upgrade instan `Dasar → Tembaga → Perak` (perluasan jangkauan sentuh hingga `3×3` & kuota ladang `24 → 60 → 96 → 120` petak), bibit 2 musim tropis (**Kemarau / Hujan**, siklus 28 hari WIB), dan Pakan Ayam.
  - **Aturan Lahan Rusak (*Zero-Write-on-GET*):** tanah dicangkul kosong `3` hari → kembali rumput; tanaman tak disiram `2` hari → **layu** (masih bisa diselamatkan dengan disiram!), `4` hari → **mati** (bersihkan dengan Sabit); **hujan asli Bengkulu** otomatis terhitung menyiram; absen `7+` hari → gulma/ranting/batu liar tumbuh progresif (berbatas); petak terbengkalai `21+` hari → kembali jadi lahan bebas. **Koin, alat, isi tas, rumah, lencana, dan ayam TIDAK PERNAH hilang.**
  - **`Titip Ladang`:** bekukan seluruh kerusakan ladang hingga **7 hari/bulan kalender WIB** (anti-*toggle-abuse* & auto-expire tanpa cron).
  - **Ternak Ayam (Lumbung Tani):** hingga 2 ayam (`180` & `150` koin), pakan + elus harian → telur segar setelah 4 jam (`12` koin); ayam tidak pernah mati.
  - **`Kotak Kirim`:** jual 1 ketuk hasil panen, telur, ikan, & pungut → cair instan **90%** ke dompet + **10%** biaya kurir masuk **Kas Markas** (jual langsung di Pasar CodeIn tetap **100%**).
- **Game Center (`arcade.tmj`) — 3 Mini-Game Arcade `< 5 KB`:**
  - **Ular Piksel** (`4.6 KB`), **Burung Engine** (`3.8 KB`), dan **Tebak Output Kode** (`4.7 KB`), berjalan di `<canvas>` 2D vanilla dengan kontrol sentuh `>= 44×44 px` di luar area main, menjeda Phaser saat bermain, dan *teardown* bersih tanpa kebocoran memori.
  - Validasi anti-cheat sesi `start → finish` berbasis server, **cap gabungan `15` koin/hari WIB**, papan skor harian/mingguan, dan penukaran **Tiket Arcade** di meja Mas Raka untuk 4 perabot eksklusif permanen (*soulbound*).

## Fitur Klasik & Gelombang 1 (Tetap Utuh)

- **Warga dan tamu**: masuk kota memakai akun Google, dan anggota yang masuk jadi **warga**: nama wargamu unik, nama dan karakter tersimpan di akun (ikut ke perangkat lain). Tanpa login, pengunjung bisa **Intip kota**: berjalan-jalan dan melihat warga lain sebagai tamu, tetapi tidak bisa mengobrol, masuk rumah warga, mancing, berkebun, atau mendaftar acara. Login lewat Firebase Authentication; profil warga disimpan di server CodeIn News, yang juga memeriksa token loginnya. Email akun hanya terlihat oleh admin.
- **Perumahan CodeIn** (lewat Gerbang Selatan): desa yang sengaja tidak rapi, dengan satu jalan batu kali ke lapangan desa, jalan setapak tanah yang berkelok, hutan, danau, kolam taman, dan sawah. Ada 24 kavling Blok A yang tersebar acak untuk warga. Warga memilih kavling kosong, memilih satu dari enam model rumah, dan rumah starternya langsung berdiri dengan nama pemiliknya. Satu warga satu kavling. Siapa pun boleh bertamu; pengunjung yang berada di rumah yang sama saling terlihat. Tombol **Pulang ke rumahku** di menu Tempat, dan Pak Darto si satpam di gapura (keterangan perumahan, ganti model rumah).
- **Koin dan tas**: warga baru mendapat 50 koin dan perabot rumah starter. Tombol tas di bilah atas menampilkan koin, isi tas, dan juara mancing hari ini. Semua perubahan koin tercatat di server (admin bisa memberi koin sebagai hadiah lomba).
- **Mancing**: berdiri di tepi kolam Taman Kota, tepi sungai, atau danau Perumahan, menghadap ke air, lalu tekan Mancing. Tunggu umpan dimakan, tarik tepat waktu, lalu adu tarik (tekan saat jarum di zona hijau). Server yang memilih ikan dan waktunya; 40 tangkapan per hari. Ikan dijual ke Pak Ikan di Pasar CodeIn.
- **Kebun halaman**: tiap rumah warga punya 3 petak kebun di halaman depan. Beli bibit (kangkung, cabai, tomat, jagung, semangka), tanaman tumbuh menurut jam asli, panennya dijual ke Bu Sayur.
- **Lahan Kebun Kota dan Kas Markas**: Kebun Kota punya 12 lahan 2 x 2 petak. Warga membuka satu lahan seharga 100 koin, dan setiap menanam di lahan kota ada pajak tanam 10% dari harga jual panennya. Semua uang itu masuk **Kas Markas**, kas bersama warga yang saldo dan riwayatnya bisa dilihat siapa saja lewat peti kas di dalam Markas; pengurus memakainya untuk hadiah lomba. Lahan yang 7 hari tidak ditanami atau dipanen kembali ke kota supaya warga lain kebagian. Kebun di halaman rumah tetap bebas pajak.
- **Buku tamu rumah warga**: kotak surat di depan setiap rumah berpenghuni adalah buku tamunya. Warga yang bertamu boleh menulis satu salam singkat per hari (enam salam siap pakai atau tulis sendiri, maks. 80 huruf, tanpa tautan, kata kasar ditolak). Pemilik membaca dan boleh menghapus tulisan di bukunya, dan di Gerbang CodeIn disapa dengan jumlah tulisan baru dan tamu yang mampir. Menulis tidak memberi koin.
- **Tata rumah**: pemilik menata perabot di dalam rumahnya (tombol Tata rumah): pilih perabot dari tas, ketuk lantai untuk menaruh, ketuk perabot untuk memindahkan atau menyimpannya. Perabot baru dibeli di **Toko Mbak Tika** (26 perabot). Toko bisa dimasuki: Mbak Tika menjaga kasir, menjual perabot dan membeli kembali perabot yang tidak terpasang setengah harga. Kasur menempati dua baris lantai dan seluruhnya padat.
- **Desain rumah sendiri** (lewat Pak Darto): editor piksel 96 x 106 dengan garis bantu pintu dan dinding, atau impor PNG. Desain tampil di Perumahan setelah disetujui admin.
- **Gerbang CodeIn**: setiap kali `codeinhub.my.id` dibuka, pengunjung melihat sambutan berisi pratinjau kota (siang atau malam sesuai jam WIB), jumlah orang di kota saat itu, kemajuan memuat kota, acara CodeIn terdekat, dan foto kegiatan terbaru. Pilihannya **Masuk Kota** (wajib login Google; warga yang kembali cukup satu klik dan disapa kabar buku tamu rumahnya), **Intip kota** tanpa login, atau **Kenali CodeIn**.
- **Cuaca mengikuti Kota Bengkulu** (data Open-Meteo lewat server CodeIn News, diperbarui tiap 30 menit): cerah, berawan, mendung, berkabut, gerimis, hujan, atau badai petir. Di luar ruangan langit, bayangan awan, kabut, butiran hujan, dan cipratannya ikut berubah; warga berpayung saat hujan, lentera menyala saat mendung, kilat saat badai, dan suara rintik ikut tombol Musik. Saat Bengkulu hujan, ikan lebih rajin makan umpan.
- Layar judul: dua belas pilihan karakter (enam karakter Kenney dan enam dari paket CodeIn City Retro: pemuda berhoodie, mahasiswi, bocil bertopi, ibu warung, kakek bertongkat, nenek) dan nama panggilan dengan penyaring kata kasar.
- Jalan dengan WASD atau tombol panah. Di ponsel, sentuh layar lalu geser.
- Kota 112 x 80 petak bergaya abad pertengahan: jalan utama batu kali dengan gedung-gedung utama, **Taman Kota** dengan alun-alun berlantai lempeng batu, air mancur dan Patung Si Pemula, **Menara Jam Server** (jarumnya jam WIB asli, lampu jendelanya hijau kalau server CodeIn sehat dan kuning kalau ada gangguan), jalan setapak taman, kolam teratai, gazebo, dan lapangan badminton; **Kebun Kota** di barat; **sungai** di sisi timur yang bisa dipancing, dengan jembatan batu di jalan utama, jembatan kayu di jalan selatan, dan jembatan kecil di kampung; di seberang sungai **Galeri Komunitas**, **Galeri Investasi**, **Pasar CodeIn**, dan Toko Mbak Tika; Markas, Warkop, dan menara Aetheria di selatan taman; lalu kampung warga dengan jalan setapak tanah sampai Gerbang Selatan (ke Perumahan CodeIn).
- **Galeri Komunitas**: foto kegiatan CodeIn. Empat foto terbaru dipajang berbingkai di dinding, meja album membuka semua foto. Admin mengunggah foto dari halaman admin CodeIn News (bagian Galeri); server membuang data lokasi dan info kamera di dalam foto.
- **Logo CodeIn** di papan Markas, bendera Markas, meja resepsionis, bilah atas, gerbang, layar judul, ikon situs, dan gambar pratinjau tautan (`assets/logo/`).
- **Papan iklan LED CodeIn** di tepi taman sepanjang jalan utama, di pinggir lapangan badminton taman, dan di pinggir lapangan kampung, seperti papan sponsor di stadion: tulisan berjalan, logo berkedip, motto, dan sapuan warna, serempak di semua papan dan tetap menyala saat malam (`js/sponsor.js`).
- **Galeri Investasi** bersama GIBEI: gedungnya sudah berdiri dengan perancah dan spanduk "Segera".
- Gedung: Kantor Redaksi CodeIn News, Galeri Showcase, Galeri Komunitas, Markas CodeIn, dan Toko Mbak Tika (bisa dimasuki), Warkop CodeIn dan dua gedung lain (belum buka), Galeri Investasi (segera).
- **Pengunjung lain terlihat** di kota dan di dalam gedung, lengkap dengan nama. Jumlah orang tampil di bilah atas.
- **Obrolan**: tekan Enter (atau T), ketik, lalu Enter. Pesan muncul sebagai balon di atas kepala dan di daftar obrolan. Tidak ada riwayat yang disimpan.
- **Videotron** di sebelah CodeIn News: lima kabar yang sedang ramai dalam 24 jam, berganti tiap 6 detik.
- **Enam baliho** (empat di jalan utama, dua di taman selatan) berisi proyek anggota. Nomor baliho sama dengan nomor slot billboard di CodeIn News. Di dalam Galeri, keenamnya dipajang sebagai karya di dinding.
- Pengajuan baliho lewat Kak Rani di Markas. Admin memutuskan di halaman admin CodeIn News.
- **Papan Pengumuman** berupa papan gabus: tiga pengumuman teratas terbaca langsung dari jauh.
- Jadwal warga dan rute redaktur menyebut tempat dengan id titik `tempat` di peta (misalnya `depan-papan`, `lapak-sayur`), jadi tata letak kota bisa diubah tanpa menyunting koordinat di `js/config.js`.
- Warga yang bisa disapa: sepuluh punya rumah di kampung, ditambah Kak Rani si pemandu kota (bisa mengantar ke Galeri Komunitas, Menara Jam, Pasar, Markas, dan Perumahan) dan **Pasar CodeIn** di timur taman: sebelas lapak bertenda dalam tiga baris (sayur, buah, ikan, kain besurek, jamu, kue, mainan, kelapa muda, tahu-tempe, rempah, bunga) dengan pedagangnya, gerobak Mas Bakso, dan tiga pembeli yang berkeliling. Pasar buka pagi sampai sore; nama pedagang muncul saat didekati. Sore hari Rafi dan Lia main badminton di lapangan kampung. Warga kota punya jadwal pagi, siang, sore, dan malam (WIB): berjalan ke tempatnya lewat jalan batu dan setapak (menyeberang, tetapi tidak berjalan di lajur delman), jalan-jalan kecil di sekitarnya, dan malam hari sebagian besar pulang ke rumah.
- Markas CodeIn: Patung Pendiri dengan plakat, dan Kak Rani di meja resepsionis yang membacakan pengumuman terbaru.
- **Kantor Redaksi CodeIn News**: Eko (ekonomi), Tekno (teknologi), dan Rina (berita umum) bekerja sesuai kabar yang benar-benar masuk: mengetik di meja dengan layar menyala, ngopi di dapur saat sepi, tertidur saat malam, dan rapat bersama saat bagian penting sistem bermasalah. **Kalau bidangnya sepi lebih dari satu jam (siang hari), redakturnya keluar kantor dan keliling kota** lewat rutenya sendiri (videotron, taman kota, Pasar CodeIn, Galeri, Markas); kursinya di kantor kosong, dan dia bisa disapa di jalan. Sapa mereka untuk melihat kabar yang mereka olah dan membuka Buku Harian; terminal di dekat pintu membuka `news.codeinhub.my.id`.
- Warkop CodeIn sengaja dikunci sebagai tantangan untuk anggota yang mau ikut membangun kota.
- **Hosting proyek lewat Kak Rani**: semua pendaftaran (hosting proyek dan baliho) dilakukan di meja resepsionis Markas. Anggota mendaftar, admin menyetujui di CodeIn News, anggota mengunggah zip situsnya di `rumah.codeinhub.my.id` (wajib menyetujui [Aturan Rumah Proyek](https://rumah.codeinhub.my.id/aturan)), lalu situsnya tayang di `<nama>.codeinhub.my.id` dan tercantum di **Direktori Proyek**. Empat rumah di kota (dua gedung dan dua rumah kampung) adalah hadiah untuk proyek unggulan pilihan admin.
- Delman dan sepeda onthel masuk dan keluar lewat gerbang, dan berhenti kalau ada orang di depannya ("Kring kring!").
- Tombol **Tempat** untuk berpindah langsung ke depan gedung tanpa berjalan. Papan bisa diketuk atau diklik dari jauh.
- Siang dan malam mengikuti jam WIB, dengan lentera jalan yang menyala dan kunang-kunang di sela pepohonan saat malam (kunang-kunang bersembunyi saat hujan).
- **Gedung ikonik** bergaya kota abad pertengahan: balai Markas berangka kayu dengan papan `</>` dan bendera berkibar, Galeri berkubah, CodeIn News dengan menara radio, parabola, dan papan ticker LED yang berjalan, menara observatorium batu Aetheria, ruko Toko Mbak Tika bertenda, Warkop CodeIn, Galeri Komunitas beratap toska, balai batu Galeri Investasi berpapan ticker, Menara Jam Server, dan enam gaya rumah warga (angka kayu, batu, bata). Pohon digambar ulang bergaya game bertani; hutan di tepi kota tebalnya berubah-ubah, dengan pohon hijau, cemara, dan pohon gugur.
- **Musik latar** 16-bit: lagu kota siang, kota malam, di dalam gedung, dan galeri. Tombol musik di bilah atas mematikannya, dan pilihannya diingat di browser pengunjung. Musik baru diputar setelah pengunjung menekan sesuatu (aturan browser).
- Posisi terakhir diingat, sehingga pengunjung yang kembali dari CodeIn News muncul di depan gedungnya.

## Struktur berkas

| Berkas | Isi |
|---|---|
| `index.html` | Beranda `codeinhub.my.id`: peta 3D yang bercerita dari Bengkulu, UMB, sampai CodeIn, dengan laut dan kota kecil di sekelilingnya, satu gedung per layanan |
| `css/beranda.css`, `js/situs/maket.js`, `js/situs/beranda.js` | Tampilan beranda, penampil maketnya (WebGL2 langsung, tanpa pustaka), serta alur cerita dan data hidupnya dari CodeIn News |
| `ruang.html`, `js/situs/ruang.js` | Ruang Anggota: proyek, acara, dan kegiatan anggota setelah login (hanya membaca) |
| `rilis.html`, `js/situs/rilis.js`, `data/rilis.json` | Catatan rilis. **Tambahkan satu entri di `data/rilis.json` setiap ada yang tayang**; beranda ikut menampilkannya |
| `hosting.html`, `acara.html`, `galeri-investasi.html`, `proyek.html`, `css/situs.css`, `js/situs/` | Halaman dalam situs dan bagian bersamanya |
| `kota.html` | CodeIn City: kanvas, bilah atas, dialog, layar judul |
| `css/style.css` | Tampilan antarmuka |
| `js/config.js` | **Isi yang paling sering diubah**: teks gedung, papan pengumuman, papan Markas, daftar warga dan ucapannya |
| `js/profil.js` | Karakter dan nama pengunjung (disimpan di browser pengunjung), penyaring nama |
| `js/akun.js` | Akun warga: login Google (Firebase), profil warga di server CodeIn News, ajakan masuk untuk fitur khusus warga |
| `js/panel.js` | Dialog dan daftar tempat |
| `js/papan.js` | Papan HTML: baliho, videotron, Papan Pengumuman, papan Markas, dialog Galeri, dan formulir pengajuan baliho |
| `js/kendali.js` | Kendali sentuh |
| `js/kota.js` | Adegan (Phaser) untuk semua peta: pemain, pintu, masuk dan keluar gedung, patung, siang dan malam |
| `js/redaksi.js` | Kantor Redaksi: Eko, Tekno, dan Rina; keadaannya dihitung dari API publik CodeIn News, dialog tiap redaktur |
| `js/perumahan.js` | Perumahan CodeIn: rumah atau kavling kosong per kavling (data dari CodeIn News), menempati kavling, bertamu, pulang, satpam |
| `js/barang.js` | Ikon piksel barang di tas (ikan dan hasil kebun), digambar dari pola di berkas itu |
| `js/ekonomi.js` | Koin dan tas warga, jual hasil tangkapan dan panen ke pedagang pasar |
| `js/mancing.js` | Mancing: deteksi tepi air, joran dan pelampung, minigame tarik |
| `js/tata.js` | Isi rumah warga (perabot dari data) dan mode Tata rumah; aturan letak sama dengan `services/rumahku.py` di CodeIn News |
| `js/toko.js` | Toko Mbak Tika: kasir, beli perabot, jual perabot bekas |
| `js/kebun.js` | Kebun halaman: petak, tahap tumbuh, tanam, panen, cabut |
| `js/lahan.js` | Lahan Kebun Kota (buka lahan, pajak tanam, tanam, panen, lepas) dan dialog Kas Markas |
| `js/bukutamu.js` | Buku tamu rumah warga lewat kotak surat, catatan tamu yang mampir, ringkasan untuk gerbang |
| `js/desain.js` | Editor desain rumah dan gambar rumah berdesain di Perumahan |
| `js/rumah.js` | Hosting proyek anggota: formulir pendaftaran, Direktori Proyek, dan nama proyek unggulan di pintu rumahnya (data dari CodeIn News) |
| `js/warga.js` | Warga dan jadwal hariannya: pencarian jalur, jalan-jalan kecil, pulang ke rumah, ucapan per waktu |
| `js/lalulintas.js` | Delman dan sepeda yang mengikuti jalur di peta dan berhenti untuk pejalan kaki |
| `js/ramai.js` | Pengunjung lain dan obrolan (WebSocket ke layanan ramai) |
| `js/musik.js` | Musik latar: lagu menurut tempat dan waktu, tombol musik |
| `js/judul.js` | Layar judul |
| `js/masuk.js`, `js/masuk-mulai.js` | Layar masuk kota: peta 3D di beranda pecah jadi kotak, lalu kotanya menajam mengikuti kemajuan memuat dan terlepas kotak demi kotak. Dipakai beranda dan `/kota`; zoom dan warna jamnya juga dibaca `js/kota.js` supaya sambungannya pas |
| `js/gerbang.js` | Gerbang CodeIn: pratinjau kota, jumlah orang di kota, kemajuan memuat, acara terdekat, foto kegiatan, Masuk Kota (wajib login), Intip kota, Kenali CodeIn |
| `js/cuaca.js` | Cuaca Bengkulu: efek langit, awan, kabut, hujan, payung, kilat, suara rintik (`?cuaca=hujan` di localhost untuk mencoba) |
| `js/menara.js` | Menara Jam Server: jarum jam, lampu status server, dialog |
| `js/komunitas.js` | Galeri Komunitas: foto di bingkai dinding, album, dan foto besar |
| `js/sponsor.js` | Papan iklan LED CodeIn: animasi layar 60 x 9 piksel yang dipakai bersama semua papan |
| `js/lukisan.js` | Streaming kepingan "Lukisan Dipanggang" (`512×512` WebP lossless / PNG) dengan culling viewport & pembebasan tekstur |
| `js/peta.js` | Fitur **Lihat Peta** (Peta Dunia + 4 area, 6 filter chip, zoom `1×/2×`, fast travel 2 ketuk) |
| `js/sosial.js` | Persahabatan NPC (Hati `0–3`), siklus 2 musim tropis, titik pungut harian (Hutan/Pantai), & konservasi Rafflesia |
| `js/toko_alat.js` | UI Toko Alat Mbak Dewi & Rak 24 Jam (beli/upgrade instan 5 alat, bibit musiman, pakan ayam) |
| `js/ladang.js` | UI Bertani Bebas (Blok Utara & Selatan), penanda layu/rusak, `Titip Ladang`, Kandang Ayam, & `Kotak Kirim` |
| `js/kios.js` | Enam kios dan toko luar ruang: jual ikan dan panen, turnamen, rekor ikan, warta, bibit, dan Kotak Kirim |
| `js/arcade.js`, `js/arcade/{ular,burung,kode}.js` | Pengendali Game Center (jeda Phaser, sesi server, papan skor, meja tiket) + 3 mini-game `<canvas>` `< 5 KB` |
| `sw.js` | Service Worker cache-first untuk kepingan peta Dunia v4 (`/assets/dunia-v4/`) & `.tmj` |
| `assets/maket/` | Gambar maket: `dasar-*.webp` (seluruh dunia), `pagi/`, `sore/`, `malam/` (petak detail), `orang-*.webp`, `maket.json` |
| `tools/maket/` | Model 3D maketnya (Python dan Blender). Cara mengubah gedung ada di `tools/maket/BACA.md` |
| `tools/dunia-v4/` | Pipeline deterministik Python 3 + Pillow: `ekspor_dunia_v4.py`, `uji_diff_piksel.py`, `rakit_hewan_v4.py`, `buat_interior_v4.py` |
| `assets/dunia-v4/{kota,hutan,pantai,perumahan}/` | Kepingan `bawah/` & `atas/` lossless WebP + PNG fallback, `manifest.json`, `pratinjau.*`, serta `peta-dunia.*` |
| `assets/maps/{kota,hutan,pantai,perumahan,toko_alat,arcade}.tmj` | Peta Dunia v4 tipis (tabrakan, sifat tanah/air, objek pintu/padat/titik/rute) + interior Toko Alat & Game Center |
| `js/main.js` | Titik mulai & pendaftaran Service Worker |
| `assets/maps/kota.tmj` | Peta kota, dibuka dan diubah dengan Tiled (pintu `lahan-K01-0` .. `lahan-K12-3` = petak Lahan Kebun Kota) |
| `assets/pratinjau-kota.png`, `pratinjau-kota-malam.png` | Pratinjau alun-alun untuk Gerbang CodeIn (siang dan malam), dibuat dari kota dengan Playwright |
| `assets/maps/markas.tmj`, `galeri.tmj`, `redaksi.tmj`, `komunitas.tmj` | Peta ruangan Markas CodeIn, Galeri Showcase, Kantor Redaksi, dan Galeri Komunitas |
| `assets/maps/toko.tmj` | Dalam Toko Mbak Tika: ruang pamer perabot dan meja kasir |
| `assets/maps/perumahan.tmj`, `rumah.tmj` | Perumahan CodeIn (pintu `kav-A01` .. `kav-A24` menyimpan letak kavling) dan dalam rumah warga (satu peta untuk semua rumah) |
| `assets/tiles/urban-kenney.png` | Tileset dan karakter asli (Kenney, CC0); sumber untuk `tools/buat_gambar.py` |
| `assets/tiles/urban.png` | Tileset Kenney yang diwarnai ulang supaya serasi dengan palet kota 2.0 (dibuat `tools/buat_gambar.py`) |
| `assets/sprites/gedung.png`, `gedung.json` | Atlas gambar: gedung ikonik, Menara Jam, rumah warga, bendera, pohon, perabot ruangan, properti kota (sumur, gerobak bakso, pos ronda, kolam, beringin, palem), delman dan sepeda |
| `assets/sprites/orang.png` | Lembar karakter: 13 karakter, masing-masing 4 arah x 3 langkah |
| `assets/tiles/ruang.png` | Ubin buatan sendiri: lantai, dinding, dan tepi tembok gedung; rumput berbunga, jalan batu kali, lempeng alun-alun, setapak tanah, air bertepi pasir, sawah, jembatan, lentera |
| `assets/sprites/ikon-musik.png` | Ikon tombol musik |
| `assets/musik/*.mp3` | Musik latar (96 kbps) |
| `tools/buat_gambar.py` | Menyusun semua gambar di atas (jalankan sebelum `buat_peta.py`). Bagian-bagiannya: `kanvas.py` (palet kota 2.0, pewarnaan ulang tileset Kenney, dan alat gambar), `gambar_benda.py` (perabot, properti kota, pohon, delman dan sepeda, ubin), `gambar_orang.py` (karakter). Semuanya digambar piksel demi piksel, bentuknya mengacu ke paket CodeIn City Retro dan Top-Down Retro Interior |
| `vendor/phaser.min.js` | Phaser 3.90.0 (lisensi MIT) |
| `vendor/firebase-app-compat.js`, `firebase-auth-compat.js` | Firebase JavaScript SDK 13.2.0, versi compat, hanya bagian login (lisensi Apache 2.0) |
| `tools/buat_peta.py` | Pembuat semua peta (jalankan sesudah `buat_gambar.py`). Sampai versi ini peta masih sama persis dengan hasil skrip. Jangan dijalankan lagi setelah peta diubah di Tiled |

Berkas JavaScript kota dimuat berurutan dari `kota.html`, dan setiap berkas memakai isi berkas sebelumnya.

### Mengubah maket di beranda

Gedung, pohon, dan papan sirkuitnya dimodelkan di `tools/maket/` lalu dirender jadi gambar. Langkahnya ada di `tools/maket/BACA.md`. Peta CodeIn City tidak memengaruhi maket ini, tetapi kalau lukisan Pusat Kota berubah, jalankan `python tools/dunia-v4/buat_peta_mini.py` supaya layar masuknya ikut berubah.

## Menjalankan di komputer sendiri

```bash
python3 -m http.server 8090
```

Lalu buka `http://localhost:8090`. Halaman tidak bisa dibuka langsung dari berkas (`file://`) karena peta dimuat lewat HTTP.

Untuk mencoba suasana waktu tertentu, tambahkan `?jam=21` di akhir alamat.

Baliho dan videotron mengambil data dari `https://news.codeinhub.my.id`, dan server itu hanya menjawab halaman yang dibuka dari `https://codeinhub.my.id`. Saat dibuka dari `localhost`, papan akan bertulisan "belum bisa dimuat", dan kota berjalan tanpa pengunjung lain. Itu wajar.

Untuk menguji lengkap di komputer sendiri, jalankan dashboard NewsAgent dan layanan ramai di komputer yang sama, lalu buka:

```
http://localhost:8090/?api=http://127.0.0.1:8787&live=ws://127.0.0.1:8790
```

`?api=` dan `?live=` hanya berlaku di `localhost`. Kedua layanan perlu diberi izin untuk alamat uji: `CORS_ORIGINS=http://localhost:8090` di `.env` NewsAgent, dan `KOTA_ORIGINS=http://localhost:8090` saat menjalankan layanan ramai.

## Layanan ramai (pengunjung lain dan obrolan)

Kota ini statis, jadi posisi pengunjung dan obrolan lewat satu layanan kecil di server CodeIn (`kota_server.py`, Python + WebSocket). Kodenya sengaja tidak disimpan di repositori ini, karena semua isi repositori ini terbit ke internet.

- Alamatnya diatur di `KOTA.live` (`js/config.js`). Kalau dikosongkan atau layanannya mati, kota tetap jalan: pengunjung lain dan kolom obrolan tidak tampil.
- Layanan hanya meneruskan pesan antar pengunjung yang sedang membuka kota. Tidak ada database dan tidak ada riwayat obrolan.
- Yang dijaga di server: hanya menerima sambungan dari `https://codeinhub.my.id`, nama disaring ulang, obrolan dibatasi 120 huruf dan satu pesan tiap dua detik, kata jorok ditolak, pesan berlebihan dibuang.

## Mengubah isi teks

Buka `js/config.js`. Isi papan pengumuman ada di `panel.papan.daftar` (tiga yang teratas tampil di papan gabus), teks setiap gedung di `panel`, papan di dinding Markas di `info`, dan warga beserta jadwal dan ucapannya di `warga` (penjelasan formatnya ada di komentar di atas daftar itu). Teks plakat Patung Pendiri ada di `panel.pendiri`. Pembagian jam pagi, siang, sore, dan malam ada di `waktu`.

Untuk mencoba jadwal warga di jam tertentu, buka `?jam=8`, `?jam=12`, `?jam=16`, atau `?jam=21`.

Isi baliho tidak diubah di sini. Baliho diisi dari halaman admin CodeIn News (`/admin`): setujui pengajuan atau ubah slot, dan dalam dua menit baliho di kota ikut berubah.

## Mengubah peta dengan Tiled

1. Pasang [Tiled](https://www.mapeditor.org/) (gratis), lalu buka `assets/maps/kota.tmj`.
2. Layer ubin, dari bawah ke atas:
   - `tanah`, `jalan`, `bangunan`, `hiasan`: digambar di bawah karakter. Gedung ikonik, rumah warga, dan pohon hutan bukan ubin, tetapi objek di layer `benda`.
   - `atas`: digambar di atas karakter (pucuk pohon, kepala lampu).
   - `tabrakan`: tidak digambar di permainan. Setiap ubin di layer ini tidak bisa dilewati, apa pun gambarnya.
3. Layer objek:
   - `pintu`: kotak interaksi. Nama objek menjadi nama gedung. Properti: `id`, `aksi` (`pindah` untuk pindah ke alamat lain, `masuk` dan `keluar` untuk berganti peta, `panel` untuk membuka dialog), `tujuan` (alamat web untuk `pindah`, nama peta untuk `masuk` dan `keluar`, atau kunci dialog di `config.js`), `ke` (`id` pintu tempat muncul setelah `keluar`), `penghuni` (nama warga untuk rumah), serta `label_x` dan `label_y` (letak papan nama, dalam piksel).
   - `padat`: kotak tabrakan kecil di kaki benda (tiang lampu, batang pohon, kaki perabot, dinding gedung), jadi pengunjung bisa lewat di belakang lampu, pohon, perabot, dan atap rumah. Layer ubin `rintangan` (tidak digambar) menandai petak yang dihindari warga saat mencari jalan.
   - `benda`: titik dengan nama gambar dari atlas `gedung.json` (misalnya `gedung-markas`, `rumah-2`, `rumpun`). Letak titik = pojok kiri bawah gambar. Benda digambar berurutan menurut tepi bawahnya, jadi pengunjung bisa lewat di belakang pohon dan atap. Properti `bingkai` dan `laju` membuat gambar berganti (`bendera-0`, `bendera-1`, ...). Yang menghalangi hanya kakinya (layer `padat`).
   - `titik`: `ticker` (papan LED CodeIn News, properti `lebar` dan `tinggi`), `mulai` (tempat pengunjung baru muncul), `lampu` (cahaya saat malam), `patung`, dan `pancuran`.
   - `rute`: garis patah (polyline) jalur kendaraan, dari luar peta ke luar peta.
   - `papan`: kotak papan HTML. Nama objek `baliho`, `videotron`, `pengumuman`, atau `info`. Properti: `id`, `urutan` (nomor slot billboard untuk baliho, 1 sampai 6), dan `tiang` (panjang tiang di bawah papan, dalam piksel). Papan yang bisa dibaca dari dekat butuh pasangan kotak di layer `pintu` (zona baca di depannya) dengan `tanpa_label` = 1. Tiang papan di luar ruangan menghalangi lewat layer `padat`; papannya sendiri bisa dilewati di belakangnya.
4. Simpan tetap dalam format JSON (`.tmj`) dengan tileset tertanam (embedded).

### Menambah gedung baru

1. Gambar gedung di layer `bangunan`, lalu tutup tapaknya di layer `tabrakan`.
2. Buat kotak di layer `pintu` tepat di depan pintunya, lalu isi properti `id`, `aksi`, dan `tujuan`.
3. Untuk gedung berisi dialog, tambahkan isinya di `panel` pada `js/config.js` dengan kunci yang sama dengan `id`.
4. Untuk gedung yang bisa dimasuki, buat peta ruangannya (contoh: `markas.tmj`), daftarkan namanya di `PETA` pada `js/kota.js`, lalu pakai `aksi` = `masuk`.

## Menerbitkan

Situs diterbitkan lewat Cloudflare (Workers dengan aset statis) yang terhubung ke repositori ini. Setiap perubahan di cabang `main` terbit otomatis, tanpa proses build.

## Rencana

| Level | Isi | Status |
|---|---|---|
| 1 | Kota satu pemain, gedung, masuk ke CodeIn News | Selesai |
| 2 | Sapaan di CodeIn News dan tombol kembali ke kota | Selesai |
| 3 | Baliho, videotron, dan pengajuan baliho dari kota | Selesai |
| 4 | Kota diperluas, kampung warga, kendaraan, Markas dan Galeri bisa dimasuki | Selesai |
| 5 | Pengunjung lain terlihat dan obrolan | Selesai |
| 6 | Tahap 1: perbaikan dialog Tempat, obrolan, dan perpindahan; Patung Pendiri dan resepsionis; jadwal harian warga | Selesai |
| 7 | Tahap 2: rumah proyek anggota dengan hosting situs statis (unggah zip) | Selesai |
| - | Lahan kosong untuk rumah proyek berikutnya, akun anggota, poin | Rencana |
| 8 | Kantor Redaksi CodeIn News jadi ruangan piksel di dalam kota | Selesai |
| 9 | Login warga, Perumahan CodeIn, kunci rumah, pendaftaran acara | Selesai |
| 10 | Koin, mancing, kebun halaman, Toko Mbak Tika, tata rumah, desain rumah sendiri | Selesai |
| 11 | Kota 2.0: gerbang dan login wajib, cuaca Bengkulu, kota abad pertengahan, sungai, Menara Jam Server, Galeri Komunitas | Selesai |
| 12 | Gerbang baru dan Intip kota, buku tamu rumah warga, Lahan Kebun Kota, Kas Markas | Selesai |
| - | Galeri Investasi bersama GIBEI | Segera |
| - | Minigame desa | Rencana |
| - | Warkop CodeIn: dibuka bersama anggota yang mau ikut membangun | Menunggu kontributor |

## Lisensi aset (100% 0% AI)

- Karakter utama dan sebagian ubin: RPG Urban Pack karya [Kenney](https://kenney.nl), **CC0 1.0** (diwarnai ulang untuk CodeIn City). Lihat `assets/tiles/LISENSI-KENNEY.txt`.
- Ubin alam & pedesaan klasik: *Zelda-like Tilesets and Sprites* karya [ArMM1998](https://opengameart.org/content/zelda-like-tilesets-and-sprites) (OpenGameArt), **CC0 1.0**.
- NPC tambahan (`orang_tambahan.png`), satwa CC0 (`hewan.png`: Cat, CatBlack, Dog, Dog2, Chicken, Frog, Fish — *tidak memakai CatOrange/CatWhite*), dan sebagian SFX: [Ninja Adventure Asset Pack](https://pixel-boy.itch.io/ninja-adventure-asset-pack) karya Pixel-Boy & AAA, **CC0 1.0**.
- Efek suara UI, dialog, dan notifikasi (`assets/audio/sfx.*`): [blip8 sounds](https://sindriax.itch.io/blip8-sounds) karya sindriax, **CC0 1.0**.
- Ikon musik pada atlas UI (`ikon-ui.png`): [1-bit Pixel Icons](https://nikoichu.itch.io/pixel-icons) karya Nikoichu, **CC0 1.0**.
- Referensi gaya ikon retro arcade: [Bitcade](https://opengameart.org) / aset piksel kustom CodeIn, **CC0 1.0**.
- Lukisan Dunia v4 (`assets/dunia-v4/`), satwa tambahan (`burung`, `kupu-kupu`, `kancil`, `kepiting`, `burung-laut`), gedung ikonik, pohon, jembatan, lentera, delman, sepeda, ikon barang/cuaca/UI, baliho, lencana, dan 3 mini-game `<canvas>`: karya prosedural deterministik Python/Pillow & Canvas internal CodeIn City (**100% bebas aset AI / 0% AI**).
- Data cuaca: [Open-Meteo](https://open-meteo.com), **CC BY 4.0**.
- Musik: [High Quality 16-bit RPG Music](https://hydrogene.itch.io/high-quality-16-bit-music) karya Hydrogene, **CC0 1.0** (Lively City, Peaceful Village, East Town, Ancient Library), diubah ke MP3 96 kbps.
- Phaser `3.90.0`: lisensi **MIT**. Lihat `vendor/PHASER-LICENSE.md`.
- Firebase JS SDK `13.2.0` compat: lisensi **Apache 2.0**.

## Login warga (Firebase)

1. Firebase Console (akun Google pribadi pengurus) > project CodeIn City > Authentication > Sign-in method: hanya **Google** yang dinyalakan.
2. Authentication > Settings > Authorized domains: `codeinhub.my.id` (dan `localhost` untuk uji).
3. Project settings > Your apps > aplikasi web: salin `apiKey`, `authDomain`, `projectId`, `appId` ke `KOTA.firebase` di `js/config.js`.
   Nilai ini memang publik. Kosongkan `apiKey` untuk mematikan login; kota tetap jalan, hanya tanpa fitur warga.
4. Server CodeIn News butuh `FIREBASE_PROJECT_ID` (= `projectId`) di `~/newsagent/.env` untuk memeriksa token (dipasang oleh `pasang-v23.sh`).
5. `_headers` (CSP) sudah mengizinkan `apis.google.com`, `identitytoolkit.googleapis.com`, `securetoken.googleapis.com`, dan bingkai `codein-city.firebaseapp.com`.

# Laporan Misi 32 — Jalan Masuk Hosting CodeIn

- **Tanggal:** 16 Desember 2026
- **Branch repo kota (`D:\Pribadi\codein-city`):** `misi-32-jalan-masuk` (berangkat dari `main` `a8b939a`, tidak push ke `main`, tidak menyentuh produksi)
- **Salinan kerja server (`D:\Pribadi\SuperAI\newsagent\kode\newsagent\dashboard`):** bukan repo Git; diperbarui lokal tanpa menyentuh `.env`, `konfig.json`, atau produksi
- **Status Paket 4 (Log):** **DICORET / TIDAK DIKERJAKAN** (menunggu persetujuan Jull; VM tenant dan `D:\Pribadi\SuperAI\codein-hosting` tidak diubah sama sekali)
- **Kepatuhan Pasal 2 & Pasal 5:** Tidak ada persetujuan otomatis, tidak ada tombol kendali untuk anggota (mulai ulang, reset sandi, ekstrak zip, hapus, nonaktifkan), tidak ada perluasan konfigurasi paket Full, tidak ada sandi/kunci upload di panel anggota, dan jalur lama lewat Kak Rani + `Kota.keResepsionis()` tetap utuh.

---

## 1. Daftar File yang Diubah per Paket

### Paket 1 — Pintu masuk (commit `809b637`)
Hanya sisi kota, tidak ada perubahan server:
- `js/gerbang.js` — menambah tombol **Hosting proyek gratis** di popup gerbang sejajar **Masuk Kota** dan **Kenali CodeIn**; tamu diminta login Google dulu (warga baru diarahkan pilih nama lalu otomatis lanjut ke formulir hosting), warga langsung ke formulir.
- `js/panel.js` — menambah tombol **Hosting proyek** di panel utama (`Panel.tempat()`), dapat dibuka dari mana saja di kota tanpa berjalan ke Markas.
- `js/peta.js` — menambah tombol **Hosting proyek** di modal Peta (`PetaMini.buka()`).
- `js/rumah.js` — membuka pendaftaran langsung dari Direktori Proyek, rumah kosong, dan komputer proyek, sambil tetap menjaga jalur Kak Rani dan `Kota.keResepsionis()` tetap utuh.
- `js/config.js` — memperbarui kalimat pengumuman/rencana agar menyebut pintu masuk baru selain Kak Rani di Markas.

### Paket 2 — Formulir yang bisa dijawab orang awam (commit `5ad0f60` di repo kota + perubahan server)
Repo kota (`codein-city`):
- `js/rumah.js` — mengganti 3 pertanyaan teknis menjadi 1 pertanyaan berbahasa manusia (**Proyekmu bentuknya apa?** → `statis` / `full` / `belum-tahu`), pertanyaan bahasa dengan petunjuk nama file (`package.json`, `requirements.txt`, `artisan`, atau tidak yakin) khusus pilihan aplikasi berserver sendiri, menghapus pertanyaan database dari tampilan anggota (mengirim `sqlite` bawaan), dan mempertahankan `jadikanNama()` apa adanya.
- `js/config.js` — menambahkan blok `KOTA.panduanHosting` (format JSON ketat bertanda `PANDUAN_HOSTING_MULAI` / `PANDUAN_HOSTING_AKHIR`) sebagai satu sumber teks panduan bagi panel Proyekku dan pesan WhatsApp server.

Salinan kerja dashboard (`D:\Pribadi\SuperAI\newsagent\kode\newsagent\dashboard`):
- `dashboard/services/rumah.py` — `submit()` menerima `belum-tahu` dan menyimpannya apa adanya (tidak menebak `statis`/`full`), menerima `runtime="belum-tahu"` untuk `full` dengan default `db="sqlite"`, dan `approve()` mendukung penetapan `tipe`, `runtime`, `db` oleh admin (menolak persetujuan `belum-tahu` jika admin belum memilih tipe).
- `dashboard/routes/rumah.py` — menandai pengajuan `belum-tahu` (dan `full` dengan runtime belum yakin) secara mencolok di notifikasi Telegram, serta meneruskan `tipe`, `runtime`, dan `db` di `POST /admin/api/rumah/permintaan/<rid>/setujui`.
- `dashboard/admin_static/kelola.js` *(tambahan wajib antarmuka `/admin`, lihat Bagian 4)* — menampilkan peringatan `belum-tahu` dan pemilih jenis hosting, bahasa backend (`runtime`), database (`sqlite`/`mariadb`), serta paket server di kartu tugas `/admin` agar pengajuan `belum-tahu` benar-benar bisa disetujui dari UI `/admin`.

### Paket 3 — Halaman "Proyekku" (hanya baca) (commit `58c55ae` di repo kota + perubahan server)
Repo kota (`codein-city`):
- `js/proyekku.js` *(baru)* — panel baca-saja menampilkan daftar pengajuan & proyek warga (status jelas: *Menunggu ditinjau admin* / *Disetujui* / *Ditolak, alasan: …*), tautan alamat proyek & File Browser (`/__berkas`), panduan menetap dari `KOTA.panduanHosting`, ajakan masuk ramah tanpa login, nol tombol kendali anggota, dan nol sandi/kunci upload.
- `js/panel.js` — memuat `js/proyekku.js` secara dinamis same-origin (tanpa menyentuh `index.html`) dan menambahkan tombol **Proyekku** di panel utama (`Panel.tempat()`) serta modal Peta.

Salinan kerja dashboard (`D:\Pribadi\SuperAI\newsagent\kode\newsagent\dashboard`):
- `dashboard/routes/proyekku.py` *(baru)* — 2 endpoint **GET saja**, dijaga `warga.wajib_bernama()`: `GET /api/proyekku` dan `GET /api/proyekku/<nama>`, menangani `LayananMati` dengan HTTP `503` berbahasa manusia.
- `dashboard/services/rumah.py` — 1 helper kepemilikan tunggal `_proyek_milik_warga()` (dipakai kedua endpoint, mengembalikan `404` bukan `403` untuk proyek warga lain), memakai cache `tenant.status()` yang sudah ada (tanpa jalur SSH baru), serta `muat_panduan_hosting()` yang membaca teks `pesan_wa()` dan `pesan_wa_full()` langsung dari `js/config.js` tanpa duplikasi salinan.
- `dashboard/app.py` — mendaftarkan blueprint `proyekku`.

---

## 2. Bukti Uji Pasal 6

Seluruh uji dijalankan pada 16 Desember 2026 terhadap repo lokal `D:\Pribadi\codein-city` + aplikasi Flask `D:\Pribadi\SuperAI\newsagent\kode\newsagent\dashboard` memakai Chrome nyata via Playwright (`1280×800` desktop dan `360×740` HP) serta Flask test client. Selain itu, 15/15 uji regresi bawaan (`D:\Pribadi\SuperAI\newsagent\tests\test_v44_*.py`) tetap lulus (`Ran 15 tests — OK`).

### 2.1 Uji jalan masuk (warga baru dari gerbang tanpa menyusuri peta)

Urutan layar terverifikasi di Chrome:
1. **Gerbang `codeinhub.my.id`** — tombol **Hosting proyek gratis** tampil sejajar dengan **Masuk Kota** dan **Kenali CodeIn** (`docs/misi-32/01-gerbang-tombol-hosting.png`).
2. **Klik "Hosting proyek gratis" sebagai tamu** — diminta login Google terlebih dahulu; untuk warga baru (`perluNama: true`), langsung diarahkan ke layar pilih karakter dan nama panggilan (`docs/misi-32/02-warga-baru-pilih-nama.png`).
3. **Setelah isi nama (`WargaBaruUji`) dan klik "Mulai jelajah"** — langsung terbuka dialog **"Daftar hosting proyek"** dengan pertanyaan *"Proyekmu bentuknya apa?"* dan opsi *"Belum tahu / bingung"* tanpa menyusuri peta dan tanpa tahu letak Markas (`docs/misi-32/03-langsung-ke-formulir.png`).
4. **Dari dalam kota:** modal **Peta** menampilkan tombol `["Daftar", "Hosting proyek", "Proyekku", "Tutup"]`, dan **Panel Utama (`Panel.tempat()`)** menampilkan tombol `#btn-panel-hosting` dan `#btn-panel-proyekku` yang langsung membuka formulir / Proyekku dari mana saja.

![Layar 1: Gerbang dengan tombol Hosting proyek gratis](docs/misi-32/01-gerbang-tombol-hosting.png)
![Layar 2: Warga baru memilih nama panggilan](docs/misi-32/02-warga-baru-pilih-nama.png)
![Layar 3: Langsung masuk ke formulir pendaftaran hosting](docs/misi-32/03-langsung-ke-formulir.png)

### 2.2 Uji jalur lama (Kak Rani di Markas & `Kota.keResepsionis()`)

Terverifikasi di Chrome:
- Pemanggilan `Kota.keResepsionis()` tetap berfungsi identik: memindahkan pemain ke ruang `markas` tepat di depan meja resepsionis.
- Mendekati Kak Rani memunculkan tombol aksi `Sapa Kak Rani [E]`.
- Klik `#aksi` membuka dialog **`Kak Rani · Resepsionis`** dengan tombol lengkap `["Daftar hosting proyek", "Pasang baliho", "Direktori proyek", "Tur keliling kota", "Tutup"]`.
- Klik **"Daftar hosting proyek"** dari Kak Rani membuka formulir pendaftaran (`Daftar hosting proyek`) dengan normal.

### 2.3 Uji "belum tahu" (submit → DB → Telegram → `/admin` → disetujui)

1. **Pengajuan `POST /api/rumah/ajukan` dengan `tipe: "belum-tahu"`:**
   - Status HTTP: `200 OK`
   - Tersimpan apa adanya di SQLite `rumah_requests`: `{"tipe": "belum-tahu", "runtime": null, "db": null}` (tidak ditebak jadi `statis` atau `full`).
2. **Notifikasi Telegram ke admin:**
   ```text
   📝 <b>Pendaftaran hosting proyek</b> · ❓ BELUM TAHU (admin perlu tentukan paket &amp; runtime)
   <b>Proyek Alfa</b>
   <code>proyek-alfa.codeinhub.my.id</code>
   <blockquote>Aplikasi catatan kuliah pakai Python Flask dan database kecil.</blockquote>
   <i>dari WargaAlfa (warga WargaAlfa) · 081234567890</i>
   ```
3. **Tampilan di `/admin#beranda` (Chrome nyata):**
   - Kartu pengajuan `belum-tahu` tampil dengan peringatan jelas dan dropdown:
     - `Jenis hosting (keputusan admin)`: `["", "statis", "full"]`
     - `Bahasa backend (runtime)`: `["", "node", "python", "php"]`
     - `Database`: `["sqlite", "mariadb"]`
     - `Paket server`: `["kecil", "sedang"]`
     - `Rumah di kota (opsional, untuk proyek unggulan)`
4. **Persetujuan di `/admin/api/rumah/permintaan/<rid>/setujui`:**
   - Menyetujui tanpa memilih tipe → ditolak `400`: `{"error": "Pengajuan ini bertipe belum-tahu. Admin wajib memilih jenis hosting (statis atau full) sebelum menyetujui."}`
   - Menyetujui dengan `{"rumah": "", "tipe": "full", "runtime": "python", "db": "sqlite", "tier": "kecil"}` → **`200 OK`**, spek tersimpan `{"db": "sqlite", "runtime": "python", "tier": "kecil"}`.
   - Menyetujui pengajuan `belum-tahu` kedua dengan `{"rumah": "", "tipe": "statis"}` → **`200 OK`**.

### 2.4 Uji kepemilikan (2 warga uji: Warga A `uid-a` vs Warga B `uid-b`)

- **Warga A → `GET /api/proyekku`** (`Authorization: Bearer tok:uid-a`):
  - Status `200 OK`, hanya memuat proyek milik Warga A (`tolak-alfa`, `catatan-alfa`, `porto-alfa`, `proyek-alfa`); `proyek-beta` milik Warga B tidak muncul.
- **Warga A → `GET /api/proyekku/proyek-beta`** (`Authorization: Bearer tok:uid-a`):
  - Status **`404 Not Found`** (bukan `403`):
    ```json
    {"error": "Proyek tidak ditemukan."}
    ```
- **Warga B → `GET /api/proyekku/proyek-alfa`** (`Authorization: Bearer tok:uid-b`):
  - Status **`404 Not Found`**:
    ```json
    {"error": "Proyek tidak ditemukan."}
    ```
- **Uji `LayananMati` → `GET /api/proyekku`** saat layanan rumah mati:
  - Status **`503 Service Unavailable`** (tanpa stack trace):
    ```json
    {"error": "Layanan hosting sedang tidak bisa dihubungi sementara. Coba lagi sebentar, ya."}
    ```
- **Tanpa login di browser:** panel Proyekku membuka ajakan masuk ramah (`"Yuk masuk dulu dengan akun Google untuk melihat daftar proyek, status pengajuan, dan panduan hosting milikmu…"`), bukan pesan error.

### 2.5 Uji mutasi (keduanya terbukti GAGAL saat kode dimutasi)

- **Mutasi A (lepas pemeriksaan `warga_uid` di helper kepemilikan pada endpoint detail):**
  - Hasil uji kepemilikan: **GAGAL** sebagaimana diharapkan.
  - Pesan kegagalan nyata:
    ```text
    AssertionError: HARUS 404! Warga A akses proyek-beta malah dapat 200: {'alamat': 'https://proyek-beta.codeinhub.my.id', ..., 'nama': 'proyek-beta', ...}
    ```
  - Setelah helper dipulihkan, uji kepemilikan kembali lulus.
- **Mutasi B (kembalikan `js/rumah.js` ke versi lama sebelum Paket 2 via `git show 809b637:js/rumah.js`):**
  - Hasil uji "belum tahu": **GAGAL** sebagaimana diharapkan.
  - Pesan kegagalan nyata:
    ```text
    AssertionError: Formulir lama gagal uji belum-tahu: {'ada_belum_tahu': False, 'ada_db_select': True}
    ```
  - Setelah dipulihkan, uji kembali lulus.

### 2.6 Uji kebocoran (sandi File Browser & kunci upload)

Pada uji ini, mock CodeIn Rumah dan VM tenant menyimpan nilai rahasia `SandiRahasiaFB_Misi32!` dan `KunciUploadRahasia_Misi32!`.
- **Pengecekan JSON mentah kedua endpoint:** `0` kemunculan nilai sandi/kunci, dan `0` field bernama `sandi`, `kunci`, `password`, `secret`, `token`, `contact_email`, `contact_wa`, `warga_uid`, maupun `ip_hash`.
- **Pengecekan DOM panel Proyekku (daftar & detail):** `0` kemunculan sandi/kunci, dan `0` tombol kendali terlarang (`mulai ulang`, `restart`, `reset sandi`, `ekstrak`, `hapus`, `nonaktifkan`).

Isi mentah jawaban JSON `GET /api/proyekku/proyek-alfa` (Full):
```json
{
  "alamat": "https://proyek-alfa.codeinhub.my.id",
  "alasan": null,
  "db": "sqlite",
  "deskripsi": "Aplikasi catatan kuliah pakai Python Flask dan database kecil.",
  "dibuat": "2026-12-16T08:05:08+00:00",
  "diputuskan": "2026-12-16T08:05:08+00:00",
  "file_browser": "https://proyek-alfa.codeinhub.my.id/__berkas",
  "id": 1,
  "judul": "Proyek Alfa",
  "menunggu_tinjauan": false,
  "nama": "proyek-alfa",
  "nonaktif": false,
  "paket": "kecil",
  "rumah": null,
  "runtime": "python",
  "server": {
    "disk_maks_mb": 1024,
    "disk_mb": 42,
    "status": "aktif"
  },
  "status": "approved",
  "status_label": "Disetujui · Tayang",
  "tayang": true,
  "tipe": "full",
  "url": "https://proyek-alfa.codeinhub.my.id"
}
```

Isi mentah jawaban JSON `GET /api/proyekku/porto-alfa` (Statis):
```json
{
  "alamat": "https://porto-alfa.codeinhub.my.id",
  "alasan": null,
  "db": null,
  "deskripsi": "Situs portofolio HTML CSS JS hasil build Vite.",
  "dibuat": "2026-12-16T08:05:08+00:00",
  "diputuskan": "2026-12-16T08:05:08+00:00",
  "file_browser": null,
  "id": 2,
  "judul": "Portofolio Alfa",
  "menunggu_tinjauan": false,
  "nama": "porto-alfa",
  "nonaktif": false,
  "paket": "statis",
  "rumah": null,
  "runtime": null,
  "server": null,
  "status": "approved",
  "status_label": "Disetujui",
  "tayang": false,
  "tipe": "statis",
  "url": "https://porto-alfa.codeinhub.my.id"
}
```

Isi mentah jawaban JSON `GET /api/proyekku` (ringkas 4 status: ditolak, pending belum-tahu, disetujui statis, disetujui full):
```json
{
  "proyek": [
    {
      "alamat": null,
      "alasan": "deskripsi proyeknya belum cukup jelas (Tambahkan penjelasan fitur utama proyekmu.)",
      "db": null,
      "deskripsi": "Deskripsi singkat untuk uji status ditolak.",
      "dibuat": "2026-12-16T08:05:08+00:00",
      "diputuskan": "2026-12-16T08:05:08+00:00",
      "file_browser": null,
      "id": 4,
      "judul": "Tes Ditolak",
      "menunggu_tinjauan": false,
      "nama": "tolak-alfa",
      "nonaktif": false,
      "paket": "statis",
      "rumah": null,
      "runtime": null,
      "server": null,
      "status": "rejected",
      "status_label": "Ditolak, alasan: deskripsi proyeknya belum cukup jelas (Tambahkan penjelasan fitur utama proyekmu.)",
      "tayang": false,
      "tipe": "statis",
      "url": null
    },
    {
      "alamat": null,
      "alasan": null,
      "db": null,
      "deskripsi": "Masih bingung mau pakai statis atau full.",
      "dibuat": "2026-12-16T08:05:08+00:00",
      "diputuskan": null,
      "file_browser": null,
      "id": 3,
      "judul": "Catatan Harian",
      "menunggu_tinjauan": false,
      "nama": "catatan-alfa",
      "nonaktif": false,
      "paket": null,
      "rumah": null,
      "runtime": null,
      "server": null,
      "status": "pending",
      "status_label": "Menunggu ditinjau admin",
      "tayang": false,
      "tipe": "belum-tahu",
      "url": null
    },
    {
      "alamat": "https://porto-alfa.codeinhub.my.id",
      "alasan": null,
      "db": null,
      "deskripsi": "Situs portofolio HTML CSS JS hasil build Vite.",
      "dibuat": "2026-12-16T08:05:08+00:00",
      "diputuskan": "2026-12-16T08:05:08+00:00",
      "file_browser": null,
      "id": 2,
      "judul": "Portofolio Alfa",
      "menunggu_tinjauan": false,
      "nama": "porto-alfa",
      "nonaktif": false,
      "paket": "statis",
      "rumah": null,
      "runtime": null,
      "server": null,
      "status": "approved",
      "status_label": "Disetujui",
      "tayang": false,
      "tipe": "statis",
      "url": "https://porto-alfa.codeinhub.my.id"
    },
    {
      "alamat": "https://proyek-alfa.codeinhub.my.id",
      "alasan": null,
      "db": "sqlite",
      "deskripsi": "Aplikasi catatan kuliah pakai Python Flask dan database kecil.",
      "dibuat": "2026-12-16T08:05:08+00:00",
      "diputuskan": "2026-12-16T08:05:08+00:00",
      "file_browser": "https://proyek-alfa.codeinhub.my.id/__berkas",
      "id": 1,
      "judul": "Proyek Alfa",
      "menunggu_tinjauan": false,
      "nama": "proyek-alfa",
      "nonaktif": false,
      "paket": "kecil",
      "rumah": null,
      "runtime": "python",
      "server": {
        "disk_maks_mb": 1024,
        "disk_mb": 42,
        "status": "aktif"
      },
      "status": "approved",
      "status_label": "Disetujui · Tayang",
      "tayang": true,
      "tipe": "full",
      "url": "https://proyek-alfa.codeinhub.my.id"
    }
  ]
}
```

### 2.7 Uji satu sumber teks

Satu kalimat di `panduanHosting.statis.langkah` dan satu kalimat di `panduanHosting.full.aturan` pada `config.js` diubah sementara dengan tambahan `[PENANDA-UJI-32]`. Tanpa restart proses, pemanggilan ulang `rumah.pesan_wa()` dan `rumah.pesan_wa_full()` di server langsung menghasilkan kalimat yang sama:
- `pesan_wa()`: `1. Buka https://rumah.codeinhub.my.id [PENANDA-UJI-32]`
- `pesan_wa_full()`: `- Log aplikasi ada di data/app.log [PENANDA-UJI-32].`

### 2.8 Panel di HP (lebar 360 px)

Pengukuran otomatis di Chrome pada viewport `360×740`:

| Layar (360 px) | Overflow dokumen / panel / isi | Tombol saling tabrak | Tinggi minimum tombol | Tangkapan layar |
|---|---|---|---|---|
| Formulir baru (pilihan Full → *Ditulis pakai apa?*, tanpa DB) | `false / false / false` | `0` (`[]`) | `44 px` | `docs/misi-32/04-formulir-baru-360px.png` |
| Panel Proyekku (daftar status) | `false / false / false` | `0` (`[]`) | `44 px` | `docs/misi-32/05-proyekku-daftar-360px.png` |
| Panel Proyekku (detail Full + tautan & panduan) | `false / false / false` | `0` (`[]`) | `44 px` | `docs/misi-32/06-proyekku-detail-360px.png` |

![Formulir baru di lebar 360 px](docs/misi-32/04-formulir-baru-360px.png)
![Panel Proyekku daftar di lebar 360 px](docs/misi-32/05-proyekku-daftar-360px.png)
![Panel Proyekku detail di lebar 360 px](docs/misi-32/06-proyekku-detail-360px.png)

---

## 3. Status Paket 4 (Log)

**Dicoret / tidak dikerjakan.** Sesuai instruksi Misi 32, Paket 4 hanya dikerjakan apabila Jull mengiyakan lebih dulu. Tidak ada perubahan pada `/opt/codein-tenant/provisi`, salinan kerja `D:\Pribadi\SuperAI\codein-hosting`, maupun endpoint `/api/proyekku/<nama>/log`.

---

## 4. Yang Tidak Berhasil, Belum Diuji, atau Perlu Dicatat Terbuka

1. **Tambahan `dashboard/admin_static/kelola.js` pada Paket 2:** Daftar berkas Paket 2 di dokumen misi hanya mencantumkan `dashboard/services/rumah.py` dan `dashboard/routes/rumah.py`, tetapi syarat keras Paket 2 mewajibkan halaman `/admin` bisa menetapkan tipe, runtime, dan database saat menyetujui `belum-tahu`. Tanpa mengubah `dashboard/admin_static/kelola.js`, admin tidak memiliki pemilih tipe/runtime/db di UI `/admin` sehingga pengajuan `belum-tahu` akan mandek di antarmuka web. Oleh karena itu `kelola.js` ikut diperbarui di salinan kerja dashboard (bukan repo Git; tiga commit di `codein-city` tetap 100% sesuai daftar berkas tiap paket).
2. **Integrasi produksi & layanan eksternal nyata belum diuji:** Karena Pasal 5 melarang menyentuh produksi, `.env`, dan layanan hidup, pengujian dilakukan memakai mock Firebase Auth (`tok:<uid>`), mock layanan CodeIn Rumah (`127.0.0.1:8792`), mock VM tenant (`provisi`), dan mock Telegram. Popup/redirect Google Sign-In sungguhan di `codeinhub.my.id` dan komunikasi HTTP nyata ke daemon CodeIn Rumah + SSH `tenant.status()` di `srvFT` baru bisa diverifikasi setelah Jull merilis perubahan ke server.
3. **Fallback HTTPS satu sumber teks (`config.js`) di produksi:** Secara lokal `dashboard/services/rumah.py` membaca `D:\Pribadi\codein-city\js\config.js` langsung dari disk dengan pengecekan `mtime`. Di server produksi (`srvFT`), jika file lokal `config.js` tidak disetel lewat variabel `KOTA_CONFIG_JS` (atau tidak ada di `/home/serverft/codein-city/js/config.js`), server akan mengambil `https://codeinhub.my.id/js/config.js` lewat HTTPS dengan cache 5 menit. Jalur fallback HTTPS ke domain produksi belum diuji langsung karena `codeinhub.my.id` produksi belum memuat blok `KOTA.panduanHosting` sebelum deploy.
4. **Pemuatan dinamis `js/proyekku.js`:** Karena `index.html` tidak ada dalam daftar berkas Paket 3, `js/proyekku.js` dimuat dinamis oleh `js/panel.js` (`<script src="js/proyekku.js">`, same-origin sehingga sesuai CSP `script-src 'self'`). Sudah terverifikasi lancar di Chrome lokal, namun pada koneksi sangat lambat ada sedikit jeda jaringan pada pemuatan pertama jika pengguna langsung membuka Proyekku sebelum preload `DOMContentLoaded` selesai.
5. **Pengiriman formulir penuh via klik tombol di browser (end-to-end UI → server) pada `belum-tahu`:** Pengajuan `belum-tahu`, penyimpanan DB, Telegram, dan persetujuan diuji penuh lewat Flask API + inspeksi elemen form & UI `/admin` di Chrome, sementara klik tombol submit + klik tombol setujui di dalam halaman `/admin` belum dijalankan sebagai satu aliran klik berantai di Chrome (masih diuji terpisah antara API dan render UI).

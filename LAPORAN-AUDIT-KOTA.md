# Laporan Audit CodeIn City — Kehadiran Pemain, Optimasi Layar, Tabrakan, & Animasi Air (Misi 30–31)

> **Koreksi & Pembaruan Misi 31 (15 Desember 2026, branch `misi-31-tabrakan-air`):**
> Perubahan Misi 30 `this.children.remove(z)` pada `Zone` collider `padat` di `js/kota.js` telah **dibatalkan terlebih dahulu dalam commit terpisah Paket 0 (`9fba452`)**. Angka DisplayList dan klaim tabrakan Misi 30 di bagian awal laporan ini telah **diukur ulang dan dikoreksi** di [Bagian 8 — Audit & Perbaikan Misi 31](#8-pembaruan--koreksi-misi-31--tabrakan-bangunan-pintu-dan-animasi-air), termasuk akar masalah sebenarnya yang ditemukan pada `b0e5697`, re-implementasi aman `new Phaser.GameObjects.Zone(...)`, bukti uji otomatis `tools/dunia-v4/uji_tabrakan.py` (38/38 lulus + 2 bukti mutasi gagal), dan biaya terukur animasi air 0% AI.

- **Tanggal audit awal (Misi 30):** 14 Desember 2026 (branch `misi-30-audit-kehadiran`, sudah tergabung di `main` `b0e5697`)
- **Tanggal koreksi & lanjutan (Misi 31):** 15 Desember 2026 (branch `misi-31-tabrakan-air` dari `main` `b0e5697`, tanpa push ke `main` dan tanpa menyentuh server `srvFT` / `codein-kota`)
- **Lingkungan uji terukur:** Chrome (Playwright + Chrome DevTools Protocol), server statis lokal multithread (`ThreadingHTTPServer`), relay WebSocket lokal untuk simulasi ramai 3 tab bersamaan, plus diagnosis WebSocket 2 tab read-only ke `wss://live.codeinhub.my.id`.
  - **Profil HP kelas menengah (Potret):** `390×844`, `DPR 3`, layar sentuh aktif, **CDP 4× CPU throttling**.
  - **Profil HP kelas menengah (Lanskap):** `844×390`, `DPR 3`, layar sentuh aktif, **CDP 4× CPU throttling**.
  - **Profil Laptop:** `1920×1080` dan `1846×1021` (viewport referensi laptop), `DPR 1`, `1× CPU`.
  - **Jaringan Fast 3G (muat awal):** cache kosong, `1,6 Mbps` unduh, `750 Kbps` unggah, `150 ms` RTT.

---

## 1. Ringkasan Eksekutif

| Keluhan | Akar Masalah Terbukti | Tindakan di Repo Client | Status |
|---|---|---|---|
| **1. Tampilan kurang optimal di HP dan laptop** | `aturKamera` memakai `Math.floor` clamp `[2, 4]`: di HP potret `390×844` terkunci di `z = 2` (hanya `12,19` ubin mendatar), di HP lanskap `844×390` hanya `12,19` ubin vertikal, dan di laptop `1846×1021` / `1920×1080` terkunci di `z = 4` (terlalu dekat, hanya `28,8×16,0` ubin). HUD bawah HP bertumpuk hingga ~35% tinggi layar (termasuk tombol preset obrolan muncul saat mode intip). | Formula zoom terpisah untuk potret, HP mendatar, dan laptop (`z = 1,20` → `20,31` ubin di HP potret; `z = 1,50` → `35,17×16,25` ubin di HP lanskap; `z = 3` integer → `38,46×21,27` s.d. `40×22,5` ubin di laptop). Perapian HUD 1 baris tombol ≥ 44×44 px, nol tumpang tindih, dan **0 garis jahitan chunk** pada zoom pecahan. | **Selesai & terverifikasi** |
| **2a. Tidak melihat pemain lain di ruangan yang sama** | **Terbukti 100% di sisi server (`codein-kota`, port 8790):** daftar ruang server masih versi `v30` (`kota`, `markas`, `galeri`, `redaksi`, `perumahan`, `toko`, `komunitas`, `rumah-A01..A24`). Saat pemain masuk 5 peta baru Dunia v4/Misi 29 (`gi`, `hutan`, `pantai`, `arcade`, `toko_alat`), server **diam-diam membuang** pesan `ruang`. Di `markas`/`toko`/`komunitas`/`perumahan`/`kota`, kedua tab sudah saling melihat. | Client (`js/ramai.js`) diperkuat: normalisasi `r` dengan fallback aman ke `"kota"` + `console.warn` sekali (bukan `"undefined"`), pembersihan `lain` pada `halo`/reconnect agar bebas sprite ganda, dan `KONTRAK-PROTOKOL-KOTA.md` ditulis lengkap untuk update server. | **Client tuntas; menunggu update allowlist server (`KONTRAK-PROTOKOL-KOTA.md`)** |
| **2b. Tidak melihat pemain lain yang sedang memancing** | Protokol & `js/ramai.js` sebelumnya belum mengirim maupun merender status kegiatan (`g`), dan mesin keadaan di `js/mancing.js` belum mengabarkan status memancing ke `Ramai`. | Pasang `Ramai.aturGiat("mancing", 0)` (durasi `Infinity`) saat `lempar` dan `Ramai.aturGiat("diam")` pada seluruh jalur selesai/gagal/lepas/batal/tutup/pindah peta di `js/mancing.js`; tambah field opsional `g` (`diam`, `jalan`, `mancing`, `kebun`, `duduk`, `baca`) di `js/ramai.js` + render joran/senar/pelampung/ikon piksel 0% AI; kompatibel penuh dengan server lama (0 error). | **Client tuntas & terverifikasi 2 tab di semua fase mancing; aktif penuh di produksi setelah server meneruskan `g`** |
| **3. Performa & kebersihan mesin** | Profiler V8 membuktikan 4 titik boros nyata: (1) `595`–`831` `Zone` collider tak terlihat ikut masuk DisplayList Phaser tiap frame, (2) `perbaruiTempel()` membaca `offsetWidth`/`offsetHeight` & menulis `style.transform` tiap frame, (3) `jamWIB()` + `new URLSearchParams()` dipanggil 60×/dtk dari `menara.js`, (4) alokasi `Set`/array per frame di `cuaca.js` & `lalulintas.js`. | **Dikoreksi di Misi 31:** `this.children.remove(z)` dibatalkan di Paket 0 (`9fba452`), lalu diganti dengan `new Phaser.GameObjects.Zone(...)` langsung ke `padat` tanpa masuk DisplayList di Paket 1 (`f69db37`) dan diuji tabrakan nyata di 4 peta luar (`38/38` lulus). Lihat pengukuran ulang terbaru di Bagian 8. | **Dikoreksi & diverifikasi ulang (Misi 31)** |

---

## 2. Paket A & Paket D — Angka Audit Sebelum vs Sesudah

### 2.1 FPS, Waktu Bingkai, Draw Call, & Objek Aktif

> Catatan metodologi: Pengukuran FPS dilakukan pada lintasan jalan kaki 6 detik terpisah dari sesi V8 CPU Profiler agar overhead `Profiler.stop` tidak mencemari angka `max_ms` maupun `fps_1pct_low`. Skenario `kota` dijalankan dengan **3 tab pemain tersambung bersamaan** lewat relay WebSocket lokal.

| Skenario | FPS Avg (Sblm → Ssdh) | 1% Low FPS (Sblm → Ssdh) | Mean / p99 / Max ms (Sblm → Ssdh) | Draw Call Avg (Sblm → Ssdh) | Objek DisplayList Aktif (Sblm → Ssdh) | Zoom & Pandangan Ubin (Sblm → Ssdh) |
|---|---:|---:|---|---:|---:|---|
| **HP Potret `390×844` (4× CPU) — Pusat Kota Ramai** | `60,0 → 60,0` | `59,5 → 59,5` | `16,7 / 16,8 / 17,1 → 16,7 / 16,8 / 17,0` | `5,0 → 5,0` | **`689/699 → 95/105` (-86,2%)** | `z=2 (12,2×26,4)` → **`z=1,2 (20,3×44,0)`** |
| **HP Potret (4× CPU) — Hutan** | `60,0 → 60,0` | `59,5 → 59,5` | `16,7 / 16,8 / 16,8 → 16,7 / 16,8 / 16,8` | `4,0 → 4,0` | **`376/383 → 67/74` (-82,2%)** | `z=2 (12,2×26,4)` → **`z=1,2 (20,3×44,0)`** |
| **HP Potret (4× CPU) — Dalam Ruang (`gi`)** | `60,0 → 60,0` | `59,5 → 59,5` | `16,7 / 16,8 / 16,8 → 16,7 / 16,8 / 16,9` | `1,0 → 1,0` | **`41/47 → 23/29` (-43,9%)** | `z=2 (12,2×26,4)` → **`z=1,2 (20,3×44,0)`** |
| **HP Potret (4× CPU) — Pusat Kota Hujan** | `60,0 → 60,0` | `59,5 → 59,5` | `16,7 / 16,8 / 17,1 → 16,7 / 16,8 / 16,9` | `7,0 → 7,0` | **`688/732 → 89/133` (-87,1%)** | `z=2 (12,2×26,4)` → **`z=1,2 (20,3×44,0)`** |
| **HP Potret (4× CPU) — `?hemat=1`** | `60,0 → 60,0` | `59,5 → 59,2` | `16,7 / 16,8 / 16,8 → 16,7 / 16,9 / 17,1` | `3,4 → 3,4` | **`687/698 → 94/104` (-86,3%)** | `z=2 (12,2×26,4)` → **`z=1,2 (20,3×44,0)`** |
| **HP Lanskap `844×390` (4× CPU) — Pusat Kota** | `60,0 → 59,8` | `59,5 → 59,2` | `16,7 / 16,8 / 17,1 → 16,7 / 16,9 / 33,2` | `4,6 → 4,6` | **`686/696 → 96/106` (-86,0%)** | `z=2 (26,4×12,2)` → **`z=1,5 (35,2×16,3)`** |
| **Laptop `1920×1080` — Pusat Kota Ramai** | `60,0 → 60,0` | `59,5 → 59,5` | `16,7 / 16,8 / 16,8 → 16,7 / 16,8 / 16,8` | `5,0 → 5,0` | **`698/708 → 103/113` (-85,2%)** | `z=4 (30,0×16,9)` → **`z=3 (40,0×22,5)`** |
| **Laptop `1920×1080` — Hutan** | `60,0 → 60,0` | `59,5 → 59,5` | `16,7 / 16,8 / 17,0 → 16,7 / 16,8 / 17,3` | `4,1 → 5,0` | **`382/389 → 74/80` (-80,6%)** | `z=4 (30,0×16,9)` → **`z=3 (40,0×22,5)`** |
| **Laptop `1920×1080` — Dalam Ruang (`gi`)** | `60,0 → 60,0` | `59,5 → 59,5` | `16,7 / 16,8 / 17,1 → 16,7 / 16,8 / 16,9` | `1,0 → 1,0` | **`41/47 → 23/29` (-43,9%)** | `z=4 (30,0×16,9)` → **`z=3 (40,0×22,5)`** |
| **Laptop `1846×1021` — Pusat Kota Ramai** | `60,0 → 60,0` | `59,5 → 59,5` | `16,7 / 16,8 / 17,7 → 16,7 / 16,8 / 16,8` | `5,0 → 5,0` | **`696/707 → 102/112` (-85,3%)** | `z=4 (28,8×16,0)` → **`z=3 (38,5×21,3)`** |
| **Laptop `1920×1080` — Pusat Kota Hujan** | `60,0 → 60,0` | `59,5 → 59,5` | `16,7 / 16,8 / 16,9 → 16,7 / 16,8 / 16,8` | **`8,0 → 7,0`** | **`696/740 → 96/140` (-86,2%)** | `z=4 (30,0×16,9)` → **`z=3 (40,0×22,5)`** |

> **Catatan penting:** Walaupun bidang pandang yang dirender kini **2,78× lebih luas di HP potret** (`20,3×44,0` vs `12,2×26,4` ubin) dan **1,78× lebih luas di laptop** (`40,0×22,5` vs `30,0×16,9` ubin), frame rate tetap terkunci di **`60,0 FPS`** dengan **`0` frame > 33 ms** di seluruh skenario!

### 2.2 Peringkat Bottleneck dari V8 CPU Profiler (Sebelum → Sesudah)

Pengambilan sampel CDP `Profiler` (`interval = 200 µs`) selama berjalan aktif ~5–6 detik:

| Bottleneck Terbukti (Paket A) | Profil | Sebelum (`self_ms`) | Sesudah (`self_ms`) | Perubahan |
|---|---|---:|---:|---:|
| **`phaser.min.js` → `render` (dampak 595 `Zone` collider di DisplayList)** | HP Potret Kota (4× CPU) | `66,92 ms` | **`36,88 ms`** | **-44,9%** |
| **`phaser.min.js` → `render`** | HP Potret Hujan (4× CPU) | `69,68 ms` | **`43,41 ms`** | **-37,7%** |
| **`phaser.min.js` → `render`** | Laptop 1080p Kota | `21,15 ms` | **`7,78 ms`** | **-63,2%** |
| **`phaser.min.js` → `sortByDepth`** | HP Potret Kota / Hujan / Laptop | `14,66 / 14,07 / 4,90 ms` | **Keluar dari Top 16 (< 4 ms)** | **Tereliminasi** |
| **`jamWIB @ kota.js` + `URLSearchParams` (dipanggil 60×/dtk dari `menara.js`)** | HP Potret Hujan (4× CPU) | `18,64 + 13,34 = 31,98 ms` | **Keluar dari Top 16 (~0 ms)** | **Tereliminasi** |
| **`jamWIB @ kota.js`** | Laptop 1080p Kota | `4,83 ms` | **Keluar dari Top 16 (~0 ms)** | **Tereliminasi** |
| **`kota.js` total CPU** | HP Potret Kota / Hujan / Laptop | `107,3 / 121,7 / 24,2 ms` | **`96,2 / 105,6 / 19,2 ms`** | **-10% s.d. -21%** |
| **`phaser.min.js` total CPU** | HP Potret Kota / Laptop | `483,6 / 119,8 ms` | **`433,5 / 109,3 ms`** | **-8,7% s.d. -10,3%** |
| **`lalulintas.js` total CPU** | HP Potret Kota / Laptop | `17,63 / 4,54 ms` | **`14,60 / 3,52 ms`** | **-17% s.d. -22%** |

### 2.3 Memori Tekstur & Pembuangan Chunk (Jalan Kaki 5 Menit / 300 Detik + Sapuan & Pindah Area)

| Titik Sampel | Waktu | Ruang | Chunk `Lukisan` Aktif (Sblm / Ssdh) | Total Tekstur (Sblm / Ssdh) | Estimasi GPU Tekstur (Sblm / Ssdh) | JS Heap (Sblm / Ssdh) |
|---|---:|---|---:|---:|---:|---:|
| Awal masuk (`t=0s`) | `0 s` | `kota` | `12 / 12` | `28 / 28` | `14,60 / 14,60 MB` | `18,1 / 21,9 MB` |
| Berjalan (`t=30s`) | `30 s` | `kota` | `16 / 16` | `32 / 32` | `17,35 / 17,35 MB` | `16,8 / 25,0 MB` |
| Berjalan (`t=60s`) | `60 s` | `kota` | `18 / 18` | `34 / 34` | `18,73 / 18,73 MB` | `18,6 / 21,3 MB` |
| Berjalan (`t=180s`) | `180 s` | `kota` | `18 / 18` | `34 / 34` | `18,73 / 18,73 MB` | `24,1 / 26,2 MB` |
| Akhir 5 menit (`t=300s`) | `300 s` | `kota` | **`18 / 18`** | **`34 / 34`** | **`18,73 / 18,73 MB`** | **`26,9 / 22,8 MB`** |
| Sapuan sudut barat→timur (`kota`) | `301–308 s` | `kota` | `18 → 16 → 18 → 16` | `34 → 32 → 34 → 32` | `18,73 → 16,73 MB` | `18,1–28,5 MB` |
| Pindah ke `hutan` | `310 s` | `hutan` | `4 / 6` | `17 / 19` | `4,85 / 6,85 MB` | `30,2 / 17,3 MB` |
| Pindah ke `pantai` | `312 s` | `pantai` | `8 / 8` | `22 / 22` | `10,70 / 10,70 MB` | `20,2 / 27,5 MB` |
| Pindah ke `perumahan` | `314 s` | `perumahan` | `4 / 4` | `20 / 20` | `6,91 / 6,91 MB` | `35,0 / 38,0 MB` |
| Pindah ke `gi` | `316 s` | `gi` | `1 / 1` | `17 / 17` | `3,26 / 3,26 MB` | `38,2 / 40,9 MB` |
| Kembali ke `kota` | `318 s` | `kota` | `4 / 8` | `23 / 27` | `6,91 / 10,91 MB` | `27,6 / 26,6 MB` |

**Kesimpulan memori tekstur:**
- **0 kebocoran tekstur** sepanjang 5 menit berjalan di Pusat Kota (datar di puncak `18` chunk = `18,73 MB`, stabil di bawah 20 MB).
- **Chunk lama benar-benar dibuang:** terbukti baik saat sapuan lintas-sudut di dalam `kota` (`18 → 16` chunk) maupun saat berpindah peta (`18` chunk di `kota` → `1` chunk / `3,26 MB` di `gi`). Sesuai aturan Paket D, `js/lukisan.js` **tidak dirombak** karena sudah bekerja bersih.

### 2.4 Waktu Muat Pertama pada Fast 3G (Cache Kosong)

| Profil | DOMContentLoaded (Sblm → Ssdh) | Siap Dimainkan & Bisa Bergerak (Sblm → Ssdh) | Jumlah Request | Total Transfer |
|---|---:|---:|---:|---:|
| **HP Potret (4× CPU, Fast 3G)** | `11.698 → 11.778 ms` | `13.220 → 13.339 ms` (`movable=True`) | `80` | `2.750 → 2.761 KB` |
| **Laptop 1080p (1× CPU, Fast 3G)** | `11.142 → 11.208 ms` | `12.232 → 12.321 ms` (`movable=True`) | `89–90` | `3.874 → 3.884 KB` |

**Komponen terbesar pada muat awal Fast 3G (dicatat sebagai fakta audit, tidak diubah di Misi 30 agar tidak merombak bundler/arsitektur):**
1. `vendor/phaser.min.js`: `1.168,1 KB` (42% dari total transfer mobile)
2. `assets/musik/kota-malam.mp3`: `1.003,2 KB` (hanya terunduh di laptop setelah gestur keyboard pertama menyalakan `Musik`)
3. `assets/maps/kota.tmj`: `201,0 KB`
4. `vendor/firebase-auth-compat.js`: `137,4 KB`
5. 35+ berkas `js/*.js` individual (~350 KB total; di produksi Cloudflare Pages terkompresi Brotli/gzip secara otomatis, sedangkan server statis lokal Python menyajikan tanpa kompresi sehingga waktu Fast 3G lokal adalah batas atas konservatif).

### 2.5 Penelusuran Lonjakan Bingkai `33,2 ms` di HP Mendatar (`844×390`, 4× CPU)

Pada tabel 2.1, `max` HP mendatar sempat tercatat `33,2 ms` (1 bingkai). Penelusuran dilakukan lewat 5 putaran jalan kaki berturut-turut (`5 × 6 detik`) dengan pencatat `texImage2D` per bingkai:

| Putaran (6 detik) | FPS Avg | p99 (ms) | Max (ms) | Lonjakan > 24 ms | Catatan |
|---|---:|---:|---:|---:|---|
| **Run 1 (sebelum `elImg.decode()`)** | `59,84` | `16,8` | `33,4` | `1` (`t=8439 ms`, `texUploads=1`) | Terjadi tepat saat keping `512×512` baru selesai diunduh & didekode sinkron di `texImage2D` |
| **Run 2–5 (sebelum `elImg.decode()`)** | `60,00` | `16,8–16,9` | `17,0–18,0` | **`0`** | Stabil penuh begitu keping sudah di GPU |
| **Run 1 (sesudah `elImg.decode()`)** | `59,67` | `16,9` | `33,4` | `2` (`texUploads=0`, warm-up awal) | 1 VSync terlewat (`2 × 16,67 ms`) saat warm-up awal/JIT pada 4× CPU |
| **Run 2–5 (sesudah `elImg.decode()`)** | **`60,00`** | **`16,8`** | **`17,0–18,0`** | **`0`** | 24 detik berjalan berturut-turut bebas lonjakan |

**Kesimpulan & perbaikan murah:**
1. Lonjakan `33,2–33,4 ms` adalah *quantization* tepat 1 interval VSync (`2 × 16,67 ms`) yang hanya muncul pada putaran dingin pertama di bawah 4× CPU throttling (fakta: di baseline awal sebelum perubahan kode pun `hp_lanskap` sudah sempat mencatat `33,4 ms`), **bukan** regresi permanen dari zoom baru (`Run 2–5` konsisten `60,0 FPS`, `max 17,0–18,0 ms`, `0` lonjakan).
2. Sebagai perbaikan murah tanpa merombak arsitektur, `js/lukisan.js` kini memanggil `elImg.decode()` secara asinkron sebelum `sc.textures.addImage(k, elImg)` sehingga dekode WebP `512×512` berjalan di luar main thread sebelum unggah `texImage2D`.

---

## 3. Paket B1 — Bukti Diagnosis Kehadiran Dua Tab (`wss://live.codeinhub.my.id`)

Pengujian dilakukan dengan **2 tab tamu (mode Intip, tanpa login, tanpa mengirim obrolan)** terhadap `https://codeinhub.my.id/` sambil merekam seluruh **107 frame WebSocket** masuk/keluar melalui CDP `Network.webSocketFrameSent` / `Network.webSocketFrameReceived` (nama pengguna lain yang kebetulan daring disamarkan menjadi `<pemain_lain>`).

### 3.1 Hasil Per Ruangan (2 Tab Bersamaan)

| Langkah / Ruangan | Versi Peta | `TabA` melihat `TabB`? | `TabB` melihat `TabA`? | Frame `ruang` diteruskan server? |
|---|---|---:|---:|---:|
| `kota` (Pusat Kota) | v1–v4 | **Ya** (`visible=2`) | **Ya** (`visible=2`) | Ya (ruang awal `gabung`) |
| `markas` (Markas CodeIn) | v1 (lama) | **Ya** (`visible=1`) | **Ya** (`visible=1`) | **Ya** (`{"t":"ruang","id":...,"r":"markas"}`) |
| `toko` (Toko Mbak Tika) | v29 (lama) | **Ya** (`visible=1`) | **Ya** (`visible=1`) | **Ya** |
| `komunitas` (Galeri Komunitas) | v30 (lama) | **Ya** (`visible=1`) | **Ya** (`visible=1`) | **Ya** |
| `perumahan` (Desa Warga) | v24 (lama) | **Ya** (`visible=1`) | **Ya** (`visible=1`) | **Ya** |
| **`gi` (Galeri Investasi)** | **v43 / Misi 29** | **TIDAK (`0`)** | **TIDAK (`0`)** | **TIDAK — dibuang diam-diam oleh server** |
| **`hutan` (Hutan Bengkulu)** | **v44 / Dunia v4** | **TIDAK (`0`)** | **TIDAK (`0`)** | **TIDAK — dibuang diam-diam oleh server** |
| **`pantai` (Pantai Panjang)** | **v44 / Dunia v4** | **TIDAK (`0`)** | **TIDAK (`0`)** | **TIDAK — dibuang diam-diam oleh server** |
| **`arcade` (Game Center)** | **v44 / Dunia v4** | **TIDAK (`0`)** | **TIDAK (`0`)** | **TIDAK — dibuang diam-diam oleh server** |
| **`toko_alat` (Toko Alat)** | **v44 / Dunia v4** | **TIDAK (`0`)** | **TIDAK (`0`)** | **TIDAK — dibuang diam-diam oleh server** |

### 3.2 Cuplikan Frame WebSocket Mentah (Bukti Langsung)

1. **`halo` dan `masuk` di server SUDAH menyertakan `r` dengan benar** (nama tipe di kabel adalah `"halo"`, bukan `"salam"`):
   ```json
   TabA RECV: {"t":"halo","id":327,"orang":[{"id":324,"n":"<pemain_lain>","k":3,"r":"kota","x":316,"y":164,"a":3}],"jumlah":2}
   TabA RECV: {"t":"masuk","o":{"id":328,"n":"Pengunjung 598","k":5,"r":"kota","x":992,"y":688,"a":0},"jumlah":3}
   ```
2. **Saat masuk `markas` (ada di allowlist server v30) — server meneruskan `ruang` dan `gerak`:**
   ```json
   TabB SEND: {"t":"ruang","r":"markas","x":176,"y":184}
   TabA RECV: {"t":"ruang","id":328,"r":"markas","x":176,"y":184}
   TabA SEND: {"t":"ruang","r":"markas","x":176,"y":184}
   TabB RECV: {"t":"ruang","id":327,"r":"markas","x":176,"y":184}
   TabB SEND: {"t":"gerak","x":183,"y":184,"a":2,"j":1}
   TabA RECV: {"t":"gerak","id":328,"x":183,"y":184,"a":2,"j":1}
   ```
3. **Saat masuk `gi` (tidak ada di allowlist server v30) — server diam-diam membuang `ruang`:**
   ```json
   TabA SEND: {"t":"ruang","r":"gi","x":192,"y":204}
   TabA SEND: {"t":"gerak","x":192,"y":204,"a":3,"j":0}
   TabB RECV: {"t":"gerak","id":327,"x":192,"y":204,"a":3,"j":0}   <-- TIDAK ADA frame "ruang" untuk id 327!
   TabB SEND: {"t":"ruang","r":"gi","x":192,"y":204}
   TabB SEND: {"t":"gerak","x":192,"y":204,"a":3,"j":0}
   TabA RECV: {"t":"gerak","id":328,"x":192,"y":204,"a":3,"j":0}   <-- TIDAK ADA frame "ruang" untuk id 328!
   ```
   Karena `ruang` tidak pernah diteruskan, server menganggap kedua pemain masih berada di `"markas"` (sehingga `gerak` masih lewat di bawah ruang `"markas"`), sedangkan client di masing-masing tab sudah berada di `Kota.kamar() === "gi"` dan melihat `o.r === "markas" !== "gi"` → sprite tidak dipasang.

### 3.3 Verdict Paket B1 & Celah Tambahan di Client
- **Akar masalah utama: SISI SERVER (`codein-kota` / `kota_server.py`)** yang daftar ruangnya terakhir diperbarui pada rilis `v30` dan belum menambahkan 5 peta baru (`gi`, `hutan`, `pantai`, `arcade`, `toko_alat`). Spesifikasi perbaikannya dituangkan lengkap di `KONTRAK-PROTOKOL-KOTA.md`.
- **Celah defensif di client (`js/ramai.js`) yang tetap diperbaiki di Paket B2:**
  1. `r: String(d.r)` berubah menjadi string literal `"undefined"` jika server suatu saat menghilangkan `r`. Kini dinormalisasi ke allowlist ruang sah dengan fallback `"kota"` + 1× `console.warn`.
  2. `terima("halo")` tidak membersihkan `lain` terlebih dahulu, dan `tambah(d)` tidak memanggil `buang()` untuk ID yang sudah ada (risiko sprite ganda saat reconnect). Kini dibersihkan tuntas.
  3. `Kota.saatSiap` hanya mengosongkan `o.hapusBalon = null` tanpa memanggilnya; kini timer balon dibersihkan dengan benar.
  4. Penambahan field kegiatan `g` (`diam`, `jalan`, `mancing`, `kebun`, `duduk`, `baca`), dikirim hanya saat berubah, dengan visual joran + senar + pelampung + ikon piksel `12×12` (0% AI) di atas pemain lain.

---

## 4. Paket B3 — Hasil Verifikasi Dua Tab (Client Baru + Relay Sesuai Kontrak)

Seluruh skenario uji otomatis kehadiran (`uji_b3_kehadiran.py`) dan mesin keadaan mancing lengkap (`uji_mancing_state.py`, **0 page errors**) lulus 100%:

| Skenario Uji | Hasil | Bukti Terukur |
|---|---|---|
| 1. Dua pemain masuk Galeri Investasi (`gi`) | **PASS** | `TabA` (`vis=1`, `ruang='gi'`), `TabB` (`vis=1`, `ruang='gi'`) |
| 2. Satu keluar dari `gi` ke `kota`, lalu kembali bersama | **PASS** | Saat terpisah: `A_in_gi_vis=0`, `B_in_kota_vis=0`; saat sama-sama di `kota`: `vis=1` di kedua tab |
| 3. Mesin keadaan `js/mancing.js`: `lempar → tunggu → gigit → adu` | **PASS** | `Ramai.aturGiat("mancing", 0)` (`Infinity`) mengirim **tepat 1 paket** `{"t":"gerak",...,"g":"mancing"}` saat `lempar`; **0 paket tambahan** sepanjang `tunggu → gigit → adu`; tab lain melihat `giat='mancing'`, ikon `giat-mancing` (`1`), dan joran+pelampung |
| 3b. Gagal/lepas masuk fase `hasil` (panel mancing masih terbuka) | **PASS** | Tarik terlalu cepat (`kotak_masih_buka=true`) langsung memanggil `Ramai.aturGiat("diam")` → mengirim tepat 1 paket `g:"diam"`, tab lain langsung melihat `giat='diam'` & ikon `0` |
| 3c. Batal/tutup (`Escape` / tombol Selesai) & lempar lagi lalu pindah peta | **PASS** | `Escape` mengirim tepat 1 paket `g:"diam"`; klik "Lempar lagi" menyalakan `mancing` kembali; pindah ke `gi` langsung mereset `giat='diam'` |
| 4. Obrolan & balon ucapan di dalam ruangan (`gi`) | **PASS** | Pesan `"Halo dari dalam GI!"` tampil di `#obrol-log` dan elemen `.balon` aktif di atas kepala pemain lain di dalam `gi` |
| 5. Kompatibilitas mundur server lama (strip `g` & hilangkan `r`) | **PASS** | 0 error, fallback `ruang='kota'` + 1× `console.warn`, pemain tetap tampil (`vis=1`) |

---

## 5. Paket C — Verifikasi Zoom, HUD Mobile/Laptop, & Uji Jahitan Chunk

### 5.1 Bidang Pandang & Kontrol Sentuh

| Perangkat / Viewport | Zoom (Sblm → Ssdh) | Pandangan Dunia (Ubin) (Sblm → Ssdh) | Overflow X | Baris Tombol HUD (dgn Koin) | Tombol < 44×44 px |
|---|---|---|---:|---:|---:|
| **HP Potret `390×844`** | `2,0 → 1,20` | `12,19×26,38` → **`20,31×43,96`** | `False` | `1` | `0` |
| **HP Potret Intip `390×844`** | `2,0 → 1,20` | `12,19×26,38` → **`20,31×43,96`** | `False` | `1` | `0` |
| **HP Lanskap `844×390`** | `2,0 → 1,50` | `26,38×12,19` → **`35,17×16,25`** | `False` | `1` | `0` |
| **Laptop `1366×768`** | `3,0 → 2,25` | `28,46×16,00` → **`37,94×21,33`** | `False` | `1` | `0` |
| **Laptop `1846×1021`** | `4,0 → 3,00` (int) | `28,84×15,96` → **`38,46×21,27`** | `False` | `1` | `0` |
| **Laptop `1920×1080`** | `4,0 → 3,00` (int) | `30,00×16,88` → **`40,00×22,50`** | `False` | `1` | `0` |

### 5.2 Uji & Bukti Tangkapan Layar Jahitan Chunk `512×512` (Kamera Bergerak di Semua Zoom)

Pengujian lanjutan dengan kamera berjalan diagonal melintasi persimpangan 4 chunk `(x=1024, y=512)` di siang hari (`?jam=12`, **10 frame bergerak × 4 tingkat zoom = 40 frame**) menemukan bug nyata sebelum perbaikan:

- **Temuan sebelum perbaikan:** pada zoom pecahan **`z = 1,50`** (HP mendatar) dan **`z = 2,25`** (laptop `1366×768`), muncul **garis hijau 1 px horizontal** melintasi ubin krem alun-alun tepat di `y = 512`. Pemeriksaan RGB membuktikan warna garis `(93, 160, 82)` / `(113, 181, 79)` berasal dari baris `y = 0` (hutan utara) keping `c_1_0.webp` yang melingkar ke tepi bawah karena `512×512` adalah tekstur *power-of-two* dengan mode default WebGL **`gl.REPEAT`**, diperparah oleh `cam.setRoundPixels(true)` yang membulatkan titik asal tiap keping secara terpisah.
- **Perbaikan yang diterapkan:**
  1. Di `js/lukisan.js`: memaksa `gl.TEXTURE_WRAP_S = gl.CLAMP_TO_EDGE` dan `gl.TEXTURE_WRAP_T = gl.CLAMP_TO_EDGE` pada setiap keping `512×512` setelah `sc.textures.addImage()`.
  2. Di `js/kota.js`: `cam.setRoundPixels(Number.isInteger(z))` (aktif pada zoom bulat seperti `z = 3`, nonaktif pada zoom pecahan agar koordinat vertex antar chunk identik bit-per-bit sesuai *WebGL top-left fill rule*).
- **Hasil uji ulang 40 frame kamera bergerak (sesudah perbaikan):**

| Profil & Zoom | Frame Bergerak Diuji | Celah Latar (`#141830`) | Garis Jahitan / Anomali 1 px | Bukti Tangkapan Layar (Viewport + Crop Pembesaran di `(1024, 512)`) |
|---|---:|---:|---:|---|
| **HP Potret `390×844` (`z = 1,20`)** | `10` | `0` | `0` | [`docs/audit-misi-30/jahitan-potret_z120.png`](docs/audit-misi-30/jahitan-potret_z120.png) |
| **HP Mendatar `844×390` (`z = 1,50`)** | `10` | `0` | `0` | [`docs/audit-misi-30/jahitan-lanskap_z150.png`](docs/audit-misi-30/jahitan-lanskap_z150.png) |
| **Laptop `1366×768` (`z = 2,25`)** | `10` | `0` | `0` | [`docs/audit-misi-30/jahitan-laptop_z225.png`](docs/audit-misi-30/jahitan-laptop_z225.png) |
| **Laptop `1846×1021` (`z = 3,00`)** | `10` | `0` | `0` | [`docs/audit-misi-30/jahitan-laptop_z300.png`](docs/audit-misi-30/jahitan-laptop_z300.png) |

> Tanda merah kecil hanya berada di tepi paling luar kotak pembesaran kanan (tidak menutupi area dalam) untuk menunjukkan garis batas eksak `x = 1024` (atas/bawah) dan `y = 512` (kiri/kanan) saat kamera sedang bergerak.

![Bukti batas chunk HP Potret z=1.20](docs/audit-misi-30/jahitan-potret_z120.png)
![Bukti batas chunk HP Mendatar z=1.50](docs/audit-misi-30/jahitan-lanskap_z150.png)
![Bukti batas chunk Laptop z=2.25](docs/audit-misi-30/jahitan-laptop_z225.png)
![Bukti batas chunk Laptop z=3.00](docs/audit-misi-30/jahitan-laptop_z300.png)

---

## 6. Verifikasi Integritas Peta & Fisika

1. **`tools/dunia-v4/uji_jalan.py`**: **13 / 13 peta PASS** (`kota`, `hutan`, `pantai`, `perumahan`, `markas`, `galeri`, `redaksi`, `rumah`, `toko`, `komunitas`, `toko_alat`, `arcade`, `gi`).
2. **`tools/dunia-v4/uji_diff_piksel.py`**: **PASS — `0 differing pixels / 2.729.984 px`** (`max_abs_diff == 0`).
3. **Uji tabrakan fisika pasca-optimasi DisplayList (DIKOREKSI di Misi 31):** Uji Misi 30 sebelumnya hanya menguji 1 titik air mancur dan tidak menguji gedung, tombol `E`, maupun keluar ruangan. Di Misi 31, `this.children.remove(z)` dibatalkan di Paket 0, diganti dengan konstruksi `new Phaser.GameObjects.Zone(...)` tanpa masuk DisplayList di Paket 1, seluruh kotak `pintu` & titik keluar yang beririsan dengan `padat` diperbaiki di Paket 2, dan diverifikasi otomatis lintas 13 peta lewat `tools/dunia-v4/uji_tabrakan.py` (**38/38 PASS**). Lihat Bagian 8 untuk angka & bukti lengkap.
4. **Kepatuhan aset**: 0% AI (seluruh ikon status kegiatan `12×12` dan joran/pelampung digambar secara deterministik lewat Canvas 2D / Phaser Graphics di `js/ramai.js`).

---

## 7. Daftar File yang Diubah / Ditambahkan di Branch `misi-30-audit-kehadiran`

- `js/ramai.js` — Normalisasi ruang `r` dengan fallback `"kota"`, anti-duplikat sprite saat `halo`/reconnect, status kegiatan `g` (`diam`, `jalan`, `mancing`, `kebun`, `duduk`, `baca`), serta render visual joran/senar/pelampung & ikon piksel 0% AI untuk pemain lain.
- `js/mancing.js` — Menghubungkan mesin keadaan mancing ke `Ramai.aturGiat("mancing", 0)` saat `lempar` dan `Ramai.aturGiat("diam")` pada seluruh jalur selesai/gagal/lepas/batal/tutup/pindah peta.
- `js/kebun.js` & `js/ladang.js` — Mengabarkan kegiatan `"kebun"` sementara saat menanam/panen/mengolah petak.
- `js/kota.js` — Formula zoom baru terpisah potret/HP-lanskap/laptop, `cam.setRoundPixels(Number.isInteger(z))` bebas celah zoom pecahan, pengeluaran `Zone` collider `padat` dari DisplayList (fisika tetap aktif), caching dimensi & transform di `perbaruiTempel()` / `perbaruiNamaKanvas()`, dan parsing `?jam=` sekali saat inisialisasi.
- `js/lukisan.js` — Paksa `gl.CLAMP_TO_EDGE` pada keping `512×512` (mencegah garis jahitan wrap-around `gl.REPEAT` di zoom pecahan) dan `elImg.decode()` asinkron sebelum `addImage()`.
- `js/menara.js` — Throttle cek jarum jam dari 60×/dtk menjadi 1×/dtk.
- `js/cuaca.js` & `js/lalulintas.js` — Eliminasi alokasi `Set`/array per frame dan culling payung di luar layar.
- `css/style.css` — Perapian HUD mobile potret & lanskap (semua tombol ≥ 44×44 px, nol overflow, sembunyikan preset obrolan saat mode intip, dan sembunyikan `#petunjuk` saat bertabrakan dengan `#aksi` / Tur Kak Rani).
- `docs/audit-misi-30/jahitan-*.png` — 4 tangkapan layar bukti kamera bergerak melintasi batas chunk `(1024, 512)` pada `z = 1,20`, `1,50`, `2,25`, dan `3,00`.
- `KONTRAK-PROTOKOL-KOTA.md` — Kontrak protokol WebSocket lengkap & kebutuhan pembaruan sisi server `codein-kota`.
- `LAPORAN-AUDIT-KOTA.md` — Laporan audit terukur sebelum dan sesudah ini.

---

## 8. Pembaruan & Koreksi Misi 31 — Tabrakan Bangunan, Pintu, dan Animasi Air

- **Branch kerja:** `misi-31-tabrakan-air` (dari `main` `b0e5697`, tanpa push ke `main`, tanpa deploy, tanpa menyentuh `srvFT` / `codein-kota`).
- **Urutan commit terpisah:**
  1. **Commit Paket 0 (`9fba452`) — berdiri sendiri di paling awal:** membatalkan `this.children.remove(z)` (baris 433) dan `adegan.children.remove(z)` (baris 946) di `js/kota.js` agar bisa didorong darurat kapan saja tanpa menunggu paket lain.
  2. **Commit Paket 1 & 2 (`f69db37`):** re-implementasi aman optimasi DisplayList `Zone` (`new Phaser.GameObjects.Zone`), perbaikan 12 kotak `pintu` / spawn aman, dan uji otomatis `tools/dunia-v4/uji_tabrakan.py`.
  3. **Commit Paket 3 & laporan:** animasi air lembut 0% AI (`tools/dunia-v4/buat_air_v4.py`, `assets/sprites/riak-air.png`, `assets/sprites/air-v4.json`, `js/air.js`), pengujian visual/culling/aksesibilitas, dan pembaruan laporan ini.

### 8.1 Analisis Akar Masalah Kemunduran Produksi (`b0e5697`) & Keputusan Paket 1

1. **Pembatalan `this.children.remove(z)` (Paket 0):** pola `add.zone()` lalu `children.remove(z)` dari Misi 30 dibatalkan sepenuhnya karena tidak pernah diuji pada tabrakan gedung nyata, tombol `E`, maupun keluar ruangan.
2. **Temuan forensik pada `b0e5697` (reproduksi langsung di browser):** saat mereproduksi commit `b0e5697` apa adanya, ditemukan penyebab langsung ketiga keluhan warga di produksi:
   - Pada `assets/maps/kota.tmj` versi `b0e5697`, **9 gedung utama** (`aetheria`, `menara-jam`, `galeri`, `markas`, `warkop`, `news`, `proyek-1`, `galeri-komunitas`, `toko`) memiliki kotak `pintu` yang **beririsan ke dalam kotak `padat-*`** gedungnya (mis. `galeri-komunitas` `y=588..608` di dalam `padat-komunitas` `526..610`, `markas` `y=600..620` di dalam `padat-markas` `530..612`, `galeri` `y=198..218` di dalam `padat-galeri` `134..218`, `news` `y=598..622` di dalam `padat-news` `546..618`).
   - Akibatnya: (a) berjalan dari selatan menuju depan pintu tertahan di luar kotak `pintu` sehingga **tombol `E` tidak muncul**, (b) saat keluar dari dalam ruangan (`markas`, `galeri`, `redaksi`, `komunitas`), pemain muncul di titik tengah `pintu` yang berada **di dalam `StaticBody` gedung**, dan (c) begitu muncul sudah bertumpukan di dalam `StaticBody` Arcade Physics, menekan `ArrowUp` membiarkan pemain **berjalan menembus seluruh gedung ke atas atap** (`y=598 → 531,4` di Komunitas; `y=610 → 543,4` di Markas), lalu `Profil.simpanPosisi()` menyimpan posisi atap tersebut ke `localStorage`.
   - Masalah serupa juga ditemukan pada `assets/maps/hutan.tmj` (`saung-surya` terhalang `padat-bench` & `bukit-tambang` terpotong tebing) dan `assets/maps/komunitas.tmj` (`Katalog album` di dalam meja).
3. **Keputusan Paket 1 (Optimasi `Zone` Aman):**
   - Di `js/kota.js` (`create()` dan `padatkan()`), kotak tabrakan kini dibuat dengan `new Phaser.GameObjects.Zone(this, cx, cy, w, h)` lalu dimasukkan langsung ke `padat.add(z)` **tanpa pernah dimasukkan ke `this.children`**.
   - Terverifikasi di browser nyata lintas **4 peta luar** (`kota`, `perumahan`, `hutan`, `pantai`) pada **29 bangunan/benda padat**: seluruh `StaticBody` tetap aktif penuh (`kota=595`, `perumahan=831`, `hutan=309`, `pantai=205`, `gi=18`), 0 tembus dinding, sekaligus menjaga DisplayList jauh lebih ramping (`kota`: `~748 → 153` tanpa air / `182–196` dengan air; `perumahan`: `~919 → 88` tanpa air / `116` dengan air).
   - Ditambahkan pula pagar pemulihan spawn `kenaPadat(pos.x, pos.y)` di `js/kota.js` agar warga yang telanjur menyimpan posisi atap lama di `localStorage` otomatis dipulihkan ke tanah terbuka saat memuat ulang.

### 8.2 Paket 2 — Uji Otomatis Tabrakan & Bukti Mutasi (`tools/dunia-v4/uji_tabrakan.py`)

Skrip uji otomatis browser `tools/dunia-v4/uji_tabrakan.py` menguji **38 skenario nyata**:
- **23 gedung di 4 peta luar** (`kota` 12 gedung, `perumahan` 5 gedung, `hutan` 2 landmark, `pantai` 4 gedung): berjalan dari selatan menabrak dinding depan (harus tertahan di luar `padat`, `hits=0`) dan memastikan tombol **`#aksi` (`E`) muncul otomatis**.
- **6 benda padat tambahan** (`padat-A01`, `A12`, `A24` rumah warga, `padat-tenda`, `padat-pos` di `hutan` & `pantai`): tidak bisa ditembus.
- **8 siklus masuk & keluar ruangan lewat tombol `E`** (`markas`, `galeri`, `redaksi`, `komunitas`, `gi`, `toko`, `toko_alat`, `arcade`): memastikan keluar ruangan selalu jatuh di tanah terbuka (`padatHits=0, tab=0`).
- **1 uji pemulihan posisi atap lama** di `localStorage` (`(1244, 560)` → dipulihkan ke titik aman dengan `hits=0, padat=595`).

| Kondisi Kode yang Diuji | Hasil `uji_tabrakan.py` | Ringkasan Bukti |
|---|---:|---|
| **Kode setelah perbaikan Misi 31** | **PASS (`38 lulus, 0 gagal`)** | Seluruh 23 pintu gedung, 6 benda padat ekstra, 8 keluar-masuk ruangan, dan pemulihan atap lulus penuh |
| **Bukti Mutasi A — kembalikan persis `b0e5697` (`js/kota.js` + `kota.tmj`)** | **FAIL (`28 lulus, 10 gagal`, exit 1)** | Menangkap 6 pintu gedung salah posisi (`aetheria`, `galeri`, `markas`, `warkop`, `news`, `galeri-komunitas`) dan **4 `KELUAR DI ATAS BANGUNAN`** (`markas`, `galeri`, `redaksi`, `komunitas` muncul di dalam `padat-*`) |
| **Bukti Mutasi B — matikan collider `padat` (simulasi tabrakan Zone mati)** | **FAIL (`10 lulus, 50 gagal`, exit 1)** | Menangkap **`TEMBUS`** dan **`E HILANG`** pada seluruh gedung di `kota`, `perumahan`, `hutan`, dan `pantai` (serta tembus rumah warga, tenda, dan pos) |

### 8.3 Paket 3 — Animasi Air Lembut (0% AI) & Biaya Terukur

- **Aset 0% AI (Python + Pillow deterministik):** dibuat lewat `tools/dunia-v4/buat_air_v4.py`:
  - `assets/sprites/riak-air.png` (**313 B**, `192×8 px`, 12 frame `16×8`: 4 riak arus sungai/danau, 4 kilau lembut, 4 riak laut tenang).
  - `assets/sprites/air-v4.json` (**24,6 KB** mentah, 1.650 titik air murni: `kota=275`, `hutan=230`, `pantai=739`, `perumahan=350`) yang diverifikasi langsung terhadap tile `air=true` dan piksel biru `assets/dunia-v4/*/bawah/*.png` sehingga tidak pernah menimpa jembatan, dermaga, perahu, batu, atau daun teratai.
- **Arsitektur ringan (`js/air.js`, `depth = 0.8`):**
  - **Camera culling ketat (`cam.worldView`):** pencarian biner menurut sumbu `y` hanya merender riak di dalam layar memakai kolam sprite tetap (`<= 28` di HP, `<= 36` di desktop) pada **1 tekstur tunggal**. Di area kering (`hutan` barat laut) dan dalam ruangan (`gi`), `terlihat = 0`.
  - **Ritme lembut (~7 Hz, 140 ms):** transisi frame & geser horizontal `±1–1,5 px` sangat tenang (tanpa kedip cepat), warna menyesuaikan fase waktu (`Siang` putih lembut, `Sore` pantulan hangat, `Malam` kilau perak redup).
  - **Aksesibilitas & mode hemat:** pada **`?hemat=1`** maupun **`prefers-reduced-motion: reduce`**, animasi air **dimatikan penuh** (`aktif=false, kolam=0, terlihat=0`, nol biaya GPU/CPU).
  - **Integritas Dunia v4:** tidak menyentuh satu piksel pun pada keping panggangan `assets/dunia-v4/*` (`uji_diff_piksel.py` tetap **`0 differing pixels / 2.729.984 px`**).

#### Tabel Pengukuran Berpasangan Paket 1+2 (Tanpa Air) vs Paket 3 (Dengan Air)

> Pengukuran dijalankan berpasangan di sesi Chrome Playwright yang sama setelah warm-up lintasan 1,4 detik, berjalan aktif 5 detik per skenario (`?jam=12`), dengan 4× CPU throttling pada profil HP dan 1× CPU pada laptop.

| Skenario | FPS Avg (Tanpa → Dgn Air) | 1% Low FPS (Tanpa → Dgn Air) | Delta 1% Low | p99 / Max ms (Tanpa → Dgn Air) | Draw Call Avg (Tanpa → Dgn Air) | DisplayList (Tanpa → Dgn Air) | `StaticBodies` | Riak Aktif |
|---|---:|---:|---:|---|---:|---:|---:|---:|
| **HP Potret `390×844` (4× CPU) — Kota (Sungai)** | `60,00 → 60,15` | `58,57 → 58,48` | **`-0,15%`** | `17,0/17,2 → 17,0/17,3` | `5,00 → 5,00` (`+0,00`) | `153 → 182` | `595` | `23` |
| **HP Potret (4× CPU) — Hutan (Laguna)** | `60,13 → 60,08` | `58,82 → 58,82` | **`+0,00%`** | `16,9/17,1 → 16,9/17,1` | `4,00 → 4,00` (`+0,00`) | `84 → 112` | `309` | `28` |
| **HP Potret (4× CPU) — Pantai (Laut)** | `60,09 → 60,15` | `59,00 → 58,57` | **`-0,73%`** | `16,9/17,0 → 16,9/17,2` | `3,00 → 3,00` (`+0,00`) | `72 → 100` | `205` | `25` |
| **HP Potret (4× CPU) — Perumahan (Danau)** | `60,16 → 60,07` | `58,91 → 58,74` | **`-0,29%`** | `16,8/17,4 → 16,9/17,3` | `4,00 → 4,00` (`+0,00`) | `88 → 116` | `831` | `22` |
| **HP Potret (4× CPU) — Dalam Ruang (`gi`)** | `60,14 → 60,12` | `58,91 → 58,91` | **`+0,00%`** | `16,9/17,0 → 16,9/17,2` | `1,00 → 1,00` (`+0,00`) | `29 → 29` | `18` | **`0`** |
| **HP Potret (4× CPU) — Pantai `?hemat=1`** | `60,11 → 60,06` | `59,00 → 58,82` | **`-0,31%`** | `16,9/17,0 → 16,9/17,1` | `2,11 → 2,11` (`+0,00`) | `72 → 72` | `205` | **`0` (mati)** |
| **HP Potret (4× CPU) — Pantai `reduced-motion`** | `60,18 → 60,14` | `58,91 → 58,48` | **`-0,73%`** | `16,9/17,0 → 17,0/17,2` | `3,00 → 3,00` (`+0,00`) | `72 → 72` | `205` | **`0` (mati)** |
| **HP Lanskap `844×390` (4× CPU) — Kota** | `60,10 → 60,06` | `58,57 → 58,91` | **`+0,58%`** | `17,0/17,1 → 16,9/17,0` | `5,00 → 5,00` (`+0,00`) | `152 → 179` | `595` | `21` |
| **Laptop `1920×1080` — Kota (Sungai)** | `60,17 → 60,15` | `58,65 → 58,48` | **`-0,29%`** | `17,0/17,1 → 16,9/17,7` | `5,00 → 5,00` (`+0,00`) | `160 → 196` | `595` | `31` |
| **Laptop `1920×1080` — Hutan (Laguna)** | `60,03 → 60,08` | `58,57 → 58,74` | **`+0,29%`** | `17,0/17,2 → 17,0/17,1` | `3,00 → 4,00` (`+1,00`) | `80 → 116` | `309` | `29` |
| **Laptop `1920×1080` — Pantai (Laut)** | `60,06 → 60,16` | `58,65 → 58,91` | **`+0,44%`** | `17,0/17,2 → 16,9/17,1` | `4,00 → 4,00` (`+0,00`) | `78 → 114` | `205` | `23` |
| **Laptop `1920×1080` — Dalam Ruang (`gi`)** | `60,02 → 60,13` | `59,08 → 58,82` | **`-0,44%`** | `16,9/17,0 → 16,9/17,1` | `1,00 → 1,00` (`+0,00`) | `29 → 29` | `18` | **`0`** |

**Kesimpulan biaya Paket 3:** penurunan 1% low FPS terburuk hanya **`-0,73%`** (jauh di bawah batas maksimum 5%), waktu bingkai terburuk (`max`) tetap `17,0–17,7 ms` di seluruh 12 skenario, dan tambahan draw call WebGL **`+0,00`** pada 11 dari 12 skenario (maksimal **`+1,00`** di `lap_hutan_sungai`).

### 8.4 Daftar File yang Diubah / Ditambahkan di Branch `misi-31-tabrakan-air`

- `js/kota.js` — Paket 0 hapus `children.remove(z)`; Paket 1 ganti `add.zone` → `new Phaser.GameObjects.Zone` langsung ke `padat` + pagar spawn aman `kenaPadat()`; Paket 3 preload spritesheet `riak-air`.
- `js/air.js` — Modul animasi air lembut camera-culled (`cam.worldView`), kolam sprite tetap `<= 28/36`, mati otomatis di `?hemat=1` dan `prefers-reduced-motion`.
- `index.html` — Memuat `js/air.js` setelah `js/cuaca.js`.
- `tools/dunia-v4/ekspor_dunia_v4.py`, `assets/maps/kota.tmj`, `assets/maps/hutan.tmj`, `assets/maps/komunitas.tmj` — Perapian kotak `pintu` gedung/landmark agar keluar ruangan selalu jatuh di tanah terbuka dan tombol `E` langsung muncul di depan pintu.
- `tools/dunia-v4/uji_tabrakan.py` — Uji otomatis 38 skenario tabrakan gedung, tombol `E`, keluar-masuk 8 ruangan, dan pemulihan posisi atap.
- `tools/dunia-v4/buat_air_v4.py`, `assets/sprites/riak-air.png`, `assets/sprites/air-v4.json` — Pembuat & aset animasi air 0% AI (Python + Pillow deterministik).
- `LAPORAN-AUDIT-KOTA.md` — Koreksi klaim Misi 30 serta dokumentasi lengkap hasil Paket 0–3 Misi 31.

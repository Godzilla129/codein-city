# Kontrak Protokol Kehadiran CodeIn City (`codein-kota`)

Dokumen ini menetapkan kontrak WebSocket antara client `codein-city` (`js/ramai.js`) dan layanan kehadiran real-time `codein-kota` (`wss://live.codeinhub.my.id`, port lokal `8790` di server).

> **Catatan ruang lingkup Misi 30:** Layanan `codein-kota` berada di luar repositori ini dan **tidak diubah** pada Misi 30. Dokumen ini menjadi spesifikasi eksak untuk pembaruan server berikutnya (oleh maintainer backend/server) agar kehadiran di seluruh peta Dunia v4 / Misi 29 serta status kegiatan pemain lain aktif penuh.

---

## 1. Ringkasan Temuan Audit (Latar Belakang)

Berdasarkan uji dua tab terhadap `wss://live.codeinhub.my.id` pada 14 Desember 2026 (rincian frame lengkap ada di `LAPORAN-AUDIT-KOTA.md` bagian B1):

1. **Daftar ruangan server tertinggal di versi v30.** Server saat ini hanya meneruskan pesan `ruang` untuk `kota`, `markas`, `galeri`, `redaksi`, `perumahan`, `toko`, `komunitas`, dan `rumah-A01..A24`.
2. **Lima peta baru Dunia v4 & Misi 29 dibuang diam-diam oleh server:** saat client mengirim `{"t":"ruang","r":"gi",...}` (atau `hutan`, `pantai`, `arcade`, `toko_alat`), server tidak meneruskan `ruang` ke klien lain dan tidak mengirim `tolak`. Akibatnya, dua pemain yang sama-sama masuk `gi` tidak saling melihat karena state `o.r` di masing-masing klien masih tertahan di ruang sebelumnya.
3. **Status kegiatan belum dikirim/diteruskan:** protokol lama hanya membawa koordinat dan arah (`x`, `y`, `a`, `j`), sehingga pemain lain tidak bisa melihat saat seorang warga sedang memancing, berkebun, duduk, atau membaca.

---

## 2. Pesan Protokol yang Berlaku Saat Ini

Transport: WebSocket teks JSON (`UTF-8`), stateless di memori (tanpa database dan tanpa riwayat obrolan).
Nama tipe pesan jabat tangan awal dari server di kabel (*wire*) adalah **`"halo"`** (sering disebut "salam" dalam catatan narasi).

### 2.1 Client → Server

| Tipe (`t`) | Field | Wajib | Keterangan |
|---|---|---|---|
| `gabung` | `n` (string), `k` (int), `r` (string), `x` (int), `y` (int), `g` *(baru, opsional)* | Ya (pesan pertama setelah `open`) | Mendaftarkan sesi pemain di ruang `r` pada posisi `(x, y)` dengan nama `n` dan indeks karakter `k`. |
| `gerak` | `x` (int), `y` (int), `a` (int `0..3`), `j` (`0\|1`), `g` *(baru, opsional)* | Saat bergerak / berubah | Mengirim pembaruan posisi, arah hadap, status berjalan, dan (hanya bila berubah) status kegiatan `g`. |
| `ruang` | `r` (string), `x` (int), `y` (int), `g` *(baru, opsional)* | Saat pindah peta | Mengumumkan perpindahan pemain ke peta/ruang `r` pada titik masuk `(x, y)`. |
| `obrol` | `s` (string) | Saat mengirim chat | Mengirim pesan obrolan singkat (maks 120 karakter). |

Contoh payload Client → Server:
```json
{"t":"gabung","n":"Raka","k":3,"r":"kota","x":992,"y":688}
{"t":"gerak","x":1004,"y":688,"a":2,"j":1}
{"t":"gerak","x":1010,"y":688,"a":0,"j":0,"g":"mancing"}
{"t":"ruang","r":"gi","x":192,"y":204}
{"t":"obrol","s":"Halo dari dalam GI!"}
```

### 2.2 Server → Client

| Tipe (`t`) | Field | Penerima | Keterangan |
|---|---|---|---|
| `halo` | `id` (int/string), `orang` (array objek pemain), `jumlah` (int) | Pengirim `gabung` | Konfirmasi sesi tersambung beserta daftar pemain lain yang sedang daring. Setiap item di `orang` memuat `{id, n, k, r, x, y, a}` dan (opsional) `g`. |
| `masuk` | `o` (`{id, n, k, r, x, y, a[, g]}`), `jumlah` (int) | Semua klien lain | Memberi tahu ada pemain baru bergabung beserta ruang awalnya `r`. |
| `keluar` | `id`, `jumlah` (int) | Semua klien lain | Pemain terputus / menutup tab. |
| `gerak` | `id`, `x`, `y`, `a`, `j`, `g` *(baru, opsional)* | Klien lain di ruang `r` yang sama | Pembaruan posisi/arah/kegiatan pemain `id`. |
| `ruang` | `id`, `r`, `x`, `y`, `g` *(baru, opsional)* | Semua klien lain | Memperbarui ruang aktif pemain `id` agar klien di ruang lama membuang sprite dan klien di ruang baru memasang sprite. |
| `obrol` | `id`, `n`, `s` | Semua klien (termasuk pengirim) | Menampilkan baris obrolan di `#obrol-log`, dan menampilkan balon ucapan di atas kepala pemain jika sedang berada di ruang yang sama (`o.s` terpasang). |
| `tolak` | `s` (string) | Pengirim | Pesan kesalahan (mis. batas laju chat, kata terlarang, atau pesan tak valid). |

Contoh payload Server → Client:
```json
{"t":"halo","id":328,"orang":[{"id":327,"n":"Raka","k":3,"r":"kota","x":992,"y":688,"a":0,"g":"mancing"}],"jumlah":2}
{"t":"masuk","o":{"id":328,"n":"Sinta","k":5,"r":"kota","x":992,"y":688,"a":0},"jumlah":2}
{"t":"ruang","id":328,"r":"gi","x":192,"y":204}
{"t":"gerak","id":328,"x":210,"y":204,"a":2,"j":1}
{"t":"gerak","id":328,"x":210,"y":204,"a":0,"j":0,"g":"baca"}
{"t":"obrol","id":328,"n":"Sinta","s":"Halo dari dalam GI!"}
{"t":"keluar","id":328,"jumlah":1}
{"t":"tolak","s":"Tunggu sebentar sebelum mengirim pesan lagi."}
```

---

## 3. Perubahan yang Dibutuhkan di Sisi Server (`codein-kota`)

### 3.1 Perbarui Allowlist Ruang (`ruang_sah`)

Tambahkan 5 peta Dunia v4 & Misi 29 ke daftar ruang yang diterima pada pesan `gabung` dan `ruang`:

- **Daftar lengkap 12 ruang permanen:**
  `kota`, `markas`, `galeri`, `redaksi`, `perumahan`, `toko`, `komunitas`, **`hutan`**, **`pantai`**, **`toko_alat`**, **`arcade`**, **`gi`**
- **Pola rumah warga (tetap):**
  `^rumah-A(0[1-9]|1[0-9]|2[0-4])$` (`rumah-A01` s.d. `rumah-A24`)
- **Penanganan ruang tidak sah:**
  - Pada `gabung`: jatuhkan ke `"kota"` (atau tolak dengan `tolak`) dan catat peringatan di log server.
  - Pada `ruang`: jangan dibuang tanpa jejak di log; log warning dengan nilai `r` dan opsional kirim `{"t":"tolak","s":"Ruangan belum dikenali server."}` agar ketidaksinkronan versi client/server langsung terdeteksi.
- **Aturan penerusan:**
  - `ruang` **wajib** diteruskan ke seluruh klien lain (bukan hanya klien di ruang tujuan) agar klien di ruang asal langsung membuang sprite pemain yang baru keluar, dan klien di ruang tujuan langsung memasang sprite pemain yang baru masuk.
  - `gerak` diteruskan hanya ke klien lain yang memiliki `r` sama dengan pengirim (menghemat bandwidth dan mencegah koordinat interior merusak posisi di peta luar).
  - `halo` dan `masuk` **wajib** selalu menyertakan field `r` milik setiap pemain.

### 3.2 Dukungan Field Kegiatan `g`

Tambahkan field opsional `g` (status kegiatan pemain) pada state pemain di memori server:

- **Nilai sah (allowlist ketat — 6 nilai saja):**
  `diam`, `jalan`, `mancing`, `kebun`, `duduk`, `baca`
- **Default:** `"diam"` saat pemain bergabung tanpa `g`, dan reset ke `"diam"` saat pemain berpindah ruang lewat `ruang` (kecuali `ruang` membawa `g` yang sah).
- **Saat menerima `gerak`:**
  - Jika field `g` hadir dan termasuk allowlist 6 nilai, perbarui `state[id].g = m.g` dan ikutkan `"g": m.g` pada broadcast `gerak`.
  - Jika field `g` tidak hadir pada `gerak`, **pertahankan** `state[id].g` yang ada (atau biarkan tidak dikirim ulang di broadcast, karena client hanya mengirim `g` saat status berubah).
  - Jika field `g` hadir tetapi tidak valid (bukan salah satu dari 6 nilai), abaikan/buang field `g` secara diam-diam (jangan putuskan koneksi).
- **Saat mengirim `halo` dan `masuk`:**
  - Sertakan `"g": state[id].g` bila bukan `"diam"` (atau selalu sertakan `"g"` untuk konsistensi) sehingga pemain yang baru datang ke sungai/kolam langsung melihat pemain lain yang sudah lebih dulu memancing.

---

## 4. Batas Nilai, Validasi, dan Batas Laju

| Parameter | Validasi & Batas Nilai | Batas Laju / Keamanan |
|---|---|---|
| Ukuran frame WS masuk | Maks **512 byte** (JSON teks UTF-8) | Tolak / abaikan frame berlebih |
| `n` (nama) | String bersih, tanpa karakter kontrol/HTML, panjang `1..16` karakter | Disanitasi di server; client juga hanya menulis lewat `textContent` |
| `k` (karakter) | Integer `0..11` | Clamp / default `0` |
| `r` (ruang) | Hanya 12 ruang permanen + `rumah-A01..A24` | Validasi allowlist ketat |
| `x`, `y` (posisi) | Integer finit `0..4096` | Clamp ke rentang valid |
| `a` (arah) | Integer `0..3` (`0=bawah, 1=kiri, 2=kanan, 3=atas`) | `int(a) & 3` |
| `j` (jalan) | `0` atau `1` | `1 if j else 0` |
| `g` (kegiatan) | Allowlist: `diam`, `jalan`, `mancing`, `kebun`, `duduk`, `baca` | Nilai lain dibuang |
| `s` (`obrol`) | String `1..120` karakter, lolos saringan kata kasar | **Maks 1 pesan / 2 detik** per koneksi (balas `tolak` jika terlalu cepat) |
| Laju `gerak` | Client throttle maks **10 pesan/detik** (interval ≥ 100 ms), hanya saat berubah | Server batas aman **≤ 15 pesan/detik** per koneksi (buang selebihnya) |
| Laju `ruang` | Client hanya kirim saat pindah peta | Server batas aman **≤ 5 pesan / 10 detik** per koneksi |
| `Origin` HTTP handshake | Wajib `https://codeinhub.my.id` di produksi | Tolak origin asing dengan HTTP `403` |
| Endpoint sehat lokal | `GET http://127.0.0.1:8790/sehat` → `"ok <N>"` | Hanya bind `127.0.0.1` untuk dibaca NewsAgent `/api/kota/ramai` |

---

## 5. Kompatibilitas Mundur (*Backward Compatibility*)

1. **Client baru (`js/ramai.js` Misi 30) × Server lama (v30):**
   - **Aman 100%, 0 error.** Server lama yang mengabaikan field `g` tetap menerima `gabung` dan `gerak` seperti biasa. Client menormalisasi `r` yang hilang/tak dikenal ke `"kota"` (dengan 1× `console.warn`) dan memakai fallback `g = "diam"`.
   - Begitu server diperbarui, 5 ruang baru (`gi`, `hutan`, `pantai`, `arcade`, `toko_alat`) dan visual kegiatan (`mancing`, `kebun`, `duduk`, `baca`) langsung aktif tanpa perlu deploy ulang client.
2. **Server baru × Client lama (pra-Misi 30):**
   - **Aman 100%, 0 error.** Client lama tidak mengirim `g` (server memakai default `"diam"`) dan mengabaikan field ekstra `g` bila dikirim oleh server di `halo`/`masuk`/`gerak`.
3. **Reconnect & anti-duplikat:**
   - Setiap menerima `halo`, client membersihkan seluruh entri `lain` sebelum membangun ulang sprite, sehingga reconnect atau pengiriman ulang `halo` tidak pernah menggandakan sprite atau label nama.

---

## 6. Checklist Uji Setelah Server Diperbarui

Setelah `kota_server.py` diperbarui di server (di luar Misi 30), verifikasi 5 hal berikut dengan 2 tab:
1. Kedua tab masuk `gi`, `hutan`, `pantai`, `arcade`, dan `toko_alat` → masing-masing menerima `{"t":"ruang","id":...,"r":...}` dan melihat 1 pemain lain.
2. Salah satu tab keluar dari `gi` ke `kota` → hilang di tab yang masih di `gi`, lalu muncul kembali saat keduanya di `kota`.
3. Salah satu tab memancing di tepi air → tab lain menerima `gerak` dengan `"g":"mancing"` dan melihat joran, senar, pelampung, serta ikon mancing di atas kepala pemain tersebut; saat berhenti memancing, menerima `"g":"diam"` dan joran hilang.
4. Tab yang baru bergabung saat pemain lain sedang memancing → menerima `"g":"mancing"` di payload `halo`.
5. Kirim pesan obrolan saat keduanya di dalam `gi` → pesan masuk `#obrol-log` dan balon ucapan muncul di atas kepala pengirim di dalam `gi`.

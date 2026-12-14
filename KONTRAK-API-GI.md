# Kontrak API · Galeri Investasi GI FT (Misi 29)

Dokumen kontrak API sisi klien (`js/gi.js`) untuk dipasang pada server CodeIn News (`news.codeinhub.my.id`) oleh Jull.  
Semua endpoint di bawah ini **wajib memiliki cadangan lokal** di `codein-city` (`js/gi.js` + `localStorage`) sehingga ruang Galeri Investasi GI FT tetap berjalan penuh meskipun server belum diperbarui atau `news.codeinhub.my.id` sedang tidak terjangkau.

## Kepatuhan Regulasi (Wajib)

- Seluruh materi, istilah, soal kuis, dan teks sertifikat mengacu pada **POJK No. 6/2026** dan **UU No. 8/1995** tentang Pasar Modal.
- **Dilarang** mengembalikan kode/ticker saham BEI nyata, harga pasar nyata, sinyal trading, atau rekomendasi beli/jual efek pada respons endpoint mana pun.
- Kunci jawaban (`kunci`) **tidak dikirim** oleh server pada `GET /api/gi/materi` (penilaian dilakukan server pada `POST /api/gi/kuis`; klien hanya memakai kunci lokal saat server tidak terjangkau / belum memiliki endpoint per pertemuan).
- Absen tatap muka SPM tetap memakai sistem acara yang sudah ada (`GET /api/acara`, `GET /api/acara/saya`, `POST /api/acara/hadir`, kategori `gi_ft`). Tidak ada endpoint absen baru.

## Konvensi Umum

- **Base URL**: `https://news.codeinhub.my.id` (lokal: `?api=http://127.0.0.1:<port>`).
- **Autentikasi warga**: header `Authorization: Bearer <Firebase ID Token>` + `X-NA: 1` (pola sama dengan `js/akun.js`).
- **Format**: `Content-Type: application/json`, UTF-8.
- **Galat**: `{ "error": "Pesan ramah bahasa Indonesia" }` dengan kode HTTP standar (`400`, `401`, `403`, `404`, `429`).

---

## 1. `GET /api/gi/materi`

Mengembalikan banner disclaimer wajib, daftar 10 istilah inti, dan daftar 5 pertemuan Sekolah Pasar Modal (SPM). Endpoint dapat diakses publik (tamu) maupun warga login (warga login ikut menerima status kelulusan).

- **Auth**: Opsional (`Authorization: Bearer <token>` bila sudah warga).
- **Cadangan lokal klien**: `ISTILAH_CADANGAN` dan `PERTEMUAN_CADANGAN` di `js/gi.js`.

### Respons `200 OK`

```json
{
  "disclaimer": "EDUKASI LITERASI PASAR MODAL — Materi di ruang ini disusun untuk pengenalan konsep dasar pasar modal & pencegahan investasi bodong bersama GI FT (POJK No. 6/2026 & UU No. 8/1995). Bukan saran, ajakan, maupun rekomendasi membeli atau menjual efek tertentu.",
  "istilah": [
    {
      "kode": "saham",
      "istilah": "Saham",
      "ringkas": "Bukti kepemilikan modal seseorang atau badan atas suatu perseroan terbatas (perusahaan terbuka).",
      "contoh": "Memiliki 1.000 dari 1.000.000 lembar saham berarti memiliki porsi kepemilikan 0,1% beserta hak suara dalam RUPS sesuai ketentuan."
    }
  ],
  "pertemuan": [
    {
      "id": 1,
      "judul": "Pasar Modal, Peran BEI dan OJK",
      "ringkas": "Apa itu pasar modal, peran BEI dan OJK, serta mengapa keduanya hadir melindungi masyarakat.",
      "materi": [
        "Paragraf ringkas konsep 1...",
        "Paragraf ringkas konsep 2..."
      ],
      "praktik": "Arahan tugas praktik yang mengarahkan ke Terminal Latihan secara terpisah.",
      "kuis": [
        {
          "idx": 0,
          "pertanyaan": "Apa fungsi utama pasar modal menurut kerangka UU No. 8/1995 tentang Pasar Modal?",
          "opsi": ["Opsi A", "Opsi B", "Opsi C", "Opsi D"]
        }
      ]
    }
  ],
  "sudah_lulus": false,
  "skor_lulus": null
}
```

> Catatan kompatibilitas mundur: bila server lama belum menyertakan medan `pertemuan`, `js/gi.js` otomatis memakai `PERTEMUAN_CADANGAN` untuk 5 pertemuan sambil tetap membaca `disclaimer` dan `istilah` dari server.

---

## 2. `GET /api/gi/kemajuan`

Mengambil status kemajuan 5 pertemuan SPM milik warga yang sedang login.

- **Auth**: Wajib (`Authorization: Bearer <token>`).
- **Cadangan lokal klien**: `localStorage["codein-city-gi-kemajuan"]`. Saat server terjangkau, klien menggabungkan kemajuan server dan lokal secara aman (status `lulus` dan skor tertinggi tidak diturunkan).

### Respons `200 OK`

```json
{
  "pertemuan": {
    "1": { "lulus": true, "skor": 5, "total": 5, "selesai_pada": "2026-12-14" },
    "2": { "lulus": true, "skor": 4, "total": 5, "selesai_pada": "2026-12-14" }
  },
  "jumlah_lulus": 2,
  "lulus_semua": false,
  "tanggal_lulus": null,
  "nomor_sertifikat": null
}
```

---

## 3. `POST /api/gi/kemajuan`

Menyimpan atau menyinkronkan kemajuan pertemuan SPM milik warga (misalnya saat warga menyelesaikan pertemuan dalam mode luring lalu kembali daring). Server tetap memvalidasi urutan pertemuan (`1..5`) dan menyimpan skor terbaik secara idempoten.

- **Auth**: Wajib (`Authorization: Bearer <token>`).
- **Cadangan lokal klien**: selalu tersimpan dulu di `localStorage["codein-city-gi-kemajuan"]`; kegagalan jaringan tidak mengganggu alur belajar.

### Permintaan

```json
{
  "pertemuan": 1,
  "skor": 5,
  "total": 5,
  "lulus": true
}
```

### Respons `200 OK`

```json
{
  "ok": true,
  "pertemuan": 1,
  "lulus": true,
  "skor": 5,
  "total": 5,
  "jumlah_lulus": 1,
  "lulus_semua": false,
  "lencana_baru": []
}
```

---

## 4. `POST /api/gi/kuis`

Menilai jawaban kuis (5 soal) untuk satu pertemuan tertentu (`pertemuan: 1..5`).

- **Auth**: Wajib (`Authorization: Bearer <token>`).
- **Aturan urutan (server-authoritative)**: pertemuan `n > 1` hanya boleh disubmit bila pertemuan `n - 1` sudah berstatus `lulus: true` (kecuali server menerima sinkronisasi berurutan). Bila belum terbuka, kembalikan `403`.
- **Ambang lulus**: `skor >= 4` dari `5` soal.
- **Hadiah & Lencana**:
  - Ketika **semua 5 pertemuan** lulus, server menganugerahkan lencana **`lulus-spm-gi-ft`** (*"Lulus SPM GI FT"*) dan mencatat `tanggal_lulus` serta `nomor_sertifikat` (idempoten, maksimal 1× per akun).
  - Kompatibilitas lama: bila permintaan dikirim tanpa medan `pertemuan`, server dapat tetap menilainya sebagai kuis 2L (pertemuan 5 / lencana `melek-pasar-modal`).
- **Cadangan lokal klien**: bila tamu belum login, jaringan putus, atau server mengembalikan error/404, `js/gi.js` menilai secara lokal terhadap `PERTEMUAN_CADANGAN`, menyimpan progres ke `localStorage`, dan membuka lencana lokal di `js/profil.js`.

### Permintaan

```json
{
  "pertemuan": 5,
  "jawaban": [1, 1, 2, 3, 2]
}
```

### Respons `200 OK`

```json
{
  "pertemuan": 5,
  "skor": 5,
  "total": 5,
  "lulus": true,
  "pembahasan": [
    {
      "idx": 0,
      "benar": true,
      "penjelasan": "Prinsip 2L OJK berarti Legal (berizin resmi) dan Logis (imbal hasil masuk akal sesuai risiko)."
    }
  ],
  "koin_dapat": 25,
  "lencana_baru": ["lulus-spm-gi-ft"],
  "lulus_semua": true,
  "nomor_sertifikat": "GIFT-SPM-20261214-4821"
}
```

---

## 5. `GET /api/gi/sertifikat`

Mengembalikan metadata resmi kartu sertifikat kelulusan SPM GI FT bagi warga yang telah lulus seluruh 5 pertemuan. Gambar PNG tetap dirender di sisi klien (`<canvas>` 2D pada `js/gi.js`) memakai metadata ini agar hemat beban server dan tetap berfungsi luring.

- **Auth**: Wajib (`Authorization: Bearer <token>`).
- **Cadangan lokal klien**: bila server tidak terjangkau atau belum memiliki endpoint ini, `js/gi.js` membentuk nomor sertifikat deterministik lokal (`GIFT-SPM-YYYYMMDD-XXXX`) dari nama profil dan tanggal kelulusan di `localStorage`, lalu merender PNG sertifikat secara langsung.

### Respons `200 OK` (sudah lulus 5 pertemuan)

```json
{
  "lulus": true,
  "nama": "Nama Warga",
  "program": "Sekolah Pasar Modal (SPM) GI FT · 5 Pertemuan",
  "tanggal_lulus": "2026-12-14",
  "nomor": "GIFT-SPM-20261214-4821",
  "lencana": "lulus-spm-gi-ft",
  "dasar_hukum": "POJK No. 6/2026 & UU No. 8/1995"
}
```

### Respons `403 Forbidden` (belum lulus seluruh 5 pertemuan)

```json
{
  "error": "Selesaikan seluruh 5 pertemuan Sekolah Pasar Modal GI FT untuk membuka sertifikat."
}
```

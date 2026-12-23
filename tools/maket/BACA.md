# Maket CodeIn

Peta di beranda `codeinhub.my.id` dimodelkan dengan Python di Blender, lalu dirender jadi gambar. Perambang hanya menampilkan
gambarnya, jadi tetap ringan di ponsel. Penampilnya `js/situs/maket.js`, alur ceritanya `js/situs/beranda.js`.

Isinya satu peta yang menyambung: Pantai Panjang dan benteng di Bengkulu, Kampus 1 UMB di Jalan Bali, lalu tanahnya berubah jadi
papan sirkuit tempat gedung CodeIn berdiri. Garis luarnya ada di `PETA` pada `dasar.py`. Di depannya laut dan Pulau Tikus, di
belakangnya kota kecil; keduanya ada di `sekitar.py` dan sengaja tidak ada yang berdiri di depan gedung.

| Berkas | Isi |
|---|---|
| `alat.py` | Bahan, bentuk, pohon, orang, kamera, dan cahaya pagi, sore, malam |
| `dasar.py` | Garis luar peta, garis pantai, tinggi pasir, sisi dan muka papan, komponen elektronik, lampu, bangku, motor, pagar |
| `papan_sirkuit.py` | Menggambar jalur tembaga, via, kaki gedung, dan tulisan cetakan di papan |
| `bengkulu.py`, `umb.py`, `codein.py`, `gerbang.py` | Isi tiap bagian, masing-masing satu fungsi `buat()` |
| `sekitar.py` | Laut, pasir, Pulau Tikus, kota kecil, jalan, mobil, dan dinding tepi papan |
| `dunia.py` | Perakitan semuanya dan luas gambarnya (`U0, V0, U1, V1`) |
| `render.py` | Gambar dasar, potongan dekat meja mahasiswa, dan petak tajam ke `hasil/` |
| `bingkai.json` | Letak kamera di tiap perhentian pada enam ukuran layar; `render.py` hanya merender petak yang terlihat dari sana |
| `orang_jalan.py` | Lembar gambar lima mahasiswa yang berjalan |
| `kemas.py`, `gambar_diam.py` | Ubah `hasil/` jadi WebP, `maket.json`, gambar diam, dan foto gedung di `assets/maket/`. Pudarnya kota dan laut di kejauhan juga di sini (`kabut`) |

## Mengubah bangunan

1. Pasang sekali: `pip install bpy cairocffi pillow numpy opencv-python-headless` (Python 3.13, tanpa perlu memasang aplikasi Blender).
2. Ubah bagiannya, misalnya `codein.py`. Kalau letak gedung bergeser, samakan `TAPAK` dan `UTAMA` di `papan_sirkuit.py`.
3. Jalankan `python papan_sirkuit.py`.
4. Hapus petak yang kena di `hasil/`, lalu jalankan `python render.py`.
5. Kalau orangnya berubah, jalankan `python orang_jalan.py`.
6. Jalankan `python kemas.py` dan `python gambar_diam.py`, lalu buka berandanya.

Satuan model adalah meter. Sumbu x mengarah ke kanan bawah layar, sumbu y ke kanan atas. Kalau letak gedung atau jalurnya
bergeser, samakan juga `HOP` dan label di `js/situs/beranda.js` serta `SERAT` di `js/situs/maket.js`. Garis pantai ditulis di tiga
tempat yang harus sama: `garis_pantai()` di `dasar.py`, `garis()` di `kemas.py`, dan `garis()` di `js/situs/maket.js`.

Kalau perhentian di `HOP` digeser jauh, perbarui `bingkai.json`: buka beranda, berhenti di tiap bagian, lalu baca `Maket.tujuan()`
di konsol peramban (`u`, `v` titik tengah kamera dalam meter, `m` piksel per meter).

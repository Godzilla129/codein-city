# Maket CodeIn

Peta di beranda `codeinhub.my.id` dimodelkan dengan Python di Blender, lalu dirender jadi gambar. Perambang hanya menampilkan
gambarnya, jadi tetap ringan di ponsel. Penampilnya `js/situs/maket.js`, alur ceritanya `js/situs/beranda.js`.

Isinya satu peta yang menyambung: pantai Bengkulu, Kampus 1 UMB di Jalan Bali, lalu tanahnya berubah jadi papan sirkuit tempat
gedung CodeIn berdiri. Garis luarnya ada di `PETA` pada `dasar.py`.

| Berkas | Isi |
|---|---|
| `alat.py` | Bahan, bentuk, pohon, orang, kamera, dan cahaya pagi, sore, malam |
| `dasar.py` | Garis luar peta, sisi dan muka papan, komponen elektronik, lampu, bangku, motor, pagar |
| `papan_sirkuit.py` | Menggambar jalur tembaga, via, kaki gedung, dan tulisan cetakan di papan |
| `bengkulu.py`, `umb.py`, `codein.py`, `gerbang.py` | Isi tiap bagian, masing-masing satu fungsi `buat()` |
| `dunia.py` | Perakitan semuanya |
| `render.py` | Gambar dasar dan petak tajam ke `hasil/` |
| `detail.py` | Potongan yang dilihat dari dekat (meja mahasiswa), dua kali lebih rapat |
| `orang_jalan.py` | Lembar gambar lima mahasiswa yang berjalan |
| `kemas.py`, `gambar_diam.py` | Ubah `hasil/` jadi WebP, `maket.json`, gambar diam, dan foto gedung di `assets/maket/` |

## Mengubah bangunan

1. Pasang sekali: `pip install bpy cairocffi pillow` (Python 3.13, tanpa perlu memasang aplikasi Blender).
2. Ubah bagiannya, misalnya `codein.py`. Kalau letak gedung bergeser, samakan `TAPAK` dan `UTAMA` di `papan_sirkuit.py`.
3. Jalankan `python papan_sirkuit.py`.
4. Hapus petak yang kena di `hasil/`, lalu jalankan `python render.py`.
5. Kalau orangnya berubah, jalankan `python orang_jalan.py`.
6. Jalankan `python kemas.py` dan `python gambar_diam.py`, lalu buka berandanya.

Satuan model adalah meter. Sumbu x mengarah ke kanan bawah layar, sumbu y ke kanan atas. Kalau letak gedung atau jalurnya
bergeser, samakan juga `HOP` dan label di `js/situs/beranda.js` serta `SERAT` di `js/situs/maket.js`.

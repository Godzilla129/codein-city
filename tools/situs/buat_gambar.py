#!/usr/bin/env python3
"""Potong gambar untuk halaman depan dari lukisan CodeIn City (assets/dunia-v4/kota), supaya situs dan kotanya selalu satu rupa.

Hasil (assets/situs/): latar-kota.webp (latar beranda sebelum kota hidup menyala), kaki-kota.webp (kaki tiap halaman),
tempat-galeri.webp dan tempat-gi.webp (pembuka halaman Acara dan Galeri Investasi). Jalankan ulang tiap kali peta kota diekspor:
    python3 tools/situs/buat_gambar.py
Butuh Pillow."""
from pathlib import Path

from PIL import Image

AKAR = Path(__file__).resolve().parents[2]
KEPING, LEBAR, TINGGI = 512, 1984, 1376
POTONG = {  # nama: (kiri, atas, kanan, bawah) dalam piksel peta
    "latar-kota": (512, 340, 1472, 940),
    "kaki-kota": (0, 446, 1984, 646),
    "tempat-galeri": (1152, 476, 1336, 612),
    "tempat-gi": (1540, 412, 1724, 548),
}


def peta():
    m = Image.new("RGBA", (LEBAR, TINGGI), "#62A145")
    for lapis in ("bawah", "atas"):
        for f in sorted((AKAR / "assets/dunia-v4/kota" / lapis).glob("c_*_*.webp")):
            _, c, r = f.stem.split("_")
            k = Image.open(f).convert("RGBA")
            m.alpha_composite(k, (int(c) * KEPING, int(r) * KEPING))
    return m.convert("RGB")


if __name__ == "__main__":
    m = peta()
    for nama, kotak in POTONG.items():
        keluar = AKAR / "assets/situs" / f"{nama}.webp"
        m.crop(kotak).save(keluar, lossless=True, method=6)
        print(f"{keluar.relative_to(AKAR)}  {kotak[2] - kotak[0]}x{kotak[3] - kotak[1]}  {keluar.stat().st_size / 1024:.0f} KB")

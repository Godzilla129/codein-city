"""Potongan yang dilihat dari dekat, dirender dua kali lebih rapat dari petak biasa. Tambah baris di POTONG kalau ada sudut lain yang perlu tajam."""
import os, time
from dunia import *
HASIL = os.path.join(os.path.dirname(os.path.abspath(__file__)), "hasil")
POTONG = {"kumpul": ("pagi", 38., -56.5, 40., 25.)}          # nama: (suasana, u kiri, v bawah, lebar, tinggi) dalam meter
bangun(); siap(40); os.makedirs(HASIL + "/detail", exist_ok=True)
for n, (s, u, v, w, h) in POTONG.items():
    f = f"{HASIL}/detail/{n}.png"
    if not os.path.exists(f): t = time.time(); suasana(s); kamera(u, v, u + w, v + h, 48); render(f); print(n, round(time.time() - t), flush=True)

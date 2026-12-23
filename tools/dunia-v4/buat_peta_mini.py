"""Peta mini Pusat Kota untuk layar masuk (js/masuk.js): satu piksel = rata-rata 8 x 8 piksel lukisan.
Jalankan setiap kali lukisan di assets/dunia-v4/kota/ berubah, supaya kotak-kotak saat masuk kota tetap cocok dengan kotanya.

    python tools/dunia-v4/buat_peta_mini.py      (butuh: pip install pillow)
"""
import json
import os

from PIL import Image

KOTA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "assets", "dunia-v4", "kota")
L, T, KECIL = 1984, 1376, 8      # sama dengan L, T, KECIL di js/masuk.js

m = json.load(open(os.path.join(KOTA, "manifest.json"), encoding="utf-8"))
peta = Image.new("RGBA", (L, T), (20, 24, 48, 255))
for lapis in ("bawah", "atas"):
    for k in m[lapis]:
        peta.alpha_composite(Image.open(os.path.join(KOTA, lapis, f"{k['id']}.webp")).convert("RGBA"), (k["x"], k["y"]))
peta.convert("RGB").resize((L // KECIL, T // KECIL), Image.BOX).save(os.path.join(KOTA, "kecil.webp"), quality=90, method=6)
print("kecil.webp", os.path.getsize(os.path.join(KOTA, "kecil.webp")) // 1024, "KB")

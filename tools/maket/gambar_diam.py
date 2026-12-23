"""Gambar yang diturunkan dari hasil render: diam.webp (tampil sebelum maketnya hidup) dan gambar gedung untuk halaman Hosting, Acara, dan Galeri Investasi."""
import os; from PIL import Image
S = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(S, "hasil"); A = os.path.join(S, "..", "..", "assets", "maket")
KU, SE, CE = .70710678, .54463904, .83867057; U0, V1 = -48., 42.
def layar(x, y, z): return (x + y) * KU, (y - x) * KU * SE + z * CE
# diam.webp: sama dengan perhentian "sambut" di js/situs/beranda.js (titik 123.5, -2.45, 0 dan luas 268 x 164 meter)
u, v = layar(123.5, -2.45, 0); g = Image.open(f"{D}/dasar/pagi.png").convert("RGBA"); k = 8
g = g.crop(tuple(round(q) for q in ((u - 134 - U0) * k, (V1 - v - 82) * k, (u + 134 - U0) * k, (V1 - v + 82) * k)))
for n, w in (("diam", 1800), ("diam-900", 900)): g.resize((w, round(w * 164 / 268)), Image.LANCZOS).save(f"{A}/{n}.webp", quality=80, alpha_quality=80, method=6)
P = 24; T = 1024
for n, (x, y, z) in {"hosting": (173.5, -33, 4), "galeri": (207, 8, 5), "gi": (218, -35, 5.4)}.items():
    u, v = layar(x, y, z); w, h = 44, 33; hasil = Image.new("RGBA", (w * P, h * P), (233, 234, 231, 255)); x0, y0 = round((u - w / 2 - U0) * P), round((V1 - v - h / 2) * P)
    b = Image.open(f"{D}/dasar/sore.png").convert("RGBA"); hasil.alpha_composite(b.crop((x0 // 3, y0 // 3, x0 // 3 + w * 8, y0 // 3 + h * 8)).resize(hasil.size, Image.LANCZOS))      # pinggir yang tidak punya petak tajam
    for j in range(y0 // T, (y0 + h * P) // T + 1):
        for i in range(x0 // T, (x0 + w * P) // T + 1):
            f = f"{D}/sore/{i}_{j}.png"
            if os.path.exists(f): q = Image.open(f).convert("RGBA"); K = Image.new("RGBA", q.size, (233, 234, 231, 255)); K.alpha_composite(q); hasil.paste(K, (i * T - x0, j * T - y0))
    hasil.convert("RGB").save(f"{A}/tempat-{n}.webp", quality=84, method=6)

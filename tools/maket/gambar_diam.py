"""Gambar yang diturunkan dari hasil render: diam.webp (tampil sebelum petanya hidup) dan gambar gedung untuk halaman Hosting, Acara, dan Galeri Investasi."""
import os; from PIL import Image
from kemas import A, D, U0, V0, U1, V1, S, KU, SE, kabut
CE = .83867057
def layar(x, y, z): return (x + y) * KU, (y - x) * KU * SE + z * CE
# diam.webp: seluruh gambar dasar pagi. Ukuran dan letaknya di css/beranda.css (.latar > img) dihitung supaya pas dengan perhentian "sambut"
g = kabut(Image.open(f"{D}/dasar/pagi.png"), U0, V0, U1 - U0, V1 - V0, "pagi")
for n, w in (("diam", 1900), ("diam-950", 950)): g.resize((w, round(w * (V1 - V0) / (U1 - U0))), Image.LANCZOS).save(f"{A}/{n}.webp", quality=78, alpha_quality=80, method=6)
P = 24; T = 1024; LATAR = (222, 230, 226, 255)
for n, (x, y, z) in {"hosting": (173.5, -33, 4), "galeri": (207, 8, 5), "gi": (218, -35, 5.4)}.items():
    u, v = layar(x, y, z); w, h = 44, 33; u0, v0 = u - w / 2, v - h / 2; hasil = Image.new("RGBA", (w * P, h * P), LATAR)
    b = Image.open(f"{D}/dasar/sore.png"); k = b.width / (U1 - U0); b = b.crop((round((u0 - U0) * k), round((V1 - v0 - h) * k), round((u0 - U0 + w) * k), round((V1 - v0) * k)))
    hasil.alpha_composite(kabut(b, u0, v0, w, h, "sore").resize(hasil.size, Image.LANCZOS))      # pinggir yang tidak punya petak tajam
    for j in range(int((V1 - v0 - h) // S), int((V1 - v0) // S) + 1):
        for i in range(int((u0 - U0) // S), int((u0 + w - U0) // S) + 1):
            f = f"{D}/sore/{i}_{j}.png"
            if os.path.exists(f):
                q = kabut(Image.open(f), U0 + i * S, V1 - (j + 1) * S, S, S, "sore").resize((T, T), Image.LANCZOS); K = Image.new("RGBA", q.size, LATAR); K.alpha_composite(q); hasil.paste(K, (round((U0 + i * S - u0) * P), round((v0 + h - V1 + j * S) * P)))
    hasil.convert("RGB").save(f"{A}/tempat-{n}.webp", quality=84, method=6)

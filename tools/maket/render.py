"""Render semua gambar maket. Bisa dihentikan dan dilanjutkan: berkas yang sudah ada dilewati, jadi hapus petak yang mau dirender ulang.
Lama: sekitar 3 sampai 5 menit per gambar dasar dan 1 menit per petak di prosesor 2 inti tanpa kartu grafis."""
import os, sys, time
from dunia import *
HASIL = os.path.join(os.path.dirname(os.path.abspath(__file__)), "hasil"); PPM = 24; P = 1024 / PPM; T0 = time.time()
# petak tajam: bagian mana yang perlu, per suasana. Kotak tambahan = daerah layar (u0, v0, u1, v1) yang dilihat kamera pada suasana itu.
DAFTAR = {"pagi": ((bengkulu, umb), ()), "sore": ((codein,), ()), "malam": ((gerbang,), ((92, -110, 150, -76),))}
bangun(); print("model", round(time.time() - T0), flush=True)
siap(44); os.makedirs(HASIL + "/dasar", exist_ok=True); kamera(U0, V0, U1, V1, 8)
for s in ("pagi", "sore", "malam"):
    f = f"{HASIL}/dasar/{s}.png"
    if not os.path.exists(f): suasana(s); render(f); print("dasar", s, round(time.time() - T0), flush=True)
if "dasar" in sys.argv: raise SystemExit
siap(40); k = []
for s, (bagian, kotak_) in DAFTAR.items():
    for j in range(int((V1 - V0) / P) + 1):
        for i in range(int((U1 - U0) / P) + 1):
            u, v = U0 + i * P, V1 - (j + 1) * P; hit = 0
            for m in bagian:
                h = getattr(m, "TINGGI", 12) + 6
                for a in range(25):
                    for c in range(25):
                        x, y = m.X0 - 3 + (m.X1 - m.X0 + 8) * a / 24, m.Y0 + (m.Y1 - m.Y0) * c / 24
                        for z in (-3, 0, h * .5): pu, pv = layar((x, y, z)); hit += u <= pu <= u + P and v <= pv <= v + P
            if hit > 3 or any(u < q[2] and u + P > q[0] and v < q[3] and v + P > q[1] for q in kotak_): k.append((s, i, j, u, v))
print(len(k), "petak", {s: sum(q[0] == s for q in k) for s in DAFTAR}, flush=True); kini = None
for s, i, j, u, v in k:
    f = f"{HASIL}/{s}/{i}_{j}.png"; os.makedirs(f"{HASIL}/{s}", exist_ok=True)
    if os.path.exists(f): continue
    if kini != s: suasana(s); kini = s
    t = time.time(); kamera(u, v, u + P, v + P, PPM); render(f); print(s, i, j, round(time.time() - t), "|", round(time.time() - T0), flush=True)
print("SELESAI", round(time.time() - T0), flush=True)

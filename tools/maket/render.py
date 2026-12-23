"""Render semua gambar maket. Bisa dihentikan dan dilanjutkan: berkas yang sudah ada dilewati.
Petak yang dirender adalah yang benar-benar terlihat di tiap perhentian (bingkai.json, diambil dari halamannya di beberapa ukuran layar).
Lama: sekitar 6 menit per gambar dasar dan 1 sampai 2 menit per petak di prosesor 2 inti tanpa kartu grafis."""
import json, os, sys, time
from dunia import *
AKAR = os.path.dirname(os.path.abspath(__file__)); HASIL = os.path.join(AKAR, "hasil"); S = 1024 / 24; T0 = time.time()
CAHAYA = {"bengkulu": "pagi", "umb": "pagi", "kumpul": "pagi", "lahir": "sore", "hosting": "sore", "news": "sore", "galeri": "sore", "gi": "malam", "gerbang": "malam"}
def daftar():
    """(suasana, i, j, ppm). 24 px/m kalau petaknya memuat peta utama, 14 px/m kalau isinya hanya laut atau kota di belakang."""
    B = json.load(open(AKAR + "/bingkai.json")); perlu = {}
    for q in B.values():
        for n, s in CAHAYA.items():
            c = q["hop"][n]; vu, vv = q["w"] / c["m"], q["h"] / c["m"]
            for i in range(int((c["u"] - vu / 2 - U0) // S), int((c["u"] + vu / 2 - U0) // S) + 1):
                for j in range(int((V1 - c["v"] - vv / 2) // S), int((V1 - c["v"] + vv / 2) // S) + 1):
                    a = max(0, min(U0 + (i + 1) * S, c["u"] + vu / 2) - max(U0 + i * S, c["u"] - vu / 2)) * max(0, min(V1 - j * S, c["v"] + vv / 2) - max(V1 - (j + 1) * S, c["v"] - vv / 2))
                    if a / (vu * vv) > .012: perlu[s, i, j] = 1
    h = []
    for s, i, j in perlu:
        u, v = U0 + i * S, V1 - (j + 1) * S; inti = jauh = 0
        for a in range(17):
            for b in range(17):
                pu, pv = u + a * S / 16, v + b * S / 16; p, d = pu / .70710678, pv / (.70710678 * math.sin(ELEV)); x, y = (p - d) / 2, (p + d) / 2
                inti += any(dalam((x + t, y - t), q) for q in PETA.values() for t in (0, 5, 12)); jauh += y > 118 or y < -118 or x < -140
        if jauh < 200: h.append((s, i, j, 24 if inti > 20 else 14))
    U = ("pagi", "sore", "malam"); return sorted(h, key=lambda q: (U.index(q[0]), -q[3], q[2], q[1]))
if __name__ == "__main__":
    k = daftar(); print(len(k), "petak", {s: [sum(q[0] == s and q[3] == p for q in k) for p in (24, 14)] for s in ("pagi", "sore", "malam")}, flush=True)
    if "hitung" in sys.argv: raise SystemExit
    bangun(); print("model", round(time.time() - T0), flush=True); siap(44); os.makedirs(HASIL + "/dasar", exist_ok=True); kamera(U0, V0, U1, V1, 7)
    for s in ("pagi", "sore", "malam"):
        f = f"{HASIL}/dasar/{s}.png"
        if not os.path.exists(f): suasana(s); render(f); print("dasar", s, round(time.time() - T0), flush=True)
    os.makedirs(HASIL + "/detail", exist_ok=True); f = HASIL + "/detail/kumpul.png"
    siap(40)
    if not os.path.exists(f): suasana("pagi"); kamera(38., -56.5, 78., -31.5, 48); render(f); print("detail", round(time.time() - T0), flush=True)
    kini = None
    for s, i, j, ppm in k:
        f = f"{HASIL}/{s}/{i}_{j}.png"; os.makedirs(f"{HASIL}/{s}", exist_ok=True)
        if os.path.exists(f): continue
        if kini != s: suasana(s); kini = s
        t = time.time(); u, v = U0 + i * S, V1 - (j + 1) * S; kamera(u, v, u + S, v + S, ppm); bpy.context.scene.render.resolution_x = bpy.context.scene.render.resolution_y = round(S * ppm); render(f); print(s, i, j, ppm, round(time.time() - t), "|", round(time.time() - T0), flush=True)
    print("SELESAI", round(time.time() - T0), flush=True)

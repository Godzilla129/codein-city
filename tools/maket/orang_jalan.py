"""Lembar gambar pejalan: 5 mahasiswa x 4 arah x (12 langkah + 1 berdiri), dengan bayangannya, untuk tiga suasana."""
import os
from dasar import *
AKAR = os.path.dirname(os.path.abspath(__file__)); HASIL = os.path.join(AKAR, "hasil")
PPM, LB, TB = 24, 6.5, 4.0            # kotak tiap gambar dalam meter: 6,5 x 4, kaki di (3.25, 0.8) dari kiri bawah
SIAPA = [dict(baju="e6e1d6", celana="2f3338", tas="39424a", kulit=0), dict(baju="a5402f", celana="3b4048", jilbab="d9cdb9", kulit=2), dict(baju="3f6b5d", celana="39322d", tas="24272a", kulit=1, rambut="2a211b"), dict(baju="d9a441", celana="2c3035", kulit=3), dict(baju="7c8b92", celana="2f3338", jilbab="39424a", tas="a5402f", kulit=0)]
kosongkan(); kumpulan("orang"); ARAH = (0, math.pi, math.pi / 2, -math.pi / 2); K = 13; B = 20; kol = {}
# semuanya satu adegan: berjejer di bidang layar dengan jarak satu kotak, jadi cukup satu render per suasana
def titik(u, v): return ((u / .70710678 - v / (.70710678 * math.sin(ELEV))) / 2, (u / .70710678 + v / (.70710678 * math.sin(ELEV))) / 2)
for b in range(B):
    for k in range(K):
        x, y = titik(k * LB + LB / 2, -(b * TB + TB - .8)); s = SIAPA[b // 4]; orang(x, y, 0, ARAH[b % 4], pose="jalan" if k < 12 else "berdiri", fase=k / 12 * 2 * math.pi, **s)
tampung_bayang(0, -400, -400, 400, 400); siap(48); kamera(0, -B * TB, K * LB, 0, PPM); os.makedirs(HASIL + "/orang", exist_ok=True)
for s in ("pagi", "sore", "malam"):
    if os.path.exists(f"{HASIL}/orang/{s}.png"): continue
    suasana(s)
    if s == "malam": bpy.context.scene.world.node_tree.nodes["Background"].inputs[1].default_value = .5; bpy.context.scene.world.node_tree.nodes["Background"].inputs[0].default_value = srgb("b09a80")
    render(f"{HASIL}/orang/{s}.png"); print(s, flush=True)

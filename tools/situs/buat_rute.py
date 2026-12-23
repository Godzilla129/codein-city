#!/usr/bin/env python3
"""Rute jalan kaki untuk beranda (assets/situs/rute-kota.json), dihitung dari peta kota yang sama dengan CodeIn City.

Beranda menggambar kota sungguhan di belakang tulisannya, dan pejalannya menyusuri jalan dari gedung ke gedung saat halaman
digulir. Skrip ini mencari jalan itu dengan A* di atas lapisan `tabrakan` + `padat`, jadi pejalan tidak pernah menembus
gedung atau air. Jalankan ulang setelah assets/maps/kota.tmj berubah:

    python3 tools/situs/buat_rute.py
"""
import heapq
import json
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
T = 16
# perhentian beranda: titik tempat pejalan berdiri (id `tempat` di peta, atau koordinat dunia)
HALTE = [("kota", "alun-alun"), ("markas", "depan-markas"), ("hosting", (416, 572)), ("news", "depan-news"),
         ("menara", "depan-menara"), ("acara", "depan-galeri-komunitas"), ("gi", "depan-gi"), ("malam", (992, 952))]
WARGA = [(4, ["cincin-1", "patung-3", "cincin-4"]), (9, ["pasar-1", "pasar-5", "pasar-2", "pasar-4"]), (7, ["pasar-6", "pasar-3", "pasar-1"]),
         (2, ["gang-barat-1", "gang-barat-2", "cincin-4"]), (10, ["trotoar-utara-1", "depan-menara"]), (5, ["trotoar-utara-2", "depan-galeri"]),
         (6, ["halte", "pos-timur"]), (11, ["depan-arcade", "lapangan-1"]), (8, ["kampung-1", "kampung-2"]), (1, ["depan-gi", "pos-timur-2"])]

peta = json.loads((REPO / "assets/maps/kota.tmj").read_text(encoding="utf-8"))
L, H = peta["width"], peta["height"]
lapis = {l["name"]: l for l in peta["layers"]}
props = lambda o: {p["name"]: p["value"] for p in o.get("properties", [])}

rumput = set()
for ts in peta["tilesets"]:
    for t in ts.get("tiles", []):
        if props(t).get("rumput"):
            rumput.add(ts["firstgid"] + t["id"])
buntu = [bool(v) for v in lapis["tabrakan"]["data"]]
for o in lapis["padat"]["objects"]:
    for y in range(int(o["y"] // T), int((o["y"] + max(o["height"], 1) - 1) // T) + 1):
        for x in range(int(o["x"] // T), int((o["x"] + max(o["width"], 1) - 1) // T) + 1):
            if 0 <= x < L and 0 <= y < H:
                buntu[y * L + x] = True
tanah = lapis["tanah"]["data"]


def biaya(x, y):
    if not (0 <= x < L and 0 <= y < H) or buntu[y * L + x]:
        return None
    b = 3.0 if tanah[y * L + x] in rumput else 1.0
    dekat = sum(1 for dx in (-1, 0, 1) for dy in (-1, 0, 1)
                if 0 <= x + dx < L and 0 <= y + dy < H and buntu[(y + dy) * L + x + dx])
    return b + dekat * .6


tempat = {props(o)["id"]: (o["x"], o["y"]) for o in lapis["titik"]["objects"] if o["name"] == "tempat"}


def petak(t):
    x, y = tempat[t] if isinstance(t, str) else t
    x, y = int(x // T), int(y // T)
    if biaya(x, y) is not None:
        return x, y
    return min(((a, b) for a in range(x - 3, x + 4) for b in range(y - 3, y + 4) if biaya(a, b) is not None),
               key=lambda p: (p[0] - x) ** 2 + (p[1] - y) ** 2)


def jalan(a, b):
    a, b = petak(a), petak(b)
    antre, asal, g = [(0, a)], {a: None}, {a: 0}
    while antre:
        _, k = heapq.heappop(antre)
        if k == b:
            break
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            n = k[0] + dx, k[1] + dy
            c = biaya(*n)
            if c is None or (dx and dy and (biaya(k[0] + dx, k[1]) is None or biaya(k[0], k[1] + dy) is None)):
                continue
            baru = g[k] + c * (1.42 if dx and dy else 1)
            if baru < g.get(n, 1e9):
                g[n], asal[n] = baru, k
                heapq.heappush(antre, (baru + max(abs(n[0] - b[0]), abs(n[1] - b[1])), n))
    else:
        raise SystemExit(f"tidak ada jalan {a} -> {b}")
    rute = [b]
    while asal[rute[-1]]:
        rute.append(asal[rute[-1]])
    rute.reverse()
    # buang titik yang segaris
    r = [rute[0]] + [q for p, q, s in zip(rute, rute[1:], rute[2:]) if (q[0] - p[0], q[1] - p[1]) != (s[0] - q[0], s[1] - q[1])] + [rute[-1]]
    return [[x * T + 8, y * T + 12] for x, y in r]


rute, halte = [], []
for i, (nama, t) in enumerate(HALTE):
    if i:
        bagian = jalan(HALTE[i - 1][1], t)
        rute += bagian[1:] if rute else bagian
    else:
        x, y = petak(t)
        rute = [[x * T + 8, y * T + 12]]
    halte.append({"id": nama, "titik": len(rute) - 1})
warga = []
for k, titik in WARGA:
    keliling = []
    for a, b in zip(titik, titik[1:]):
        bagian = jalan(a, b)
        keliling += bagian[1:] if keliling else bagian
    warga.append({"k": k, "rute": keliling})
menara = next(o for o in lapis["titik"]["objects"] if o["name"] == "menara")
hasil = {"lebar": L * T, "tinggi": H * T, "rute": rute, "halte": halte, "warga": warga,
         "lampu": [[round(o["x"]), round(o["y"])] for o in lapis["titik"]["objects"] if o["name"] == "lampu"],
         "kunang": [[round(o["x"]), round(o["y"])] for o in lapis["titik"]["objects"] if o["name"] == "kunang"],
         "menara": {"x": menara["x"], "y": menara["y"], **{k: v for k, v in props(menara).items()}}}
keluar = REPO / "assets/situs/rute-kota.json"
keluar.write_text(json.dumps(hasil, separators=(",", ":")), encoding="utf-8")
pj = lambda r: round(sum(((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** .5 for a, b in zip(r, r[1:])))
print(keluar.relative_to(REPO), keluar.stat().st_size, "byte,", len(rute), "titik,", pj(rute), "px")
for a, b in zip(halte, halte[1:]):
    print(f"  {a['id']} -> {b['id']}: {pj(rute[a['titik']:b['titik'] + 1])} px")

#!/usr/bin/env python3
"""Generator interior Dunia v4 deterministik (0% AI, memakai tileset ruang.png & atlas gedung.json eksisting):
1. assets/maps/toko_alat.tmj (18x12) — Toko Alat Mbak Dewi + Rak 24 Jam
2. assets/maps/arcade.tmj    (22x14) — Game Center CodeIn (3 mesin arcade + Papan Skor + Meja Tiket Mas Raka)
"""
import copy
import json
import os
from collections import deque

REPO_CITY = r"D:\Pribadi\codein-city"
REF_TOKO = os.path.join(REPO_CITY, "assets", "maps", "toko.tmj")
GEDUNG_JSON = os.path.join(REPO_CITY, "assets", "sprites", "gedung.json")
OUT_MAPS = os.path.join(REPO_CITY, "assets", "maps")


def make_prop(name, val):
    if isinstance(val, bool):
        return {"name": name, "type": "bool", "value": val}
    if isinstance(val, int):
        return {"name": name, "type": "int", "value": val}
    return {"name": name, "type": "string", "value": str(val)}


def make_obj(oid, name, x, y, w=0, h=0, props=None, point=False):
    o = {"height": h, "id": oid, "name": name, "rotation": 0, "type": "", "visible": True, "width": w, "x": x, "y": y}
    if point:
        o["point"] = True
    if props:
        o["properties"] = [make_prop(k, v) for k, v in props.items() if v is not None]
    return o


def build_room_base(ref, w, h, door_cols):
    """Bangun ruangan bergaya toko.tmj dengan lantai kayu & dinding atas 3 baris + batas tabrakan."""
    tanah = [0] * (w * h)
    bangunan = [0] * (w * h)
    tabrakan = [0] * (w * h)
    kosong = [0] * (w * h)

    # Dinding & lantai mengikuti konvensi GID ruang.png dari toko.tmj
    for y in range(h):
        for x in range(w):
            idx = y * w + x
            # Tepian luar & dinding atas (y=0..3). GID mengikuti toko.tmj PERSIS (Des 2026: dulu tertukar sehingga
            # dinding tampil sebagai deretan patok & pita hijau di atas, dan kasir tenggelam di balik meja):
            #   y=0      : 511 sudut kiri, 507 lis atas, 512 sudut kanan
            #   y=1..3   : 509 dinding kiri, 498/499/500 tiga baris dinding dalam, 510 dinding kanan
            #   y=h-1    : 513 sudut kiri bawah, 508 lis bawah (kosong di kolom pintu), 514 sudut kanan bawah
            #   lainnya  : 509 dinding kiri, 510 dinding kanan
            if y == 0:
                bangunan[idx] = 511 if x == 0 else (512 if x == w - 1 else 507)
                tabrakan[idx] = 223
            elif y in (1, 2, 3):
                bangunan[idx] = 509 if x == 0 else (510 if x == w - 1 else (498, 499, 500)[y - 1])
                tabrakan[idx] = 223
            elif y == h - 1:
                if x in door_cols:
                    tanah[idx] = 494
                    tabrakan[idx] = 0
                else:
                    bangunan[idx] = 513 if x == 0 else (514 if x == w - 1 else 508)
                    tabrakan[idx] = 223
            elif x == 0 or x == w - 1:
                bangunan[idx] = 509 if x == 0 else 510
                tabrakan[idx] = 223
            else:
                tanah[idx] = 491 if (x + y) % 2 == 0 else 492
                tabrakan[idx] = 0

    return {
        "compressionlevel": -1,
        "height": h,
        "infinite": False,
        "nextlayerid": 15,
        "nextobjectid": 200,
        "orientation": "orthogonal",
        "renderorder": "right-down",
        "tiledversion": "1.10.2",
        "tileheight": 16,
        "tilesets": copy.deepcopy(ref["tilesets"]),
        "tilewidth": 16,
        "type": "map",
        "version": "1.10",
        "width": w,
        "layers": [
            {"data": tanah, "height": h, "id": 1, "name": "tanah", "opacity": 1, "type": "tilelayer", "visible": True, "width": w, "x": 0, "y": 0},
            {"data": kosong[:], "height": h, "id": 2, "name": "jalan", "opacity": 1, "type": "tilelayer", "visible": True, "width": w, "x": 0, "y": 0},
            {"data": bangunan, "height": h, "id": 3, "name": "bangunan", "opacity": 1, "type": "tilelayer", "visible": True, "width": w, "x": 0, "y": 0},
            {"data": kosong[:], "height": h, "id": 4, "name": "hiasan", "opacity": 1, "type": "tilelayer", "visible": True, "width": w, "x": 0, "y": 0},
            {"data": kosong[:], "height": h, "id": 5, "name": "atas", "opacity": 1, "type": "tilelayer", "visible": True, "width": w, "x": 0, "y": 0},
            {"data": tabrakan, "height": h, "id": 6, "name": "tabrakan", "opacity": 1, "type": "tilelayer", "visible": False, "width": w, "x": 0, "y": 0},
            {"data": tabrakan[:], "height": h, "id": 7, "name": "rintangan", "opacity": 1, "type": "tilelayer", "visible": False, "width": w, "x": 0, "y": 0},
        ],
    }


def verify_room_bfs(name, tmj, spawn_px, pintu_objs, padat_objs):
    w, h = tmj["width"], tmj["height"]
    tab = list(next(l["data"] for l in tmj["layers"] if l["name"] == "tabrakan"))
    for o in padat_objs:
        x0, y0 = max(0, int(o["x"] // 16)), max(0, int(o["y"] // 16))
        x1 = min(w - 1, int(max(o["x"], o["x"] + o["width"] - 1) // 16))
        y1 = min(h - 1, int(max(o["y"], o["y"] + o["height"] - 1) // 16))
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                tab[y * w + x] = 223
    sx, sy = int(spawn_px[0] // 16), int(spawn_px[1] // 16)
    assert tab[sy * w + sx] == 0, f"{name}: spawn {(sx, sy)} blocked!"
    vis = bytearray(w * h)
    q = deque([(sx, sy)])
    vis[sy * w + sx] = 1
    while q:
        cx, cy = q.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = cx + dx, cy + dy
            if 0 <= nx < w and 0 <= ny < h and not vis[ny * w + nx] and tab[ny * w + nx] == 0:
                vis[ny * w + nx] = 1
                q.append((nx, ny))
    for p in pintu_objs:
        tx0, ty0 = max(0, int(p["x"] // 16)), max(0, int(p["y"] // 16))
        tx1 = min(w - 1, int(max(p["x"], p["x"] + p["width"] - 1) // 16))
        ty1 = min(h - 1, int(max(p["y"], p["y"] + p["height"] - 1) // 16))
        ok = any(
            vis[ty * w + tx]
            for ty in range(max(0, ty0 - 1), min(h, ty1 + 2))
            for tx in range(max(0, tx0 - 1), min(w, tx1 + 2))
        )
        assert ok, f"{name}: pintu '{p['name']}' unreachable!"
    print(f"[INTERIOR {name}] {w}x{h}, reachable={sum(vis)}/{w*h}, pintu={len(pintu_objs)} OK")


def build_toko_alat(ref, valid_frames):
    w, h = 18, 12
    tmj = build_room_base(ref, w, h, door_cols=(8, 9))
    oid = 1
    benda, padat, pintu = [], [], []

    def add_benda(frame, x, y, datar=False, pad=None):
        nonlocal oid
        assert frame in valid_frames, f"Frame '{frame}' missing in gedung.json!"
        benda.append(make_obj(oid, frame, x, y, 0, 0, {"datar": 1} if datar else None))
        oid += 1
        if pad:
            padat.append(make_obj(oid, "padat", pad[0], pad[1], pad[2], pad[3]))
            oid += 1

    # Dinding & lantai dekor
    add_benda("jendela-dinding", 40, 48, datar=True)
    add_benda("papan-tulis", 116, 62, datar=False, pad=(118, 54, 28, 6))
    add_benda("jendela-dinding", 208, 48, datar=True)
    add_benda("karpet-biru", 112, 160, datar=True)

    # Kasir Mbak Dewi (tengah utara)
    add_benda("meja-resepsionis", 112, 96, pad=(114, 88, 44, 8))
    add_benda("tanaman-besar", 168, 84, pad=(170, 76, 10, 8))

    # Rak Alat & Bibit 24 Jam (sisi barat)
    add_benda("rak-buku-lebar", 24, 84, pad=(26, 76, 36, 8))
    add_benda("meja-kerja", 24, 128, pad=(26, 120, 28, 8))
    add_benda("lampu-lantai", 72, 84, pad=(73, 76, 6, 8))

    # Meja Upgrade & Pakan (sisi timur)
    add_benda("lemari", 208, 84, pad=(210, 76, 20, 8))
    add_benda("meja-panjang", 200, 128, pad=(202, 120, 40, 8))
    add_benda("tanaman", 246, 160, pad=(248, 152, 10, 8))

    # Pintu & interaksi
    pintu.append(make_obj(oid, "Pintu keluar", 128, 168, 32, 24,
                          {"id": "keluar", "aksi": "keluar", "tujuan": "kota", "ke": "toko-alat", "label_x": 144, "label_y": 156, "tanpa_label": 1}))
    oid += 1
    pintu.append(make_obj(oid, "Kasir Mbak Dewi", 112, 96, 48, 20,
                          {"id": "kasir-dewi", "aksi": "panel", "tujuan": "sapa", "penghuni": "Mbak Dewi", "label_x": 136, "label_y": 72, "tanpa_label": 1}))
    oid += 1
    pintu.append(make_obj(oid, "Rak Toko Alat (24 Jam)", 24, 84, 52, 24,
                          {"id": "rak-alat-24j", "aksi": "panel", "tujuan": "toko-alat-rak", "label_x": 50, "label_y": 62}))
    oid += 1
    pintu.append(make_obj(oid, "Meja Upgrade Alat", 196, 128, 52, 20,
                          {"id": "meja-upgrade", "aksi": "panel", "tujuan": "toko-alat-rak", "label_x": 222, "label_y": 108}))
    oid += 1

    spawn = (144, 156)
    titik = [make_obj(oid, "mulai", spawn[0], spawn[1], 0, 0, point=True)]
    tmj["layers"].extend([
        {"draworder": "topdown", "id": 8, "name": "benda", "objects": benda, "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
        {"draworder": "topdown", "id": 9, "name": "padat", "objects": padat, "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
        {"draworder": "topdown", "id": 10, "name": "pintu", "objects": pintu, "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
        {"draworder": "topdown", "id": 11, "name": "titik", "objects": titik, "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
        {"draworder": "topdown", "id": 12, "name": "papan", "objects": [], "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
        {"draworder": "topdown", "id": 13, "name": "rute", "objects": [], "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
    ])
    verify_room_bfs("toko_alat", tmj, spawn, pintu, padat)
    out_path = os.path.join(OUT_MAPS, "toko_alat.tmj")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(tmj, f, separators=(",", ":"))
    print(f"  wrote {out_path} ({os.path.getsize(out_path)} B)")


def build_arcade(ref, valid_frames):
    w, h = 22, 14
    tmj = build_room_base(ref, w, h, door_cols=(10, 11))
    oid = 1
    benda, padat, pintu = [], [], []

    def add_benda(frame, x, y, datar=False, pad=None):
        nonlocal oid
        assert frame in valid_frames, f"Frame '{frame}' missing in gedung.json!"
        benda.append(make_obj(oid, frame, x, y, 0, 0, {"datar": 1} if datar else None))
        oid += 1
        if pad:
            padat.append(make_obj(oid, "padat", pad[0], pad[1], pad[2], pad[3]))
            oid += 1

    # Dinding & lantai tengah Game Center
    add_benda("lukisan", 36, 48, datar=True)
    add_benda("papan-tulis", 140, 60, pad=(142, 52, 28, 6))
    add_benda("lukisan-hijau", 268, 48, datar=True)
    add_benda("karpet", 136, 176, datar=True)

    # 3 Mesin Arcade aktif di baris barat-tengah (memakai meja-komputer dari atlas gedung.json)
    add_benda("meja-komputer", 32, 100, pad=(34, 92, 28, 8))   # Ular Piksel
    add_benda("meja-komputer", 84, 100, pad=(86, 92, 28, 8))   # Burung Engine
    add_benda("meja-komputer", 32, 152, pad=(34, 144, 28, 8))  # Tebak Output Kode
    add_benda("lampu-lantai", 124, 96, pad=(125, 88, 6, 8))

    # Konter Tiket Mas Raka di timur (Mas Raka berdiri di [15, 5] = x=248, y=92)
    add_benda("meja-resepsionis", 224, 112, pad=(226, 104, 44, 8))
    add_benda("sofa-kecil", 260, 172, pad=(262, 164, 28, 8))
    add_benda("dispenser", 304, 108, pad=(306, 100, 10, 8))
    add_benda("tanaman-besar", 304, 168, pad=(306, 160, 10, 8))

    # Pintu & interaksi Game Center
    pintu.append(make_obj(oid, "Pintu keluar", 160, 200, 32, 24,
                          {"id": "keluar", "aksi": "keluar", "tujuan": "kota", "ke": "game-center", "label_x": 176, "label_y": 186, "tanpa_label": 1}))
    oid += 1
    pintu.append(make_obj(oid, "Ular Piksel", 28, 100, 36, 20,
                          {"id": "ular", "aksi": "panel", "tujuan": "mesin-arcade", "label_x": 46, "label_y": 74}))
    oid += 1
    pintu.append(make_obj(oid, "Burung Engine", 80, 100, 36, 20,
                          {"id": "burung", "aksi": "panel", "tujuan": "mesin-arcade", "label_x": 98, "label_y": 74}))
    oid += 1
    pintu.append(make_obj(oid, "Tebak Output Kode", 28, 152, 36, 20,
                          {"id": "kode", "aksi": "panel", "tujuan": "mesin-arcade", "label_x": 46, "label_y": 126}))
    oid += 1
    pintu.append(make_obj(oid, "Papan Skor Arcade", 136, 62, 36, 20,
                          {"id": "papan-skor", "aksi": "panel", "tujuan": "papan-arcade", "label_x": 154, "label_y": 46}))
    oid += 1
    pintu.append(make_obj(oid, "Meja Tiket Mas Raka", 220, 112, 52, 20,
                          {"id": "meja-tiket", "aksi": "panel", "tujuan": "tiket-arcade", "label_x": 246, "label_y": 86, "tanpa_label": 1}))
    oid += 1

    spawn = (176, 188)
    titik = [make_obj(oid, "mulai", spawn[0], spawn[1], 0, 0, point=True)]
    tmj["layers"].extend([
        {"draworder": "topdown", "id": 8, "name": "benda", "objects": benda, "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
        {"draworder": "topdown", "id": 9, "name": "padat", "objects": padat, "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
        {"draworder": "topdown", "id": 10, "name": "pintu", "objects": pintu, "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
        {"draworder": "topdown", "id": 11, "name": "titik", "objects": titik, "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
        {"draworder": "topdown", "id": 12, "name": "papan", "objects": [], "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
        {"draworder": "topdown", "id": 13, "name": "rute", "objects": [], "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
    ])
    verify_room_bfs("arcade", tmj, spawn, pintu, padat)
    out_path = os.path.join(OUT_MAPS, "arcade.tmj")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(tmj, f, separators=(",", ":"))
    print(f"  wrote {out_path} ({os.path.getsize(out_path)} B)")


def main():
    ref = json.load(open(REF_TOKO, encoding="utf-8"))
    gedung = json.load(open(GEDUNG_JSON, encoding="utf-8"))
    valid_frames = set(gedung.get("frames", {}).keys())
    build_toko_alat(ref, valid_frames)
    build_arcade(ref, valid_frames)


if __name__ == "__main__":
    main()

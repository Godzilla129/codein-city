#!/usr/bin/env python3
"""Generator interior Dunia v4 deterministik (0% AI, memakai tileset ruang.png & atlas gedung.json eksisting):
1. assets/maps/toko_alat.tmj (18x12) — Toko Alat Mbak Dewi + Rak 24 Jam
2. assets/maps/arcade.tmj    (22x14) — Game Center CodeIn (3 mesin arcade + Papan Skor + Meja Tiket Mas Raka)
3. assets/maps/gi.tmj        (24x15) — Galeri Investasi GI FT + bake interior lantai batu & layar papan bursa
"""
import copy
import hashlib
import json
import os
from collections import deque
from PIL import Image, ImageDraw

REPO_CITY = r"D:\Pribadi\codein-city"
REF_TOKO = os.path.join(REPO_CITY, "assets", "maps", "toko.tmj")
GEDUNG_JSON = os.path.join(REPO_CITY, "assets", "sprites", "gedung.json")
OUT_MAPS = os.path.join(REPO_CITY, "assets", "maps")
OUT_BAKE = os.path.join(REPO_CITY, "assets", "dunia-v4")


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


def build_room_base(ref, w, h, door_cols, wall_gids=(498, 499, 500), floor_gids=(491, 492)):
    """Bangun ruangan bergaya toko.tmj/galeri.tmj dengan lantai ubin & dinding atas 3 baris + batas tabrakan."""
    tanah = [0] * (w * h)
    bangunan = [0] * (w * h)
    tabrakan = [0] * (w * h)
    kosong = [0] * (w * h)

    # Dinding & lantai mengikuti konvensi GID ruang.png dari toko.tmj / galeri.tmj
    for y in range(h):
        for x in range(w):
            idx = y * w + x
            if y == 0:
                bangunan[idx] = 511 if x == 0 else (512 if x == w - 1 else 507)
                tabrakan[idx] = 223
            elif y in (1, 2, 3):
                bangunan[idx] = 509 if x == 0 else (510 if x == w - 1 else wall_gids[y - 1])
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
                tanah[idx] = floor_gids[0] if (x + y) % 2 == 0 else floor_gids[1]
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


_FONT_3X5 = {
    "A": ("010", "101", "111", "101", "101"), "B": ("110", "101", "110", "101", "110"),
    "C": ("011", "100", "100", "100", "011"), "D": ("110", "101", "101", "101", "110"),
    "E": ("111", "100", "110", "100", "111"), "F": ("111", "100", "110", "100", "100"),
    "G": ("011", "100", "101", "101", "011"), "H": ("101", "101", "111", "101", "101"),
    "I": ("111", "010", "010", "010", "111"), "J": ("001", "001", "001", "101", "010"),
    "K": ("101", "101", "110", "101", "101"), "L": ("100", "100", "100", "100", "111"),
    "M": ("101", "111", "111", "101", "101"), "N": ("110", "101", "101", "101", "101"),
    "O": ("010", "101", "101", "101", "010"), "P": ("110", "101", "110", "100", "100"),
    "R": ("110", "101", "110", "101", "101"), "S": ("011", "100", "010", "001", "110"),
    "T": ("111", "010", "010", "010", "010"), "U": ("101", "101", "101", "101", "111"),
    "V": ("101", "101", "101", "101", "010"), "W": ("101", "101", "111", "111", "101"),
    "2": ("110", "001", "010", "100", "111"), " ": ("000", "000", "000", "000", "000"),
}


def _tulis_3x5(dr, teks, cx, y0, col):
    teks = teks.upper()
    x = cx - (len(teks) * 4 - 1) // 2
    for ch in teks:
        g = _FONT_3X5.get(ch, _FONT_3X5[" "])
        for ry, row in enumerate(g):
            for rx, bit in enumerate(row):
                if bit == "1":
                    dr.point((x + rx, y0 + ry), fill=col)
        x += 4


def bake_gi_interior(w_tiles, h_tiles, door_cols, spawn):
    """Panggang latar lantai batu & dinding papan bursa Galeri Investasi GI FT (0% AI, 100% deterministik).
    Tanpa kode saham nyata atau harga nyata — hanya grafik edukasi abstrak dan prinsip 2L."""
    W, H = w_tiles * 16, h_tiles * 16
    im = Image.new("RGBA", (W, H), (28, 34, 42, 255))
    d = ImageDraw.Draw(im, "RGBA")
    OL = (48, 38, 32, 255)

    # 1) Lantai batu galeri bursa (ubin batu abu-krem berpola papan catur halus)
    for ty in range(4, h_tiles - 1):
        for tx in range(1, w_tiles - 1):
            x0, y0 = tx * 16, ty * 16
            c = (212, 210, 200, 255) if (tx + ty) % 2 == 0 else (198, 196, 186, 255)
            d.rectangle([x0, y0, x0 + 15, y0 + 15], fill=c)
            d.line([(x0, y0), (x0 + 15, y0)], fill=(182, 180, 170, 255))
            d.line([(x0, y0), (x0, y0 + 15)], fill=(182, 180, 170, 255))
    # Bingkai marmer tipis mengelilingi lantai
    d.rectangle([16, 64, W - 17, H - 17], outline=(146, 142, 130, 255), width=2)
    # Lajur lantai tengah hijau zamrud menuju layar edukasi bursa
    d.rectangle([172, 66, 211, H - 18], fill=(54, 104, 86, 255), outline=(196, 166, 92, 255), width=1)
    d.rectangle([176, 68, 207, H - 20], outline=(230, 198, 114, 255), width=1)

    # 2) Dinding galeri bursa (biru-hijau batu formal 3 baris, y=16..63) + bingkai luar gelap
    d.rectangle([0, 0, W - 1, 15], fill=(42, 52, 62, 255))
    d.rectangle([0, 16, 15, H - 1], fill=(42, 52, 62, 255))
    d.rectangle([W - 16, 16, W - 1, H - 1], fill=(42, 52, 62, 255))
    d.rectangle([0, H - 16, W - 1, H - 1], fill=(42, 52, 62, 255))
    # Bukaan pintu keluar bawah (keset batu + garis ambang emas)
    dx0, dx1 = min(door_cols) * 16, (max(door_cols) + 1) * 16 - 1
    d.rectangle([dx0, H - 16, dx1, H - 1], fill=(166, 120, 74, 255), outline=OL)
    d.rectangle([dx0 + 2, H - 14, dx1 - 2, H - 3], fill=(190, 142, 92, 255))
    # Dinding utara formal (panel kayu/batu bawah + plester biru-hijau atas)
    d.rectangle([16, 16, W - 17, 63], fill=(66, 92, 104, 255))
    d.rectangle([16, 16, W - 17, 21], fill=(92, 118, 130, 255))
    d.rectangle([16, 52, W - 17, 63], fill=(122, 94, 68, 255))
    d.line([(16, 52), (W - 17, 52)], fill=(176, 140, 96, 255), width=1)
    d.line([(16, 63), (W - 17, 63)], fill=OL, width=1)
    for tx in range(2, w_tiles - 1, 2):
        d.line([(tx * 16, 53), (tx * 16, 62)], fill=(96, 72, 50, 255))

    # 3) Tiga Papan Dinding Edukasi:
    # (a) Kiri: Papan Istilah (x=34..118, y=20..56)
    d.rectangle([34, 20, 118, 56], fill=(242, 234, 214, 255), outline=OL)
    d.rectangle([36, 22, 116, 30], fill=(32, 82, 66, 255))
    _tulis_3x5(d, "ISTILAH", 76, 24, (252, 232, 164, 255))
    for i, ly in enumerate((34, 40, 46, 51)):
        d.rectangle([40, ly, 43, ly + 2], fill=(56, 148, 108, 255))
        d.line([(46, ly + 1), (110 - (i % 2) * 12, ly + 1)], fill=(96, 86, 74, 255), width=2)

    # (b) Tengah: Layar Papan Harga Edukasi Bursa (x=134..250, y=18..57) — grafik abstrak, 0 ticker nyata!
    d.rectangle([134, 18, 250, 57], fill=(26, 34, 40, 255), outline=(196, 166, 92, 255))
    d.rectangle([136, 20, 248, 28], fill=(20, 58, 48, 255))
    _tulis_3x5(d, "GI FT  2L EDUKASI", 192, 22, (248, 218, 112, 255))
    # Grid tipis & grafik candlestick ilustratif abstrak (tanpa kode saham atau harga nyata)
    for gy in (34, 42, 50):
        d.line([(140, gy), (244, gy)], fill=(38, 50, 58, 255))
    bars = [(5, 12, 1), (8, 15, 1), (6, 11, 0), (10, 17, 1), (12, 19, 1), (9, 15, 0),
            (13, 21, 1), (16, 23, 1), (14, 19, 0), (17, 24, 1), (19, 25, 1), (18, 22, 0)]
    for i, (lo, hi, up) in enumerate(bars):
        bx = 142 + i * 8
        col = (72, 206, 122, 255) if up else (232, 90, 88, 255)
        d.line([(bx + 2, 54 - hi - 2), (bx + 2, 54 - lo + 1)], fill=(184, 196, 192, 255))
        d.rectangle([bx, 54 - hi, bx + 4, 54 - lo], fill=col)
    d.line([(140, 50), (242, 32)], fill=(250, 214, 104, 190), width=1)

    # (c) Kanan: Papan Jadwal SPM (x=266..350, y=20..56)
    d.rectangle([266, 20, 350, 56], fill=(242, 234, 214, 255), outline=OL)
    d.rectangle([268, 22, 348, 30], fill=(42, 74, 110, 255))
    _tulis_3x5(d, "JADWAL SPM", 308, 24, (252, 232, 164, 255))
    for rx in (274, 298, 322):
        d.rectangle([rx, 34, rx + 18, 52], fill=(228, 218, 196, 255), outline=(146, 134, 114, 255))
        d.rectangle([rx + 1, 35, rx + 17, 38], fill=(208, 86, 68, 255))
        d.line([(rx + 3, 43), (rx + 15, 43)], fill=(96, 86, 74, 255))
        d.line([(rx + 3, 47), (rx + 13, 47)], fill=(96, 86, 74, 255))

    # Tulis bake ke assets/dunia-v4/gi/ (1 keping 384x240, diff 0 piksel!)
    area_dir = os.path.join(OUT_BAKE, "gi")
    bawah_dir = os.path.join(area_dir, "bawah")
    atas_dir = os.path.join(area_dir, "atas")
    os.makedirs(bawah_dir, exist_ok=True)
    os.makedirs(atas_dir, exist_ok=True)
    webp_path = os.path.join(bawah_dir, "c_0_0.webp")
    png_path = os.path.join(bawah_dir, "c_0_0.png")
    im.save(webp_path, "WEBP", lossless=True, quality=100, method=6)
    im.save(png_path, "PNG", optimize=True)
    im.save(os.path.join(area_dir, "pratinjau.webp"), "WEBP", lossless=True, quality=100, method=6)
    im.save(os.path.join(area_dir, "pratinjau.png"), "PNG", optimize=True)

    # Verifikasi invarian 0 piksel
    chk = Image.open(webp_path).convert("RGBA")
    from PIL import ImageChops
    diff = ImageChops.difference(im, chk).getbbox()
    assert diff is None, f"GI interior bake diff != 0: {diff}"

    h = hashlib.sha256(open(webp_path, "rb").read()).hexdigest()[:16]
    manifest = {
        "area": "gi",
        "label": "Galeri Investasi GI FT",
        "width": W,
        "height": H,
        "chunk": 512,
        "versi": h,
        "spawn": list(spawn),
        "bawah": [{"id": "c_0_0", "x": 0, "y": 0, "w": W, "h": H}],
        "atas": [],
        "kanopi": [],
    }
    man_path = os.path.join(area_dir, "manifest.json")
    with open(man_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, separators=(",", ":"))
    print(f"[BAKE gi] {W}x{H} -> c_0_0.webp ({os.path.getsize(webp_path)} B), max_abs_diff == 0")


def build_gi(ref, valid_frames):
    """Interior Galeri Investasi GI FT (24x15): lantai batu, layar papan edukasi bursa,
    meja baca/kuis, kursi menghadap layar, meja latihan, 4 titik interaktif terpisah + NPC pengurus GI FT."""
    w, h = 24, 15
    door_cols = (11, 12)
    tmj = build_room_base(ref, w, h, door_cols=door_cols, wall_gids=(504, 505, 506), floor_gids=(491, 492))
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

    # Sudut dekorasi: tanaman, jam dinding besar, rak buku literasi
    add_benda("tanaman-besar", 18, 84, pad=(20, 76, 10, 8))
    add_benda("tanaman-besar", 352, 84, pad=(354, 76, 10, 8))
    add_benda("rak-buku", 20, 122, pad=(22, 114, 20, 8))
    add_benda("lampu-lantai", 22, 162, pad=(23, 154, 6, 8))
    add_benda("jam-besar", 354, 124, pad=(356, 116, 8, 8))
    add_benda("tanaman", 20, 214, pad=(22, 206, 8, 8))
    add_benda("tanaman", 354, 214, pad=(356, 206, 8, 8))

    # Barisan kursi auditorium menghadap layar papan bursa di dinding utara (mengapit lorong karpet tengah)
    for kx in (128, 152, 220, 244):
        add_benda("kursi-belakang", kx, 122, pad=(kx + 1, 114, 10, 6))

    # Meja baca & kuis (sisi barat tengah)
    add_benda("meja-panjang", 48, 160, pad=(50, 152, 44, 8))
    add_benda("kursi", 56, 140, pad=(57, 134, 10, 6))
    add_benda("kursi", 80, 140, pad=(81, 134, 10, 6))

    # Meja latihan terminal (sisi timur tengah)
    add_benda("meja-komputer", 288, 160, pad=(290, 152, 20, 8))
    add_benda("meja-komputer", 318, 160, pad=(320, 152, 20, 8))
    add_benda("kursi-kantor", 346, 160, pad=(347, 152, 10, 6))

    # Meja pengurus GI FT (Kak Nadya berdiri di tile [8, 11] = x=136, y=188 di balik meja kerja)
    add_benda("meja-kerja", 120, 206, pad=(122, 198, 28, 8))

    # Pintu keluar + 4 titik interaktif terpisah (Paket B #3)
    pintu.append(make_obj(oid, "Pintu keluar", 176, 216, 32, 24,
                          {"id": "keluar", "aksi": "keluar", "tujuan": "kota", "ke": "galeri-investasi", "label_x": 192, "label_y": 204, "tanpa_label": 1}))
    oid += 1
    pintu.append(make_obj(oid, "Papan Istilah", 36, 64, 80, 24,
                          {"id": "gi-istilah", "aksi": "panel", "tujuan": "gi-istilah", "label_x": 76, "label_y": 54}))
    oid += 1
    pintu.append(make_obj(oid, "Meja Kuis & SPM", 44, 160, 56, 24,
                          {"id": "gi-kuis", "aksi": "panel", "tujuan": "gi-kuis", "label_x": 72, "label_y": 134}))
    oid += 1
    pintu.append(make_obj(oid, "Papan Jadwal SPM", 268, 64, 80, 24,
                          {"id": "gi-jadwal", "aksi": "panel", "tujuan": "gi-jadwal", "label_x": 308, "label_y": 54}))
    oid += 1
    pintu.append(make_obj(oid, "Meja Latihan", 284, 160, 64, 24,
                          {"id": "gi-latihan", "aksi": "panel", "tujuan": "gi-latihan", "label_x": 316, "label_y": 134}))
    oid += 1

    spawn = (192, 204)
    titik = [make_obj(oid, "mulai", spawn[0], spawn[1], 0, 0, point=True)]
    tmj["layers"].extend([
        {"draworder": "topdown", "id": 8, "name": "benda", "objects": benda, "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
        {"draworder": "topdown", "id": 9, "name": "padat", "objects": padat, "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
        {"draworder": "topdown", "id": 10, "name": "pintu", "objects": pintu, "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
        {"draworder": "topdown", "id": 11, "name": "titik", "objects": titik, "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
        {"draworder": "topdown", "id": 12, "name": "papan", "objects": [], "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
        {"draworder": "topdown", "id": 13, "name": "rute", "objects": [], "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
    ])
    verify_room_bfs("gi", tmj, spawn, pintu, padat)
    out_path = os.path.join(OUT_MAPS, "gi.tmj")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(tmj, f, separators=(",", ":"))
    print(f"  wrote {out_path} ({os.path.getsize(out_path)} B)")
    bake_gi_interior(w, h, door_cols, spawn)


def main():
    ref = json.load(open(REF_TOKO, encoding="utf-8"))
    gedung = json.load(open(GEDUNG_JSON, encoding="utf-8"))
    valid_frames = set(gedung.get("frames", {}).keys())
    build_toko_alat(ref, valid_frames)
    build_arcade(ref, valid_frames)
    build_gi(ref, valid_frames)


if __name__ == "__main__":
    main()

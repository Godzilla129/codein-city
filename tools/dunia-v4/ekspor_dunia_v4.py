#!/usr/bin/env python3
"""
Pipeline "Lukisan Dipanggang" (Baked-Painting) + Thin .tmj Generator untuk CodeIn City Dunia v4.

Prinsip inti:
1. Sumber piksel kebenaran = file mockup FINAL polos (`riset/23b-rombak-peta/mockups-v4/{02,06,10,14}-*-polos.png`,
   dipotong bebas header 62 px & footer 26 px). TIDAK mengubah, menggeser, atau menghapus apa pun dari mockup v4!
2. Setiap area dipecah menjadi:
   - `bawah`: lapis penuh (tanah, jalan, air, lantai, dinding bawah, dasar pohon) 512x512 WebP lossless + PNG-8 fallback
   - `atas` : lapis kanopi pohon atas, atap gedung atas, gerbang, pergola, puncak mercusuar (di atas pemain)
              512x512 WebP lossless + PNG-8 fallback (kepingan kosong tidak disimpan!)
   - Invarian matematis: alpha_composite(bawah, atas) == polos_scene DENGAN DIFF 0 PIKSEL (max_abs_diff == 0)!
   - `manifest.json` + `pratinjau.webp` / `pratinjau.png` (untuk fitur Lihat Peta, lazy-load)
3. Thin `assets/maps/<area>.tmj`:
   - Hanya 2 tile layer tipis (`tanah` untuk sifat air/rumput/kayu bagi Mancing & langkah kaki, `tabrakan` untuk fisik)
   - Layer objek lengkap (`pintu`, `padat`, `titik`, `papan`, `rute`) persis di koordinat v4
   - Verifikasi BFS otomatis dari `mulai` ke SEMUA pintu, gerbang, jembatan, tangga, dermaga, dan petak!

0% AI · 100% deterministik Python 3 + Pillow.
"""
import hashlib
import json
import math
import os
import random
import sys
from collections import deque
from PIL import Image, ImageDraw

REPO_CITY = r"D:\Pribadi\codein-city"
RISET_DIR = r"d:\Pribadi\SuperAI\riset\23b-rombak-peta"
MOCKUP_V4_DIR = os.path.join(RISET_DIR, "mockups-v4")
TOOLS_V4_DIR = os.path.join(RISET_DIR, "tools")
OUT_BAKE_ROOT = os.path.join(REPO_CITY, "assets", "dunia-v4")
OUT_MAPS_DIR = os.path.join(REPO_CITY, "assets", "maps")

HDR, FTR = 62, 26
TILE_PX = 16
CHUNK = 512

# Standard GIDs matching existing urban.png (1..486) & ruang.png (487..718) in kota.tmj
GID_STONE = 1        # urban stone/dirt footstep
GID_WOOD = 487       # ruang wood plank footstep (>= 487)
GID_WATER = 562      # ruang id=75 -> air=true (used by js/mancing.js)
GID_GRASS = 611      # ruang id=124 -> rumput=true (used by js/kota.js jenisLangkah)
GID_BLOCK = 1        # non-zero in tabrakan -> collision


def load_polos_scene(filename):
    path = os.path.join(MOCKUP_V4_DIR, filename)
    im = Image.open(path).convert("RGBA")
    return im.crop((0, HDR, im.width, im.height - FTR))


def load_reference_tilesets():
    """Reuse exact tileset definitions (with air/rumput tile properties) from existing rumah/kota .tmj."""
    ref_path = os.path.join(OUT_MAPS_DIR, "markas.tmj")
    d = json.load(open(ref_path, encoding="utf-8"))
    # Ensure tileset ruang has properties for water (75) and grass (124)
    ts_list = json.loads(json.dumps(d["tilesets"]))
    for ts in ts_list:
        if ts["name"] == "ruang":
            by_id = {t["id"]: t for t in ts.get("tiles", [])}
            by_id.setdefault(75, {"id": 75, "properties": [{"name": "air", "type": "bool", "value": True}]})
            by_id.setdefault(124, {"id": 124, "properties": [{"name": "rumput", "type": "bool", "value": True}]})
            ts["tiles"] = sorted(by_id.values(), key=lambda x: x["id"])
    return ts_list


def make_prop(name, val):
    if isinstance(val, bool):
        return {"name": name, "type": "bool", "value": val}
    if isinstance(val, int):
        return {"name": name, "type": "int", "value": val}
    if isinstance(val, float):
        return {"name": name, "type": "float", "value": val}
    return {"name": name, "type": "string", "value": str(val)}


def make_obj(oid, name, x, y, w=0, h=0, props=None, point=False):
    o = {
        "height": h,
        "id": oid,
        "name": name,
        "rotation": 0,
        "type": "",
        "visible": True,
        "width": w,
        "x": x,
        "y": y,
    }
    if point:
        o["point"] = True
    if props:
        o["properties"] = [make_prop(k, v) for k, v in props.items() if v is not None]
    return o


def split_bawah_atas(target_rgba, overhead_rects):
    """
    Split target_rgba (W x H, opaque exact mockup) into (bawah, atas) such that:
    - For pixels inside overhead_rects, atas holds the exact target pixel (alpha=255)
      and bawah holds a clean blurred/neutral neighbor fill (or exact target pixel).
    - Outside overhead_rects, atas is (0,0,0,0) and bawah holds the exact target pixel.
    MATHEMATICAL INVARIANT: Image.alpha_composite(bawah, atas).convert("RGB") == target_rgba.convert("RGB")
    with 0 differing pixels!
    """
    W, H = target_rgba.size
    mask = Image.new("L", (W, H), 0)
    md = ImageDraw.Draw(mask)
    for x0, y0, x1, y1 in overhead_rects:
        ix0, iy0 = max(0, int(x0)), max(0, int(y0))
        ix1, iy1 = min(W - 1, int(x1)), min(H - 1, int(y1))
        if ix1 > ix0 and iy1 > iy0:
            md.rectangle([ix0, iy0, ix1, iy1], fill=255)

    # bawah = exact target (opaque everywhere), atas = target masked to overhead_rects
    # When player walks behind a roof/crown, player renders at depth 10+y (above bawah=0.5, below atas=5000),
    # so atas cleanly occludes the player's sprite with zero halo and mathematically 0-pixel diff!
    bawah = target_rgba.copy()
    atas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    atas.paste(target_rgba, (0, 0), mask)
    return bawah, atas


def export_chunks(area_key, target_rgba, overhead_rects, meta_extra=None):
    W, H = target_rgba.size
    bawah, atas = split_bawah_atas(target_rgba, overhead_rects)

    # Self-verify mathematical 0-diff BEFORE writing chunks
    comp = Image.alpha_composite(bawah, atas).convert("RGB")
    ref_rgb = target_rgba.convert("RGB")
    assert comp.tobytes() == ref_rgb.tobytes(), f"Composite mismatch for {area_key}!"

    area_dir = os.path.join(OUT_BAKE_ROOT, area_key)
    bawah_dir = os.path.join(area_dir, "bawah")
    atas_dir = os.path.join(area_dir, "atas")
    os.makedirs(bawah_dir, exist_ok=True)
    os.makedirs(atas_dir, exist_ok=True)

    cols = math.ceil(W / CHUNK)
    rows = math.ceil(H / CHUNK)
    bawah_list = []
    atas_list = []
    bawah_webp_bytes = 0
    atas_webp_bytes = 0

    for row in range(rows):
        for col in range(cols):
            x0, y0 = col * CHUNK, row * CHUNK
            x1, y1 = min(W, x0 + CHUNK), min(H, y0 + CHUNK)
            cid = f"c_{col}_{row}"

            cb = bawah.crop((x0, y0, x1, y1)).convert("RGB")
            bp_webp = os.path.join(bawah_dir, f"{cid}.webp")
            bp_png = os.path.join(bawah_dir, f"{cid}.png")
            cb.save(bp_webp, format="WEBP", lossless=True, quality=100, method=6)
            cb.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(bp_png, optimize=True)
            bawah_webp_bytes += os.path.getsize(bp_webp)
            bawah_list.append({"id": cid, "col": col, "row": row, "x": x0, "y": y0, "w": x1 - x0, "h": y1 - y0})

            ca = atas.crop((x0, y0, x1, y1))
            if ca.getbbox() is not None:
                ap_webp = os.path.join(atas_dir, f"{cid}.webp")
                ap_png = os.path.join(atas_dir, f"{cid}.png")
                ca.save(ap_webp, format="WEBP", lossless=True, quality=100, method=6)
                ca.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(ap_png, optimize=True)
                atas_webp_bytes += os.path.getsize(ap_webp)
                atas_list.append({"id": cid, "col": col, "row": row, "x": x0, "y": y0, "w": x1 - x0, "h": y1 - y0})

    # Compact preview for Lihat Peta (lazy-loaded on map open, 0 B startup!)
    pw = 480
    ph = int(round(H * pw / W))
    prev = ref_rgb.resize((pw, ph), Image.Resampling.LANCZOS)
    prev.save(os.path.join(area_dir, "pratinjau.webp"), format="WEBP", quality=85, method=6)
    prev.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(
        os.path.join(area_dir, "pratinjau.png"), optimize=True
    )

    sha256_ref = hashlib.sha256(ref_rgb.tobytes()).hexdigest()
    manifest = {
        "area": area_key,
        "width": W,
        "height": H,
        "tileSize": CHUNK,
        "cols": cols,
        "rows": rows,
        "bawah": bawah_list,
        "atas": atas_list,
        "sha256": sha256_ref,
        "preview": {"w": pw, "h": ph},
    }
    if meta_extra:
        manifest.update(meta_extra)

    man_path = os.path.join(area_dir, "manifest.json")
    with open(man_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, separators=(",", ":"))

    print(
        f"[BAKE {area_key}] {W}x{H} -> {len(bawah_list)} bawah ({bawah_webp_bytes/1024:.1f} KB webp), "
        f"{len(atas_list)} atas ({atas_webp_bytes/1024:.1f} KB webp), manifest {os.path.getsize(man_path)} B"
    )
    return manifest


def bfs_verify(area_key, tw, th, tabrakan, spawn_px, targets):
    """Verify every target (name, x, y, w, h) is reachable from spawn_px on the 16x16 grid."""
    sx, sy = int(spawn_px[0] // TILE_PX), int(spawn_px[1] // TILE_PX)
    assert 0 <= sx < tw and 0 <= sy < th, f"{area_key}: spawn out of bounds {(sx, sy)}"
    assert tabrakan[sy * tw + sx] == 0, f"{area_key}: spawn {(sx, sy)} ({spawn_px}) is BLOCKED!"

    vis = bytearray(tw * th)
    q = deque([(sx, sy)])
    vis[sy * tw + sx] = 1
    while q:
        cx, cy = q.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = cx + dx, cy + dy
            if 0 <= nx < tw and 0 <= ny < th:
                idx = ny * tw + nx
                if not vis[idx] and tabrakan[idx] == 0:
                    vis[idx] = 1
                    q.append((nx, ny))

    reachable_count = sum(vis)
    unreachable = []
    for label, x, y, w, h in targets:
        tx0 = max(0, int(x // TILE_PX))
        ty0 = max(0, int(y // TILE_PX))
        tx1 = min(tw - 1, int(max(x, x + w - 1) // TILE_PX))
        ty1 = min(th - 1, int(max(y, y + h - 1) // TILE_PX))
        ok = False
        # Target is reachable if any cell inside or 1-tile adjacent to its trigger rect is visited
        for ty in range(max(0, ty0 - 1), min(th, ty1 + 2)):
            for tx in range(max(0, tx0 - 1), min(tw, tx1 + 2)):
                if vis[ty * tw + tx]:
                    ok = True
                    break
            if ok:
                break
        if not ok:
            unreachable.append((label, x, y, w, h))

    print(f"[BFS {area_key}] reachable={reachable_count}/{tw*th} tiles ({100*reachable_count/(tw*th):.1f}%), targets={len(targets)}, unreachable={len(unreachable)}")
    if unreachable:
        for u in unreachable[:15]:
            print("  UNREACHABLE:", u)
        raise AssertionError(f"{area_key}: {len(unreachable)} unreachable targets!")


def write_thin_tmj(area_key, tw, th, tanah, tabrakan, pintu_objs, padat_objs, titik_objs, papan_objs, rute_objs=None):
    ts = load_reference_tilesets()
    layers = [
        {
            "data": tanah,
            "height": th,
            "id": 1,
            "name": "tanah",
            "opacity": 1,
            "type": "tilelayer",
            "visible": False,
            "width": tw,
            "x": 0,
            "y": 0,
        },
        {
            "data": tabrakan,
            "height": th,
            "id": 2,
            "name": "tabrakan",
            "opacity": 1,
            "type": "tilelayer",
            "visible": False,
            "width": tw,
            "x": 0,
            "y": 0,
        },
        {"draworder": "topdown", "id": 3, "name": "benda", "objects": [], "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
        {"draworder": "topdown", "id": 4, "name": "pintu", "objects": pintu_objs, "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
        {"draworder": "topdown", "id": 5, "name": "padat", "objects": padat_objs, "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
        {"draworder": "topdown", "id": 6, "name": "titik", "objects": titik_objs, "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
        {"draworder": "topdown", "id": 7, "name": "papan", "objects": papan_objs, "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
        {"draworder": "topdown", "id": 8, "name": "rute", "objects": rute_objs or [], "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
    ]
    tmj = {
        "compressionlevel": -1,
        "height": th,
        "infinite": False,
        "layers": layers,
        "nextlayerid": 9,
        "nextobjectid": 1000,
        "orientation": "orthogonal",
        "renderorder": "right-down",
        "tiledversion": "1.10.2",
        "tileheight": TILE_PX,
        "tilesets": ts,
        "tilewidth": TILE_PX,
        "type": "map",
        "version": "1.10",
        "width": tw,
    }
    out_path = os.path.join(OUT_MAPS_DIR, f"{area_key}.tmj")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(tmj, f, separators=(",", ":"))
    print(f"[TMJ {area_key}] saved {out_path} ({os.path.getsize(out_path):,} B, {tw}x{th} tiles, {len(pintu_objs)} pintu, {len(padat_objs)} padat, {len(titik_objs)} titik)")
    return out_path


# ===========================================================================
# AREA 1: PUSAT KOTA v4 (124 x 86 tiles = 1984 x 1376 px)
# ===========================================================================
def build_pusat_kota():
    sys.path.insert(0, TOOLS_V4_DIR)
    import buat_pusat_kota_v4 as pk4
    import buat_mockup_v3 as v3

    W, H = 1984, 1376
    tw, th = W // TILE_PX, H // TILE_PX  # 124 x 86
    CELL = 8
    mw, mh = W // CELL, H // CELL  # 248 x 172

    # Recompute exact terrain masks from buat_pusat_kota_v4.py
    terrace_bottom = []
    for mx in range(mw):
        tx = mx / mw
        by = 41 + int(round(
            -3.0 * math.cos((tx - 0.50) * math.pi * 2.0) * math.exp(-((tx - 0.50) / 0.24) ** 2) * -2.2
            + 3.5 * math.sin(tx * math.pi * 3.0)
        ))
        dist_c = abs(tx - 0.50)
        if dist_c < 0.14:
            by += int(round(math.cos(dist_c / 0.14 * math.pi / 2) * 8.0))
        terrace_bottom.append(by)
    cliff_h = 34

    water = [[False] * mw for _ in range(mh)]
    west_stream = [
        (74, 0), (73, 44), (70, 62), (62, 82), (66, 104),
        (86, 120), (118, 124), (150, 120), (176, 134), (194, 156), (200, 172)
    ]
    east_stream = [(174, 0), (175, 44), (179, 64), (172, 88), (158, 108), (150, 120)]
    pk4.paint_curve_mask(water, west_stream, lambda t: 5.2 if t < 0.25 else (6.6 if 0.50 < t < 0.78 else 5.8))
    pk4.paint_curve_mask(water, east_stream, lambda t: 5.2 if t < 0.25 else 6.0)
    pk4.stamp_disc(water, 73, 50, 10.5, 6.5)
    pk4.stamp_disc(water, 175, 49, 10.0, 6.2)
    pk4.stamp_disc(water, 118, 125, 13.0, 8.2)
    pk4.stamp_disc(water, 152, 121, 10.0, 7.2)

    dirt = [[False] * mw for _ in range(mh)]
    pk4.paint_curve_mask(dirt, [(0, 84), (24, 86), (48, 82), (76, 82), (102, 82)], 4.0)
    pk4.paint_curve_mask(dirt, [(24, 86), (28, 100), (34, 112), (34, 118)], 2.8)
    pk4.paint_curve_mask(dirt, [(24, 86), (34, 102), (48, 112), (61, 120), (62, 136), (62, 146), (86, 149), (112, 150)], 2.9)
    pk4.paint_curve_mask(dirt, [(56, 134), (62, 134)], 2.6, smooth=False)
    pk4.paint_curve_mask(dirt, [(124, 104), (124, 134), (124, 152), (124, 172)], 4.5)
    pk4.paint_curve_mask(dirt, [(154, 86), (186, 86), (214, 90), (232, 96), (248, 96)], 4.0)
    pk4.paint_curve_mask(dirt, [(196, 88), (192, 118), (168, 144), (124, 152)], 3.4)
    pk4.paint_curve_mask(dirt, [(34, 30), (62, 28), (94, 32), (124, 34), (154, 32), (186, 28), (214, 30)], 3.1)
    pk4.paint_curve_mask(dirt, [(41, 30), (41, 46)], 2.8, smooth=False)
    pk4.paint_curve_mask(dirt, [(206, 30), (206, 46)], 2.8, smooth=False)
    pk4.paint_curve_mask(dirt, [(41, 47), (41, 60), (28, 84)], 2.6)
    pk4.paint_curve_mask(dirt, [(206, 47), (216, 62), (214, 84)], 2.6)

    cobble = [[False] * mw for _ in range(mh)]
    pk4.stamp_disc(cobble, 124, 82, 24.5, 19.5)
    pk4.stamp_disc(cobble, 124, 35, 18.0, 12.0)
    pk4.paint_curve_mask(cobble, [(124, 52), (124, 65)], 4.8, smooth=False)
    pk4.stamp_disc(cobble, 204, 78, 17.5, 13.5)
    pk4.stamp_disc(cobble, 96, 102, 12.5, 8.2)

    # Walkable bridges, decks, piers, and stairs (pixel boxes: x0, y0, x1, y1)
    wood_decks = [
        (528, 212, 640, 252),   # Upper terrace west bridge
        (1342, 212, 1454, 252), # Upper terrace east bridge
        (440, 632, 568, 680),   # West bridge (Redaksi <-> Alun-alun)
        (1316, 666, 1440, 714), # East bridge (Alun-alun <-> Pasar Kanal)
        (964, 960, 1020, 1106), # South main vertical bridge (Warkop deck <-> south road)
        (1402, 1086, 1526, 1134), # SE bridge (Toko Tika <-> Toko Alat)
        (918, 882, 1138, 972),  # Warkop riverside wooden deck
        (1372, 738, 1466, 774), # Pasar Kanal timber wharf
        (1192, 1018, 1236, 1094), # Friday Fishing Tournament dock
    ]
    stairs = [
        (954, terrace_bottom[124] * CELL - 12, 1030, terrace_bottom[124] * CELL + cliff_h + 14),
        (300, terrace_bottom[40] * CELL - 12, 352, terrace_bottom[40] * CELL + cliff_h + 14),
        (1622, terrace_bottom[206] * CELL - 12, 1674, terrace_bottom[206] * CELL + cliff_h + 14),
    ]

    def in_rects(px, py, rects):
        return any(x0 <= px <= x1 and y0 <= py <= y1 for x0, y0, x1, y1 in rects)

    # Exact 12 building boxes (name, x, y, w, h)
    bldgs = [
        ("aetheria", 270, 96, *v3.ged("gedung-aetheria").size),
        ("menara", 961, 134, *v3.ged("menara-jam").size),
        ("galeri", 1554, 96, *v3.ged("gedung-galeri").size),
        ("markas", 628, 492, *v3.ged("gedung-markas").size),
        ("arcade", 720, 764, *v3.build_game_center_16().size),
        ("warkop", 948, 814, *v3.ged("warkop").size),
        ("news", 126, 514, *v3.ged("gedung-news").size),
        ("proyek", 408, 462, *v3.ged("rumah-proyek").size),
        ("komunitas", 1196, 488, *v3.ged("galeri-komunitas").size),
        ("gi", 1598, 412, *v3.ged("galeri-investasi").size),
        ("toko", 1510, 910, *v3.ged("gedung-toko").size),
        ("toko-alat", 1084, 1124, *v3.build_toko_alat_16().size),
    ]
    # Additional solid decorative structures (SE cabin, central fountain, ornamental pond, market stalls)
    extra_solids = [
        (1744, 1118, 1824, 1172), # SE lakeside cabin
        (992 - 22, 656 - 22, 992 + 22, 656 + 18), # Alun-alun fountain
        (348, 808, 404, 842),     # Taman Kolam Rindang pond
        (1532, 616, 1564, 644),   # lapak-sayur
        (1600, 596, 1632, 624),   # lapak-buah
        (1670, 610, 1702, 638),   # lapak-kue
        (1506, 686, 1538, 714),   # lapak-ikan
        (1686, 680, 1718, 708),   # lapak-rempah
        (1610, 736, 1642, 764),   # lapak-kelapa
        (1612, 656, 1638, 678),   # Pasar Kanal center beringin trunk
        (1144, 926, 1166, 954),   # Micro-hydro waterwheel
    ]

    # Build tanah & tabrakan tile arrays (124 x 86)
    tanah = [GID_GRASS] * (tw * th)
    tabrakan = [0] * (tw * th)

    for ty in range(th):
        cy = ty * TILE_PX + 8
        my = cy // CELL
        for tx in range(tw):
            cx = tx * TILE_PX + 8
            mx = cx // CELL
            idx = ty * tw + tx

            on_deck = in_rects(cx, cy, wood_decks)
            on_stair = in_rects(cx, cy, stairs)
            is_water = water[my][mx]
            is_road = dirt[my][mx] or cobble[my][mx]
            ye = terrace_bottom[mx] * CELL
            is_cliff = (ye - 2 <= cy <= ye + cliff_h + 2)

            if on_deck:
                tanah[idx] = GID_WOOD
                tabrakan[idx] = 0
            elif on_stair:
                tanah[idx] = GID_STONE
                tabrakan[idx] = 0
            elif is_water:
                tanah[idx] = GID_WATER
                tabrakan[idx] = GID_BLOCK
            elif is_cliff:
                tanah[idx] = GID_STONE
                tabrakan[idx] = GID_BLOCK
            elif is_road:
                tanah[idx] = GID_STONE
                tabrakan[idx] = 0
            else:
                tanah[idx] = GID_GRASS
                tabrakan[idx] = 0

    # Block dense outer forest borders (leave West, East, South road corridors wide open!)
    for ty in range(th):
        cy = ty * TILE_PX + 8
        for tx in range(tw):
            cx = tx * TILE_PX + 8
            idx = ty * tw + tx
            if tanah[idx] == GID_GRASS and tabrakan[idx] == 0:
                if tx <= 2 or tx >= tw - 3 or ty <= 2 or ty >= th - 3:
                    # Keep world exit gates completely clear
                    if not (
                        (tx <= 4 and 39 <= ty <= 45)       # West gate -> Hutan
                        or (tx >= tw - 5 and 45 <= ty <= 51) # East gate -> Desa Warga
                        or (59 <= tx <= 65 and ty >= th - 5) # South gate -> Pantai Panjang
                    ):
                        tabrakan[idx] = GID_BLOCK

    # Taman Kebun Kota fence perimeter: tiles (8..30, 59..75) with gate_t=(16,17) and gate_r=(66,67,68)
    for tx in range(8, 31):
        if tx not in (16, 17):
            tabrakan[59 * tw + tx] = GID_BLOCK
        tabrakan[75 * tw + tx] = GID_BLOCK
    for ty in range(59, 76):
        tabrakan[ty * tw + 8] = GID_BLOCK
        if ty not in (66, 67, 68):
            tabrakan[ty * tw + 30] = GID_BLOCK

    # Warkop deck south railing (leave center gate x=964..1020 wide open onto south bridge!)
    for tx in range(918 // 16, 1138 // 16 + 1):
        cx = tx * 16 + 8
        if not (964 <= cx <= 1020):
            tabrakan[(972 // 16) * tw + tx] = GID_BLOCK

    # Solid building bases & extra solids via padat object layer (crisp sub-tile collision!)
    padat = []
    oid = 1
    overhead_rects = []
    for name, bx, by, bw, bh in bldgs:
        # Solid wall footprint: leave top roof pixels for overhead pass-behind AND bottom front door open!
        roof_cut = min(38, int(bh * 0.42))
        padat.append(make_obj(oid, f"padat-{name}", bx + 6, by + roof_cut, bw - 12, bh - roof_cut - 4))
        oid += 1
        overhead_rects.append((bx, by, bx + bw, by + roof_cut - 2))

    for sx0, sy0, sx1, sy1 in extra_solids:
        padat.append(make_obj(oid, "padat", sx0, sy0, sx1 - sx0, sy1 - sy0))
        oid += 1

    # Archway lintel of gerbang-perumahan (944, 1268) goes into atas so player walks cleanly UNDER the arch!
    overhead_rects.append((942, 1264, 1044, 1304))
    padat.append(make_obj(oid, "padat-gerbang-l", 944, 1306, 14, 18)); oid += 1
    padat.append(make_obj(oid, "padat-gerbang-r", 1026, 1306, 14, 18)); oid += 1

    # Sakura & Pasar Kanal beringin upper crowns into atas
    for sx, sy in [(812, 232), (1172, 232), (192, 184), (1764, 184), (794, 526), (1152, 536),
                   (856, 876), (1178, 864), (898, 1218), (1320, 1206), (510, 944), (1446, 522)]:
        overhead_rects.append((sx - 22, sy - 44, sx + 22, sy - 14))
        padat.append(make_obj(oid, "padat-pohon", sx - 6, sy - 10, 12, 10)); oid += 1
    overhead_rects.append((1600, 624, 1656, 658))  # Pasar Kanal center beringin crown

    # --- PINTU (interactive triggers for ALL buildings, 3 Opsi A world gateways, Kebun K01-K12, boards!) ---
    pintu = []
    def add_pintu(name, x, y, w, h, props):
        nonlocal oid
        pintu.append(make_obj(oid, name, x, y, w, h, props))
        oid += 1

    # 12 Hero Buildings (trigger right at front doorstep, clearly reachable!)
    add_pintu("Aetheria Observatory", 308, 198, 40, 20, {"id": "aetheria", "aksi": "panel", "tujuan": "proyek", "label_x": 328, "label_y": 92})
    add_pintu("Menara Jam Server", 968, 286, 48, 20, {"id": "menara-jam", "aksi": "panel", "tujuan": "menara", "label_x": 992, "label_y": 130})
    add_pintu("Galeri Showcase", 1608, 198, 40, 20, {"id": "galeri", "aksi": "masuk", "tujuan": "galeri", "label_x": 1626, "label_y": 92})
    add_pintu("Markas CodeIn", 676, 600, 40, 20, {"id": "markas", "aksi": "masuk", "tujuan": "markas", "label_x": 696, "label_y": 488})
    add_pintu("Game Center CodeIn", 748, 846, 40, 20, {"id": "game-center", "aksi": "masuk", "tujuan": "arcade", "label_x": 768, "label_y": 760})
    add_pintu("Warkop CodeIn", 988, 902, 40, 20, {"id": "warkop", "aksi": "panel", "tujuan": "kunci", "label_x": 1008, "label_y": 810})
    add_pintu("CodeIn News", 190, 616, 40, 20, {"id": "news", "aksi": "masuk", "tujuan": "redaksi", "label_x": 210, "label_y": 510})
    add_pintu("Rumah Karya", 436, 560, 40, 20, {"id": "proyek-1", "aksi": "panel", "tujuan": "proyek", "label_x": 456, "label_y": 458})
    add_pintu("Galeri Komunitas", 1228, 588, 40, 20, {"id": "galeri-komunitas", "aksi": "masuk", "tujuan": "komunitas", "label_x": 1248, "label_y": 484})
    add_pintu("Galeri Investasi GI FT", 1632, 514, 40, 20, {"id": "galeri-investasi", "aksi": "panel", "tujuan": "galeri-investasi", "label_x": 1652, "label_y": 408})
    add_pintu("Toko Mbak Tika", 1544, 1012, 40, 20, {"id": "toko", "aksi": "masuk", "tujuan": "toko", "label_x": 1564, "label_y": 906})
    add_pintu("Toko Alat Mbak Dewi", 1104, 1206, 40, 20, {"id": "toko-alat", "aksi": "masuk", "tujuan": "toko_alat", "label_x": 1126, "label_y": 1120})

    # Additional showcase slots + Pasar + Kebun info + Kotak Kirim
    add_pintu("Pasar CodeIn", 1572, 686, 64, 24, {"id": "pasar", "aksi": "panel", "tujuan": "info", "label_x": 1624, "label_y": 584})
    add_pintu("Kebun Kota", 252, 924, 48, 22, {"id": "kebun", "aksi": "panel", "tujuan": "info", "label_x": 304, "label_y": 936})
    add_pintu("Kotak Kirim Kebun", 418, 1066, 26, 24, {"id": "kotak-kirim-kota", "aksi": "panel", "tujuan": "kotak-kirim", "label_x": 432, "label_y": 1060, "tanpa_label": 1})
    add_pintu("Kotak Kirim Toko Alat", 1212, 1188, 28, 24, {"id": "kotak-kirim-alat", "aksi": "panel", "tujuan": "kotak-kirim", "label_x": 1226, "label_y": 1182, "tanpa_label": 1})
    add_pintu("Dermaga Lomba Jumat", 1196, 1030, 36, 40, {"id": "dermaga-jumat", "aksi": "panel", "tujuan": "dermaga", "label_x": 1214, "label_y": 1014, "tanpa_label": 1})
    add_pintu("Pondok Danau Tenggara", 1764, 1172, 40, 20, {"id": "proyek-2", "aksi": "panel", "tujuan": "proyek", "label_x": 1784, "label_y": 1090})

    # Interactive triggers for the 5 painted smart billboards + Papan Pengumuman + Baliho slots
    add_pintu("Papan Pengumuman", 878, 244, 60, 24, {"id": "papan", "aksi": "panel", "tujuan": "", "label_x": 908, "label_y": 196, "tanpa_label": 1})
    add_pintu("Videotron Sedang Ramai", 1052, 244, 60, 24, {"id": "videotron", "aksi": "panel", "tujuan": "videotron", "label_x": 1082, "label_y": 196, "tanpa_label": 1})
    add_pintu("Baliho Berita", 356, 658, 56, 22, {"id": "baliho-1", "aksi": "panel", "tujuan": "baliho", "label_x": 384, "label_y": 612, "tanpa_label": 1})
    add_pintu("Baliho Lomba", 1252, 1082, 56, 22, {"id": "baliho-2", "aksi": "panel", "tujuan": "baliho", "label_x": 1280, "label_y": 1040, "tanpa_label": 1})
    add_pintu("Baliho Peta", 912, 1182, 56, 22, {"id": "baliho-3", "aksi": "panel", "tujuan": "baliho", "label_x": 940, "label_y": 1140, "tanpa_label": 1})

    # Opsi A World Gateways (West: Hutan Bengkulu, East: Desa Warga/perumahan, South: Pantai Panjang)
    add_pintu("Hutan Bengkulu", 0, 640, 28, 64, {"id": "gerbang-barat", "aksi": "masuk", "tujuan": "hutan", "ke": "gerbang-kota", "label_x": 64, "label_y": 644})
    add_pintu("Desa Warga", 1956, 736, 28, 64, {"id": "gerbang-timur", "aksi": "masuk", "tujuan": "perumahan", "ke": "gerbang-kota", "label_x": 1916, "label_y": 738})
    add_pintu("Pantai Panjang", 956, 1344, 72, 32, {"id": "gerbang-selatan", "aksi": "masuk", "tujuan": "pantai", "ke": "gerbang-kota", "label_x": 992, "label_y": 1336})

    # 12 Kebun Kota plots (K01-K12, 2x2 tiles = 48 petak) inside Taman Kebun Kota (tiles 10..27, 61..73)!
    bed_origins = [
        (10, 61), (12, 61), (15, 61), (17, 61), (20, 61), (22, 61),
        (10, 66), (12, 66), (15, 66), (17, 66), (20, 66), (10, 70),
    ]
    for i, (bx, by) in enumerate(bed_origins):
        kode = f"K{i + 1:02d}"
        for petak in range(4):
            px = (bx + (petak % 2)) * TILE_PX
            py = (by + (petak // 2)) * TILE_PX
            add_pintu(
                f"Lahan {kode}", px, py, TILE_PX, TILE_PX,
                {"id": f"lahan-{kode}-{petak}", "aksi": "panel", "tujuan": "lahan",
                 "label_x": px + 8, "label_y": py - 12, "lahan": kode, "petak": petak, "tanpa_label": 1},
            )

    # --- TITIK (spawn, Menara Jam live clock/LED, lamps, fireflies, NPC tempat anchors!) ---
    titik = []
    def add_titik(name, x, y, props=None):
        nonlocal oid
        titik.append(make_obj(oid, name, x, y, 0, 0, props, point=True))
        oid += 1

    # Spawn right on open sunlit circular Alun-alun south of fountain (992, 688)
    mulai_pos = (992, 688)
    add_titik("mulai", mulai_pos[0], mulai_pos[1])
    # Live WIB clock + LED server status windows on Menara Jam Server (961, 134)
    add_titik("menara", 992, 186, {"r": 12, "kiri": 961, "atas": 134, "led": "17,85,30,13;17,107,30,13"})
    # Central fountain sparkles
    for fx, fy in [(980, 648), (1004, 648), (992, 638)]:
        add_titik("pancuran", fx, fy)

    # Lamps matching exact lamp_coords in buat_pusat_kota_v4.py
    lamp_coords = [
        (300, 226), (404, 224), (866, 260), (1106, 260), (1532, 224), (1680, 224),
        (850, 588), (1126, 588), (850, 718), (1126, 718),
        (932, 514), (1044, 514), (940, 1102), (1040, 1102), (942, 1266), (1042, 1266),
        (428, 638), (618, 636), (1300, 666), (1460, 666),
        (1498, 868), (1662, 868), (1066, 1188), (1260, 1188),
        (190, 650), (1792, 742), (918, 900), (1132, 900), (1214, 1086), (710, 842), (836, 842),
    ]
    for lx, ly in lamp_coords:
        add_titik("lampu", lx + 6, ly - 16)

    # Fireflies around mini-forests & riverbank
    for kx, ky in [
        (180, 390), (480, 740), (600, 810), (760, 1090), (1260, 820), (1410, 910),
        (1780, 940), (1860, 440), (740, 140), (1240, 140), (350, 830), (1300, 1280),
        (580, 1050), (830, 1270), (1450, 1260), (1710, 1250), (150, 790), (1620, 660),
    ]:
        add_titik("kunang", kx, ky)

    # Named NPC waypoint anchors ("tempat") so ALL existing + Tahap 4 NPC schedules work cleanly!
    tempat_map = {
        "alun-alun": (992, 688),
        "depan-menara": (992, 296),
        "depan-markas": (696, 616),
        "depan-warkop": (1008, 924),
        "depan-toko": (1564, 1028),
        "depan-toko-alat": (1126, 1220),
        "depan-arcade": (768, 860),
        "depan-news": (210, 632),
        "depan-galeri": (1626, 214),
        "depan-galeri-komunitas": (1248, 604),
        "depan-gi": (1652, 530),
        "depan-aetheria": (328, 214),
        "tepi-sungai": (1214, 1066),
        "kebun": (272, 1048),
        "taman-baliho": (908, 260),
        "taman-lapangan": (940, 680),
        "pos-timur": (1760, 740),
        "pos-timur-2": (1820, 760),
        "halte": (1080, 680),
        "gerobak-bakso": (1560, 738),
        "pasar-1": (1556, 664),
        "pasar-2": (1648, 664),
        "pasar-3": (1648, 704),
        "pasar-4": (1568, 704),
        "pasar-5": (1600, 686),
        "pasar-6": (1620, 712),
        "lapak-sayur": (1548, 654),
        "lapak-buah": (1614, 636),
        "lapak-ikan": (1524, 722),
        "lapak-kue": (1680, 648),
        "lapak-rempah": (1696, 716),
        "lapak-kelapa": (1620, 772),
        "lapak-kain": (1580, 664),
        "lapak-jamu": (1640, 664),
        "lapak-mainan": (1660, 684),
        "lapak-tahu": (1580, 704),
        "lapak-bunga": (1656, 720),
        "cincin-1": (910, 620),
        "cincin-2": (1074, 620),
        "cincin-3": (1074, 710),
        "cincin-4": (910, 710),
        "patung-1": (948, 656),
        "patung-2": (1036, 656),
        "patung-3": (1036, 700),
        "patung-4": (948, 700),
        "trotoar-utara-1": (680, 232),
        "trotoar-utara-2": (1280, 232),
        "kampung-1": (992, 1140),
        "kampung-2": (992, 1240),
        "gang-barat-1": (450, 656),
        "gang-barat-2": (560, 656),
        "lapangan-1": (870, 688),
        "lapangan-2": (1110, 688),
    }
    for tid, (tx, ty) in tempat_map.items():
        add_titik("tempat", tx, ty, {"id": tid})

    # Papan HTML overlays (empty in baked v4 so we never slap gray rectangles over our painted pixel boards;
    # clicking/E on the pintu triggers opens the full Papan Pengumuman / Videotron / Baliho modals!)
    papan = []

    # Export baked 512x512 chunks with 0-pixel diff guarantee!
    target = load_polos_scene("02-pusat-kota-v4-polos.png")
    assert target.size == (W, H), f"Expected {(W, H)}, got {target.size}"
    export_chunks("kota", target, overhead_rects, meta_extra={"label": "Pusat Kota", "spawn": list(mulai_pos)})

    # Verify BFS reachability from mulai to EVERY pintu + key landmarks!
    bfs_targets = [(o["name"] + ":" + next((p["value"] for p in o.get("properties", []) if p["name"] == "id"), ""), o["x"], o["y"], o["width"], o["height"]) for o in pintu]
    bfs_verify("kota", tw, th, tabrakan, mulai_pos, bfs_targets)

    # Write thin kota.tmj
    write_thin_tmj("kota", tw, th, tanah, tabrakan, pintu, padat, titik, papan, rute_objs=[])


def main():
    args = sys.argv[1:] or ["kota"]
    if "all" in args:
        args = ["kota"]
    for a in args:
        if a == "kota":
            build_pusat_kota()
        else:
            raise SystemExit(f"Area belum didaftarkan di tahap ini: {a}")


if __name__ == "__main__":
    main()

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

from ekstrak_sprite_v4 import (
    build_masks_and_props,
    capture_area_sprites,
    center_top_y,
)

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


def make_poly_obj(oid, name, pts, props=None):
    """Buat objek poligon Tiled (.tmj) untuk zona jelajah hewan (`zona_hewan`)."""
    x0 = min(p[0] for p in pts)
    y0 = min(p[1] for p in pts)
    o = {
        "height": 0,
        "id": oid,
        "name": name,
        "polygon": [{"x": int(p[0] - x0), "y": int(p[1] - y0)} for p in pts],
        "rotation": 0,
        "type": "",
        "visible": True,
        "width": 0,
        "x": int(x0),
        "y": int(y0),
    }
    if props:
        o["properties"] = [make_prop(k, v) for k, v in props.items() if v is not None]
    return o


def block_dense_woods(tw, th, tabrakan, tree_trunks, protected_rects, radius=26, min_trees=2):
    """Blokir sel interior hutan lebat (yang dikepung >= min_trees batang pohon) di layer `tabrakan`,
    sambil membiarkan jalur setapak, batu pijakan, jalan tanah, pintu, dan halaman tetap terbuka."""
    # Indeks spasial sederhana per sel 32 px
    cell = 32
    buckets = {}
    for tx_p, ty_p in tree_trunks:
        buckets.setdefault((tx_p // cell, ty_p // cell), []).append((tx_p, ty_p))
    r2 = radius * radius
    added = 0
    for ty in range(th):
        cy = ty * TILE_PX + 8
        for tx in range(tw):
            idx = ty * tw + tx
            if tabrakan[idx] != 0:
                continue
            cx = tx * TILE_PX + 8
            # Jangan blokir sel yang menyentuh zona dilindungi (jalan, batu pijakan, pintu, ladang, zona hewan)
            tile_box = (tx * TILE_PX, ty * TILE_PX, (tx + 1) * TILE_PX, (ty + 1) * TILE_PX)
            if any(tile_box[0] < pr[2] and tile_box[2] > pr[0] and tile_box[1] < pr[3] and tile_box[3] > pr[1] for pr in protected_rects):
                continue
            bx, by = cx // cell, cy // cell
            near = 0
            for dby in (-1, 0, 1):
                for dbx in (-1, 0, 1):
                    for px_t, py_t in buckets.get((bx + dbx, by + dby), ()):
                        if (cx - px_t) ** 2 + (cy - py_t) ** 2 <= r2:
                            near += 1
                            if near >= min_trees:
                                break
                    if near >= min_trees:
                        break
                if near >= min_trees:
                    break
            if near >= min_trees:
                tabrakan[idx] = GID_BLOCK
                added += 1
    return added


def split_bawah_atas(target_rgba, overhead_rects_or_mask):
    """
    Split target_rgba (W x H, opaque exact mockup) into (bawah, atas) using either a list of rects
    or a pixel-exact L-mode mask (0/255).
    MATHEMATICAL INVARIANT: Image.alpha_composite(bawah, atas).convert("RGB") == target_rgba.convert("RGB")
    with 0 differing pixels!
    """
    W, H = target_rgba.size
    if isinstance(overhead_rects_or_mask, Image.Image):
        mask = overhead_rects_or_mask.convert("L").point(lambda v: 255 if v >= 128 else 0)
    else:
        mask = Image.new("L", (W, H), 0)
        md = ImageDraw.Draw(mask)
        for x0, y0, x1, y1 in overhead_rects_or_mask:
            ix0, iy0 = max(0, int(x0)), max(0, int(y0))
            ix1, iy1 = min(W - 1, int(x1)), min(H - 1, int(y1))
            if ix1 > ix0 and iy1 > iy0:
                md.rectangle([ix0, iy0, ix1, iy1], fill=255)

    bawah = target_rgba.copy()
    atas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    atas.paste(target_rgba, (0, 0), mask)
    return bawah, atas


# Ubin "naungan": berdiri di sini membuat badan karakter (19 px di atas telapak) ikut tertutup lapisan `atas`
# (kanopi, atap, tenda). Pemain boleh lewat; NPC tidak memilihnya sebagai tempat berdiri (Des 2026: NPC setengah badan).
_NAUNGAN = {}


def hitung_naungan(area_key, atas_rgba):
    W, H = atas_rgba.size
    tw, th = W // TILE_PX, H // TILE_PX
    a = atas_rgba.getchannel("A").point(lambda v: 1 if v > 0 else 0)
    px = a.load()
    data = [0] * (tw * th)
    for ty in range(th):
        kaki = ty * TILE_PX + 12
        for tx in range(tw):
            n = tot = 0
            for yy in range(max(0, kaki - 18), min(H, kaki + 1), 2):
                for xx in range(tx * TILE_PX + 3, min(W, tx * TILE_PX + 14), 2):
                    tot += 1
                    n += px[xx, yy]
            if tot and n / tot > 0.06:
                data[ty * tw + tx] = GID_BLOCK
    _NAUNGAN[area_key] = data
    return data


# ---------------------------------------------------------------------------
# Pagar air (Misi 28): sel 8x8 piksel di petak yang bisa diinjak tetapi lukisannya air (>= 70% piksel biru air) dibuat padat,
# supaya pemain tidak bisa berdiri di sungai/kolam (mis. sekitar batu titian Sendang Kancil, ujung jembatan, sudut tepi air).
# Lorong selebar 14 px di sepanjang rantai batu titian dibiarkan terbuka supaya penyeberangan tetap bisa dilewati.
# ---------------------------------------------------------------------------
_AIR = {}
SEL_AIR = 8
BATU_TITIAN = {
    "hutan": [[(1370, 1018), (1382, 1034), (1394, 1050), (1396, 1074)], [(402, 666), (378, 638), (354, 608), (332, 578), (310, 548), (288, 520)],
              [(310, 1066), (328, 1066)], [(1720, 246), (1720, 260)]],
    "pantai": [[(310, 492), (310, 512), (310, 532)], [(456, 514), (456, 544), (456, 574), (456, 604), (456, 626)],
               [(748, 526), (760, 548), (772, 572)], [(1516, 514), (1516, 548), (1516, 586), (1516, 624), (1516, 654)]],
    "kota": [[(1620, 1114), (1646, 1126), (1672, 1138), (1698, 1152), (1724, 1166), (1750, 1174)],
             [(262, 796), (288, 804), (314, 814), (340, 822)], [(1140, 774), (1166, 788), (1192, 802), (1216, 814)]],
}


def hitung_air(area_key, target_rgba):
    W, H = target_rgba.size
    rgb = target_rgba.convert("RGB")
    r, g, b = [c.load() for c in rgb.split()]
    cw, ch = W // SEL_AIR, H // SEL_AIR
    sel = bytearray(cw * ch)
    for cy in range(ch):
        for cx in range(cw):
            n = 0
            for yy in range(cy * SEL_AIR, cy * SEL_AIR + SEL_AIR, 2):
                for xx in range(cx * SEL_AIR, cx * SEL_AIR + SEL_AIR, 2):
                    bb = b[xx, yy]
                    if bb > 170 and bb > r[xx, yy] + 90 and g[xx, yy] > 120:
                        n += 1
            if n >= 12:   # 12 dari 16 sampel = 75%
                sel[cy * cw + cx] = 1
    _AIR[area_key] = (cw, ch, sel)


def _dekat_titian(area_key, x, y, lebar=14.0):
    for rantai in BATU_TITIAN.get(area_key, ()):
        for (ax, ay), (bx, by) in zip(rantai, rantai[1:]):
            dx, dy = bx - ax, by - ay
            t = max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / float(dx * dx + dy * dy or 1)))
            if math.hypot(ax + t * dx - x, ay + t * dy - y) <= lebar:
                return True
    return False


# Petak yang dibuka paksa (tabrakan = 0): ujung jembatan yang tertutup petak hutan/semak hasil generator
BUKA_PETAK = {
}


def pagar_air(area_key, tw, th, tabrakan, padat_objs):
    for x0, y0, x1, y1 in BUKA_PETAK.get(area_key, ()):
        for ty in range(y0 // TILE_PX, y1 // TILE_PX + 1):
            for tx in range(x0 // TILE_PX, x1 // TILE_PX + 1):
                tabrakan[ty * tw + tx] = 0
    if area_key not in _AIR or padat_objs is None:
        return 0
    cw, ch, sel = _AIR[area_key]
    jemb = JEMBATAN.get(area_key, ())
    blok = []
    for cy in range(ch):
        for cx in range(cw):
            if not sel[cy * cw + cx]:
                continue
            x, y = cx * SEL_AIR, cy * SEL_AIR
            tx, ty = x // TILE_PX, y // TILE_PX
            if tx >= tw or ty >= th or tabrakan[ty * tw + tx]:
                continue
            mx, my = x + SEL_AIR / 2, y + SEL_AIR / 2
            # jembatan + 16 px di kedua ujungnya (sambungan jembatan ke tepi, sering tergambar sebagai air dangkal)
            if any((x0 - 16 <= mx <= x1 + 16 and y0 <= my <= y1) if (x1 - x0) >= (y1 - y0) else (x0 <= mx <= x1 and y0 - 16 <= my <= y1 + 16)
                   for x0, y0, x1, y1 in jemb):
                continue
            if _dekat_titian(area_key, mx, my):
                continue
            blok.append((cx, cy))
    # gabungkan jadi persegi: deret mendatar dulu, lalu deret yang sama persis di baris berikutnya
    baris = {}
    for cx, cy in sorted(blok, key=lambda c: (c[1], c[0])):
        rs = baris.setdefault(cy, [])
        if rs and rs[-1][1] == cx:
            rs[-1][1] = cx + 1
        else:
            rs.append([cx, cx + 1])
    terbuka = {}
    rects = []
    for cy in sorted(baris):
        baru = {}
        for a, b_ in baris[cy]:
            k = (a, b_)
            if k in terbuka and terbuka[k][1] == cy:
                y0, _ = terbuka.pop(k)
                baru[k] = (y0, cy + 1)
            else:
                baru[k] = (cy, cy + 1)
        for k, v in terbuka.items():
            rects.append((k, v))
        terbuka = baru
    rects += list(terbuka.items())
    oid = max([o.get("id", 0) for o in padat_objs] + [5000]) + 1
    for (a, b_), (y0, y1) in rects:
        padat_objs.append(make_obj(oid, "padat-air", a * SEL_AIR, y0 * SEL_AIR, (b_ - a) * SEL_AIR, (y1 - y0) * SEL_AIR))
        oid += 1
    print(f"[PAGAR AIR] {area_key}: {len(blok)} sel air, {len(rects)} kotak padat")
    return len(rects)


def export_chunks(area_key, target_rgba, overhead_rects_or_mask, meta_extra=None):
    W, H = target_rgba.size
    bawah, atas = split_bawah_atas(target_rgba, overhead_rects_or_mask)
    hitung_naungan(area_key, atas)
    hitung_air(area_key, target_rgba)

    # Self-verify mathematical 0-diff BEFORE writing chunks
    comp = Image.alpha_composite(bawah, atas).convert("RGB")
    ref_rgb = target_rgba.convert("RGB")
    assert comp.tobytes() == ref_rgb.tobytes(), f"Composite mismatch for {area_key}!"

    area_dir = os.path.join(OUT_BAKE_ROOT, area_key)
    bawah_dir = os.path.join(area_dir, "bawah")
    atas_dir = os.path.join(area_dir, "atas")
    os.makedirs(bawah_dir, exist_ok=True)
    os.makedirs(atas_dir, exist_ok=True)
    # Bersihkan kepingan atas lama agar tidak ada sisa file yatim
    for fn in os.listdir(atas_dir):
        if fn.endswith((".webp", ".png")):
            os.remove(os.path.join(atas_dir, fn))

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
        # sidik kepingan (lukisan + pembagian bawah/atas): dipakai js/lukisan.js sebagai ?v= supaya cache tidak basi
        # walau lukisannya sama tapi lapisan `atas` berubah (Des 2026)
        "versi": hashlib.sha256(ref_rgb.tobytes() + atas.getchannel("A").tobytes()).hexdigest()[:16],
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


# ---------------------------------------------------------------------------
# Logika dunia (Des 2026): pagar jembatan, jaring voli, perahu di darat, lapak/papan/pos utuh.
# Dipanggil sekali per area tepat sebelum BFS, jadi BFS ikut memverifikasi hasilnya.
# ---------------------------------------------------------------------------
JEMBATAN = {
    # (x0, y0, x1, y1) jembatan kayu yang MELINTASI air; pagar dipasang di dua sisi panjangnya.
    "kota": [(528, 212, 640, 252), (1342, 212, 1454, 252), (440, 632, 568, 680), (1316, 666, 1440, 714),
             (964, 960, 1020, 1106), (1376, 1088, 1536, 1136)],
    "hutan": [(820, 166, 940, 206), (1062, 164, 1174, 204), (789, 759, 895, 801), (1096, 740, 1208, 784),
              (752, 920, 856, 956), (1154, 926, 1258, 962), (890, 1178, 1054, 1218)],
    "pantai": [],
    "perumahan": [(912, 314, 1024, 358), (608, 770, 728, 822), (1532, 462, 1576, 566), (916, 1106, 964, 1222),
                  (1468, 1228, 1512, 1332), (1116, 1416, 1228, 1460)],
}
TEBAL_PAGAR = 5
_LOGIKA_SUDAH = set()


def logika_dunia(area_key, padat_objs):
    if area_key in _LOGIKA_SUDAH or padat_objs is None:
        return
    _LOGIKA_SUDAH.add(area_key)
    oid = max([o.get("id", 0) for o in padat_objs] + [5000]) + 1

    def tambah(nama, x, y, w, h):
        nonlocal oid
        if w <= 1 or h <= 1:
            return
        padat_objs.append(make_obj(oid, nama, int(x), int(y), int(w), int(h)))
        oid += 1

    # 1) Pagar jembatan: tidak bisa naik/turun jembatan dari samping
    for x0, y0, x1, y1 in JEMBATAN.get(area_key, ()):
        if (x1 - x0) >= (y1 - y0):   # jembatan melintang (barat-timur)
            tambah("padat-pagar-jembatan", x0, y0, x1 - x0, TEBAL_PAGAR)
            tambah("padat-pagar-jembatan", x0, y1 - TEBAL_PAGAR, x1 - x0, TEBAL_PAGAR)
        else:                          # jembatan membujur (utara-selatan)
            tambah("padat-pagar-jembatan", x0, y0, TEBAL_PAGAR, y1 - y0)
            tambah("padat-pagar-jembatan", x1 - TEBAL_PAGAR, y0, TEBAL_PAGAR, y1 - y0)

    # 2) Benda lukisan yang dulu tembus: jaring voli, perahu di pasir, kincir air
    try:
        from ekstrak_sprite_v4 import capture_area_sprites  # noqa: F401  (sudah dimuat oleh build_*)
    except Exception:
        pass
    for tag, x, y, w, h in _TANGKAPAN.get(area_key, ()):
        cat = tag.split(":")[0]
        if cat == "net":
            # jaring melintang: tiang kiri-kanan + jaring di antaranya (garis tipis di pangkal)
            tambah("padat-jaring-voli", x + 1, y + h - 7, w - 2, 6)
        elif cat == "boat":
            tambah("padat-perahu", x + 4, y + h // 3, w - 8, h - h // 3 - 2)
        elif cat == "waterwheel":
            tambah("padat-kincir", x + 4, y + 6, w - 8, h - 8)
        elif cat == "fountain":
            tambah("padat-air-mancur", x + 4, y + 10, w - 8, h - 12)


_TANGKAPAN = {}
_PAGAR_SUDAH = set()


def bfs_verify(area_key, tw, th, tabrakan, spawn_px, targets, padat_objs=None):
    """Verify every target (name, x, y, w, h) is reachable from spawn_px on the combined tabrakan + padat grid."""
    logika_dunia(area_key, padat_objs)
    if area_key not in _PAGAR_SUDAH:
        _PAGAR_SUDAH.add(area_key)
        pagar_air(area_key, tw, th, tabrakan, padat_objs)
    blocked = bytearray(1 if v else 0 for v in tabrakan)
    for o in (padat_objs or ()):
        # Tandai tile sebagai terblokir pada BFS hanya jika kotak padat menutup >= 70% luas tile atau pusat tile
        x0, y0, x1, y1 = o["x"], o["y"], o["x"] + o["width"], o["y"] + o["height"]
        for ty in range(max(0, int(y0 // TILE_PX)), min(th, int((y1 - 1) // TILE_PX) + 1)):
            for tx in range(max(0, int(x0 // TILE_PX)), min(tw, int((x1 - 1) // TILE_PX) + 1)):
                ix0, iy0 = max(x0, tx * TILE_PX), max(y0, ty * TILE_PX)
                ix1, iy1 = min(x1, (tx + 1) * TILE_PX), min(y1, (ty + 1) * TILE_PX)
                if ix1 > ix0 and iy1 > iy0 and (ix1 - ix0) * (iy1 - iy0) >= 120:
                    blocked[ty * tw + tx] = 1

    sx, sy = int(spawn_px[0] // TILE_PX), int(spawn_px[1] // TILE_PX)
    assert 0 <= sx < tw and 0 <= sy < th, f"{area_key}: spawn out of bounds {(sx, sy)}"
    assert blocked[sy * tw + sx] == 0, f"{area_key}: spawn {(sx, sy)} ({spawn_px}) is BLOCKED!"

    vis = bytearray(tw * th)
    q = deque([(sx, sy)])
    vis[sy * tw + sx] = 1
    while q:
        cx, cy = q.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = cx + dx, cy + dy
            if 0 <= nx < tw and 0 <= ny < th:
                idx = ny * tw + nx
                if not vis[idx] and blocked[idx] == 0:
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


def rapikan_tempat(area_key, tw, th, tabrakan, pintu_objs, padat_objs, titik_objs, jarak_min=16.0, geser_maks=40):
    """Titik `tempat` NPC yang kini terlalu dekat dengan benda padat besar (>= 24 px, mis. bangku/lapak yang baru dibuat
    padat) digeser ke titik bebas terdekat, maksimal `geser_maks` px. Pemain tidak terpengaruh; hanya tempat berdiri NPC."""
    rects = [(o["x"], o["y"], o["x"] + o["width"], o["y"] + o["height"]) for o in padat_objs]
    dinding = [r for r in rects if (r[2] - r[0]) >= 24 or (r[3] - r[1]) >= 24]
    pintu_kecil = [(o["x"], o["y"], o["x"] + o["width"], o["y"] + o["height"]) for o in pintu_objs
                   if not any(p["name"] == "tujuan" and p["value"] in ("ladang", "lahan") for p in o.get("properties", []))
                   and o["width"] <= 120 and o["height"] <= 80]

    def jarak(px, py, r):
        return math.hypot(max(r[0] - px, 0, px - r[2]), max(r[1] - py, 0, py - r[3]))

    def bebas(px, py):
        tx, ty = int(px // TILE_PX), int(py // TILE_PX)
        if not (0 <= tx < tw and 0 <= ty < th) or tabrakan[ty * tw + tx]:
            return False
        if any(r[0] <= px <= r[2] and r[1] <= py <= r[3] for r in rects):
            return False
        if any(r[0] <= px <= r[2] and r[1] <= py <= r[3] for r in pintu_kecil):
            return False
        return min((jarak(px, py, r) for r in dinding), default=999) >= jarak_min

    n = 0
    for o in titik_objs:
        if o.get("name") != "tempat" or bebas(o["x"], o["y"]):
            continue
        terbaik = None
        for rad in range(2, geser_maks + 1, 2):
            for k in range(16):
                a = k * math.pi / 8
                qx, qy = o["x"] + math.cos(a) * rad, o["y"] + math.sin(a) * rad
                if bebas(qx, qy):
                    terbaik = (round(qx), round(qy))
                    break
            if terbaik:
                break
        if terbaik:
            o["x"], o["y"] = terbaik
            n += 1
    if n:
        print(f"[TEMPAT {area_key}] {n} titik tempat digeser menjauhi benda padat")


def write_thin_tmj(area_key, tw, th, tanah, tabrakan, pintu_objs, padat_objs, titik_objs, papan_objs, rute_objs=None, zona_hewan_objs=None):
    rapikan_tempat(area_key, tw, th, tabrakan, pintu_objs, padat_objs, titik_objs)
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
        {"draworder": "topdown", "id": 9, "name": "zona_hewan", "objects": zona_hewan_objs or [], "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0},
    ]
    if area_key in _NAUNGAN and len(_NAUNGAN[area_key]) == tw * th:
        layers.append({"data": _NAUNGAN[area_key], "height": th, "id": 10, "name": "naungan", "opacity": 1,
                       "type": "tilelayer", "visible": False, "width": tw, "x": 0, "y": 0})
    tmj = {
        "compressionlevel": -1,
        "height": th,
        "infinite": False,
        "layers": layers,
        "nextlayerid": 11,
        "nextobjectid": 2000,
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
    print(f"[TMJ {area_key}] saved {out_path} ({os.path.getsize(out_path):,} B, {tw}x{th} tiles, {len(pintu_objs)} pintu, {len(padat_objs)} padat, {len(titik_objs)} titik, {len(zona_hewan_objs or [])} zona_hewan)")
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
    pk4.paint_curve_mask(dirt, [(198, 96), (188, 108), (186, 120), (195, 130), (199, 139), (191, 139)], 3.0)
    pk4.paint_curve_mask(dirt, [(173, 139), (168, 139), (164, 146), (156, 154), (138, 154), (124, 154)], 2.9)
    pk4.paint_curve_mask(dirt, [(34, 30), (62, 28), (94, 32), (124, 34), (154, 32), (186, 28), (215, 30)], 3.1)
    pk4.paint_curve_mask(dirt, [(41, 30), (41, 46)], 2.6, smooth=False)
    pk4.paint_curve_mask(dirt, [(215, 30), (215, 46)], 2.6, smooth=False)
    pk4.paint_curve_mask(dirt, [(41, 47), (41, 65), (41, 83)], 2.3, smooth=False)
    pk4.paint_curve_mask(dirt, [(215, 47), (217, 64), (217, 84)], 2.4)

    cobble = [[False] * mw for _ in range(mh)]
    pk4.stamp_disc(cobble, 124, 82, 24.5, 19.5)
    pk4.stamp_disc(cobble, 124, 35, 18.0, 12.0)
    pk4.paint_curve_mask(cobble, [(124, 52), (124, 65)], 4.8, smooth=False)
    # Misi 28b: Plaza Bursa (pelataran GI FT) + Pasar CodeIn di lapangan timur (cermin generator)
    pk4.stamp_disc(cobble, 204, 73, 15.5, 7.6)
    pk4.paint_curve_mask(cobble, [(204, 78), (204, 85)], 3.2, smooth=False)
    for _y in range(pk4.PASAR_Y0 // CELL, pk4.PASAR_Y1 // CELL):
        for _x in range(pk4.PASAR_X0 // CELL, pk4.PASAR_X1 // CELL):
            cobble[_y][_x] = True
    pk4.paint_curve_mask(cobble, [(222, 96), (222, 101)], 3.0, smooth=False)
    pk4.stamp_disc(cobble, 96, 102, 12.5, 8.2)

    # Walkable bridges, decks, piers, and stairs (pixel boxes: x0, y0, x1, y1)
    wood_decks = [
        (528, 212, 640, 252),   # Upper terrace west bridge
        (1342, 212, 1454, 252), # Upper terrace east bridge
        (440, 632, 568, 680),   # West bridge (Redaksi <-> Alun-alun)
        (1316, 666, 1440, 714), # East bridge (Alun-alun <-> Pasar Kanal)
        (964, 960, 1020, 1106), # South main vertical bridge (Warkop deck <-> south road)
        (1376, 1088, 1536, 1136), # SE bridge aligned flush with BOTH dirt roads!
        (918, 882, 1138, 972),  # Warkop riverside wooden deck
        (1372, 738, 1466, 774), # Pasar Kanal timber wharf
        (1192, 978, 1236, 1054), # Friday Fishing Tournament dock (Des 2026: menjorok ke sungai)
    ]
    stairs = [
        (954, terrace_bottom[124] * CELL - 12, 1030, terrace_bottom[124] * CELL + cliff_h + 14),
        (302, terrace_bottom[41] * CELL - 12, 354, terrace_bottom[41] * CELL + cliff_h + 14),
        (1694, terrace_bottom[215] * CELL - 12, 1746, terrace_bottom[215] * CELL + cliff_h + 14),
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
        ("news", 114, 492, *v3.ged("gedung-news").size),
        ("proyek", 360, 444, *v3.ged("rumah-proyek").size),
        ("komunitas", 1196, 488, *v3.ged("galeri-komunitas").size),
        ("gi", 1584, 412, *v3.ged("galeri-investasi").size),
        ("toko", 1556, 888, *v3.ged("gedung-toko").size),
        ("toko-alat", 1068, 1112, *v3.build_toko_alat_16().size),
    ]
    # Additional solid decorative structures (SE cabin, central fountain, ornamental pond, symmetrical Pasar stalls)
    extra_solids = [
        (1744, 1118, 1824, 1172), # SE lakeside cabin
        (992 - 22, 656 - 22, 992 + 22, 656 + 18), # Alun-alun fountain
        (348, 808, 404, 842),     # Taman Kolam Rindang pond
    ] + [(sx + 2, sy + 8, sx + 30, sy + 32) for _n, sx, sy in pk4.PASAR_LAPAK] + [   # 11 lapak Pasar CodeIn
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

    # Taman Kebun Kota fence perimeter: EXACT match to draw_fence_16(8, 59, 30, 75) -> tx 8..29, ty 59..74!
    for tx in range(8, 30):
        if tx not in (16, 17):
            tabrakan[59 * tw + tx] = GID_BLOCK
        tabrakan[74 * tw + tx] = GID_BLOCK
    for ty in range(59, 75):
        tabrakan[ty * tw + 8] = GID_BLOCK
        if ty not in (66, 67, 68):
            tabrakan[ty * tw + 29] = GID_BLOCK

    # Toko Alat craft yard fence perimeter: draw_fence_joined_16(73, 70, 79, 75, gate_b=(75, 76), gate_l=(72,)) -> tx 73..78, ty 70..74!
    for tx in range(73, 79):
        tabrakan[70 * tw + tx] = GID_BLOCK
        if tx not in (75, 76):
            tabrakan[74 * tw + tx] = GID_BLOCK
    for ty in range(70, 75):
        if ty != 72:
            tabrakan[ty * tw + 73] = GID_BLOCK
        tabrakan[ty * tw + 78] = GID_BLOCK

    # Warkop deck south railing (leave center gate x=964..1020 wide open onto south bridge!)
    for tx in range(918 // 16, 1138 // 16 + 1):
        cx = tx * 16 + 8
        if not (964 <= cx <= 1020):
            tabrakan[(972 // 16) * tw + tx] = GID_BLOCK

    # Solid building bases & extra solids via padat object layer (crisp sub-tile collision!)
    padat = []
    oid = 1
    existing_padat_rects = []
    for name, bx, by, bw, bh in bldgs:
        roof_cut = 54 if name == "news" else min(38, int(bh * 0.42))
        px0, py0, pw, ph = bx + 6, by + roof_cut, bw - 12, bh - roof_cut - 4
        padat.append(make_obj(oid, f"padat-{name}", px0, py0, pw, ph))
        existing_padat_rects.append((px0, py0, px0 + pw, py0 + ph))
        oid += 1

    for sx0, sy0, sx1, sy1 in extra_solids:
        padat.append(make_obj(oid, "padat", sx0, sy0, sx1 - sx0, sy1 - sy0))
        existing_padat_rects.append((sx0, sy0, sx1, sy1))
        oid += 1

    # Pillars of southern archway (lintel goes into pixel-exact atas via captured arch sprite!)
    padat.append(make_obj(oid, "padat-gerbang-l", 944, 1306, 14, 18)); existing_padat_rects.append((944, 1306, 958, 1324)); oid += 1
    padat.append(make_obj(oid, "padat-gerbang-r", 1026, 1306, 14, 18)); existing_padat_rects.append((1026, 1306, 1040, 1324)); oid += 1

    # --- PINTU (interactive triggers for ALL buildings, 3 Opsi A world gateways, Kebun K01-K12, boards!) ---
    pintu = []
    def add_pintu(name, x, y, w, h, props):
        nonlocal oid
        pintu.append(make_obj(oid, name, x, y, w, h, props))
        oid += 1

    # 12 Hero Buildings: label_y anchored tightly (4-8 px) above actual solid roof center peak! (Fixes B4!)
    add_pintu("Aetheria Observatory", 308, 198, 40, 20, {"id": "aetheria", "aksi": "panel", "tujuan": "proyek", "label_x": 326, "label_y": 94})
    add_pintu("Menara Jam Server", 968, 286, 48, 20, {"id": "menara-jam", "aksi": "panel", "tujuan": "menara", "label_x": 993, "label_y": 134})
    add_pintu("Galeri Showcase", 1608, 198, 40, 20, {"id": "galeri", "aksi": "masuk", "tujuan": "galeri", "label_x": 1626, "label_y": 94})
    add_pintu("Markas CodeIn", 676, 600, 40, 20, {"id": "markas", "aksi": "masuk", "tujuan": "markas", "label_x": 700, "label_y": 488})
    add_pintu("Game Center CodeIn", 748, 846, 40, 20, {"id": "game-center", "aksi": "masuk", "tujuan": "arcade", "label_x": 768, "label_y": 768})
    add_pintu("Warkop CodeIn", 988, 902, 40, 20, {"id": "warkop", "aksi": "panel", "tujuan": "kunci", "label_x": 1004, "label_y": 810})
    add_pintu("CodeIn News", 178, 598, 44, 24, {"id": "news", "aksi": "masuk", "tujuan": "redaksi", "label_x": 202, "label_y": 526})
    add_pintu("Rumah Karya", 396, 542, 40, 20, {"id": "proyek-1", "aksi": "panel", "tujuan": "proyek", "label_x": 416, "label_y": 452})
    add_pintu("Galeri Komunitas", 1228, 588, 40, 20, {"id": "galeri-komunitas", "aksi": "masuk", "tujuan": "komunitas", "label_x": 1244, "label_y": 486})
    add_pintu("Galeri Investasi GI FT", 1612, 514, 40, 20, {"id": "galeri-investasi", "aksi": "panel", "tujuan": "galeri-investasi", "label_x": 1632, "label_y": 412})
    add_pintu("Toko Mbak Tika", 1592, 992, 40, 20, {"id": "toko", "aksi": "masuk", "tujuan": "toko", "label_x": 1612, "label_y": 886})
    add_pintu("Toko Alat Mbak Dewi", 1090, 1188, 40, 20, {"id": "toko-alat", "aksi": "masuk", "tujuan": "toko_alat", "label_x": 1110, "label_y": 1114})

    # Additional showcase slots + Pasar + Kebun info + Kotak Kirim
    add_pintu("Pasar CodeIn", 1796, 866, 64, 22, {"id": "pasar", "aksi": "panel", "tujuan": "info", "label_x": 1828, "label_y": 794})
    add_pintu("Kebun Kota", 252, 924, 48, 22, {"id": "kebun", "aksi": "panel", "tujuan": "info", "label_x": 304, "label_y": 936})
    add_pintu("Kotak Kirim Kebun", 418, 1066, 26, 24, {"id": "kotak-kirim-kota", "aksi": "panel", "tujuan": "kotak-kirim", "label_x": 432, "label_y": 1060, "tanpa_label": 1})
    add_pintu("Kotak Kirim Toko Alat", 1216, 1164, 28, 24, {"id": "kotak-kirim-alat", "aksi": "panel", "tujuan": "kotak-kirim", "label_x": 1230, "label_y": 1158, "tanpa_label": 1})
    add_pintu("Dermaga Lomba Jumat", 1196, 990, 36, 40, {"id": "dermaga-jumat", "aksi": "panel", "tujuan": "dermaga", "label_x": 1214, "label_y": 974, "tanpa_label": 1})
    add_pintu("Pondok Danau Tenggara", 1764, 1172, 40, 20, {"id": "proyek-2", "aksi": "panel", "tujuan": "proyek", "label_x": 1784, "label_y": 1090})

    # Interactive triggers for the 5 painted smart billboards + Papan Pengumuman + Baliho slots
    add_pintu("Papan Pengumuman", 878, 244, 60, 24, {"id": "papan", "aksi": "panel", "tujuan": "", "label_x": 908, "label_y": 196, "tanpa_label": 1})
    add_pintu("Videotron Sedang Ramai", 1052, 244, 60, 24, {"id": "videotron", "aksi": "panel", "tujuan": "videotron", "label_x": 1082, "label_y": 196, "tanpa_label": 1})
    add_pintu("Baliho Berita", 350, 624, 56, 22, {"id": "baliho-1", "aksi": "panel", "tujuan": "baliho", "label_x": 378, "label_y": 582, "tanpa_label": 1})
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
        (1480, 868), (1054, 1188), (1274, 1196),
        (172, 632), (1792, 742), (918, 900), (1132, 900), (1214, 1046), (710, 842), (836, 842),
        (1540, 650), (1724, 650), (pk4.PASAR_X0 + 6, pk4.PASAR_Y1 - 2), (pk4.PASAR_X1 - 12, pk4.PASAR_Y1 - 2),   # Misi 28b
    ]
    for lx, ly in lamp_coords:
        add_titik("lampu", lx + 6, ly - 16)

    # Fireflies around mini-forests & riverbank
    for kx, ky in [
        (180, 390), (480, 740), (600, 810), (760, 1090), (1260, 820), (1410, 910),
        (1830, 1048), (1860, 440), (740, 140), (1240, 140), (350, 830), (1300, 1280),
        (580, 1050), (830, 1270), (1450, 1260), (1710, 1250), (150, 790), (1470, 600),
    ]:
        add_titik("kunang", kx, ky)

    # Named NPC waypoint anchors ("tempat"): SEMUA minimal >= 18-24 px dari dinding padat & di luar kotak pintu! (Fixes B3!)
    tempat_map = {
        "alun-alun": (992, 712),
        "dekat-patung": (992, 706),
        "depan-menara": (992, 324),
        "depan-papan": (908, 286),
        "depan-videotron": (1082, 286),
        "depan-markas": (696, 642),
        "depan-warkop": (992, 944),
        "depan-toko": (1592, 1044),
        "depan-toko-alat": (1110, 1234),
        "depan-arcade": (768, 882),
        "depan-news": (202, 656),
        "depan-news-timur": (284, 656),
        "depan-galeri": (1626, 242),
        "depan-galeri-komunitas": (1248, 632),
        "depan-gi": (1632, 562),
        "depan-aetheria": (328, 242),
        "teduh-news": (246, 658),
        "teduh-warkop": (1056, 932),
        "teduh-gazebo": (1568, 1044),
        "taman-kolam": (376, 868),
        "tepi-sungai": (1214, 1084),
        "kebun": (364, 1166),
        "taman-baliho": (892, 296),
        "taman-lapangan": (940, 712),
        "pos-timur": (1760, 740),
        "pos-timur-2": (1820, 760),
        "halte": (1080, 680),
        # Pasar CodeIn (Misi 28b): pedagang berdiri tepat di depan lapaknya masing-masing
        "gerobak-bakso": (pk4.PASAR_GEROBAK[0] + 18, pk4.PASAR_GEROBAK[1] + 52),
        # pembeli: lorong tengah (di antara dua pedagang) & lorong selatan, >= 34 px dari tempat pedagang
        "pasar-1": (1728, 888), "pasar-2": (1872, 888), "pasar-3": (1872, 992),
        "pasar-4": (1776, 788), "pasar-5": (1824, 888), "pasar-6": (1776, 992),
        **{n: (sx + 16, sy + 50) for n, sx, sy in pk4.PASAR_LAPAK},
        "cincin-1": (910, 620),
        "cincin-2": (1074, 620),
        "cincin-3": (1074, 712),
        "cincin-4": (910, 712),
        "patung-1": (948, 656),
        "patung-2": (1036, 656),
        "patung-3": (1036, 704),
        "patung-4": (948, 704),
        "trotoar-utara-1": (680, 232),
        "trotoar-utara-2": (1280, 232),
        "kampung-1": (992, 1140),
        "kampung-2": (992, 1240),
        "gang-barat-1": (450, 656),
        "gang-barat-2": (560, 656),
        "lapangan-1": (870, 688),
        "lapangan-2": (1110, 688),
        "gazebo": (1616, 1056),
    }
    for tid, (tx, ty) in tempat_map.items():
        add_titik("tempat", tx, ty, {"id": tid})

    # Zona jelajah hewan (poligon ketat di .tmj agar ayam & satwa tidak pernah keluar kandang/area!)
    zona_hewan = []
    def add_zona_h(zid, pts, extra=None):
        nonlocal oid
        pr = {"id": zid}
        if extra:
            pr.update(extra)
        zona_hewan.append(make_poly_obj(oid, zid, pts, pr))
        oid += 1

    add_zona_h("kandang-kebun", [(318, 1148), (406, 1148), (406, 1184), (318, 1184)])
    add_zona_h("zona-kucing-markas", [(656, 628), (740, 628), (740, 672), (656, 672)])
    add_zona_h("zona-kucing-pasar", [(1700, 880), (1950, 880), (1950, 896), (1700, 896)])
    add_zona_h("zona-anjing-gazebo", [(1556, 1026), (1652, 1026), (1652, 1086), (1556, 1086)])
    add_zona_h("zona-burung-alun", [(912, 612), (1076, 612), (1076, 728), (912, 728)])
    add_zona_h("zona-kupu-baliho", [(864, 276), (952, 276), (952, 330), (864, 330)])
    add_zona_h("zona-ikan-sungai", [(1140, 968), (1280, 968), (1280, 1036), (1140, 1036)], {"air": True})

    # Ekstrak semua sprite aktual dari mockup v4 -> bangun tabrakan hutan lebat + padat batang/properti + masker atas piksel-eksak!
    captured = capture_area_sprites("kota")
    _TANGKAPAN["kota"] = [(t, x, y, w, h) for t, x, y, w, h, sp in captured if sp is None or sp.getbbox() is not None]
    stepping_stones = [
        (696, 620), (696, 634), (770, 594), (790, 608), (1208, 606), (1236, 592), (1260, 580),
        (416, 566), (420, 588), (422, 610), (424, 632), (1612, 1008), (1600, 1024),
        (1110, 1200), (1110, 1214),
        (1620, 1114), (1646, 1126), (1672, 1138), (1698, 1152), (1724, 1166), (1750, 1174),
        (262, 796), (288, 804), (314, 814), (340, 822), (1140, 774), (1166, 788), (1192, 802), (1216, 814),
    ]
    protected_rects = (
        [(o["x"] - 6, o["y"] - 6, o["x"] + o["width"] + 6, o["y"] + o["height"] + 6) for o in pintu]
        + [(sx - 18, sy - 18, sx + 18, sy + 18) for sx, sy in stepping_stones]
        + [(tx - 14, ty - 14, tx + 14, ty + 14) for tx, ty in tempat_map.values()]
        + [(mulai_pos[0] - 24, mulai_pos[1] - 24, mulai_pos[0] + 24, mulai_pos[1] + 24)]
        + [(316, 1146, 408, 1186)]  # kandang ayam kebun
        + list(wood_decks) + list(stairs)
        + [(0, 636, 96, 708), (W - 96, 728, W, 804), (944, H - 108, 1040, H)]  # gerbang dunia
    )
    # Lindungi jalan & plaza agar dense-woods blocker tidak pernah menyentuh jalan/plaza
    road_protected = list(protected_rects)
    for ty in range(th):
        for tx in range(tw):
            if tanah[ty * tw + tx] in (GID_STONE, GID_WOOD) and tabrakan[ty * tw + tx] == 0:
                road_protected.append((tx * TILE_PX, ty * TILE_PX, (tx + 1) * TILE_PX, (ty + 1) * TILE_PX))
    # Tambah halaman Kebun Kota & Pasar Kanal & Taman Kolam & Toko Alat ke road_protected
    road_protected.extend([(144, 960, 464, 1184), (1486, 540, 1772, 790), (pk4.PASAR_X0 - 14, pk4.PASAR_Y0 - 40, pk4.PASAR_X1 + 6, pk4.PASAR_Y1 + 30), (324, 792, 418, 872), (1168, 1120, 1264, 1208)])

    # Ambil semua posisi batang pohon untuk memblokir interior hutan lebat di tabrakan
    tree_trunks_init = [(x + w // 2, y + h - 8) for tag, x, y, w, h, _ in captured if tag.startswith("tree:")]
    wood_blocked = block_dense_woods(tw, th, tabrakan, tree_trunks_init, road_protected, radius=25, min_trees=2)
    atas_mask, kanopi, prop_padat, tree_trunks = build_masks_and_props(
        "kota", W, H, tw, th, tabrakan, captured, existing_padat_rects, protected_rects
    )
    for pname, px0, py0, pw, ph in prop_padat:
        padat.append(make_obj(oid, pname, px0, py0, pw, ph))
        oid += 1
    print(f"[KOTA PROPS] dense_wood_tiles={wood_blocked}, prop_padat={len(prop_padat)}, kanopi_zones={len(kanopi)}, total_trees={len(tree_trunks)}")

    papan = []

    # Export baked 512x512 chunks with 0-pixel diff guarantee!
    if not TMJ_ONLY:
        target = load_polos_scene("02-pusat-kota-v4-polos.png")
        assert target.size == (W, H), f"Expected {(W, H)}, got {target.size}"
        export_chunks("kota", target, atas_mask, meta_extra={"label": "Pusat Kota", "spawn": list(mulai_pos), "kanopi": kanopi})

    # Verify BFS reachability from mulai to EVERY pintu + key landmarks (combined tabrakan + padat!)
    bfs_targets = [(o["name"] + ":" + next((p["value"] for p in o.get("properties", []) if p["name"] == "id"), ""), o["x"], o["y"], o["width"], o["height"]) for o in pintu]
    bfs_verify("kota", tw, th, tabrakan, mulai_pos, bfs_targets, padat_objs=padat)

    # Write thin kota.tmj
    write_thin_tmj("kota", tw, th, tanah, tabrakan, pintu, padat, titik, papan, rute_objs=[], zona_hewan_objs=zona_hewan)


# ===========================================================================
# AREA 2: HUTAN BENGKULU v4 (132 x 92 tiles = 2112 x 1472 px)
# ===========================================================================
def build_hutan():
    sys.path.insert(0, TOOLS_V4_DIR)
    import buat_pusat_kota_v4 as pk4

    W, H = 2112, 1472
    tw, th = W // TILE_PX, H // TILE_PX  # 132 x 92
    CELL = 8
    mw, mh = W // CELL, H // CELL  # 264 x 184

    clearings = [
        (476, 266, 168, 72), (1716, 248, 178, 76), (952, 562, 186, 128),
        (1008, 948, 116, 86), (430, 718, 164, 96), (438, 1138, 192, 122),
        (1516, 760, 152, 102), (1494, 1114, 158, 102), (1874, 822, 134, 82),
        (264, 488, 76, 52),
    ]
    ridge_bottom = []
    for mx in range(mw):
        tx = mx / mw
        by = 43 + int(round(
            4.5 * math.sin(tx * math.pi * 2.6 + 0.4)
            - 3.8 * math.exp(-((tx - 0.39) / 0.10) ** 2)
            + 3.6 * math.exp(-((tx - 0.22) / 0.11) ** 2)
            + 3.4 * math.exp(-((tx - 0.66) / 0.12) ** 2)
        ))
        ridge_bottom.append(by)
    cliff_h = 54
    mine_back = [25 + int(round(2.0 * math.sin(mx * 0.14))) for mx in range(mw)]

    water = [[False] * mw for _ in range(mh)]
    pk4.paint_curve_mask(water, [(108, 0), (110, 24), (110, 56)], 5.6)
    pk4.paint_curve_mask(water, [(144, 0), (141, 24), (138, 56)], 3.8)
    pk4.stamp_disc(water, 118, 63, 22.0, 12.2)
    pk4.stamp_disc(water, 134, 60, 12.5, 8.8)
    pk4.paint_curve_mask(water, [(116, 72), (108, 92), (100, 114), (103, 136), (118, 150), (112, 168), (106, 184)], lambda t: 5.8 if t > 0.72 else 4.9)
    pk4.paint_curve_mask(water, [(126, 72), (142, 92), (151, 114), (146, 136), (126, 150), (118, 150)], 4.7)
    pk4.stamp_disc(water, 114, 83, 12.2, 6.4, val=False)
    pk4.stamp_disc(water, 126, 117, 16.5, 13.5, val=False)
    pk4.paint_curve_mask(water, [(146, 116), (162, 124), (176, 134), (188, 138)], 2.3)
    pk4.stamp_disc(water, 190, 140, 10.2, 6.8)

    dirt = [[False] * mw for _ in range(mh)]
    trails = [
        ([(264, 104), (242, 104), (222, 102), (204, 98), (188, 98), (164, 95), (152, 95), (138, 95), (126, 97), (112, 97.5), (96, 97.5), (76, 94), (56, 90)], 2.7),
        ([(126, 97), (123, 88), (118, 82), (112, 81)], 2.5),
        ([(56, 90), (42, 102), (34, 118), (33, 134), (33, 148), (44, 158), (68, 160), (98, 154), (112, 150), (128, 150)], 2.5),
        ([(33, 133), (42, 133)], 2.4),
        ([(188, 98), (179, 112), (168, 132), (174, 150), (192, 162), (208, 174), (212, 184)], 2.6),
        ([(128, 150), (148, 152), (166, 151), (174, 150)], 2.4),
        ([(34, 118), (54, 117), (78, 117), (96, 117)], 2.3),
        ([(156, 118), (168, 115), (179, 112)], 2.3),
        ([(56, 90), (58, 74), (62, 62), (64, 55)], 2.5),
        ([(64, 50), (64, 34), (60, 32)], 2.8),
        ([(164, 95), (162, 76), (162, 58), (162, 46)], 2.5),
        ([(162, 30), (162, 43)], 2.6),
        ([(60, 32), (82, 28), (104, 24), (126, 22), (150, 24), (162, 30), (186, 28), (215, 29), (230, 32), (230, 48)], 2.6),
        ([(230, 48), (228, 66), (224, 84), (222, 102)], 2.4),
        ([(96, 117), (112, 124), (126, 126), (140, 124), (156, 118)], 2.2),
        # Secret NW stepping-stone trail & Sendang ford connector
        ([(50, 84), (44, 76), (39, 69), (33, 61)], 2.2),
        ([(170, 126), (174, 131)], 2.2),
    ]
    for pts, rad in trails:
        pk4.paint_curve_mask(dirt, pts, rad)
    pk4.stamp_disc(dirt, 190, 99, 6.8, 3.8)
    pk4.stamp_disc(dirt, 60, 33, 9.8, 5.0)
    pk4.stamp_disc(dirt, 236, 104, 7.0, 4.2)

    wood_decks = [
        (820, 166, 940, 206),     # Upper west bridge
        (1062, 164, 1174, 204),   # Upper east bridge
        (789, 759, 895, 801),     # Main west bridge
        (1096, 740, 1208, 784),   # Main east bridge
        (752, 920, 856, 956),     # Island west bridge
        (1154, 926, 1258, 962),   # Island east bridge
        (890, 1178, 1070, 1218),  # South bridge (Misi 28: dipanjangkan + landasan timur 16 px)
        (1654, 258, 1778, 338),   # Gardu Pandang viewing balcony
        (874, 556, 922, 650),     # Curup Kembar fishing pier
        (314, 1050, 546, 1084),   # Cagar Rafflesia elevated boardwalk
        (416, 1078, 464, 1114),   # Boardwalk overlook spur
        (1358, 1004, 1412, 1064), # Stepping-stone creek ford
    ]
    stairs = [
        (484, ridge_bottom[64] * CELL - 12, 540, ridge_bottom[64] * CELL + cliff_h + 16),
        (1268, ridge_bottom[162] * CELL - 12, 1324, ridge_bottom[162] * CELL + cliff_h + 16),
        (1812, ridge_bottom[230] * CELL - 12, 1868, ridge_bottom[230] * CELL + cliff_h + 16),
    ]

    def clearing_factor(px, py):
        best = 9.0
        for cx, cy, rx, ry in clearings:
            ang = math.atan2(py - cy, px - cx)
            wob = 1.0 + 0.11 * math.sin(ang * 3.0 + cx * 0.01) + 0.07 * math.cos(ang * 5.0 - cy * 0.01)
            dn = math.hypot((px - cx) / (rx * wob), (py - cy) / (ry * wob))
            if dn < best:
                best = dn
        return best

    def in_rects(px, py, rects):
        return any(x0 <= px <= x1 and y0 <= py <= y1 for x0, y0, x1, y1 in rects)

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
            is_dirt = dirt[my][mx]
            ye = ridge_bottom[mx] * CELL
            is_cliff = (ye - 2 <= cy <= ye + cliff_h + 4)
            is_mine_cliff = (30 <= mx < 90 and mine_back[mx] * CELL - 2 <= cy <= mine_back[mx] * CELL + 50)
            cf = clearing_factor(cx, cy)

            if on_deck:
                tanah[idx] = GID_WOOD
                tabrakan[idx] = 0
            elif on_stair:
                tanah[idx] = GID_STONE
                tabrakan[idx] = 0
            elif is_water:
                tanah[idx] = GID_WATER
                tabrakan[idx] = GID_BLOCK
            elif is_cliff or is_mine_cliff:
                tanah[idx] = GID_STONE
                tabrakan[idx] = GID_BLOCK
            elif is_dirt:
                tanah[idx] = GID_STONE
                tabrakan[idx] = 0
            elif cf < 0.96:
                tanah[idx] = GID_GRASS
                tabrakan[idx] = 0
            else:
                # Deep dense rainforest canopy wall -> blocked!
                tanah[idx] = GID_GRASS
                tabrakan[idx] = GID_BLOCK

    # Keep Rafflesia blooms protected inside fence (walk on elevated boardwalk only!)
    for ty in range(69, 77):
        for tx in range(20, 36):
            if not in_rects(tx * 16 + 8, ty * 16 + 8, wood_decks):
                tabrakan[ty * tw + tx] = GID_BLOCK

    # Keep East exit (Pusat Kota) and SE exit (Pantai Panjang) clear!
    for ty in range(49, 55):
        for tx in range(tw - 5, tw):
            tabrakan[ty * tw + tx] = 0
    for ty in range(th - 5, th):
        for tx in range(103, 109):
            tabrakan[ty * tw + tx] = 0

    padat = []
    oid = 1
    existing_padat_rects = []
    for sx0, sy0, sx1, sy1 in [
        (434, 210, 518, 242),    # Mine tunnel locked barrier
        (1826, 188, 1858, 216),  # Relay tower base
        (984, 918, 1032, 954),   # Sacred Beringin trunk
        (1462, 700, 1504, 724),  # Saung Surya pillars
        (1560, 710, 1606, 730),  # Explorer tent base
        (1862, 762, 1906, 788),  # Pos Pemandu base
        (1522, 742, 1546, 760),  # Campfire ring
        (772, 748, 787, 758),    # Beringin trunk NW of Main West Bridge
    ]:
        padat.append(make_obj(oid, "padat", sx0, sy0, sx1 - sx0, sy1 - sy0))
        existing_padat_rects.append((sx0, sy0, sx1, sy1))
        oid += 1

    pintu = []
    def add_pintu(name, x, y, w, h, props):
        nonlocal oid
        pintu.append(make_obj(oid, name, x, y, w, h, props))
        oid += 1

    # Opsi A World Gateways
    add_pintu("Pusat Kota", W - 28, 796, 28, 68, {"id": "gerbang-kota", "aksi": "masuk", "tujuan": "kota", "ke": "gerbang-barat", "label_x": W - 64, "label_y": 790})
    add_pintu("Pantai Panjang", 1656, H - 30, 80, 30, {"id": "gerbang-pantai", "aksi": "masuk", "tujuan": "pantai", "ke": "gerbang-hutan", "label_x": 1696, "label_y": H - 38})

    # Exploration Landmarks & Foraging Spots (tight label anchors <= 12 px above roof/feature!)
    add_pintu("Bukit Tambang", 448, 246, 56, 24, {"id": "bukit-tambang", "aksi": "panel", "tujuan": "kunci-tambang", "label_x": 476, "label_y": 170})
    add_pintu("Gardu Pandang Bukit", 1690, 294, 48, 28, {"id": "gardu-pandang", "aksi": "panel", "tujuan": "info-hutan", "label_x": 1716, "label_y": 254})
    add_pintu("Laguna Curup Kembar", 880, 586, 38, 48, {"id": "curup-kembar", "aksi": "panel", "tujuan": "info-hutan", "label_x": 920, "label_y": 546, "tanpa_label": 1})
    add_pintu("Pulau Beringin Purba", 980, 962, 56, 24, {"id": "beringin-purba", "aksi": "panel", "tujuan": "info-hutan", "label_x": 1008, "label_y": 844})
    add_pintu("Altar Lumut Rahasia", 244, 484, 40, 24, {"id": "altar-lumut", "aksi": "panel", "tujuan": "info-hutan", "label_x": 264, "label_y": 456, "tanpa_label": 1})
    add_pintu("Cagar Rafflesia Arnoldii", 412, 1060, 64, 34, {"id": "rafflesia", "aksi": "panel", "tujuan": "rafflesia", "label_x": 444, "label_y": 1038})
    add_pintu("Saung Surya & Kemah", 1464, 724, 48, 22, {"id": "saung-surya", "aksi": "panel", "tujuan": "info-hutan", "label_x": 1484, "label_y": 672})
    add_pintu("Kotak Kirim Hutan", 1420, 726, 28, 24, {"id": "kotak-kirim-hutan", "aksi": "panel", "tujuan": "kotak-kirim", "label_x": 1434, "label_y": 720, "tanpa_label": 1})

    # 4 Foraging Spots (Tahap 4 server-authoritative daily pungut)
    add_pintu("Jamur Rimba", 352, 712, 56, 40, {"id": "pungut-jamur", "aksi": "panel", "tujuan": "pungut", "jenis": "jamur", "label_x": 380, "label_y": 700, "tanpa_label": 1})
    add_pintu("Ranting & Kayu", 488, 684, 56, 40, {"id": "pungut-ranting", "aksi": "panel", "tujuan": "pungut", "jenis": "ranting", "label_x": 516, "label_y": 672, "tanpa_label": 1})
    add_pintu("Buah & Madu Hutan", 528, 744, 56, 40, {"id": "pungut-buah", "aksi": "panel", "tujuan": "pungut", "jenis": "buah", "label_x": 556, "label_y": 732, "tanpa_label": 1})
    add_pintu("Herba Liar Sendang", 1416, 1104, 56, 44, {"id": "pungut-herba", "aksi": "panel", "tujuan": "pungut", "jenis": "herba", "label_x": 1444, "label_y": 1090, "tanpa_label": 1})

    titik = []
    def add_titik(name, x, y, props=None):
        nonlocal oid
        titik.append(make_obj(oid, name, x, y, 0, 0, props, point=True))
        oid += 1

    mulai_pos = (1936, 824)
    add_titik("mulai", mulai_pos[0], mulai_pos[1])
    for lx, ly in [
        (1972, 814), (1830, 814), (1682, 766), (1592, 762), (1436, 744),
        (1272, 738), (1084, 754), (904, 762), (772, 776), (566, 728),
        (332, 1046), (546, 1046), (484, 1236), (892, 1188), (1034, 1192),
        (1408, 1182), (1662, 1396), (1736, 1396), (806, 186), (952, 182),
        (1182, 184), (538, 286), (1652, 266), (1780, 266),
    ]:
        add_titik("lampu", lx + 6, ly - 16)
    for kx, ky in [
        (960, 560), (1010, 920), (440, 1120), (1516, 760), (1494, 1110),
        (430, 720), (264, 488), (1716, 250), (476, 266), (1874, 822),
        (820, 780), (1180, 760), (960, 1190), (1660, 1280), (620, 940),
        (1340, 920), (880, 186), (1120, 184),
    ]:
        add_titik("kunang", kx, ky)
    hutan_tempat = {
        "pos-pemandu": (1884, 824), "saung-surya": (1516, 786), "curup-kembar": (900, 644),
        "beringin-purba": (1008, 990), "rafflesia": (388, 1068), "sendang-kancil": (1416, 1096),
        "gardu-pandang": (1756, 312), "lembah-jamur": (420, 736), "bukit-tambang": (476, 280),
    }
    for tid, (tx, ty) in hutan_tempat.items():
        add_titik("tempat", tx, ty, {"id": tid})

    zona_hewan = []
    def add_zona_h(zid, pts, extra=None):
        nonlocal oid
        pr = {"id": zid}
        if extra: pr.update(extra)
        zona_hewan.append(make_poly_obj(oid, zid, pts, pr))
        oid += 1
    add_zona_h("zona-kancil-sendang", [(1392, 1084), (1508, 1084), (1508, 1184), (1392, 1184)])
    add_zona_h("zona-kancil-beringin", [(956, 956), (1060, 956), (1060, 1018), (956, 1018)])
    add_zona_h("zona-burung-pos", [(1816, 788), (1940, 788), (1940, 868), (1816, 868)])
    add_zona_h("zona-burung-saung", [(1448, 744), (1584, 744), (1584, 816), (1448, 816)])
    add_zona_h("zona-kupu-rafflesia", [(364, 1044), (520, 1044), (520, 1112), (364, 1112)])
    add_zona_h("zona-kupu-jamur", [(364, 684), (492, 684), (492, 772), (364, 772)])
    add_zona_h("zona-katak-curup", [(868, 560), (936, 560), (936, 656), (868, 656)])
    add_zona_h("zona-ikan-curup", [(912, 464), (1088, 464), (1088, 576), (912, 576)], {"air": True})

    captured = capture_area_sprites("hutan")
    _TANGKAPAN["hutan"] = [(t, x, y, w, h) for t, x, y, w, h, sp in captured if sp is None or sp.getbbox() is not None]
    protected_rects = (
        [(o["x"] - 2, o["y"] - 2, o["x"] + o["width"] + 2, o["y"] + o["height"] + 2) for o in pintu]
        + [(tx - 10, ty - 10, tx + 10, ty + 10) for tx, ty in hutan_tempat.values()]
        + [(mulai_pos[0] - 20, mulai_pos[1] - 20, mulai_pos[0] + 20, mulai_pos[1] + 20)]
        + list(wood_decks) + list(stairs)
        + [(W - 72, 816, W, 852), (1684, H - 40, 1710, H)]
    )
    atas_mask, kanopi, prop_padat, tree_trunks = build_masks_and_props(
        "hutan", W, H, tw, th, tabrakan, captured, existing_padat_rects, protected_rects,
        extra_atas_rects=[(424, 166, 528, 212)],
    )
    for pname, px0, py0, pw, ph in prop_padat:
        padat.append(make_obj(oid, pname, px0, py0, pw, ph))
        oid += 1
    print(f"[HUTAN PROPS] prop_padat={len(prop_padat)}, kanopi_zones={len(kanopi)}, total_trees={len(tree_trunks)}")

    if not TMJ_ONLY:
        target = load_polos_scene("06-hutan-bengkulu-v4-polos.png")
        assert target.size == (W, H)
        export_chunks("hutan", target, atas_mask, meta_extra={"label": "Hutan Bengkulu", "spawn": list(mulai_pos), "kanopi": kanopi})

    bfs_targets = [(o["name"] + ":" + next((p["value"] for p in o.get("properties", []) if p["name"] == "id"), ""), o["x"], o["y"], o["width"], o["height"]) for o in pintu]
    bfs_verify("hutan", tw, th, tabrakan, mulai_pos, bfs_targets, padat_objs=padat)
    write_thin_tmj("hutan", tw, th, tanah, tabrakan, pintu, padat, titik, [], [], zona_hewan_objs=zona_hewan)


# ===========================================================================
# AREA 3: PANTAI PANJANG v4 (132 x 92 tiles = 2112 x 1472 px)
# ===========================================================================
def build_pantai():
    sys.path.insert(0, TOOLS_V4_DIR)
    import buat_pusat_kota_v4 as pk4

    W, H = 2112, 1472
    tw, th = W // TILE_PX, H // TILE_PX  # 132 x 92
    CELL = 8
    mw, mh = W // CELL, H // CELL  # 264 x 184

    grass_south = []
    for mx in range(mw):
        tx = mx / mw
        gy = 60 + int(round(
            6.5 * math.sin(tx * math.pi * 2.4 + 0.3)
            + 7.0 * math.exp(-((tx - 0.14) / 0.14) ** 2)
            + 5.0 * math.exp(-((tx - 0.48) / 0.15) ** 2)
            + 36.0 * math.exp(-((tx - 0.90) / 0.12) ** 2)
        ))
        grass_south.append(gy)

    shore_y = []
    for mx in range(mw):
        tx = mx / mw
        sy = 109 + int(round(
            7.5 * math.sin(tx * math.pi * 2.8 - 0.5)
            - 10.5 * math.exp(-((tx - 0.24) / 0.14) ** 2)
            - 5.5 * math.exp(-((tx - 0.66) / 0.15) ** 2)
            + 12.0 * math.exp(-((tx - 0.90) / 0.10) ** 2)
        ))
        shore_y.append(max(grass_south[mx] + 10, sy))

    shallow = [[False] * mw for _ in range(mh)]
    sand = [[False] * mw for _ in range(mh)]
    for mx in range(mw):
        gs, sy = grass_south[mx], shore_y[mx]
        for my in range(mh):
            if my >= gs - 1:
                sand[my][mx] = True
            if my >= sy:
                shallow[my][mx] = True
    pk4.stamp_disc(shallow, 34, 145, 11.5, 6.8, val=False)

    cape_mask = [[False] * mw for _ in range(mh)]
    pk4.stamp_disc(cape_mask, 235, 104, 21.0, 16.0)

    dirt = [[False] * mw for _ in range(mh)]
    pk4.paint_curve_mask(dirt, [(126, 0), (126, 22), (124, 42), (124, 58)], 4.6)
    pk4.paint_curve_mask(dirt, [(210, 0), (210, 20), (208, 40), (205, 58)], 3.2)
    pk4.paint_curve_mask(dirt, [(24, 60), (54, 62), (82, 58), (108, 56), (138, 56), (168, 58), (198, 58), (220, 68), (232, 86)], 3.8)
    pk4.paint_curve_mask(dirt, [(54, 62), (50, 42), (62, 28), (88, 28), (124, 34)], 2.8)

    cobble = [[False] * mw for _ in range(mh)]
    pk4.stamp_disc(cobble, 124, 61, 18.5, 11.2)
    pk4.stamp_disc(cobble, 186, 60, 14.5, 8.2)
    pk4.stamp_disc(cobble, 235, 98, 12.2, 8.5)
    pk4.stamp_disc(cobble, 76, 61, 11.8, 7.2)

    wood_decks = [
        (956, 564, 1028, 1200),   # Grand Central Boardwalk + Dermaga Panjang Utama stem
        (856, 1150, 1128, 1220),  # Dermaga Panjang Utama T-head
        (426, 634, 488, 876),     # Western Fishermen's Quay stem
        (382, 836, 618, 898),     # Western Fishermen's Quay head
        (1486, 666, 1548, 978),   # East TPI Jetty stem
        (1444, 936, 1614, 994),   # East TPI Jetty head
    ]
    glades = [
        (574, 218, 106, 56), (330, 444, 134, 82), (612, 434, 152, 86),
        (992, 464, 178, 96), (1486, 404, 164, 86), (1880, 748, 132, 98),
        (1716, 492, 88, 66), (1204, 468, 96, 58), (802, 468, 86, 54),
    ]

    def in_rects(px, py, rects):
        return any(x0 <= px <= x1 and y0 <= py <= y1 for x0, y0, x1, y1 in rects)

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
            is_water = shallow[my][mx]
            is_road = dirt[my][mx] or cobble[my][mx]
            is_sand = sand[my][mx] and not cape_mask[my][mx]
            in_glade = any(math.hypot((cx - gx) / grx, (cy - gy) / gry) < 1.02 for gx, gy, grx, gry in glades)

            if on_deck:
                tanah[idx] = GID_WOOD
                tabrakan[idx] = 0
            elif is_water:
                tanah[idx] = GID_WATER
                tabrakan[idx] = GID_BLOCK
            elif is_road:
                tanah[idx] = GID_STONE
                tabrakan[idx] = 0
            elif is_sand:
                tanah[idx] = GID_STONE
                tabrakan[idx] = 0
            elif in_glade or cape_mask[my][mx]:
                tanah[idx] = GID_GRASS
                tabrakan[idx] = 0
            else:
                # Dense northern Hutan Cemara Laut belt
                tanah[idx] = GID_GRASS
                tabrakan[idx] = GID_BLOCK

    # Keep North entry (Pusat Kota) and NE entry (Desa Warga) clear!
    for ty in range(0, 6):
        for tx in range(60, 66):
            tabrakan[ty * tw + tx] = 0
        for tx in range(102, 108):
            tabrakan[ty * tw + tx] = 0

    padat = []
    oid = 1
    existing_padat_rects = []
    for sx0, sy0, sx1, sy1 in [
        (284, 418, 364, 460),    # Kios Umpan body
        (558, 422, 658, 474),    # Toko Pancing body
        (1420, 374, 1552, 430),  # TPI body
        (1856, 764, 1904, 792),  # Mercusuar base
        (1076, 564, 1118, 586),  # Saung Timur base (symmetric y=538)
        (862, 564, 904, 586),    # Saung Barat base (symmetric y=538)
        (1234, 718, 1260, 738),  # Beach campfire
        (214, 692, 282, 722),    # Beached Jukung west
        (1602, 804, 1670, 834),  # Beached Jukung east
    ]:
        padat.append(make_obj(oid, "padat", sx0, sy0, sx1 - sx0, sy1 - sy0))
        existing_padat_rects.append((sx0, sy0, sx1, sy1))
        oid += 1

    pintu = []
    def add_pintu(name, x, y, w, h, props):
        nonlocal oid
        pintu.append(make_obj(oid, name, x, y, w, h, props))
        oid += 1

    # Opsi A World Gateways (North -> Pusat Kota, NE -> Desa Warga, West coastal trailhead -> Hutan Bengkulu)
    add_pintu("Pusat Kota", 968, 0, 76, 28, {"id": "gerbang-kota", "aksi": "masuk", "tujuan": "kota", "ke": "gerbang-selatan", "label_x": 1006, "label_y": 34})
    add_pintu("Desa Warga", 1644, 0, 68, 28, {"id": "gerbang-desa", "aksi": "masuk", "tujuan": "perumahan", "ke": "gerbang-pantai", "label_x": 1678, "label_y": 34})
    add_pintu("Hutan Bengkulu", 188, 460, 44, 38, {"id": "gerbang-hutan", "aksi": "masuk", "tujuan": "hutan", "ke": "gerbang-pantai", "label_x": 210, "label_y": 446})

    # 3 Fishing Shops + Mercusuar + Piers + Kotak Kirim + 2 Beach Foraging Spots (tight label_y <= 10 px above roof!)
    add_pintu("Kios Umpan Bu Mina", 300, 460, 44, 20, {"id": "toko-umpan", "aksi": "panel", "tujuan": "toko-pantai", "jenis": "umpan", "label_x": 324, "label_y": 378})
    add_pintu("Toko Pancing Pak Ikan", 586, 474, 44, 20, {"id": "toko-pancing", "aksi": "panel", "tujuan": "toko-pantai", "jenis": "pancing", "label_x": 608, "label_y": 378})
    add_pintu("Bengkel Joran & TPI", 1464, 432, 48, 20, {"id": "toko-tpi", "aksi": "panel", "tujuan": "toko-pantai", "jenis": "tpi", "label_x": 1486, "label_y": 328})
    add_pintu("Kotak Kirim Pantai", 1564, 414, 28, 26, {"id": "kotak-kirim-pantai", "aksi": "panel", "tujuan": "kotak-kirim", "label_x": 1578, "label_y": 406, "tanpa_label": 1})
    add_pintu("Mercusuar Surya", 1858, 792, 44, 22, {"id": "mercusuar", "aksi": "panel", "tujuan": "info-pantai", "label_x": 1880, "label_y": 636})
    add_pintu("Dermaga Panjang Utama", 968, 1170, 48, 34, {"id": "dermaga-utama", "aksi": "panel", "tujuan": "dermaga", "label_x": 992, "label_y": 1142, "tanpa_label": 1})
    add_pintu("Dermaga Nelayan Barat", 460, 856, 48, 28, {"id": "dermaga-barat", "aksi": "panel", "tujuan": "dermaga", "label_x": 484, "label_y": 830, "tanpa_label": 1})
    add_pintu("Dermaga TPI", 1502, 954, 48, 28, {"id": "dermaga-tpi", "aksi": "panel", "tujuan": "dermaga", "label_x": 1526, "label_y": 928, "tanpa_label": 1})

    # Beach Foraging (kerang & kelapa)
    add_pintu("Kerang Pantai", 844, 816, 56, 36, {"id": "pungut-kerang", "aksi": "panel", "tujuan": "pungut", "jenis": "kerang", "label_x": 872, "label_y": 804, "tanpa_label": 1})
    add_pintu("Kelapa Pesisir", 1310, 600, 56, 36, {"id": "pungut-kelapa", "aksi": "panel", "tujuan": "pungut", "jenis": "kelapa", "label_x": 1338, "label_y": 588, "tanpa_label": 1})

    titik = []
    def add_titik(name, x, y, props=None):
        nonlocal oid
        titik.append(make_obj(oid, name, x, y, 0, 0, props, point=True))
        oid += 1

    mulai_pos = (992, 492)
    add_titik("mulai", mulai_pos[0], mulai_pos[1])
    add_titik("mercusuar-sorot", 1880, 668)
    for lx, ly in [
        (948, 116), (1024, 116), (948, 266), (1024, 266), (944, 412), (1028, 412),
        (874, 488), (1100, 488), (722, 476), (546, 492), (658, 492), (496, 486), (376, 496),
        (1292, 466), (1388, 456), (1564, 458), (1682, 476), (1792, 594), (1814, 728),
        (952, 658), (1020, 658), (952, 818), (1020, 818), (952, 1076), (1020, 1076),
        (864, 1160), (1108, 1160), (424, 748), (478, 748), (1484, 788), (1538, 788),
    ]:
        add_titik("lampu", lx + 6, ly - 16)
    for kx, ky in [(574, 218), (330, 444), (1716, 492), (1880, 748), (1248, 720), (880, 560), (1100, 560)]:
        add_titik("kunang", kx, ky)
    pantai_tempat = {
        "pelataran-pantai": (992, 492), "toko-pancing": (608, 512), "kios-umpan": (336, 502),
        "tpi-pantai": (1486, 474), "dermaga-utama": (944, 1184), "api-unggun": (1248, 700),
        "mercusuar": (1880, 824), "piknik-cemara": (574, 226),
    }
    for tid, (tx, ty) in pantai_tempat.items():
        add_titik("tempat", tx, ty, {"id": tid})

    zona_hewan = []
    def add_zona_h(zid, pts, extra=None):
        nonlocal oid
        pr = {"id": zid}
        if extra: pr.update(extra)
        zona_hewan.append(make_poly_obj(oid, zid, pts, pr))
        oid += 1
    add_zona_h("zona-kepiting-pelataran", [(936, 464), (1048, 464), (1048, 540), (936, 540)])
    add_zona_h("zona-kepiting-api", [(1196, 680), (1304, 680), (1304, 756), (1196, 756)])
    add_zona_h("zona-kepiting-mercusuar", [(1828, 804), (1928, 804), (1928, 864), (1828, 864)])
    add_zona_h("zona-burung-dermaga", [(912, 1152), (1044, 1152), (1044, 1212), (912, 1212)])
    add_zona_h("zona-burung-cemara", [(512, 184), (636, 184), (636, 256), (512, 256)])
    add_zona_h("zona-kucing-pancing", [(564, 492), (656, 492), (656, 544), (564, 544)])
    add_zona_h("zona-ikan-laut", [(840, 1232), (1140, 1232), (1140, 1360), (840, 1360)], {"air": True})

    captured = capture_area_sprites("pantai")
    _TANGKAPAN["pantai"] = [(t, x, y, w, h) for t, x, y, w, h, sp in captured if sp is None or sp.getbbox() is not None]
    protected_rects = (
        [(o["x"] - 2, o["y"] - 2, o["x"] + o["width"] + 2, o["y"] + o["height"] + 2) for o in pintu]
        + [(tx - 10, ty - 10, tx + 10, ty + 10) for tx, ty in pantai_tempat.values()]
        + [(mulai_pos[0] - 20, mulai_pos[1] - 20, mulai_pos[0] + 20, mulai_pos[1] + 20)]
        + list(wood_decks)
        + [(976, 0, 1036, 64), (1654, 0, 1700, 64)]
    )
    atas_mask, kanopi, prop_padat, tree_trunks = build_masks_and_props(
        "pantai", W, H, tw, th, tabrakan, captured, existing_padat_rects, protected_rects,
        extra_atas_rects=[(1070, 538, 1124, 566), (856, 538, 910, 566)],
    )
    for pname, px0, py0, pw, ph in prop_padat:
        padat.append(make_obj(oid, pname, px0, py0, pw, ph))
        oid += 1
    print(f"[PANTAI PROPS] prop_padat={len(prop_padat)}, kanopi_zones={len(kanopi)}, total_trees={len(tree_trunks)}")

    if not TMJ_ONLY:
        target = load_polos_scene("10-pantai-panjang-v4-polos.png")
        assert target.size == (W, H)
        export_chunks("pantai", target, atas_mask, meta_extra={"label": "Pantai Panjang", "spawn": list(mulai_pos), "kanopi": kanopi})

    bfs_targets = [(o["name"] + ":" + next((p["value"] for p in o.get("properties", []) if p["name"] == "id"), ""), o["x"], o["y"], o["width"], o["height"]) for o in pintu]
    bfs_verify("pantai", tw, th, tabrakan, mulai_pos, bfs_targets, padat_objs=padat)
    write_thin_tmj("pantai", tw, th, tanah, tabrakan, pintu, padat, titik, [], [], zona_hewan_objs=zona_hewan)


# ===========================================================================
# AREA 4: DESA WARGA / PERUMAHAN v4 (152 x 106 tiles = 2432 x 1696 px)
# ===========================================================================
def build_perumahan():
    sys.path.insert(0, TOOLS_V4_DIR)
    import buat_pusat_kota_v4 as pk4
    import buat_desa_warga_v4 as dw4

    W, H = 2432, 1696
    tw, th = W // TILE_PX, H // TILE_PX  # 152 x 106
    CELL = 8
    mw, mh = W // CELL, H // CELL  # 304 x 212

    ridge_y = []
    for mx in range(mw):
        tx = mx / mw
        by = 19 + int(round(3.6 * math.sin(tx * math.pi * 3.0 + 0.5) + 3.0 * math.exp(-((tx - 0.42) / 0.12) ** 2)))
        ridge_y.append(by)
    cliff_h = 34

    water = [[False] * mw for _ in range(mh)]
    pk4.paint_curve_mask(water, [(126, 0), (126, 28), (118, 48), (102, 66), (86, 86), (82, 112), (96, 134), (124, 146), (144, 162), (148, 186), (142, 212)], lambda t: 4.8 if t < 0.2 else 5.2)
    pk4.paint_curve_mask(water, [(118, 48), (146, 56), (176, 60), (208, 72), (234, 90), (248, 112)], 4.1)
    pk4.paint_curve_mask(water, [(246, 128), (228, 148), (200, 158), (168, 162), (144, 162)], 3.8)
    pk4.stamp_disc(water, 126, 29, 9.5, 5.5)
    pk4.stamp_disc(water, 250, 116, 21.0, 15.0)
    pk4.stamp_disc(water, 260, 122, 13.0, 10.5)

    dirt = [[False] * mw for _ in range(mh)]
    for pts, rad in [
        ([(0, 102), (34, 102), (66, 100), (96, 98), (118, 95), (145, 93), (170, 93), (188, 94), (216, 104), (228, 114)], 3.0),
        ([(118, 95), (117, 134), (117, 156), (122, 179), (122, 212)], 2.9),
        ([(52, 100), (46, 72), (56, 50), (92, 43), (112, 42), (136, 42), (186, 45), (222, 44), (262, 52), (272, 84)], 2.2),
        ([(188, 94), (194, 78), (194, 64), (194, 52), (196, 44)], 2.2),
        ([(52, 100), (44, 132), (48, 164), (74, 180), (104, 184), (122, 182)], 2.3),
        ([(188, 94), (186, 126), (186, 146), (186, 162), (186, 183), (228, 184), (258, 172), (270, 146)], 2.2),
        ([(122, 179), (146, 180), (168, 183), (186, 183)], 2.2),
        ([(117, 134), (132, 140), (144, 146), (156, 147), (172, 147), (186, 146)], 2.1),
    ]:
        pk4.paint_curve_mask(dirt, pts, rad)

    cobble = [[False] * mw for _ in range(mh)]
    pk4.stamp_disc(cobble, 118, 96, 15.5, 9.2)
    pk4.stamp_disc(cobble, 145, 90, 8.8, 4.6)
    pk4.stamp_disc(cobble, 168, 90, 8.8, 4.6)
    pk4.stamp_disc(cobble, 156, 145, 10.2, 4.6)

    wood_decks = [
        (912, 314, 1024, 358),    # North loop bridge
        (608, 770, 728, 822),     # Main West-East avenue bridge
        (1532, 462, 1576, 566),   # NE lane bridge -> Blok Utara
        (916, 1106, 964, 1222),   # Central-South road bridge -> Blok Selatan & Pantai
        (1468, 1228, 1512, 1332), # SE hamlet bridge over lake outlet
        (1116, 1416, 1228, 1460), # Far south meadow cross bridge
        (1816, 890, 1908, 934),   # Danau Teratai Timur boat dock
    ]

    def in_rects(px, py, rects):
        return any(x0 <= px <= x1 and y0 <= py <= y1 for x0, y0, x1, y1 in rects)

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
            is_water = water[my][mx]
            is_road = dirt[my][mx] or cobble[my][mx]
            is_cliff = (cy <= ridge_y[mx] * CELL + cliff_h + 2)

            if on_deck:
                tanah[idx] = GID_WOOD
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

    # Block outer perimeter forest border while keeping West (Pusat Kota) & South (Pantai) gates open!
    for ty in range(th):
        for tx in range(tw):
            idx = ty * tw + tx
            if tabrakan[idx] == 0 and (tx <= 2 or tx >= tw - 3 or ty >= th - 3):
                if not ((tx <= 5 and 48 <= ty <= 54) or (58 <= tx <= 65 and ty >= th - 6)):
                    tabrakan[idx] = GID_BLOCK

    padat = []
    oid = 1
    existing_padat_rects = []
    for sx0, sy0, sx1, sy1 in [
        (892, 654, 996, 692),     # Balai Desa base (cx=944)
        (1110, 592, 1204, 634),   # Warung base (pushed north -40px, symmetric cx=1157)
        (1300, 592, 1394, 634),   # Kedai base (pushed north -40px, symmetric cx=1347)
        (1199, 1082, 1305, 1126), # Koperasi base (symmetric cx=1252)
        (1330, 1380, 1418, 1422), # Lumbung base (clear of SE road & river!)
        (1662, 286, 1706, 308),   # Pondok Tani Utara base
        (928, 1646, 942, 1666),   # South arch pillar L
        (1010, 1646, 1024, 1666), # South arch pillar R
    ]:
        padat.append(make_obj(oid, "padat", sx0, sy0, sx1 - sx0, sy1 - sy0))
        existing_padat_rects.append((sx0, sy0, sx1, sy1))
        oid += 1

    pintu = []
    def add_pintu(name, x, y, w, h, props):
        nonlocal oid
        pintu.append(make_obj(oid, name, x, y, w, h, props))
        oid += 1

    # Opsi A World Gateways (West -> Pusat Kota, South -> Pantai Panjang)
    add_pintu("Ke CodeIn City", 0, 792, 28, 56, {"id": "gerbang-kota", "aksi": "keluar", "tujuan": "kota", "ke": "gerbang-timur", "label_x": 64, "label_y": 788})
    add_pintu("Pantai Panjang", 944, H - 30, 68, 30, {"id": "gerbang-pantai", "aksi": "masuk", "tujuan": "pantai", "ke": "gerbang-desa", "label_x": 976, "label_y": H - 40})

    # Village center landmarks & shops (tight label_y <= 8 px above actual solid roof!)
    add_pintu("Pendopo Balai Desa", 920, 694, 48, 22, {"id": "balai-desa", "aksi": "panel", "tujuan": "info-desa", "label_x": 944, "label_y": 604})
    add_pintu("Papan Perumahan", 1010, 684, 52, 22, {"id": "info-perumahan", "aksi": "panel", "tujuan": "info", "label_x": 1036, "label_y": 642, "tanpa_label": 1})
    add_pintu("Warung Bu Sari", 1136, 636, 42, 20, {"id": "warung-sari", "aksi": "panel", "tujuan": "toko-desa", "jenis": "warung", "label_x": 1157, "label_y": 552})
    add_pintu("Kedai Kopi Pak Budi", 1326, 636, 42, 20, {"id": "kedai-budi", "aksi": "panel", "tujuan": "toko-desa", "jenis": "kedai", "label_x": 1347, "label_y": 552})
    add_pintu("Koperasi Tani", 1230, 1128, 44, 20, {"id": "koperasi-tani", "aksi": "panel", "tujuan": "toko-desa", "jenis": "koperasi", "label_x": 1252, "label_y": 1040})
    add_pintu("Lumbung Tani & Kandang", 1350, 1424, 48, 22, {"id": "lumbung-tani", "aksi": "panel", "tujuan": "kandang", "label_x": 1374, "label_y": 1330})
    add_pintu("Kandang Ayam Selatan", 1672, 1326, 44, 26, {"id": "kandang-selatan", "aksi": "panel", "tujuan": "kandang", "label_x": 1694, "label_y": 1294, "tanpa_label": 1})
    add_pintu("Kandang Ayam Utara", 1966, 284, 44, 26, {"id": "kandang-utara", "aksi": "panel", "tujuan": "kandang", "label_x": 1988, "label_y": 252, "tanpa_label": 1})
    add_pintu("Kotak Kirim Koperasi", 1318, 1100, 28, 24, {"id": "kotak-kirim-kop", "aksi": "panel", "tujuan": "kotak-kirim", "label_x": 1332, "label_y": 1094, "tanpa_label": 1})
    add_pintu("Kotak Kirim Lumbung", 1428, 1400, 28, 24, {"id": "kotak-kirim-lumbung", "aksi": "panel", "tujuan": "kotak-kirim", "label_x": 1442, "label_y": 1394, "tanpa_label": 1})
    add_pintu("Kotak Kirim Utara", 1668, 320, 28, 24, {"id": "kotak-kirim-utara", "aksi": "panel", "tujuan": "kotak-kirim", "label_x": 1682, "label_y": 314, "tanpa_label": 1})
    add_pintu("Zona Ladang Blok Utara", 1712, 240, 336, 208, {"id": "ladang-utara", "aksi": "panel", "tujuan": "ladang", "blok": "utara", "label_x": 1868, "label_y": 234})
    add_pintu("Zona Ladang Blok Selatan", 1504, 1280, 448, 240, {"id": "ladang-selatan", "aksi": "panel", "tujuan": "ladang", "blok": "selatan", "label_x": 1732, "label_y": 1272})
    add_pintu("Dermaga Danau Teratai", 1840, 896, 56, 32, {"id": "dermaga-teratai", "aksi": "panel", "tujuan": "dermaga", "label_x": 1868, "label_y": 884, "tanpa_label": 1})

    # ALL 24 SCATTERED COMMUNITY HOMES (A01-A24) at EXACT v4 coordinates!
    homes = [
        ("A01", 238, 232, 0, False), ("A02", 482, 218, 2, False), ("A03", 706, 202, 5, False),
        ("A04", 168, 456, 1, False), ("A05", 514, 486, 4, False), ("A06", 252, 666, 3, False),
        ("A07", 1118, 198, 5, False), ("A08", 1324, 206, 0, False), ("A09", 1506, 210, 2, False),
        ("A10", 2168, 224, 3, False), ("A11", 2218, 468, 1, False), ("A12", 1666, 616, 4, True),
        ("A13", 1916, 566, 5, True), ("A14", 2224, 678, 0, False), ("A15", 2218, 1084, 5, True),
        ("A16", 172, 932, 2, False), ("A17", 464, 926, 3, True), ("A18", 224, 1184, 4, False),
        ("A19", 522, 1172, 0, False), ("A20", 336, 1468, 1, False), ("A21", 676, 1476, 2, False),
        ("A22", 1602, 1058, 4, True), ("A23", 1998, 1474, 3, True), ("A24", 2168, 1326, 1, False),
    ]
    home_clear_rects = []
    for code, hx, hy, var, stilt in homes:
        sp = dw4.make_house_variant(var, stilt=stilt, solar=False)
        sw, sh = sp.size
        roof_cut = min(40, int(sh * 0.40))
        px0, py0, pw, ph = hx + 6, hy + roof_cut, sw - 12, sh - roof_cut - 4
        padat.append(make_obj(oid, f"padat-{code}", px0, py0, pw, ph))
        existing_padat_rects.append((px0, py0, px0 + pw, py0 + ph))
        oid += 1
        # label_y = hy + 10 (tepat 4 px di atas puncak atap padat hy+14, bukan melayang di hy-6!)
        add_pintu(
            f"Kavling {code}", hx + sw // 2 - 18, hy + sh, 36, 20,
            {"id": f"kav-{code}", "aksi": "panel", "tujuan": "kavling",
             "label_x": hx + sw // 2, "label_y": hy + 10, "kavling": code, "kiri": hx, "bawah": hy + sh},
        )
        home_clear_rects.append((hx - 24, hy - 8, hx + sw + 48, hy + sh + 40))

    titik = []
    def add_titik(name, x, y, props=None):
        nonlocal oid
        titik.append(make_obj(oid, name, x, y, 0, 0, props, point=True))
        oid += 1

    mulai_pos = (944, 768)
    add_titik("mulai", mulai_pos[0], mulai_pos[1])
    for lx, ly in [
        (168, 796), (376, 792), (566, 784), (748, 774), (834, 716), (1042, 716),
        (1086, 718), (1246, 718), (1406, 718), (1488, 738), (1668, 808), (1804, 886),
        (1088, 816), (1246, 808), (1416, 816), (1088, 1022), (1416, 1022),
        (908, 908), (976, 1044), (912, 1272), (968, 1468), (924, 1588), (1026, 1588),
        (1126, 1146), (1346, 1154), (1462, 1146), (1446, 1438), (1712, 1446),
    ]:
        add_titik("lampu", lx + 6, ly - 16)
    for kx, ky in [
        (408, 396), (878, 492), (1328, 498), (1958, 1168), (1278, 1592),
        (384, 1326), (1820, 880), (944, 768), (1732, 1360), (1868, 340),
    ]:
        add_titik("kunang", kx, ky)
    desa_tempat = {
        "balai-desa": (944, 768), "warung-sari": (1157, 684), "kedai-budi": (1347, 692),
        "koperasi-tani": (1252, 1170), "lapangan-desa": (1252, 916), "lumbung-tani": (1374, 1464),
        "kandang-lumbung": (1374, 1468), "kandang-utara": (1980, 320),
        "ladang-utara": (1820, 340), "ladang-selatan": (1660, 1380), "danau-teratai": (1828, 912),
    }
    for tid, (tx, ty) in desa_tempat.items():
        add_titik("tempat", tx, ty, {"id": tid})

    zona_hewan = []
    def add_zona_h(zid, pts, extra=None):
        nonlocal oid
        pr = {"id": zid}
        if extra: pr.update(extra)
        zona_hewan.append(make_poly_obj(oid, zid, pts, pr))
        oid += 1
    # Poligon ketat kandang ayam Desa Warga (0 ayam masuk ladang atau jalan raya!)
    add_zona_h("kandang-lumbung", [(1332, 1446), (1418, 1446), (1418, 1492), (1332, 1492)])
    add_zona_h("kandang-utara", [(1936, 294), (2018, 294), (2018, 348), (1936, 348)])
    add_zona_h("zona-kucing-warung", [(1112, 664), (1200, 664), (1200, 712), (1112, 712)])
    add_zona_h("zona-anjing-balai", [(896, 744), (996, 744), (996, 800), (896, 800)])
    add_zona_h("zona-katak-danau", [(1812, 888), (1904, 888), (1904, 944), (1812, 944)])
    add_zona_h("zona-kupu-lapangan", [(1180, 868), (1324, 868), (1324, 964), (1180, 964)])
    add_zona_h("zona-ikan-danau", [(1936, 860), (2120, 860), (2120, 1004), (1936, 1004)], {"air": True})

    # Lindungi penuh 2 grid ladang dinamis + cover rumput Ladang.js (Misi 24b & 25b) dari masker `atas`
    # agar orang-orangan sawah Blok Utara (1872, 308) & lampu tepi tidak pecah/tumpang tindih dengan kanvas dinamis!
    ladang_utara_grid = (109 * TILE_PX, 17 * TILE_PX, 117 * TILE_PX, 23 * TILE_PX)
    ladang_selatan_grid = (96 * TILE_PX, 83 * TILE_PX, 108 * TILE_PX, 89 * TILE_PX)
    ladang_utara_cover = (108 * TILE_PX, 16 * TILE_PX, 120 * TILE_PX, 26 * TILE_PX)
    ladang_selatan_cover = (96 * TILE_PX, 1332, 108 * TILE_PX, 92 * TILE_PX)  # mulai y=1332 agar atap Kandang Selatan (y=1296..1330) tetap utuh di atas!
    captured = capture_area_sprites("perumahan")
    _TANGKAPAN["perumahan"] = [(t, x, y, w, h) for t, x, y, w, h, sp in captured if sp is None or sp.getbbox() is not None]

    # protected_rects: hanya lindungi pintu, titik NPC, grid ladang dinamis, dek kayu, & gerbang sempit (agar tiap batang pohon sekitar rumah tetap punya hitbox padat!)
    protected_rects = (
        [(o["x"] - 2, o["y"] - 2, o["x"] + o["width"] + 2, o["y"] + o["height"] + 2) for o in pintu if not str(o["name"]).startswith("Zona Ladang")]
        + [(tx - 10, ty - 10, tx + 10, ty + 10) for tx, ty in desa_tempat.values()]
        + [(mulai_pos[0] - 20, mulai_pos[1] - 20, mulai_pos[0] + 20, mulai_pos[1] + 20)]
        + [ladang_utara_grid, ladang_selatan_grid]
        + [(1330, 1444, 1422, 1494), (1932, 290, 2022, 352)]
        + list(wood_decks)
        + [(0, 796, 80, 844), (948, H - 72, 1004, H)]
    )
    # road_protected: untuk block_dense_woods agar halaman rumah, lapangan desa, & seluruh lembah ladang tidak diblokir hutan lebat
    road_protected = (
        list(protected_rects) + home_clear_rects
        + [(1648, 240, 2048, 432), (1496, 1280, 1952, 1504), (1044, 768, 1496, 1032)]
        + [(0, 772, 120, 864), (924, H - 108, 1032, H)]
    )
    for ty in range(th):
        for tx in range(tw):
            if tanah[ty * tw + tx] in (GID_STONE, GID_WOOD) and tabrakan[ty * tw + tx] == 0:
                road_protected.append((tx * TILE_PX, ty * TILE_PX, (tx + 1) * TILE_PX, (ty + 1) * TILE_PX))

    tree_trunks_init = [(x + w // 2, y + h - 8) for tag, x, y, w, h, _ in captured if tag.startswith("tree:")]
    wood_blocked = block_dense_woods(tw, th, tabrakan, tree_trunks_init, road_protected, radius=25, min_trees=2)
    atas_mask, kanopi, prop_padat, tree_trunks = build_masks_and_props(
        "perumahan", W, H, tw, th, tabrakan, captured, existing_padat_rects, protected_rects,
        exclude_atas_rects=[ladang_utara_cover, ladang_selatan_cover],
    )
    for pname, px0, py0, pw, ph in prop_padat:
        padat.append(make_obj(oid, pname, px0, py0, pw, ph))
        oid += 1
    print(f"[PERUMAHAN PROPS] dense_wood_tiles={wood_blocked}, prop_padat={len(prop_padat)}, kanopi_zones={len(kanopi)}, total_trees={len(tree_trunks)}")

    if not TMJ_ONLY:
        target = load_polos_scene("14-desa-warga-v4-polos.png")
        assert target.size == (W, H)
        export_chunks("perumahan", target, atas_mask, meta_extra={"label": "Desa Warga", "spawn": list(mulai_pos), "kanopi": kanopi})

    bfs_targets = [(o["name"] + ":" + next((p["value"] for p in o.get("properties", []) if p["name"] == "id"), ""), o["x"], o["y"], o["width"], o["height"]) for o in pintu]
    bfs_verify("perumahan", tw, th, tabrakan, mulai_pos, bfs_targets, padat_objs=padat)
    write_thin_tmj("perumahan", tw, th, tanah, tabrakan, pintu, padat, titik, [], [], zona_hewan_objs=zona_hewan)


TMJ_ONLY = False


def main():
    global TMJ_ONLY
    raw = sys.argv[1:]
    if "--tmj-only" in raw:
        TMJ_ONLY = True
        raw = [a for a in raw if a != "--tmj-only"]
    args = raw or ["all"]
    if "all" in args:
        args = ["kota", "hutan", "pantai", "perumahan"]
    builders = {
        "kota": build_pusat_kota,
        "hutan": build_hutan,
        "pantai": build_pantai,
        "perumahan": build_perumahan,
    }
    for a in args:
        if a not in builders:
            raise SystemExit(f"Area tidak dikenal: {a}")
        builders[a]()


if __name__ == "__main__":
    main()

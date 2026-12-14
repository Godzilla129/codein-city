#!/usr/bin/env python3
"""
Audit otomatis tabrakan, BFS keterjangkauan, batang pohon/air/dinding, titik NPC, & jarak label
untuk seluruh 4 peta luar + 8 peta interior CodeIn City Dunia v4 (Misi 25 · Gerbang Uji #1, #2 statis, & #5).

Penggunaan:
  python tools/dunia-v4/uji_jalan.py
  python tools/dunia-v4/uji_jalan.py --debug-png
"""
import argparse
import json
import math
import os
import sys
from collections import deque
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

from ekstrak_sprite_v4 import capture_area_sprites, center_top_y

REPO_CITY = r"D:\Pribadi\codein-city"
MAPS_DIR = os.path.join(REPO_CITY, "assets", "maps")
MOCKUP_V4_DIR = r"d:\Pribadi\SuperAI\riset\23b-rombak-peta\mockups-v4"
DEBUG_OUT = r"d:\Pribadi\SuperAI\laporan\25-debug\peta-collision-sesudah.png"

EXTERIOR = ["kota", "hutan", "pantai", "perumahan"]
INTERIOR = ["markas", "galeri", "redaksi", "rumah", "toko", "komunitas", "toko_alat", "arcade", "gi"]
TILE_PX = 16
GID_WATER = 562


def props_of(obj):
    return {p["name"]: p["value"] for p in obj.get("properties", [])}


def load_tmj(name):
    path = os.path.join(MAPS_DIR, f"{name}.tmj")
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def get_layer(tmj, name):
    for l in tmj.get("layers", []):
        if l.get("name") == name:
            return l
    return None


def rect_dist(px, py, r):
    dx = max(r[0] - px, 0.0, px - r[2])
    dy = max(r[1] - py, 0.0, py - r[3])
    return math.hypot(dx, dy)


def is_blocked_pixel(px, py, tw, th, tabrakan, padat_rects):
    tx, ty = int(px // TILE_PX), int(py // TILE_PX)
    if tx < 0 or ty < 0 or tx >= tw or ty >= th:
        return True
    if tabrakan[ty * tw + tx] != 0:
        return True
    for r in padat_rects:
        if r[0] <= px <= r[2] and r[1] <= py <= r[3]:
            return True
    return False


def audit_map(name, exterior=True):
    tmj = load_tmj(name)
    tw, th = tmj["width"], tmj["height"]
    tab_l = get_layer(tmj, "tabrakan") or get_layer(tmj, "rintangan")
    tanah_l = get_layer(tmj, "tanah")
    tabrakan = list(tab_l["data"]) if tab_l else [0] * (tw * th)
    tanah = list(tanah_l["data"]) if tanah_l else [0] * (tw * th)

    pintu_l = get_layer(tmj, "pintu")
    padat_l = get_layer(tmj, "padat")
    titik_l = get_layer(tmj, "titik")
    zona_l = get_layer(tmj, "zona_hewan")

    pintu_objs = pintu_l["objects"] if pintu_l else []
    padat_objs = padat_l["objects"] if padat_l else []
    titik_objs = titik_l["objects"] if titik_l else []
    zona_objs = zona_l["objects"] if zona_l else []

    padat_rects = [(o["x"], o["y"], o["x"] + o["width"], o["y"] + o["height"]) for o in padat_objs]
    wall_rects = [r for r in padat_rects if (r[2] - r[0]) >= 24 or (r[3] - r[1]) >= 24]

    # Gabungan grid tabrakan + padat (untuk BFS keterjangkauan)
    blocked = bytearray(1 if v else 0 for v in tabrakan)
    for o in padat_objs:
        x0, y0, x1, y1 = o["x"], o["y"], o["x"] + o["width"], o["y"] + o["height"]
        for ty in range(max(0, int(y0 // TILE_PX)), min(th, int((y1 - 1) // TILE_PX) + 1)):
            for tx in range(max(0, int(x0 // TILE_PX)), min(tw, int((x1 - 1) // TILE_PX) + 1)):
                ix0, iy0 = max(x0, tx * TILE_PX), max(y0, ty * TILE_PX)
                ix1, iy1 = min(x1, (tx + 1) * TILE_PX), min(y1, (ty + 1) * TILE_PX)
                if ix1 > ix0 and iy1 > iy0 and (ix1 - ix0) * (iy1 - iy0) >= 120:
                    blocked[ty * tw + tx] = 1

    # Cari titik mulai
    mulai = next((o for o in titik_objs if o.get("name") == "mulai"), None)
    if mulai:
        sx, sy = int(mulai["x"] // TILE_PX), int(mulai["y"] // TILE_PX)
    else:
        keluar = next((o for o in pintu_objs if props_of(o).get("aksi") == "keluar"), None)
        if keluar:
            sx, sy = int((keluar["x"] + keluar["width"] / 2) // TILE_PX), int((keluar["y"] + keluar["height"] / 2) // TILE_PX)
        else:
            sx, sy = tw // 2, th // 2

    errors = []
    if blocked[sy * tw + sx] != 0:
        errors.append(f"spawn ({sx},{sy}) TERBLOKIR!")

    # BFS dari titik mulai
    vis = bytearray(tw * th)
    if blocked[sy * tw + sx] == 0:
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

    # 1. Cek semua pintu terjangkau
    unreach_pintu = []
    for o in pintu_objs:
        tx0 = max(0, int(o["x"] // TILE_PX))
        ty0 = max(0, int(o["y"] // TILE_PX))
        tx1 = min(tw - 1, int(max(o["x"], o["x"] + o["width"] - 1) // TILE_PX))
        ty1 = min(th - 1, int(max(o["y"], o["y"] + o["height"] - 1) // TILE_PX))
        ok = False
        for ty in range(max(0, ty0 - 1), min(th, ty1 + 2)):
            for tx in range(max(0, tx0 - 1), min(tw, tx1 + 2)):
                if vis[ty * tw + tx]:
                    ok = True
                    break
            if ok:
                break
        if not ok:
            unreach_pintu.append(o.get("name", "?"))
    if unreach_pintu:
        errors.append(f"{len(unreach_pintu)} pintu tak terjangkau: {unreach_pintu[:8]}")

    # 2. Cek semua petak ladang Desa Warga terjangkau (Blok Utara 8x6 + Blok Selatan 12x6)
    unreach_farm = 0
    if name == "perumahan":
        for bx0, by0, bw, bh in [(109, 17, 8, 6), (96, 83, 12, 6)]:
            for ty in range(by0, by0 + bh):
                for tx in range(bx0, bx0 + bw):
                    if not vis[ty * tw + tx]:
                        unreach_farm += 1
        if unreach_farm:
            errors.append(f"{unreach_farm} petak ladang Desa Warga tidak terjangkau BFS!")

    # 3. Cek 0 air walkable (semua petak air GID_WATER harus diblokir di tabrakan!)
    walkable_water = 0
    if exterior:
        for idx, gid in enumerate(tanah):
            if gid == GID_WATER and tabrakan[idx] == 0:
                walkable_water += 1
        if walkable_water:
            errors.append(f"{walkable_water} petak air tidak diblokir!")

    # 4. Cek 0 dinding gedung walkable (tiap pusat kotak padat gedung wajib diblokir)
    walkable_walls = 0
    for r in wall_rects:
        cx, cy = (r[0] + r[2]) / 2, (r[1] + r[3]) / 2
        if not is_blocked_pixel(cx, cy, tw, th, tabrakan, padat_rects):
            walkable_walls += 1
    if walkable_walls:
        errors.append(f"{walkable_walls} dinding gedung walkable!")

    # 5. Cek 0 batang pohon walkable di zona terjangkau + cek jarak label gedung <= 24 px!
    unblocked_trunks = []
    bad_labels = []
    tempat_bad = []
    if exterior:
        captured = capture_area_sprites(name)
        for tag, x, y, w, h, sp in captured:
            if not tag.startswith("tree:"):
                continue
            cx = x + w // 2
            cy = y + h - 8
            if cx < 0 or cy < 0 or cx >= tw * TILE_PX or cy >= th * TILE_PX:
                continue
            tx, ty = int(cx // TILE_PX), int(cy // TILE_PX)
            # Hanya periksa pohon yang pangkalnya jatuh di wilayah yang dapat dicapai BFS (dan bukan tepat di dek kayu/pintu)
            if vis[ty * tw + tx] and not is_blocked_pixel(cx, cy, tw, th, tabrakan, padat_rects):
                # Cek apakah batang memang di-skip karena persis menimpa pintu atau dek jembatan (normal proteksi akses)
                near_pintu = any(
                    o["x"] - 10 <= cx <= o["x"] + o["width"] + 10 and o["y"] - 10 <= cy <= o["y"] + o["height"] + 10
                    for o in pintu_objs if props_of(o).get("tujuan") != "ladang"
                )
                on_wood = tanah[ty * tw + tx] == 487
                if not near_pintu and not on_wood:
                    unblocked_trunks.append((tag, cx, cy))

        # Audit jarak label bangunan vs puncak atap padat sebenarnya (Gerbang Uji #5: <= 24 px!)
        bldgs_cap = [(tag, x, y, w, h, sp) for tag, x, y, w, h, sp in captured if tag.startswith("bldg:")]
        for o in pintu_objs:
            pr = props_of(o)
            if pr.get("tanpa_label") or pr.get("tujuan") == "ladang":
                continue
            if str(pr.get("id", "")).startswith("gerbang-") or pr.get("id") in ("pasar", "kebun", "rafflesia", "gardu-pandang", "beringin-purba"):
                continue
            lx = pr.get("label_x", o["x"] + o["width"] / 2)
            ly = pr.get("label_y", o["y"] - 16)
            # Cocokkan ke sprite bangunan terdekat secara horizontal yang berada di atas pintu
            best = None
            best_d = 9999
            for tag, bx, by, bw, bh, sp in bldgs_cap:
                if bx - 16 <= lx <= bx + bw + 16 and by <= o["y"] + 20 and by + bh >= o["y"] - 40:
                    d = abs((bx + bw / 2) - lx)
                    if d < best_d:
                        best_d = d
                        best = (tag, bx, by, bw, bh, sp)
            if best:
                tag, bx, by, bw, bh, sp = best
                roof_top = by + center_top_y(sp)
                gap = roof_top - ly
                if gap > 24 or gap < -12:
                    bad_labels.append((o["name"], tag, round(ly, 1), roof_top, round(gap, 1)))

        # Audit titik `tempat` NPC: harus walkable & tidak berada di dalam kotak pintu
        pintu_kecil = [
            (o["x"], o["y"], o["x"] + o["width"], o["y"] + o["height"])
            for o in pintu_objs
            if props_of(o).get("tujuan") not in ("ladang", "lahan") and o["width"] <= 120 and o["height"] <= 80
        ]
        for o in titik_objs:
            if o.get("name") != "tempat":
                continue
            tid = props_of(o).get("id", "?")
            px, py = o["x"], o["y"]
            if is_blocked_pixel(px, py, tw, th, tabrakan, padat_rects):
                tempat_bad.append((tid, "TERBLOKIR", px, py))
                continue
            if any(r[0] <= px <= r[2] and r[1] <= py <= r[3] for r in pintu_kecil):
                tempat_bad.append((tid, "DALAM_PINTU", px, py))
                continue
            d_wall = min((rect_dist(px, py, r) for r in wall_rects), default=999.0)
            if d_wall < 15.0:
                tempat_bad.append((tid, f"DEKAT_DINDING({d_wall:.1f}px)", px, py))

        if unblocked_trunks:
            errors.append(f"{len(unblocked_trunks)} batang pohon walkable di zona terjangkau: {unblocked_trunks[:6]}")
        if bad_labels:
            errors.append(f"{len(bad_labels)} label gedung > 24px dari atap: {bad_labels[:6]}")
        if tempat_bad:
            errors.append(f"{len(tempat_bad)} titik tempat NPC bermasalah: {tempat_bad[:8]}")

    reach_pct = 100.0 * sum(vis) / (tw * th)
    status = "PASS" if not errors else "FAIL"
    print(
        f"[{status}] {name:10s} ({tw:3d}x{th:3d}) reach={reach_pct:5.1f}% "
        f"pintu={len(pintu_objs):2d} padat={len(padat_objs):3d} zona_hewan={len(zona_objs):2d}"
    )
    for e in errors:
        print(f"       -> {e}")
    return len(errors) == 0


def render_debug_kota():
    """Render ulang peta-collision-sesudah.png untuk Pusat Kota agar perbandingan sebelum vs sesudah terlihat jelas."""
    tmj = load_tmj("kota")
    tw, th = tmj["width"], tmj["height"]
    polos = Image.open(os.path.join(MOCKUP_V4_DIR, "02-pusat-kota-v4-polos.png")).convert("RGBA")
    scene = polos.crop((0, 62, polos.width, polos.height - 26))
    ov = Image.new("RGBA", scene.size, (0, 0, 0, 0))
    dr = ImageDraw.Draw(ov)

    tab = get_layer(tmj, "tabrakan")["data"]
    for ty in range(th):
        for tx in range(tw):
            if tab[ty * tw + tx]:
                dr.rectangle([tx * 16, ty * 16, tx * 16 + 15, ty * 16 + 15], fill=(220, 40, 40, 88))

    for o in get_layer(tmj, "padat")["objects"]:
        dr.rectangle([o["x"], o["y"], o["x"] + o["width"], o["y"] + o["height"]], fill=(255, 140, 0, 125), outline=(255, 220, 0, 220))

    for o in get_layer(tmj, "pintu")["objects"]:
        dr.rectangle([o["x"], o["y"], o["x"] + o["width"], o["y"] + o["height"]], outline=(50, 230, 110, 230), width=2)

    for o in get_layer(tmj, "zona_hewan")["objects"]:
        pts = [(o["x"] + p["x"], o["y"] + p["y"]) for p in o.get("polygon", [])]
        if len(pts) >= 3:
            dr.polygon(pts, fill=(60, 180, 255, 70), outline=(40, 220, 255, 240))

    for o in get_layer(tmj, "titik")["objects"]:
        if o.get("name") == "tempat":
            dr.ellipse([o["x"] - 4, o["y"] - 4, o["x"] + 4, o["y"] + 4], fill=(255, 255, 70, 235), outline=(30, 20, 10, 255))

    out = Image.alpha_composite(scene, ov).convert("RGB")
    os.makedirs(os.path.dirname(DEBUG_OUT), exist_ok=True)
    out.save(DEBUG_OUT, optimize=True)
    print(f"[DEBUG PNG] saved {DEBUG_OUT}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--debug-png", action="store_true")
    args = ap.parse_args()

    all_ok = True
    for m in EXTERIOR:
        if not audit_map(m, exterior=True):
            all_ok = False
    for m in INTERIOR:
        if not audit_map(m, exterior=False):
            all_ok = False

    if args.debug_png:
        render_debug_kota()

    if not all_ok:
        sys.exit(1)
    print(f"ALL {len(EXTERIOR) + len(INTERIOR)} MAPS PASSED uji_jalan.py (Gerbang Uji #1 & #5)!")


if __name__ == "__main__":
    main()

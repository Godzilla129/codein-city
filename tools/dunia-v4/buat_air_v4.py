#!/usr/bin/env python3
"""
Pembuat aset animasi air Dunia v4 (0% AI, deterministik Python + Pillow).
Menghasilkan:
  1. assets/sprites/riak-air.png  (192x8 px, 12 frame 16x8: 4 riak sungai, 4 kilau lembut, 4 riak laut)
  2. assets/sprites/air-v4.json   (titik jangkar air terbuka murni per peta luar: kota, hutan, pantai, perumahan)

Seluruh titik diverifikasi langsung terhadap tile air (.tmj) dan piksel PNG panggangan bawah
(assets/dunia-v4/<peta>/bawah/c_*.png) agar tidak pernah tumpang tindih dengan jembatan, dermaga,
perahu, daun teratai, batu, atau tepi rumput.
"""

from __future__ import annotations

import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SPRITES_DIR = ROOT / "assets" / "sprites"
MAPS_DIR = ROOT / "assets" / "maps"
DUNIA_DIR = ROOT / "assets" / "dunia-v4"

FW, FH = 16, 8
N_FRAMES = 12


def _put(px, ox, x, y, rgba):
    if 0 <= x < FW and 0 <= y < FH:
        px[ox + x, y] = rgba


def buat_spritesheet() -> Path:
    img = Image.new("RGBA", (FW * N_FRAMES, FH), (0, 0, 0, 0))
    px = img.load()

    # Palet piksel air lembut selaras Dunia v4 (0% AI, deterministik)
    C_TERANG = (242, 252, 255, 225)
    C_SEDANG = (204, 242, 255, 175)
    C_HALUS  = (176, 232, 252, 110)
    C_KILAU  = (255, 255, 255, 235)
    C_LAUT1  = (238, 252, 255, 220)
    C_LAUT2  = (176, 235, 252, 145)

    # --- Frame 0..3: jenis 0 (riak arus sungai / kanal / danau, 2 baris gelombang tipis bergeser pelan) ---
    pola_sungai = [
        # (baris_atas_x_awal, baris_atas_panjang, baris_bawah_x_awal, baris_bawah_panjang, puncak_atas, puncak_bawah)
        (2, 6, 7, 5, 2, 5),
        (3, 6, 8, 5, 2, 5),
        (4, 6, 7, 5, 3, 5),
        (3, 5, 6, 5, 3, 6),
    ]
    for f, (ax, alen, bx, blen, ay, by) in enumerate(pola_sungai):
        ox = f * FW
        for i in range(alen):
            dy = -1 if (i in (1, 2) and f in (0, 1)) else (0 if i < alen - 1 else 0)
            col = C_HALUS if (i == 0 or i == alen - 1) else (C_TERANG if i == alen // 2 else C_SEDANG)
            _put(px, ox, ax + i, ay + dy, col)
        for i in range(blen):
            col = C_HALUS if (i == 0 or i == blen - 1) else C_SEDANG
            _put(px, ox, bx + i, by, col)

    # --- Frame 4..7: jenis 1 (kilau lembut permukaan air, redup -> berkilau -> redup) ---
    # Frame 4: titik kecil halus
    ox = 4 * FW
    _put(px, ox, 7, 3, C_HALUS)
    _put(px, ox, 8, 3, C_SEDANG)
    _put(px, ox, 9, 3, C_HALUS)

    # Frame 5: kilau memanjang pelan
    ox = 5 * FW
    _put(px, ox, 6, 3, C_HALUS)
    _put(px, ox, 7, 3, C_SEDANG)
    _put(px, ox, 8, 3, C_TERANG)
    _put(px, ox, 9, 3, C_SEDANG)
    _put(px, ox, 10, 3, C_HALUS)
    _put(px, ox, 8, 2, C_HALUS)

    # Frame 6: puncak kilau lembut (kecil, tidak menyilaukan)
    ox = 6 * FW
    _put(px, ox, 6, 3, C_SEDANG)
    _put(px, ox, 7, 3, C_TERANG)
    _put(px, ox, 8, 3, C_KILAU)
    _put(px, ox, 9, 3, C_TERANG)
    _put(px, ox, 10, 3, C_SEDANG)
    _put(px, ox, 8, 2, C_SEDANG)
    _put(px, ox, 8, 4, C_HALUS)

    # Frame 7: meredup kembali
    ox = 7 * FW
    _put(px, ox, 7, 3, C_HALUS)
    _put(px, ox, 8, 3, C_SEDANG)
    _put(px, ox, 9, 3, C_HALUS)

    # --- Frame 8..11: jenis 2 (riak laut tenang untuk Pantai Panjang, lebih lebar & landai) ---
    pola_laut = [
        (1, 10, 5, 7, 2, 5),
        (2, 10, 6, 7, 2, 5),
        (3, 10, 5, 7, 3, 6),
        (2,  9, 4, 7, 3, 5),
    ]
    for idx, (ax, alen, bx, blen, ay, by) in enumerate(pola_laut):
        ox = (8 + idx) * FW
        for i in range(alen):
            # Lengkung ombak kecil sangat landai (1 px)
            dy = -1 if (2 <= i <= alen - 4 and idx in (0, 1)) else 0
            if i == 0 or i == alen - 1:
                col = C_HALUS
            elif 2 <= i <= alen - 3:
                col = C_LAUT1
            else:
                col = C_LAUT2
            _put(px, ox, ax + i, ay + dy, col)
        for i in range(blen):
            col = C_HALUS if (i == 0 or i == blen - 1) else C_LAUT2
            _put(px, ox, bx + i, by, col)

    SPRITES_DIR.mkdir(parents=True, exist_ok=True)
    out = SPRITES_DIR / "riak-air.png"
    img.save(out, format="PNG", optimize=True)
    return out


def _is_pure_water_rgb(rgb: tuple[int, int, int]) -> bool:
    r, g, b = rgb
    # Mencocokkan palet biru/toska air Dunia v4 (kota #4eb0e2, hutan #3fa5da, pantai #2c7bb4..#6bdfec, perumahan #4ab2e1)
    # serta menolak kayu dermaga/jembatan (#7e5f40), batu (#a9aea6), daun teratai (hijau g > b), dan rumput.
    return b >= 140 and (b - r) >= 35 and (g - r) >= 20 and b >= g - 12


def buat_titik_air() -> Path:
    hasil = {"versi": 1, "frameW": FW, "frameH": FH, "peta": {}}
    konfig = {
        "kota":      (32, 22),
        "hutan":     (32, 22),
        "pantai":    (44, 28),
        "perumahan": (32, 22),
    }

    for nama, (step_x, step_y) in konfig.items():
        d = json.loads((MAPS_DIR / f"{nama}.tmj").read_text(encoding="utf-8"))
        w, h = d["width"], d["height"]
        W, H = w * 16, h * 16
        tanah = next(l for l in d["layers"] if l["name"] == "tanah")["data"]
        air_gids = {
            ts["firstgid"] + ti["id"]
            for ts in d["tilesets"]
            for ti in ts.get("tiles", [])
            if any(p["name"] == "air" and p["value"] for p in ti.get("properties", []))
        }

        man = json.loads((DUNIA_DIR / nama / "manifest.json").read_text(encoding="utf-8"))
        cw = man.get("chunk_size", 512)
        chunk_cache: dict[tuple[int, int], Image.Image] = {}

        def px_rgb(px_x: int, px_y: int) -> tuple[int, int, int]:
            key = (px_x // cw, px_y // cw)
            im = chunk_cache.get(key)
            if im is None:
                im = Image.open(DUNIA_DIR / nama / "bawah" / f"c_{key[0]}_{key[1]}.png").convert("RGB")
                chunk_cache[key] = im
            return im.getpixel((px_x % cw, px_y % cw))

        def kotak_murni_air(cx: int, cy: int) -> bool:
            if cx < 9 or cy < 5 or cx >= W - 9 or cy >= H - 5:
                return False
            if tanah[(cy // 16) * w + (cx // 16)] not in air_gids:
                return False
            for dx in (-7, -4, 0, 4, 7):
                for dy in (-3, 0, 3):
                    if not _is_pure_water_rgb(px_rgb(cx + dx, cy + dy)):
                        return False
            return True

        titik = []
        for py in range(14, H - 14, step_y):
            row = py // step_y
            ox = (row % 2) * (step_x // 2)
            for px_x in range(14 + ox, W - 14, step_x):
                tx, ty = px_x // 16, py // 16
                # Hash deterministik 32-bit agar sebaran riak tampak organik (tidak berbaris horizontal)
                h32 = ((tx * 73856093) ^ (ty * 19349663) ^ (row * 83492791)) & 0xFFFFFFFF
                # Di perairan lebar (pantai/laguna), sisakan ruang napas alami (~18% celah organik)
                if nama == "pantai" and (h32 % 11) in (0, 1):
                    continue
                jx = ((h32 >> 4) % 21) - 10          # -10..+10 px
                jy = ((h32 >> 10) % 19) - 9          # -9..+9 px (pecah garis baris horizontal)
                cx, cy = px_x + jx, py + jy
                if not kotak_murni_air(cx, cy):
                    cx, cy = px_x + (jx // 2), py + (jy // 2)
                    if not kotak_murni_air(cx, cy):
                        cx, cy = px_x, py
                        if not kotak_murni_air(cx, cy):
                            continue
                hval = (h32 >> 16) & 0xFF
                fase = hval & 15
                if nama == "pantai":
                    jenis = 1 if (hval % 5 == 0) else (0 if (hval % 7 == 0) else 2)
                else:
                    jenis = 1 if (hval % 4 == 0) else 0
                titik.append([cx, cy, jenis, fase])

        # Urutkan menurut y agar pencarian rentang worldView di runtime super cepat
        titik.sort(key=lambda item: (item[1], item[0]))
        hasil["peta"][nama] = titik
        print(f"  [AIR] {nama:10s}: {len(titik):4d} titik murni air")

    out = SPRITES_DIR / "air-v4.json"
    out.write_text(json.dumps(hasil, separators=(",", ":")), encoding="utf-8")
    return out


def main():
    sp = buat_spritesheet()
    js = buat_titik_air()
    print(f"Tersimpan: {sp} ({sp.stat().st_size} B)")
    print(f"Tersimpan: {js} ({js.stat().st_size} B)")


if __name__ == "__main__":
    main()

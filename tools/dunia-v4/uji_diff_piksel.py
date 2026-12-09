#!/usr/bin/env python3
"""
Verifikator independen "diff 0 piksel" untuk pipeline Lukisan Dipanggang Dunia v4.
Merakit ulang kepingan 512x512 WebP lossless (bawah + atas) berdasarkan manifest.json,
lalu membandingkan piksel demi piksel dengan mockup FINAL polos (bebas header 62 px & footer 26 px).
"""
import json
import os
import sys
from PIL import Image, ImageChops

REPO_CITY = r"D:\Pribadi\codein-city"
MOCKUP_V4_DIR = r"d:\Pribadi\SuperAI\riset\23b-rombak-peta\mockups-v4"
BAKE_ROOT = os.path.join(REPO_CITY, "assets", "dunia-v4")
HDR, FTR = 62, 26

AREA_POLOS = {
    "kota": "02-pusat-kota-v4-polos.png",
    "hutan": "06-hutan-bengkulu-v4-polos.png",
    "pantai": "10-pantai-panjang-v4-polos.png",
    "perumahan": "14-desa-warga-v4-polos.png",
}


def verify_area(area):
    polos_file = AREA_POLOS[area]
    ref_full = Image.open(os.path.join(MOCKUP_V4_DIR, polos_file)).convert("RGBA")
    ref = ref_full.crop((0, HDR, ref_full.width, ref_full.height - FTR)).convert("RGB")

    area_dir = os.path.join(BAKE_ROOT, area)
    man = json.load(open(os.path.join(area_dir, "manifest.json"), encoding="utf-8"))
    W, H = man["width"], man["height"]
    assert (W, H) == ref.size, f"{area}: size mismatch manifest {(W,H)} vs polos {ref.size}"

    bawah = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    atas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    total_webp = 0
    for c in man["bawah"]:
        p = os.path.join(area_dir, "bawah", f"{c['id']}.webp")
        total_webp += os.path.getsize(p)
        im = Image.open(p).convert("RGBA")
        assert im.size == (c["w"], c["h"]), f"{area} bawah {c['id']} size mismatch"
        bawah.paste(im, (c["x"], c["y"]))

    for c in man["atas"]:
        p = os.path.join(area_dir, "atas", f"{c['id']}.webp")
        total_webp += os.path.getsize(p)
        im = Image.open(p).convert("RGBA")
        assert im.size == (c["w"], c["h"]), f"{area} atas {c['id']} size mismatch"
        atas.paste(im, (c["x"], c["y"]))

    rebuilt = Image.alpha_composite(bawah, atas).convert("RGB")
    diff = ImageChops.difference(rebuilt, ref)
    bbox = diff.getbbox()
    if bbox is not None:
        # Count exact differing pixels
        p_reb = rebuilt.tobytes()
        p_ref = ref.tobytes()
        diff_px = sum(1 for i in range(0, len(p_reb), 3) if p_reb[i:i+3] != p_ref[i:i+3])
        max_d = max(abs(a - b) for a, b in zip(p_reb, p_ref))
        raise AssertionError(f"FAIL {area}: {diff_px} differing pixels (max_abs_diff={max_d}, bbox={bbox})")

    print(
        f"PASS {area}: 0 differing pixels / {W*H:,} px vs {polos_file} "
        f"(bawah={len(man['bawah'])}, atas={len(man['atas'])}, total_webp={total_webp/1024:.1f} KB)"
    )


def main():
    areas = sys.argv[1:] or ["kota"]
    if "all" in areas:
        areas = list(AREA_POLOS.keys())
    for a in areas:
        verify_area(a)


if __name__ == "__main__":
    main()

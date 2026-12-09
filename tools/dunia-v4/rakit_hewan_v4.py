#!/usr/bin/env python3
"""Rakit spritesheet hewan.png + hewan.json (16x16, 2 frame per jenis) untuk CodeIn City Dunia v4.
100% 0% AI:
- CC0-1.0 Pixel-Boy / AAA Ninja Adventure (excl. CatOrange & CatWhite):
  kucing, kucing-hitam, anjing, anjing-2, ayam-putih, ayam-coklat, ayam-hitam, katak, ikan-merah, ikan-kuning
- CodeIn internal 16x16 pixel art (Pillow deterministik, outline #38362f):
  burung, kupu-kupu, kancil, kepiting, burung-laut
"""
import json
import os
from PIL import Image

SRC_CC0 = r"d:\Pribadi\SuperAI\riset\21-codein-city-game-hidup\_aset\codeinhub-assets\05_karakter_npc_dan_hewan_16x16\hewan_kota_cc0"
OUT_PNG = r"D:\Pribadi\codein-city\assets\sprites\hewan.png"
OUT_JSON = r"D:\Pribadi\codein-city\assets\sprites\hewan.json"

CC0_ROWS = [
    ("kucing",       r"Cat\SpriteSheet.png"),
    ("kucing-hitam", r"CatBlack\SpriteSheet.png"),
    ("anjing",       r"Dog\SpriteSheet.png"),
    ("anjing-2",     r"Dog2\SpriteSheet.png"),
    ("ayam-putih",   r"Chicken\SpriteSheetWhite.png"),
    ("ayam-coklat",  r"Chicken\SpriteSheetBrown.png"),
    ("ayam-hitam",   r"Chicken\SpriteSheetBlack.png"),
    ("katak",        r"Frog\SpriteSheet.png"),
    ("ikan-merah",   r"Fish\SpriteSheetRed.png"),
    ("ikan-kuning",  r"Fish\SpriteSheetYellow.png"),
]


def draw_pattern(pat, palette):
    im = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    px = im.load()
    for y, row in enumerate(pat[:16]):
        for x, ch in enumerate(row[:16]):
            if ch in palette:
                px[x, y] = palette[ch]
    return im


def make_internal_rows():
    O = (56, 54, 47, 255)  # #38362f outline
    W = (248, 245, 236, 255)
    rows = {}

    # 1. burung (burung hutan kecil warna hijau-emas)
    pal_b = {"o": O, "b": (96, 168, 92, 255), "d": (235, 214, 128, 255), "w": (64, 122, 68, 255), "k": (238, 162, 54, 255), "e": (28, 24, 20, 255)}
    b0 = [
        "................", "................", "................", "......oooo......",
        ".....obbbbo.....", "....obeobbbok...", "....obbbbbbbo...", "...oobwwwwwbo...",
        "..oobdwwwwwbo...", "...ooodddddo....", ".....oooooo.....", "......o..o......",
        ".....o....o.....", "................", "................", "................",
    ]
    b1 = [
        "................", "................", ".....oo.........", "....owwooo......",
        "...owwwbbbo.....", "....obeobbbok...", "....obbbbbbbo...", "...oobbbbbbbo...",
        "..oobddddddbo...", "...ooodddddo....", ".....oooooo.....", ".....o...o......",
        "......o...o.....", "................", "................", "................",
    ]
    rows["burung"] = (draw_pattern(b0, pal_b), draw_pattern(b1, pal_b))

    # 2. kupu-kupu (kuning-oranye tropis)
    pal_k = {"o": O, "a": (244, 198, 72, 255), "b": (232, 122, 56, 255), "c": (255, 244, 196, 255)}
    k0 = [
        "................", "................", "................", "...ooo....ooo...",
        "..oaabo..obaao..", "..oacbo..obcao..", "..oabbo..obbao..", "...oobooooobo...",
        "....oabbbbao....", "...oabboobbao...", "...oaaaooaaao...", "....ooo..ooo....",
        "................", "................", "................", "................",
    ]
    k1 = [
        "................", "................", "................", "................",
        "....ooo..ooo....", "...oabboobbao...", "...oacboobcao...", "....oobooobo....",
        ".....oabbbo.....", "....oaboobao....", ".....ooo.ooo....", "................",
        "................", "................", "................", "................",
    ]
    rows["kupu-kupu"] = (draw_pattern(k0, pal_k), draw_pattern(k1, pal_k))

    # 3. kancil (coklat hangat khas rimba Sumatra/Bengkulu)
    pal_d = {"o": O, "b": (176, 118, 68, 255), "d": (236, 214, 178, 255), "t": (132, 82, 44, 255), "e": (28, 24, 20, 255)}
    d0 = [
        "................", "................", "..........o.o...", ".........obbo...",
        ".........obbeo..", "...ooooooobbbbo.", "..obbbbbbbbbbo..", "..obbbtbbbbdo...",
        "..obbbbbbbbdo...", "..obdddddboo....", "...oo....oo.....", "...o.o..o.o.....",
        "...o.o..o.o.....", "...o....o.......", "................", "................",
    ]
    d1 = [
        "................", "................", "..........o.o...", ".........obbo...",
        ".........obbeo..", "...ooooooobbbbo.", "..obbbbbbbbbbo..", "..obbbtbbbbdo...",
        "..obbbbbbbbdo...", "..obdddddboo....", "...oo....oo.....", "..o..o..o..o....",
        "..o...oo...o....", "................", "................", "................",
    ]
    rows["kancil"] = (draw_pattern(d0, pal_d), draw_pattern(d1, pal_d))

    # 4. kepiting (merah karang Pantai Panjang)
    pal_c = {"o": O, "r": (218, 86, 62, 255), "l": (244, 148, 118, 255), "e": (28, 24, 20, 255), "w": W}
    c0 = [
        "................", "................", "................", "..oo........oo..",
        ".orro..oo..orro.", ".oroo.oewo.ooro.", "..oororrrroroo..", "...orrlrrlrro...",
        "..oorrrrrrrroo..", ".o..orrrrrro..o.", "o..o.oooooo.o..o", "...o........o...",
        "................", "................", "................", "................",
    ]
    c1 = [
        "................", "................", "..oo........oo..", ".orro......orro.",
        ".oroo..oo..ooro.", "..ooo.oewo.ooo..", "...oorrrrrroo...", "...orrlrrlrro...",
        "..oorrrrrrrroo..", "o...orrrrrro...o", ".o.o.oooooo.o.o.", "..o..........o..",
        "................", "................", "................", "................",
    ]
    rows["kepiting"] = (draw_pattern(c0, pal_c), draw_pattern(c1, pal_c))

    # 5. burung-laut (camar putih-biru Pantai Panjang)
    pal_g = {"o": O, "w": W, "g": (146, 174, 198, 255), "k": (238, 170, 56, 255), "e": (28, 24, 20, 255)}
    g0 = [
        "................", "................", "................", "......oooo......",
        ".....owwwwo.....", "....oweowwwok...", "....owwwwwwwo...", "..oooggggggwo...",
        ".ooowwgggggwo...", "...ooowwwwwo....", ".....oooooo.....", "......k..k......",
        ".....kk..kk.....", "................", "................", "................",
    ]
    g1 = [
        "................", "................", "....ooo.........", "...ogggooo......",
        "..oggggwwwo.....", "....oweowwwok...", "....owwwwwwwo...", "..ooowwwwwwwo...",
        ".ooowwwwwwwwo...", "...ooowwwwwo....", ".....oooooo.....", ".....k...k......",
        ".....kk..kk.....", "................", "................", "................",
    ]
    rows["burung-laut"] = (draw_pattern(g0, pal_g), draw_pattern(g1, pal_g))
    return rows


def main():
    frames_all = []
    meta = {}

    for name, rel in CC0_ROWS:
        path = os.path.join(SRC_CC0, rel)
        im = Image.open(path).convert("RGBA")
        # Normalize each 2-frame strip cleanly to 32x16
        f0 = im.crop((0, 0, min(16, im.width), min(16, im.height)))
        f1 = im.crop((min(16, im.width - 16), 0, min(32, im.width), min(16, im.height))) if im.width >= 32 else f0.copy()
        row_im = Image.new("RGBA", (32, 16), (0, 0, 0, 0))
        row_im.paste(f0, ((16 - f0.width) // 2, 16 - f0.height), f0)
        row_im.paste(f1, (16 + (16 - f1.width) // 2, 16 - f1.height), f1)
        idx = len(frames_all)
        frames_all.append(row_im)
        meta[name] = {"frameStart": idx * 2, "frames": 2, "y": idx * 16}

    for name, (f0, f1) in make_internal_rows().items():
        row_im = Image.new("RGBA", (32, 16), (0, 0, 0, 0))
        row_im.paste(f0, (0, 0), f0)
        row_im.paste(f1, (16, 0), f1)
        idx = len(frames_all)
        frames_all.append(row_im)
        meta[name] = {"frameStart": idx * 2, "frames": 2, "y": idx * 16}

    sheet = Image.new("RGBA", (32, len(frames_all) * 16), (0, 0, 0, 0))
    for i, r in enumerate(frames_all):
        sheet.paste(r, (0, i * 16), r)
    sheet.save(OUT_PNG, optimize=True)

    doc = {"ukuran": 16, "lebar": 32, "tinggi": sheet.height, "hewan": meta}
    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(doc, f, indent=2)
    print(f"[HEWAN] {len(frames_all)} jenis -> {sheet.size}, {os.path.getsize(OUT_PNG)} B")


if __name__ == "__main__":
    main()

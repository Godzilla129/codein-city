"""Rakit aset Rilis A CodeIn City secara deterministik (100% CC0 + Custom CodeIn City, 0% AI).

Menghasilkan:
- assets/audio/sfx.mp3, sfx.ogg, sfx.json (30 SFX sprite: 25 siap_pakai + 5 blip8 CC0)
- assets/sprites/ikon-ui.png, ikon-ui.json (20 ikon 16x16 strip horizontal)
- assets/sprites/orang_tambahan.png (64x672, 14 slot unik tanpa duplikat slot 5, outline #141b1b -> #38362f)
- assets/sprites/hewan.png, hewan.json (3 hewan CC0: kucing, kucing-hitam, anjing)
- assets/sprites/baliho/*.png (2 baliho 80x64)
- assets/sprites/lencana/*.png (4 badge 48x48)

Jalankan:
  %TEMP%\\na-venv\\Scripts\\python.exe tools\\rakit_aset.py
"""
from __future__ import annotations

import hashlib
import json
import math
import shutil
import struct
import subprocess
import tempfile
import wave
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(r"d:\Pribadi\SuperAI\riset\21-codein-city-game-hidup\_aset\codeinhub-assets")

OUTLINE = (59, 42, 32, 255)   # #3b2a20
CREAM = (253, 248, 238, 255)  # #fdf8ee
CLOUD_SHADE = (205, 214, 224, 255)  # #cdd6e0
SLATE = (132, 146, 166, 255)  # #8492a6
GOLD = (245, 196, 66, 255)    # #f5c442
GOLD_DARK = (230, 168, 58, 255)  # #e6a83a
AMBER = (233, 140, 48, 255)   # #e98c30
RED = (222, 74, 62, 255)      # #de4a3e
RED_DARK = (166, 52, 42, 255) # #a6342a
BLUE = (62, 142, 247, 255)    # #3e8ef7
CYAN = (86, 212, 232, 255)    # #56d4e8
TEAL = (66, 178, 128, 255)    # #42b280
TEAL_DARK = (42, 128, 92, 255)  # #2a805c
BROWN = (146, 98, 57, 255)    # #926239
TAN = (212, 164, 114, 255)    # #d4a472
SKIN = (255, 204, 151, 255)   # #ffcc97 (selaras orang.png)
HAIR = (85, 58, 42, 255)      # #553a2a


def _draw_grid(rows: list[str], palette: dict[str, tuple[int, int, int, int]]) -> Image.Image:
    h = len(rows)
    w = len(rows[0])
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = im.load()
    for y, line in enumerate(rows):
        if len(line) != w:
            raise ValueError(f"Row {y} length {len(line)} != {w}")
        for x, ch in enumerate(line):
            if ch != ".":
                px[x, y] = palette[ch]
    return im


def build_audio() -> dict:
    """Bangun audio sprite sfx.mp3, sfx.ogg, dan sfx.json (mono 44100 Hz, jeda 0.15s)."""
    sfx_src = SRC / "01_sfx_itchio_cc0"
    siap_dir = sfx_src / "siap_pakai"
    siap_files = sorted(siap_dir.glob("*.wav"))
    if len(siap_files) != 25:
        raise RuntimeError(f"Expected 25 WAVs in {siap_dir}, found {len(siap_files)}")

    clips: list[tuple[str, Path]] = [(p.stem, p) for p in siap_files]
    clips.extend([
        ("hadiah", sfx_src / "blip8_full_cc0" / "jingles" / "win_short.wav"),
        ("lencana", sfx_src / "blip8_full_cc0" / "character" / "treasure_reveal.wav"),
        ("kuis-benar", sfx_src / "blip8_full_cc0" / "ui" / "confirm_bright.wav"),
        ("apresiasi", sfx_src / "blip8_full_cc0" / "ui" / "blip_top_short.wav"),
        ("kabar-masuk", sfx_src / "blip8_full_cc0" / "alerts" / "notify_2.wav"),
    ])
    if len(clips) != 30:
        raise RuntimeError(f"Expected 30 audio clips, got {len(clips)}")

    sr = 44100
    gap_samples = round(0.15 * sr)
    gap_bytes = b"\x00\x00" * gap_samples

    # Normalisasi tiap klip ke target RMS -13 dBFS dengan batas puncak -1.0 dBFS
    target_rms = 10 ** (-13.0 / 20.0) * 32767.0
    max_peak = 10 ** (-1.0 / 20.0) * 32767.0

    pcm_chunks: list[bytes] = []
    spritemap: dict[str, dict] = {}
    cursor_samples = 0

    for idx, (name, wav_path) in enumerate(clips):
        if not wav_path.is_file():
            raise FileNotFoundError(wav_path)
        with wave.open(str(wav_path), "rb") as w:
            if w.getframerate() != sr or w.getsampwidth() != 2:
                raise RuntimeError(f"Unsupported format in {wav_path}: sr={w.getframerate()} sw={w.getsampwidth()}")
            ch = w.getnchannels()
            raw = w.readframes(w.getnframes())

        samples = list(struct.unpack("<" + "h" * (len(raw) // 2), raw))
        if ch == 2:
            samples = [(samples[i] + samples[i + 1]) // 2 for i in range(0, len(samples), 2)]
        elif ch != 1:
            raise RuntimeError(f"Unsupported channels {ch} in {wav_path}")

        n = len(samples)
        peak = max(abs(s) for s in samples) if n else 0
        rms = math.sqrt(sum(s * s for s in samples) / n) if n else 0
        if peak > 0 and rms > 0:
            gain = min(target_rms / rms, max_peak / peak)
            norm = [max(-32768, min(32767, int(round(s * gain)))) for s in samples]
        else:
            norm = samples

        start_s = round(cursor_samples / sr, 3)
        end_s = round((cursor_samples + n) / sr, 3)
        spritemap[name] = {"start": start_s, "end": end_s, "loop": False}

        pcm_chunks.append(struct.pack("<" + "h" * n, *norm))
        cursor_samples += n
        if idx < len(clips) - 1:
            pcm_chunks.append(gap_bytes)
            cursor_samples += gap_samples

    # Trailing silence kecil agar decode ujung tidak terpotong
    pcm_chunks.append(gap_bytes)

    out_dir = ROOT / "assets" / "audio"
    out_dir.mkdir(parents=True, exist_ok=True)
    mp3_path = out_dir / "sfx.mp3"
    ogg_path = out_dir / "sfx.ogg"
    json_path = out_dir / "sfx.json"

    with tempfile.TemporaryDirectory() as tmp:
        master_wav = Path(tmp) / "sfx_master.wav"
        with wave.open(str(master_wav), "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(sr)
            w.writeframes(b"".join(pcm_chunks))

        subprocess.run(
            [
                "ffmpeg", "-y", "-loglevel", "error",
                "-i", str(master_wav),
                "-ac", "1", "-ar", str(sr),
                "-codec:a", "libmp3lame", "-b:a", "96k",
                str(mp3_path),
            ],
            check=True,
        )
        subprocess.run(
            [
                "ffmpeg", "-y", "-loglevel", "error",
                "-i", str(master_wav),
                "-ac", "1", "-ar", str(sr),
                "-codec:a", "libvorbis", "-q:a", "4",
                str(ogg_path),
            ],
            check=True,
        )

    manifest = {
        "resources": ["assets/audio/sfx.ogg", "assets/audio/sfx.mp3"],
        "spritemap": spritemap,
    }
    json_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")

    return {
        "clips": len(spritemap),
        "mp3_bytes": mp3_path.stat().st_size,
        "ogg_bytes": ogg_path.stat().st_size,
        "duration_s": round(cursor_samples / sr, 3),
    }


def _recolor_1bit(im: Image.Image, outline=OUTLINE, fill=GOLD) -> Image.Image:
    im = im.convert("RGBA")
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    px_in = im.load()
    px_out = out.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px_in[x, y]
            if a < 128:
                continue
            px_out[x, y] = outline if (r + g + b) < 384 else fill
    return out


def _make_gerimis(custom_dir: Path) -> Image.Image:
    base = Image.open(custom_dir / "cuaca-cerah-berawan.png").convert("RGBA")
    im = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    # Geser awan+matahari naik 1px (baris 0..12 -> 0..11, pangkas kosong atas)
    crop = base.crop((0, 1, 16, 13))
    im.paste(crop, (0, 0), crop)
    px = im.load()
    # Tambah 3 tetes gerimis halus di baris 12..15
    drops = [
        (5, 13, BLUE), (5, 14, CYAN),
        (9, 12, BLUE), (9, 13, CYAN),
        (12, 13, BLUE), (12, 14, CYAN),
    ]
    for x, y, col in drops:
        px[x, y] = col
    return im


def _make_kabut() -> Image.Image:
    return _draw_grid(
        [
            "................",
            "................",
            "..##########....",
            ".#WWWWWWWWWW#...",
            "..##########....",
            ".....##########.",
            "....#CCCCCCCCCC#",
            ".....##########.",
            ".###########....",
            "#WWWWWWWWWWW#...",
            ".###########....",
            "....###########.",
            "...#CCCCCCCCCCC#",
            "....###########.",
            "................",
            "................",
        ],
        {"#": OUTLINE, "W": CREAM, "C": CLOUD_SHADE},
    )


def _make_musik(asli_dir: Path) -> Image.Image:
    raw = Image.open(asli_dir / "1bit-musik.png")
    return _recolor_1bit(raw, outline=OUTLINE, fill=GOLD)


def _make_musik_mati(asli_dir: Path) -> Image.Image:
    raw = Image.open(asli_dir / "1bit-musik.png")
    im = _recolor_1bit(raw, outline=SLATE, fill=CLOUD_SHADE)
    px = im.load()
    # Garis silang diagonal merah bertepi cokelat tua
    for i in range(2, 14):
        if i + 1 < 16:
            px[i, i + 1] = OUTLINE
        if i - 1 >= 0:
            px[i, i - 1] = OUTLINE
        px[i, i] = RED
    return im


def _make_tas() -> Image.Image:
    return _draw_grid(
        [
            ".....######.....",
            "....#BBBBBB#....",
            "....#B####B#....",
            "..############..",
            ".#TTTTTTTTTTTT#.",
            ".#TTTTTTTTTTTT#.",
            ".#TTTTGGGGTTTT#.",
            ".#BBBBGGGGBBBB#.",
            ".#BBBBBBBBBBBB#.",
            ".#BBTTTTTTTTBB#.",
            ".#BBTTTTTTTTBB#.",
            ".#BBTTTTTTTTBB#.",
            ".#BBBBBBBBBBBB#.",
            "..############..",
            "................",
            "................",
        ],
        {"#": OUTLINE, "B": BROWN, "T": TAN, "G": GOLD},
    )


def _make_profil() -> Image.Image:
    return _draw_grid(
        [
            ".....######.....",
            "....#HHHHHH#....",
            "...#HHHHHHHH#...",
            "...#HHSSSSHH#...",
            "...#HSSSSSSH#...",
            "...#HSHSSHSH#...",
            "...#HSSSSSSH#...",
            "....#SSSSSS#....",
            ".....######.....",
            "...##TTTTTT##...",
            "..#TTTTTTTTTT#..",
            "..#TTDDDDDDTT#..",
            "..#TTDDDDDDTT#..",
            "..#TTTTTTTTTT#..",
            "...##########...",
            "................",
        ],
        {"#": OUTLINE, "H": HAIR, "S": SKIN, "T": TEAL, "D": TEAL_DARK},
    )


def _make_koin() -> Image.Image:
    return _draw_grid(
        [
            ".....######.....",
            "...##GGGGGG##...",
            "..#GGWWGGGGAA#..",
            ".#GGWGGGGGGGAA#.",
            ".#GGGG####GGAA#.",
            ".#GGG#WWWW#GAA#.",
            ".#GGG#WGGW#GAA#.",
            ".#GGG#WGGW#GAA#.",
            ".#GGG#WGGW#GAA#.",
            ".#GGG#WWWW#GAA#.",
            ".#GGGG####GGAA#.",
            ".#GGAAAAAAAAA#..",
            "..#GAAAAAAAA#...",
            "...##AAAAAA##...",
            ".....######.....",
            "................",
        ],
        {"#": OUTLINE, "G": GOLD, "W": CREAM, "A": AMBER},
    )


def _make_chat() -> Image.Image:
    return _draw_grid(
        [
            "................",
            "..############..",
            ".#WWWWWWWWWWWW#.",
            ".#WWWWWWWWWWWW#.",
            ".#WWWWWWWWWWWW#.",
            ".#WW##W##W##WW#.",
            ".#WW##W##W##WW#.",
            ".#WWWWWWWWWWWW#.",
            ".#CCCCCCCCCCCC#.",
            "..###CC########.",
            "....#C#.........",
            "....##..........",
            "...#............",
            "................",
            "................",
            "................",
        ],
        {"#": OUTLINE, "W": CREAM, "C": CLOUD_SHADE},
    )


def build_ikon_ui() -> dict:
    """Bangun atlas horizontal 16x16 assets/sprites/ikon-ui.png dan ikon-ui.json."""
    ikon_src = SRC / "02_ikon_ui_dan_cuaca_16x16"
    custom_dir = ikon_src / "custom_warna_codein"
    asli_dir = ikon_src / "asli_itchio_cc0"

    ordered: list[tuple[str, Image.Image]] = []
    for name in [
        "cuaca-cerah",
        "cuaca-cerah-berawan",
        "cuaca-berawan",
        "cuaca-hujan",
        "cuaca-badai",
        "cuaca-malam",
    ]:
        ordered.append((name, Image.open(custom_dir / f"{name}.png").convert("RGBA")))

    ordered.append(("cuaca-gerimis", _make_gerimis(custom_dir)))
    ordered.append(("cuaca-kabut", _make_kabut()))

    for name in [
        "ikon-folder",
        "ikon-investasi",
        "ikon-kopi",
        "ikon-proyek",
        "ikon-tempat",
        "ikon-undo",
    ]:
        ordered.append((name, Image.open(custom_dir / f"{name}.png").convert("RGBA")))

    ordered.extend([
        ("ikon-musik", _make_musik(asli_dir)),
        ("ikon-musik-mati", _make_musik_mati(asli_dir)),
        ("ikon-tas", _make_tas()),
        ("ikon-profil", _make_profil()),
        ("ikon-koin", _make_koin()),
        ("ikon-chat", _make_chat()),
    ])

    size = 16
    width = size * len(ordered)
    strip = Image.new("RGBA", (width, size), (0, 0, 0, 0))
    ikon_map: dict[str, dict[str, int]] = {}

    for i, (name, tile) in enumerate(ordered):
        if tile.size != (size, size):
            tile = tile.resize((size, size), Image.NEAREST)
        x = i * size
        strip.paste(tile, (x, 0))
        ikon_map[name] = {"x": x, "y": 0}

    out_dir = ROOT / "assets" / "sprites"
    out_dir.mkdir(parents=True, exist_ok=True)
    png_path = out_dir / "ikon-ui.png"
    json_path = out_dir / "ikon-ui.json"
    strip.save(png_path, "PNG")

    manifest = {
        "ukuran": size,
        "lebar": width,
        "tinggi": size,
        "ikon": ikon_map,
    }
    json_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")

    return {"count": len(ordered), "size": strip.size}


def build_orang_tambahan() -> dict:
    """Bangun assets/sprites/orang_tambahan.png (64x672, hapus slot 5 duplikat, #141b1b -> #38362f)."""
    src_path = SRC / "05_karakter_npc_dan_hewan_16x16" / "orang_tambahan_codein_64x720.png"
    src = Image.open(src_path).convert("RGBA")
    if src.size != (64, 720):
        raise RuntimeError(f"Expected 64x720, got {src.size}")

    slots = [src.crop((0, i * 48, 64, (i + 1) * 48)) for i in range(15)]
    h4 = hashlib.md5(slots[4].tobytes()).hexdigest()
    h5 = hashlib.md5(slots[5].tobytes()).hexdigest()
    if h4 != h5:
        raise RuntimeError(f"Expected slot 4 & 5 identical, got {h4} vs {h5}")

    kept = slots[:5] + slots[6:]  # 14 slot unik
    out = Image.new("RGBA", (64, 48 * len(kept)), (0, 0, 0, 0))
    for i, s in enumerate(kept):
        out.paste(s, (0, i * 48))

    px = out.load()
    recolored = 0
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a > 0 and (r, g, b) == (20, 27, 27):
                px[x, y] = (56, 54, 47, a)
                recolored += 1

    if recolored == 0:
        raise RuntimeError("No #141b1b pixels were recolored")

    out_path = ROOT / "assets" / "sprites" / "orang_tambahan.png"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out.save(out_path, "PNG")
    return {"size": out.size, "slots": len(kept), "recolored_pixels": recolored}


def build_hewan() -> dict:
    """Bangun assets/sprites/hewan.png (32x48) & hewan.json dari 3 hewan CC0 bersih 32x16."""
    hewan_dir = SRC / "05_karakter_npc_dan_hewan_16x16" / "hewan_kota_cc0"
    specs = [
        ("kucing", hewan_dir / "Cat" / "SpriteSheet.png", 0, 0),
        ("kucing-hitam", hewan_dir / "CatBlack" / "SpriteSheet.png", 2, 16),
        ("anjing", hewan_dir / "Dog" / "SpriteSheet.png", 4, 32),
    ]

    sheet = Image.new("RGBA", (32, 48), (0, 0, 0, 0))
    meta: dict[str, dict[str, int]] = {}
    for name, path, frame_start, y in specs:
        im = Image.open(path).convert("RGBA")
        if im.size != (32, 16):
            raise RuntimeError(f"Expected 32x16 for {path}, got {im.size}")
        sheet.paste(im, (0, y))
        meta[name] = {"frameStart": frame_start, "frames": 2, "y": y}

    out_dir = ROOT / "assets" / "sprites"
    png_path = out_dir / "hewan.png"
    json_path = out_dir / "hewan.json"
    sheet.save(png_path, "PNG")

    manifest = {
        "ukuran": 16,
        "lebar": 32,
        "tinggi": 48,
        "hewan": meta,
    }
    json_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    return {"size": sheet.size, "animals": list(meta.keys())}


def copy_custom_assets() -> dict:
    """Salin 2 baliho (80x64) & 4 lencana (48x48) custom CodeIn City."""
    custom_dir = SRC / "06_custom_codein_city"
    baliho_dst = ROOT / "assets" / "sprites" / "baliho"
    lencana_dst = ROOT / "assets" / "sprites" / "lencana"
    baliho_dst.mkdir(parents=True, exist_ok=True)
    lencana_dst.mkdir(parents=True, exist_ok=True)

    copied_baliho = []
    for name in ["baliho-codein-komunitas.png", "baliho-kirim-proyek.png"]:
        src_p = custom_dir / "baliho" / name
        dst_p = baliho_dst / name
        shutil.copy2(src_p, dst_p)
        im = Image.open(dst_p)
        if im.size != (80, 64):
            raise RuntimeError(f"Expected 80x64 for {dst_p}, got {im.size}")
        copied_baliho.append((name, im.size))

    copied_lencana = []
    for name in ["badge-investasi.png", "badge-news.png", "badge-proyek.png", "badge-sharing.png"]:
        src_p = custom_dir / "kenali_codein_badges" / name
        dst_p = lencana_dst / name
        shutil.copy2(src_p, dst_p)
        im = Image.open(dst_p)
        if im.size != (48, 48):
            raise RuntimeError(f"Expected 48x48 for {dst_p}, got {im.size}")
        copied_lencana.append((name, im.size))

    return {"baliho": copied_baliho, "lencana": copied_lencana}


def main() -> None:
    audio_info = build_audio()
    ikon_info = build_ikon_ui()
    orang_info = build_orang_tambahan()
    hewan_info = build_hewan()
    custom_info = copy_custom_assets()

    summary = {
        "audio": audio_info,
        "ikon_ui": ikon_info,
        "orang_tambahan": orang_info,
        "hewan": hewan_info,
        "custom": custom_info,
    }
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()

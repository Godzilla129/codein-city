#!/usr/bin/env python3
"""Ekstraktor sprite piksel-eksak untuk pipeline Dunia v4 (Misi 25).
Menangkap koordinat & masker alfa aktual setiap pohon, semak, bangunan, kandang,
sumur, papan, lampu, sepeda, delman, dan properti dari skrip mockup v4 di memori
TANPA mengubah satu bit pun skrip mockup maupun file *-polos.png.
"""
import math
import os
import sys
from PIL import Image, ImageDraw

TOOLS_V4_DIR = r"d:\Pribadi\SuperAI\riset\23b-rombak-peta\tools"
TILE_PX = 16

TREE_GEDS = {
    "beringin", "rumpun", "pohon-a", "pohon-b", "pohon-kecil",
    "pohon-gugur-a", "pohon-gugur-b", "rumpun-gugur", "palem",
}
BLDG_GEDS = {
    "gedung-aetheria", "menara-jam", "gedung-galeri", "gedung-markas",
    "warkop", "gedung-news", "rumah-proyek", "galeri-komunitas",
    "galeri-investasi", "gedung-toko",
}
STALL_GEDS = {
    "lapak-sayur", "lapak-buah", "lapak-kue", "lapak-ikan",
    "lapak-rempah", "lapak-kelapa", "lapak-bunga", "gerobak",
}
VEHICLE_GEDS = {"mobil-delman-kanan", "mobil-sepeda-kanan", "mobil-sepeda-kiri"}


def _tag(im, tag):
    if isinstance(im, Image.Image):
        im.info["_tag"] = tag
    return im


def center_top_y(sp, band=14):
    """Baris Y teratas (dalam sprite) yang memiliki piksel padat dekat sumbu tengah atap."""
    w, h = sp.size
    px = sp.load()
    cx = w // 2
    for y in range(h):
        if any(px[min(w - 1, max(0, cx + dx)), y][3] > 128 for dx in range(-band, band + 1)):
            return y
    return 0


def solid_roof_y(sp, frac=0.25):
    w, h = sp.size
    px = sp.load()
    for y in range(h):
        cnt = sum(1 for x in range(w) if px[x, y][3] > 128)
        if cnt >= w * frac:
            return y
    return 0


def capture_area_sprites(area):
    """Jalankan generator mockup v4 di memori sambil mencatat setiap blit(cv, sp, x, y)."""
    if TOOLS_V4_DIR not in sys.path:
        sys.path.insert(0, TOOLS_V4_DIR)
    import buat_mockup_v3 as v3
    import buat_pusat_kota_v4 as pk4
    import buat_hutan_v4 as ht4
    import buat_pantai_v4 as pt4
    import buat_desa_warga_v4 as dw4

    captured = []
    origs = []

    def wrap(mod, attr, fn):
        if hasattr(mod, attr):
            orig = getattr(mod, attr)
            origs.append((mod, attr, orig))
            setattr(mod, attr, fn(orig))

    def make_ged_wrap(orig):
        def _w(name):
            im = orig(name)
            if name in TREE_GEDS:
                tag = f"tree:{name}"
            elif name in BLDG_GEDS:
                tag = f"bldg:{name}"
            elif name in STALL_GEDS:
                tag = f"stall:{name}"
            elif name in VEHICLE_GEDS:
                tag = f"vehicle:{name}"
            elif name == "sumur":
                tag = "well"
            elif name == "pos-ronda":
                tag = "pos-ronda"
            elif name == "gerbang-perumahan":
                tag = "arch"
            elif name == "kolam":
                tag = "pond"
            elif name == "meja-bundar":
                tag = "table"
            elif name.startswith("bendera"):
                tag = "flag"
            elif name == "net-badminton":
                tag = "net"
            else:
                tag = f"ged:{name}"
            return _tag(im, tag)
        return _w

    for mod in (v3, pk4, ht4, pt4, dw4):
        wrap(mod, "ged", make_ged_wrap)

    def make_zt_wrap(orig):
        def _w(sheet, cx, cy, cw=1, ch=1):
            im = orig(sheet, cx, cy, cw, ch)
            if (cx, cy, cw, ch) == (22, 9, 3, 3):
                tag = "fountain"
            elif (cx, cy, cw, ch) == (28, 4, 3, 1):
                tag = "bench"
            elif (cx, cy, cw, ch) == (6, 0, 5, 5):
                tag = "bldg:cabin"
            elif (cx, cy, cw, ch) == (31, 4, 2, 2):
                tag = "stump_prop"
            elif (cx, cy, cw, ch) == (30, 0, 2, 2):
                tag = "crate"
            else:
                tag = f"zt:{cx}_{cy}_{cw}_{ch}"
            return _tag(im, tag)
        return _w

    for mod in (v3, pk4, ht4, pt4, dw4):
        wrap(mod, "zt", make_zt_wrap)

    def prop_wrap(orig):
        def _w(sp, *a, **kw):
            t = sp.info.get("_tag") if isinstance(sp, Image.Image) else None
            res = orig(sp, *a, **kw)
            if t and isinstance(res, Image.Image):
                res.info["_tag"] = t
            return res
        return _w

    for mod, attr in [
        (pk4, "add_ground_shadow"),
        (v3, "add_solar_panel"),
        (pk4, "tint_foliage"),
        (ht4, "tint_rainforest"),
        (pk4, "add_clock_hands"),
    ]:
        wrap(mod, attr, prop_wrap)

    factories = [
        (v3, "pine_tree_16", "tree:pine"),
        (v3, "sakura_tree", "tree:sakura"),
        (v3, "palm_tree_16", "tree:palm"),
        (v3, "build_game_center_16", "bldg:game-center"),
        (v3, "build_toko_alat_16", "bldg:toko-alat"),
        (v3, "coop_16", "coop"),
        (v3, "shipping_bin_16", "shipping_bin"),
        (v3, "smart_billboard_16", "billboard"),
        (v3, "solar_lamp_16", "lamp"),
        (v3, "weather_sensor_16", "sensor"),
        (v3, "waterwheel_16", "waterwheel"),
        (v3, "boat_16", "boat"),
        (v3, "laptop_table_16", "table"),
        (v3, "citizen", "citizen"),
        (v3, "cc0_animal", "animal"),
        (v3, "city_pet", "animal"),
        (v3, "kancil_16", "animal"),
        (pk4, "bush_16", "bush"),
        (pk4, "mossy_rock_16", "rock"),
        (pk4, "fallen_log_16", "log"),
        (pk4, "mushroom_clump_16", "mushroom"),
        (pk4, "reeds_16", "reeds"),
        (ht4, "big_canopy_tree", "tree:big"),
        (ht4, "bamboo_clump_16", "tree:bamboo"),
        (ht4, "giant_ancient_beringin", "tree:giant_beringin"),
        (ht4, "fern_16", "fern"),
        (ht4, "mine_tunnel_16", "bldg:mine"),
        (ht4, "ore_cart_16", "crate"),
        (ht4, "explorer_tent_16", "tent"),
        (ht4, "campfire_16", "campfire"),
        (ht4, "relay_tower_16", "tower"),
        (ht4, "wood_signpost_16", "signpost"),
        (ht4, "glow_mushroom_16", "mushroom"),
        (ht4, "wood_bundle_16", "wood_bundle"),
        (ht4, "berry_bush_16", "bush"),
        (ht4, "herb_tuft_16", "herb"),
        (ht4, "butterfly_16", "butterfly"),
        (ht4, "rafflesia_bud_16", "flower"),
        (ht4, "telescope_16", "telescope"),
        (pt4, "cemara_laut_16", "tree:cemara"),
        (pt4, "lighthouse_16", "bldg:lighthouse"),
        (pt4, "shop_umpan_16", "bldg:toko-umpan"),
        (pt4, "shop_pancing_16", "bldg:toko-pancing"),
        (pt4, "hall_tpi_joran_16", "bldg:toko-tpi"),
        (pt4, "beach_umbrella_16", "umbrella"),
        (pt4, "net_drying_rack_16", "rack"),
        (pt4, "fish_drying_table_16", "drying_table"),
        (pt4, "barrel_bait_cluster_16", "crate"),
        (pt4, "sea_rock_16", "rock"),
        (pt4, "pier_pergola_16", "pergola"),
        (pt4, "jukung_outrigger_16", "boat"),
        (pt4, "fishing_trawler_16", "boat"),
        (pt4, "seagull_16", "bird"),
        (pt4, "starfish_16", "starfish"),
        (dw4, "pendopo_balai_desa_16", "bldg:balai"),
        (dw4, "village_shop_16", "bldg:village_shop"),
        (dw4, "wooden_barn_16", "bldg:barn"),
        (dw4, "make_house_variant", "bldg:house"),
        (dw4, "scarecrow_16", "scarecrow"),
        (dw4, "hay_bale_16", "hay"),
        (dw4, "mailbox_16", "mailbox"),
        (dw4, "soccer_goal_16", "goal"),
        (dw4, "soccer_ball_16", "ball"),
        (dw4, "bleacher_bench_16", "bleacher"),
    ]
    for mod, attr, tname in factories:
        def _mf(orig, tn=tname):
            def _w(*a, **kw):
                return _tag(orig(*a, **kw), tn)
            return _w
        wrap(mod, attr, _mf)

    def make_blit_wrap(orig):
        def _w(cv, sp, x, y):
            tag = sp.info.get("_tag", f"unknown:{sp.width}x{sp.height}")
            # Simpan salinan ringkas sprite (atau referensi karena cache tak diubah)
            captured.append((tag, int(x), int(y), sp.width, sp.height, sp.copy()))
            return orig(cv, sp, x, y)
        return _w

    for mod in (v3, pk4, ht4, pt4, dw4):
        wrap(mod, "blit", make_blit_wrap)

    try:
        if area == "kota":
            pk4.render_pusat_kota_v4(night=False, with_labels=False)
        elif area == "hutan":
            ht4.render_hutan_v4(night=False, with_labels=False)
        elif area == "pantai":
            pt4.render_pantai_v4(night=False, with_labels=False)
        elif area == "perumahan":
            dw4.render_desa_v4(night=False, with_labels=False)
    finally:
        for mod, attr, orig in reversed(origs):
            setattr(mod, attr, orig)

    return captured


def _rects_overlap(a, b, pad=0):
    return (
        a[0] < b[2] + pad and a[2] > b[0] - pad
        and a[1] < b[3] + pad and a[3] > b[1] - pad
    )


def _tile_fully_blocked(rect, tw, th, tabrakan):
    tx0 = max(0, int(rect[0] // TILE_PX))
    ty0 = max(0, int(rect[1] // TILE_PX))
    tx1 = min(tw - 1, int(max(rect[0], rect[2] - 1) // TILE_PX))
    ty1 = min(th - 1, int(max(rect[1], rect[3] - 1) // TILE_PX))
    for ty in range(ty0, ty1 + 1):
        for tx in range(tx0, tx1 + 1):
            if tabrakan[ty * tw + tx] == 0:
                return False
    return True


def _paste_sprite_top_alpha(mask_im, sp, x, y, cut_from_bottom, min_alpha=128):
    """Tempel piksel tak-transparan bagian atas sprite (local_y < sp.height - cut_from_bottom) ke masker `atas`."""
    h_top = max(0, min(sp.height, int(sp.height - cut_from_bottom)))
    if h_top <= 0:
        return None
    top_crop = sp.crop((0, 0, sp.width, h_top))
    a = top_crop.getchannel("A").point(lambda v: 255 if v >= min_alpha else 0)
    bb = a.getbbox()
    if bb is None:
        return None
    # OR-composite ke mask_im (255 = masuk layer atas)
    mask_im.paste(255, (int(x), int(y)), a)
    return (int(x + bb[0]), int(y + bb[1]), int(x + bb[2]), int(y + bb[3]))


def build_masks_and_props(
    area, W, H, tw, th, tabrakan, captured,
    existing_padat_rects, protected_rects, exclude_atas_rects=(),
    extra_atas_rects=(),
):
    """Dari sprite tertangkap, bangun:
    1. `atas_mask` (L, WxH): piksel kanopi pohon, atap bangunan, kandang, sumur, papan, lampu, gapura.
    2. `kanopi_rects`: daftar [x, y, w, h] zona kanopi pohon yang dapat dicapai pemain (untuk alpha ~0.52).
    3. `prop_padat`: daftar (nama, x, y, w, h) kotak collision pangkal batang pohon, semak, batu, kayu, lampu, dll.
    4. `tree_trunks`: daftar (cx, cy) semua batang pohon untuk audit uji_jalan.py.
    """
    atas_mask = Image.new("L", (W, H), 0)
    md = ImageDraw.Draw(atas_mask)
    kanopi_rects = []
    prop_padat = []
    tree_trunks = []

    def can_place_padat(r, longgar=False):
        if r[2] <= r[0] + 2 or r[3] <= r[1] + 2:
            return False
        if r[0] < 0 or r[1] < 0 or r[2] > W or r[3] > H:
            return False
        if _tile_fully_blocked(r, tw, th, tabrakan):
            return False
        for pr in protected_rects:
            if not _rects_overlap(r, pr, pad=1):
                continue
            if not longgar:
                return False
            # Mode longgar (papan, lapak, pos, tenda: benda besar yang WAJIB padat): boleh menyentuh zona lindung
            # asalkan tidak menelan titik tengahnya dan tidak menutup > 45% luasnya (pintu/titik tetap terjangkau).
            cx, cy = (pr[0] + pr[2]) / 2, (pr[1] + pr[3]) / 2
            if r[0] <= cx <= r[2] and r[1] <= cy <= r[3]:
                return False
            ov = max(0, min(r[2], pr[2]) - max(r[0], pr[0])) * max(0, min(r[3], pr[3]) - max(r[1], pr[1]))
            if ov > 0.45 * max(1, (pr[2] - pr[0]) * (pr[3] - pr[1])):
                return False
        for er in existing_padat_rects:
            # Skip kalau sudah tertutup penuh oleh padat bangunan eksisting
            if r[0] >= er[0] - 2 and r[1] >= er[1] - 2 and r[2] <= er[2] + 2 and r[3] <= er[3] + 2:
                return False
        return True

    def in_excluded_atas(x, y, w, h):
        r = (x, y, x + w, y + h)
        return any(_rects_overlap(r, er, pad=0) for er in exclude_atas_rects)

    for tag, x, y, w, h, sp in captured:
        cat = tag.split(":")[0]
        sub = tag.split(":", 1)[1] if ":" in tag else ""

        # Jangan potong piksel dari area dynamic farm Blok Utara/Selatan
        if in_excluded_atas(x, y, w, h):
            continue
        # Sprite kosong (warga/hewan/kendaraan yang kini digerakkan game, lihat v3.DUNIA_HIDUP) tidak boleh
        # meninggalkan kotak padat tak terlihat di tengah jalan.
        if sp is not None and sp.getbbox() is None:
            continue

        if cat == "tree":
            # Potong kanopi >= 16 px di atas dasar sprite agar pemain di DEPAN pohon tak ikut tertutup,
            # sedangkan pemain di BELAKANG batang (y <= bottom - 15) tertutup penuh oleh kanopi!
            cut_bot = 16 if h >= 32 else max(10, int(h * 0.42))
            if sub == "giant_beringin":
                cut_bot = 28
            elif sub in ("palm", "palem"):
                cut_bot = max(20, int(h * 0.48))
            elif sub == "kecil":
                cut_bot = max(12, int(h * 0.44))

            kbox = _paste_sprite_top_alpha(atas_mask, sp, x, y, cut_bot)
            # Hitbox batang ~1 tile di pangkal pohon
            cx = x + w // 2
            if sub == "giant_beringin":
                tr = (cx - 22, y + h - 30, cx + 22, y + h - 4)
            elif sub in ("beringin", "big", "rumpun", "rumpun-gugur"):
                tr = (cx - 8, y + h - 13, cx + 8, y + h - 3)
            elif sub in ("palm", "palem", "bamboo", "kecil"):
                tr = (cx - 5, y + h - 12, cx + 5, y + h - 3)
            else:
                tr = (cx - 6, y + h - 13, cx + 6, y + h - 3)
            tree_trunks.append((cx, (tr[1] + tr[3]) // 2))

            if can_place_padat(tr):
                prop_padat.append((f"padat-pohon-{sub or 'x'}", tr[0], tr[1], tr[2] - tr[0], tr[3] - tr[1]))
            # Simpan zona kanopi untuk efek semi-transparan ONLY jika berada di dekat area walkable
            if kbox is not None:
                near_box = (kbox[0] - 16, kbox[1] - 16, kbox[2] + 16, kbox[3] + 16)
                if not _tile_fully_blocked(near_box, tw, th, tabrakan):
                    kanopi_rects.append([kbox[0], kbox[1], kbox[2] - kbox[0], kbox[3] - kbox[1]])

        elif cat == "bldg":
            # Atap piksel-eksak gedung -> layer `atas` (tanpa piksel rumput transparan di sekitar antena!)
            if sub == "lighthouse":
                cut_bot = 36
            elif sub == "mine":
                cut_bot = 34
            elif sub == "gedung-news":
                # gedung-news h=130 (roof starts ~y+40, wall bottom ~y+128 -> atas mencakup antena+atap atas y..y+56)
                cut_bot = h - 56
            else:
                roof_cut = min(40, int(h * 0.40))
                cut_bot = max(24, h - roof_cut)
            # (Des 2026) Atap/`atas` harus turun sampai tepi atas kotak padat bangunan (+3 px). Kalau ada celah,
            # karakter yang berdiri tepat di belakang dinding tampil "menempel" di papan nama/dinding.
            for er in existing_padat_rects:
                ov = min(x + w, er[2]) - max(x, er[0])
                if ov >= min(24, w // 3) and y < er[1] < y + h - 6:
                    cut_bot = min(cut_bot, max(6, (y + h) - (er[1] + 3)))
            _paste_sprite_top_alpha(atas_mask, sp, x, y, cut_bot)

        elif cat == "arch":
            # Ambang atas gerbang masuk `atas` agar pemain berjalan di bawah lengkungan
            _paste_sprite_top_alpha(atas_mask, sp, x, y, max(20, int(h * 0.36)))

        elif cat == "pergola":
            _paste_sprite_top_alpha(atas_mask, sp, x, y, max(16, int(h * 0.30)))

        elif cat == "coop":
            # B6 + B7: Kandang ayam/rumah anjing -> padat di badan bawah, atap segitiga di `atas`!
            r = (x + 3, y + 4, x + w - 3, y + h - 2)
            if can_place_padat(r, longgar=True):
                prop_padat.append(("padat-kandang", r[0], r[1], r[2] - r[0], r[3] - r[1]))
            _paste_sprite_top_alpha(atas_mask, sp, x, y, max(12, h - 16))

        elif cat == "well":
            r = (x + 4, y + h - 16, x + w - 4, y + h - 2)
            if can_place_padat(r):
                prop_padat.append(("padat-sumur", r[0], r[1], r[2] - r[0], r[3] - r[1]))
            _paste_sprite_top_alpha(atas_mask, sp, x, y, 16)

        elif cat == "pos-ronda":
            r = (x + 5, y + max(4, h - 40), x + w - 5, y + h - 3)
            if can_place_padat(r, longgar=True):
                prop_padat.append(("padat-pos", r[0], r[1], r[2] - r[0], r[3] - r[1]))
            _paste_sprite_top_alpha(atas_mask, sp, x, y, 22)

        elif cat == "billboard":
            r = (x + 4, y + max(4, h - 30), x + w - 4, y + h - 2)
            if can_place_padat(r, longgar=True):
                prop_padat.append(("padat-papan", r[0], r[1], r[2] - r[0], r[3] - r[1]))
            _paste_sprite_top_alpha(atas_mask, sp, x, y, 14)

        elif cat == "lamp":
            r = (x + 3, y + h - 9, x + w - 3, y + h - 2)
            if can_place_padat(r):
                prop_padat.append(("padat-lampu", r[0], r[1], r[2] - r[0], r[3] - r[1]))
            _paste_sprite_top_alpha(atas_mask, sp, x, y, 10)

        elif cat == "signpost":
            r = (x + 3, y + h - 10, x + w - 3, y + h - 2)
            if can_place_padat(r):
                prop_padat.append(("padat-petunjuk", r[0], r[1], r[2] - r[0], r[3] - r[1]))
            _paste_sprite_top_alpha(atas_mask, sp, x, y, 10)

        elif cat == "scarecrow":
            r = (x + 4, y + h - 10, x + w - 4, y + h - 2)
            if can_place_padat(r):
                prop_padat.append(("padat-sawah", r[0], r[1], r[2] - r[0], r[3] - r[1]))
            _paste_sprite_top_alpha(atas_mask, sp, x, y, 12)

        elif cat == "umbrella":
            r = (x + w // 2 - 4, y + h - 10, x + w // 2 + 4, y + h - 2)
            if can_place_padat(r):
                prop_padat.append(("padat-payung", r[0], r[1], r[2] - r[0], r[3] - r[1]))
            _paste_sprite_top_alpha(atas_mask, sp, x, y, 12)

        elif cat == "tent":
            r = (x + 4, y + max(4, h - 38), x + w - 4, y + h - 3)
            if can_place_padat(r, longgar=True):
                prop_padat.append(("padat-tenda", r[0], r[1], r[2] - r[0], r[3] - r[1]))
            _paste_sprite_top_alpha(atas_mask, sp, x, y, 20)

        elif cat == "tower":
            _paste_sprite_top_alpha(atas_mask, sp, x, y, 28)

        elif cat == "stall":
            # (Des 2026) seluruh tapak lapak padat: tidak ada yang bisa berdiri di BELAKANG atap lapak (tampil setengah badan)
            r = (x + 3, y + 4, x + w - 3, y + h - 3)
            if can_place_padat(r, longgar=True):
                prop_padat.append((f"padat-{sub or 'lapak'}", r[0], r[1], r[2] - r[0], r[3] - r[1]))
            _paste_sprite_top_alpha(atas_mask, sp, x, y, 20)

        elif cat == "vehicle":
            # Delman & sepeda: collision ketat di bodi/roda bawah
            r = (x + 3, y + h - 14, x + w - 3, y + h - 2)
            if can_place_padat(r):
                prop_padat.append((f"padat-{sub}", r[0], r[1], r[2] - r[0], r[3] - r[1]))

        elif cat in ("bush", "rock", "log", "bench", "crate", "stump_prop", "shipping_bin",
                     "sensor", "hay", "bleacher", "rack", "drying_table", "campfire",
                     "table", "telescope", "mailbox", "wood_bundle"):
            if cat == "bush":
                r = (x + 3, y + h - 10, x + w - 3, y + h - 2)
            elif cat == "log":
                r = (x + 2, y + h - 10, x + w - 2, y + h - 2)
            elif cat == "rock":
                r = (x + 2, y + h - 11, x + w - 2, y + h - 2)
            elif cat == "bench":
                r = (x + 2, y + 3, x + w - 2, y + h - 1)
            elif cat == "bleacher":
                r = (x + 2, y + 6, x + w - 2, y + h - 2)
            elif cat in ("mailbox", "sensor", "telescope"):
                r = (x + 2, y + h - 9, x + w - 2, y + h - 1)
            else:
                r = (x + 2, y + h - 12, x + w - 2, y + h - 2)
            # bangku/peti/meja di dermaga & plaza dulu dilewati begitu saja karena menyentuh zona lindung dek kayu
            if can_place_padat(r, longgar=cat not in ("bush", "rock", "log", "stump_prop")):
                prop_padat.append((f"padat-{cat}", r[0], r[1], r[2] - r[0], r[3] - r[1]))

        elif cat == "goal":
            # Tiang belakang gawang saja supaya bola/lapangan tengah tetap lega
            r = (x + 2, y + 6, x + w - 2, y + h - 6)
            if can_place_padat(r):
                prop_padat.append(("padat-gawang", r[0], r[1], r[2] - r[0], r[3] - r[1]))

    for rx0, ry0, rx1, ry1 in extra_atas_rects:
        md.rectangle([max(0, int(rx0)), max(0, int(ry0)), min(W - 1, int(rx1)), min(H - 1, int(ry1))], fill=255)

    # Pastikan tidak ada piksel atas yang menutupi kotak pengecualian (mis. area ladang dinamis)
    for ex0, ey0, ex1, ey1 in exclude_atas_rects:
        md.rectangle([max(0, int(ex0)), max(0, int(ey0)), min(W - 1, int(ex1)), min(H - 1, int(ey1))], fill=0)

    # Deduplikasi & gabungkan kanopi berdekatan ringan (jaga ukuran manifest < 15 KB)
    kanopi_merged = _merge_canopy_grid(kanopi_rects, cell=32)
    return atas_mask, kanopi_merged, prop_padat, tree_trunks


def _merge_canopy_grid(rects, cell=32):
    """Kompresi daftar kotak kanopi pohon menjadi kotak gabungan rapi untuk cek overlap O(N) cepat."""
    if not rects:
        return []
    # Quantize ke sel 16px lalu gabung segmen horizontal per baris Y agar daftar super ringkas & akurat!
    by_row = {}
    for x, y, w, h in rects:
        gx0 = (x // 16) * 16
        gy0 = (y // 16) * 16
        gx1 = ((x + w + 15) // 16) * 16
        gy1 = ((y + h + 15) // 16) * 16
        for ry in range(gy0, gy1, 16):
            by_row.setdefault(ry, []).append((gx0, gx1))
    # Gabungkan interval horizontal per baris 16px
    row_segs = {}
    for ry, segs in sorted(by_row.items()):
        segs.sort()
        merged = [segs[0]]
        for a, b in segs[1:]:
            if a <= merged[-1][1]:
                merged[-1] = (merged[-1][0], max(merged[-1][1], b))
            else:
                merged.append((a, b))
        row_segs[ry] = merged
    # Gabungkan baris vertikal yang memiliki (x0, x1) identik
    active = {}  # (x0, x1) -> [x0, y0, x1, y1]
    out = []
    for ry in sorted(row_segs.keys()):
        cur_keys = set(row_segs[ry])
        for k in list(active.keys()):
            if k not in cur_keys:
                r = active.pop(k)
                out.append([r[0], r[1], r[2] - r[0], r[3] - r[1]])
        for k in row_segs[ry]:
            if k in active and active[k][3] == ry:
                active[k][3] = ry + 16
            else:
                if k in active:
                    r = active.pop(k)
                    out.append([r[0], r[1], r[2] - r[0], r[3] - r[1]])
                active[k] = [k[0], ry, k[1], ry + 16]
    for r in active.values():
        out.append([r[0], r[1], r[2] - r[0], r[3] - r[1]])
    return out

"""Deterministic Rilis A + Rilis B map patcher for CodeIn City (kota.tmj & rumah.tmj).

Loads clean baselines `main:assets/maps/kota.tmj` and `main:assets/maps/rumah.tmj` via git:

Rilis A (`assets/maps/kota.tmj`):
  1. Move `titik` spawn `mulai` from (760, 328) -> (760, 520) [tile (47.5, 32.5)].
  2. Add Middle Bridge across the river at y=30..31, x=82..87 (railings y=29 & y=32)
     with clear west/east approaches and connecting `setapak` path to Pasar CodeIn.
  3. Add Fishing Pier at y=33, x=80..82 with clear approach and surrounding `danau` water.
  4. Migrate standard trees (`pohon-a`, `pohon-b`, `pohon-kecil`, `pohon-gugur-a`, `pohon-gugur-b`)
     from `benda` object layer to `hiasan` (trunk) + `atas` (canopy) tile layers using
     `urban.png` POHON GIDs, preserving collision (`tabrakan`/`rintangan`/`padat`),
     keeping `rumpun` (48x48) in `benda`, and adding 24 representative `kunang` anchor
     points in `titik` for night fireflies.
  5. Assert ZERO coordinate shift on all buildings, `pintu`, `papan`, `rute`, `proyek-1..4`,
     `galeri-investasi`, `pasar`, non-tree `benda`, and non-`mulai` existing `titik` objects,
     plus A* / BFS walkability verification across the Middle Bridge and Fishing Pier.

Rilis B (`assets/maps/rumah.tmj`):
  1. Add fixed Komputer Proyek on north wall (`x=7..8`):
     - `benda`: `name="meja-komputer"` at `(128, 64)` with `datar=0`.
     - `pintu`: `name="Komputer Proyek"`, `x=112, y=64, width=32, height=16`,
       properties `id="komputer-proyek"`, `aksi="panel"`, `tujuan="komputer-proyek"`,
       `label_x=128`, `label_y=36`, `tanpa_label=1`.
  2. Assert zero collision/shift against `gantungan-kunci`, exit door, walls, and `ISI_AWAL`.

Usage:
  & "$env:TEMP\\na-venv\\Scripts\\python.exe" D:\\Pribadi\\codein-city\\tools\\patch_peta.py
"""

from __future__ import annotations

import json
import subprocess
from collections import Counter, deque
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
KOTA_PATH = ROOT / "assets" / "maps" / "kota.tmj"
RUMAH_PATH = ROOT / "assets" / "maps" / "rumah.tmj"
GEDUNG_PATH = ROOT / "assets" / "sprites" / "gedung.json"
RUANG_PATH = ROOT / "assets" / "sprites" / "ruang.json"

T = 16
BLOCK_GID = 223  # BLOCK (222) + 1 in urban tileset
R0 = 486         # firstgid(ruang) - 1 = 487 - 1

RUANG = json.loads(RUANG_PATH.read_text(encoding="utf-8"))


def ruang_gid(nama: str) -> int:
    return R0 + RUANG[nama] + 1


# 1-based Tiled GIDs for 16x32 trees in urban.png (0-based idx + 1)
# POHON = {"A": (232, 259), "B": (233, 260), "O": (313, 340)} plus autumn narrow (314, 341)
TREE_TILE_GIDS = {
    "pohon-a": (233, 260),
    "pohon-b": (234, 261),
    "pohon-kecil": (234, 261),
    "pohon-gugur-a": (314, 341),
    "pohon-gugur-b": (315, 342),
}
TREE_SPRITE_WIDTH = {
    "pohon-a": 36,
    "pohon-b": 28,
    "pohon-kecil": 20,
    "pohon-gugur-a": 36,
    "pohon-gugur-b": 28,
    "rumpun": 48,
}
DANAU_GIDS = {R0 + idx + 1 for nama, idx in RUANG.items() if nama.startswith("danau-")}


def load_baseline(rel_path: str = "assets/maps/kota.tmj") -> dict:
    raw = subprocess.check_output(
        ["git", "-C", str(ROOT), "show", f"main:{rel_path}"],
        stderr=subprocess.STDOUT,
    )
    return json.loads(raw.decode("utf-8"))


def pasang_alam_setapak(tanah: list[int], w: int, h: int, area: set[tuple[int, int]]) -> None:
    """Autotile 47-shape `setapak` on `tanah` matching tools/buat_peta.py:818."""
    for x, y in sorted(area):
        g = lambda dx, dy: (x + dx, y + dy) in area
        t = g(0, -1) * 1 + g(1, 0) * 2 + g(0, 1) * 4 + g(-1, 0) * 8
        m = (
            (g(0, -1) and g(1, 0) and not g(1, -1)) * 1
            + (g(0, 1) and g(1, 0) and not g(1, 1)) * 2
            + (g(0, 1) and g(-1, 0) and not g(-1, 1)) * 4
            + (g(0, -1) and g(-1, 0) and not g(-1, -1)) * 8
        )
        tanah[y * w + x] = ruang_gid(f"setapak-{t}-{m}")


def tree_cell(obj: dict) -> tuple[int, int]:
    """Invert Peta.pohon(x*16 + 8 + dx, y*16 + 15 + dy, name) -> (tx, ty)."""
    sw = TREE_SPRITE_WIDTH[obj["name"]]
    cx = obj["x"] + sw / 2.0
    tx = round((cx - 8) / T)
    ty = round((obj["y"] - 15) / T)
    return tx, ty


def select_kunang_anchors(migrated_cells: list[tuple[int, int]], w: int, h: int, target_count: int = 24) -> list[tuple[int, int]]:
    """Deterministically select ~24 well-distributed interior tree cells for night fireflies."""
    interior = sorted(
        (tx, ty)
        for tx, ty in migrated_cells
        if 5 <= tx <= w - 6 and 7 <= ty <= h - 5
    )
    if len(interior) <= target_count:
        return interior

    # Partition map into grid buckets so fireflies cover park, west, east, and village forests
    buckets: dict[tuple[int, int], list[tuple[int, int]]] = {}
    for tx, ty in interior:
        b = (tx // 18, ty // 16)
        buckets.setdefault(b, []).append((tx, ty))

    chosen: list[tuple[int, int]] = []
    chosen_set: set[tuple[int, int]] = set()
    # Round-robin pick middle element from each bucket
    bucket_keys = sorted(buckets.keys())
    idx_map = {b: len(buckets[b]) // 2 for b in bucket_keys}
    step = 0
    while len(chosen) < target_count:
        progressed = False
        for b in bucket_keys:
            pts = buckets[b]
            if not pts:
                continue
            pick_idx = (idx_map[b] + step * 3) % len(pts)
            cand = pts[pick_idx]
            if cand not in chosen_set:
                chosen.append(cand)
                chosen_set.add(cand)
                progressed = True
                if len(chosen) >= target_count:
                    break
        if not progressed:
            break
        step += 1

    # Fallback evenly spaced if buckets exhausted
    if len(chosen) < target_count:
        for i in range(len(interior)):
            cand = interior[(i * len(interior)) // target_count]
            if cand not in chosen_set:
                chosen.append(cand)
                chosen_set.add(cand)
                if len(chosen) >= target_count:
                    break

    return sorted(chosen)


def bfs_reachable(rintangan: list[int], w: int, h: int, start: tuple[int, int], goal: tuple[int, int]) -> bool:
    if rintangan[start[1] * w + start[0]] != 0 or rintangan[goal[1] * w + goal[0]] != 0:
        return False
    seen = {start}
    q = deque([start])
    while q:
        cx, cy = q.popleft()
        if (cx, cy) == goal:
            return True
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = cx + dx, cy + dy
            if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in seen and rintangan[ny * w + nx] == 0:
                seen.add((nx, ny))
                q.append((nx, ny))
    return False


def patch_kota() -> None:
    baseline = load_baseline("assets/maps/kota.tmj")
    tmj = json.loads(json.dumps(baseline))

    W, H = tmj["width"], tmj["height"]
    layers = {l["name"]: l for l in tmj["layers"]}
    base_layers = {l["name"]: l for l in baseline["layers"]}

    tanah = layers["tanah"]["data"]
    hiasan = layers["hiasan"]["data"]
    atas = layers["atas"]["data"]
    tabrakan = layers["tabrakan"]["data"]
    rintangan = layers["rintangan"]["data"]

    benda_objs = layers["benda"]["objects"]
    padat_objs = layers["padat"]["objects"]
    titik_objs = layers["titik"]["objects"]

    # ------------------------------------------------------------------
    # 1. Spawn `mulai`: (760, 328) -> (760, 520) [tile (47.5, 32.5)]
    # ------------------------------------------------------------------
    mulai_objs = [o for o in titik_objs if o["name"] == "mulai"]
    assert len(mulai_objs) == 1, f"Expected 1 mulai object, got {len(mulai_objs)}"
    mulai_objs[0]["x"] = 760
    mulai_objs[0]["y"] = 520

    # ------------------------------------------------------------------
    # 2. Clear trees blocking Middle Bridge east exit & Fishing Pier
    #    - (90, 32): pohon-b id=1283 / padat id=1997
    #    - (78, 33): pohon-a id=1284 / padat id=1998
    # ------------------------------------------------------------------
    clear_cells = {(90, 32), (78, 33)}
    # Also ensure no trees sit in bridge/pier/approach zones
    protected_clear = (
        {(x, y) for y in (30, 31) for x in range(78, 95)}
        | {(x, y) for y in (29, 32) for x in range(82, 88)}
        | {(x, 33) for x in (78, 80, 81, 82)}
        | {(x, 32) for x in (79, 80, 88, 89, 90)}
        | {(x, 29) for x in (88, 89, 90)}
    )
    clear_cells |= protected_clear

    removed_blocking_trees = 0
    kept_benda_after_clear = []
    for o in benda_objs:
        if o["name"] in TREE_SPRITE_WIDTH:
            tx, ty = tree_cell(o)
            if (tx, ty) in clear_cells:
                removed_blocking_trees += 1
                continue
        kept_benda_after_clear.append(o)

    removed_padat = 0
    kept_padat = []
    for p in padat_objs:
        px = int((p["x"] + p["width"] / 2) // T)
        py = int((p["y"] + p["height"] / 2) // T)
        # Preserve bench at (79, 33)! Only clear padat in clear_cells
        if (px, py) in clear_cells:
            removed_padat += 1
            rintangan[py * W + px] = 0
            tabrakan[py * W + px] = 0
            continue
        kept_padat.append(p)
    layers["padat"]["objects"] = kept_padat

    # ------------------------------------------------------------------
    # 3. Middle Bridge (y=30..31, x=82..87; railings y=29 & y=32)
    #    + West/East setapak approaches
    # ------------------------------------------------------------------
    jembatan_atas = ruang_gid("jembatan-kayu-atas")
    jembatan_tengah = ruang_gid("jembatan-kayu-tengah")
    jembatan_bawah = ruang_gid("jembatan-kayu-bawah")

    for x in range(82, 88):
        # Top railing y=29
        tanah[29 * W + x] = jembatan_atas
        tabrakan[29 * W + x] = BLOCK_GID
        rintangan[29 * W + x] = BLOCK_GID
        # Walkable bridge floor y=30..31
        for y in (30, 31):
            tanah[y * W + x] = jembatan_tengah
            tabrakan[y * W + x] = 0
            rintangan[y * W + x] = 0
        # Bottom railing y=32
        tanah[32 * W + x] = jembatan_bawah
        tabrakan[32 * W + x] = BLOCK_GID
        rintangan[32 * W + x] = BLOCK_GID

    # West approach (x=78..81, y=30..31) and East approach (x=88..94, y=30..31)
    approach_setapak = {(x, y) for y in (30, 31) for x in range(78, 82)} | {
        (x, y) for y in (30, 31) for x in range(88, 95)
    }
    pasang_alam_setapak(tanah, W, H, approach_setapak)
    for x, y in approach_setapak:
        tabrakan[y * W + x] = 0
        rintangan[y * W + x] = 0

    # Ensure (88..90, 29..32) non-river cells have clean collision (preserve river (88, 29))
    for y in (29, 30, 31, 32):
        for x in (88, 89, 90):
            if tanah[y * W + x] not in DANAU_GIDS:
                tabrakan[y * W + x] = 0
                rintangan[y * W + x] = 0

    # ------------------------------------------------------------------
    # 4. Fishing Pier (y=33, x=80..82)
    # ------------------------------------------------------------------
    for x in (80, 81, 82):
        tanah[33 * W + x] = jembatan_tengah
        tabrakan[33 * W + x] = 0
        rintangan[33 * W + x] = 0
    for x, y in ((78, 33), (79, 32), (80, 32)):
        tabrakan[y * W + x] = 0
        rintangan[y * W + x] = 0

    # ------------------------------------------------------------------
    # 5. Static Tree Migration (benda -> hiasan + atas) + Kunang anchors
    # ------------------------------------------------------------------
    before_benda_count = len(benda_objs)
    migrated_count = 0
    kept_trees_count = 0
    migrated_cells: list[tuple[int, int]] = []
    final_benda = []

    for o in kept_benda_after_clear:
        name = o["name"]
        if name not in TREE_SPRITE_WIDTH:
            final_benda.append(o)
            continue

        if name not in TREE_TILE_GIDS:
            # rumpun (48x48 wide bush cluster) stays in benda
            final_benda.append(o)
            kept_trees_count += 1
            continue

        tx, ty = tree_cell(o)
        if not (0 <= tx < W and 0 <= ty < H):
            final_benda.append(o)
            kept_trees_count += 1
            continue

        trunk_empty = hiasan[ty * W + tx] == 0
        canopy_empty = (ty == 0) or (atas[(ty - 1) * W + tx] == 0)
        if not (trunk_empty and canopy_empty):
            final_benda.append(o)
            kept_trees_count += 1
            continue

        top_gid, bot_gid = TREE_TILE_GIDS[name]
        hiasan[ty * W + tx] = bot_gid
        if ty > 0:
            atas[(ty - 1) * W + tx] = top_gid
        migrated_count += 1
        migrated_cells.append((tx, ty))

    layers["benda"]["objects"] = final_benda

    # Add 24 `kunang` anchor points in `titik` layer at representative interior trees
    kunang_cells = select_kunang_anchors(migrated_cells, W, H, target_count=24)
    next_oid = max(
        o["id"]
        for l in tmj["layers"]
        if l["type"] == "objectgroup"
        for o in l["objects"]
    ) + 1
    for tx, ty in kunang_cells:
        titik_objs.append({
            "id": next_oid,
            "name": "kunang",
            "type": "",
            "x": tx * T + 8,
            "y": ty * T + 4,
            "width": 0,
            "height": 0,
            "rotation": 0,
            "visible": True,
            "point": True,
        })
        next_oid += 1
    tmj["nextobjectid"] = next_oid

    # ------------------------------------------------------------------
    # 6. Strict Assertions against baseline `main:assets/maps/kota.tmj`
    # ------------------------------------------------------------------
    # (a) Zero coordinate/property shift on pintu, papan, rute
    for lname in ("pintu", "papan", "rute"):
        assert layers[lname]["objects"] == base_layers[lname]["objects"], f"Layer {lname} modified!"

    # (b) Critical landmarks & coords explicitly checked
    pintu_by_id = {
        next((p["value"] for p in o.get("properties", []) if p["name"] == "id"), o["name"]): o
        for o in layers["pintu"]["objects"]
    }
    for key in ("proyek-1", "proyek-2", "proyek-3", "proyek-4", "galeri-investasi", "pasar"):
        assert key in pintu_by_id, f"Missing pintu {key}"

    # (c) Zero shift on all non-tree `benda`
    base_non_tree = [o for o in base_layers["benda"]["objects"] if o["name"] not in TREE_SPRITE_WIDTH]
    new_non_tree = [o for o in layers["benda"]["objects"] if o["name"] not in TREE_SPRITE_WIDTH]
    assert new_non_tree == base_non_tree, "Non-tree benda objects changed!"

    # (d) Zero shift on all existing `titik` except `mulai` (plus new `kunang` anchors)
    base_titik_other = [o for o in base_layers["titik"]["objects"] if o["name"] != "mulai"]
    new_titik_other = [o for o in layers["titik"]["objects"] if o["name"] not in ("mulai", "kunang")]
    assert new_titik_other == base_titik_other, "Existing titik objects changed!"

    # Preserve tepi-sungai (80.5, 30.5), lampu (77.5, 31.5), and bench at (79, 33)
    assert any(o["name"] == "tempat" and o["x"] == 1288 and o["y"] == 488 for o in titik_objs)
    assert any(o["name"] == "lampu" and o["x"] == 1240 and o["y"] == 504 for o in titik_objs)
    assert hiasan[33 * W + 79] == 251, "Bench at (79, 33) missing!"

    # (e) Spawn `mulai` checks
    assert (mulai_objs[0]["x"], mulai_objs[0]["y"]) == (760, 520)
    for y in (32, 33):
        for x in (46, 47, 48):
            assert tabrakan[y * W + x] == 0, f"tabrakan nonzero at ({x},{y})"
            assert rintangan[y * W + x] == 0, f"rintangan nonzero at ({x},{y})"

    # (f) Bridge & pier tile/collision/water checks
    for x in range(82, 88):
        assert tanah[29 * W + x] == jembatan_atas and tabrakan[29 * W + x] == BLOCK_GID
        assert tanah[32 * W + x] == jembatan_bawah and tabrakan[32 * W + x] == BLOCK_GID
        for y in (30, 31):
            assert tanah[y * W + x] == jembatan_tengah
            assert tabrakan[y * W + x] == 0 and rintangan[y * W + x] == 0
    for x in (80, 81, 82):
        assert tanah[33 * W + x] == jembatan_tengah
        assert tabrakan[33 * W + x] == 0 and rintangan[33 * W + x] == 0
    for wx, wy in ((83, 33), (81, 34), (82, 34), (83, 34)):
        assert tanah[wy * W + wx] in DANAU_GIDS, f"Expected danau at ({wx},{wy})"
        assert tabrakan[wy * W + wx] == BLOCK_GID, f"Expected solid water at ({wx},{wy})"

    # (g) Walkability / A* reachability verification
    assert bfs_reachable(rintangan, W, H, (47, 32), (80, 30)), "Cannot reach tepi-sungai from spawn"
    assert bfs_reachable(rintangan, W, H, (47, 32), (85, 30)), "Cannot reach middle bridge from spawn"
    assert bfs_reachable(rintangan, W, H, (47, 32), (95, 30)), "Cannot cross middle bridge to Pasar"
    assert bfs_reachable(rintangan, W, H, (47, 32), (104, 13)), "Cannot reach Galeri Investasi via bridge"
    assert bfs_reachable(rintangan, W, H, (47, 32), (82, 33)), "Cannot reach fishing pier tip (82, 33)"

    # Write compact Tiled JSON matching buat_peta.py style
    KOTA_PATH.write_text(json.dumps(tmj, separators=(",", ":")), encoding="utf-8")

    print("=== patch_peta.py summary ===")
    print(f"benda objects: {before_benda_count} -> {len(final_benda)}")
    print(f"  non-tree benda preserved: {len(new_non_tree)}")
    print(f"  trees migrated to hiasan+atas: {migrated_count}")
    print(f"  trees/rumpun kept in benda: {kept_trees_count} ({Counter(o['name'] for o in final_benda if o['name'] in TREE_SPRITE_WIDTH)})")
    print(f"  blocking trees cleared (bridge/pier): {removed_blocking_trees} (padat cleared: {removed_padat})")
    print(f"kunang anchors added to titik: {len(kunang_cells)}")
    print(f"spawn mulai: ({mulai_objs[0]['x']}, {mulai_objs[0]['y']})")
    print("All kota.tmj baseline & reachability assertions PASSED.")


def patch_rumah() -> None:
    baseline = load_baseline("assets/maps/rumah.tmj")
    tmj = json.loads(json.dumps(baseline))

    gedung = json.loads(GEDUNG_PATH.read_text(encoding="utf-8"))["frames"]
    assert "meja-komputer" in gedung, "meja-komputer frame missing in gedung.json"
    mk_frame = gedung["meja-komputer"]["frame"]
    assert (mk_frame["w"], mk_frame["h"]) == (24, 22), f"Unexpected meja-komputer size: {mk_frame}"

    W, H = tmj["width"], tmj["height"]
    assert (W, H) == (14, 11), f"Unexpected rumah.tmj size: {(W, H)}"
    layers = {l["name"]: l for l in tmj["layers"]}
    base_layers = {l["name"]: l for l in baseline["layers"]}

    next_oid = max(
        (o["id"] for l in tmj["layers"] if l["type"] == "objectgroup" for o in l["objects"]),
        default=0,
    ) + 1

    # 1. Visual `benda` object: `meja-komputer` (24x22) at (128, 64), datar=0
    komputer_benda = {
        "id": next_oid,
        "name": "meja-komputer",
        "type": "",
        "x": 128,
        "y": 64,
        "width": 0,
        "height": 0,
        "rotation": 0,
        "visible": True,
        "point": True,
        "properties": [{"name": "datar", "type": "int", "value": 0}],
    }
    next_oid += 1
    layers["benda"]["objects"].append(komputer_benda)

    # 2. Interaction `pintu` trigger: Komputer Proyek at x=112, y=64, w=32, h=16 (x=7..8, y=4)
    komputer_pintu = {
        "id": next_oid,
        "name": "Komputer Proyek",
        "type": "",
        "x": 112,
        "y": 64,
        "width": 32,
        "height": 16,
        "rotation": 0,
        "visible": True,
        "properties": [
            {"name": "id", "type": "string", "value": "komputer-proyek"},
            {"name": "aksi", "type": "string", "value": "panel"},
            {"name": "tujuan", "type": "string", "value": "komputer-proyek"},
            {"name": "label_x", "type": "int", "value": 128},
            {"name": "label_y", "type": "int", "value": 36},
            {"name": "tanpa_label", "type": "int", "value": 1},
        ],
    }
    next_oid += 1
    layers["pintu"]["objects"].append(komputer_pintu)
    tmj["nextobjectid"] = next_oid

    # ------------------------------------------------------------------
    # Assertions: zero shift on baseline objects & zero overlap
    # ------------------------------------------------------------------
    for tname in ("tanah", "jalan", "bangunan", "hiasan", "atas", "tabrakan", "rintangan"):
        assert layers[tname]["data"] == base_layers[tname]["data"], f"Tile layer {tname} altered!"
    assert layers["titik"]["objects"] == base_layers["titik"]["objects"], "titik altered!"
    assert layers["padat"]["objects"] == base_layers["padat"]["objects"], "padat altered!"
    assert layers["papan"]["objects"] == base_layers["papan"]["objects"], "papan altered!"
    assert layers["rute"]["objects"] == base_layers["rute"]["objects"], "rute altered!"

    # Existing gantungan-kunci & exit door preserved identically
    gantungan = next(o for o in layers["benda"]["objects"] if o["name"] == "gantungan-kunci")
    assert gantungan == base_layers["benda"]["objects"][0]
    assert (gantungan["x"], gantungan["y"]) == (153, 45)

    pintu_keluar = next(o for o in layers["pintu"]["objects"] if o["name"] == "Pintu keluar")
    pintu_kunci = next(o for o in layers["pintu"]["objects"] if o["name"] == "Gantungan kunci")
    assert pintu_keluar == base_layers["pintu"]["objects"][0]
    assert pintu_kunci == base_layers["pintu"]["objects"][1]

    # Visual box (origin 0,1): meja-komputer [128..152, 42..64] vs gantungan-kunci [153..167, 33..45]
    assert 128 + mk_frame["w"] <= gantungan["x"], "Visual overlap with gantungan-kunci!"

    # Trigger box overlap checks vs Gantungan kunci [144..176, 64..80] & Pintu keluar [96..128, 144..160]
    def rects_overlap(a: dict, b: dict) -> bool:
        return (
            a["x"] < b["x"] + b["width"]
            and a["x"] + a["width"] > b["x"]
            and a["y"] < b["y"] + b["height"]
            and a["y"] + a["height"] > b["y"]
        )

    assert not rects_overlap(komputer_pintu, pintu_kunci), "Trigger overlaps Gantungan kunci!"
    assert not rects_overlap(komputer_pintu, pintu_keluar), "Trigger overlaps Pintu keluar!"

    # Walkable floor at trigger (x=7..8, y=4) & solid north wall at y=3
    tabrakan = layers["tabrakan"]["data"]
    rintangan = layers["rintangan"]["data"]
    for tx in (7, 8):
        assert tabrakan[4 * W + tx] == 0 and rintangan[4 * W + tx] == 0, f"Trigger tile ({tx},4) blocked!"
        assert tabrakan[3 * W + tx] == BLOCK_GID, f"North wall tile ({tx},3) not solid!"

    # Zero overlap with ISI_AWAL tiles: (2,2) w=2, (5,2) w=2, (3,4) w=2, (11,4) w=2
    isi_awal_north = {(2, 2), (3, 2), (5, 2), (6, 2), (3, 4), (4, 4), (11, 4), (12, 4)}
    assert not ({(7, 4), (8, 4)} & isi_awal_north), "Trigger collides with ISI_AWAL!"

    RUMAH_PATH.write_text(json.dumps(tmj, separators=(",", ":")), encoding="utf-8")

    print("=== patch_rumah summary ===")
    print(f"benda objects: {len(base_layers['benda']['objects'])} -> {len(layers['benda']['objects'])}")
    print(f"pintu objects: {len(base_layers['pintu']['objects'])} -> {len(layers['pintu']['objects'])}")
    print(f"komputer benda: id={komputer_benda['id']} name={komputer_benda['name']} pos=({komputer_benda['x']}, {komputer_benda['y']}) datar=0")
    print(f"komputer pintu: id={komputer_pintu['id']} rect=({komputer_pintu['x']}, {komputer_pintu['y']}, {komputer_pintu['width']}, {komputer_pintu['height']}) props={komputer_pintu['properties']}")
    print("All rumah.tmj assertions PASSED.")


def main() -> None:
    patch_kota()
    patch_rumah()


if __name__ == "__main__":
    main()

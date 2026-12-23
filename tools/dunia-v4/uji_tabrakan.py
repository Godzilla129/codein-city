#!/usr/bin/env python3
"""
Uji Otomatis Tabrakan Bangunan, Tombol Aksi E di Pintu, & Titik Keluar Ruangan (Misi 31).

Menjalankan browser Chrome sungguhan (Playwright) terhadap repo lokal codein-city dan memverifikasi:
1. Untuk setiap bangunan utama di `kota`, `perumahan`, `hutan`, dan `pantai`, pemain didorong ke arah
   badan bangunan selama ~900 ms dan dipastikan tidak pernah menembus atau berdiri di dalam kotak `padat`.
2. Untuk setiap pintu bangunan, pemain berjalan hingga tertahan di depan pintu dan tombol aksi `#aksi` (E)
   harus langsung muncul tanpa perlu mencari posisi, termasuk Galeri Investasi GI FT, Galeri Komunitas,
   Galeri Showcase, Markas CodeIn, dan CodeIn News.
3. Untuk setiap ruangan yang bisa dimasuki (`markas`, `galeri`, `redaksi`, `toko`, `komunitas`,
   `toko_alat`, `arcade`, `gi`), pemain masuk lalu keluar lewat pintu keluar (`aksi: "keluar"`), dan
   posisi akhir dipastikan berada di tanah terbuka di luar seluruh kotak `padat`.
4. Posisi lama yang tersimpan di atap/dalam kotak `padat` (dari bug Misi 30) otomatis dipulihkan ke luar `padat`.

Penggunaan:
  python tools/dunia-v4/uji_tabrakan.py
  (Jika Playwright ada di venv lain, jalankan lewat python venv tersebut.)
"""
import http.server
import json
import sys
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

REPO_DIR = Path(__file__).resolve().parents[2]
MAPS_DIR = REPO_DIR / "assets" / "maps"


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(REPO_DIR), **kwargs)

    def log_message(self, format, *args):
        pass


def load_map(name):
    d = json.loads((MAPS_DIR / f"{name}.tmj").read_text(encoding="utf-8"))
    layers = {l["name"]: l for l in d["layers"]}
    padat = [
        {"name": o.get("name", ""), "x": o["x"], "y": o["y"], "w": o["width"], "h": o["height"]}
        for o in layers.get("padat", {}).get("objects", [])
    ]
    pintu = []
    for o in layers.get("pintu", {}).get("objects", []):
        pr = {p["name"]: p["value"] for p in o.get("properties", [])}
        pintu.append({
            "id": pr.get("id", ""), "nama": o.get("name", ""),
            "x": o["x"], "y": o["y"], "w": o["width"], "h": o["height"],
            "aksi": pr.get("aksi", ""), "tujuan": pr.get("tujuan", ""), "ke": pr.get("ke", ""),
        })
    return {"w": d["width"] * 16, "h": d["height"] * 16, "mw": d["width"], "padat": padat, "pintu": pintu, "tab": layers.get("tabrakan", {}).get("data", [])}


def body_hits_padat(px, py, padats):
    # Player body in kota.js: origin (0.5, 0.8) on 16x16, size (8, 5), offset (4, 10)
    # -> x in [px - 4, px + 4], y in [py - 2.8, py + 2.2]
    bx0, bx1 = px - 3.5, px + 3.5
    by0, by1 = py - 2.4, py + 1.8
    return [
        p for p in padats
        if bx0 < p["x"] + p["w"] and bx1 > p["x"] and by0 < p["y"] + p["h"] and by1 > p["y"]
    ]


def stub_external(ctx):
    def h(route):
        u = route.request.url
        if "news.codeinhub.my.id" in u:
            route.fulfill(status=200, content_type="application/json", body="{}")
            return
        if "fonts.googleapis.com" in u or "fonts.gstatic.com" in u:
            route.abort()
            return
        route.continue_()
    ctx.route("**/*", h)


def goto_room(page, room):
    page.evaluate("(r) => { if (Kota.ruang() !== r) Kota.keTempat(r); }", room)
    page.wait_for_function("(r) => Kota.ruang() === r && Kota.posisi() !== null", arg=room, timeout=20000)
    page.wait_for_timeout(450)


def main():
    maps = {n: load_map(n) for n in ["kota", "perumahan", "hutan", "pantai", "markas", "galeri", "redaksi", "toko", "komunitas", "toko_alat", "arcade", "gi"]}

    # Building doors to verify BOTH solid body collision (pushing UP from south) AND E button appearance
    building_door_checks = {
        "kota": [
            "aetheria", "menara-jam", "galeri", "markas", "game-center", "warkop",
            "news", "proyek-1", "galeri-komunitas", "galeri-investasi", "toko", "toko-alat",
        ],
        "perumahan": [
            "balai-desa", "warung-sari", "kedai-budi", "koperasi-tani", "lumbung-tani",
        ],
        "hutan": [
            "bukit-tambang", "saung-surya",
        ],
        "pantai": [
            "toko-umpan", "toko-pancing", "toko-tpi", "mercusuar",
        ],
    }

    # Extra buildings without doors (or sample resident houses) to verify solid collision too
    extra_solid_checks = [
        ("perumahan", "padat-A01"),
        ("perumahan", "padat-A12"),
        ("perumahan", "padat-A24"),
        ("hutan", "padat-tenda"),
        ("hutan", "padat-pos"),
        ("pantai", "padat-pos"),
    ]

    # Enterable rooms (must enter from kota door via E, then exit via Pintu keluar E, landing outside padat)
    enterable_rooms = [
        ("markas", "markas"),
        ("galeri", "galeri"),
        ("news", "redaksi"),
        ("galeri-komunitas", "komunitas"),
        ("galeri-investasi", "gi"),
        ("toko", "toko"),
        ("toko-alat", "toko_alat"),
        ("game-center", "arcade"),
    ]

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{port}"

    failures = []
    passed = 0

    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True)
        ctx = browser.new_context(viewport={"width": 1280, "height": 720})
        stub_external(ctx)
        pg = ctx.new_page()
        page_errors = []
        pg.on("pageerror", lambda e: page_errors.append(str(e)))

        pg.goto(f"{base}/kota.html?uji=1", wait_until="domcontentloaded")
        pg.wait_for_selector("#judul:not([hidden])", timeout=20000)
        pg.fill("#nama", "UjiTabrak")
        pg.click("#btn-mulai")
        pg.wait_for_function("() => typeof Kota !== 'undefined' && Kota.posisi() !== null && !$('hud').hidden", timeout=20000)
        pg.wait_for_timeout(700)

        # ---- 1 & 2. Push into EVERY building body & check E button in front of EVERY door ----
        print("=== [1/4] Uji Tabrakan Bangunan & Tombol E di Pintu (4 Peta Luar) ===")
        for room, door_ids in building_door_checks.items():
            goto_room(pg, room)
            m = maps[room]
            for did in door_ids:
                door = next((d for d in m["pintu"] if d["id"] == did), None)
                if not door:
                    failures.append(f"[{room}] Pintu {did} tidak ditemukan di .tmj")
                    continue
                cx = door["x"] + door["w"] / 2
                # Find building padat box immediately north of this door
                north_padats = [
                    b for b in m["padat"]
                    if b["x"] - 4 <= cx <= b["x"] + b["w"] + 4 and b["y"] + b["h"] <= door["y"] + 8 and b["y"] + b["h"] >= door["y"] - 40
                ]
                if not north_padats:
                    failures.append(f"[{room}:{did}] Tidak ada kotak padat di utara pintu ({door['nama']})")
                    continue
                target_p = max(north_padats, key=lambda b: b["y"] + b["h"])
                pbot = target_p["y"] + target_p["h"]

                # Start clearly south of door & padat, then push ArrowUp continuously into building for 900 ms
                start_y = max(door["y"] + door["h"] + 6, pbot + 24)
                pg.evaluate("([x, y]) => Kota.pindahTitik(x, y, 'atas')", [cx, start_y])
                pg.wait_for_timeout(80)
                pg.keyboard.down("ArrowUp")
                pg.wait_for_timeout(900)
                pg.keyboard.up("ArrowUp")
                pg.wait_for_timeout(80)

                st = pg.evaluate("() => ({pos: Kota.posisi(), aksi: $('aksi').hidden ? null : $('aksi').textContent})")
                px, py = st["pos"]["x"], st["pos"]["y"]
                hits = body_hits_padat(px, py, m["padat"])
                blocked_ok = (py >= pbot - 0.5) and len(hits) == 0
                e_ok = st["aksi"] is not None

                status = "PASS" if (blocked_ok and e_ok) else "FAIL"
                print(f"  [{status}] {room:9s} | {door['nama']:24s} | y={py:6.1f} (padatBot={pbot:4.0f}) | hits={len(hits)} | E={st['aksi']}")
                if blocked_ok and e_ok:
                    passed += 1
                else:
                    if not blocked_ok:
                        failures.append(f"[TEMBUS] {room}:{did} ({door['nama']}) y={py:.1f} menembus padatBot={pbot} hits={hits}")
                    if not e_ok:
                        failures.append(f"[E HILANG] {room}:{did} ({door['nama']}) berhenti di y={py:.1f} tapi tombol #aksi tersembunyi")

        # ---- 1b. Extra solid buildings (resident houses, tents, posts) ----
        print("\n=== [2/4] Uji Tabrakan Bangunan Tambahan (Rumah Warga, Tenda, Pos) ===")
        for room, pname in extra_solid_checks:
            goto_room(pg, room)
            m = maps[room]
            target_p = next((b for b in m["padat"] if b["name"] == pname), None)
            if not target_p:
                failures.append(f"[{room}] Padat {pname} tidak ditemukan")
                continue
            cx = target_p["x"] + target_p["w"] / 2
            pbot = target_p["y"] + target_p["h"]
            pg.evaluate("([x, y]) => Kota.pindahTitik(x, y, 'atas')", [cx, pbot + 24])
            pg.wait_for_timeout(80)
            pg.keyboard.down("ArrowUp")
            pg.wait_for_timeout(900)
            pg.keyboard.up("ArrowUp")
            st = pg.evaluate("() => Kota.posisi()")
            px, py = st["x"], st["y"]
            hits = body_hits_padat(px, py, m["padat"])
            ok = (py >= pbot - 0.5) and len(hits) == 0
            print(f"  [{'PASS' if ok else 'FAIL'}] {room:9s} | {pname:24s} | y={py:6.1f} (padatBot={pbot:4.0f}) | hits={len(hits)}")
            if ok:
                passed += 1
            else:
                failures.append(f"[TEMBUS] {room}:{pname} y={py:.1f} menembus padatBot={pbot}")

        # ---- 3. Enter & Exit EVERY room via E key, verifying exit position is outside padat ----
        print("\n=== [3/4] Uji Masuk & Keluar Semua 8 Ruangan (via Tombol E) ===")
        goto_room(pg, "kota")
        kota_m = maps["kota"]
        for door_id, target_room in enterable_rooms:
            door = next(d for d in kota_m["pintu"] if d["id"] == door_id)
            cx = door["x"] + door["w"] / 2
            cy = door["y"] + door["h"] / 2
            pg.evaluate("([x, y]) => Kota.pindahTitik(x, y, 'atas')", [cx, cy])
            pg.wait_for_timeout(150)
            aksi_before = pg.evaluate("() => $('aksi').hidden ? null : $('aksi').textContent")
            pg.keyboard.press("KeyE")
            try:
                pg.wait_for_function("(r) => Kota.ruang() === r && Kota.posisi() !== null", arg=target_room, timeout=10000)
            except Exception:
                failures.append(f"[MASUK GAGAL] Tekan E di kota:{door_id} (aksi={aksi_before}) gagal masuk ke {target_room}")
                print(f"  [FAIL] masuk {door_id} -> {target_room} (aksi={aksi_before})")
                continue
            pg.wait_for_timeout(350)

            # Now walk/move to room's keluar door and press E to exit back to kota
            rm = maps[target_room]
            exit_door = next(d for d in rm["pintu"] if d["aksi"] == "keluar")
            pg.evaluate("([x, y]) => Kota.pindahTitik(x, y, 'bawah')", [exit_door["x"] + exit_door["w"] / 2, exit_door["y"] + exit_door["h"] / 2])
            pg.wait_for_timeout(150)
            pg.keyboard.press("KeyE")
            try:
                pg.wait_for_function("() => Kota.ruang() === 'kota' && Kota.posisi() !== null", timeout=10000)
            except Exception:
                failures.append(f"[KELUAR GAGAL] Tekan E di {target_room}:keluar gagal kembali ke kota")
                print(f"  [FAIL] keluar {target_room} -> kota")
                goto_room(pg, "kota")
                continue
            pg.wait_for_timeout(350)

            pos = pg.evaluate("() => Kota.posisi()")
            hits = body_hits_padat(pos["x"], pos["y"], kota_m["padat"])
            tx, ty = int(pos["x"] // 16), int(pos["y"] // 16)
            tab_tile = kota_m["tab"][ty * kota_m["mw"] + tx] if kota_m["tab"] else 0
            ok = len(hits) == 0 and tab_tile == 0
            print(f"  [{'PASS' if ok else 'FAIL'}] kota:{door_id:16s} <-> {target_room:9s} | keluar=({pos['x']:6.1f},{pos['y']:5.1f}) | padatHits={len(hits)} tab={tab_tile}")
            if ok:
                passed += 1
            else:
                failures.append(f"[KELUAR DI ATAS BANGUNAN] {target_room} -> kota:({pos['x']:.1f},{pos['y']:.1f}) hits={hits} tab={tab_tile}")

        # ---- 4. Saved roof position recovery & staticBodies leak check ----
        print("\n=== [4/4] Uji Pemulihan Posisi Atap Lama & Kebersihan StaticBodies ===")
        pg.evaluate("() => localStorage.setItem('codein-city-pos', JSON.stringify({x: 1244, y: 560}))")
        pg.reload(wait_until="domcontentloaded")
        pg.wait_for_function("() => typeof Kota !== 'undefined' && Kota.posisi() !== null && !$('hud').hidden", timeout=20000)
        pg.wait_for_timeout(600)
        rec = pg.evaluate("() => ({pos: Kota.posisi(), staticBodies: Kota.adegan().physics.world.staticBodies.size, padatLen: Kota.adegan().padat.getLength()})")
        rec_hits = body_hits_padat(rec["pos"]["x"], rec["pos"]["y"], kota_m["padat"])
        ok_rec = len(rec_hits) == 0 and rec["padatLen"] == len(kota_m["padat"])
        print(f"  [{'PASS' if ok_rec else 'FAIL'}] pulih dari atap (1244,560) -> ({rec['pos']['x']:.1f},{rec['pos']['y']:.1f}) | hits={len(rec_hits)} | padat={rec['padatLen']}")
        if ok_rec:
            passed += 1
        else:
            failures.append(f"[PULIH GAGAL] {rec} hits={rec_hits}")

        ctx.close()
        browser.close()

    srv.shutdown()

    if page_errors:
        failures.append(f"[PAGE ERROR] {page_errors}")

    print(f"\nRINGKASAN uji_tabrakan.py: {passed} lulus, {len(failures)} gagal")
    if failures:
        for f in failures:
            print("  FAIL:", f)
        sys.exit(1)
    print("ALL COLLISION, DOOR E, & ROOM EXIT CHECKS PASSED!")


if __name__ == "__main__":
    main()

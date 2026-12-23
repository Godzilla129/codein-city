"""Sekeliling peta: Samudra Hindia dan Pantai Panjang di depan, kota kecil di belakang, Pulau Tikus di lepas pantai.
Letaknya diatur supaya tidak ada yang menutupi cerita: yang di depan peta hanya air, dan kotanya selalu di balik gedung-gedung peta."""
import os
from dasar import *
from alat import _obj, _mesh
from bengkulu import genting, perahu, atap_pelana
from umb import rumah_kampung, limas, mobil, genting_hijau, genting_lumut, seng
D = os.path.dirname(os.path.abspath(__file__)); G = random.Random(23)
X0, X1, Y0, Y1 = -170, 310, -170, 150
KOTA = [(-170, -11.6), (-32, -11.6), (-32, 30), (38, 30), (41, 33), (134, 33), (139, 38), (246, 38), (246, 150), (-170, 150)]
PULAU = (214., -99., 15.5, 9.5)               # Pulau Tikus: pusat dan jari-jari


# ---------- laut ----------
def peta_air(ppm=5):
    """Kedalaman dan buih dihitung dari jarak ke darat, lalu disimpan sebagai gambar (merah = dangkal, hijau = buih)."""
    import numpy as np, cv2
    w, h = int((X1 - X0) * ppm), int((Y1 - Y0) * ppm); P = lambda q: np.array([[(x - X0) * ppm, (Y1 - y) * ppm] for x, y in q], np.int32); darat = np.zeros((h, w), np.uint8); dermaga = np.zeros((h, w), np.uint8)
    t = [(x, garis_pantai(x)) for x in [X0 + i * .5 for i in range(int((132 - X0) / .5))]]; cv2.fillPoly(darat, [P(t + [(132, 60), (X0, 60)])], 255); cx, cy, rx, ry = PULAU
    pl = [(cx + math.cos(a / 90 * 6.283) * rx * (1 + .10 * math.sin(a / 90 * 18.85 + 1) + .05 * math.sin(a / 90 * 44)), cy + math.sin(a / 90 * 6.283) * ry * (1 + .10 * math.sin(a / 90 * 12.57))) for a in range(90)]; cv2.fillPoly(darat, [P(pl)], 255)
    for q in (KOTA, PETA["umb"], PETA["codein"], [(248, -30), (290, -30), (290, 12), (258, 12), (248, 22)]): cv2.fillPoly(dermaga, [P(q)], 255)
    dp = cv2.distanceTransform(255 - darat, cv2.DIST_L2, 5) / ppm; dd = cv2.distanceTransform(255 - dermaga, cv2.DIST_L2, 5) / ppm
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); xx = xx / ppm + X0; yy = Y1 - yy / ppm; ge = lambda f, a: np.sin(xx * f + a) * .6 + np.sin((xx + yy) * f * 1.7 + a * 2) * .4; al = lambda d, t, s: np.exp(-((d - t) / s) ** 2)
    busa = np.maximum.reduce([al(dp, .1, .8), .86 * al(dp, 3.3 + .6 * ge(.33, 0), .36), .72 * al(dp, 6.9 + .9 * ge(.21, 2), .34), .55 * al(dp, 11.6 + 1.3 * ge(.16, 4), .32), .8 * al(dd, 0, .42)])
    dangkal = np.clip(1 - dp / 15, 0, 1); karang = np.clip(1 - np.hypot((xx - cx) / (rx * 1.9), (yy - cy) / (ry * 2.1)), 0, 1) * .9; dangkal = np.maximum(dangkal, np.minimum(.86, karang * 1.8)); dangkal = np.maximum(dangkal, np.clip(.24 - dd / 40, 0, 1)); out = np.zeros((h, w, 3), np.uint8); out[..., 2] = dangkal * 255; out[..., 1] = np.clip(busa, 0, 1) * 255
    cv2.imwrite(os.path.join(D, "laut.png"), out)


def air_laut():
    m = bpy.data.materials.new("air-laut"); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; b = n["Principled BSDF"]; b.inputs["Roughness"].default_value = .16; b.inputs["Specular IOR Level"].default_value = .5
    g = n.new("ShaderNodeNewGeometry"); u = n.new("ShaderNodeMapping"); u.inputs["Location"].default_value = (-X0 / (X1 - X0), -Y0 / (Y1 - Y0), 0); u.inputs["Scale"].default_value = (1 / (X1 - X0), 1 / (Y1 - Y0), 1); t = n.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(os.path.join(D, "laut.png")); t.image.colorspace_settings.name = "Non-Color"; t.extension = "CLIP"
    l.new(g.outputs["Position"], u.inputs[0]); l.new(u.outputs[0], t.inputs[0]); p = n.new("ShaderNodeSeparateColor"); l.new(t.outputs[0], p.inputs[0])
    z = n.new("ShaderNodeTexNoise"); z.inputs["Scale"].default_value = .06; z.inputs["Detail"].default_value = 3; l.new(g.outputs["Position"], z.inputs["Vector"]); y = n.new("ShaderNodeMath"); y.operation = "MULTIPLY_ADD"; y.inputs[1].default_value = .22; y.inputs[2].default_value = -.11; l.new(z.outputs[0], y.inputs[0]); j = n.new("ShaderNodeMath"); l.new(p.outputs[0], j.inputs[0]); l.new(y.outputs[0], j.inputs[1])
    c = n.new("ShaderNodeValToRGB"); e = c.color_ramp; e.elements[0].position = 0; e.elements[0].color = srgb("3c8a8f"); e.elements[1].position = 1; e.elements[1].color = srgb("c3c7ac")
    for q, w in ((.22, "4b9a9b"), (.5, "66b0a8"), (.76, "8fc6b4"), (.9, "b0cfb6")): e.elements.new(q).color = srgb(w)
    l.new(j.outputs[0], c.inputs[0]); s = n.new("ShaderNodeTexNoise"); s.inputs["Scale"].default_value = 1.7; s.inputs["Detail"].default_value = 6; l.new(g.outputs["Position"], s.inputs["Vector"]); k = n.new("ShaderNodeMath"); l.new(p.outputs[1], k.inputs[0]); l.new(s.outputs[0], k.inputs[1]); r = n.new("ShaderNodeMapRange"); r.inputs["From Min"].default_value = .98; r.inputs["From Max"].default_value = 1.16; l.new(k.outputs[0], r.inputs["Value"])
    x = n.new("ShaderNodeMix"); x.data_type = "RGBA"; l.new(r.outputs[0], x.inputs[0]); l.new(c.outputs[0], x.inputs[6]); x.inputs[7].default_value = srgb("f3f1ea"); l.new(x.outputs[2], b.inputs["Base Color"])
    w = n.new("ShaderNodeTexNoise"); w.inputs["Scale"].default_value = .8; w.inputs["Detail"].default_value = 5; v = n.new("ShaderNodeMapping"); v.inputs["Scale"].default_value = (.45, 1.3, 1); l.new(g.outputs["Position"], v.inputs[0]); l.new(v.outputs[0], w.inputs["Vector"]); t2 = n.new("ShaderNodeBump"); t2.inputs["Strength"].default_value = .55; t2.inputs["Distance"].default_value = .25; l.new(w.outputs[0], t2.inputs["Height"]); l.new(t2.outputs[0], b.inputs["Normal"]); return m


def laut_dan_pasir():
    peta_air(); panel([(-260, -260, AIR), (420, -260, AIR), (420, 240, AIR), (-260, 240, AIR)], air_laut()); pasir = bahan("pasir", "d9c6a0", .95, ragam=.12, skala=.7, tonjol=.5)
    def hampar(x0, x1, y0, atas, dx, ny):
        bm = bmesh.new(); nx = int((x1 - x0) / dx); V = []
        for i in range(nx + 1):
            x = x0 + (x1 - x0) * i / nx; ya = atas(x); V.append([bm.verts.new((x, y0(x) + (ya - y0(x)) * j / ny, tinggi_pasir(x, y0(x) + (ya - y0(x)) * j / ny))) for j in range(ny + 1)])
        for a, b in zip(V, V[1:]):
            for j in range(ny): bm.faces.new((a[j], b[j], b[j + 1], a[j + 1]))
        _obj("pasir", _mesh(bm), pasir, halus=True)
    hampar(-170, 38.02, lambda x: garis_pantai(x) - 9, lambda x: -11.6, .55, 40); hampar(38, 131, lambda x: garis_pantai(x) - 9, lambda x: -32.9 if x > 41 else -29.9 - (x - 38), .55, 36)


# ---------- pantai: Pantai Panjang di kiri, kaki kampus di depan ----------
def pantai():
    tr = ubin("trotoar-pantai", "cdbfa6", "bfae92", "9d8d74", (.6, .3), .5); bt = bahan("beton-tepi", "c4bcac", .9, ragam=.15); kotak(-101, -10.1, 0, 138, 3.0, .12, tr, .03); kotak(-101, -11.55, -.6, 138, .35, .95, bt, .04)
    aspal = bahan("aspal", "57565a", .95, ragam=.14, skala=.6, tonjol=.4); cat = bahan("cat-jalan", "e8e4d8", .8, ragam=.1); kotak(-101, -4.6, 0, 138, 4.6, .05, aspal, 0); [kotak(-33.5 - i * 3.6, -4.6, .05, 1.7, .12, .012, cat, 0) for i in range(36)]
    klp = [kelapa(8 + i, 1. + i * .5, "kelapa-s%d" % i) for i in range(3)]; cem = [pohon_cemara(9.5, "cemara-s0"), pohon_cemara(7.6, "cemara-s1")]
    for i in range(30): x = -36 - i * 4.1 + G.uniform(-.8, .8); cetak(G.choice(cem), x, -7.7 + G.uniform(-.3, .3), 0, G.uniform(0, 6), G.uniform(.8, 1.15))
    for i in range(16): cetak(G.choice(klp), -36 - i * 7.3 + G.uniform(-1.5, 1.5), -12.7 + G.uniform(-.6, .4), -.35, G.uniform(3.4, 5.6), G.uniform(.85, 1.1))
    for i in range(11): x = 50 + i * 7.1 + G.uniform(-1.6, 1.6); y = -34.4 - G.uniform(0, 1.2); cetak(G.choice(klp), x, y, tinggi_pasir(x, y) - .15, G.uniform(3.6, 5.4), G.uniform(.75, .95))
    W = ("cf6a45", "e3b34c", "3f7f8c", "d9d3c4", "b9563f")           # payung dan tikar
    for i in range(20):
        x = (-40 - i * 7.4 + G.uniform(-2, 2)) if i < 11 else 52 + (i - 11) * 7.6 + G.uniform(-2, 2); y = garis_pantai(x) + (3.4 if i < 11 else 4.2) + G.uniform(-.5, .8); z = tinggi_pasir(x, y); w = G.choice(W); pipa([(x, y, z - .1), (x, y, z + 2.2)], .035, bahan("baja", "a9adb0", .35, .8, 0)); tabung(x, y, z + 1.95, 1.25, .42, bahan("payung-" + w, w, .8), .03, 10); kotak(x + .9, y - .5, z + .02, 1.7, .75, .03, bahan("tikar-" + W[(i + 2) % 5], W[(i + 2) % 5], .9), 0, G.uniform(-.3, .3))
    B = (("d9d3c4", "3f6b5d"), ("b9563f", "ece4d2"), ("e7e0cf", "a5432f"), ("3f7f8c", "ece4d2"), ("e3b34c", "7a3b2c"))
    for i, (x, dy, r) in enumerate(((-47, 1.4, .4), (-71, -5, .1), (-88, 1.2, .7), (-60, -12, -.3), (-104, -8, .2), (57, 1.5, .5), (63, 1.2, .3), (88, 1.6, .6), (74, -7, -.1), (100, -11, .25), (49, -16, .5), (118, -19, .1))): y = garis_pantai(x) + dy; perahu(x, y, (tinggi_pasir(x, y) - .05) if dy > 0 else AIR - .22, r, *B[i % 5])
    A = (("e6e1d6", "2f3338", None), ("a5402f", "3b4048", None), ("3f6b5d", "39322d", "b9a58c"), ("d9a441", "2c3035", None), ("7c8b92", "2f3338", "39424a"))
    for i in range(22):
        x = (-38 - i * 6.1 + G.uniform(-2, 2)) if i < 12 else 48 + (i - 12) * 7.2 + G.uniform(-2, 2); y = garis_pantai(x) + G.uniform(1.4, 5.2); q = A[i % 5]; orang(x, y, tinggi_pasir(x, y), G.uniform(0, 6), q[0], q[1], kulit=i % 4, jilbab=q[2])
    for i in range(9): lampu_jalan(-38 - i * 13.5, -8.75, -math.pi / 2)


def tumpal():
    """Kaki papan CodeIn di garis air: deretan segitiga tumpal, seperti tepi kain besurek."""
    tp = bahan("emas-jalur", "f0c063", .32, .55, .04, skala=3)
    for i in range(62): q = prisma([(-.62, 0), (.62, 0), (0, .62)], 0, .06, tp, 0); q.rotation_euler = (math.pi / 2, 0, 0); q.location = (136.2 + i * 1.6, -42 + .01, AIR + .14)


def pulau_tikus():
    cx, cy, rx, ry = PULAU; pasir = bahan("pasir", "d9c6a0", .95, ragam=.12, skala=.7, tonjol=.5); bm = bmesh.new(); C = []; n = 60
    for r, z in ((1.12, -.5), (1., .02), (.86, .35), (.6, .75), (.0, .9)): C.append([bm.verts.new((cx + math.cos(a / n * 6.283) * rx * r * (1 + .10 * math.sin(a / n * 18.85 + 1)), cy + math.sin(a / n * 6.283) * ry * r * (1 + .10 * math.sin(a / n * 12.57)), AIR + z)) for a in range(n)])
    for p, q in zip(C, C[1:]):
        for a in range(n): bm.faces.new((p[a], p[(a + 1) % n], q[(a + 1) % n], q[a]))
    _obj("pulau", _mesh(bm), pasir, halus=True); hj = bahan("rumput-dasar", "7d8f51", .95, ragam=.2, skala=.5); prisma([(cx + math.cos(a / 40 * 6.283) * rx * .62 * (1 + .12 * math.sin(a * .6)), cy + math.sin(a / 40 * 6.283) * ry * .6) for a in range(40)], AIR + .6, .35, hj, .1)
    # menara suar putih merah
    z = AIR + .95; w, m = bahan("suar-putih", "f0ede6", .55, ragam=.05), bahan("suar-merah", "b8372b", .5, ragam=.05); mx, my = cx + 3, cy + 1; tabung(mx, my, z, 2.0, .6, bahan("beton-tepi", "c4bcac", .9), sisi=28, tumpul=.04)
    for i in range(6): r = 1.25 - i * .085; tabung(mx, my, z + .6 + i * 2.0, r, 2.0, m if i % 2 else w, r - .085, 28)
    t = z + 12.6; tabung(mx, my, t, 1.25, .22, w, sisi=28); pipa([(mx + 1.2 * math.cos(a / 16 * 6.283), my + 1.2 * math.sin(a / 16 * 6.283), t + .95) for a in range(16)], .04, w, 6, True); [tabung(mx + 1.2 * math.cos(a / 8 * 6.283), my + 1.2 * math.sin(a / 8 * 6.283), t + .2, .035, .75, w, sisi=6) for a in range(8)]; tabung(mx, my, t + .22, .62, 1.3, bahan("lampu-suar", "fbf3dc", .2, ragam=0, nyala="ffe6b0", kuat=16, selalu=.3), sisi=20); tabung(mx, my, t + 1.5, .85, .75, m, .05, 20)
    atap_pelana(cx - 3.4, cy + .8, z + 2.4, 4.6, 3.4, 1.4, genting(), 0, .5); kotak(cx - 3.4, cy + .8, z - .1, 4.6, 3.4, 2.5, bahan("cat-e4d3b4", "e4d3b4", .85, ragam=.1), .03); klp = [kelapa(7 + i, 1.2, "kelapa-p%d" % i) for i in range(2)]; ket = pohon_ketapang(7.5, nama="ketapang-p")
    for x, y in ((-9, -2.4), (-7.4, 3.4), (-1, -4.4), (8.4, -2.6), (9.4, 1.6), (4.6, -5)): cetak(G.choice(klp), cx + x, cy + y, AIR + .5, G.uniform(0, 6), G.uniform(.8, 1.))
    for x, y in ((-6.4, .4), (-.2, 3.2), (6.8, 2.6)): cetak(ket, cx + x, cy + y, AIR + .8, G.uniform(0, 6), G.uniform(.5, .66))
    k = bahan("kayu-bangku", "9a6b42", .7, ragam=.2, skala=6); kotak(cx - 5, cy - 11.5, AIR + .75, 1.3, 7, .12, k, .01); [tabung(cx - 5 + a, cy - 14.6 + b, AIR - .6, .09, 1.5, k, sisi=8) for a in (-.55, .55) for b in (0, 2.4, 4.8)]; perahu(cx - 7.4, cy - 13.4, AIR - .2, 1.5, "b9563f", "ece4d2")


# ---------- kota kecil di belakang ----------
def ruko(lantai, warna, n=3):
    """Deret rumah toko: ciri jalan utama kota kecil di Indonesia."""
    k = bahan("ruko-" + warna, warna, .85, ragam=.1); g = kaca("kaca-ruko", "263033", 1.5, 3.2, .5); pt = bahan("rolling", "8f9694", .55, .3, .06); l = 4.6; H = lantai * 3.3; ob = [kotak(0, 0, 0, n * l, 9, H, k, .03), kotak(0, 0, H, n * l, 9, .55, k, .02), kotak(0, 0, H + .02, n * l - .5, 8.5, .54, bahan("dak", "a8a499", .95, ragam=.15), 0)]
    for i in range(n):
        x = -n * l / 2 + (i + .5) * l; ob += [kotak(x, -4.53, 0, 3.7, .1, 2.5, pt if G.random() < .6 else g, 0), kotak(x, -5.2, 2.75, 4.3, 1.5, .1, bahan("kanopi-" + str(i % 3), ("7b5a49", "49685c", "8a8378")[i % 3], .8), 0), kotak(x, -4.6, 3.0, 4.0, .16, .85, bahan("papan-toko-" + str(G.randrange(5)), G.choice(("c44536", "e0a83a", "2f6f8f", "f0ece2", "3d7a55")), .6, ragam=.04), .01)]
        for f in range(1, lantai): ob += [kotak(x + q, -4.53, f * 3.3 + 1.0, 1.4, .1, 1.5, g, 0) for q in (-1, 1)]
    for f in range(lantai): ob += [kotak(n * l / 2 + .03, q, f * 3.3 + 1.0, .1, 1.3, 1.4, g, 0) for q in (-2.6, 0, 2.6)]
    if lantai > 2: ob += [tabung(n * l / 2 - 1.6, 2.4, H + .5, .8, 1.4, bahan("tandon", "d98a3d", .6, ragam=.05), sisi=18, tumpul=.1)]
    bpy.context.view_layer.update(); return simpan(gabung(ob, "ruko"))


def masjid_jamik(x, y):
    """Masjid Jamik Bengkulu, atap tumpang tiga rancangan Bung Karno."""
    k = bahan("putih-tugu", "ebe6da", .85, ragam=.1, skala=.8); g = genting(); kc = kaca("kaca-rumah", "2c3432", 1.4, 3, .7); h = bahan("hijau-kusen", "2f6b58", .5, ragam=.06); kotak(x, y, 0, 24, 22, .5, bahan("beton-tepi", "c4bcac", .9, ragam=.15), .03); kotak(x, y + 2, .5, 14, 14, 4.4, k, .03); kotak(x, y - 7.4, .5, 11, 5, 3.4, k, .03)
    z = 4.9
    for r, t in ((16.4, 2.4), (10.4, 2.4), (5.4, 3.0)): a = r / 2; b = a * (.62 if t < 3 else .02); lereng([(x - a, y + 2 - a), (x + a, y + 2 - a), (x + a, y + 2 + a), (x - a, y + 2 + a)], [(x - b, y + 2 - b), (x + b, y + 2 - b), (x + b, y + 2 + b), (x - b, y + 2 + b)], z, t, g); z += t; kotak(x, y + 2, z - .5, b * 1.86, b * 1.86, 1.2, k, 0) if t < 3 else None; z += .5 if t < 3 else 0
    tabung(x, y + 2, z - .1, .09, 1.5, bahan("emas-jalur", "f0c063", .32, .55, .04, skala=3), .02, 8); atap_pelana(x, y - 7.6, 3.9, 12, 6, 2.3, g, 0, .6)
    for i in range(5): kotak(x - 4.4 + i * 2.2, y - 9.94, .5, .5, .3, 3.2, h, .02); kotak(x + 7.03, y - 3 + i * 2.4, 1.6, .1, 1.2, 2.2, kc, 0)
    tabung(x + 10, y + 9, 0, 1.1, 14, k, .95, 20); tabung(x + 10, y + 9, 14, 1.5, .3, h, sisi=20); tabung(x + 10, y + 9, 14.3, .8, 2.0, k, sisi=16); tabung(x + 10, y + 9, 16.3, 1.15, 1.9, g, .04, 16)


JALAN_Y = (43., 74., 105., 136.); JALAN_X = (-126., -84., -44., 17.5, 62., 108., 152., 197., 239.)
def kota():
    hj = bahan("rumput-dasar", "7d8f51", .95, ragam=.2, skala=.5); bt = bahan("beton-tepi", "c4bcac", .9, ragam=.15); prisma(KOTA, AIR - .4, -AIR - .1, bahan("talud", "9a958a", .95, ragam=.2, skala=.6, tonjol=.5), 0); prisma(KOTA, -.5, .49, hj, 0)
    kotak(244.6, 94, 0, 2.6, 112, .16, ubin("trotoar-pantai", "cdbfa6", "bfae92", "9d8d74", (.6, .3), .5), .03)
    aspal = bahan("aspal", "57565a", .95, ragam=.14, skala=.6, tonjol=.4); cat = bahan("cat-jalan", "e8e4d8", .8, ragam=.1); tr = bahan("trotoar-kota", "b9b1a1", .92, ragam=.12, skala=.8)
    for j in JALAN_Y: kotak(36, j, 0, 412, 7.2, .07, tr, 0); kotak(36, j, .0, 412, 4.8, .09, aspal, 0); [kotak(-168 + i * 4., j, .09, 1.7, .12, .012, cat, 0) for i in range(102)]
    for i in JALAN_X: y0 = -4 if i < -32 else 30 if i < 40 else 33 if i < 134 else 38; kotak(i, (y0 + 150) / 2, 0, 6.6, 150 - y0, .065, tr, 0); kotak(i, (y0 + 150) / 2, 0, 4.4, 150 - y0, .085, aspal, 0)
    ge, sr = genting(), ubin("seng-karat", "8d4a3c", "7d3f33", "5a2f28", (.36, 6.), 0, .7, .03, .7, .2); gt = ubin("genting-tua", "8a4a35", "773d2c", "4d281e", (.32, .22), .5, .88, .02, .8, .2)
    R_ = [simpan(rumah_kampung(0, 0, p, l, m, w)) for p, l, m, w in ((8.4, 7, ge, "e4d3b4"), (9.2, 7.4, gt, "f0e9da"), (7.6, 6.4, sr, "cfdcd2"), (8.8, 6.8, genting_hijau(), "f1e3c6"), (8.0, 7.2, ge, "c9d6da"), (9.6, 7.0, genting_lumut(), "ead9c9"), (7.4, 6.6, seng(), "e6cdbb"), (8.6, 7.4, ge, "ece6d6"))]
    T_ = [ruko(3, "e9dcc0"), ruko(2, "d8c3a5"), ruko(3, "c7d3cf"), ruko(2, "eee7d8", 4), ruko(3, "dcb9a0", 2), ruko(2, "b9c7b6")]; rin = pohon_rindang(8., 3.2, nama="rindang-k", n=2600); ket = pohon_ketapang(8, nama="ketapang-k"); klp = kelapa(8, 1.3, "kelapa-k"); sm = semak(.7, nama="semak-k")
    masjid_jamik(-66, 58); isi = [persegi(-80, 44, -52, 73)]; bebas = lambda x, y, r: not any(dalam((x, y), q) for q in isi) and all(abs(x - i) > 3.3 + r for i in JALAN_X) and all(abs(y - j) > 3.6 + r for j in JALAN_Y)
    pasang = 0
    for b, (y0, y1) in enumerate(((3, 39), (46.6, 70.4), (77.6, 101.4), (108.6, 132.4))):
        for xa, xb in zip((-168,) + JALAN_X, JALAN_X + (246,)):
            a, z = xa + 3.6, xb - 3.6
            if b == 0 and z > -32: continue
            baris = [y0 + 5.6, y1 - 5.2] if b else [6, 17.5, 29.5]
            for bi, y in enumerate(baris):
                toko = b == 1 and bi == 0; x = a + (7.5 if toko else 5.2)
                while x < z - 4:
                    if toko: t = G.choice(T_); w = t.dimensions.x; (cetak(t, x, y + .6, 0, 0, 1) if x + w / 2 < z and bebas(x, y, 0) and bebas(x + w / 2 - 1, y, 0) else None); x += w + G.choice((.0, .3, 3.4))
                    elif G.random() < .86 and bebas(x, y, 1.5): cetak(G.choice(R_), x, y + G.uniform(-.7, .7), 0, G.choice((0, 0, 0, math.pi / 2, math.pi)) + G.uniform(-.03, .03), G.uniform(.92, 1.12)); pasang += 1; x += G.uniform(10.2, 13)
                    else: cetak(G.choice((rin, ket)), x, y, 0, G.uniform(0, 6), G.uniform(.7, 1.1)) if bebas(x, y, 0) else None; x += 6.5
    for i in range(430):
        x, y = G.uniform(-168, 243), G.uniform(2 if G.random() < .3 else 40, 146)
        if (x > -34 and y < 40) or not bebas(x, y, .4): continue
        cetak(G.choice((rin, rin, ket, klp, sm, sm)), x, y, 0, G.uniform(0, 6), G.uniform(.55, 1.05))
    for x in range(-160, 244, 9): cetak(ket if x % 2 else rin, x + G.uniform(-1, 1), 39.6, 0, G.uniform(0, 6), G.uniform(.45, .62)) if x < -36 or x > 42 and bebas(x, 60, 0) and x > 140 else None
    for i in range(26): j = G.choice(JALAN_Y[:3]); mobil(G.uniform(-150, 232), j + G.choice((-1.15, 1.15)), G.choice(("e8e5dd", "3a4045", "a8242a", "c9ccce", "d9b13b", "2f5d8a")), 0)
    for i in range(-160, 240, 22): lampu_jalan(i, 40.0, math.pi / 2, kuat=70); lampu_jalan(i + 11, 71.0, math.pi / 2, kuat=60)
    # jalur dari papan CodeIn ke rumah warga: komunitasnya memang tinggal di kota ini
    e = bahan("emas-jalur", "f0c063", .32, .55, .04, skala=3); al = bahan("alur-jalur", "33302a", .7, ragam=.1); sr_ = bahan("serat", "1677ff", .35, ragam=0, nyala="1a7dff", kuat=3.2, selalu=.55)
    for t in WARGA: pita_jalur(t, .95, .06, .07, al); pita_jalur(t, .6, .09, .07, e); pita_jalur(t, .16, .11, .07, sr_); u = t[-1]; tabung(*u, .06, 1.0, .12, e, sisi=24); tabung(*u, .1, .42, .12, sr_, sisi=20)
WARGA = [[(172, 37.6), (172, 38.6), (174.4, 41), (174.4, 47.6), (176.8, 50)], [(190, 37.6), (190, 44), (193.4, 47.4), (193.4, 77), (189, 81.4)], [(146, 37.6), (146, 41), (148.8, 43.8), (148.8, 78), (144.4, 82.4)], [(226, 37.6), (226, 45), (230, 49), (230, 52)]]


def balok_air():
    """Di ujung kanan, lautnya ikut pecah jadi piksel."""
    W = [bahan("pa" + str(i), c, .35, ragam=.04) for i, c in enumerate(("4c8c87", "5f9d95", "79b0a4", "3f7f7c", "9cc7ba"))]
    for i in range(330):
        t = G.random() ** 1.5; x = round(288 + t * 26); y = round(G.uniform(-44, 26)); s = G.choice((1, 1, 2)); 
        if G.random() < t * .55: continue
        kotak(x, y, AIR - .3, s - .06, s - .06, .34 + G.choice((0, .1, .22)), G.choice(W), .02)


def buat(): laut_dan_pasir(); pantai(); tumpal(); pulau_tikus(); kota(); balok_air()

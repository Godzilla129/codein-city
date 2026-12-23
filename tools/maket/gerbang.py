"""Bagian 4: gerbang ke CodeIn City. Dunia maket pelan-pelan pecah jadi balok piksel di sekitar gerbangnya."""
import os
from dasar import *
from alat import _obj, _mesh, _daun
X0, X1, Y0, Y1 = 250, 292, -30, 12
TINGGI = 18


def layar_kota():
    m = bpy.data.materials.new("layar-kota"); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; b = n["Principled BSDF"]; i = n.new("ShaderNodeTexImage"); i.image = bpy.data.images.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), "kota.png")); i.interpolation = "Closest"
    l.new(i.outputs[0], b.inputs["Base Color"]); l.new(i.outputs[0], b.inputs["Emission Color"]); v = n.new("ShaderNodeValue"); v.name = "NYALA"; v["kuat"] = .55; v["selalu"] = .35; l.new(v.outputs[0], b.inputs["Emission Strength"]); b.inputs["Roughness"].default_value = .4; return m


def buat():
    alas(PETA["gerbang"], None, tanah=False); g = bahan("grafit", "2b3035", .5, .45, .05); bt = bahan("beton-tepi", "c4bcac", .9, ragam=.15)
    kotak(263, -9, 0, 26, 5.0, .07, ubin("jalur-codein", "cfcac0", "c4bfb4", "8f8a80", (2.4, .6), .5, .85, .015, .25), .01)
    gx, gy = 268, 1.0; W, H, D = 17, 15.5, 2.6
    for i in range(5): kotak(gx, gy - .5 - (4 - i) * .55, i * .24, W + 7 - i * .5, 5.4 - i * .0, .24, bt, .02)
    z = 1.2
    for s in (-1, 1): kotak(gx + s * (W / 2 - 1), gy, z, 2, D, H - 2.02, g, .05)
    kotak(gx, gy, z + H - 2, W, D, 2, g, .08); b = bahan("biru-gerbang", "1677ff", .35, ragam=0, nyala="2a86ff", kuat=7, selalu=1.1)
    for s in (-1, 1): kotak(gx + s * (W / 2 - 2.06), gy - D / 2 + .3, z, .12, .12, H - 2, b, 0)
    kotak(gx, gy - D / 2 + .3, z + H - 2.12, W - 4, .12, .12, b, 0)
    x0, x1, z0, z1 = gx - W / 2 + 2, gx + W / 2 - 2, z, z + H - 2; me = bpy.data.meshes.new("layar"); me.from_pydata([(x0, gy - .2, z0), (x1, gy - .2, z0), (x1, gy - .2, z1), (x0, gy - .2, z1)], [], [(0, 1, 2, 3)]); u = me.uv_layers.new(); a = (x1 - x0) / (z1 - z0) / (960 / 600)
    for k, c in enumerate(((.5 - a / 2, 0), (.5 + a / 2, 0), (.5 + a / 2, 1), (.5 - a / 2, 1))): u.data[k].uv = c
    _obj("layar", me, layar_kota()); tulisan("CODEIN CITY", gx, gy - D / 2 - .06, z + H - 1.55, 1.15, bahan("huruf-putih", "f2f2ee", .5, ragam=0, nyala="fff4e2", kuat=2.2), tebal=.1, berkas=GF + "ArchivoBlack-Regular.ttf", spasi=1.05)
    import papan_sirkuit as ps
    b2 = bahan("serat", "1677ff", .35, ragam=0, nyala="1a7dff", kuat=3.2, selalu=.55); pita_jalur([(249, -12.6)] + ps.UTAMA["induk"][3:], .24, .0, .05, b2)
    # balok piksel: makin dekat gerbang dan tepi kanan makin besar dan makin lepas
    W1 = [bahan("pk" + str(i), c, .8, ragam=.04) for i, c in enumerate(("7a9a52", "6b8c47", "8aa861", "d8c8a4", "cbb78c", "4b8791"))]; T1 = [bahan("pt" + str(i), c, .8, ragam=.04) for i, c in enumerate(("4d7a42", "5a884b", "42693a"))]; ky = bahan("pkayu", "7a5636", .8); bg = [bahan("pbunga" + str(i), c, .7, ragam=0) for i, c in enumerate(("c98aa0", "ddb35a", "c9634f"))]; RR = random.Random(11)
    for i in range(44):
        for j in range(44):
            x, y = X0 + .5 + i, Y0 + .5 + j - 1; dt = max(0, (x - 276) / 14); dg = max(0, 1 - math.hypot(x - gx, (y - gy - 3) * 1.1) / 15); k = max(dt, dg * (1 if y > gy + 1.8 else 0))
            if abs(x - gx) < W / 2 + 4 and gy - 5.6 < y < gy + 1.8: continue
            if y < -5.6 and x < 277.5 and dt < .15: continue
            if RR.random() < k * 1.25 or (y > gy + 2 and RR.random() < .75):
                if x > 285.8 and RR.random() < (x - 285.8) / 7: continue
                z = RR.choice((0, 0, .12, .25, .5)) * (1 + dt); wx = W1[5] if abs((y + 18) - math.sin(x * .5) * 2) < 1.6 and x > 279 else (RR.choice(W1[3:5]) if abs(y + 9) < 2.6 else RR.choice(W1[:3])); kotak(x, y, -1.2 - RR.random() * 2.4 * dt + z if x > 285.8 else -.3, .98, .98, 1.2 if x > 285.8 else .3 + z + .06, wx, .02)
    for i in range(58): t = RR.random(); x = 286 + t * 11 + RR.uniform(-1, 1); y = RR.uniform(Y0 + 1, Y1 - 2); s = RR.choice((.9, .7, .5, .35)) * (1.15 - t * .5); kotak(x, y, RR.uniform(-3.4, 1.6 + t * 5), s, s, s, RR.choice(W1 + bg[:1]), .02, 0)
    def pohon(x, y, z, s=1.):
        for k in range(3): kotak(x, y, z + k * .8 * s, .8 * s, .8 * s, .8 * s, ky, .02)
        for a in range(-2, 3):
            for c in range(-2, 3):
                for e in range(4):
                    if abs(a) + abs(c) + abs(e - 1) * 1.1 < 3.7 and RR.random() < .93: kotak(x + a * .8 * s, y + c * .8 * s, z + (2.4 + e * .8) * s, .8 * s, .8 * s, .8 * s, RR.choice(T1), .02)
    for x, y, s in ((253.6, 7.4, .95), (259, 9.0, .8), (279.6, 7.6, 1.0), (283.4, 1.4, .85), (281.6, -14.2, .95), (283.2, -25, 1.05), (276.4, 9.4, .7)): pohon(x, y, .3, s)
    for i in range(34): x, y = RR.uniform(277.5, 285), RR.uniform(Y0 + 2, Y1 - 2); kotak(x, y, .45, .3, .3, .3, RR.choice(bg), .01)
    # komponen papan di sekitar gerbang
    rin = pohon_rindang(8.5, 3.4); ket = pohon_ketapang()
    kapasitor(252.4, -23.4, 1.6, 1.1, pohon=ket, putar=1, skala=.7); kapasitor(274.8, -22.6, 1.5, 1.0, pohon=rin, putar=2, skala=.56); kapasitor(262.6, -24.6, 1.1, 2.4); kapasitor(265.4, -24.6, 1.1, 2.4); kapasitor(268.2, -24.6, 1.1, 2.4)
    cip(258.6, -20.8 + .4, 5.2, 3.8, 5, 0, "CC-26"); resistor(271.4, -17.4, "472", math.pi / 2); resistor(274.4, -16.6, "103", math.pi / 2); kristal(253.4, 16.0, -math.pi / 4)
    for x in (253, 263, 274): lampu_jalan(x, -12.2, math.pi / 2, z=.02)
    for i, (x, y, r, bj, c, j) in enumerate(((264.4, -7.6, 1.3, "e6e1d6", "2f3338", None), (265.4, -7.9, 1.4, "a5402f", "3b4048", "d9cdb9"), (271.4, -6.6, 1.9, "3f6b5d", "39322d", None), (258, -10.2, .1, "d9a441", "2c3035", None))): orang(x, y, .08, r, bj, c, kulit=i % 4, jilbab=j, tas="39424a" if i % 2 else None)
    lampu(gx, gy - 3.5, 7, 900, "bcd8ff", 1.5)

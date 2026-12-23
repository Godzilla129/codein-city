"""Yang dipakai semua bagian peta: garis luar dan papannya, komponen elektronik, lampu, bangku, motor, pagar."""
from alat import *
from alat import _obj, _mesh, _daun
import os
GF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "huruf") + "/"


TEBAL = 3.0
AIR = -2.2                      # muka laut: papannya berdiri di air seperti dermaga, jadi lapisan tembaganya tetap terlihat
def lunak(a, b, x): t = max(0., min(1., (x - a) / (b - a))); return t * t * (3 - 2 * t)
def garis_pantai(x):
    """Letak y garis air. Dari kiri: Pantai Panjang, pantai di muka benteng, pantai di kaki kampus, lalu masuk ke bawah papan CodeIn."""
    kiri = -19.6 + 1.2 * math.sin(x * .15 + 1) + .55 * math.sin(x * .43) - 7 * lunak(-40, -170, x); kampus = -43.4 + 1.1 * math.sin(x * .13) + .5 * math.sin(x * .37 + 1)
    return kiri + (kampus - kiri) * lunak(27, 47, x) + 20 * lunak(112, 131, x)
def tinggi_pasir(x, y):
    d = y - garis_pantai(x); k = lunak(30, 48, x); t = AIR + d * (.27 + (.085 - .27) * k) if d > 0 else AIR + d * .16
    return max(AIR - 1.6, min(-.04 - 1.1 * k, t)) + (.05 * math.sin(x * 1.3 + y) if .5 < d < 6 else 0)


def lapis_tanah(): return bahan("tanah", "5a4634", .95, ragam=.25, skala=1.4, tonjol=.5)


def sisi_papan():
    """Tepi papan sirkuit: serat kaca gelap dengan lapisan tembaga tipis di antaranya, sama di seluruh peta."""
    if "sisi-papan" in BAHAN: return BAHAN["sisi-papan"]
    m = bpy.data.materials.new("sisi-papan"); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; b = n["Principled BSDF"]; g = n.new("ShaderNodeNewGeometry"); p = n.new("ShaderNodeSeparateXYZ"); l.new(g.outputs["Position"], p.inputs[0])
    r = n.new("ShaderNodeMapRange"); r.inputs["From Min"].default_value = -TEBAL; r.inputs["From Max"].default_value = 0; l.new(p.outputs[2], r.inputs["Value"])
    def tangga(titik):
        c = n.new("ShaderNodeValToRGB"); e = c.color_ramp; e.interpolation = "CONSTANT"; e.elements[0].position = 0; e.elements[0].color = srgb(titik[0][1]); e.elements[1].position = titik[1][0]; e.elements[1].color = srgb(titik[1][1])
        for q, w in titik[2:]: e.elements.new(q).color = srgb(w)
        l.new(r.outputs[0], c.inputs[0]); return c
    T, F, K = "c9974a", "2b332f", "1d3d31"; pita = [(0, K), (.05, F), (.24, T), (.262, F), (.44, T), (.462, F), (.64, T), (.662, F), (.95, K)]
    l.new(tangga(pita).outputs[0], b.inputs["Base Color"]); l.new(tangga([(q, "ffffff" if w == T else "000000") for q, w in pita]).outputs[0], b.inputs["Metallic"]); b.inputs["Roughness"].default_value = .42; BAHAN["sisi-papan"] = m; return m


def alas(poli, atas, tanah=True):
    """Satu potong peta. Semua potong saling menempel, jadi dari luar terlihat sebagai satu papan sirkuit yang di sisi Bengkulu tertutup tanah."""
    if tanah: prisma(poli, -TEBAL, TEBAL - .5, sisi_papan(), 0); prisma(poli, -.5, .48, lapis_tanah(), 0); prisma(poli, -.02, .02, atas, 0)
    else: prisma(poli, -TEBAL, TEBAL - .02, sisi_papan(), 0); muka_papan(poli)


def muka_papan(poli, z=0.):
    """Muka papan: gambar jalur dari papan_sirkuit.py, bagian emasnya benar-benar logam."""
    import os, papan_sirkuit as ps
    if "muka-papan" not in BAHAN:
        m = bpy.data.materials.new("muka-papan"); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; b = n["Principled BSDF"]; w = n.new("ShaderNodeTexImage"); w.image = bpy.data.images.load(os.path.join(ps.D, "papan-warna.png")); e = n.new("ShaderNodeTexImage"); e.image = bpy.data.images.load(os.path.join(ps.D, "papan-logam.png")); e.image.colorspace_settings.name = "Non-Color"
        l.new(w.outputs[0], b.inputs["Base Color"]); k = n.new("ShaderNodeMath"); k.operation = "MULTIPLY"; k.inputs[1].default_value = .55; l.new(e.outputs[0], k.inputs[0]); l.new(k.outputs[0], b.inputs["Metallic"]); r = n.new("ShaderNodeMapRange"); r.inputs["To Min"].default_value = .46; r.inputs["To Max"].default_value = .3; l.new(e.outputs[0], r.inputs["Value"]); l.new(r.outputs[0], b.inputs["Roughness"])
        y = n.new("ShaderNodeTexImage"); y.image = bpy.data.images.load(os.path.join(ps.D, "papan-nyala.png")); y.image.colorspace_settings.name = "Non-Color"; v = n.new("ShaderNodeValue"); v.name = "NYALA"; v["kuat"] = .22; v["selalu"] = 0.; q = n.new("ShaderNodeMath"); q.operation = "MULTIPLY"; l.new(y.outputs[0], q.inputs[0]); l.new(v.outputs[0], q.inputs[1]); l.new(q.outputs[0], b.inputs["Emission Strength"]); b.inputs["Emission Color"].default_value = srgb("6fe3b8"); BAHAN["muka-papan"] = m
    me = bpy.data.meshes.new("muka"); me.from_pydata([(x, y, z) for x, y in poli], [], [tuple(range(len(poli)))]); u = me.uv_layers.new()
    for k, (x, y) in enumerate(poli): u.data[k].uv = ((x - ps.X0) / (ps.X1 - ps.X0), (y - ps.Y0) / (ps.Y1 - ps.Y0))
    return _obj("muka", me, BAHAN["muka-papan"])


# garis luar peta: satu papan, sudutnya dipotong 45 derajat seperti papan sirkuit sungguhan
BATAS = [(126, -33), (129, -30), (129, -22), (133, -18), (133, -3), (129, 1), (129, 12), (134, 17), (134, 33)]          # peralihan dari tanah ke papan
PETA = {"bengkulu": [(-32, -11.6), (38, -11.6), (38, 30), (-32, 30)], "umb": [(38, -30), (41, -33)] + BATAS + [(41, 33), (38, 30)], "codein": BATAS + [(139, 38), (232, 38), (248, 22), (248, -30), (236, -42), (135, -42)], "gerbang": [(248, -30), (286, -30), (286, 12), (258, 12), (248, 22)]}


# ---------- komponen: perabot jalanannya papan ----------
def aluminium(): return bahan("aluminium", "c6cacc", .32, .85, .03)
def kapasitor(x, y, r=1.1, h=2.2, warna="23292d", pohon=None, putar=0., skala=.42):
    """Kapasitor. Kalau diisi pohon, dia jadi pot."""
    tabung(x, y, 0, r * 1.12, .18, bahan("alas-komponen", "17191b", .6), sisi=8); tabung(x, y, .18, r, h - .18, bahan("selubung-" + warna, warna, .35, ragam=.03), sisi=40, tumpul=.06)
    o = kotak(x + r * .72, y - r * .62, .3, .42, .1, h - .5, bahan("setrip", "d8d5cb", .5, ragam=0), 0, math.pi / 4)
    if pohon: tabung(x, y, h - .02, r * .86, .04, bahan("tanah-bak", "4a3a2b", .95), sisi=32); cetak(pohon, x, y, h, putar, skala)
    else: tabung(x, y, h - .01, r * .9, .05, aluminium(), sisi=40); [kotak(x, y, h + .03, r * 1.3, .05, .02, bahan("gelap", "17150f", .95), 0, a) for a in (.6, .6 + math.pi / 2)]


def resistor(x, y, kode="103", rot=0., s=1.):
    ob = [kotak(0, 0, .1, 2.0 * s, 1.5 * s, .7 * s, bahan("resistor", "1d1f21", .4, ragam=.04), .05)]
    for q in (-1, 1): ob.append(kotak(q * 1.22 * s, 0, .05, .5 * s, 1.52 * s, .8 * s, aluminium(), .06))
    t = tulisan(kode, 0, -.28 * s, .81 * s + .1, .62 * s, bahan("cetak-putih", "e9e6dd", .6, ragam=0), tebal=.01, berkas=GF + "ArchivoBlack-Regular.ttf", tegak=False); ob.append(t); bpy.context.view_layer.update(); o = gabung(ob, "resistor"); o.location = (x, y, 0); o.rotation_euler = (0, 0, rot); return o


def cip(x, y, w=5., d=3.6, n=5, rot=0., teks=None):
    ob = [kotak(0, 0, .22, w, d, .95, bahan("cip", "1b1e20", .38, ragam=.04), .06), tabung(-w / 2 + .5, -d / 2 + .5, 1.16, .2, .02, bahan("titik-cip", "3a3f42", .5), sisi=20)]
    for i in range(n):
        for s in (-1, 1): u = -w / 2 + (i + .5) * w / n; ob += [kotak(u, s * (d / 2 + .3), .45, .34, .6, .12, aluminium(), .01), kotak(u, s * (d / 2 + .56), 0, .34, .12, .5, aluminium(), .01), kotak(u, s * (d / 2 + .85), 0, .34, .6, .1, aluminium(), .01)]
    if teks: ob.append(tulisan(teks, .1, -.32, 1.175, .8, bahan("cetak-putih", "e9e6dd", .6, ragam=0), tebal=.01, berkas=GF + "ArchivoBlack-Regular.ttf", tegak=False))
    bpy.context.view_layer.update(); o = gabung(ob, "cip"); o.location = (x, y, 0); o.rotation_euler = (0, 0, rot); return o


def kristal(x, y, rot=0.):
    o = gabung([kotak(0, 0, .1, 3.4, 1.4, .95, aluminium(), .42, ruas=4), kotak(0, 0, 0, 3.7, 1.7, .14, aluminium(), .05)], "kristal"); o.location = (x, y, 0); o.rotation_euler = (0, 0, rot); return o


def pita_jalur(titik, lebar, z, tebal, mat, nama="jalur"):
    """Jalur datar mengikuti titik, sambungannya lancip di belokan."""
    P = [Vector(p) for p in titik]; ki, ka = [], []
    for i, p in enumerate(P):
        a = (p - P[i - 1]).normalized() if i else (P[1] - p).normalized(); b = (P[i + 1] - p).normalized() if i < len(P) - 1 else a; n = Vector((-(a + b).y, (a + b).x)).normalized(); k = lebar / 2 / max(.3, n.dot(Vector((-a.y, a.x)))); ki.append(tuple(p + n * k)); ka.append(tuple(p - n * k))
    return prisma(ka + ki[::-1], z, tebal, mat, 0)


def jalan(titik, z, tebal, mat): return prisma(titik, z, tebal, mat, .02)


def lampu_jalan(x, y, arah=0., tinggi=4.2, kuat=90, z=0.):
    h = bahan("besi-hitam", "24272a", .45, .5, .04); w = bahan("bohlam", "fff1d6", .4, ragam=0, nyala="ffcf8f", kuat=14)
    tabung(x, y, z, .13, .25, h, sisi=12); tabung(x, y, z, .05, tinggi, h, .04, 10); dx, dy = math.cos(arah), math.sin(arah)
    pipa([(x, y, z + tinggi - .05), (x + dx * .25, y + dy * .25, z + tinggi + .12), (x + dx * .85, y + dy * .85, z + tinggi + .12)], .032, h); o = kotak(x + dx * .85, y + dy * .85, z + tinggi + .02, .5, .2, .08, h, .02, arah); kotak(x + dx * .85, y + dy * .85, z + tinggi - .005, .4, .14, .03, w, 0, arah); lampu(x + dx * .85, y + dy * .85, z + tinggi - .25, kuat)


def bangku(x, y, rot=0., z=0.):
    k = bahan("kayu-bangku", "9a6b42", .7, ragam=.2, skala=6); h = bahan("besi-hitam", "24272a", .45, .5, .04); ob = []
    for i in range(3): ob.append(kotak(0, -.16 + i * .16, .42, 1.7, .13, .045, k, .01))
    for i in range(2): ob.append(kotak(0, .27, .58 + i * .17, 1.7, .04, .13, k, .01))
    for s in (-.7, .7): ob += [kotak(s, 0, 0, .05, .42, .42, h, .01), kotak(s, .25, .4, .05, .04, .45, h, .01)]
    o = gabung(ob, "bangku"); o.location = (x, y, z); o.rotation_euler = (0, 0, rot); return o


def motor(warna="b23b34"):
    """Motor bebek parkir. Tanpa ini kampus Indonesia tidak terasa benar."""
    b = bahan("bodi-" + warna, warna, .3, .1, .03); h = bahan("karet", "1c1d1f", .8, ragam=0); g = bahan("baja", "a9adb0", .35, .8, 0); ob = []
    for x in (-.6, .6):
        o = tabung(0, 0, 0, .28, .1, h, sisi=18); o.rotation_euler = (math.pi / 2, 0, 0); o.location = (x, .05, .28); ob.append(o); o = tabung(0, 0, 0, .15, .11, g, sisi=14); o.rotation_euler = (math.pi / 2, 0, 0); o.location = (x, .055, .28); ob.append(o)
    ob += [kotak(-.3, 0, .5, .8, .2, .25, b, .07, ruas=2), kotak(-.32, 0, .74, .72, .24, .09, h, .03, ruas=2), kotak(.12, 0, .32, .35, .14, .22, b, .04), kotak(-.05, 0, .25, .4, .2, .22, g, .04)]
    q = kotak(.42, 0, .4, .14, .28, .52, b, .05, ruas=2); q.rotation_euler = (0, -.3, 0); ob.append(q); ob += [pipa([(.6, 0, .28), (.42, 0, .98)], .03, g), pipa([(.36, -.3, 1.0), (.42, 0, 1.0), (.36, .3, 1.0)], .018, h), kotak(.5, 0, .84, .1, .14, .12, bahan("bohlam-mati", "e9e6dc", .2, ragam=0), .03)]
    return simpan(gabung(ob, "motor"))


def pagar(titik, tinggi=1.0, mat=None, jarak=1.6, z=0., palang=3):
    h = mat or bahan("besi-hitam", "24272a", .45, .5, .04)
    for a, b in zip(titik, titik[1:]):
        v = Vector((b[0] - a[0], b[1] - a[1], 0)); n = max(1, round(v.length / jarak))
        for i in range(n + 1): p = Vector((*a[:2], 0)) + v * i / n; tabung(p.x, p.y, z, .03, tinggi, h, sisi=8)
        for k in range(palang): t = z + tinggi * (k + 1) / palang - .02; pipa([(*a[:2], t), (*b[:2], t)], .018 if k < palang - 1 else .035, h, 6)

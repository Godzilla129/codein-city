"""Bagian 1: Bengkulu. Benteng Marlborough (denah kura-kura), Tugu Thomas Parr, rumah Bubungan Lima, Pantai Panjang."""
from dasar import *
from alat import _obj, _mesh, _daun
X0, X1, Y0, Y1 = -32, 38, -30, 30
def garis_pantai(x): return -17.2 + 1.2 * math.sin(x * .15 + 1) + .55 * math.sin(x * .43)


def plester_tua():
    if "plester-tua" in BAHAN: return BAHAN["plester-tua"]
    m = bpy.data.materials.new("plester-tua"); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; b = n["Principled BSDF"]; b.inputs["Roughness"].default_value = .92
    g = n.new("ShaderNodeNewGeometry"); u = n.new("ShaderNodeMapping"); u.inputs["Scale"].default_value = (1.1, 1.1, .22); s = n.new("ShaderNodeTexNoise"); s.inputs["Scale"].default_value = 1.; s.inputs["Detail"].default_value = 8; s.inputs["Roughness"].default_value = .62
    l.new(g.outputs["Position"], u.inputs[0]); l.new(u.outputs[0], s.inputs["Vector"]); c = n.new("ShaderNodeValToRGB"); e = c.color_ramp; e.elements[0].position = .36; e.elements[0].color = srgb("6d685b"); e.elements[1].position = .6; e.elements[1].color = srgb("ddd6c6"); e.elements.new(.47).color = srgb("b3ab99")
    l.new(s.outputs[0], c.inputs[0]); l.new(c.outputs[0], b.inputs["Base Color"]); v = n.new("ShaderNodeTexNoise"); v.inputs["Scale"].default_value = 5; v.inputs["Detail"].default_value = 6; l.new(g.outputs["Position"], v.inputs["Vector"])
    t = n.new("ShaderNodeBump"); t.inputs["Strength"].default_value = .4; t.inputs["Distance"].default_value = .08; l.new(v.outputs[0], t.inputs["Height"]); l.new(t.outputs[0], b.inputs["Normal"]); BAHAN["plester-tua"] = m; return m


def genting(nama="genting", a="a5533a", b_="8a4330"): return ubin(nama, a, b_, "5d2c20", (.32, .22), .5, .85, .02, .8, .2)


def atap_pelana(x, y, z, p, l, h, mat, rot=0., lebih=.5):
    """Atap pelana, bubungan sejajar panjang p."""
    bm = bmesh.new(); a, b = p / 2 + lebih, l / 2 + lebih; t = .14
    for s in (1, -1):
        v = [(-a, s * b, 0), (a, s * b, 0), (a, 0, h), (-a, 0, h)]; q = [bm.verts.new(i) for i in v] + [bm.verts.new((i[0], i[1], i[2] + t)) for i in v]
        for f in ((0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)): bm.faces.new([q[k] for k in f])
    return _obj("pelana", _mesh(bm), mat, (x, y, z), rot)


def air():
    m = bpy.data.materials.new("air"); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; b = n["Principled BSDF"]; b.inputs["Roughness"].default_value = .12; b.inputs["Specular IOR Level"].default_value = .6
    a = n.new("ShaderNodeAttribute"); a.attribute_name = "dalam"; c = n.new("ShaderNodeValToRGB"); e = c.color_ramp; e.elements[0].position = 0; e.elements[0].color = srgb("b9bfa6"); e.elements[1].position = 1; e.elements[1].color = srgb("2f5f5c")
    for q, w in ((.12, "8fb0a0"), (.38, "5f938a"), (.7, "42776f")): e.elements.new(q).color = srgb(w)
    l.new(a.outputs["Fac"], c.inputs[0]); f = n.new("ShaderNodeAttribute"); f.attribute_name = "busa"; g = n.new("ShaderNodeNewGeometry"); s = n.new("ShaderNodeTexNoise"); s.inputs["Scale"].default_value = 1.7; s.inputs["Detail"].default_value = 6; l.new(g.outputs["Position"], s.inputs["Vector"])
    k = n.new("ShaderNodeMath"); l.new(f.outputs["Fac"], k.inputs[0]); l.new(s.outputs[0], k.inputs[1]); r = n.new("ShaderNodeMapRange"); r.inputs["From Min"].default_value = 1.0; r.inputs["From Max"].default_value = 1.16; l.new(k.outputs[0], r.inputs["Value"])
    x = n.new("ShaderNodeMix"); x.data_type = "RGBA"; l.new(r.outputs[0], x.inputs[0]); l.new(c.outputs[0], x.inputs[6]); x.inputs[7].default_value = srgb("f3f1ea"); l.new(x.outputs[2], b.inputs["Base Color"])
    w = n.new("ShaderNodeTexNoise"); w.inputs["Scale"].default_value = .8; w.inputs["Detail"].default_value = 5; u = n.new("ShaderNodeMapping"); u.inputs["Scale"].default_value = (.5, 1.4, 1); l.new(g.outputs["Position"], u.inputs[0]); l.new(u.outputs[0], w.inputs["Vector"])
    t = n.new("ShaderNodeBump"); t.inputs["Strength"].default_value = .5; t.inputs["Distance"].default_value = .25; l.new(w.outputs[0], t.inputs["Height"]); l.new(t.outputs[0], b.inputs["Normal"]); return m


def pantai():
    # pasir: turun pelan dari trotoar ke dasar laut
    pasir = bahan("pasir", "d9c6a0", .95, ragam=.12, skala=.7, tonjol=.5); nx, ny = 128, 44; bm = bmesh.new(); V = []
    def tinggi(x, y):
        g = garis_pantai(x); d = (y - g)
        return max(-2.0, min(-.03, -.95 + d * .16 if d > 0 else -.95 + d * .16)) + (.05 * math.sin(x * 1.3 + y) if -8 < d < 6 and d > .5 else 0)
    for i in range(nx + 1):
        for j in range(ny + 1): x = X0 + (X1 - X0) * i / nx; y = Y0 + (-11.6 - Y0) * j / ny; V.append(bm.verts.new((x, y, tinggi(x, y))))
    for i in range(nx):
        for j in range(ny): a = i * (ny + 1) + j; bm.faces.new((V[a], V[a + ny + 1], V[a + ny + 2], V[a + 1]))
    o = _obj("pasir", _mesh(bm), pasir, halus=True)
    # isi tanah di bawah pasir
    for i in range(nx):
        x0, x1 = X0 + (X1 - X0) * i / nx, X0 + (X1 - X0) * (i + 1) / nx
    prisma(persegi(X0, Y0, X1, -11.6), -TEBAL, TEBAL - 2.3, sisi_papan(), 0); kotak((X0 + X1) / 2, Y0 + .1, -2.3, X1 - X0, .2, .35, pasir, 0)
    # air: permukaan bergelombang dan sisi potongnya
    bm = bmesh.new(); nx, ny = 200, 60; V = []; D = []; B = []
    for i in range(nx + 1):
        x = X0 + (X1 - X0) * i / nx; g = garis_pantai(x) + .35
        for j in range(ny + 1):
            y = Y0 + (g - Y0) * j / ny; d = g - y; z = -.9 + .10 * math.sin(d * 1.1 + math.sin(x * .3) * 1.3) * min(1, d / 2); V.append(bm.verts.new((x, y, z))); D.append(min(1, d / 11))
            gel = max(math.exp(-(d / .75) ** 2), .82 * math.exp(-((d - 3.1 - .5 * math.sin(x * .33)) / .34) ** 2), .68 * math.exp(-((d - 6.4 - .7 * math.sin(x * .21 + 2)) / .3) ** 2)); B.append(gel * .78)
    for i in range(nx):
        for j in range(ny): a = i * (ny + 1) + j; bm.faces.new((V[a], V[a + ny + 1], V[a + ny + 2], V[a + 1]))
    me = bpy.data.meshes.new("air"); bm.to_mesh(me); bm.free(); a = me.attributes.new("dalam", "FLOAT", "POINT"); b = me.attributes.new("busa", "FLOAT", "POINT"); a.data.foreach_set("value", D); b.data.foreach_set("value", B); m = air(); _obj("air", me, m, halus=True)
    s = bahan("air-sisi", "3b6f69", .1, ragam=.12, skala=.4, spek=.6); panel([(X0, Y0 - .01, -1.97), (X1, Y0 - .01, -1.97), (X1, Y0 - .01, -.88), (X0, Y0 - .01, -.88)], s)


TAPAK = []
def bastion(cx, cy, sx, sy, mat, h):
    u = [(sx * -2.6, sy * -2.6), (sx * 6.2, sy * -1.2), (sx * 7.4, sy * 5.6), (sx * 5.6, sy * 7.4), (sx * -1.2, sy * 6.2)]; a = [(cx + p[0], cy + p[1]) for p in u]
    if sx * sy < 0: a = a[::-1]
    c = (sum(p[0] for p in a) / 5, sum(p[1] for p in a) / 5); t = [(c[0] + (p[0] - c[0]) * .94, c[1] + (p[1] - c[1]) * .94) for p in a]; lereng(a, t, 0, h, mat); TAPAK.append(a); return t


def benteng(cx, cy, rmp):
    P = plester_tua(); G = genting(); H = 4.1; hx, hy = 13.5, 10.5; W = 3.6
    for nn, (x0, y0, x1, y1) in enumerate(((-hx, -hy, hx, -hy + W), (-hx, hy - W, hx, hy), (-hx, -hy + W - .3, -hx + W, hy - W + .3), (hx - W, -hy + W - .3, hx, hy - W + .3))):
        a = [(cx + p[0], cy + p[1]) for p in persegi(x0, y0, x1, y1)]; m = ((x0 + x1) / 2 + cx, (y0 + y1) / 2 + cy); b = [(p[0] - .3 * (1 if p[0] > cx + hx - .1 else -1 if p[0] < cx - hx + .1 else 0), p[1] - .3 * (1 if p[1] > cy + hy - .1 else -1 if p[1] < cy - hy + .1 else 0)) for p in a]; lereng(a, b, 0, H - .03 - nn * .015, P)
    top = []
    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)): top.append(bastion(cx + sx * (hx - 2.2), cy + sy * (hy - 2.2), sx, sy, P, H))
    # rumput di atas tembok dan pelataran
    hij = bahan("rumput-dasar", "7d8f51", .95, ragam=.2, skala=.5)
    for t in top:
        c = (sum(p[0] for p in t) / 5, sum(p[1] for p in t) / 5); q = [(c[0] + (p[0] - c[0]) * .8, c[1] + (p[1] - c[1]) * .8) for p in t]; prisma(q, H, .06, hij, 0); rumput(rmp, q, H + .05)
        for a, b in zip(t, t[1:] + t[:1]):   # tembok dada
            v = Vector((b[0] - a[0], b[1] - a[1])); m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); d = Vector((c[0] - m[0], c[1] - m[1])).normalized() * .3; kotak(m[0] + d.x, m[1] + d.y, H, v.length * .96, .55, .75, P, .06, math.atan2(v.y, v.x))
    for y in (-hy + .45, hy - .45): kotak(cx, cy + y, H - .1, 2 * hx - 7, .6, .8, P, .06)
    for x in (-hx + .45, hx - .45): kotak(cx + x, cy, H - .1, .6, 2 * hy - 7, .8, P, .06)
    hal = persegi(cx - hx + W, cy - hy + W, cx + hx - W, cy + hy - W); prisma(hal, .02, .05, hij, 0); rumput(rmp, hal, .06, [persegi(cx - 1.1, cy - hy, cx + 1.1, cy + hy)]); kotak(cx, cy, .03, 2.2, 2 * hy - 2 * W, .07, bahan("tanah-jalan", "b39c78", .95, skala=2), 0)
    d = bahan("dinding-krem", "e4dac6", .9, ragam=.14, skala=.6); pt = bahan("kayu-tua", "5a4231", .8)
    for x, y, p, l, r in ((-hx + W + 1.9, 0, 11.5, 3.4, math.pi / 2), (hx - W - 1.9, 0, 11.5, 3.4, math.pi / 2), (-4.6, hy - W - 1.7, 6.2, 3., 0), (5., hy - W - 1.7, 6.2, 3., 0)):
        kotak(cx + x, cy + y, 0, p, l, 3.1, d, .04, r); atap_pelana(cx + x, cy + y, 3.05, p, l, 1.75, G, r)
        for i in range(5):
            t = -p / 2 + 1.1 + i * (p - 2.2) / 4
            if r: kotak(cx + x + l / 2 * (1 if x < 0 else -1), cy + y + t, .1 if i == 2 else .9, .08, .8, 2. if i == 2 else 1.2, pt, .01)
            else: kotak(cx + x + t, cy + y - l / 2, .1 if i == 2 else .9, .8, .08, 2. if i == 2 else 1.2, pt, .01)
    # gerbang depan
    gb = bahan("gerbang", "8f9490", .85, ragam=.15); kotak(cx, cy - hy - .15, 0, 4.4, 1.1, 4.9, gb, .06); kotak(cx, cy - hy - .2, 4.9, 5.0, 1.4, .3, gb, .05); lereng([(cx - 2.3, cy - hy - .8), (cx + 2.3, cy - hy - .8), (cx + 2.3, cy - hy + .4), (cx - 2.3, cy - hy + .4)], [(cx - .05, cy - hy - .8), (cx + .05, cy - hy - .8), (cx + .05, cy - hy + .4), (cx - .05, cy - hy + .4)], 5.2, 1., gb)
    gl = bahan("gelap", "17150f", .95, ragam=0); kotak(cx, cy - hy - .68, 0, 1.9, .1, 2.2, gl, 0); o = tabung(0, 0, 0, .95, .1, gl, sisi=24); o.rotation_euler = (math.pi / 2, 0, 0); o.location = (cx, cy - hy - .63, 2.2)
    # ravelin: kepala kura-kura
    a = [(cx - 5.6, cy - hy - 3.4), (cx, cy - hy - 9.0), (cx + 5.6, cy - hy - 3.4)]; c = (cx, cy - hy - 5.2); lereng(a, [(c[0] + (p[0] - c[0]) * .92, c[1] + (p[1] - c[1]) * .92) for p in a], 0, 3.2, P); q = [(c[0] + (p[0] - c[0]) * .74, c[1] + (p[1] - c[1]) * .74) for p in a]; prisma(q, 3.2, .06, hij, 0); rumput(rmp, q, 3.24)
    for s, e in ((a[0], a[1]), (a[1], a[2])):
        v = Vector((e[0] - s[0], e[1] - s[1])); m = ((s[0] + e[0]) / 2, (s[1] + e[1]) / 2); d = Vector((c[0] - m[0], c[1] - m[1])).normalized() * .62; kotak(m[0] + d.x, m[1] + d.y, 3.2, v.length * .84, .5, .7, P, .06, math.atan2(v.y, v.x))
    kotak(cx, cy - hy - 2.1, 2.55, 2.0, 3.6, .18, pt, .02)
    for s in (-1, 1): pagar([(cx + s * .95, cy - hy - 3.8), (cx + s * .95, cy - hy - .6)], .9, pt, .8, 2.7, 2)
    # meriam
    bs = bahan("besi-tua", "33322f", .6, .5, .1)
    for i, t in enumerate(top[:2]):
        for k in (.42, .72): px = t[2][0] * k + t[3][0] * (1 - k); py = t[2][1] * k + t[3][1] * (1 - k); c0 = (sum(p[0] for p in t) / 5, sum(p[1] for p in t) / 5); vx, vy = px - c0[0], py - c0[1]; j = math.hypot(vx, vy); vx /= j; vy /= j; pipa([(px - vx * 2.3, py - vy * 2.3, H + .5), (px - vx * .6, py - vy * .6, H + .62)], .14, bs); kotak(px - vx * 1.9, py - vy * 1.9, H, .8, .5, .4, pt, .04, math.atan2(vy, vx))


def tugu_parr(x, y):
    w = bahan("putih-tugu", "ebe6da", .85, ragam=.1, skala=.8); ab = bahan("batu-abu", "a29b8d", .9, ragam=.16)
    for i in range(3): tabung(x, y, i * .22, 4.3 - i * .5, .22, ab, sisi=40, tumpul=.03)
    z = .66; tabung(x, y, z, 1.95, 4.3, w, sisi=8, rot=math.pi / 8)
    for i in range(8): a = i / 8 * 6.283 + math.pi / 8; tabung(x + math.cos(a) * 2.55, y + math.sin(a) * 2.55, z, .24, 3.9, ab, .2, 16); tabung(x + math.cos(a) * 2.55, y + math.sin(a) * 2.55, z + 3.75, .32, .18, w, sisi=16)
    tabung(x, y, z + 3.9, 2.95, .5, w, sisi=32, tumpul=.06); tabung(x, y, z + 4.4, 2.35, .45, w, sisi=32); bola(x, y, z + 4.8, 2.05, w, (1, 1, .82), 4, True); tabung(x, y, z + 6.4, .16, .5, w, sisi=12)
    gl = bahan("gelap", "17150f", .95, ragam=0)
    for a in (-math.pi / 2, 0): px, py = x + math.cos(a) * 1.83, y + math.sin(a) * 1.83; kotak(px, py, z, .1, 1.05, 1.9, gl, 0, a); o = tabung(0, 0, 0, .52, .1, gl, sisi=20); o.rotation_euler = (math.pi / 2, 0, a + math.pi / 2); o.location = (px - math.cos(a) * .05, py - math.sin(a) * .05, z + 1.9)


def rumah_bubungan(x, y, rot=0.):
    k = bahan("kayu-rumah", "8a5f3d", .8, ragam=.2, skala=3); t = bahan("kayu-tua", "5a4231", .8); g = genting(); c = math.cos(rot); s = math.sin(rot); P = lambda a, b: (x + a * c - b * s, y + a * s + b * c)
    for a in (-4.2, -1.4, 1.4, 4.2):
        for b in (-3., 0, 3.): kotak(*P(a, b), 0, .28, .28, 1.9, t, .02, rot)
    kotak(x, y, 1.8, 9.6, 7.2, .2, t, .02, rot); kotak(*P(0, .7), 2., 8.8, 5.2, 2.6, k, .03, rot)
    for i in range(4): kotak(*P(-3.2 + i * 2.13, -1.93), 2.6 if i != 2 else 2.05, .95, .1, 1.4 if i != 2 else 1.95, t, .01, rot)
    for i in range(3): kotak(*P(4.43, -.9 + i * 1.6), 2.6, .1, .9, 1.4, t, .01, rot)
    pagar([P(-4.7, -3.5), P(-.4, -3.5)], .8, k, .5, 2., 2); pagar([P(1.4, -3.5), P(4.7, -3.5), P(4.7, -2)], .8, k, .5, 2., 2)
    for i in range(6): kotak(*P(.5, -3.7 - i * .3), 1.7 - i * .3, 1.6, .32, .1, k, .01, rot)
    a, b = 5.4, 4.3; q = [P(-a, -b), P(a, -b), P(a, b), P(-a, b)]; e = [P(-3.4, -1.4), P(3.4, -1.4), P(3.4, 1.4), P(-3.4, 1.4)]; lereng(q, e, 4.5, 1.5, g); f = [P(-3.4, -.04), P(3.4, -.04), P(3.4, .04), P(-3.4, .04)]; lereng(e, f, 5.95, 1.9, g)


def rafflesia(x, y, r=1.7):
    m = bahan("raflesia", "a8412f", .7, ragam=.3, skala=3.2, tonjol=.4); p = bahan("raflesia-bintik", "e3b79c", .8, ragam=0); b = bahan("batu-abu", "a29b8d", .9); tabung(x, y, 0, r * 1.45, .35, b, sisi=36, tumpul=.05); tabung(x, y, .35, r * 1.2, .12, bahan("rumput-dasar", "7d8f51", .95), sisi=36)
    for i in range(5):
        a = i / 5 * 6.283 + .3; o = bola(x + math.cos(a) * r * .66, y + math.sin(a) * r * .66, .72, r * .5, m, (1.08, .92, .2), 3); o.rotation_euler = (0, -.22, a)
        for _ in range(11): u, v = R.uniform(-.75, .75), R.uniform(-.6, .6); c = Vector((u * r * .5, v * r * .46, .115 * r * math.sqrt(max(0, 1 - u * u - v * v)))); c.rotate(Matrix.Rotation(a, 3, "Z") @ Matrix.Rotation(-.22, 3, "Y")); bola(x + math.cos(a) * r * .66 + c.x, y + math.sin(a) * r * .66 + c.y, .72 + c.z, .055, p, (1, 1, .5), 1)
    bm = bmesh.new(); n = 32
    for (r1, z1), (r2, z2) in (((.46, 0), (.44, .32)), ((.44, .32), (.25, .4)), ((.25, .4), (.22, .1))):
        for i in range(n): a, c = i / n * 6.283, (i + 1) / n * 6.283; bm.faces.new([bm.verts.new((math.cos(t) * q * r, math.sin(t) * q * r, z * r)) for t, q, z in ((a, r1, z1), (c, r1, z1), (c, r2, z2), (a, r2, z2))])
    _obj("mangkuk", _mesh(bm), m, (x, y, .7), halus=True); tabung(x, y, .7, .22 * r, .12, bahan("gelap", "17150f", .95))


def perahu(x, y, z, rot, warna, garis):
    w = bahan("perahu-" + warna, warna, .6, ragam=.1); g = bahan("perahu-" + garis, garis, .6); k = bahan("kayu-bangku", "9a6b42", .7); bm = bmesh.new(); n = 18; L = 6.8; baris = []
    for i in range(n + 1):
        t = i / n * 2 - 1; b = .85 * (1 - abs(t) ** 2.6) + .03; nk = .75 * abs(t) ** 3; baris.append([bm.verts.new((t * L / 2 * u, s * b * q, h + nk)) for s, q, h, u in ((-1, 1, .8, 1.06), (-1, .8, .35, 1), (-1, 0, .05, .9), (1, .8, .35, 1), (1, 1, .8, 1.06))])
    for a, b in zip(baris, baris[1:]):
        for j in range(4): bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
    me = _mesh(bm); ob = [_obj("lambung", me, w, halus=True)]
    for s in (-1, 1): ob.append(pipa([(t * L / 2 * 1.06, s * (.85 * (1 - abs(t) ** 2.6) + .04), .82 + .75 * abs(t) ** 3) for t in [i / 9 - 1 for i in range(19)]], .055, g))
    for i in (-1.5, 0, 1.5): ob.append(kotak(i, 0, .55, .3, 1.5, .05, k, .01))
    o = gabung(ob, "perahu"); o.location = (x, y, z); o.rotation_euler = (.04, 0, rot); sol = o.modifiers.new("t", "SOLIDIFY"); sol.thickness = .05
    return o


def buat():
    poli = tumpul([(X0, -11.6), (X1, -11.6), (X1, Y1), (X0, Y1)], .02, 1); poli = [(X0, -11.6), (X1, -11.6)] + tumpul([(X1, 0), (X1, Y1), (X0, Y1), (X0, 0)], .02, 1)[2:-2]
    hij = bahan("rumput-dasar", "7d8f51", .95, ragam=.2, skala=.5); alas(PETA["bengkulu"], hij); pantai(); rmp = petak_rumput()
    tr = ubin("trotoar-pantai", "cdbfa6", "bfae92", "9d8d74", (.6, .3), .5); kotak(3, -10.1, 0, 70, 3.0, .12, tr, .03); kotak(3, -11.55, -.5, 70, .35, .85, bahan("beton-tepi", "c4bcac", .9, ragam=.15), .04)
    aspal = bahan("aspal", "57565a", .95, ragam=.14, skala=.6, tonjol=.4); kotak(17.5, 9.4, 0, 3.6, 41.2, .05, aspal, 0); cat = bahan("cat-jalan", "e8e4d8", .8, ragam=.1)
    for i in range(14): kotak(17.5, -9 + i * 2.9, .05, .12, 1.4, .012, cat, 0)
    for s in (-2.15, 2.15): kotak(17.5 + s, 9.4, 0, .7, 41.2, .13, bahan("beton-tepi", "c4bcac", .9), .03)
    cx, cy = -6.5, 12.5; benteng(cx, cy, rmp); jl = bahan("tanah-jalan", "b39c78", .95, skala=2); kotak(cx + 7.6, -5.2, 0, 1.8, 7.0, .05, jl, .02); kotak(cx + 2.9, -2.0, 0, 7.4, 1.6, .055, jl, .02)
    # hamparan rumput di luar bangunan
    lar = TAPAK + [persegi(cx - 13.6, cy - 10.6, cx + 13.6, cy + 10.6), persegi(cx - 2.6, cy - 12, cx + 2.6, cy - 9), [(cx - 5.7, cy - 13.8), (cx, cy - 19.6), (cx + 5.7, cy - 13.8)], persegi(14.9, -12, 20.1, 31), persegi(cx + 6.5, -9, cx + 8.7, -1), persegi(cx - .8, -3, cx + 8, -1)]
    rumput(rmp, persegi(X0 + .1, -8.4, X1 - .1, Y1 - .1), .0, lar)
    prisma([(25 + math.cos(a / 40 * 6.283) * 5.6, -2.4 + math.sin(a / 40 * 6.283) * 5.6) for a in range(40)], 0, .1, ubin("ubin-tugu", "c98f6c", "b87a58", "8c5a40", (.4, .2)), .02); tugu_parr(25, -2.4); rumah_bubungan(25.8, 14.5, 0); rafflesia(9.6, -5.4)
    klp = [kelapa(8.5 + i, 1. + i * .5, "kelapa%d" % i) for i in range(3)]; cem = [pohon_cemara(9, "cemara0"), pohon_cemara(7.4, "cemara1")]; ket = pohon_ketapang(); rin = pohon_rindang(8.5, 3.4); sm = semak(); sb = semak(.5, "5d8a3e", "semak-bunga", "c85a4a")
    for i, x in enumerate((-29, -22.5, -17.2, 6.8, 13.2, 22.5, 29.4)): cetak(klp[i % 3], x, -12.4 - (i % 2) * .5, -.12, R.uniform(3.6, 5.6), R.uniform(.9, 1.1))
    for x, y, i in ((-29, -4, 0), (-26.6, 1.5, 1), (-29.5, 26.5, 0), (-26, 28, 1), (13, 27.6, 0), (22, 27.5, 1), (30, 24.5, 0)): cetak(cem[i], x, y, 0, R.uniform(0, 6), R.uniform(.85, 1.1))
    for x, y in ((21.8, 5.2), (11.6, -.6 + 3)): cetak(ket, x, y, 0, R.uniform(0, 6), .8)
    cetak(rin, 30, 6.4, 0, 1, .75); cetak(rin, 24, 23.5, 0, 2, .85)
    for i in range(16): x, y = R.choice(((R.uniform(20.5, 31), R.uniform(8.6, 9.8)), (R.uniform(20.5, 31), R.uniform(19.5, 21)))); cetak(R.choice((sm, sb)), x, y, 0, R.uniform(0, 6), R.uniform(.7, 1.2))
    t = bahan("huruf-pantai", "f1ede3", .55, ragam=.04); tulisan("BENGKULU", -5.4, -13.6, -.45, 3.4, t, tebal=.55, berkas=GF + "ArchivoBlack-Regular.ttf", spasi=1.06); kotak(-5.4, -13.75, -.9, 21.5, 1.3, .55, bahan("beton-tepi", "c4bcac", .9), .05)
    perahu(17.5, -16.2, -.62, .5, "d9d3c4", "3f6b5d"); perahu(24.6, -17.2, -.75, .25, "b9563f", "ece4d2"); perahu(-20, -23.5, -1.05, -.2, "e7e0cf", "a5432f")
    for x in (-27, -13.5, 0, 13.5, 27): lampu_jalan(x, -8.75, -math.pi / 2)
    for x in (-20, 5, 20.5): bangku(x, -9.0, math.pi, .12)
    orang(-24.5, -10.2, .12, .1, "c9b79a", "3b4048", kulit=1); orang(-23.6, -10.7, .12, .3, "6d7f77", "39322d", jilbab="b9a58c", kulit=0); orang(3.2, -10.3, .12, 2.8, "8c4b3c", "2c3035", kulit=3); orang(15.6, -13.6, -.35, -1.2, "e0d8c5", "50463a", kulit=2); orang(11.8, -7.6, 0, 2.4, "70685a", "2f3338", jilbab="4e5a52"); orang(22.1, -7.3, .1, 1.2, "4f6470", "39322d", kulit=1)
    # gerobak
    gx, gy = -11, -10.; ob = kotak(gx, gy, .55, 1.7, .8, .95, bahan("gerobak", "4c7a66", .6), .03); kotak(gx, gy, 1.5, 1.6, .7, .5, kaca(), .02); pipa([(gx, gy, 1.9), (gx, gy, 3.)], .03, bahan("baja", "a9adb0", .35, .8, 0)); tabung(gx, gy, 2.75, 1.5, .5, bahan("payung", "cf6a45", .8), .04, 12)
    for a in (-.6, .6): o = tabung(0, 0, 0, .3, .08, bahan("karet", "1c1d1f", .8, ragam=0), sisi=18); o.rotation_euler = (math.pi / 2, 0, 0); o.location = (gx + a, gy - .42, .42)
    # pinggir papan di sisi pantai: deretan segitiga tumpal seperti tepi kain besurek
    tp = bahan("emas-jalur", "f0c063", .32, .55, .04, skala=3)
    for i in range(43): x = X0 + .9 + i * 1.6; q = prisma([(-.62, 0), (.62, 0), (0, .62)], 0, .06, tp, 0); q.rotation_euler = (math.pi / 2, 0, 0); q.location = (x, Y0 + .01, -2.93)
    for x, y, s_ in ((35.6, 26, .62), (35, 17.6, .7), (34.6, 5.4, .6), (35.4, -5.6, .55)): cetak(rin, x, y, 0, R.uniform(0, 6), s_)

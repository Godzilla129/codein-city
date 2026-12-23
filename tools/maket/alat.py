"""Perkakas maket: bentuk dasar, bahan, pohon, orang, kamera, cahaya. Satuan meter, sumbu z ke atas.
Kamera isometrik tetap: +x ke kanan bawah layar, +y ke kanan atas. Yang terlihat selalu sisi -y (kiri) dan +x (kanan)."""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix
R = random.Random(7)
ELEV = math.radians(33.0)
BAHAN = {}
KOL = [None]


def kosongkan():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.preferences.addon_enable(module="cycles")
    BAHAN.clear(); KOL[0] = bpy.context.scene.collection


def kumpulan(nama):
    c = bpy.data.collections.new(nama); bpy.context.scene.collection.children.link(c); KOL[0] = c; return c


def srgb(h):
    h = h.lstrip("#"); f = lambda v: v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1.0,)


# ---------- bahan ----------
def bahan(nama, warna, kasar=.75, logam=0., ragam=.10, skala=1.2, tonjol=0., nyala=None, kuat=1., tembus=0., spek=.5, selalu=0.):
    if nama in BAHAN: return BAHAN[nama]
    m = bpy.data.materials.new(nama); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links
    b = n["Principled BSDF"]; b.inputs["Base Color"].default_value = srgb(warna); b.inputs["Roughness"].default_value = kasar
    b.inputs["Metallic"].default_value = logam; b.inputs["Specular IOR Level"].default_value = spek
    if ragam or tonjol:
        k = n.new("ShaderNodeNewGeometry"); s = n.new("ShaderNodeTexNoise"); s.inputs["Scale"].default_value = skala; s.inputs["Detail"].default_value = 5
        l.new(k.outputs["Position"], s.inputs["Vector"])
        if ragam:
            r = n.new("ShaderNodeMapRange"); r.inputs["From Min"].default_value = .3; r.inputs["From Max"].default_value = .7
            r.inputs["To Min"].default_value = 1 - ragam; r.inputs["To Max"].default_value = 1 + ragam * .6
            x = n.new("ShaderNodeVectorMath"); x.operation = "SCALE"; x.inputs[0].default_value = srgb(warna)[:3]
            l.new(s.outputs[0], r.inputs["Value"]); l.new(r.outputs[0], x.inputs["Scale"]); l.new(x.outputs[0], b.inputs["Base Color"])
        if tonjol:
            t = n.new("ShaderNodeBump"); t.inputs["Strength"].default_value = tonjol; t.inputs["Distance"].default_value = .05
            s2 = n.new("ShaderNodeTexNoise"); s2.inputs["Scale"].default_value = skala * 9; s2.inputs["Detail"].default_value = 4
            l.new(k.outputs["Position"], s2.inputs["Vector"]); l.new(s2.outputs[0], t.inputs["Height"]); l.new(t.outputs[0], b.inputs["Normal"])
    if tembus: b.inputs["Transmission Weight"].default_value = tembus
    if nyala:
        b.inputs["Emission Color"].default_value = srgb(nyala)
        v = n.new("ShaderNodeValue"); v.name = "NYALA"; v["kuat"] = kuat; v["selalu"] = selalu; v.outputs[0].default_value = selalu
        l.new(v.outputs[0], b.inputs["Emission Strength"])
    BAHAN[nama] = m; return m


def kaca(nama="kaca", warna="1b2528", lebar=1.6, tinggi=3.4, peluang=.45, cahaya=("ffb870", "ffd9a8"), kuat=1.05, kasar=.06):
    """Kaca gelap. Malam hari sebagian petaknya menyala, dipilih acak per ruangan."""
    if nama in BAHAN: return BAHAN[nama]
    m = bahan(nama, warna, kasar=kasar, ragam=0, spek=.8); n = m.node_tree.nodes; l = m.node_tree.links; b = n["Principled BSDF"]
    g = n.new("ShaderNodeNewGeometry"); d = n.new("ShaderNodeVectorMath"); d.operation = "DIVIDE"; d.inputs[1].default_value = (lebar, lebar, tinggi)
    f = n.new("ShaderNodeVectorMath"); f.operation = "FLOOR"; w = n.new("ShaderNodeTexWhiteNoise"); w.noise_dimensions = "3D"
    l.new(g.outputs["Position"], d.inputs[0]); l.new(d.outputs[0], f.inputs[0]); l.new(f.outputs[0], w.inputs["Vector"])
    p = n.new("ShaderNodeMath"); p.operation = "LESS_THAN"; p.inputs[1].default_value = peluang; l.new(w.outputs["Value"], p.inputs[0])
    v = n.new("ShaderNodeValue"); v.name = "NYALA"; v["kuat"] = kuat; v["selalu"] = 0.; v.outputs[0].default_value = 0
    k = n.new("ShaderNodeMath"); k.operation = "MULTIPLY"; l.new(p.outputs[0], k.inputs[0]); l.new(v.outputs[0], k.inputs[1])
    x = n.new("ShaderNodeMix"); x.data_type = "RGBA"; x.inputs[6].default_value = srgb(cahaya[0]); x.inputs[7].default_value = srgb(cahaya[1])
    l.new(w.outputs["Value"], x.inputs[0]); l.new(x.outputs[2], b.inputs["Emission Color"]); l.new(k.outputs[0], b.inputs["Emission Strength"])
    return m


def ubin(nama, a, b_, nat, u=(1.2, .6), geser=.5, kasar=.8, tebal=.012, tonjol=.25, ragam=.12):
    """Lantai bersusun: dua warna, nat, dan sedikit bercak supaya tidak rata."""
    if nama in BAHAN: return BAHAN[nama]
    m = bpy.data.materials.new(nama); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; p = n["Principled BSDF"]
    g = n.new("ShaderNodeNewGeometry"); t = n.new("ShaderNodeTexBrick"); t.offset = geser
    t.inputs["Color1"].default_value = srgb(a); t.inputs["Color2"].default_value = srgb(b_); t.inputs["Mortar"].default_value = srgb(nat)
    t.inputs["Scale"].default_value = 1; t.inputs["Brick Width"].default_value = u[0]; t.inputs["Row Height"].default_value = u[1]; t.inputs["Mortar Size"].default_value = tebal
    s = n.new("ShaderNodeTexNoise"); s.inputs["Scale"].default_value = .35; s.inputs["Detail"].default_value = 6
    r = n.new("ShaderNodeMapRange"); r.inputs["From Min"].default_value = .3; r.inputs["From Max"].default_value = .7; r.inputs["To Min"].default_value = 1 - ragam; r.inputs["To Max"].default_value = 1 + ragam * .5
    x = n.new("ShaderNodeVectorMath"); x.operation = "SCALE"
    l.new(g.outputs["Position"], t.inputs["Vector"]); l.new(g.outputs["Position"], s.inputs["Vector"]); l.new(s.outputs[0], r.inputs["Value"])
    l.new(t.outputs["Color"], x.inputs[0]); l.new(r.outputs[0], x.inputs["Scale"]); l.new(x.outputs[0], p.inputs["Base Color"]); p.inputs["Roughness"].default_value = kasar
    e = n.new("ShaderNodeBump"); e.inputs["Strength"].default_value = tonjol; e.inputs["Distance"].default_value = .03; e.invert = True
    l.new(t.outputs["Fac"], e.inputs["Height"]); l.new(e.outputs[0], p.inputs["Normal"]); BAHAN[nama] = m; return m


# ---------- bentuk ----------
def _obj(nama, me, mat, loc=(0, 0, 0), rot=0., halus=False):
    o = bpy.data.objects.new(nama, me); o.location = loc
    o.rotation_euler = (0, 0, rot) if not isinstance(rot, (tuple, list)) else rot
    if mat and not me.materials: me.materials.append(mat)
    if halus:
        for p in me.polygons: p.use_smooth = True
    KOL[0].objects.link(o); return o


def _mesh(bm, nama="m"):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(nama); bm.to_mesh(me); bm.free(); return me


def kotak(x, y, z, w, d, h, mat, tumpul=.04, rot=0., ruas=1):
    """x, y = titik tengah alas; z = alas."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts); bmesh.ops.translate(bm, vec=(0, 0, h / 2), verts=bm.verts)
    t = min(tumpul, w * .3, d * .3, h * .3)
    if t > .004: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=t, segments=ruas, affect="EDGES", profile=.6)
    return _obj("kotak", _mesh(bm), mat, (x, y, z), rot)


def tabung(x, y, z, r, h, mat, r2=None, sisi=24, tumpul=0., rot=0.):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=sisi, radius1=r, radius2=r if r2 is None else r2, depth=h); bmesh.ops.translate(bm, vec=(0, 0, h / 2), verts=bm.verts)
    if tumpul: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-5], offset=tumpul, segments=2, affect="EDGES")
    me = _mesh(bm)
    for p in me.polygons: p.use_smooth = abs(p.normal.z) < .9
    return _obj("tabung", me, mat, (x, y, z), rot)


def bola(x, y, z, r, mat, skala=(1, 1, 1), rinci=3, setengah=False):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=rinci, radius=r)
    if setengah: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 0, -1), clear_outer=True)
    bmesh.ops.scale(bm, vec=skala, verts=bm.verts); return _obj("bola", _mesh(bm), mat, (x, y, z), halus=True)


def prisma(titik, z, h, mat, tumpul=.04, lubang=None, ruas=1):
    """Poligon datar yang ditarik ke atas."""
    bm = bmesh.new(); v = [bm.verts.new((a, b, 0)) for a, b in titik]; f = bm.faces.new(v)
    e = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, 0, h), verts=[q for q in e["geom"] if isinstance(q, bmesh.types.BMVert)])
    if tumpul: bmesh.ops.bevel(bm, geom=[q for q in bm.edges if min(a.co.z for a in q.verts) > h - 1e-4], offset=tumpul, segments=ruas, affect="EDGES")
    return _obj("prisma", _mesh(bm), mat, (0, 0, z))


def lereng(bawah, atas, z, h, mat):
    """Dinding miring: poligon alas dan poligon atas dengan jumlah titik sama."""
    bm = bmesh.new(); a = [bm.verts.new((p[0], p[1], 0)) for p in bawah]; b = [bm.verts.new((p[0], p[1], h)) for p in atas]; k = len(a)
    for i in range(k): bm.faces.new((a[i], a[(i + 1) % k], b[(i + 1) % k], b[i]))
    bm.faces.new(b); bm.faces.new(a[::-1]); return _obj("lereng", _mesh(bm), mat, (0, 0, z))


def panel(titik, mat):
    """Bidang dari titik 3D."""
    bm = bmesh.new(); bm.faces.new([bm.verts.new(t) for t in titik]); me = bpy.data.meshes.new("panel"); bm.to_mesh(me); bm.free(); return _obj("panel", me, mat)


def pipa(titik, r, mat, sisi=8, tutup=False):
    c = bpy.data.curves.new("pipa", "CURVE"); c.dimensions = "3D"; c.bevel_depth = r; c.bevel_resolution = max(1, sisi // 4); s = c.splines.new("POLY"); s.points.add(len(titik) - 1)
    for p, t in zip(s.points, titik): p.co = (*t, 1)
    s.use_cyclic_u = tutup; c.use_fill_caps = True; o = bpy.data.objects.new("pipa", c); c.materials.append(mat); KOL[0].objects.link(o); return o


HURUF = {}
def tulisan(teks, x, y, z, tinggi, mat, hadap="-y", tebal=.12, berkas=None, rata="CENTER", spasi=1., tegak=True):
    c = bpy.data.curves.new("t", "FONT"); c.body = teks; c.align_x = rata; c.size = tinggi; c.extrude = tebal / 2; c.space_character = spasi
    if berkas: c.font = HURUF.setdefault(berkas, bpy.data.fonts.load(berkas))
    o = bpy.data.objects.new("t", c); o.location = (x, y, z)
    o.rotation_euler = ((math.pi / 2 if tegak else 0), 0, {"-y": 0, "x": math.pi / 2}[hadap] if isinstance(hadap, str) else hadap); c.materials.append(mat); KOL[0].objects.link(o); return o


def salin(o, x, y, z=None, rot=None, skala=1.):
    k = o.copy(); k.location = (x, y, o.location.z if z is None else z); k.scale = (skala,) * 3 if not isinstance(skala, (tuple, list)) else skala
    if rot is not None: k.rotation_euler = (o.rotation_euler.x, o.rotation_euler.y, rot)
    KOL[0].objects.link(k); return k


def gabung(objs, nama="gabung"):
    """Jadikan satu mesh supaya bisa disalin murah."""
    dg = bpy.context.evaluated_depsgraph_get(); bm = bmesh.new(); mats = []
    for o in objs:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg); o_ = Matrix.LocRotScale(o.location, o.rotation_euler, o.scale); me.transform(o_)
        peta = []
        for m in (me.materials[:] or [None]):
            if m not in mats: mats.append(m)
            peta.append(mats.index(m))
        for p in me.polygons: p.material_index = peta[min(p.material_index, len(peta) - 1)]
        bm.from_mesh(me); bpy.data.meshes.remove(me)
    me = bpy.data.meshes.new(nama); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    for o in objs: bpy.data.objects.remove(o)
    return _obj(nama, me, None)


def simpan(o):
    """Jadikan cetakan: disembunyikan dari render, dipakai lewat salin()."""
    o.hide_render = True; return o


def cetak(o, x, y, z=0., rot=0., skala=1.):
    k = salin(o, x, y, z, rot, skala); k.hide_render = False; return k


# ---------- tumbuhan ----------
def _daun(bm, pusat, arah, ukur, acak=.6):
    a = Vector(arah).normalized(); a = (a + Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-1, 1))) * acak).normalized()
    t = a.orthogonal().normalized(); t.rotate(Matrix.Rotation(R.uniform(0, 6.28), 3, a)); s = a.cross(t); p = Vector(pusat)
    bm.faces.new([bm.verts.new(p + t * ukur), bm.verts.new(p + s * ukur * .5), bm.verts.new(p - t * ukur), bm.verts.new(p - s * ukur * .5)])


def daun(nama, warna, ragam=.35):
    if nama in BAHAN: return BAHAN[nama]
    m = bpy.data.materials.new(nama); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; b = n["Principled BSDF"]
    g = n.new("ShaderNodeNewGeometry"); r = n.new("ShaderNodeMapRange"); r.inputs["To Min"].default_value = 1 - ragam; r.inputs["To Max"].default_value = 1 + ragam
    x = n.new("ShaderNodeVectorMath"); x.operation = "SCALE"; x.inputs[0].default_value = srgb(warna)[:3]
    l.new(g.outputs["Random Per Island"], r.inputs["Value"]); l.new(r.outputs[0], x.inputs["Scale"]); l.new(x.outputs[0], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = .55
    t = n.new("ShaderNodeBsdfTranslucent"); l.new(x.outputs[0], t.inputs["Color"]); q = n.new("ShaderNodeMixShader"); q.inputs[0].default_value = .28
    l.new(b.outputs[0], q.inputs[1]); l.new(t.outputs[0], q.inputs[2]); l.new(q.outputs[0], n["Material Output"].inputs["Surface"]); BAHAN[nama] = m; return m


def tajuk(gumpal, n, ukur, mat, nama="tajuk"):
    """Kumpulan daun di permukaan beberapa gumpalan (x, y, z, r, pipih)."""
    bm = bmesh.new(); total = sum(g[3] ** 2 for g in gumpal)
    for (x, y, z, r, p) in gumpal:
        for _ in range(int(n * r * r / total)):
            u = R.uniform(-.55, 1); a = R.uniform(0, 6.283); s = math.sqrt(max(0, 1 - u * u)); k = R.uniform(.78, 1.04)
            d = (s * math.cos(a), s * math.sin(a), u); _daun(bm, (x + d[0] * r * k, y + d[1] * r * k, z + d[2] * r * k * p), d, ukur * R.uniform(.7, 1.3))
    me = bpy.data.meshes.new(nama); bm.to_mesh(me); bm.free(); return _obj(nama, me, mat)


def pohon_rindang(tinggi=8., lebar=3.2, warna="618a40", nama="rindang", n=5200):
    kayu = bahan("kayu-batang", "6b5442", .9, ragam=.25, skala=3, tonjol=.4); ob = [pipa([(0, 0, 0), (.08, .05, tinggi * .3), (.0, .1, tinggi * .55)], .2, kayu)]
    g = []
    for i in range(7):
        a = i / 7 * 6.283 + R.uniform(-.3, .3); j = lebar * R.uniform(.4, .62); z = tinggi * R.uniform(.58, .8); g.append((math.cos(a) * j, math.sin(a) * j, z, lebar * R.uniform(.42, .58), .72))
        ob.append(pipa([(0, .05, tinggi * R.uniform(.35, .5)), (math.cos(a) * j * .7, math.sin(a) * j * .7, z - .2)], .07, kayu))
    g.append((0, 0, tinggi * .84, lebar * .62, .7)); ob.append(tajuk(g, n, .19, daun("daun-" + nama, warna))); return simpan(gabung(ob, nama))


def pohon_ketapang(tinggi=9., warna="6f9442", nama="ketapang"):
    """Ketapang: tajuk bertingkat mendatar, pohon peneduh yang paling sering dipakai di kampus dan pantai."""
    kayu = bahan("kayu-batang", "6b5442", .9); ob = [pipa([(0, 0, 0), (0, 0, tinggi * .95)], .16, kayu)]; g = []
    for t, r in ((.48, 3.3), (.66, 2.6), (.82, 1.8), (.96, .9)):
        k = max(4, int(r * 3))
        for i in range(k):
            a = i / k * 6.283 + t * 9; g.append((math.cos(a) * r * .66, math.sin(a) * r * .66, tinggi * t, r * .42, .34))
        for i in range(5):
            a = i / 5 * 6.283 + t * 4; ob.append(pipa([(0, 0, tinggi * t - .3), (math.cos(a) * r * .8, math.sin(a) * r * .8, tinggi * t)], .045, kayu))
    ob.append(tajuk(g, 5200, .2, daun("daun-" + nama, warna))); return simpan(gabung(ob, nama))


def pohon_cemara(tinggi=9., nama="cemara"):
    kayu = bahan("kayu-batang", "6b5442", .9); ob = [pipa([(0, 0, 0), (.05, 0, tinggi * .98)], .13, kayu)]; g = []
    for i in range(16):
        t = .22 + .76 * i / 15; r = (1 - t) * 1.9 + .25; a = i * 2.4
        g += [(math.cos(a) * r * .5, math.sin(a) * r * .5, tinggi * t, r * .62, .7), (math.cos(a + 3) * r * .5, math.sin(a + 3) * r * .5, tinggi * t, r * .55, .7)]
    ob.append(tajuk(g, 5200, .17, daun("daun-" + nama, "3f5f3f", .3))); return simpan(gabung(ob, nama))


def kelapa(tinggi=9., condong=1.4, nama="kelapa"):
    kayu = bahan("batang-kelapa", "8b7a66", .9, ragam=.2, skala=4); tt = [(condong * (t ** 1.8), 0, tinggi * t) for t in [i / 8 for i in range(9)]]; ob = [pipa(tt, .15, kayu)]; bm = bmesh.new(); ux, _, uz = tt[-1]
    for i in range(17):
        a = i / 17 * 6.283 + R.uniform(-.15, .15); naik = R.uniform(.1, .95); pj = R.uniform(2.5, 3.2); prev = None
        for j in range(34):
            s = j / 33; rr = pj * s; z = uz + naik * rr * .8 - 1.25 * s * s * pj * .55; c = Vector((ux + math.cos(a) * rr, math.sin(a) * rr, z)); sp = Vector((-math.sin(a), math.cos(a), 0)); lb = .68 * math.sin(math.pi * min(1, s * .88 + .12))
            for k in (1, -1):
                q = c + sp * k * lb + Vector((math.cos(a) * .22, math.sin(a) * .22, -.28 * lb)); w = Vector((math.cos(a), math.sin(a), 0)) * .045
                bm.faces.new([bm.verts.new(c - w), bm.verts.new(c + w), bm.verts.new(q)])
    me = bpy.data.meshes.new("pelepah"); bm.to_mesh(me); bm.free(); ob.append(_obj("pelepah", me, daun("daun-kelapa", "5f7f35", .3)))
    b = bahan("buah-kelapa", "7a7a3c", .6)
    for i in range(5): a = i * 1.26; ob.append(bola(ux + math.cos(a) * .22, math.sin(a) * .22, uz - .22, .15, b, rinci=1))
    return simpan(gabung(ob, nama))


def glodokan(tinggi=7., nama="glodokan"):
    g = [(0, 0, tinggi * (.18 + .8 * i / 11), .85 * (1 - (i / 11) ** 2 * .8) + .1, 1.0) for i in range(12)]
    return simpan(gabung([pipa([(0, 0, 0), (0, 0, tinggi * .5)], .09, bahan("kayu-batang", "6b5442", .9)), tajuk(g, 4200, .16, daun("daun-" + nama, "44702f", .3))], nama))


def semak(r=.6, warna="55803a", nama="semak", bunga=None):
    o = [tajuk([(0, 0, r * .55, r, .8)], 520, .11, daun("daun-" + nama, warna))]
    if bunga: o.append(tajuk([(0, 0, r * .6, r * 1.03, .8)], 110, .07, daun("bunga-" + nama, bunga, .2)))
    return simpan(gabung(o, nama))


def petak_rumput(nama="rumput", warna="8a9d57", n=300, t=.13):
    bm = bmesh.new()
    for _ in range(n):
        x, y = R.uniform(-.5, .5), R.uniform(-.5, .5); a = R.uniform(0, 6.28); w = .016; h = t * R.uniform(.5, 1.25); m = R.uniform(-.06, .06), R.uniform(-.06, .06)
        bm.faces.new([bm.verts.new((x + math.cos(a) * w, y + math.sin(a) * w, 0)), bm.verts.new((x - math.cos(a) * w, y - math.sin(a) * w, 0)), bm.verts.new((x + m[0], y + m[1], h))])
    me = bpy.data.meshes.new(nama); bm.to_mesh(me); bm.free(); return simpan(_obj(nama, me, daun("daun-" + nama, warna, .3)))


def dalam(p, poli):
    x, y = p; k = False
    for i in range(len(poli)):
        (x1, y1), (x2, y2) = poli[i], poli[i - 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: k = not k
    return k


def rumput(cet, poli, z=0., kecuali=(), langkah=.92):
    """Hamparan rumput: petak 1 m diulang di dalam poligon."""
    xs = [p[0] for p in poli]; ys = [p[1] for p in poli]; x = min(xs)
    while x < max(xs):
        y = min(ys)
        while y < max(ys):
            c = (x + langkah / 2, y + langkah / 2)
            if dalam(c, poli) and not any(dalam(c, q) for q in kecuali): cetak(cet, *c, z, R.choice((0, 1.57, 3.14, 4.71)), (1, 1, R.uniform(.8, 1.25)))
            y += langkah
        x += langkah


def persegi(x0, y0, x1, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def tumpul(poli, r, n=5):
    """Sudut poligon dibulatkan."""
    h = []
    for i in range(len(poli)):
        p, a, b = Vector(poli[i]), Vector(poli[i - 1]), Vector(poli[(i + 1) % len(poli)]); u = (a - p).normalized(); v = (b - p).normalized()
        for k in range(n + 1): t = k / n; q = (p + u * r) * (1 - t) ** 2 + p * 2 * t * (1 - t) + (p + v * r) * t * t; h.append((q.x, q.y))
    return h


# ---------- orang ----------
KULIT = ("c68b62", "b87b52", "d09a70", "a86d48")
def orang(x, y, z=0., rot=0., baju="d8d3c8", celana="2f3338", rambut="1d1a18", kulit=0, jilbab=None, pose="berdiri", fase=0., tas=None, tinggi=1.0, laptop=False):
    """Figur dewasa, tujuh setengah kepala. rot 0 = menghadap +x."""
    k = bahan("kulit" + str(kulit), KULIT[kulit], .6, ragam=0); b = bahan("baju-" + baju, baju, .85, ragam=.05); c = bahan("baju-" + celana, celana, .85, ragam=.05); s = bahan("sepatu", "e9e6df", .6, ragam=0); hr = bahan("baju-" + rambut, rambut, .6, ragam=0); ob = []
    def tulang(a, d, r1, r2, m):
        a, d = Vector(a), Vector(d); v = d - a; o = tabung(0, 0, 0, r1, v.length, m, r2, 10); o.location = a; o.rotation_euler = v.to_track_quat("Z", "Y").to_euler(); ob.append(o); ob.append(bola(*d, r2 * 1.02, m, rinci=1)); return d
    duduk = pose == "duduk"; pin = .5 if duduk else .93; ay = math.sin(fase) if pose == "jalan" else 0; naik = abs(math.cos(fase)) * .025 if pose == "jalan" else 0; pin += naik
    dada = pin + .5; bh = pin + .47
    for sg, f in ((1, ay), (-1, -ay)):
        p = (0, sg * .09, pin)
        if duduk: lu = tulang(p, (.42, sg * .1, pin + .02), .085, .065, c); kk = tulang(lu, (.44, sg * .1, .08), .062, .045, c)
        else:
            sd = f * .5; lu = (math.sin(sd) * .44, sg * .09, pin - math.cos(sd) * .44); lipat = max(0, -math.cos(fase + (0 if sg > 0 else math.pi))) * .75 if pose == "jalan" else 0
            lu = tulang(p, lu, .085, .062, c); kk = tulang(lu, (lu.x + math.sin(sd - lipat) * .43, sg * .09, lu.z - math.cos(sd - lipat) * .43), .06, .045, c)
        ob.append(kotak(kk.x + .05, kk.y, kk.z - .06, .25, .09, .08, s, .03))
    bd = tabung(0, 0, pin - .05, .15, .58, b, .19, 14); bd.scale = (.62, 1, 1); ob.append(bd); ob.append(bola(0, 0, bh + .04, .185, b, (.62, 1, .42), 2))
    for sg, f in ((1, -ay), (-1, ay)):
        p = (0, sg * .2, bh + .02)
        if duduk or pose == "menunjuk": si = tulang(p, (.1, sg * .23, bh - .24), .05, .042, b); tulang(si, (.38, sg * .12, bh - .22) if duduk or sg > 0 else (.45, sg * .3, bh + .12), .04, .033, k)
        else: sd = f * .55; si = tulang(p, (math.sin(sd) * .27, sg * .235, p[2] - math.cos(sd) * .27), .05, .042, b); tulang(si, (si.x + math.sin(sd + .35) * .25, sg * .23, si.z - math.cos(sd + .35) * .25), .04, .033, k)
    ob.append(tabung(0, 0, bh + .08, .05, .1, k, sisi=8)); hz = bh + .28; ob.append(bola(.01, 0, hz, .108, k, (.95, .85, 1.12), 2))
    if jilbab:
        j = bahan("baju-" + jilbab, jilbab, .85, ragam=.04); ob.append(bola(-.022, 0, hz + .008, .128, j, (.95, .93, 1.12), 2)); ob.append(tabung(0, 0, bh - .06, .185, .25, j, .085, 14)); ob[-1].scale = (.8, 1.05, 1)
    else: ob.append(bola(-.022, 0, hz + .028, .116, hr, (1., .92, 1.05), 2))
    if tas: t = bahan("baju-" + tas, tas, .8, ragam=.05); ob.append(kotak(-.19, 0, pin + .12, .15, .29, .4, t, .05, ruas=2))
    if laptop: g = bahan("laptop", "b9bdc0", .35, .6, 0); ob.append(kotak(.52, 0, bh - .27, .24, .34, .015, g, .004)); q = kotak(.64, 0, bh - .26, .012, .34, .23, g, .004); q.rotation_euler = (0, .25, 0); ob.append(q)
    o = gabung(ob, "orang"); o.location = (x, y, z); o.rotation_euler = (0, 0, rot); o.scale = (tinggi,) * 3
    for p in o.data.polygons: p.use_smooth = True
    return o


# ---------- kamera, cahaya, render ----------
KANAN = Vector((math.cos(math.pi / 4), math.sin(math.pi / 4), 0)); ATAS = Vector((-math.sin(ELEV) * .70710678, math.sin(ELEV) * .70710678, math.cos(ELEV)))
def layar(p): p = Vector(p); return p.dot(KANAN), p.dot(ATAS)


def kamera(x0, y0, x1, y1, ppm):
    """Bingkai dalam satuan layar (meter): kiri, bawah, kanan, atas."""
    sc = bpy.context.scene; c = bpy.data.cameras.get("iso") or bpy.data.cameras.new("iso"); c.type = "ORTHO"; o = bpy.data.objects.get("iso") or bpy.data.objects.new("iso", c)
    if o.name not in sc.collection.objects: sc.collection.objects.link(o)
    w, h = x1 - x0, y1 - y0; c.ortho_scale = max(w, h); c.clip_end = 2000; cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; o.rotation_euler = (math.pi / 2 - ELEV, 0, math.pi / 4)
    blk = o.rotation_euler.to_matrix() @ Vector((0, 0, 1)); o.location = KANAN * cx + ATAS * cy + blk * 600; sc.camera = o; sc.render.resolution_x = round(w * ppm); sc.render.resolution_y = round(h * ppm); sc.render.resolution_percentage = 100


SUASANA = {   # arah matahari (dari mana), tinggi, warna, kuat, warna langit, kuat langit, nyala lampu, paparan
    "pagi": dict(dari=(-.75, -1.), tinggi=.62, matahari="ffd9b0", kuat=5.4, langit="d3dbe2", kl=.8, lampu=0., exp=0., lunak=1.2),
    "sore": dict(dari=(1., -.38), tinggi=.52, matahari="ffc58c", kuat=5.6, langit="d6d6da", kl=.7, lampu=.0, exp=0., lunak=1.2),
    "malam": dict(dari=(-.6, -1.), tinggi=1.1, matahari="aeb6d6", kuat=.22, langit="62627e", kl=.24, lampu=1., exp=.35, lunak=6.),
}
def suasana(nama):
    s = SUASANA[nama]; sc = bpy.context.scene; L = bpy.data.lights.get("matahari") or bpy.data.lights.new("matahari", "SUN"); o = bpy.data.objects.get("matahari") or bpy.data.objects.new("matahari", L)
    if o.name not in sc.collection.objects: sc.collection.objects.link(o)
    v = Vector((-s["dari"][0], -s["dari"][1], 0)).normalized(); v.z = -s["tinggi"]; o.rotation_euler = v.to_track_quat("-Z", "Y").to_euler(); L.color = srgb(s["matahari"])[:3]; L.energy = s["kuat"]; L.angle = math.radians(s["lunak"])
    w = bpy.data.worlds.get("langit") or bpy.data.worlds.new("langit"); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = srgb(s["langit"]); bg.inputs[1].default_value = s["kl"]
    for m in bpy.data.materials:
        if m.use_nodes and "NYALA" in m.node_tree.nodes: n = m.node_tree.nodes["NYALA"]; n.outputs[0].default_value = n["kuat"] * s["lampu"] + n["selalu"]
    for q in bpy.data.lights:
        if q.get("lampu"): q.energy = q["lampu"] * s["lampu"]
    sc.view_settings.exposure = s["exp"]


def lampu(x, y, z, kuat, warna="ffc27a", r=.25):
    L = bpy.data.lights.new("lp", "POINT"); L.color = srgb(warna)[:3]; L["lampu"] = float(kuat); L.energy = 0; L.shadow_soft_size = r; o = bpy.data.objects.new("lp", L); o.location = (x, y, z); KOL[0].objects.link(o); return o


def tampung_bayang(z, x0, y0, x1, y1):
    o = panel([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], bahan("lantai", "e8e6e1", .9, ragam=0)); o.is_shadow_catcher = True; return o


def siap(sampel=48):
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; c = sc.cycles; c.samples = sampel; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.use_denoising = True; c.denoiser = "OPENIMAGEDENOISE"; c.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    c.max_bounces = 5; c.diffuse_bounces = 3; c.glossy_bounces = 3; c.transmission_bounces = 5; c.transparent_max_bounces = 6; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 4
    sc.render.film_transparent = True; sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_mode = "RGBA"; sc.render.use_persistent_data = True; sc.render.threads_mode = "AUTO"
    v = [i.identifier for i in sc.view_settings.bl_rna.properties["view_transform"].enum_items]
    sc.view_settings.view_transform = "Khronos PBR Neutral" if "Khronos PBR Neutral" in v else "AgX"


def render(berkas): bpy.context.scene.render.filepath = berkas; bpy.ops.render.render(write_still=True)

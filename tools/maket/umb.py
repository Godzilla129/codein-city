"""Kampus 1 UMB di Jalan Bali, Kampung Bali. Bentuk Gedung A mengikuti foto mukanya: papan nama putih diapit dua tiang marun
berkubah logam, tangga ubin oranye, serambi beratap pelana hijau, dan atap limas bertumpuk di belakangnya."""
from dasar import *
from alat import _obj, _mesh, _daun
from bengkulu import atap_pelana, genting
X0, X1, Y0, Y1 = 46, 130, -33, 33
TINGGI = 26
SLAB = GF + "AlfaSlabOne.ttf"


def krem(): return bahan("tembok-krem", "ece6d6", .82, ragam=.09, skala=.45)
def hijau(): return bahan("hijau-kusen", "2f6b58", .5, ragam=.06)
def genting_hijau(): return ubin("genting-hijau", "44624f", "385443", "22372b", (.34, .26), .5, .7, .02, .8, .16)
def genting_lumut(): return ubin("genting-lumut", "8f9a5c", "7f8b50", "5a6338", (.34, .26), .5, .8, .02, .8, .18)
def seng(): return ubin("seng-abu", "b3b8b7", "a5abaa", "82898a", (.36, 6.), 0, .5, .03, .7, .10)
def kaca_kelas(): return kaca("kaca-kelas", "2a3a38", 1.7, 3.4, .5, kuat=1.0)


def limas(x, y, z, p, l, h, mat, lebih=.8, sisa=.12, jurai=None):
    """Atap limas. Kalau p > l, bubungannya sejajar x; kalau sebaliknya sejajar y."""
    a, b = p / 2 + lebih, l / 2 + lebih; k = min(a, b) - sisa if jurai is None else jurai; q = [(x - a, y - b), (x + a, y - b), (x + a, y + b), (x - a, y + b)]; e = [(x - a + k, y - b + k), (x + a - k, y - b + k), (x + a - k, y + b - k), (x - a + k, y + b - k)]
    prisma(q, z - .22, .24, hijau(), 0); lereng(q, e, z, h, mat); t = bahan("bubungan-" + mat.name, "31473a" if "hijau" in mat.name else "6b7644", .7)
    for i in range(4): pipa([(*q[i], z + .05), (*e[i], z + h + .05)], .13, t, 6)
    pipa([(*c, z + h + .05) for c in e], .13, t, 6, True); return z + h


def jendela(P, u, z, lebar, tinggi, daun=3, arah="-y"):
    """Jendela kelas: kusen hijau, kisi di atas, tirai pucat di belakang kaca. P(u, keluar) memberi titik di muka dinding."""
    h, g = hijau(), kaca_kelas(); r = 0 if arah == "-y" else math.pi / 2
    kotak(*P(u, .03), z, lebar, .1, tinggi, g, 0, r)
    for i in range(daun + 1): kotak(*P(u - lebar / 2 + i * lebar / daun, .09), z, .13, .12, tinggi, h, 0, r)
    for q in (0, tinggi * .68, tinggi - .13): kotak(*P(u, .09), z + q, lebar + .12, .13, .13, h, 0, r)
    for i in range(int(lebar / .3)): kotak(*P(u - lebar / 2 + .15 + i * .3, .07), z + tinggi * .7, .05, .07, tinggi * .28, h, 0, r)


def ac(P, u, z, arah="-y"):
    r = 0 if arah == "-y" else math.pi / 2; kotak(*P(u, .32), z, .95, .42, .68, bahan("ac", "dcdcd6", .5, ragam=.03), .04, r); kotak(*P(u, .54), z + .1, .5, .02, .48, bahan("gelap-ac", "5d6264", .6), 0, r)


def gedung_a(cx, y0):
    """Gedung A: administrasi pusat."""
    k, h, gh = krem(), hijau(), genting_hijau(); W, D = 46, 26; kl = bahan("kelabu-kaki", "8d948f", .85, ragam=.12); mr = bahan("marun", "7c2d2b", .55, ragam=.08); bj = bahan("baja", "a9adb0", .35, .8, 0); P = lambda u, k_: (cx + u, y0 - k_)
    for s in (-1, 1):
        kotak(cx + s * 15.6, y0 + D / 2, 0, 14.8, D, 7.2, k, .03); kotak(cx + s * 15.6, y0 - .05, 0, 14.9, .2, 1.1, kl, 0); kotak(cx + s * 15.6, y0 + .1, 7.1, 15, .5, .3, bahan("krem-tua", "d9d1bd", .85, ragam=.12), .02)
        for i in range(3): u = s * (10.8 + i * 4.75); jendela(P, u, 1.55, 3.5, 2.7, 3); ac(P, u + 1.3, .55) if i != 1 else None
        for i in range(5): kotak(cx + s * 23.05, y0 + 3 + i * 5, 1.7, .12, 2.6, 2.4, kaca_kelas(), 0); [kotak(cx + s * 23.1, y0 + 3 + i * 5 + q, 1.6, .16, .12, 2.6, h, 0) for q in (-1.3, 0, 1.3)]; [kotak(cx + s * 23.1, y0 + 3 + i * 5, 1.6 + q, .16, 2.7, .12, h, 0) for q in (0, 1.7, 2.5)]
    kotak(cx, y0 + 4 + (D - 4) / 2, 0, 17, D - 4, 7.2, k, .03); kotak(cx, y0 + 7.6, 7, 15.6, 7.2, 3.6, k, .03)                                    # inti di belakang serambi
    kotak(cx, y0 + 1.72, 0, 16.6, 4.96, 1.615, bahan("ubin-oranye", "c4793f", .5), 0)                   # lantai serambi
    # tangga ubin oranye
    o = ubin("tangga-oranye", "cf8a4c", "bf7a3e", "8f5a30", (.3, .3), 0, .45, .02, .3, .12); br = 8
    for i in range(br): kotak(cx, y0 - 1.0 - i * .52, 0, 15.4 + i * .28, .56, 1.6 - i * .2, o, .015)
    kotak(cx, y0 - 5.9, 0, 18.6, 1.6, .12, o, .015)
    for s in (-1, 1): pipa([(cx + s * 7.9, y0 - 1, 2.55), (cx + s * 8.9, y0 - 4.9, 1.05)], .05, h); [tabung(cx + s * (7.9 + i * .25), y0 - 1 - i * .97, 1.5 - i * .37, .035, 1.05, h, sisi=8) for i in range(5)]
    # pintu dan dua tangga dalam menuju lantai dua
    kotak(cx, y0 + 3.7, 1.6, 3.6, .2, 3.4, bahan("kaca-pintu", "14181a", .08, ragam=0, spek=.8), 0); [kotak(cx + q, y0 + 3.56, 1.6, .12, .12, 3.4, h, 0) for q in (-1.8, 0, 1.8)]
    for s in (-1, 1):
        for i in range(9): kotak(cx + s * 4.6, y0 + .3 + i * .42, 1.6, 4.4, .44, .2 + i * .38, o, 0)
        kotak(cx + s * 2.15, y0 - .7, 1.6, .75, .75, 3.6, k, .03); kotak(cx + s * 7.1, y0 + 1.6, 1.6, .25, 4.6, 3.6, k, 0)
    kotak(cx, y0 + 1.4, 5.1, 15, 5.4, .3, k, 0)
    # papan nama
    pn = ubin("batu-papan", "f1ebe1", "ebe4d8", "cfc6b6", (1.1, .55), 0, .6, .01, .12, .05); kotak(cx, y0 - 1.1, 5.0, 14.4, .5, 3.7, pn, .02); kotak(cx, y0 - 1.1, 8.65, 14.6, .7, .22, h, .02); hr = bahan("huruf-umb", "14694f", .5, ragam=0)
    for t, z, l in (("UNIVERSITAS MUHAMMADIYAH", 6.35, 12.9), ("BENGKULU", 5.35, 4.7)): q = tulisan(t, cx, y0 - 1.42, z, .98, hr, tebal=.12, berkas=SLAB); bpy.context.view_layer.update(); q.scale = (l / q.dimensions.x, 1, 1)
    for r, w, d in ((.62, "1d7a3e", .0), (.5, "d8b23a", .03), (.44, "1d7a3e", .05), (.2, "e3c24c", .08)): e = tabung(0, 0, 0, r, .06, bahan("lencana-" + w, w, .5, ragam=0), sisi=32); e.rotation_euler = (math.pi / 2, 0, 0); e.location = (cx, y0 - 1.36 - d, 7.86)
    # tiang marun berkubah logam
    for s in (-1, 1):
        x = cx + s * 8.05; kotak(x, y0 - 1.0, 0, 1.55, 1.7, 10.1, mr, .04); kotak(x, y0 - 1.0, 10.05, 1.75, 1.9, .2, bj, .03)
        for r, z, f in ((.62, 10.45, .55), (.42, 10.95, .6), (.2, 11.35, .9)): bola(x, y0 - 1.0, z, r, bj, (1, 1, f), 3)
        tabung(x, y0 - 1.0, 11.4, .05, 2.2, bj, .015, 8)
    # balkon dan atap pelana dengan kisi krem
    kotak(cx, y0 + 1.6, 8.1, 16.6, 5.6, .25, k, 0); kotak(cx, y0 + 3.85, 8.3, 14, .3, 2.6, bahan("dalam-gelap", "4a4a42", .9), 0)
    for u in (-6.9, -2.3, 2.3, 6.9): kotak(cx + u, y0 - .75, 8.3, .5, .5, 2.9, k, .02)
    zt = 11.2; atap_pelana(cx, y0 + 3.4, zt, 10.4, 16.8, 3.3, gh, math.pi / 2, .9); kotak(cx, y0 - .9, zt - .32, 17.6, .5, .36, h, 0)
    me = bpy.data.meshes.new("gunungan"); me.from_pydata([(cx - 8.2, y0 - 1.25, zt), (cx + 8.2, y0 - 1.25, zt), (cx, y0 - 1.25, zt + 3.05)], [], [(0, 1, 2)]); _obj("gunungan", me, bahan("kisi-krem", "e9e0c6", .8, ragam=.03))
    for i in range(33): u = -7.7 + i * .48; kotak(cx + u, y0 - 1.3, zt, .05, .05, max(.05, 3.05 * (1 - abs(u) / 8.2)), bahan("sela-kisi", "8c8a72", .9), 0)
    for s in (-1, 1): d = prisma([(0, 0), (9.95, 0), (9.95, .42), (0, .42)], 0, .22, h, 0); d.rotation_euler = (math.pi / 2, -math.atan2(3.3, 9.3) if s < 0 else math.atan2(3.3, 9.3), 0 if s < 0 else 0); d.location = (cx - 9.3, y0 - 1.42, zt - .25) if s < 0 else (cx + .12, y0 - 1.42, zt + 3.2)
    # atap limas bertumpuk
    z = limas(cx, y0 + 14.8, 7.3, 43, 21.6, 4.2, gh, .4, jurai=7.6); kotak(cx, y0 + 14.8, z - .3, 13, 9.4, 1.5, k, 0); [kotak(cx + q, y0 + 10.06, z + .25, 1.6, .1, .7, kaca_kelas(), 0) for q in (-4.6, -2.3, 0, 2.3, 4.6)]; z = limas(cx, y0 + 14.8, z + 1.2, 13, 9.4, 3.4, gh, .9)
    for r, d, f in ((.95, .25, .5), (.62, .8, .6), (.3, 1.3, 1.)): bola(cx, y0 + 14.8, z + d, r, bj, (1, 1, f), 3)
    tabung(cx, y0 + 14.8, z + 1.3, .06, 1.5, bj, .02, 8); bola(cx, y0 + 14.8, z + 2.9, .16, bj, rinci=2)
    for i, (u, v) in enumerate(((17.5, 21.5), (19.6, 21.5))): tabung(cx + u, y0 + v, 9.0, .85, 1.5, bahan("tandon", "d98a3d", .6, ragam=.05), sisi=20, tumpul=.12); kotak(cx + u, y0 + v, 7.2, 1.9, 1.9, 1.85, k, .02)


def gedung_tiga(x, y, l, p, atap, warna_atap, kanopi, lantai=3, t=3.55):
    """Gedung kelas tiga lantai memanjang sumbu y; muka panjangnya menghadap +x, ujungnya menghadap jalan (-y)."""
    k, h = krem(), hijau(); H = lantai * t; kotak(x, y, 0, l, p, H, k, .03); kotak(x, y, 0, l + .16, p + .16, 1.0, bahan("kelabu-kaki", "8d948f", .85, ragam=.12), 0)
    Px = lambda u, q: (x + l / 2 + q, y + u); Py = lambda u, q: (x + u, y - p / 2 - q); nx, ny = int(p / 4.1), int(l / 4.1)
    for f in range(lantai):
        z = f * t + 1.05
        for i in range(nx): u = -p / 2 + (i + .5) * p / nx; jendela(Px, u, z, 2.9, 2.0, 3, "x"); ac(Px, u + 2.0, z + .5, "x") if (i + f) % 3 == 0 else None
        for i in range(ny): u = -l / 2 + (i + .5) * l / ny; jendela(Py, u, z, 2.9, 2.0, 3)
        for i in range(nx + 1): kotak(x + l / 2 + .12, y - p / 2 + .2 + i * (p - .4) / nx, f * t, .3, .45, t, bahan("krem-tua", "d9d1bd", .85, ragam=.12), .01)
        if f < lantai - 1 or atap == "limas":
            zk = (f + 1) * t - .28
            if f < lantai - 1:
                for q in ([(x + l / 2, y - p / 2), (x + l / 2 + 1.5, y - p / 2 - 1.5), (x + l / 2 + 1.5, y + p / 2), (x + l / 2, y + p / 2)], [(x - l / 2, y - p / 2), (x - l / 2, y - p / 2 - 1.5), (x + l / 2 + 1.5, y - p / 2 - 1.5), (x + l / 2, y - p / 2)]):
                    a = [(px, py, zk + (.62 if (px <= x + l / 2 + .01 and py >= y - p / 2 - .01) else 0)) for px, py in q]
                    for d in (0, -.12): panel([(m[0], m[1], m[2] + d) for m in a], kanopi)
                pipa([(x - l / 2, y - p / 2 - 1.5, zk - .06), (x + l / 2 + 1.5, y - p / 2 - 1.5, zk - .06), (x + l / 2 + 1.5, y + p / 2, zk - .06)], .1, h, 6)
    if atap == "limas": limas(x, y, H + .1, l, p, 4.0, warna_atap, 1.2)
    else:
        atap_pelana(x, y, H + .05, p, l, 2.9, warna_atap, math.pi / 2, 1.1)
        for s in (-1, 1): me = bpy.data.meshes.new("sopi"); me.from_pydata([(x - l / 2, y + s * p / 2, H), (x + l / 2, y + s * p / 2, H), (x, y + s * p / 2, H + 2.5)], [], [(0, 1, 2)]); _obj("sopi", me, k)
        for s in (-1, 1): pipa([(x + s * (l / 2 + 1.1), y - p / 2 - 1.1, H + .05), (x + s * (l / 2 + 1.1), y + p / 2 + 1.1, H + .05)], .12, h, 6)
        for s in (-1, 1): pipa([(x + s * (l / 2 + 1.1), y - p / 2 - 1.12, H + .02), (x, y - p / 2 - 1.12, H + 2.95)], .12, h, 6)


def menara_radio(x, y, z, tinggi):
    """Menara Radio Jazirah di belakang Gedung A."""
    m = [bahan("menara-" + w, w, .5, .2, 0) for w in ("c23b2e", "f0ede6")]; r = .42; n = int(tinggi / 1.1)
    for i in range(n):
        q = m[(i // 5) % 2]; a, b = z + i * tinggi / n, z + (i + 1) * tinggi / n; T = [(x + r * math.cos(t), y + r * math.sin(t)) for t in (.5, .5 + 2.094, .5 + 4.189)]
        for j in range(3): pipa([(*T[j], a), (*T[j], b)], .06, q, 5); pipa([(*T[j], a), (*T[(j + 1) % 3], b)], .035, q, 4)
    for a in (.4, 2.5, 4.6):
        for f in (.55, .95): pipa([(x, y, z + tinggi * f), (x + math.cos(a) * 17, y + math.sin(a) * 9, 7.5)], .018, bahan("kawat", "6a6e70", .5, .6, 0), 4)
    tabung(x, y, z + tinggi, .03, 1.6, m[1], sisi=6)


def mobil(x, y, w, rot=0.):
    c = bahan("mobil-" + w, w, .25, .2, 0); kc = kaca("kaca-mobil", "141a1d", 9, 9, 0.); hh = bahan("karet", "1c1d1f", .8, ragam=0); ob = [kotak(0, 0, .3, 4.3, 1.75, .62, c, .16, ruas=3)]; ob += [lereng([(-1.95, -.8), (1.15, -.8), (1.15, .8), (-1.95, .8)], [(-1.75, -.68), (.45, -.68), (.45, .68), (-1.75, .68)], .9, .68, kc), kotak(-.62, 0, 1.53, 2.2, 1.38, .08, c, .03)]
    for a in (-1.35, 1.35):
        for b_ in (-.84, .84): o = tabung(0, 0, 0, .33, .22, hh, sisi=20); o.rotation_euler = (math.pi / 2, 0, 0); o.location = (a, b_ + .11, .33); ob.append(o)
    o = gabung(ob, "mobil"); o.location = (x, y, .06); o.rotation_euler = (0, 0, rot); return o


def lapangan(x0, y0, x1, y1):
    """Lapangan futsal di muka gedung, berpagar kawat hijau."""
    kotak((x0 + x1) / 2, (y0 + y1) / 2, 0, x1 - x0, y1 - y0, .1, bahan("beton-lapangan", "c3bcae", .9, ragam=.14, skala=.35, tonjol=.2), .02); p = bahan("garis-lapangan", "f1eee6", .8, ragam=.06); mx, my = (x0 + x1) / 2, (y0 + y1) / 2; a, b, c, d = x0 + 1.4, y0 + 1.4, x1 - 1.4, y1 - 1.4; t = .13
    pipa([(a, b, .1), (c, b, .1), (c, d, .1), (a, d, .1)], .07, p, 4, True); pipa([(mx, b, .1), (mx, d, .1)], .07, p, 4); pipa([(mx + 2.2 * math.cos(i / 28 * 6.283), my + 2.2 * math.sin(i / 28 * 6.283), .1) for i in range(28)], .07, p, 4, True)
    for s, x in ((1, a), (-1, c)): pipa([(x + s * 4 * math.sin(q / 12 * math.pi), my + 4 * math.cos(q / 12 * math.pi), .1) for q in range(13)], .07, p, 4); pipa([(x, my - 1.5, .1), (x, my - 1.5, 2.1), (x, my + 1.5, 2.1), (x, my + 1.5, .1)], .06, p, 8); [pipa([(x, my + q, 2.1), (x - s * .9, my + q, .1)], .03, p, 6) for q in (-1.5, 1.5)]
    h = bahan("pagar-hijau", "2f7a5c", .5, .2, 0); T = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    for (a_, b_), (c_, d_) in zip(T, T[1:] + T[:1]):
        n = max(1, round(math.hypot(c_ - a_, d_ - b_) / 3.2))
        for i in range(n + 1):
            x, y = a_ + (c_ - a_) * i / n, b_ + (d_ - b_) * i / n
            if not (y == y1 and mx + 5 < x < mx + 9): tabung(x, y, .08, .055, 3.2, h, sisi=8)
        for z in (.15, 1.7, 3.25): pipa([(a_, b_, z), (c_, d_, z)], .03, h, 5)
        for i in range(int(math.hypot(c_ - a_, d_ - b_) / .8)): q = (i + .5) * .8 / math.hypot(c_ - a_, d_ - b_); x, y = a_ + (c_ - a_) * q, b_ + (d_ - b_) * q; pipa([(x, y, .15), (x + (c_ - a_) * .0 + (.8 if c_ > a_ else -.8 if c_ < a_ else 0), y + (.8 if d_ > b_ else -.8 if d_ < b_ else 0), 3.2)], .010, h, 3)


def rumah_kampung(x, y, p, l, mat, cat, rot=0.):
    k = bahan("cat-" + cat, cat, .85, ragam=.1); g = kaca("kaca-rumah", "2c3432", 1.4, 3, .7); t = bahan("kusen-kayu", "6e4a30", .7); ob = [kotak(0, 0, 0, p, l, 3.1, k, .03), atap_pelana(0, 0, 3.0, p, l, 1.9, mat, 0, .7)]
    for s in (-1, 1): me = bpy.data.meshes.new("sopi"); me.from_pydata([(s * p / 2, -l / 2, 3.05), (s * p / 2, l / 2, 3.05), (s * p / 2, 0, 4.75)], [], [(0, 1, 2)]); ob.append(_obj("sopi", me, k))
    for u, w, h, z in ((-p * .28, 1.3, 1.3, 1.1), (p * .05, 1.0, 2.2, .05), (p * .32, 1.3, 1.3, 1.1)): ob += [kotak(u, -l / 2 - .03, z, w, .1, h, g if z > .5 else t, 0), kotak(u, -l / 2 - .05, z + h, w + .2, .12, .1, t, 0)]
    for v in (-l * .2, l * .22): ob += [kotak(p / 2 + .03, v, 1.1, .1, 1.3, 1.3, g, 0), kotak(p / 2 + .05, v, 2.4, .12, 1.5, .1, t, 0)]
    te = kotak(p * .05, -l / 2 - 1.0, 2.55, p * .7, 2.0, .08, mat, 0); te.rotation_euler = (.18, 0, 0); ob += [te] + [tabung(p * .05 + q * p * .33, -l / 2 - 1.85, 0, .05, 2.4, t, sisi=8) for q in (-1, 1)]
    bpy.context.view_layer.update(); o = gabung(ob, "rumah"); o.location = (x, y, 0); o.rotation_euler = (0, 0, rot); return o


def meja_kumpul(x, y):
    """Titik awal ceritanya: sekumpulan mahasiswa dengan laptop dan papan tulis di bawah pohon."""
    k = bahan("kayu-bangku", "9a6b42", .7, ragam=.2, skala=6); h = bahan("besi-hitam", "24272a", .45, .5, .04)
    kotak(x, y, .72, 4.4, 1.15, .07, k, .015)
    for s in (-1.9, 1.9): kotak(x + s, y, 0, .08, .9, .72, h, .01)
    for s in (-1.15, 1.15): kotak(x, y + s, .4, 4.2, .4, .06, k, .015); [kotak(x + q, y + s, 0, .07, .34, .4, h, .01) for q in (-1.8, 1.8)]
    g = bahan("laptop", "b9bdc0", .35, .6, 0); ly = bahan("layar-laptop", "20303a", .2, ragam=0, nyala="bfe0ff", kuat=5)
    for i, (px, s) in enumerate(((-1.5, -1), (-.2, -1), (1.3, -1), (-.9, 1), (.6, 1))):
        yy = y + s * .28; kotak(x + px, yy, .79, .38, .27, .02, g, .004); o = kotak(x + px, yy - s * .14, .8, .38, .014, .26, g, .004); o.rotation_euler = (s * .28, 0, 0); q = kotak(x + px, yy - s * .128, .825, .34, .006, .21, ly, 0); q.rotation_euler = (s * .28, 0, 0)
    O = [(-1.5, -1, "e6e1d6", "2f3338", None, "1d1a18", 0), (-.2, -1, "a5402f", "3b4048", "d9cdb9", "1d1a18", 2), (1.3, -1, "3f6b5d", "39322d", None, "1d1a18", 1), (-.9, 1, "d9a441", "2c3035", None, "2a211b", 3), (.6, 1, "7c8b92", "2f3338", "39424a", "1d1a18", 0)]
    for px, s, bj, cl, jb, rb, kl in O: orang(x + px, y + s * 1.18, -.03, -s * math.pi / 2, bj, cl, rb, kl, jb, "duduk")
    orang(x + 3.5, y + 1.4, 0, 3.5, "2f3b46", "6b6152", kulit=1, pose="menunjuk")
    p = bahan("papan-tulis", "f7f6f1", .25, ragam=0); q = kotak(x + 4.1, y + 2.3, .85, 2.3, .06, 1.35, p, .01, -.45); kotak(x + 4.1, y + 2.33, .8, 2.42, .05, 1.45, bahan("kusen", "c9ccc9", .4, .3, 0), .01, -.45)
    tn = bahan("tinta", "2a2d30", .7, ragam=0); c, s = math.cos(-.45), math.sin(-.45); T = lambda u, z: (x + 4.1 + c * u + s * .05, y + 2.3 + s * u - c * .05, z)
    kot = [(-.75, 1.75), (-.1, 1.95), (-.1, 1.5), (.65, 1.75)]
    for u, z in kot: pipa([T(u - .17, z - .09), T(u + .17, z - .09), T(u + .17, z + .09), T(u - .17, z + .09)], .012, tn, 4, True)
    for a, b in ((0, 1), (0, 2), (1, 3), (2, 3)): pipa([T(kot[a][0] + .18, kot[a][1]), T(kot[b][0] - .18, kot[b][1])], .01, tn, 4)
    for s in (-.9, .9): pipa([T(s, .9), T(s * 1.05, 0)], .025, h)


def buat():
    alas(PETA["umb"], bahan("rumput-dasar", "7d8f51", .95, ragam=.2, skala=.5)); rmp = petak_rumput(); h = hijau(); bt = bahan("beton-tepi", "c4bcac", .9, ragam=.15); aspal = bahan("aspal", "57565a", .95, ragam=.14, skala=.6, tonjol=.4); cat = bahan("cat-jalan", "e8e4d8", .8, ragam=.1)
    bata = ubin("paving-bata", "a8705a", "96604c", "6f4a3c", (.42, .21), .5, .9, .012, .35, .16); pv = ubin("paving", "c4beb1", "b5afa2", "8e887c", (.42, .21), .5, .9, .012, .3)
    # Jalan Bali masuk kampus, lalu pelataran paving bata di muka gedung
    kotak(85.5, -9, 0, 95, 5.4, .06, aspal, 0); kotak(85.5, -3.2, 0, 82, 6.2, .08, bata, .02); kotak(112.2, 14.6, 0, 5.4, 29.3, .08, bata, .02); kotak(61.8, 14.6, 0, 2.6, 29.3, .08, bata, .02)
    for i in range(24): kotak(40.5 + i * 3.9, -9, .06, 1.7, .12, .012, cat, 0) if not 90 < 40.5 + i * 3.9 < 99 else None
    for i in range(7): kotak(92.4 + i * .85, -9, .06, .45, 5.0, .012, cat, 0)                       # zebra cross di muka tangga
    bb, bp = bahan("kanstin-biru", "3f6fae", .8, ragam=.1), bahan("kanstin-putih", "eeeae0", .8, ragam=.08)
    for i in range(62): kotak(47.6 + i * 1.0, -11.6, 0, .98, .26, .26, bb if i % 2 else bp, .03) if 47.6 + i < 91.6 else None
    for i in range(30): kotak(98.9 + i * 1.0, -11.6, 0, .98, .26, .26, bb if i % 2 else bp, .03) if not 105.6 < 98.9 + i < 109.2 else None
    gedung_a(86, 0); gedung_tiga(54.4, 14.2, 12.4, 34, "limas", genting_lumut(), genting_hijau()); gedung_tiga(121.4, 14.6, 11.4, 31, "pelana", seng(), seng()); menara_radio(93.5, 23.4, 7.4, 27)
    # koridor beratap antara Gedung A dan gedung sebelahnya
    atap_pelana(112.3, 9.5, 3.9, 7.2, 3.0, .8, genting_lumut(), 0, .3); [tabung(109.8 + a, 9.5 + b, 0, .09, 3.9, h, sisi=10) for a in (0, 5) for b in (-1.3, 1.3)]; kotak(112.3, 9.5, .0, 6, 2.6, .2, pv, .02)
    kotak(107.4, -18.6, 0, 3, 13, .07, pv, .02); lapangan(49.5, -31, 79.5, -14)
    # meja tempat mereka berkumpul: dari sini jalur pertamanya ditarik
    prisma([(95 + math.cos(a / 40 * 6.283) * 8, -22 + math.sin(a / 40 * 6.283) * 8) for a in range(40)], 0, .1, pv, .02); meja_kumpul(94.4, -22.4)
    jejak()
    # tiang bendera di sudut lapangan
    br = bahan("baja", "a9adb0", .35, .8, 0); tabung(82.6, -14.6, 0, 1.0, .35, bt, sisi=32, tumpul=.03); tabung(82.6, -14.6, .35, .06, 9.2, br, .035, 12); bola(82.6, -14.6, 9.6, .1, br, rinci=2)
    for k, c in enumerate(("c9242c", "f4f2ee")):
        bm = bmesh.new(); nn = 12; a = [[bm.verts.new((82.65 + i / nn * 2.6, -14.6 + .16 * math.sin(i * .75) * i / nn, 9.35 - k * .87 - j * .87 - .02 * i)) for i in range(nn + 1)] for j in range(2)]; [bm.faces.new((a[0][i], a[0][i + 1], a[1][i + 1], a[1][i])) for i in range(nn)]; o = _obj("bendera", _mesh(bm), bahan("kain-" + c, c, .8, ragam=0), halus=True); o.modifiers.new("t", "SOLIDIFY").thickness = .02
    # parkir mobil beratap seng dan motor di muka gedung
    kotak(117, -23, 0, 18, 17, .06, bahan("beton-parkir", "bdb6a8", .9, ragam=.14, skala=.4), .02); o = atap_pelana(117, -26.4, 3.1, 16, 5.6, 1.0, seng(), 0, .5); [tabung(109.6 + i * 3.7, -26.4 + b, 0, .07, 3.1, h, sisi=10) for i in range(5) for b in (-2.7, 2.7)]
    for x, w, y in ((111.4, "e8e5dd", -26.4), (115.1, "3a4045", -26.4), (118.8, "a8242a", -26.4), (122.5, "c9ccce", -26.4), (113.6, "d9d6cd", -17.8), (119.6, "1f2326", -17.8)): mobil(x, y, w, math.pi / 2)
    mm = [motor("b23b34"), motor("2f3338"), motor("d9d4c8"), motor("3f5f8a"), motor("7a7f86")]
    for i in range(16): cetak(R.choice(mm), 63.8 + i * .9 + R.uniform(-.1, .1), -2.6, .08, math.pi / 2 + R.uniform(-.1, .1)) if i not in (6, 11) else None
    for i in range(13): cetak(R.choice(mm), 97.4 + i * .9 + R.uniform(-.1, .1), -2.6, .08, math.pi / 2 + R.uniform(-.1, .1)) if i not in (5,) else None
    # glodokan tiang berjajar di muka Gedung A, ciri kampus ini
    glo = glodokan(8.2, "glodokan-besar"); ket = pohon_ketapang(); rin = pohon_rindang(8.5, 3.4); sm = semak(); sb = semak(.5, "6b9443", "semak-bunga", "c85a4a"); sk = semak(.55, "8a9a3e", "semak-kuning", "e0b04a"); po = bahan("pot", "2f3234", .8)
    for x in (64.4, 67.6, 70.8, 74.0, 97.8, 101.0, 104.2, 107.2): cetak(glo, x + R.uniform(-.2, .2), -1.1, 0, R.uniform(0, 6), (1.05, 1.05, R.uniform(.82, 1.0)))
    for x in (64, 65.4, 66.8, 68.3, 69.8, 71.3, 72.8, 74.6, 98.4, 99.9, 101.6, 103.1, 104.8, 106.4): cetak(R.choice((sm, sk, sb)), x, -.75, 0, R.uniform(0, 6), R.uniform(.7, .95))
    for s in (-1, 1):
        for i in range(3): tabung(86 + s * (9.4 + i * .5), -3.2 - i * 1.1, .08, .3, .5, po, .38, 16); cetak(R.choice((sb, sk)), 86 + s * (9.4 + i * .5), -3.2 - i * 1.1, .5, R.uniform(0, 6), .62)
    for x, y, s in ((90.2, -17.4, .95), (85.6, -26.2, .85), (102.4, -28.8, .66), (46.4, -14.2, .7)): cetak(ket, x, y, 0, R.uniform(0, 6), s)
    for x, y, s in ((44, -25.6, .8), (86.8, -31, .5), (124.8, -31.2, .5), (47, 31, .7), (64.8, 30.2, .62), (108.2, 30.4, .66), (112.4, 28.4, .5)): cetak(rin, x, y, 0, R.uniform(0, 6), s)
    # Kampung Bali: rumah warga di antara pantai dan kampus
    ge = genting(); sr = ubin("seng-karat", "8d4a3c", "7d3f33", "5a2f28", (.36, 6.), 0, .7, .03, .7, .2)
    for x, y, p, l, m, w, r in ((42.2, 25.4, 8.4, 7, ge, "e4d3b4", 0), (41.6, 13.2, 8.2, 6.6, sr, "cfdcd2", 0), (42.4, 2.2, 7.6, 6.2, ge, "ead9c9", 0), (43.4, -21, 6.6, 5.4, sr, "e8e0cc", 0)): rumah_kampung(x, y, p, l, m, w, r)
    tabung(45.4, -12.7, 0, .05, 2.9, br, sisi=8); kotak(46.4, -12.7, 2.3, 2.1, .06, .62, bahan("plang-hijau", "1f6b4a", .5, ragam=0), .02); tulisan("JL. BALI", 46.4, -12.75, 2.44, .42, bahan("cetak-putih", "e9e6dd", .6, ragam=0), tebal=.02, berkas=GF + "ArchivoBlack-Regular.ttf")
    # tanahnya menipis: petak rumput dan paving terlepas satu per satu di atas papan
    RR = random.Random(4)
    for i in range(150):
        x = 129.5 + RR.random() ** 1.7 * 15; y = RR.choice((RR.uniform(-31, -14.4), RR.uniform(-5.4, 6), RR.uniform(-31, 30))); s = RR.choice((1, 1, 2)) * (1.0 - (x - 129.5) / 30); x, y = round(x), round(y)
        if -15 < y < -3.4 or dalam((x - 1.4, y), PETA["umb"]) or (x > 145 and y < -17): continue
        kotak(x, y, 0, s - .06, s - .06, .12 + RR.random() * .16, RR.choice((bahan("rumput-dasar", "7d8f51"), bahan("rumput-dasar", "7d8f51"), bata, pv)), .02)
    lar = [persegi(38, -12.2, 133, -6), persegi(44.5, -6.4, 127.6, .2), persegi(60, -1, 115.2, 27), persegi(47.4, -3.4, 63.2, 32), persegi(109.4, -4, 128.4, 31.2), persegi(107.8, -31.6, 126.2, -14.3), persegi(49.3, -31.2, 79.7, -13.8), persegi(105.8, -25.4, 109, -12), [(95 + math.cos(a / 16 * 6.283) * 8, -22 + math.sin(a / 16 * 6.283) * 8) for a in range(16)], persegi(93.7, -16, 96.3, -9)] + [persegi(x - 4.4, y - 5.4, x + 4.4, y + 3.8) for x, y in ((42.2, 25.4), (41.6, 13.2), (42.4, 2.2))] + [persegi(40, -26, 47, -18.2)]
    rumput(rmp, PETA["umb"], 0, lar)
    for i in range(34): x, y = R.uniform(39, 48), R.uniform(-31, 31); cetak(R.choice((sm, sb, sk)), x, y, 0, R.uniform(0, 6), R.uniform(.5, .9)) if not any(dalam((x, y), q) for q in lar) else None
    for i in range(22): x, y = R.uniform(81, 107), R.uniform(-32, -13); cetak(R.choice((sm, sb, sk)), x, y, 0, R.uniform(0, 6), R.uniform(.5, .85)) if not any(dalam((x, y), q) for q in lar) else None
    for x in (52, 64, 76, 104, 116, 127): lampu_jalan(x, -6.0, -math.pi / 2)
    for x, y in ((87.6, -17.2), (102.6, -19.4)): lampu_jalan(x, y, 0 if x < 95 else math.pi, 3.6, 70)
    for x, y, r in ((99.6, -14.4, math.pi), (88.6, -24.6, -math.pi / 2)): bangku(x, y, r, .05)
    for x, y, r, b, c, j, kl, ts in ((60.5, -7.9, 0, "e6e1d6", "2f3338", None, 0, "39424a"), (61.3, -8.7, .1, "8a9a6a", "39322d", "d9cdb9", 2, None), (79, -9.8, 3.1, "c9a27a", "2f3338", None, 1, "a5402f"), (83.4, -4.0, 1.4, "d9d4c8", "4b4338", "39424a", 0, None), (88.6, -5.9, 1.5, "6d7f88", "2f3338", None, 3, "24272a"), (89.5, -5.7, 1.6, "b55a43", "39322d", "e3dccd", 1, None), (110.8, -4.2, 2.6, "3f6b5d", "2f3338", None, 2, "24272a"), (112.0, 3.4, 1.8, "e6e1d6", "39322d", None, 1, None), (113, 17, -1.5, "cfc3ae", "39322d", "7c5a48", 0, None), (61.8, 6, -1.4, "e6e1d6", "2f3338", None, 3, "39424a"), (104.2, -4.6, -2.2, "d3b07a", "2f3338", "4e5a52", 2, "39322d"), (58, -21, .8, "a5402f", "24272a", None, 1, None), (66, -24.5, 2.4, "e6e1d6", "24272a", None, 3, None), (71, -20.4, 3.4, "d9a441", "24272a", None, 2, None), (46.4, -8.2, 0, "d8d3c8", "39322d", None, 2, None)): orang(x, y, .1, r, b, c, kulit=kl, jilbab=j, tas=ts)
    bola(63.6, -22.8, .3, .2, bahan("bola-futsal", "f2efe6", .5, ragam=.1), rinci=2)


def jejak():
    """Jalur pertama: lima garis tipis dari lima laptop di meja, bergabung jadi satu, lalu menyusuri jalan sampai ke papan CodeIn."""
    e = bahan("emas-jalur", "f0c063", .32, .55, .04, skala=3); g = bahan("alur-jalur", "33302a", .7, ragam=.1)
    for i, px in enumerate((92.9, 93.65, 94.4, 95.15, 95.9)): u = (i - 2) * .27; t = [(px, -20.6 - (.35 if i % 2 else 0)), (px, -18.2 + abs(i - 2) * -.35), (95 + u, -18.2 + abs(i - 2) * -.35 + abs(px - 95 - u)), (95 + u, -15.4)]; pita_jalur(t, .15, .1, .03, e)
    T = [(95, -15.8), (95, -14.6), (97, -12.6), (135.2, -12.6)]; pita_jalur(T, 1.5, .02, .10, g); pita_jalur(T, 1.0, .06, .09, e)

"""Bagian 3: CodeIn. Data center (hosting), gedung CodeIn News, Galeri Komunitas, GI FT, dan alun-alun dengan lambangnya.
Biru pertama kali muncul di sini: lambang, serat optik di lantai, dan lampu rak server."""
from dasar import *
from alat import _obj, _mesh, _daun
X0, X1, Y0, Y1 = 144, 236, -42, 38
TINGGI = 26


def biru(nama="biru", kuat=1.6, selalu=.25): return bahan(nama, "1677ff", .35, ragam=0, nyala="1a7dff", kuat=kuat, selalu=selalu)


def lambang(x, y, z, s):
    """Lambang CodeIn sebagai patung, menghadap kamera."""
    g = bahan("grafit-lambang", "151a22", .32, .3, 0); b = biru("biru-lambang", .30, .10); v = KANAN; P = lambda u, w: (x + v.x * u * s, y + v.y * u * s, z + w * s)
    c = [(1.75, 4.05), (1.0, 4.05)] + [(1.0 - 1.3 * math.sin(t), 2.75 + 1.3 * math.cos(t)) for t in [i / 10 * math.pi / 2 for i in range(1, 11)]] + [(-.3, 1.95)] + [(1.0 - 1.3 * math.cos(t), 1.95 - 1.3 * math.sin(t)) for t in [i / 10 * math.pi / 2 for i in range(1, 11)]] + [(1.75, .65)]
    r = .5 * s; pipa([P(*q) for q in c], r, g, 32); [bola(*P(*q), r, g, rinci=4) for q in (c[0], c[-1])]
    k = [(2.52, 3.3), (1.35, 2.4), (2.52, 1.42)]; pipa([P(*q) for q in k], r * .92, b, 32); [bola(*P(*q), r * .92, b, rinci=4) for q in k]


def kipas(x, y, z, r=.8):
    b = bahan("mesin", "b4b8b8", .6, .2); h = bahan("gelap", "17150f", .95, ragam=0); tabung(x, y, z, r, .16, b, sisi=28); tabung(x, y, z + .1, r * .88, .08, h, sisi=28)
    for i in range(5): o = kotak(x, y, z + .18, r * 1.55, r * .24, .03, bahan("bilah", "7d8486", .5, .4, 0), .005, i * math.pi / 5)
    tabung(x, y, z + .17, r * .2, .06, b, sisi=14)


def data_center(cx, cy):
    """Gedung hosting: bilah logam rapat, sudut kaca yang memperlihatkan rak, pendingin di atap, genset di samping."""
    p, l, h = 34, 18, 9.4; g = bahan("grafit", "2b3035", .5, .45, .05); g2 = bahan("grafit-2", "3b4147", .5, .4, .05); bt = bahan("beton-dc", "c9c7c0", .8, ragam=.08, skala=.5); kc = kaca("kaca-dc", "10171c", 30, 30, 0., kasar=.04)
    kotak(cx, cy, 0, p + 1.2, l + 1.2, .5, bt, .05); kotak(cx, cy, .5, p, l, h - .5, g, .04)
    for i in range(int(p / .55)):                                                              # bilah muka kiri
        x = cx - p / 2 + .35 + i * .55
        if x < cx + p / 2 - 11.4: kotak(x, cy - l / 2 - .16, 1.9, .16, .34, h - 2.5, g2 if i % 7 else bahan("bilah-terang", "79838a", .4, .6, 0), .01)
    for i in range(int(l / .55)):
        y = cy - l / 2 + .35 + i * .55
        if y > cy - l / 2 + 7.6: kotak(cx + p / 2 + .16, y, 1.9, .34, .16, h - 2.5, g2 if i % 6 else bahan("bilah-terang", "79838a", .4, .6, 0), .01)
    # sudut kaca: rak server terlihat dari luar
    x0, x1, y0, y1 = cx + p / 2 - 11, cx + p / 2 + .05, cy - l / 2 - .05, cy - l / 2 + 7.2; kotak((x0 + x1) / 2, (y0 + y1) / 2, .9, x1 - x0, y1 - y0, 6.6, bahan("ruang-server", "0c1014", .8, ragam=0), 0)
    rk = bahan("rak", "1a1f25", .45, .4, 0); led = [biru("led-biru", 9, 2.2), bahan("led-putih", "d9f0ff", .4, ragam=0, nyala="cfeaff", kuat=7, selalu=1.6), bahan("led-hijau", "58e08c", .4, ragam=0, nyala="4be07f", kuat=7, selalu=1.6)]
    for i in range(7):
        x = x0 + 1.0 + i * 1.48; kotak(x, y0 - .05, 1.15, 1.26, .12, 5.7, rk, .02)
        for k in range(17):
            for q in range(3): kotak(x - .4 + q * .4 + R.uniform(-.06, .06), y0 - .125, 1.4 + k * .32, R.choice((.06, .1, .22)), .03, .05, R.choices(led, (6, 4, 1))[0], 0)
    for i in range(4):
        y = y0 + 1.0 + i * 1.6; kotak(x1 + .05, y, 1.15, .12, 1.3, 5.7, rk, .02)
        for k in range(17):
            for q in range(3): kotak(x1 + .125, y - .42 + q * .42 + R.uniform(-.06, .06), 1.4 + k * .32, .03, R.choice((.06, .1, .22)), .05, R.choices(led, (6, 4, 1))[0], 0)
    ks = bahan("kusen-dc", "8d969b", .35, .7, 0)
    for i in range(6): kotak(x0 + i * (x1 - x0) / 5, y0 - .42, .6, .1, .12, 7.0, ks, 0)
    for i in range(4): kotak(x1 + .42, y0 + i * (y1 - y0) / 3, .6, .12, .1, 7.0, ks, 0)
    for z in (.6, 7.5): kotak((x0 + x1) / 2 + .2, y0 - .42, z, x1 - x0 + .5, .14, .12, ks, 0); kotak(x1 + .42, (y0 + y1) / 2 - .2, z, .14, y1 - y0 + .5, .12, ks, 0)
    lp = bahan("cahaya-rak", "dff1ff", .5, ragam=0, nyala="bfe2ff", kuat=6, selalu=1.); kotak((x0 + x1) / 2, y0 - .25, 7.3, x1 - x0 - .4, .1, .08, lp, 0); kotak(x1 + .25, (y0 + y1) / 2, 7.3, .1, y1 - y0 - .4, .08, lp, 0)
    w = bahan("huruf-putih", "f2f2ee", .5, ragam=0, nyala="fff4e2", kuat=2.2); t = tulisan("CODEIN HOSTING", cx - p / 2 + 1.3, cy - l / 2 - .42, h - 2.1, 1.35, w, tebal=.12, berkas=GF + "ArchivoBlack-Regular.ttf", rata="LEFT"); kotak(cx - p / 2 + 7.7, cy - l / 2 - .2, h - 2.5, 14.6, .5, 1.9, g, .03)
    kotak(cx, cy, h, p + .4, l + .4, .5, g2, .04); kotak(cx, cy, h + .32, p - .5, l - .5, .2, bahan("atap-dak", "b9b6ad", .95, ragam=.12), 0)
    ms = bahan("mesin", "b4b8b8", .6, .2); ms2 = bahan("mesin-2", "d3d5d2", .6, .1)
    for i in range(6):
        for j in range(2):
            x, y = cx - 13.4 + i * 4.3, cy + 1.6 + j * 4.2; kotak(x, y, h + .55, 3.6, 3.0, 1.5, ms2, .06); [kotak(x - 1.5 + k * .3, y - 1.53, h + .75, .05, .04, 1.1, ms, 0) for k in range(11)]; kipas(x - .85, y, h + 2.05, .72); kipas(x + .85, y, h + 2.05, .72)
    pp = bahan("pipa-air", "d8dad7", .4, .5, 0)
    for y in (cy - .5, cy - 1.0): pipa([(cx - 15.6, y, h + .85), (cx + 11, y, h + .85), (cx + 11, y + 6, h + .85)], .13, pp)
    sr = bahan("panel-surya", "141d2b", .15, .2, 0); br = bahan("kusen", "c9ccc9", .4, .3, 0)
    for i in range(8): o = kotak(cx - 14.4 + i * 2.5, cy - 5.6, h + .95, 2.3, 3.3, .07, sr, .01); o.rotation_euler = (.24, 0, 0); q = kotak(cx - 14.4 + i * 2.5, cy - 5.6, h + .93, 2.38, 3.38, .06, br, .01); q.rotation_euler = (.24, 0, 0)
    pipa([(cx + 13.4, cy + 6.6, h + .5), (cx + 13.4, cy + 6.6, h + 7.4)], .07, br)
    for z in (4.2, 5.4, 6.6): tabung(cx + 13.4 + .3, cy + 6.6 - .3, h + z, .34, .08, ms2, sisi=18); bola(cx + 13.4, cy + 6.6, h + z, .12, ms, rinci=1)
    bola(cx + 13.4, cy + 6.6, h + 7.5, .13, bahan("lampu-menara", "ff4a36", .4, ragam=0, nyala="ff4a36", kuat=30, selalu=2), rinci=2)
    # genset dan trafo
    kn = bahan("genset", "e4e1d8", .6, ragam=.06); gx = cx - p / 2 - 5.0
    for j in range(2): y = cy + 4.6 - j * 6; kotak(gx, y, .1, 5.4, 2.5, .3, bt, .02); kotak(gx, y, .4, 5.2, 2.3, 2.6, kn, .06); [kotak(gx - 2.1 + k * .28, y - 1.17, .9, .1, .04, 1.6, g2, 0) for k in range(8)]; pipa([(gx + 1.8, y, 3.0), (gx + 1.8, y, 4.1), (gx + 2.2, y, 4.3)], .12, ks); kotak(gx + 1.2, y - 1.18, .7, .8, .04, 1.9, bahan("pintu-genset", "c4bfb2", .6), .01)
    pagar([(gx - 3.4, cy + 7.4), (gx - 3.4, cy - 4.6), (gx + 3.2, cy - 4.6)], 2.1, bahan("pagar-dc", "6c7478", .5, .5, 0), 1.3, 0, 4)


def gedung_news(cx, cy):
    """CodeIn News: menara kaca perunggu dengan layar besar. Isi layarnya ditimpa judul berita asli di peramban."""
    p, l, n, t = 22, 18, 7, 3.7; h = n * t; b = bahan("perunggu", "5b4a3a", .42, .55, .05); g = kaca("kaca-news", "2a2c2b", 1.8, 3.7, .62); s = bahan("batu-krem", "d9cfbe", .8, ragam=.08, skala=.6)
    kotak(cx, cy, 0, p + 2, l + 2, .3, s, .05); kotak(cx, cy, .3, p - 1.6, l - 1.6, h + .2, g, .02)
    for i in range(1, n + 1): kotak(cx, cy, i * t - .1, p, l, .42, s if i in (1, n) else b, .03)
    for i in range(13): x = cx - p / 2 + .5 + i * (p - 1) / 12; kotak(x, cy - l / 2 + .35, .3, .2, .7, h - .2, b, .02)
    for i in range(11): y = cy - l / 2 + .5 + i * (l - 1) / 10; kotak(cx + p / 2 - .35, y, .3, .7, .2, h - .2, b, .02)
    kotak(cx, cy, h + .3, p - .6, l - .6, .5, s, .04); kotak(cx, cy, h + .55, p - 1.6, l - 1.6, .3, bahan("atap-dak", "b9b6ad", .95, ragam=.12), 0)
    # layar
    ly = bahan("layar-news", "11161b", .25, ragam=0, nyala="dfe7ea", kuat=.12, selalu=.0); kotak(cx - 1.2, cy - l / 2 - .5, 11.6, 15.6, .9, 9.0, bahan("grafit", "2b3035", .5, .45, .05), .08); kotak(cx - 1.2, cy - l / 2 - .97, 12.0, 14.8, .06, 8.2, ly, 0)
    w = bahan("huruf-news", "23211f", .45, ragam=0, nyala="ffe2bd", kuat=2.4); tulisan("CodeIn News", cx - 1.2, cy - l / 2 - .7, h + 1.05, 2.3, w, tebal=.3, berkas=GF + "ArchivoBlack-Regular.ttf"); [kotak(cx - 1.2 + q, cy - l / 2 - .6, h + .4, .12, .12, .8, b, 0) for q in (-7, -2.5, 2.5, 7)]
    kotak(cx, cy - l / 2 - 1.6, 3.55, 9, 3.6, .32, b, .05); [kotak(cx + q, cy - l / 2 - 3.1, .3, .22, .22, 3.3, b, .02) for q in (-4.2, 4.2)]; tk = bahan("pita-berita", "c23b2c", .4, ragam=0, nyala="ff5a3f", kuat=4, selalu=.25); kotak(cx, cy - l / 2 - 3.42, 3.6, 8.9, .06, .24, tk, 0)
    # atap: parabola dan tiang pancar
    pt = bahan("parabola", "eceae4", .5, ragam=.03)
    for x, y, r, a in ((cx - 5, cy + 1, 2.1, -.8), (cx + .6, cy + 4.2, 1.5, -1.2), (cx - 7.4, cy + 6, 1.2, -.4)):
        bm = bmesh.new(); m, k = 10, 32; V = [[bm.verts.new((r * i / m * math.cos(j / k * 6.283), r * i / m * math.sin(j / k * 6.283), .42 * r * (i / m) ** 2)) for j in range(k)] for i in range(1, m + 1)]; c = bm.verts.new((0, 0, 0))
        for j in range(k): bm.faces.new((c, V[0][j], V[0][(j + 1) % k])); [bm.faces.new((V[i][j], V[i + 1][j], V[i + 1][(j + 1) % k], V[i][(j + 1) % k])) for i in range(m - 1)]
        o = _obj("dish", _mesh(bm), pt, halus=True); o.modifiers.new("t", "SOLIDIFY").thickness = .06; e = Matrix.Rotation(a, 3, "Z") @ Matrix.Rotation(.75, 3, "Y"); o.rotation_euler = e.to_euler(); o.location = (x, y, h + 2.0 + r * .3); f = e @ Vector((0, 0, r * .75)); pipa([(x, y, h + .8), (x, y, h + 2.0 + r * .3)], .11, bahan("mesin", "b4b8b8", .6, .2)); bola(x + f.x, y + f.y, h + 2.0 + r * .3 + f.z, .12, bahan("mesin", "b4b8b8", .6, .2), rinci=1)
        for q in (0, 2.1, 4.2): d = e @ Vector((math.cos(q) * r * .9, math.sin(q) * r * .9, .34 * r)); pipa([(x + d.x, y + d.y, h + 2 + r * .3 + d.z), (x + f.x, y + f.y, h + 2 + r * .3 + f.z)], .025, bahan("mesin", "b4b8b8", .6, .2))
    mx, my = cx + 6.4, cy + 2.6; kk = bahan("tiang-merah", "c2402f", .5, .2, 0); kp = bahan("tiang-putih", "eceae4", .5, .2, 0); a0, tz = 1.1, 11
    for i in range(6):
        f0, f1 = 1 - i / 6 * .86, 1 - (i + 1) / 6 * .86; m = kk if i % 2 == 0 else kp; z0, z1 = h + .8 + i / 6 * tz, h + .8 + (i + 1) / 6 * tz; S = ((-1, -1), (1, -1), (1, 1), (-1, 1))
        for q in range(4): u, v = S[q], S[(q + 1) % 4]; pipa([(mx + u[0] * a0 * f0, my + u[1] * a0 * f0, z0), (mx + u[0] * a0 * f1, my + u[1] * a0 * f1, z1)], .055, m); pipa([(mx + u[0] * a0 * f0, my + u[1] * a0 * f0, z0), (mx + v[0] * a0 * f1, my + v[1] * a0 * f1, z1)], .03, m); pipa([(mx + u[0] * a0 * f1, my + u[1] * a0 * f1, z1), (mx + v[0] * a0 * f1, my + v[1] * a0 * f1, z1)], .03, m)
    bola(mx, my, h + .9 + tz, .17, bahan("lampu-menara", "ff4a36", .4, ragam=0, nyala="ff4a36", kuat=30, selalu=2), rinci=2)


def galeri(cx, cy):
    """Galeri Komunitas: dinding putih, atap gergaji untuk cahaya utara, spanduk foto di muka. Fotonya diganti foto asli di peramban."""
    p, l, h = 38, 22, 7.2; w = bahan("putih-galeri", "f3f0ea", .8, ragam=.03, skala=.4); g = kaca("kaca-galeri", "3a4442", 2.4, 8, .55, ("ffc98c", "ffe6c4"), .95); k = bahan("kusen-galeri", "2d2b28", .5, .4, 0); ky = bahan("kayu-galeri", "a87a4d", .65, ragam=.16, skala=2.5)
    kotak(cx, cy, 0, p + 2.4, l + 2.4, .35, bahan("batu-krem", "d9cfbe", .8, ragam=.08), .05); kotak(cx, cy, .35, p, l, h, w, .05)
    n = 6; d = p / n
    for i in range(n):       # atap gergaji
        x0 = cx - p / 2 + i * d; bm = bmesh.new(); a, b = cy - l / 2, cy + l / 2; z = h + .35
        for q in (((x0, a, z), (x0 + d, a, z), (x0, a, z + 3.0)), ((x0, b, z), (x0, b, z + 3.0), (x0 + d, b, z))): bm.faces.new([bm.verts.new(c) for c in q])
        _obj("sisi", _mesh(bm), w); panel([(x0 - .05, a - .25, z + 3.12), (x0 + d, a - .25, z + .08), (x0 + d, b + .25, z + .08), (x0 - .05, b + .25, z + 3.12)], bahan("seng-galeri", "c8cac6", .4, .5, .05)); panel([(x0 - .05, a - .25, z + 2.98), (x0 + d, a - .25, z - .02), (x0 + d, a - .25, z + .08), (x0 - .05, a - .25, z + 3.12)], w)
        for j in range(3): t = .22 + j * .25; xx, zz = x0 + d * t, z + 3.12 - 3.04 * t; o = kotak(xx + .55, cy, zz - .33, 1.1, l - 4, .06, g, 0); o.rotation_euler = (0, math.atan2(3.04, d), 0)
    kotak(cx - 10.4, cy - l / 2 - .02, .5, 12.6, .3, 5.6, g, 0); [kotak(cx - 16.7 + i * 1.575, cy - l / 2 - .2, .5, .09, .14, 5.6, k, 0) for i in range(9)]; kotak(cx - 10.4, cy - l / 2 - .2, 3.3, 12.6, .14, .1, k, 0)
    kotak(cx - 10.4, cy - l / 2 - 2.1, 6.1, 14, 4.4, .3, ky, .04); [kotak(cx - 10.4 + q, cy - l / 2 - 4.0, .35, .18, .18, 5.8, k, .01) for q in (-6.6, -2.2, 2.2, 6.6)]
    fr = bahan("bingkai-foto", "2d2b28", .5, ragam=0); ft = bahan("kertas-foto", "cfc8ba", .6, ragam=.1, skala=.8)
    for i in range(4): x = cx - .9 + i * 4.75; kotak(x, cy - l / 2 - .12, 1.55, 4.2, .24, 4.6, fr, .03); kotak(x, cy - l / 2 - .26, 1.72, 3.86, .04, 4.26, ft, 0)
    ks = bahan("huruf-hitam", "26272a", .5, ragam=0); tulisan("GALERI KOMUNITAS", cx + p / 2 + .15, cy, 5.35, 1.3, ks, "x", .1, GF + "ArchivoBlack-Regular.ttf"); kotak(cx + p / 2 + .02, cy, .5, .3, 9, 4, g, 0); [kotak(cx + p / 2 + .2, cy - 4.5 + i * 1.5, .5, .12, .08, 4, k, 0) for i in range(7)]


def gi_ft(cx, cy):
    """Galeri Investasi FT: kolom batu, papan harga, merah sebagai aksennya."""
    p, l, h = 21, 15, 8.6; s = bahan("batu-gi", "e2d9c9", .75, ragam=.07, skala=.7); m = bahan("merah-gi", "b3261e", .45, ragam=.03); g = kaca("kaca-gi", "2c2f2e", 2.2, 4.2, .8); k = bahan("kusen-galeri", "2d2b28", .5, .4, 0)
    for i in range(3): kotak(cx, cy - .4 * (3 - i) + .4, i * .22, p + 3.4 - i * .9, l + 3.2 - i * .9, .22, s, .02)
    kotak(cx, cy + .9, .66, p - 2, l - 2.4, h - .6, g, 0); kotak(cx, cy + 1.6, .66, p - 1.4, l - 4, h - .6, s, .04)
    for i in range(7): x = cx - p / 2 + 1.1 + i * (p - 2.2) / 6; kotak(x, cy - l / 2 + .8, .66, 1.05, 1.05, .35, s, .03); tabung(x, cy - l / 2 + .8, 1.0, .42, h - 1.6, s, .37, 20); kotak(x, cy - l / 2 + .8, h - .62, 1.0, 1.0, .3, s, .03)
    for i in range(1, 5): y = cy - l / 2 + .8 + i * (l - 1.6) / 4; kotak(cx + p / 2 - 1.1, y, .66, 1.05, 1.05, .35, s, .03); tabung(cx + p / 2 - 1.1, y, 1.0, .42, h - 1.6, s, .37, 20); kotak(cx + p / 2 - 1.1, y, h - .62, 1.0, 1.0, .3, s, .03)
    kotak(cx, cy, h - .32, p, l, 1.75, s, .05); kotak(cx, cy, h + 1.43, p + .7, l + .7, .34, s, .05); kotak(cx, cy, h + 1.7, p - .6, l - .6, .2, bahan("atap-dak", "b9b6ad", .95, ragam=.12), 0); kotak(cx, cy - l / 2 - .02, h - .3, p + .02, .06, .22, m, 0); kotak(cx + p / 2 + .02, cy, h - .3, .06, l + .02, .22, m, 0)
    tulisan("GALERI INVESTASI  FT", cx, cy - l / 2 - .05, h + .22, 1.02, m, tebal=.12, berkas=GF + "ArchivoBlack-Regular.ttf")
    # papan harga di atap: grafik lilin
    kotak(cx + 1.5, cy + 2, h + 1.9, 13, .7, 4.6, bahan("grafit", "2b3035", .5, .45, .05), .06); [kotak(cx + 1.5 + q, cy + 2.6, h + 1.8, .16, .16, 3.6, k, 0) for q in (-5, 0, 5)]
    na, tu = bahan("lilin-naik", "3fae72", .4, ragam=0, nyala="42d483", kuat=5, selalu=.7), bahan("lilin-turun", "d2493a", .4, ragam=0, nyala="ff5540", kuat=5, selalu=.7); v = 1.0; RR = random.Random(3)
    for i in range(22): a = v; v = min(3.3, max(.5, v + RR.uniform(-.55, .72))); x = cx + 1.5 - 5.9 + i * .56; kotak(x, cy + 1.62, h + 2.2 + min(a, v), .32, .05, max(.08, abs(v - a)), na if v >= a else tu, 0); kotak(x, cy + 1.63, h + 2.2 + min(a, v) - .18, .05, .04, abs(v - a) + .4, na if v >= a else tu, 0)
    for x in (cx - 6, cx + 6): kotak(x, cy - l / 2 - 1.75, .66, 1.9, .9, .7, bahan("batu-gelap-2", "4b4f50", .7, ragam=.1), .04)
    pr = bahan("perunggu-patung", "6d4a2c", .35, .8, .1)
    for x, q in ((cx - 6, 1), (cx + 6, -1)):      # banteng dan beruang
        z = 1.36; y = cy - l / 2 - 1.75; ob = [bola(0, 0, .62, .4, pr, (1.35, .72, .85), 2), bola(.55 if q > 0 else .5, 0, .78 if q > 0 else .9, .25, pr, (1, .9, 1), 2)] + [tabung(a, b, 0, .085, .5, pr, .11, 10) for a in (-.35, .35) for b in (-.17, .17)]
        if q > 0: ob += [pipa([(.62, s * .14, .95), (.72, s * .34, 1.0), (.86, s * .34, 1.16)], .035, pr) for s in (-1, 1)] + [pipa([(-.5, 0, .75), (-.72, 0, .9), (-.66, 0, 1.1)], .025, pr)]
        else: ob += [bola(.45, s * .17, 1.08, .075, pr, rinci=1) for s in (-1, 1)] + [bola(.74, 0, .84, .11, pr, rinci=2)]
        o = gabung(ob, "patung"); o.location = (x, y, z); o.rotation_euler = (0, 0, 0 if q > 0 else math.pi)


def buat():
    alas(PETA["codein"], None, tanah=False); jl = ubin("jalur-codein", "cfcac0", "c4bfb4", "8f8a80", (2.4, .6), .5, .85, .015, .25); kotak(191, -9, 0, 118, 5.0, .07, jl, .01); bt = bahan("beton-tepi", "c4bcac", .9, ragam=.15)
    data_center(165, -29); gedung_news(161, 17); galeri(204, 19); gi_ft(218, -29.5)
    # lambang CodeIn di atas undakan bundar, tersambung ke jalur utama
    ax, ay = 194.5, -27; pl = ubin("plaza-umb", "d8d3c7", "cbc5b8", "a09a8d", (1.2, 1.2), 0, .85, .02, .25)
    for i, r in enumerate((8.6, 7.2, 5.8)): tabung(ax, ay, .0, r, .08 + i * .22, pl if i % 2 == 0 else bt, sisi=72, tumpul=.02)
    tabung(ax, ay, .5, 3.4, .5, bahan("batu-gelap-2", "4b4f50", .7, ragam=.1), sisi=64, tumpul=.05); lambang(ax - .75, ay - .75, 1.05, 1.62)
    # serat optik biru di tengah jalur emas: mulai menyala begitu masuk papan CodeIn
    import papan_sirkuit as ps
    b = biru("serat", 3.2, .55)
    for t in ps.UTAMA.values(): pita_jalur([t[0], (249, -12.6)] if t is ps.UTAMA["induk"] else t, .24, .0, .05, b)
    # pohonnya tumbuh di kapasitor
    ket = pohon_ketapang(); rin = pohon_rindang(8.5, 3.4); glo = glodokan(); sm = semak(); sb = semak(.5, "6b9443", "semak-bunga", "c85a4a"); sk = semak(.55, "6b9443", "semak-kuning", "e0b04a")
    for i, x in enumerate((146.5, 154, 172, 180, 188, 196, 212, 220, 228, 236)): kapasitor(x, -4.2, 1.35, 1.0, pohon=rin, putar=i * 1.3, skala=.46 + .05 * (i % 3))
    for i, (x, y, s) in enumerate(((178.6, 13, .72), (178.2, 22, .8), (231.6, 12, .66), (232, 21.5, .74), (143.2, -14.4 - 3, .62), (236.8, -20.6, .66), (142.6, 14, .7), (142.9, 24.5, .62))): kapasitor(x, y, 1.6, 1.1, pohon=ket, putar=i * 2.1, skala=s)
    for i, y in enumerate((-37, -32.6)): kapasitor(234.6, y, 1.15, .9, pohon=glo, putar=i, skala=.6)
    # komponen yang bukan pohon
    for x, y, r, h in ((177.4, 31.4, 1.2, 2.6), (180.4, 31.4, 1.2, 2.6), (240.4, 18.6, 1.0, 2.2), (242.9, 16.2, 1.0, 2.2), (144, -39, .9, 2.0)): kapasitor(x, y, r, h, warna="2a3b5c" if h > 2.5 else "23292d")
    for x, y, k, r in ((151.4, -14.9, "472", 0), (156.4, -14.9, "103", 0), (242.4, -16.4, "220", 0), (242.4, -19.4, "220", 0), (178, 4.6, "101", math.pi / 2), (235.6, 6.0, "473", math.pi / 2), (145.6, 32.4, "103", 0)): resistor(x, y, k, r)
    cip(240.6, -2.0, 5.4, 3.8, 5, 0, "ATE-9"); cip(240.2, -29.4, 6.0, 4.0, 6, math.pi / 2, "PHY"); cip(145.6, 4.8, 4.6, 3.4, 4, 0, "SFP"); kristal(147.6, -16.4 - .4); kristal(236.4, 27.4, -math.pi / 4)
    for i, (x, c) in enumerate(((190.2, "39d98a"), (191.8, "ffb74a"), (193.4, "39d98a"))): kotak(x, -15.0, 0, 1.0, .6, .3, bahan("led-badan", "ece8dc", .5, ragam=0), .03); kotak(x, -15.0, .28, .6, .42, .12, bahan("led-" + c + str(i), c, .3, ragam=0, nyala=c, kuat=6, selalu=1.4), .02)
    for x in (150, 162, 174, 186, 198, 210, 222, 232, 243): lampu_jalan(x, -6.15, -math.pi / 2, z=.02)
    for x, y in ((186.4, -22.4), (203.4, -19.4)): lampu_jalan(x, y, -math.pi / 2, 3.6, 70)
    for x in (150.4, 176, 192, 207.6, 224): bangku(x, -6.9, math.pi, .05)
    # orang
    A = (("e6e1d6", "2f3338", None, "39424a"), ("a5402f", "3b4048", None, None), ("3f6b5d", "39322d", None, "24272a"), ("d9a441", "2c3035", None, None), ("7c8b92", "2f3338", "39424a", None), ("d9d4c8", "4b4338", "7c5a48", None), ("6d7f88", "2f3338", None, "a5402f"), ("cfc3ae", "39322d", "d9cdb9", None))
    for i, (x, y, r) in enumerate(((189.8, -20.8, -1.2), (190.7, -20.4, -1.6), (199.6, -30.6, 2.6), (200.2, -29.6, 2.9), (188.2, -31.8, .7), (159, 3.2, 1.6), (163.4, 2.6, 1.9), (196, 3.6, 1.5), (202.8, 2.8, 1.6), (209.6, 3.4, 1.4), (210.5, 3.9, 1.7), (216.6, -40, 1.5), (221.6, -39.6, 1.8), (176, -10.4, 0), (212.6, -8.6, 3.1), (185, -14.6, -1.0), (229, -9.4, 0), (170, -40.6 + 1.7, 1.5))): q = A[i % 8]; orang(x, y, .08, r, q[0], q[1], kulit=i % 4, jilbab=q[2], tas=q[3])
    for i, (x, y, r) in enumerate(((191.6, -34.0, 1.1), (193.4, -35.0, 1.4), (195.6, -35.1, 1.7), (201.6, -25.4, 3.3), (201.9, -27.2, 3.0))): q = A[(i + 3) % 8]; orang(x, y, -.2, r, q[0], q[1], kulit=(i + 1) % 4, jilbab=q[2], pose="duduk", laptop=i % 2 == 0)

"""Gambar papan sirkuit CodeIn: masker hijau, jalur tembaga yang dirutekan sungguhan antar kaki gedung, via, cetakan putih, dan nama gedung.
Hasilnya papan-warna.png, papan-logam.png (putih = tembaga berlapis emas yang terbuka), dan papan-nyala.png (jalur yang menyala tipis saat malam)."""
import heapq, math, os, random
import cairocffi as cairo
D = os.path.dirname(os.path.abspath(__file__))
X0, X1, Y0, Y1, S = 126., 288., -42., 38., 28                     # daerah papan dalam meter, dan piksel per meter
TAPAK = {"dc": (147.4, -38.6, 182.6, -19.4), "news": (149., 7., 173., 27.), "galeri": (183.8, 6.8, 224.2, 31.2), "gi": (205.9, -39.6, 230.1, -20.2), "gerbang": (255.5, -4.6, 280.5, 3.)}
LAMBANG = (194.5, -27, 9.4)
# jalur utama: jalur emas lebar dengan serat optik di tengahnya. Titik-titik ini juga dipakai js/situs/maket.js untuk denyut cahayanya.
UTAMA = {"induk": [(134.5, -12.6), (250, -12.6), (252, -12.6), (263.6, -12.6), (268, -8.2), (268, -4)], "hosting": [(176, -12.6), (182.6, -19.2), (182.6, -21)], "news": [(166, -12.6), (161, -7.6), (161, 6.6)], "acara": [(199, -12.6), (204, -7.6), (204, 6.4)], "gi": [(204, -12.6), (209, -17.6), (209, -20)], "lambang": [(188.2, -12.6), (194.5, -18.9)]}
RR = random.Random(12)


def rute():
    """Pencari jalan di kisi setengah meter dengan belokan 45 derajat, seperti alat perancang papan."""
    G = .5; W, H = int((X1 - X0) / G), int((Y1 - Y0) / G); isi = [[0] * W for _ in range(H)]
    def tutup(x0, y0, x1, y1, n=1):
        for j in range(max(0, int((y0 - Y0) / G)), min(H, int((y1 - Y0) / G) + 1)):
            for i in range(max(0, int((x0 - X0) / G)), min(W, int((x1 - X0) / G) + 1)): isi[j][i] = n
    for k, (a, b, c, d) in TAPAK.items(): tutup(a - .4, b - .4, c + .4, d + .4)
    lx, ly, lr = LAMBANG
    for j in range(H):
        for i in range(W):
            x, y = X0 + i * G, Y0 + j * G
            if math.hypot(x - lx, y - ly) < lr + .6: isi[j][i] = 1
            if y < Y0 + 2.2 or y > Y1 - 1 or x + y > 262 or x > 284: isi[j][i] = 1                      # tepi atas kanan papan menyerong
            if x < 136 + (0 if y > -20 else 2): isi[j][i] = 1
    for t in UTAMA.values():
        for (a, b), (c, d) in zip(t, t[1:]):
            n = max(1, int(math.hypot(c - a, d - b) / .3))
            for q in range(n + 1): x, y = a + (c - a) * q / n, b + (d - b) * q / n; tutup(x - .8, y - .8, x + .8, y + .8, 2)
    def cari(a, b):
        A = (int((a[0] - X0) / G), int((a[1] - Y0) / G)); B = (int((b[0] - X0) / G), int((b[1] - Y0) / G)); antre = [(0, 0, A, -1)]; dari = {}; harga = {(A, -1): 0}; arah = [(1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1), (0, -1), (1, -1)]
        while antre:
            _, g, p, r = heapq.heappop(antre)
            if p == B:
                T = [p]; k = (p, r)
                while k in dari: k = dari[k]; T.append(k[0])
                return T[::-1]
            if g > harga.get((p, r), 1e9): continue
            for n, (dx, dy) in enumerate(arah):
                if r >= 0 and min((n - r) % 8, (r - n) % 8) > 1: continue                                  # tidak boleh belok tajam
                q = (p[0] + dx, p[1] + dy)
                if not (0 <= q[0] < W and 0 <= q[1] < H) or (isi[q[1]][q[0]] in (1, 3) and q != B and p != A): continue
                h = g + (1.414 if dx and dy else 1) + (0 if n == r or r < 0 else 1.6) + (1.2 if isi[q[1]][q[0]] == 2 else 0)
                if h < harga.get((q, n), 1e9): harga[(q, n)] = h; dari[(q, n)] = (p, r); ex, ey = abs(q[0] - B[0]), abs(q[1] - B[1]); heapq.heappush(antre, (h + max(ex, ey) + .414 * min(ex, ey), h, q, n))
        return None
    def kaki(k, sisi, n):
        a, b, c, d = TAPAK[k]; return [(a + (c - a) * (i + 1) / (n + 1), b - .9 if sisi == "b" else d + .9) if sisi in "ba" else (a - .9 if sisi == "k" else c + .9, b + (d - b) * (i + 1) / (n + 1)) for i in range(n)]
    dc, nw, gl, gi, gb = "dc news galeri gi gerbang".split(); P = []
    def pasang(A, B): P.extend(zip(A, B))
    pasang(kaki(dc, "a", 22)[:8], [(138 + i * .9, 34 - i * 2.2) for i in range(8)]); pasang(kaki(dc, "a", 22)[8:16], kaki(nw, "b", 14)[3:11]); pasang(kaki(nw, "a", 8), [(176 + i * .9, 36.4 - i * .9) for i in range(8)])
    pasang(kaki(nw, "n", 12), kaki(gl, "k", 12)); pasang(kaki(gl, "b", 20)[2:10], [(186 + i * 1.6, -4.4 - (i % 3) * .9) for i in range(8)]); pasang(kaki(gl, "b", 20)[10:18], kaki(gb, "k", 8)); pasang(kaki(gi, "a", 12)[4:12], [(233 + i * .9, -15 + i * .9) for i in range(8)])
    pasang(kaki(gi, "n", 10), [(243 - i * .2, -34 + i * 2.2) for i in range(10)]); pasang(kaki(dc, "n", 8), [(184.6 + (i % 2) * .9, -38 + i * 2.1) for i in range(8)]); pasang(kaki(gl, "n", 12), [(229 + i * .8, 30 - i * 2.2) for i in range(12)]); pasang(kaki(gb, "b", 12), [(256 + i * 1.8, -16 - (i % 4) * 2.4) for i in range(12)])
    pasang(kaki(nw, "k", 10), [(138.6 + (i % 5) * 1.5, 5 + i * 2.6) for i in range(10)]); pasang(kaki(nw, "b", 14)[11:], [(177 + i * 1.6, 2 - i * .8) for i in range(3)]); pasang(kaki(gb, "n", 4), [(283, -8 - i * 3) for i in range(4)]); pasang([(236 + i * 1.1, 27 - i * 1.4) for i in range(8)], [(240 + i * .9, 4 - i * .9) for i in range(8)])
    pasang([(138.6 + i * .8, -38 + i * 1.2) for i in range(10)], [(137.4 + i * .8, -4 + i * 1.4) for i in range(10)])
    pasang([(186 + i * 2.6, -39.4) for i in range(8)], [(187 + i * 2.4, -38.2 + (i % 2) * .8) for i in range(8)])
    hasil = []
    for a, b in P:
        t = cari(a, b)
        if not t: continue
        hasil.append([(X0 + i * G + G / 2, Y0 + j * G + G / 2) for i, j in t])
        for i, j in t: isi[j][i] = 3
    print(len(hasil), "dari", len(P), "jalur terpasang"); return hasil


def gambar():
    W, H = round((X1 - X0) * S), round((Y1 - Y0) * S); K = [cairo.ImageSurface(cairo.FORMAT_RGB24, W, H) for _ in range(3)]; C = [cairo.Context(k) for k in K]
    def w(c, h): c.set_source_rgb(*[int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    for c in C: c.translate(0, H); c.scale(S, -S); c.translate(-X0, -Y0); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND)
    c, m, ny = C; w(c, MASKER); c.paint()
    for q in (m, ny): w(q, "000000"); q.paint()
    def garis(c, t, l, h): w(c, h); c.set_line_width(l); c.move_to(*t[0]); [c.line_to(*p) for p in t[1:]]; c.stroke()
    def bulat(c, x, y, r, h): w(c, h); c.arc(x, y, r, 0, 7); c.fill()
    def kotak(c, x0, y0, x1, y1, h): w(c, h); c.rectangle(x0, y0, x1 - x0, y1 - y0); c.fill()
    # tembaga bidang (sedikit lebih terang) dengan celah di sekitar jalur
    for j in range(int((Y1 - Y0) / 1.0)):
        for i in range(int((X1 - X0) / 1.0)): x, y = X0 + i + (.5 if j % 2 else 0), Y0 + j; bulat(c, x, y, .10, "2d5c49")
    R_ = rute()
    for t in R_: garis(c, t, .62, "1c4235")
    for t in R_: garis(c, t, .26, "57957a"); garis(ny, t, .26, "ffffff")
    for t in UTAMA.values(): garis(c, t, 1.7, "1b3f33")
    for t in UTAMA.values(): garis(c, t, 1.05, EMAS); garis(m, t, 1.05, "ffffff")
    for t in R_:
        for p in (t[0], t[-1]): bulat(c, *p, .42, EMAS); bulat(m, *p, .42, "ffffff"); bulat(c, *p, .17, "151d1a"); bulat(m, *p, .17, "000000")
    # via tersebar mengikuti jalur
    for t in R_:
        for q in range(9, len(t) - 6, 17): bulat(c, *t[q], .30, EMAS); bulat(m, *t[q], .30, "ffffff"); bulat(c, *t[q], .12, "151d1a"); bulat(m, *t[q], .12, "000000")
    # kaki gedung: bantalan emas di sekeliling tapak, lalu garis cetakan
    for k, (a, b, e, d) in TAPAK.items():
        n = int((e - a) / 1.6); mm = int((d - b) / 1.6)
        for i in range(n):
            x = a + (i + .5) * (e - a) / n
            for y0, y1 in ((b - 1.5, b + .2), (d - .2, d + 1.5)): kotak(c, x - .42, y0, x + .42, y1, EMAS); kotak(m, x - .42, y0, x + .42, y1, "ffffff")
        for i in range(mm):
            y = b + (i + .5) * (d - b) / mm
            for x0, x1 in ((a - 1.5, a + .2), (e - .2, e + 1.5)): kotak(c, x0, y - .42, x1, y + .42, EMAS); kotak(m, x0, y - .42, x1, y + .42, "ffffff")
        w(c, CETAK); c.set_line_width(.16); q = 2.3; u = 2.2; c.move_to(a - q, d + q); c.line_to(e + q, d + q); c.line_to(e + q, b - q); c.line_to(a - q + u, b - q); c.line_to(a - q, b - q + u); c.close_path(); c.stroke()
        c.arc(a - q - .9, b - q - .2, .34, 0, 7); c.fill()                                               # tanda kaki satu
    x, y, r = LAMBANG; w(c, CETAK); c.set_line_width(.16); c.arc(x, y, r + .8, 0, 7); c.stroke()
    # jari konektor di tepi depan
    for i in range(11): x = 185.2 + i * 1.75; kotak(c, x, Y0, x + 1.1, Y0 + 2.0, EMAS); kotak(m, x, Y0, x + 1.1, Y0 + 2.0, "ffffff")
    # lubang baut
    for x, y in ((138.4, -38.4), (141.2, 34.6), (230.4, 34.6), (233.4, -38.6), (251.4, -26.6), (282.6, -26.6)):
        bulat(c, x, y, 1.5, EMAS); bulat(m, x, y, 1.5, "ffffff"); bulat(c, x, y, .85, "0d1210"); bulat(m, x, y, .85, "000000")
    # tulisan cetakan
    c.select_font_face("Archivo Black", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_NORMAL)
    def tulis(teks, x, y, t, putar=0):
        c.save(); c.translate(x, y); c.rotate(putar); c.scale(1, -1); c.set_font_size(t); w(c, CETAK); c.move_to(0, 0); c.show_text(teks); c.restore()
    tulis("U1", 148, -17.0, 2.5); tulis("HOSTING", 152.6, -16.6, 1.25); tulis("U2", 163, 2.4, 2.5); tulis("CODEIN NEWS", 167.6, 2.8, 1.25)
    tulis("U3", 184, 2.4, 2.5); tulis("GALERI KOMUNITAS", 188.6, 2.8, 1.25); tulis("U4", 214, -17.8, 2.5); tulis("GALERI INVESTASI FT", 218.6, -17.4, 1.15); tulis("J1", 249.6, -17.2, 2.5); tulis("CODEIN CITY", 254, -16.8, 1.25)
    tulis("DIBUAT DI BENGKULU", 254.4, -28.4, 1.5)
    K[0].write_to_png(os.path.join(D, "papan-warna.png")); K[1].write_to_png(os.path.join(D, "papan-logam.png")); K[2].write_to_png(os.path.join(D, "papan-nyala.png")); print(W, H)


MASKER, EMAS, CETAK = "285744", "f0c063", "f4f0e4"
if __name__ == "__main__": gambar()

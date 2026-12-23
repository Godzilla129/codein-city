"""Rangkai keempat bagian jadi satu peta. Pakai: dunia.py <suasana> <ppm> <sampel> [u0,v0,u1,v1]"""
import sys, time, os
from dasar import *
import bengkulu, umb, codein, gerbang, sekitar


def bangun():
    kosongkan()
    for m in (bengkulu, umb, codein, gerbang, sekitar): kumpulan(m.__name__); m.buat()


U0, V0, U1, V1 = -130., -190., 250., 72.        # bingkai dunia dalam satuan layar (meter)
if __name__ == "__main__":
    sus, ppm, spp = sys.argv[1], float(sys.argv[2]), int(sys.argv[3]); b = [float(x) for x in sys.argv[4].split(",")] if len(sys.argv) > 4 else (U0, V0, U1, V1)
    t = time.time(); bangun(); print("model", round(time.time() - t), len(bpy.data.objects), flush=True); siap(spp); kamera(*b, ppm)
    for s in sus.split("+"): t = time.time(); suasana(s); render(os.path.join(os.path.dirname(os.path.abspath(__file__)), "hasil", f"dunia-{s}.png")); print(s, round(time.time() - t), "dtk", flush=True)

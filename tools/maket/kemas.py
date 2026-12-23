"""Ubah hasil render jadi aset situs: webp dan maket.json. Aman dijalankan berkali-kali selagi render masih berjalan."""
import json, os, glob, hashlib; from PIL import Image
S=os.path.dirname(os.path.abspath(__file__)); A=os.path.join(S,"..","..","assets","maket"); D=os.path.join(S,"hasil"); os.makedirs(A,exist_ok=True); U0,V0,U1,V1=-48.,-138.,232.,42.; PPM=24
J={"u0":U0,"v0":V0,"u1":U1,"v1":V1,"sisi":1024/PPM,"petak":{},"orang":{"kolom":13,"baris":20,"l":6.5,"t":4.0}}
def simpan(p,t,q):
    if not os.path.exists(t) or os.path.getmtime(t)<os.path.getmtime(p): Image.open(p).convert("RGBA").save(t,"WEBP",quality=q,alpha_quality=80,method=5)
for s in ("pagi","sore","malam"):
    p=f"{D}/dasar/{s}.png"
    if os.path.exists(p): simpan(p,f"{A}/dasar-{s}.webp",80)
    p=f"{D}/orang/{s}.png"
    if os.path.exists(p): simpan(p,f"{A}/orang-{s}.webp",82)
    J["petak"][s]=[]
    for p in sorted(glob.glob(f"{D}/{s}/*.png")):
        n=os.path.basename(p)[:-4]; im=Image.open(p)
        try: im.load()
        except Exception: continue
        if im.convert("RGBA").getchannel("A").getextrema()[1]<12: continue
        os.makedirs(f"{A}/{s}",exist_ok=True); simpan(p,f"{A}/{s}/{n}.webp",84); J["petak"][s].append(n)
J["detail"]=[]
for n,(s,u,v,w,t) in {"kumpul":("pagi",38.,-56.5,40.,25.)}.items():      # sama dengan POTONG di detail.py
    p=f"{D}/detail/{n}.png"
    if os.path.exists(p): simpan(p,f"{A}/detail-{n}.webp",84); J["detail"].append({"n":n,"s":s,"u":u,"v":v,"w":w,"t":t})
h=hashlib.md5()
for f in sorted(glob.glob(A+"/**/*.webp",recursive=True)): h.update(open(f,"rb").read())
J["v"]=h.hexdigest()[:8]      # penanda versi di alamat gambar, supaya petak lama di cache tidak tercampur petak baru
json.dump(J,open(f"{A}/maket.json","w"),separators=(",",":"))
t=sum(os.path.getsize(f) for f in glob.glob(A+"/**/*",recursive=True) if os.path.isfile(f)); print({k:len(v) for k,v in J["petak"].items()}, round(t/1e6,2),"MB", {os.path.basename(f):os.path.getsize(f)//1024 for f in glob.glob(A+"/*.webp")})

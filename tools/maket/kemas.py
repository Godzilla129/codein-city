"""Ubah hasil render jadi aset situs: webp dan maket.json. Aman dijalankan berkali-kali selagi render masih berjalan."""
import json, os, glob, hashlib, sys; import numpy as np; from PIL import Image
AKAR=os.path.dirname(os.path.abspath(__file__)); A=os.path.join(AKAR,"..","..","assets","maket"); D=os.path.join(AKAR,"hasil"); os.makedirs(A,exist_ok=True); U0,V0,U1,V1=-130.,-190.,250.,72.; S=1024/24; KU,SE=.70710678,.54463904
J={"u0":U0,"v0":V0,"u1":U1,"v1":V1,"sisi":S,"petak":{},"orang":{"kolom":13,"baris":20,"l":6.5,"t":4.0}}
def lunak(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def garis(x):
    """Garis air, sama dengan garis() dan batas() di js/situs/maket.js."""
    k=-19.6+1.2*np.sin(x*.15+1)+.55*np.sin(x*.43)-7*lunak(40,170,-x); c=-43.4+1.1*np.sin(x*.13)+.5*np.sin(x*.37+1); return k+(c-k)*lunak(27,47,x)+20*lunak(112,131,x)
def batas(x): return np.minimum(garis(x),np.where(x<41,99.,np.where(x<126,-33.,np.where(x<135,93-x,np.where(x<236,-42.,np.where(x<248,x-278,-30.))))))
TERANG={"pagi":.34,"sore":.22,"malam":0.}
def kabut(im,u,v,w,t,s):
    """Makin jauh dari peta utama makin memudar, supaya kota dan lautnya jadi suasana, bukan saingan ceritanya, dan teks di atas laut tetap terbaca.
    Lautnya juga dicerahkan sedikit (siang dan sore). (u, v) = kiri bawah gambar dalam meter layar, (w, t) = ukurannya."""
    a=np.asarray(im.convert("RGBA")).astype(np.float32); h,l=a.shape[:2]; us=(np.arange(l,dtype=np.float32)+.5)/l*w+u; vs=v+t-(np.arange(h,dtype=np.float32)+.5)/h*t; p=us/KU; q=(vs/(KU*SE))[:,None]; x,y=(p-q)/2,(p+q)/2
    if TERANG[s]:
        q2=((vs+2.2*.83867)/(KU*SE))[:,None]; gx,gy=(p-q2)/2,(p+q2)/2; air=(lunak(-.5,5,np.where(gx>126,batas(gx),np.minimum(garis(gx),batas(gx)))-gy)*(1-.75*(1-lunak(.85,1.5,np.hypot((gx-214)/18,(gy+99)/12)))))[...,None]
        abu=a[...,:3]@np.array([.3,.59,.11],np.float32); c=abu[...,None]+(a[...,:3]-abu[...,None])*1.3; c=c+(np.array([214,238,234] if s=="pagi" else [232,226,212],np.float32)-c)*TERANG[s]; a[...,:3]+=(c-a[...,:3])*air
    k=(1-.94*lunak(58,132,y))*(1-lunak(-66,-150,x))*(1-lunak(-52,-138,y))*(1-lunak(306,352,x))*lunak(U0+1,U0+44,us); k=np.maximum(k,.92*(1-lunak(.8,1.75,np.hypot((x-214)/18,(y+99)/12)))); kota=lunak(40,62,y)[...,None]*.16; abu=a[...,:3]@np.array([.3,.59,.11],np.float32); a[...,:3]=a[...,:3]*(1-kota)+abu[...,None]*kota; a[...,3]*=k; return Image.fromarray(np.clip(a+.5,0,255).astype(np.uint8),"RGBA")
def simpan(p,t,q,kotak=None):
    if os.path.exists(t) and os.path.getmtime(t)>=max(os.path.getmtime(p),os.path.getmtime(__file__)): return
    im=Image.open(p).convert("RGBA"); im=kabut(im,*kotak) if kotak else im; im.save(t,"WEBP",quality=q,alpha_quality=80,method=5)
if __name__=="__main__":
    for s in ("pagi","sore","malam"):
        p=f"{D}/dasar/{s}.png"
        if os.path.exists(p): simpan(p,f"{A}/dasar-{s}.webp",78,(U0,V0,U1-U0,V1-V0,s))
        p=f"{D}/orang/{s}.png"
        if os.path.exists(p): simpan(p,f"{A}/orang-{s}.webp",82)
        J["petak"][s]=[]; os.makedirs(f"{A}/{s}",exist_ok=True); ada={os.path.basename(p)[:-4] for p in glob.glob(f"{D}/{s}/*.png")}
        for q in glob.glob(f"{A}/{s}/*.webp"):
            if os.path.basename(q)[:-5] not in ada: os.remove(q)
        for n in sorted(ada):
            i,j=map(int,n.split("_"))
            try: Image.open(f"{D}/{s}/{n}.png").load()
            except Exception: continue
            simpan(f"{D}/{s}/{n}.png",f"{A}/{s}/{n}.webp",82,(U0+i*S,V1-(j+1)*S,S,S,s)); J["petak"][s].append(n)
    J["detail"]=[]
    for n,(s,u,v,w,t) in {"kumpul":("pagi",38.,-56.5,40.,25.)}.items():      # sama dengan potongan "kumpul" di render.py
        p=f"{D}/detail/{n}.png"
        if os.path.exists(p): simpan(p,f"{A}/detail-{n}.webp",84); J["detail"].append({"n":n,"s":s,"u":u,"v":v,"w":w,"t":t})
    h=hashlib.md5()
    for f in sorted(glob.glob(A+"/**/*.webp",recursive=True)): h.update(open(f,"rb").read())
    J["v"]=h.hexdigest()[:8]      # penanda versi di alamat gambar, supaya petak lama di cache tidak tercampur petak baru
    json.dump(J,open(f"{A}/maket.json","w"),separators=(",",":"))
    t=sum(os.path.getsize(f) for f in glob.glob(A+"/**/*",recursive=True) if os.path.isfile(f)); print({k:len(v) for k,v in J["petak"].items()}, round(t/1e6,2),"MB", {os.path.basename(f):os.path.getsize(f)//1024 for f in glob.glob(A+"/*.webp")})

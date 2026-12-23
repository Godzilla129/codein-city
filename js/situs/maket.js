/* CodeIn · maket beranda. Satu peta yang menyambung: Pantai Panjang dan benteng di Bengkulu, Kampus 1 UMB di Jalan Bali, lalu tanahnya
   berubah jadi papan sirkuit tempat gedung-gedung CodeIn berdiri, dengan kota kecil di belakangnya dan laut di depannya.
   Modelnya dibuat di Blender dan dirender dari kamera isometrik yang tetap. Karena sudut kameranya tidak pernah berubah, geser dan
   zoom di sini sama persis dengan memindahkan kamera 3D, tetapi ponsel cukup menggambar petak gambar. Modelnya ada di tools/maket.
   Yang tetap dihitung langsung: campuran cahaya pagi, sore, malam; ombak; bayangan awan; lampu rak server; mahasiswa yang berjalan;
   dan cahaya di jalur sirkuit setiap kali halaman ini meminta data ke server CodeIn.
   Satuan dunia meter. (u, v) = letak di bidang layar, (x, y, z) = letak di maket. */
const Maket = (() => {
  const SE = Math.sin(33 * Math.PI / 180), CE = Math.cos(33 * Math.PI / 180), C45 = Math.SQRT1_2, KU = C45, KV = C45 * SE;
  const layar = (x, y, z = 0) => [(x + y) * KU, (y - x) * KV + z * CE];
  const DASAR = "/assets/maket/", SUASANA = ["pagi", "sore", "malam"], LANGIT = [[[.925, .937, .925], [.898, .925, .918]], [[.937, .906, .871], [.914, .890, .867]], [[.082, .090, .106], [.098, .106, .125]]],
    LAUT = [[.812, .894, .886], [.835, .859, .839], [.055, .082, .102]];                                              // warna laut yang jauh: tempat gambarnya memudar
  const kurangi = matchMedia("(prefers-reduced-motion: reduce)");
  const $ = id => document.getElementById(id), jepit = (v, a, b) => v < a ? a : v > b ? b : v;
  let gl, kanvas, papan, peta, siap = false, diam = kurangi.matches, W = 0, H = 0, R = 1, kotor = true, t0 = 0, jam = 0, gerakTerakhir = 0;
  const cam = {u: 0, v: 0, m: 4}, tuju = {u: 0, v: 0, m: 4}; let cahaya = 0, cahayaTuju = 0, jalan = 0, jalanTuju = 0, arah = 1, laju = 0, tampakOrang = 1;
  const petak = new Map(), label = [], denyut = []; let piksel = 0, palet = 0, terobosan = null;      // piksel = sisi satu kotak dalam piksel layar; 0 = tajam seperti biasa

  /* ---------- jalur kaki dan jalur serat ---------- */
  const JALUR = [[95, -15.2], [95, -9], [268, -9], [268, -.6]], RUAS = [];
  { let s = 0; for (let i = 1; i < JALUR.length; i++) { const a = JALUR[i - 1], b = JALUR[i], p = Math.hypot(b[0] - a[0], b[1] - a[1]); RUAS.push({a, b, s, p}); s += p; } }
  const PANJANG = RUAS.at(-1).s + RUAS.at(-1).p;
  function diJalur(s) { s = jepit(s, 0, PANJANG); const r = RUAS.find(q => s <= q.s + q.p) || RUAS.at(-1), f = (s - r.s) / r.p, dx = r.b[0] - r.a[0], dy = r.b[1] - r.a[1]; return {x: r.a[0] + dx * f, y: r.a[1] + dy * f, sb: Math.abs(dx) > Math.abs(dy) ? 0 : 2}; }
  const REGU = [[0, -.5], [1.1, .7], [2.3, -.3], [3.3, 1.0], [4.5, .1]];                        // jarak di belakang yang pertama, geseran ke samping
  // sama dengan UTAMA di tools/maket/papan_sirkuit.py: semua jalur layanan berpangkal di gedung Hosting
  const PANGKAL = [[182.6, -21], [182.6, -19.2], [176, -12.6]];
  const SERAT = {
    jejak: [[95, -18], [95, -14.6], [97, -12.6], [188.2, -12.6], [194.5, -18.9]],                  // dari meja mahasiswa ke lambang CodeIn
    hosting: [[199, -12.6], [176, -12.6], [182.6, -19.2], [182.6, -21]], news: [...PANGKAL, [166, -12.6], [161, -7.6], [161, 6.6]], acara: [...PANGKAL, [199, -12.6], [204, -7.6], [204, 6.4]],
    gi: [...PANGKAL, [204, -12.6], [209, -17.6], [209, -20]], kota: [...PANGKAL, [263.6, -12.6], [268, -8.2], [268, -4]]};

  /* ---------- WebGL ---------- */
  const VS = `#version 300 es
  in vec2 p; uniform vec4 uKotak; uniform vec4 uCam; uniform vec2 uLayar; out vec2 w; out vec2 q;
  void main(){ q=p; w=uKotak.xy+p*uKotak.zw; gl_Position=vec4((w-uCam.xy)*uCam.z/uLayar*2.,0.,1.); }`;
  const FS = `#version 300 es
  precision highp float; in vec2 w; in vec2 q; out vec4 o;
  uniform sampler2D bA,bB,tA,tB; uniform vec2 uAda; uniform float uF,uJam,uMalam; uniform vec4 uDunia,uKotak; uniform float uTinggi,uPalet; uniform vec3 aA,aB,cA,cB,lA,lB;
  float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  vec4 ambil(vec2 s){
    vec2 b=(s-uDunia.xy)/uDunia.zw, t=(s-uKotak.xy)/uKotak.zw; b.y=1.-b.y; t.y=1.-t.y; bool di=b.x>0.&&b.x<1.&&b.y>0.&&b.y<1.;
    vec4 x=uAda.x>.5?texture(tA,t):di?texture(bA,b):vec4(0.), y=uAda.y>.5?texture(tB,t):di?texture(bB,b):vec4(0.); return mix(x,y,uF); }
  // garis air: sama dengan garis_pantai() di tools/maket/dasar.py, lalu dinding papan CodeIn dan ujung kanan yang seluruhnya laut
  float garis(float x){ float k=-19.6+1.2*sin(x*.15+1.)+.55*sin(x*.43)-7.*smoothstep(40.,170.,-x), c=-43.4+1.1*sin(x*.13)+.5*sin(x*.37+1.); return mix(k,c,smoothstep(27.,47.,x))+20.*smoothstep(112.,131.,x); }
  float batas(float x){ return min(garis(x), x<41.?99.:x<126.?-33.:x<135.?93.-x:x<236.?-42.:x<248.?x-278.:-30.); }
  void main(){
    vec2 s=w; float a=s.x/${KU}, d=(s.y+2.2*${CE.toFixed(6)})/${KV.toFixed(6)}; vec2 g=vec2(a-d,a+d)*.5;                     // titik di permukaan laut
    float jauh=(g.x>126.?batas(g.x):garis(g.x))-g.y; if(g.x<126.5) jauh=batas(g.x)-g.y; float laut=smoothstep(-.2,1.4,jauh)*smoothstep(1.,1.3,length((g-vec2(214.,-99.))/vec2(18.,12.)));
    if(laut>0.) s+=laut*vec2(sin(g.y*1.7+uJam*1.1+g.x*.4),cos(g.x*.9-uJam*.9+g.y*.6))*.07;
    vec4 c=ambil(s); float kilau=0., rapat=smoothstep(.16,.06,fwidth(g.x));
    if(laut>0.){
      kilau=laut*smoothstep(.80,.93,n(g*vec2(1.4,3.2)+vec2(uJam*.35,-uJam*.5)))*smoothstep(.38,.72,n(g*.09+uJam*.03))*rapat*(1.-uMalam*.55);      // kilau hanya kalau cukup dekat; dari jauh jadi bintik
      // ombak yang berjalan ke pantai: hanya di pasir, bukan di dinding papan CodeIn
      float om=fract(jauh/8.5+uJam*.075+n(g*.07)*.9); kilau+=laut*(1.-smoothstep(118.,128.,g.x))*smoothstep(17.,6.,jauh)*smoothstep(0.,.03,om)*smoothstep(.10,.03,om)*(.55+.45*n(g*1.3))*(1.-uMalam*.7)*2.2;
      c.rgb+=kilau*.13*c.a; }
    d=s.y/${KV.toFixed(6)}; vec2 t=vec2(a-d,a+d)*.5; float aw=smoothstep(.42,.72,n(t*.016+vec2(uJam*.012,uJam*.007))*.7+n(t*.05+uJam*.02)*.3); c.rgb*=1.-aw*mix(.13,.045,laut)*(1.-uMalam);      // bayangan awan
    float x1=a+38.05, z1=(s.y-(-38.05-x1)*${KV.toFixed(6)})/${CE.toFixed(6)}, y2=a-182.05, z2=(s.y-(y2-182.05)*${KV.toFixed(6)})/${CE.toFixed(6)}; vec2 rk=vec2(-1.);     // rak server di dua muka kaca
    if(x1>171.2&&x1<181.9&&z1>1.2&&z1<6.8) rk=floor(vec2(x1/.4,z1/.32)); else if(y2>-38.&&y2<-31.&&z2>1.2&&z2<6.8) rk=floor(vec2(y2/.42+900.,z2/.32));
    if(rk.y>=0.){ float r=h(rk), kd=step(.55,h(rk+floor(uJam*(1.5+r*5.)))); c.rgb*=mix(1.,.45+.8*kd,step(.35,r)); }
    vec3 la=mix(mix(mix(cA,aA,gl_FragCoord.y/uTinggi),mix(cB,aB,gl_FragCoord.y/uTinggi),uF),mix(lA,lB,uF),smoothstep(-10.,mix(70.,16.,smoothstep(225.,262.,g.x)),jauh));
    vec3 r=la*(1.-c.a)+c.rgb;
    if(uPalet>0.){ float b=mod(gl_FragCoord.x+gl_FragCoord.y,2.)*.5-.25; vec3 p=mix(vec3(dot(r,vec3(.3,.59,.11))),r,1.22); r=mix(r,floor(p*11.+.5+b*.5)/11.,uPalet); }      // saat masuk kota: warnanya jatuh ke palet kecil
    o=vec4(r,1.);
  }`;
  /* Pejalan dan cahaya digambar di atas petanya, jadi yang sedang berada di balik gedung harus dipotong di sini:
     atap Hosting, deretan pendinginnya, atap GI, dan papan harganya (x0, y0, x1, y1 dalam meter, lalu tingginya). */
  const TUTUP = [[147.8, -38.2, 182.2, -19.8, 9.9], [149.8, -28.9, 174.9, -21.7, 11.5], [207.1, -37.3, 228.9, -21.7, 10.4]].map(([x0, y0, x1, y1, z]) => `atap(vec4(${[x0, y0, x1, y1].map(n => n.toFixed(2))}),${z.toFixed(2)})`).join("+");
  const GLSL_TUTUP = `float atap(vec4 k,float z){ float a=w.x/${KU},d=(w.y-z*${CE.toFixed(6)})/${KV.toFixed(6)}; vec2 g=vec2(a-d,a+d)*.5; return step(k.x,g.x)*step(g.x,k.z)*step(k.y,g.y)*step(g.y,k.w); }
  float terlihat(){ float a=w.x/${KU}+27.5, z=(w.y+(27.5+a)*${KV.toFixed(6)})/${CE.toFixed(6)}; return 1.-min(1.,${TUTUP}+step(213.,a)*step(a,226.)*step(10.4,z)*step(z,15.1)); }`;
  const FSG = `#version 300 es
  precision highp float; in vec2 w; in vec2 q; out vec4 o; uniform sampler2D tA,tB; uniform vec4 uUv; uniform float uF,uT; ${GLSL_TUTUP} void main(){ vec2 t=uUv.xy+vec2(q.x,1.-q.y)*uUv.zw; o=mix(texture(tA,t),texture(tB,t),uF)*uT*terlihat(); }`;
  const FSC = `#version 300 es
  precision highp float; in vec2 w; in vec2 q; out vec4 o; uniform float uT; uniform vec3 uW; ${GLSL_TUTUP} void main(){ vec2 d=(q-.5)*2.; float r=max(0.,1.-length(d)); o=vec4(uW*r*r*1.5+vec3(1.)*pow(r,7.),0.)*uT*terlihat(); }`;
  function program(fs) {
    const pr = gl.createProgram(); for (const [j, k] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(j); gl.shaderSource(s, k); gl.compileShader(s); gl.attachShader(pr, s); }
    gl.bindAttribLocation(pr, 0, "p"); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr) || "shader");
    const u = {}; for (let i = 0; i < gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(pr, i).name; u[n] = gl.getUniformLocation(pr, n); } return {pr, u};
  }
  function tekstur(img) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
  }
  async function gambar(src) { const i = new Image(); i.src = src; await i.decode(); return i; }
  const dasar = [null, null, null], detail = {}, orang = [null, null, null], minta = {};
  function pastikan(rak, k, jalur) {
    if (rak[k] || minta[jalur]) return; minta[jalur] = 1;
    gambar(`${DASAR}${jalur}?v=${peta.v}`).then(i => { rak[k] = tekstur(i); kotor = true; }).catch(() => { setTimeout(() => { minta[jalur] = 0; }, 4000); });
  }
  let P0, P1, P2, kosong;

  /* ---------- petak tajam: dimuat hanya yang terlihat, yang lama dilepas ---------- */
  const BATAS = /Mobi|Android/i.test(navigator.userAgent) ? 9 : 26; let sedang = 0;
  const HEMAT = !!(navigator.connection && navigator.connection.saveData);                          // mode hemat data: cukup gambar dasar
  function petakDi(s, i, j) {
    const k = `${SUASANA[s]}/${i}_${j}`, p = petak.get(k); if (p) { p.pakai = jam; return p.t; }
    if (!peta.petak[SUASANA[s]].has(`${i}_${j}`) || sedang > 3) return null;
    const baru = {t: null, pakai: jam}; petak.set(k, baru); sedang++;
    gambar(`${DASAR}${k}.webp?v=${peta.v}`).then(g => { baru.t = tekstur(g); kotor = true; }).catch(() => petak.delete(k)).finally(() => { sedang--; kotor = true; });
    if (petak.size > BATAS) { const [tua, x] = [...petak].filter(([, q]) => q.t).sort((a, b) => a[1].pakai - b[1].pakai)[0] || []; if (x && x.pakai < jam - .5) { gl.deleteTexture(x.t); petak.delete(tua); } }
    return null;
  }

  function ukur() {
    const r = Math.min(devicePixelRatio || 1, 2); W = kanvas.clientWidth; H = kanvas.clientHeight; R = r; const w = Math.max(1, Math.round(piksel > 1 ? W / piksel : W * r)), h = Math.max(1, Math.round(piksel > 1 ? H / piksel : H * r));
    if (kanvas.width !== w || kanvas.height !== h) { kanvas.width = w; kanvas.height = h; } kotor = true;
  }
  const gambarKotak = (pr, u, v, w, h) => { gl.uniform4f(pr.u.uKotak, u, v, w, h); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  const pasang = (n, t) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t || kosong); };
  function lukis() {
    const a = Math.min(2, Math.floor(cahaya + 1e-4)), b = Math.min(2, a + 1), f = jepit(cahaya - a, 0, 1), D = peta, S = D.sisi;
    pastikan(dasar, a, `dasar-${SUASANA[a]}.webp`); if (f > 0 || cahayaTuju > a) pastikan(dasar, b, `dasar-${SUASANA[b]}.webp`); pastikan(orang, a, `orang-${SUASANA[a]}.webp`); if (f > 0) pastikan(orang, b, `orang-${SUASANA[b]}.webp`);
    for (let k = 0; k < 3; k++) if (orang[k] && k !== a && k !== b) { gl.deleteTexture(orang[k]); orang[k] = null; minta[`orang-${SUASANA[k]}.webp`] = 0; }      // hemat memori ponsel
    const fb = dasar[a] ? (dasar[b] ? f : 0) : 1, malam = jepit(cahaya - 1, 0, 1), vu = W / cam.m, vv = H / cam.m, u0 = cam.u - vu / 2, v0 = cam.v - vv / 2;
    gl.viewport(0, 0, kanvas.width, kanvas.height); gl.disable(gl.BLEND);
    const seragam = pr => { gl.useProgram(pr.pr); gl.uniform4f(pr.u.uCam, cam.u, cam.v, cam.m, 0); gl.uniform2f(pr.u.uLayar, W, H); };
    seragam(P0); for (const [n, i] of [["bA", 0], ["bB", 1], ["tA", 2], ["tB", 3]]) gl.uniform1i(P0.u[n], i);
    gl.uniform1f(P0.u.uF, fb); gl.uniform1f(P0.u.uJam, jam % 3600); gl.uniform1f(P0.u.uMalam, malam); gl.uniform4f(P0.u.uDunia, D.u0, D.v0, D.u1 - D.u0, D.v1 - D.v0); gl.uniform1f(P0.u.uTinggi, kanvas.height);
    gl.uniform3fv(P0.u.aA, LANGIT[a][0]); gl.uniform3fv(P0.u.cA, LANGIT[a][1]); gl.uniform3fv(P0.u.aB, LANGIT[b][0]); gl.uniform3fv(P0.u.cB, LANGIT[b][1]); gl.uniform3fv(P0.u.lA, LAUT[a]); gl.uniform3fv(P0.u.lB, LAUT[b]); gl.uniform1f(P0.u.uPalet, palet);
    pasang(0, dasar[a]); pasang(1, dasar[b] || dasar[a]); pasang(2, null); pasang(3, null); gl.uniform2f(P0.u.uAda, 0, 0);
    // satu bidang penuh: latar, bayangan, dan maket versi ringan
    gambarKotak(P0, u0, v0, vu, vv);
    if (cam.m * R > 9 && !HEMAT) {
      const i0 = Math.floor((u0 - D.u0) / S), i1 = Math.floor((u0 + vu - D.u0) / S), j0 = Math.floor((D.v1 - v0 - vv) / S), j1 = Math.floor((D.v1 - v0) / S);
      const daftar = []; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) daftar.push([i, j, Math.hypot(D.u0 + (i + .5) * S - cam.u, D.v1 - (j + .5) * S - cam.v)]);
      daftar.sort((p, q) => p[2] - q[2]);
      for (const [i, j] of daftar) { const x = petakDi(a, i, j), y = f > 0 ? petakDi(b, i, j) : null; if (!x && !y) continue; pasang(2, x); pasang(3, y); gl.uniform2f(P0.u.uAda, x ? 1 : 0, y ? 1 : 0); gambarKotak(P0, D.u0 + i * S, D.v1 - (j + 1) * S, S, S); }
    }
    if (cam.m * R > 20 && !HEMAT) for (const d of D.detail || []) {      // sudut yang dilihat dari dekat punya gambar yang lebih rapat
      if (d.s !== SUASANA[a] || f > .98 || d.u > u0 + vu || d.u + d.w < u0 || d.v > v0 + vv || d.v + d.t < v0) continue;
      pastikan(detail, d.n, `detail-${d.n}.webp`); if (detail[d.n]) { pasang(2, detail[d.n]); gl.uniform2f(P0.u.uAda, 1, 0); gambarKotak(P0, d.u, d.v, d.w, d.t); }
    }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (denyut.length) { seragam(P2); for (const d of denyut) for (let e = 0; e < 5; e++) { const s = d.s - e * .9; if (s < 0 || s > d.p) continue; let r = s, q = d.t, i = 1; for (; i < q.length; i++) { const l = Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); if (r <= l) { r /= l; break; } r -= l; } if (i >= q.length) continue; const [u, v] = layar(q[i - 1][0] + (q[i][0] - q[i - 1][0]) * r, q[i - 1][1] + (q[i][1] - q[i - 1][1]) * r, .1), g = 3.4 - e * .42; gl.uniform1f(P2.u.uT, (1 - e * .19) * .9); gl.uniform3fv(P2.u.uW, q[i - 1][0] + (q[i][0] - q[i - 1][0]) * r < 134.5 ? [1, .66, .2] : [.25, .56, 1]); gambarKotak(P2, u - g / 2, v - g / 2, g, g); } }
    if (orang[a] && tampakOrang > .01 && cam.m * R > 5) {
      seragam(P1); gl.uniform1i(P1.u.tA, 0); gl.uniform1i(P1.u.tB, 1); gl.uniform1f(P1.u.uF, orang[b] ? f : 0); pasang(0, orang[a]); pasang(1, orang[b] || orang[a]); const O = D.orang, L = [];
      REGU.forEach(([d, sm], i) => { const s = jalan - d, p = diJalur(s), x = p.sb ? p.x + sm * .8 : p.x, y = p.sb ? p.y : p.y + sm; L.push({i, x: s < 0 ? x + s * .5 : x, y, sb: p.sb, s, k: x - y}); });
      L.sort((p, q) => p.k - q.k);
      for (const p of L) { const jalanKah = laju > .35, k = jalanKah ? ((Math.floor(p.s / 1.55 * 12 * arah + p.i * 3) % 12) + 12) % 12 : 12, baris = p.i * 4 + p.sb + (arah < 0 ? 1 : 0), [u, v] = layar(p.x, p.y, .1), naik = p.sb && p.y > -4.6 ? jepit((p.y + 4.6) / 3, 0, 1) * 1.2 * CE : 0;
        gl.uniform4f(P1.u.uUv, k / O.kolom, baris / O.baris, 1 / O.kolom, 1 / O.baris); gl.uniform1f(P1.u.uT, tampakOrang * (p.y > -1.6 ? jepit((-.6 - p.y) / 1, 0, 1) : 1)); gambarKotak(P1, u - O.l / 2, v - .8 + naik, O.l, O.t); }
    }
    gl.disable(gl.BLEND);
  }

  /* ---------- papan DOM di atas maket: label gedung, layar berita, bingkai foto ---------- */
  // satuannya 40px per meter, bukan 1px: Safari menggambar isi lapisan sebesar ukuran aslinya, lalu membesarkannya sampai kabur
  let setiap = null; const PX = 40;
  function taruhDom() {
    if (setiap) setiap();
    papan.style.transform = `translate(${W / 2 - cam.u * cam.m}px,${H / 2 + cam.v * cam.m}px) scale(${cam.m / PX})`;
    papan.style.filter = cahaya > 1 ? `brightness(${1 + .12 * (cahaya - 1)})` : cahaya < 1 ? "" : "";
    // label gedung: tidak keluar layar, dan yang bertabrakan dengan label sebelumnya disembunyikan dulu sampai didekati
    const taruh = [];
    for (const l of label) {
      const nyala = l.nyala(), x0 = (l.u - cam.u) * cam.m + W / 2, y = H / 2 - (l.v - cam.v) * cam.m; if (nyala && !l.w) { l.w = l.e.offsetWidth / 2 + 4; l.h = l.e.offsetHeight + 4; }
      const x = jepit(x0, l.w + 6, W - l.w - 6), lihat = nyala && x0 > 0 && x0 < W && y - l.h > 70 && y < H - 90 && !taruh.some(q => Math.abs(q.x - x) < q.w + l.w && y > q.y - q.h && y - l.h < q.y);
      if (lihat) { taruh.push({x, y, w: l.w, h: l.h}); l.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; }
      if (lihat !== l.lihat) { l.lihat = lihat; l.e.style.visibility = lihat ? "visible" : "hidden"; }
    }
  }
  /* bidang tegak yang menghadap kiri layar (sisi -y): kiri atas di (x, y, z), lebar dan tinggi dalam meter */
  function bidang(e, x, y, z, w, h) { const [u, v] = layar(x, y, z); e.style.cssText += `;position:absolute;left:0;top:0;width:${w * PX}px;height:${h * PX}px;transform-origin:0 0;transform:matrix(${KU},${KV},0,${CE},${u * PX},${-v * PX})`; papan.append(e); return e; }

  /* ---------- putaran ---------- */
  function putar(t) {
    requestAnimationFrame(putar); if (document.hidden || hilang) return; const dt = Math.min(.05, (t - t0) / 1000 || 0); t0 = t;
    const k = diam ? 1 : 1 - Math.exp(-dt * 5.2), dekat = (a, b, e) => Math.abs(a - b) < e; let gerak = false;
    if (!dekat(cam.u, tuju.u, .004) || !dekat(cam.v, tuju.v, .004) || !dekat(Math.log(cam.m), Math.log(tuju.m), .0005)) { cam.u += (tuju.u - cam.u) * k; cam.v += (tuju.v - cam.v) * k; cam.m *= Math.pow(tuju.m / cam.m, k); gerak = true; }
    if (!dekat(cahaya, cahayaTuju, .002)) { cahaya += (cahayaTuju - cahaya) * (diam ? 1 : 1 - Math.exp(-dt * 3)); gerak = true; } else cahaya = cahayaTuju;
    if (terobosan) { terobosan(t); gerak = true; }
    const sisa = jalanTuju - jalan; if (Math.abs(sisa) > .02) { const g = diam ? sisa : jepit(sisa * (1 - Math.exp(-dt * 3.2)), -40 * dt, 40 * dt); jalan += g; arah = g >= 0 ? 1 : -1; laju = Math.abs(g) / Math.max(dt, .001); gerak = true; } else if (laju) { laju = 0; gerak = true; }
    for (let i = denyut.length - 1; i >= 0; i--) { denyut[i].s += dt * denyut[i].cepat; if (denyut[i].s > denyut[i].p + 5) denyut.splice(i, 1); gerak = true; }
    if (!diam) jam += dt; if (gerak) gerakTerakhir = t;
    // diam di tempat: ombak dan lampu cukup 20 bingkai per detik supaya ponsel tidak panas
    if (!(gerak || kotor) && (diam || t - (putar.akhir || 0) < 50)) return; if (kanvas.clientWidth !== W || kanvas.clientHeight !== H) ukur();
    putar.akhir = t; kotor = false; lukis(); taruhDom();
  }
  /* ---------- masuk ke gerbang ----------
     Kamera mendekat ke gerbang CodeIn City, lalu menembus layarnya. Sambil mendekat gambarnya pecah jadi kotak yang makin besar dan
     warnanya jatuh ke palet kecil, sampai sama kasarnya dengan kota piksel yang menyambutnya (js/masuk.js). */
  const GERBANG = layar(268, .8, 7.95), SETENGAH = [6.5 * KU, 6.75 * CE];
  function terobos({kotak, saatTutup}) {
    return new Promise(ok => {
      const a = {...cam}, m0 = Math.min(W / 21, H / 21), m1 = Math.max(W / 2 / SETENGAH[0], (H / 2 + W / 2 * SE) / SETENGAH[1]) * 1.05, jauh = Math.hypot(GERBANG[0] - a.u, GERBANG[1] - a.v), A = jepit(420 + jauh * 5.5, 480, 1250), B = 1150, mulus = f => f * f * (3 - 2 * f); let awal = 0, tutup = false;
      cahayaTuju = 2; tampakOrang = 1;
      terobosan = t => {
        awal = awal || t; const s = t - awal, f = mulus(jepit(s / A, 0, 1)), k = jepit((s - A * .82) / B, 0, 1), k2 = k * k * (1.6 - .6 * k); cam.u = a.u + (GERBANG[0] - a.u) * f; cam.v = a.v + (GERBANG[1] - a.v) * f;
        cam.m = Math.exp(Math.log(a.m) * (1 - f) + Math.log(m0) * f - Math.min(.9, jauh * a.m / W * .3) * Math.sin(f * Math.PI) + Math.log(m1 / m0) * k2); Object.assign(tuju, cam);
        // besar kotaknya naik bertingkat, bukan meluncur, supaya terbaca sebagai piksel
        const p = k <= .04 ? 0 : [2, 3, 4, 6, 9, 14, 20, kotak][Math.min(7, Math.floor((k - .04) / .96 * 8.6))]; palet = jepit(k * 2.4, 0, 1); if (p !== piksel) { piksel = p; ukur(); }
        if (!tutup && k > .8) { tutup = true; saatTutup(); } if (s > A * .82 + B + 120) { terobosan = null; ok(); }
      };
    });
  }
  function batalTerobos() { terobosan = null; piksel = palet = 0; ukur(); }

  let hilang = false;
  function pasangGL() {
    P0 = program(FS); P1 = program(FSG); P2 = program(FSC); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    kosong = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, kosong); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  }
  async function mulai({pandangan}) {
    kanvas = $("maket"); papan = $("papan-dunia"); gl = kanvas.getContext("webgl2", {alpha: true, antialias: false, powerPreference: "low-power"}); if (!gl) throw new Error("WebGL2 tidak ada");
    const r = await fetch(DASAR + "maket.json"); if (!r.ok) throw new Error("maket.json " + r.status); peta = await r.json(); for (const s of SUASANA) peta.petak[s] = new Set(peta.petak[s]);
    pasangGL();
    const s = Math.round(cahayaTuju); dasar[s] = tekstur(await gambar(`${DASAR}dasar-${SUASANA[s]}.webp?v=${peta.v}`)); cahaya = cahayaTuju;
    // ponsel bisa mengambil kembali memori grafisnya: tampilkan gambar diam dulu, lalu pasang lagi begitu diizinkan
    kanvas.addEventListener("webglcontextlost", e => { e.preventDefault(); hilang = true; document.body.classList.remove("maket-siap"); });
    kanvas.addEventListener("webglcontextrestored", async () => { for (const r of [dasar, orang]) r.fill(null); for (const k in detail) delete detail[k]; for (const k in minta) delete minta[k]; petak.clear(); sedang = 0; pasangGL(); try { const q = Math.round(cahaya); dasar[q] = tekstur(await gambar(`${DASAR}dasar-${SUASANA[q]}.webp?v=${peta.v}`)); hilang = false; kotor = true; document.body.classList.add("maket-siap"); } catch (e) { /* gambar diamnya tetap tampil */ } });
    ukur(); addEventListener("resize", ukur); if (pandangan) Object.assign(cam, pandangan); jalan = jalanTuju; siap = true; document.body.classList.add("maket-siap"); requestAnimationFrame(putar);
    (window.requestIdleCallback || (f => setTimeout(f, 1200)))(() => SUASANA.forEach((n, i) => pastikan(dasar, i, `dasar-${n}.webp`)));
  }
  return {
    mulai, layar, bidang, terobos, batalTerobos, setiapBingkai(f) { setiap = f; },
    dilayar(x, y, z) { const [u, v] = layar(x, y, z); return [(u - cam.u) * cam.m + W / 2, H / 2 - (v - cam.v) * cam.m]; },
    arahkan(p, langsung) { Object.assign(tuju, p); if (langsung) Object.assign(cam, p); kotor = true; },
    suasana(c, langsung) { cahayaTuju = jepit(c, 0, 2); if (langsung) cahaya = cahayaTuju; kotor = true; },
    langkah(s, langsung) { jalanTuju = jepit(s, 0, PANJANG); if (langsung) jalan = jalanTuju; kotor = true; },
    kirim(id) { if (diam || !SERAT[id] || denyut.length > 8) return; const t = SERAT[id]; let p = 0; for (let i = 1; i < t.length; i++) p += Math.hypot(t[i][0] - t[i - 1][0], t[i][1] - t[i - 1][1]); denyut.push({t, p, s: 0, cepat: id === "jejak" ? 34 : 26}); },
    label(e, x, y, z, nyala) { const [u, v] = layar(x, y, z); e.style.visibility = "hidden"; label.push({e, u, v, nyala, lihat: false}); kotor = true; },
    aturDiam(d) { diam = d; kotor = true; }, diam: () => diam, siap: () => siap, kamera: () => ({...cam}), tujuan: () => ({...tuju}), ukuran: () => [W || innerWidth, H || innerHeight],
    tujuanCahaya: () => cahayaTuju, batas: () => peta, keadaan: () => ({siap, cahaya, jalan, petak: [...petak].filter(([, p]) => p.t).map(([k]) => k), sedang, dasar: dasar.map(Boolean), orang: orang.map(Boolean)}),
  };
})();

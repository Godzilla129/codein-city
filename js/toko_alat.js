/* CodeIn City · Toko Alat Mbak Dewi (Tahap 5):
   Beli & upgrade instan 5 alat (Cangkul, Penyiram, Sabit, Kapak, Palu: Dasar -> Tembaga -> Perak),
   lihat bibit 2 musim tropis (Kemarau / Hujan), dan beli Pakan Ayam. Rak 24 jam aktif sepanjang waktu. */

const TokoAlat = (() => {
  const lokal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const API = ((lokal && new URLSearchParams(location.search).get("api")) || KOTA.news).replace(/\/+$/, "");

  const IKON_ALAT = {cangkul: "⛏️", penyiram: "🚿", sabit: "🌿", kapak: "🪓", palu: "🔨"};
  let katalog = null;

  async function muat() {
    try {
      katalog = Akun.sudahWarga()
        ? await Akun.ambil("/api/toko-alat")
        : await fetch(API + "/api/toko-alat", {headers: {Accept: "application/json"}}).then(r => r.ok ? r.json() : null);
    } catch (e) { /* biarkan katalog lama */ }
    return katalog;
  }

  async function buka() {
    const d = await muat();
    if (!d) {
      Panel.buka("Toko Alat Mbak Dewi", [el("p", "redup", "Katalog Toko Alat belum bisa dimuat dari server.")], [{teks: "Tutup"}]);
      return;
    }
    const m = d.musim || {nama: "Musim Kemarau", hari_musim: 1};
    const warga = Akun.sudahWarga();
    const isi = [
      el("p", "kecil", `${m.nama} (hari ${m.hari_musim}/14) · Rak Toko Alat aktif 24 jam · Upgrade alat langsung aktif instan!`),
    ];
    if (warga && typeof d.koin === "number") {
      isi.push(el("p", null, `Dompetmu: ${d.koin.toLocaleString("id-ID")} koin · Bibit ladang hari ini: ${d.bibit_hari_ini}/${d.bibit_maks} · Panen tercatat: ${d.panen_total}`));
    } else if (!warga) {
      isi.push(el("p", "redup", "Masuk dengan akun Google untuk membeli alat, upgrade, dan pakan ayam."));
    }

    // Bagian 1: 5 Alat & Upgrade Instan
    isi.push(el("h3", null, "Alat Tani & Upgrade Instan"));
    const ulAlat = el("ul", "misi-daftar");
    for (const a of d.alat || []) {
      const li = el("li", "misi-kartu");
      const meta = el("div", "misi-meta");
      const aoeTeks = a.tier > 0 ? ` · jangkauan ${a.aoe[0]}×${a.aoe[1]}` : "";
      meta.append(
        el("b", null, `${IKON_ALAT[a.kode] || "🔧"} ${a.nama} (${a.tier_nama}${aoeTeks})`),
        el("span", "redup", a.next_tier
          ? `Naik ke ${a.next_nama}: ${a.harga_next} koin${a.next_tier === 3 && a.syarat_t3 ? ` (syarat ${a.syarat_t3}× panen)` : ""}`
          : "Sudah tingkat maksimal (Perak)")
      );
      li.append(meta);
      if (warga && a.next_tier) {
        const btn = el("button", "tbl utama", `${a.tier === 0 ? "Beli" : "Upgrade"} ${a.harga_next}`);
        btn.type = "button";
        btn.disabled = !a.bisa_upgrade;
        btn.onclick = async () => {
          btn.disabled = true;
          try {
            const h = await Akun.kirim("/api/toko-alat/beli", {jenis: "alat", kode: a.kode});
            if (typeof Suara !== "undefined") Suara.putar("hadiah", 0.55);
            await Ekonomi.muat();
            Kota.kabar(`${h.nama} ${h.tier_nama} aktif! Kuota ladang: ${h.kuota_maks} petak.`);
            buka();
          } catch (e) {
            btn.disabled = false;
            Kota.kabar(e.message || "Belum bisa membeli alat ini.");
          }
        };
        li.append(btn);
      } else {
        li.append(el("span", "lencana-langka sedang", a.next_tier ? `${a.harga_next} koin` : "Maks"));
      }
      ulAlat.append(li);
    }
    isi.push(ulAlat);

    // Bagian 2: Pakan Ayam
    if (d.pakan_ayam) {
      isi.push(el("h3", null, "Pakan Ternak"));
      const liP = el("div", "misi-kartu");
      const metaP = el("div", "misi-meta");
      metaP.append(el("b", null, `🌾 ${d.pakan_ayam.nama}`), el("span", "redup", `${d.pakan_ayam.beli} koin/bungkus (atau pakai 1× rumput segar hasil Sabit)`));
      liP.append(metaP);
      if (warga) {
        const b1 = el("button", "tbl", "Beli 1 (3)");
        b1.type = "button";
        b1.onclick = async () => {
          b1.disabled = true;
          try {
            const h = await Akun.kirim("/api/toko-alat/beli", {jenis: "pakan", kode: "pakan_ayam", jumlah: 1});
            if (typeof Suara !== "undefined") Suara.putar("hadiah", 0.45);
            await Ekonomi.muat();
            Kota.kabar(`Beli 1× Pakan ayam (stok tas: ${h.punya}).`);
            buka();
          } catch (e) { b1.disabled = false; Kota.kabar(e.message || "Gagal membeli pakan."); }
        };
        liP.append(b1);
      }
      isi.push(liP);
    }

    // Bagian 3: Daftar Bibit Musim Aktif (dibeli langsung saat menanam di Ladang Desa)
    isi.push(el("h3", null, `Bibit Ladang (${m.nama})`));
    const ulB = el("ul", "misi-daftar");
    for (const b of d.bibit || []) {
      const li = el("li", "misi-kartu");
      const meta = el("div", "misi-meta");
      const tagMusim = b.musim === "semua" ? "Semua musim" : `Musim ${b.musim[0].toUpperCase() + b.musim.slice(1)}`;
      meta.append(
        el("b", null, `${b.nama} (${b.beli} koin → jual ${b.harga_jual})`),
        el("span", "redup", `${tagMusim} · ${b.hari} hari siram${b.ulang ? ` · panen ulang ${b.ulang} hr` : ""}`)
      );
      li.append(meta, el("span", `lencana-langka ${b.tersedia ? "sedang" : "sampah"}`, b.tersedia ? "Tersedia" : "Di luar musim"));
      ulB.append(li);
    }
    isi.push(ulB);

    Panel.buka("⛏️ Toko Alat Mbak Dewi", isi, [{teks: "Tutup"}]);
  }

  return {buka, muat};
})();

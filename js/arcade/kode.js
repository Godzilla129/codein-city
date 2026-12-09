/* CodeIn City Game Center · Tebak Output Kode (< 30 KB vanilla Canvas 2D + 4 big touch choices, zero-leak teardown). */
window.ArcadeGames = window.ArcadeGames || {};
window.ArcadeGames.kode = {
  mount({canvas, controls, onScore, onFinish, sfx}) {
    const W = 312, H = 196;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + "px"; canvas.style.height = H + "px";
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const BANK = [
      {q: ["const a = [1, 2, 3];", "console.log(a.length);"], o: ["3", "2", "4", "undefined"], ok: 0},
      {q: ["print(2 ** 3 + 1)"], o: ["9", "7", "8", "6"], ok: 0},
      {q: ["'codein'.slice(0, 4)"], o: ["'code'", "'cod'", "'codei'", "'dein'"], ok: 0},
      {q: ["len({'a': 1, 'b': 2})"], o: ["2", "1", "3", "4"], ok: 0},
      {q: ["[10, 20, 30][1]"], o: ["20", "10", "30", "1"], ok: 0},
      {q: ["Boolean('')"], o: ["false", "true", "null", "0"], ok: 0},
      {q: ["Math.max(4, 9, 2)"], o: ["9", "4", "2", "15"], ok: 0},
      {q: ["'hi'.toUpperCase()"], o: ["'HI'", "'Hi'", "'hi'", "Error"], ok: 0},
      {q: ["sum([1, 2, 3, 4])"], o: ["10", "9", "12", "4"], ok: 0},
      {q: ["typeof 42"], o: ["'number'", "'int'", "'string'", "'object'"], ok: 0},
      {q: ["15 % 4"], o: ["3", "4", "1", "0"], ok: 0},
      {q: ["['a','b'].join('-')"], o: ["'a-b'", "'ab'", "'a,b'", "'-ab'"], ok: 0},
    ];
    // Acak urutan soal dan urutan pilihan A/B/C/D (tanpa membocorkan jawaban di DOM)
    const soal = [...BANK].sort(() => Math.random() - 0.5).slice(0, 8).map(item => {
      const pasangan = item.o.map((t, i) => ({t, benar: i === item.ok})).sort(() => Math.random() - 0.5);
      return {q: item.q, o: pasangan.map(x => x.t), ok: pasangan.findIndex(x => x.benar)};
    });
    const ac = new AbortController();
    let raf = 0, alive = true, idx = 0, score = 0, startedAt = performance.now(), sisa = 45.0, lastTs = startedAt, flash = "";

    function pilih(i) {
      if (!alive || idx >= soal.length) return;
      const cur = soal[idx];
      if (i === cur.ok) {
        score += 10; onScore(score); flash = "#52B75A"; sfx("hadiah", 0.4);
      } else {
        flash = "#E05347"; sfx("pintu-tutup", 0.35);
      }
      idx++;
      if (idx >= soal.length) {
        selesai();
      } else {
        renderTombol();
      }
    }

    function selesai() {
      if (!alive) return;
      alive = false;
      onFinish({skor: score, durasi_ms: performance.now() - startedAt});
    }

    function renderTombol() {
      controls.replaceChildren();
      if (idx >= soal.length) return;
      const cur = soal[idx];
      canvas.setAttribute("aria-label", cur.q.join(" "));
      const grid = document.createElement("div");
      grid.className = "arcade-quiz-grid";
      cur.o.forEach((teks, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "tbl arcade-quiz-btn";
        b.textContent = `${"ABCD"[i]}. ${teks}`;
        b.addEventListener("click", () => pilih(i), {signal: ac.signal});
        grid.append(b);
      });
      controls.append(grid);
    }

    window.addEventListener("keydown", e => {
      if (!alive) return;
      const k = {Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, KeyA: 0, KeyB: 1, KeyC: 2, KeyD: 3}[e.code];
      if (k !== undefined) { e.preventDefault(); pilih(k); }
    }, {signal: ac.signal});

    renderTombol();

    function draw() {
      ctx.fillStyle = "#141830";
      ctx.fillRect(0, 0, W, H);
      // Timer bar
      ctx.fillStyle = "#2A3256";
      ctx.fillRect(14, 14, W - 28, 10);
      ctx.fillStyle = sisa < 10 ? "#E05347" : "#E9A23B";
      ctx.fillRect(14, 14, Math.max(0, (W - 28) * (sisa / 45)), 10);

      ctx.fillStyle = "#CFE3FF";
      ctx.font = "600 13px monospace";
      ctx.fillText(`Soal ${Math.min(idx + 1, soal.length)}/${soal.length}  ·  ${Math.ceil(sisa)} dtk`, 14, 44);

      // Code terminal box
      ctx.fillStyle = "#1E2542";
      ctx.fillRect(14, 56, W - 28, 114);
      ctx.strokeStyle = flash || "#4DA6FF";
      ctx.lineWidth = 2;
      ctx.strokeRect(14, 56, W - 28, 114);

      if (idx < soal.length) {
        ctx.fillStyle = "#FFE7A8";
        ctx.font = "600 15px monospace";
        soal[idx].q.forEach((line, li) => ctx.fillText(line, 24, 96 + li * 26));
      }
    }

    function loop(ts) {
      const dt = Math.min(0.1, (ts - lastTs) / 1000); lastTs = ts;
      if (alive) {
        sisa -= dt;
        if (sisa <= 0) { sisa = 0; selesai(); }
      }
      draw();
      if (alive) raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(loop);

    return {
      destroy() {
        alive = false;
        cancelAnimationFrame(raf);
        ac.abort();
      },
    };
  },
};

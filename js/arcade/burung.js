/* CodeIn City Game Center · Burung Engine (< 30 KB vanilla Canvas 2D, DPR, touch + Space, zero-leak teardown). */
window.ArcadeGames = window.ArcadeGames || {};
window.ArcadeGames.burung = {
  mount({canvas, controls, onScore, onFinish, sfx}) {
    const W = 288, H = 300;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + "px"; canvas.style.height = H + "px";
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const ac = new AbortController();
    let raf = 0, alive = true, startedAt = performance.now(), lastTs = startedAt;
    let by = H * 0.45, vy = 0, score = 0, pipeTimer = 0.7;
    const bx = 66, pipes = [];

    function flap() {
      if (!alive) return;
      vy = -215;
      sfx("dialog-blip", 0.3);
    }

    controls.replaceChildren();
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "tbl utama arcade-flap"; btn.textContent = "🪽 LOMPAT (Spasi)";
    btn.addEventListener("pointerdown", e => { e.preventDefault(); flap(); }, {signal: ac.signal});
    controls.append(btn);

    canvas.addEventListener("pointerdown", e => { e.preventDefault(); flap(); }, {signal: ac.signal});
    window.addEventListener("keydown", e => {
      if (!alive) return;
      if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") { e.preventDefault(); flap(); }
    }, {signal: ac.signal});

    function spawnPipe() {
      const gap = Math.max(82, 108 - score * 1.1);
      const topH = 44 + Math.random() * (H - gap - 96);
      pipes.push({x: W + 12, w: 34, top: topH, gap, passed: false});
    }

    function update(dt) {
      vy += 560 * dt;
      by += vy * dt;
      pipeTimer -= dt;
      if (pipeTimer <= 0) { spawnPipe(); pipeTimer = Math.max(1.25, 1.75 - score * 0.015); }
      const speed = Math.min(148, 96 + score * 1.6);
      for (const p of pipes) {
        p.x -= speed * dt;
        if (!p.passed && p.x + p.w < bx) {
          p.passed = true; score++; onScore(score); sfx("ui-klik", 0.35);
        }
        // Collision with friendly inner hitbox
        if (bx + 7 > p.x && bx - 7 < p.x + p.w) {
          if (by - 7 < p.top || by + 7 > p.top + p.gap) {
            endGame(); return;
          }
        }
      }
      while (pipes.length && pipes[0].x + pipes[0].w < -10) pipes.shift();
      if (by < 8 || by > H - 18) endGame();
    }

    function endGame() {
      if (!alive) return;
      alive = false;
      sfx("pintu-tutup", 0.45);
      onFinish({skor: score, durasi_ms: performance.now() - startedAt});
    }

    function draw() {
      ctx.fillStyle = "#1B2845";
      ctx.fillRect(0, 0, W, H);
      // Ground
      ctx.fillStyle = "#3E9E5A";
      ctx.fillRect(0, H - 14, W, 14);
      // Server pillars
      for (const p of pipes) {
        ctx.fillStyle = "#2A9D8F";
        ctx.fillRect(p.x, 0, p.w, p.top);
        ctx.fillRect(p.x, p.top + p.gap, p.w, H - 14 - (p.top + p.gap));
        ctx.fillStyle = "#1D6F66";
        ctx.fillRect(p.x - 2, p.top - 8, p.w + 4, 8);
        ctx.fillRect(p.x - 2, p.top + p.gap, p.w + 4, 8);
      }
      // Bird
      ctx.fillStyle = "#E9A23B";
      ctx.fillRect(bx - 9, by - 7, 18, 14);
      ctx.fillStyle = "#FCF8F1";
      ctx.fillRect(bx + 2, by - 4, 5, 5);
      ctx.fillStyle = "#141830";
      ctx.fillRect(bx + 4, by - 3, 2, 2);
      ctx.fillStyle = "#E06D53";
      ctx.fillRect(bx + 8, by - 1, 5, 4);
    }

    function loop(ts) {
      const dt = Math.min(0.05, (ts - lastTs) / 1000); lastTs = ts;
      if (alive) update(dt);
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

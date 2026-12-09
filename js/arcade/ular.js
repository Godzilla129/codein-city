/* CodeIn City Game Center · Ular Piksel (< 30 KB vanilla Canvas 2D, DPR, touch D-pad + keyboard, zero-leak teardown). */
window.ArcadeGames = window.ArcadeGames || {};
window.ArcadeGames.ular = {
  mount({canvas, controls, onScore, onFinish, sfx}) {
    const N = 16, CELL = 18, W = N * CELL, H = N * CELL;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + "px"; canvas.style.height = H + "px";
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const ac = new AbortController();
    let raf = 0, alive = true, startedAt = performance.now(), lastTs = startedAt, acc = 0;
    let snake = [{x: 8, y: 8}, {x: 7, y: 8}, {x: 6, y: 8}];
    let dir = {x: 1, y: 0}, nextDir = {x: 1, y: 0}, score = 0;
    let food = spawnFood();

    function spawnFood() {
      for (let i = 0; i < 200; i++) {
        const fx = Math.floor(Math.random() * N), fy = Math.floor(Math.random() * N);
        if (!snake.some(s => s.x === fx && s.y === fy)) return {x: fx, y: fy};
      }
      return {x: 0, y: 0};
    }

    function setDir(dx, dy) {
      if (!alive) return;
      if (dx === -dir.x && dy === -dir.y) return;
      nextDir = {x: dx, y: dy};
    }

    // Touch D-Pad outside play area (>= 44x44 px)
    controls.replaceChildren();
    const pad = document.createElement("div");
    pad.className = "arcade-dpad";
    const mk = (lbl, dx, dy, cls) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "tbl arcade-btn " + cls; b.textContent = lbl;
      b.setAttribute("aria-label", cls);
      b.addEventListener("pointerdown", e => { e.preventDefault(); setDir(dx, dy); }, {signal: ac.signal});
      return b;
    };
    pad.append(mk("▲", 0, -1, "up"), mk("◀", -1, 0, "left"), mk("▶", 1, 0, "right"), mk("▼", 0, 1, "down"));
    controls.append(pad);

    window.addEventListener("keydown", e => {
      if (!alive) return;
      const map = {ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0]};
      if (map[e.code]) { e.preventDefault(); setDir(map[e.code][0], map[e.code][1]); }
    }, {signal: ac.signal});

    let touch0 = null;
    canvas.addEventListener("pointerdown", e => { touch0 = {x: e.clientX, y: e.clientY}; }, {signal: ac.signal});
    canvas.addEventListener("pointerup", e => {
      if (!touch0) return;
      const dx = e.clientX - touch0.x, dy = e.clientY - touch0.y; touch0 = null;
      if (Math.hypot(dx, dy) < 16) return;
      if (Math.abs(dx) > Math.abs(dy)) setDir(dx > 0 ? 1 : -1, 0);
      else setDir(0, dy > 0 ? 1 : -1);
    }, {signal: ac.signal});

    function step() {
      dir = nextDir;
      const head = {x: snake[0].x + dir.x, y: snake[0].y + dir.y};
      if (head.x < 0 || head.y < 0 || head.x >= N || head.y >= N || snake.some(s => s.x === head.x && s.y === head.y)) {
        alive = false;
        sfx("pintu-tutup", 0.45);
        onFinish({skor: score, durasi_ms: performance.now() - startedAt});
        return;
      }
      snake.unshift(head);
      if (head.x === food.x && head.y === food.y) {
        score++;
        onScore(score);
        sfx("dialog-blip", 0.4);
        food = spawnFood();
      } else {
        snake.pop();
      }
    }

    function draw() {
      ctx.fillStyle = "#182420";
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#203029";
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if ((x + y) % 2 === 0) ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
      // Food
      ctx.fillStyle = "#E9A23B";
      ctx.fillRect(food.x * CELL + 3, food.y * CELL + 3, CELL - 6, CELL - 6);
      ctx.fillStyle = "#FFE7A8";
      ctx.fillRect(food.x * CELL + 5, food.y * CELL + 5, 4, 4);
      // Snake
      snake.forEach((s, i) => {
        ctx.fillStyle = i === 0 ? "#69D17A" : "#3E9E5A";
        ctx.fillRect(s.x * CELL + 1, s.y * CELL + 1, CELL - 2, CELL - 2);
        if (i === 0) {
          ctx.fillStyle = "#141830";
          ctx.fillRect(s.x * CELL + 5, s.y * CELL + 5, 3, 3);
          ctx.fillRect(s.x * CELL + 10, s.y * CELL + 5, 3, 3);
        }
      });
    }

    function loop(ts) {
      const dt = Math.min(100, ts - lastTs); lastTs = ts;
      const tickMs = Math.max(85, 165 - score * 2.5);
      acc += dt;
      while (acc >= tickMs && alive) { acc -= tickMs; step(); }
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

/* The entrance: a visitor badge on a lanyard, a card reader, and doors that
   open onto the site. It plays on every visit and refresh, except for people who
   ask for reduced motion (the small script in <head> decides). The badge only
   works by dragging it; Skip and Esc are there for anyone who can't. */
(() => {
  const root = document.documentElement;
  const gate = document.getElementById("gate");
  if (!root.classList.contains("gated")) { gate.remove(); return; }
  window.gateReady = true;
  // A refresh opens onto the top of the page, not wherever it was scrolled to
  if (!location.hash) { history.scrollRestoration = "manual"; scrollTo(0, 0); }

  const q = (s) => gate.querySelector(s);
  const badge = q(".badge"), reader = q(".reader"), screen = q(".reader__screen"), skip = q(".gate__skip");
  const straps = [...gate.querySelectorAll(".lanyard path")];
  const outside = [...document.body.children].filter((el) => el !== gate && el.tagName !== "SCRIPT");
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const now = new Date();
  const day = now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  q(".badge__date").textContent = day;
  q(".stamp__date").textContent = day;
  outside.forEach((el) => { el.inert = true; });

  /* ---------- The lanyard: a chain of points, each held to the next ---------- */
  const N = 12;
  const pts = Array.from({ length: N + 1 }, () => ({ x: 0, y: 0, px: 0, py: 0 }));
  const end = pts[N];
  let W, H, bw, bh, rest, seg, anchor = { x: 0, y: 0 }, spot = { x: 0, y: 0 };
  let angle = 0, spin = 0, turn = 0, vx = 0;
  let hold = null;           // where the badge is being held, or null when it hangs free
  let state = "idle";        // idle, scanning, open
  function measure() {
    W = innerWidth; H = innerHeight;
    bw = badge.offsetWidth; bh = badge.offsetHeight;
    const tall = W < 700;
    anchor.x = W * (tall ? 0.36 : 0.35);
    if (state !== "open") anchor.y = -30;
    rest = H * (tall ? 0.17 : 0.22) + 30;
    const r = reader.getBoundingClientRect();
    // The badge covers the reader's top half, leaving its screen and light in view
    spot = { x: r.left + r.width / 2, y: r.bottom - r.height * 0.42 - bh, ry: r.top + r.height * 0.45 };
  }
  measure();
  seg = rest / N;
  // It starts above the screen, off to one side, so it drops in and swings
  pts.forEach((p, i) => { p.x = p.px = anchor.x - i * 6; p.y = p.py = anchor.y - i * 24; });

  function step(dt) {
    const first = pts[0];
    first.x = anchor.x; first.y = anchor.y;
    for (let i = 1; i <= N; i++) {
      const p = pts[i];
      if (i === N && hold) {
        const k = 1 - Math.exp(-dt * 38);
        p.px = p.x; p.py = p.y;
        p.x += (hold.x - p.x) * k;
        p.y += (hold.y - p.y) * k;
        continue;
      }
      const dx = (p.x - p.px) * 0.988, dy = (p.y - p.py) * 0.988;
      p.px = p.x; p.py = p.y;
      p.x += dx;
      p.y += dy + 2700 * dt * dt;
    }
    // Like a retractable reel, the strap lets out when it's pulled and winds back after
    const reach = Math.hypot(end.x - anchor.x, end.y - anchor.y);
    const want = (hold ? Math.max(rest, reach * 1.02) : rest) / N;
    seg += (want - seg) * (hold ? 1 : 1 - Math.exp(-dt * 7));
    for (let n = 0; n < 26; n++) {
      for (let i = 0; i < N; i++) {
        const a = pts[i], b = pts[i + 1];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
        const pull = (d - seg) / d;
        // The badge is heavy, so it moves the strap more than the strap moves it
        const wa = i === 0 ? 0 : 1, wb = i + 1 === N ? (hold ? 0 : 0.12) : 1, sum = wa + wb;
        if (!sum) continue;
        a.x += dx * pull * wa / sum; a.y += dy * pull * wa / sum;
        b.x -= dx * pull * wb / sum; b.y -= dy * pull * wb / sum;
      }
    }
    vx += ((end.x - end.px) / dt - vx) * 0.1;
    const up = pts[N - 3];
    const still = state === "scanning";      // the reader holds it straight
    const lean = hold ? clamp(vx * 0.00032, -0.4, 0.4) * (still ? 0.4 : 1) : Math.atan2(up.x - end.x, Math.max(end.y - up.y, 1));
    spin += ((lean - angle) * (still ? 420 : 150) - spin * (still ? 32 : 11)) * dt;
    angle += spin * dt;
    turn += (clamp(vx * 0.02, -24, 24) - turn) * 0.05;
  }
  function draw() {
    badge.style.transform = `translate3d(${(end.x - bw / 2).toFixed(2)}px, ${end.y.toFixed(2)}px, 0) rotate(${angle.toFixed(4)}rad) perspective(1000px) rotateY(${turn.toFixed(2)}deg)`;
    // Two sides of one strap: apart at the neck, together at the clip
    straps.forEach((path, s) => {
      const side = s % 2 ? 1 : -1;
      const at = pts.map((p, i) => [p.x + side * 30 * (1 - i / N) ** 1.4, p.y]);
      let d = `M${at[0].map((v) => v.toFixed(1))}`;
      for (let i = 1; i < N; i++) d += `Q${at[i].map((v) => v.toFixed(1))} ${((at[i][0] + at[i + 1][0]) / 2).toFixed(1)},${((at[i][1] + at[i + 1][1]) / 2).toFixed(1)}`;
      path.setAttribute("d", `${d}L${at[N].map((v) => v.toFixed(1))}`);
    });
    const gap = Math.hypot(end.x - spot.x, end.y - spot.y);
    reader.style.setProperty("--near", state === "idle" ? clamp(1 - gap / 420, 0, 1).toFixed(3) : 1);
  }
  // Anywhere on the reader counts
  const onReader = (p) => Math.abs(p.x - spot.x) < bw * 0.5 && spot.ry > p.y && spot.ry < p.y + bh + 12;
  let last = 0, spare = 0, running = true;
  function frame(t) {
    if (!running) return;
    spare += Math.min((t - (last || t)) / 1000, 0.05);
    last = t;
    while (spare >= 1 / 120) { step(1 / 120); spare -= 1 / 120; }
    draw();
    if (state === "idle" && hold && onReader(end)) scan(320);
    requestAnimationFrame(frame);
  }
  gate.classList.add("is-ready");
  requestAnimationFrame(frame);

  /* ---------- Scan, then open ---------- */
  function glideTo(to, ms) {
    const from = { x: end.x, y: end.y };
    hold = { ...from };
    return new Promise((done) => {
      const t0 = performance.now();
      const move = (t) => {
        const p = clamp((t - t0) / ms, 0, 1), e = p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
        hold.x = from.x + (to.x - from.x) * e;
        hold.y = from.y + (to.y - from.y) * e - Math.sin(p * Math.PI) * Math.min(40, ms / 18);
        if (p < 1) requestAnimationFrame(move); else done();
      };
      requestAnimationFrame(move);
    });
  }
  async function scan(ms) {
    if (state !== "idle") return;
    state = "scanning";
    drag = null;
    clearTimeout(idle);
    gate.classList.remove("is-held");
    await glideTo(spot, ms);
    await wait(120);
    if (state !== "scanning") return;
    gate.classList.add("is-reading");
    screen.textContent = "Reading";
    await wait(620);
    if (state !== "scanning") return;
    gate.classList.add("is-in");
    screen.textContent = "Welcome In";
    await wait(820);
    open();
  }
  async function open() {
    if (state === "open") return;
    state = "open";
    clearTimeout(idle);
    hold = null;
    root.classList.remove("gated");        // the hero's own entrance starts now
    root.classList.add("gate-opening");
    outside.forEach((el) => { el.inert = false; });
    gate.classList.add("is-open");
    // The reel pulls the badge up and away
    const y0 = anchor.y, t0 = performance.now();
    const lift = (t) => {
      const p = clamp((t - t0) / 800, 0, 1);
      anchor.y = y0 - (H + bh + rest) * p ** 2.4;
      if (p < 1 && running) requestAnimationFrame(lift);
    };
    requestAnimationFrame(lift);
    document.getElementById("home").animate([{ scale: 1.07 }, { scale: 1 }], { duration: 1500, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
    await wait(1350);
    running = false;
    root.classList.remove("gate-opening");
    gate.remove();
    removeEventListener("resize", measure);
  }

  /* ---------- Hands: the badge has to be dragged ---------- */
  let drag = null, idle = 0;
  // If nobody drags it, the reader pulses now and then. The badge itself never
  // moves on its own: near a cursor, that looks like it's being pulled
  function hint() {
    if (state !== "idle" || hold) return;
    reader.classList.remove("is-calling");
    void reader.offsetWidth;
    reader.classList.add("is-calling");
    later(4500);
  }
  const later = (ms) => { clearTimeout(idle); idle = setTimeout(hint, ms); };
  later(4000);
  badge.addEventListener("pointerdown", (e) => {
    if (state !== "idle" || e.button !== 0) return;
    clearTimeout(idle);
    drag = { dx: e.clientX - end.x, dy: e.clientY - end.y, x: e.clientX, y: e.clientY, moved: false };
    badge.setPointerCapture(e.pointerId);
  });
  badge.addEventListener("pointermove", (e) => {
    if (!drag || state !== "idle") return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    drag.moved = true;
    gate.classList.add("is-held");
    hold = { x: e.clientX - drag.dx, y: e.clientY - drag.dy };
  });
  const drop = () => {
    if (!drag) return;
    const { moved } = drag;
    drag = null;
    gate.classList.remove("is-held");
    if (state !== "idle") return;
    if (!moved) { hint(); return; }        // a plain click only shows what to do
    // A quick flick can land on the reader before the badge catches up
    if (onReader(hold)) { scan(320); return; }
    hold = null;
    later(5000);
  };
  badge.addEventListener("pointerup", drop);
  badge.addEventListener("pointercancel", drop);
  skip.addEventListener("click", open);
  gate.addEventListener("wheel", (e) => e.preventDefault(), { passive: false });
  gate.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
  addEventListener("keydown", (e) => {
    if (state === "open") return;
    if (e.key === "Escape") open();
    else if (["PageDown", "PageUp", "End", "Home", "ArrowDown", "ArrowUp"].includes(e.key) || (e.key === " " && e.target !== skip)) e.preventDefault();
  });
  addEventListener("resize", measure);
  gate.focus({ preventScroll: true });
})();

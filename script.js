const root = document.documentElement;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const $ = (id) => document.getElementById(id);

/* ---------- Theme: light or dark, remembered, grown out of the button ---------- */
const themeBtn = $("themeBtn");
const themeColor = $("themeColor");
function applyTheme(t) {
  root.dataset.theme = t;
  themeColor.content = t === "dark" ? "#0c0d11" : "#e5e5e8";
  themeBtn.setAttribute("aria-label", t === "dark" ? "Switch to light theme" : "Switch to dark theme");
}
applyTheme(root.dataset.theme || "light");
themeBtn.addEventListener("click", () => {
  const next = root.dataset.theme === "dark" ? "light" : "dark";
  try { localStorage.setItem("theme", next); } catch {}
  if (!document.startViewTransition || reduceMotion) { applyTheme(next); return; }
  const r = themeBtn.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const t = document.startViewTransition(() => applyTheme(next));
  t.ready.then(() => {
    root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
      { duration: 700, easing: "cubic-bezier(0.77, 0, 0.175, 1)", pseudoElement: "::view-transition-new(root)" }
    );
  });
});

/* ---------- Phone menu ---------- */
const menuBtn = $("menuBtn");
const menu = $("menu");
function setMenu(open) {
  menu.hidden = !open;
  menuBtn.setAttribute("aria-expanded", String(open));
  menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
}
menuBtn.addEventListener("click", () => setMenu(menu.hidden));
menu.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
document.addEventListener("click", (e) => { if (!menu.hidden && !e.target.closest("#nav")) setMenu(false); });

/* ---------- Active section: a line slides under its link ---------- */
const navLinks = [...document.querySelectorAll(".nav__links a")];
const navLine = $("navLine");
function moveLine(link) {
  navLinks.forEach((a) => a.classList.toggle("is-active", a === link));
  navLine.classList.toggle("is-on", !!link);
  if (!link) return;
  navLine.style.setProperty("--x", `${link.offsetLeft + 12}px`);
  navLine.style.setProperty("--s", ((link.offsetWidth - 24) / 100).toFixed(3));
}
const spy = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    moveLine(navLinks.find((a) => a.hash === `#${e.target.id}`) || null);
  });
}, { rootMargin: "-45% 0px -50% 0px" });
["home", "work", "skills", "about", "experience", "education", "outside", "contact"].forEach((id) => spy.observe($(id)));

/* ---------- Reveal in short, uneven waves ---------- */
const waves = [0, 70, 160, 210, 300, 340];
const io = new IntersectionObserver((entries) => {
  let i = 0;
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.style.setProperty("--d", `${waves[i++ % waves.length]}ms`);
    e.target.classList.add("is-in");
    io.unobserve(e.target);
  });
}, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

/* ---------- Section titles type themselves out ---------- */
function setupType(h) {
  const text = h.textContent.trim();
  const ghost = document.createElement("span");
  ghost.className = "type__ghost";
  ghost.textContent = text;
  h.replaceChildren(ghost);
  if (reduceMotion) { h.classList.add("is-done"); return; }
  const live = document.createElement("span");
  live.className = "type__live";
  live.setAttribute("aria-hidden", "true");
  const typed = document.createElement("span");
  const caret = document.createElement("span");
  caret.className = "type__caret";
  live.append(typed, caret);
  h.append(live);
  h._type = { text, typed, caret };
}
function runType(h) {
  const { text, typed, caret } = h._type;
  const step = clamp(950 / text.length, 30, 75);
  let i = 0;
  (function next() {
    typed.textContent = text.slice(0, ++i);
    if (i < text.length) {
      const ch = text[i - 1];
      setTimeout(next, step * (ch === " " ? 1.8 : 0.6 + Math.random() * 0.8));
    } else {
      setTimeout(() => caret.classList.add("is-gone"), 2600);
    }
  })();
}
const typeIO = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    typeIO.unobserve(e.target);
    runType(e.target);
  });
}, { threshold: 0.9, rootMargin: "0px 0px -8% 0px" });
document.querySelectorAll(".type").forEach((h) => {
  setupType(h);
  if (h._type) typeIO.observe(h);
});

/* ---------- Hero: the name drifts behind the photo, faster as you scroll ---------- */
const track = $("marquee");
const heroPhoto = $("heroPhoto");
const hero = $("home");
let mx = 0;
let dir = -1;
let boost = 0;
let unit = 0;
let lastY = scrollY;
let lastT = 0;
let heroVisible = true;
let pace = 1;                // the drift eases down while someone plays the name
let slow = false;
// Each letter becomes its own element, so it can move and sing by itself
[...track.children].forEach((copy) => {
  const word = document.createElement("b");
  word.style.font = "inherit";
  [...copy.textContent].forEach((ch) => {
    if (ch === " ") { word.append("\u00a0"); return; }
    const l = document.createElement("i");
    l.className = "nl";
    l.textContent = ch;
    word.append(l);
  });
  copy.replaceChildren(word);
  [...word.children].forEach((l, i) => { l.dataset.i = i; });
});
function measureMarquee() { unit = track.children[0].getBoundingClientRect().width; }
function marquee(t) {
  const dt = lastT ? Math.min((t - lastT) / 1000, 0.05) : 0;
  lastT = t;
  pace += ((slow ? 0.18 : 1) - pace) * Math.min(dt * 5, 1);
  mx += dir * (46 * pace + boost) * dt;
  if (mx <= -unit) mx += unit;
  if (mx > 0) mx -= unit;
  track.style.transform = `translate3d(${mx.toFixed(2)}px, 0, 0)`;
  boost *= 0.94;
  if (heroVisible) requestAnimationFrame(marquee);
  else lastT = 0;
}
if (!reduceMotion) {
  measureMarquee();
  requestAnimationFrame(marquee);
}
// Browsers that can tie animations to scrolling run the hero and timeline
// motion on the GPU (see .sda in styles.css); the script only does it elsewhere
const sda = !reduceMotion && !!window.CSS?.supports?.("animation-timeline: scroll()");
document.documentElement.classList.toggle("sda", sda);
function updateHero(y) {
  const was = heroVisible;
  heroVisible = y < innerHeight;
  if (heroVisible !== was) { hero.classList.toggle("is-covered", !heroVisible); if (!heroVisible) hushChoir(); }
  if (heroVisible && !was && !reduceMotion) requestAnimationFrame(marquee);
  if (!heroVisible) return;
  if (sda) return;
  // As the sheet covers it, the hero sinks back a little
  const p = clamp(y / innerHeight, 0, 1);
  hero.style.opacity = (1 - p * 0.45).toFixed(3);
  if (reduceMotion) return;
  hero.style.transform = p ? `scale(${(1 - p * 0.05).toFixed(4)})` : "";
  heroPhoto.style.transform = `translateX(var(--photo-x)) translateY(${(y * 0.1).toFixed(1)}px)`;
}

/* ---------- Hero: the name sings ----------
   Every letter is a voice. Nothing plays until someone presses a letter or
   the button. Voices are made here, from a buzz shaped into vowels the way a
   mouth shapes them, so there are no sound files to download. */
const singBtn = $("singBtn");
const AudioCtx = window.AudioContext || window.webkitAudioContext;
const VOWELS = {            // the resonances that make a vowel, and how strong each is
  ah: [[760, 1], [1180, 0.55], [2750, 0.16]],
  eh: [[560, 1], [1750, 0.4], [2500, 0.16]],
  ee: [[330, 1], [2150, 0.3], [2950, 0.14]],
  oo: [[380, 1], [820, 0.35], [2600, 0.05]],
};
const vowelOf = (ch) => ({ A: "ah", E: "eh", I: "ee" })[ch.toUpperCase()] || "oo";
// Left to right the name climbs a G major pentatonic scale, so any run sounds good
const noteHz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const letterMidi = (i) => 43 + 12 * Math.floor(i / 5) + [0, 2, 4, 7, 9][i % 5];
let audio = null;           // { ctx, out }
const voices = new Set();
function openAudio() {
  if (!audio) {
    const ctx = new AudioCtx();
    const out = ctx.createGain();
    out.gain.value = 0.85;
    const squash = ctx.createDynamicsCompressor();
    // A small hall: two seconds of fading noise
    const hall = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 2);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let k = 0; k < len; k++) d[k] = (Math.random() * 2 - 1) * (1 - k / len) ** 3.2;
    }
    hall.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.32;
    out.connect(squash);
    out.connect(hall).connect(wet).connect(squash);
    squash.connect(ctx.destination);
    audio = { ctx, out };
  }
  if (audio.ctx.state !== "running") audio.ctx.resume();
  return audio;
}
// Starts a voice and returns a function that lets it fade out
function voice(midi, vowel, level = 0.3, at = 0) {
  const { ctx, out } = openAudio();
  if (voices.size > 24) return () => {};
  const t = ctx.currentTime + at;
  const hz = noteHz(midi);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(level, t + 0.07);
  env.gain.setTargetAtTime(level * 0.8, t + 0.07, 0.3);
  env.connect(out);
  const throat = ctx.createGain();
  VOWELS[vowel].forEach(([f, g]) => {
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = Math.max(f, hz);      // high notes lift the vowel, as singers do
    band.Q.value = 5;
    const amp = ctx.createGain();
    amp.gain.value = g;
    throat.connect(band).connect(amp).connect(env);
  });
  const body = ctx.createBiquadFilter();          // warmth under the vowel
  body.type = "lowpass";
  body.frequency.value = hz * 1.6;
  const bodyAmp = ctx.createGain();
  bodyAmp.gain.value = 0.3;
  throat.connect(body).connect(bodyAmp).connect(env);
  const sway = ctx.createOscillator();
  const depth = ctx.createGain();
  sway.frequency.value = 5 + Math.random() * 0.8;
  depth.gain.setValueAtTime(0, t);
  depth.gain.linearRampToValueAtTime(14, t + 0.7);
  sway.connect(depth);
  const cords = [-7, 6].map((cents) => {
    const o = ctx.createOscillator();
    o.type = "sawtooth";
    o.frequency.value = hz;
    o.detune.value = cents;
    depth.connect(o.detune);
    o.connect(throat);
    o.start(t);
    return o;
  });
  sway.start(t);
  let done = false;
  const release = (after = 0) => {
    if (done) return;
    done = true;
    const end = Math.max(ctx.currentTime + after, t + 0.05);
    env.gain.cancelScheduledValues(end);
    env.gain.setTargetAtTime(0, end, 0.12);
    [...cords, sway].forEach((o) => o.stop(end + 0.9));
  };
  const hush = () => { done = true; env.gain.cancelScheduledValues(0); env.gain.setTargetAtTime(0, ctx.currentTime, 0.05); [...cords, sway].forEach((o) => { try { o.stop(ctx.currentTime + 0.4); } catch {} }); };
  voices.add(hush);
  cords[0].onended = () => { voices.delete(hush); env.disconnect(); };
  return release;
}

let song = [];               // timers of the song that's playing
let held = null;             // the letter under a pressed pointer
function light(l, ms) {
  l.classList.add("is-singing");
  if (ms) { clearTimeout(l.off); l.off = setTimeout(() => l.classList.remove("is-singing"), ms); }
}
function endSong(label = "Sing It Again") {
  song.forEach(clearTimeout);
  song = [];
  slow = Boolean(held);
  singBtn.setAttribute("aria-pressed", "false");
  singBtn.textContent = label;
}
function hushChoir() {
  letGo();
  if (song.length) endSong();
  voices.forEach((h) => h());
  track.querySelectorAll(".is-singing").forEach((l) => l.classList.remove("is-singing"));
}
// Letters on screen, left to right, leaving out the ones behind the photo's head
function choirNow() {
  const head = heroPhoto.getBoundingClientRect();
  const from = head.left + head.width * 0.25, to = head.left + head.width * 0.6;
  return [...track.querySelectorAll(".nl")].filter((l) => {
    const r = l.getBoundingClientRect(), x = r.left + r.width / 2;
    return x > r.width * 0.3 && x < innerWidth - r.width * 0.3 && (x < from || x > to);
  });
}
const BEAT = 600;
const SONG = [               // [bass, three held voices, tune as [beat, note, length]]
  [43, [59, 62, 67], [[0, 71, 1], [1, 74, 1], [2, 79, 2]]],
  [40, [59, 64, 67], [[0, 79, 1.5], [1.5, 76, 0.5], [2, 71, 2]]],
  [48, [60, 64, 67], [[0, 76, 1], [1, 79, 1], [2, 76, 1], [3, 74, 1]]],
  [50, [57, 62, 66], [[0, 74, 1], [1, 78, 1], [2, 81, 2]]],
  [43, [59, 62, 67], [[0, 79, 5]]],
];
function playSong() {
  openAudio();
  slow = true;
  singBtn.setAttribute("aria-pressed", "true");
  singBtn.textContent = "Stop Singing";
  // One singer for each part, spread across the screen: bass on the left, tune on the right
  const sing = (when, midi, beats, seat, vowel, level) => song.push(setTimeout(() => {
    const ls = choirNow();
    const l = ls[Math.min(ls.length - 1, Math.floor(seat * ls.length))];
    voice(midi, vowel, level)(beats * BEAT / 1000 - 0.08);
    if (l) light(l, beats * BEAT - 90);
  }, when));
  SONG.forEach(([bass, chord, tune], bar) => {
    const at = bar * 4 * BEAT, last = bar === SONG.length - 1;
    (last ? [[0, 5]] : [[0, 1.4], [1.5, 0.45], [2, 1.9]]).forEach(([b, len]) => sing(at + b * BEAT, bass, len, 0, "oo", 0.42));
    chord.forEach((n, k) => sing(at + k * 90, n, last ? 5 : 3.8, 0.25 + k * 0.2, "ah", 0.15));
    tune.forEach(([b, n, len], k) => sing(at + b * BEAT, n, len, 0.82 + (k % 2) * 0.17, k % 2 ? "eh" : "ah", 0.2));
  });
  song.push(setTimeout(() => endSong(), (SONG.length - 1) * 4 * BEAT + 5.5 * BEAT));
}
function press(l) {
  if (held && held.l === l) return;
  letGo();
  if (!l) return;
  held = { l, release: voice(letterMidi(Number(l.dataset.i)), vowelOf(l.textContent), 0.32) };
  slow = true;
  clearTimeout(l.off);
  light(l);
}
function letGo() {
  if (!held) return;
  held.release(0.1);
  const { l } = held;
  held = null;
  slow = song.length > 0;
  light(l, 160);
}
if (AudioCtx) {
  singBtn.hidden = false;
  singBtn.addEventListener("click", () => { if (song.length) hushChoir(); else playSong(); });
  track.addEventListener("pointerdown", (e) => {
    const l = e.target.closest(".nl");
    if (!l || e.button !== 0) return;
    if (e.target.hasPointerCapture?.(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
    press(l);
  });
  // Slide across the name to run up and down the scale
  addEventListener("pointermove", (e) => {
    if (held) { const l = document.elementFromPoint(e.clientX, e.clientY)?.closest(".nl"); if (l) press(l); }
  }, { passive: true });
  addEventListener("pointerup", letGo);
  addEventListener("pointercancel", letGo);
  addEventListener("blur", letGo);
  document.addEventListener("visibilitychange", () => { if (document.hidden) hushChoir(); });
}

/* ---------- Work gallery: a 3D carousel ---------- */
const stage = $("flowStage");
const slides = [...stage.children];
const projects = [...document.querySelectorAll(".project")];
const flowNow = $("flowNow");
const N = slides.length;
let current = 0;
function layoutFlow() {
  const sw = slides[0].offsetWidth;
  const gap = sw * (innerWidth < 640 ? 0.66 : 0.52);
  slides.forEach((s, i) => {
    let d = i - current;
    if (d > N / 2) d -= N;
    if (d < -N / 2) d += N;
    const a = Math.abs(d);
    const prev = s.dataset.d === undefined ? d : Number(s.dataset.d);
    s.dataset.d = d;
    // A slide wrapping from one end to the other jumps instead of flying across
    const jump = Math.abs(prev - d) > 2;
    if (jump) s.style.transition = "none";
    s.style.transform = `translateX(-50%) translateX(${d * gap}px) translateZ(${-a * 160}px) rotateY(${-Math.sign(d) * 34}deg)`;
    s.style.opacity = a > 2 ? 0 : 1;
    s.style.setProperty("--dim", [0, 0.58, 0.84][Math.min(a, 2)]);
    s.style.zIndex = 10 - a;
    s.classList.toggle("is-active", d === 0);
    if (jump) { s.offsetWidth; s.style.transition = ""; }
  });
  projects.forEach((p, i) => {
    const on = i === current;
    p.classList.toggle("is-active", on);
    p.inert = !on;
  });
  flowNow.textContent = current + 1;
}
function go(i) { current = (i + N) % N; layoutFlow(); }
$("flowPrev").addEventListener("click", () => go(current - 1));
$("flowNext").addEventListener("click", () => go(current + 1));
$("work").addEventListener("keydown", (e) => {
  if (e.target.closest("input, textarea")) return;
  if (e.key === "ArrowLeft") { e.preventDefault(); go(current - 1); }
  if (e.key === "ArrowRight") { e.preventDefault(); go(current + 1); }
});
let downX = null;
stage.addEventListener("pointerdown", (e) => { downX = e.clientX; });
stage.addEventListener("pointerup", (e) => {
  if (downX === null) return;
  const dx = e.clientX - downX;
  downX = null;
  if (Math.abs(dx) > 40) { go(current + (dx < 0 ? 1 : -1)); return; }
  const slide = e.target.closest(".flow__slide");
  if (slide && !slide.classList.contains("is-active")) go(slides.indexOf(slide));
});
stage.addEventListener("pointercancel", () => { downX = null; });
layoutFlow();

/* ---------- About: a deck of cards you can toss ---------- */
const deck = $("deck");
const deckCards = [...deck.children];
const slots = [
  { x: 0, y: 0, r: -3 }, { x: 16, y: 10, r: 5 }, { x: -14, y: 16, r: -9 },
  { x: 12, y: 24, r: 11 }, { x: -8, y: 30, r: -14 },
];
let order = deckCards.map((_, i) => i);
let tossing = false;
function placeDeck() {
  order.forEach((ci, pos) => {
    const c = deckCards[ci];
    const s = slots[pos];
    c.style.setProperty("--x", `${s.x}px`);
    c.style.setProperty("--y", `${s.y}px`);
    c.style.setProperty("--r", `${s.r}deg`);
    c.style.zIndex = deckCards.length - pos;
    c.classList.toggle("is-top", pos === 0);
  });
}
function toss(side = 1) {
  if (tossing) return;
  const top = deckCards[order[0]];
  if (reduceMotion) { order.push(order.shift()); placeDeck(); return; }
  tossing = true;
  top.style.setProperty("--x", `${side * 340}px`);
  top.style.setProperty("--y", "-30px");
  top.style.setProperty("--r", `${side * 22}deg`);
  setTimeout(() => { order.push(order.shift()); placeDeck(); tossing = false; }, 260);
}
let drag = null;
deck.addEventListener("pointerdown", (e) => {
  const card = e.target.closest(".deck__card");
  if (!card || card !== deckCards[order[0]] || tossing || e.button !== 0) return;
  drag = { card, x: e.clientX, y: e.clientY, dx: 0, moved: false };
  card.setPointerCapture(e.pointerId);
});
deck.addEventListener("pointermove", (e) => {
  if (!drag) return;
  drag.dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(drag.dx, dy) < 5) return;
  drag.moved = true;
  drag.card.classList.add("is-dragging");
  drag.card.style.setProperty("--x", `${drag.dx}px`);
  drag.card.style.setProperty("--y", `${dy * 0.4}px`);
  drag.card.style.setProperty("--r", `${-3 + drag.dx / 14}deg`);
});
function endDeckDrag() {
  if (!drag) return;
  const { card, dx, moved } = drag;
  drag = null;
  card.classList.remove("is-dragging");
  if (!moved) toss(1);
  else if (Math.abs(dx) > 70) toss(Math.sign(dx));
  else placeDeck();
}
deck.addEventListener("pointerup", endDeckDrag);
deck.addEventListener("pointercancel", endDeckDrag);
$("deckNext").addEventListener("click", () => toss(1));
placeDeck();

/* ---------- Experience: big year cross-fades, a line fills as you read ---------- */
const yearBox = document.querySelector(".exp__year");
function showYear(y) {
  const spans = [...yearBox.children];
  const cur = spans.pop();
  spans.forEach((s) => s.remove()); // drop a year still fading out
  if (cur.textContent === y) { cur.classList.remove("is-hidden"); return; }
  const next = document.createElement("span");
  next.className = "is-hidden";
  next.textContent = y;
  yearBox.append(next);
  next.getBoundingClientRect(); // start from transparent
  next.classList.remove("is-hidden");
  cur.classList.add("is-hidden");
  setTimeout(() => cur.remove(), 500);
}
const jobs = [...document.querySelectorAll(".job")];
const expTrack = $("expList");
const expProgress = $("expProgress");
let shownYear = yearBox.textContent.trim();
// Everything the scroll handler needs is measured once (and again whenever
// the page's size changes), so scrolling itself never forces a layout
let expM = null;
let lastP = null;
let lastTy = null;
function measureExp() {
  const dots = jobs.map((j) => j.offsetTop + 15); // centre of each job's dot, inside the track
  const first = dots[0];
  const last = dots[dots.length - 1];
  expM = { top: expTrack.getBoundingClientRect().top + scrollY, h: expTrack.offsetHeight, dots, first, last, yearH: yearBox.offsetHeight };
  // On the grid, so both the track's line and the year beside it can read them
  const grid = expTrack.parentElement;
  grid.style.setProperty("--line-top", `${first}px`);
  grid.style.setProperty("--line-h", `${last - first}px`);
  grid.style.setProperty("--year-h", `${expM.yearH}px`);
  lastP = lastTy = null;
  updateExp();
}
function updateExp() {
  if (!expM) return;
  const top = expM.top - scrollY;
  if (top + expM.h < -innerHeight || top > innerHeight * 2) return;
  const { dots, first, last } = expM;
  const tip = clamp(innerHeight * 0.5 - top, first, last);
  const p = ((tip - first) / (last - first)).toFixed(4);
  if (!sda && p !== lastP) { lastP = p; expProgress.style.transform = `scaleY(${p})`; }
  let at = 0;
  jobs.forEach((j, i) => {
    const past = dots[i] <= tip + 0.5;
    if (j.classList.contains("is-past") !== past) j.classList.toggle("is-past", past);
    if (past) at = i;
  });
  const year = jobs[at].dataset.year;
  if (year !== shownYear) { shownYear = year; showYear(shownYear); }
  const ty = `translateY(${(tip - expM.yearH / 2).toFixed(1)}px)`;
  if (!sda && ty !== lastTy) { lastTy = ty; yearBox.style.transform = ty; }
}
new ResizeObserver(() => measureExp()).observe(document.body);

/* ---------- Education: the time where each school is ---------- */
const clocks = [...document.querySelectorAll("time[data-tz]")];
const eduApart = $("eduApart");
// Minutes a time zone is ahead of UTC right now (follows daylight saving)
function tzOffset(tz, d) {
  const p = {};
  new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" })
    .formatToParts(d).forEach((x) => { p[x.type] = Number(x.value); });
  return (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(d / 60000) * 60000) / 60000;
}
function tick() {
  const now = new Date();
  clocks.forEach((c) => {
    const tz = c.dataset.tz;
    c.textContent = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).format(now);
    const h = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: tz }).format(now));
    c.parentElement.dataset.sky = h >= 6 && h < 18 ? "day" : "night";
  });
  if (eduApart && clocks.length === 2) {
    eduApart.textContent = Math.round(Math.abs(tzOffset(clocks[1].dataset.tz, now) - tzOffset(clocks[0].dataset.tz, now)) / 60);
  }
}
tick();
setInterval(tick, 20000);

/* ---------- Education: a school's card opens its details ---------- */
const campus = $("campus");
const campusBody = $("campusBody");
const campusCard = campus.querySelector(".campus__card");
let campusFrom = null;       // the card that opened it, for the way back
function lockPage(on) {
  const root = document.documentElement;
  if (on) { root.style.paddingRight = `${innerWidth - root.clientWidth}px`; root.classList.add("is-modal"); }
  else { root.classList.remove("is-modal"); root.style.paddingRight = ""; }
}
function flip(card, to) {
  // Grow from (or shrink back to) the card that was clicked
  if (reduceMotion || !card) return Promise.resolve();
  const a = card.getBoundingClientRect(), b = campusCard.getBoundingClientRect();
  const from = `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width})`;
  const open = to === "open";
  const anim = campusCard.animate(
    open ? [{ transform: from, opacity: 0 }, { transform: "none", opacity: 1 }]
         : [{ transform: "none", opacity: 1 }, { transform: from, opacity: 0 }],
    { duration: open ? 480 : 300, easing: "cubic-bezier(0.23, 1, 0.32, 1)", fill: open ? "none" : "forwards" });
  return anim.finished.catch(() => {});
}
function openSchool(btn) {
  if (campus.open) return;
  campusFrom = btn;
  campusBody.replaceChildren($(`detail-${btn.dataset.school}`).content.cloneNode(true));
  campusBody.scrollTop = 0;
  campusCard.getAnimations().forEach((x) => x.cancel());
  lockPage(true);
  campus.showModal();
  requestAnimationFrame(() => campus.classList.add("is-open"));
  flip(btn.closest(".school"), "open");
}
let closing = false;
async function closeSchool() {
  if (!campus.open || closing) return;
  closing = true;
  campus.classList.remove("is-open");
  await flip(campusFrom && campusFrom.closest(".school"), "close");
  if (campus.open) campus.close();
  closing = false;
}
// Runs however it closed (button, backdrop, Esc): tidy up and hand focus back
campus.addEventListener("close", () => {
  campus.classList.remove("is-open");
  campusCard.getAnimations().forEach((x) => x.cancel());
  lockPage(false);
  if (campusFrom) campusFrom.focus({ preventScroll: true });
});
document.querySelectorAll(".school__open").forEach((b) => {
  b.addEventListener("click", () => openSchool(b));
  // Start fetching the photo as soon as someone shows interest
  const warm = () => { const i = new Image(); i.src = $(`detail-${b.dataset.school}`).content.querySelector(".campus__img").getAttribute("src"); };
  b.addEventListener("pointerenter", warm, { once: true });
  b.addEventListener("focus", warm, { once: true });
});
$("campusClose").addEventListener("click", closeSchool);
campus.addEventListener("click", (e) => { if (e.target === campus) closeSchool(); });
campus.addEventListener("cancel", (e) => { e.preventDefault(); closeSchool(); });

/* ---------- Contact: copy email, message window ---------- */
const toastEl = $("toast");
let toastTimer;
function toast(text) {
  toastEl.textContent = text;
  toastEl.classList.add("is-on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("is-on"), 2000);
}
$("copyEmail").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText("sdventan@gmail.com"); toast("Email copied"); }
  catch { location.href = "mailto:sdventan@gmail.com"; }
});

const msg = $("msg");
const msgOpen = $("msgOpen");
const msgMin = $("msgMin");
const msgForm = $("msgForm");
function setMinimized(min) {
  msg.classList.toggle("is-min", min);
  msgMin.setAttribute("aria-expanded", String(!min));
  msgMin.setAttribute("aria-label", min ? "Expand" : "Minimize");
}
function openMsg() {
  msg.hidden = false;
  setMinimized(false);
  msgOpen.setAttribute("aria-expanded", "true");
  msgForm.elements.name.focus({ preventScroll: true });
}
function closeMsg() {
  msg.hidden = true;
  msgOpen.setAttribute("aria-expanded", "false");
  msgOpen.focus({ preventScroll: true });
}
msgOpen.addEventListener("click", openMsg);
$("msgClose").addEventListener("click", closeMsg);
msgMin.addEventListener("click", () => setMinimized(!msg.classList.contains("is-min")));
msg.querySelector(".msg__title").addEventListener("click", () => setMinimized(false));
msgForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const f = new FormData(msgForm);
  const name = String(f.get("name")).trim();
  const subject = `Hello from ${name}`;
  const body = `${String(f.get("message")).trim()}\n\n${name}\n${String(f.get("email")).trim()}`;
  location.href = `mailto:sdventan@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (!menu.hidden) { setMenu(false); menuBtn.focus(); }
  else if (!msg.hidden && msg.contains(document.activeElement)) closeMsg();
});

/* ---------- Scroll loop ---------- */
let ticking = false;
function onScroll() {
  const y = scrollY;
  if (!reduceMotion) {
    const dy = y - lastY;
    if (dy) { dir = dy > 0 ? -1 : 1; boost = Math.min(boost + Math.abs(dy) * 5, 1100); }
  }
  updateHero(y);
  lastY = y;
  updateExp();
  ticking = false;
}
addEventListener("scroll", () => {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(onScroll);
}, { passive: true });
addEventListener("resize", () => {
  if (!reduceMotion) measureMarquee();
  layoutFlow();
  moveLine(navLinks.find((a) => a.classList.contains("is-active")) || null);
  measureExp();
});
document.fonts?.ready.then(() => { if (!reduceMotion) measureMarquee(); measureExp(); });
updateHero(scrollY);

/* ---------- More public repos on GitHub that aren't featured ---------- */
(async () => {
  const featured = new Set(["sdventan.github.io", "genomic-gnn-thesis", "aim-ds-cases", "backyardlive-ticketing-system", "vclub-inventory-system", "phone-case-lab"]);
  try {
    const res = await fetch("https://api.github.com/users/sdventan/repos?sort=pushed&per_page=30");
    if (!res.ok) return;
    const repos = (await res.json()).filter((r) => !r.fork && !featured.has(r.name)).slice(0, 4);
    if (!repos.length) return;
    const list = $("repoList");
    repos.forEach((r) => {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = r.html_url; a.target = "_blank"; a.rel = "noopener";
      const name = document.createElement("span"); name.className = "more__name"; name.textContent = r.name;
      const desc = document.createElement("span"); desc.className = "more__desc"; desc.textContent = r.description || "";
      const lang = document.createElement("span"); lang.className = "more__lang"; lang.textContent = r.language || "";
      a.append(name, desc, lang); li.append(a); list.append(li);
    });
    $("moreRepos").hidden = false;
  } catch {}
})();

$("copyYear").textContent = new Date().getFullYear();

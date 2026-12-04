const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* Nav: solid after scrolling, dark over the experience section */
const nav = document.getElementById("nav");
const expSection = document.getElementById("experience");
function updateNav() {
  nav.classList.toggle("is-scrolled", scrollY > 20);
  const r = expSection.getBoundingClientRect();
  nav.classList.toggle("is-dark", r.top <= 68 && r.bottom > 68);
}

/* Active nav link */
const navLinks = [...document.querySelectorAll(".nav__links a")];
const spy = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) navLinks.forEach((a) => a.classList.toggle("is-active", a.hash === `#${e.target.id}`));
  });
}, { rootMargin: "-45% 0px -50% 0px" });
["work", "experience", "education", "contact"].forEach((id) => spy.observe(document.getElementById(id)));

/* Reveal in short, uneven waves */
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

/* Rotating role */
const roleEl = document.getElementById("role");
const roles = ["data analyst", "full-stack developer", "systems builder"];
let roleIndex = 0;
setInterval(() => {
  if (document.hidden) return;
  roleIndex = (roleIndex + 1) % roles.length;
  if (reduceMotion) { roleEl.textContent = roles[roleIndex]; return; }
  roleEl.classList.add("is-out");
  setTimeout(() => {
    roleEl.textContent = roles[roleIndex];
    roleEl.classList.remove("is-out");
    roleEl.classList.add("is-in");
    roleEl.offsetHeight; // apply the start position before animating in
    roleEl.classList.remove("is-in");
  }, 380);
}, 2800);

/* Hanging badge: a damped pendulum you can drag, nudged by scrolling */
const lanyard = document.getElementById("lanyard");
const badge = document.getElementById("badge");
const frontBtn = document.getElementById("badgeFront");
const backFace = document.getElementById("badgeBack");
const backBtn = document.getElementById("badgeBackBtn");
const frontFace = badge.querySelector(".badge__front");

let angle = reduceMotion ? 0 : 0.28; // swings in on load
let velocity = 0;
let dragging = false;
let moved = false;
let startX = 0;
let lastAngle = 0;
let running = false;

function pivot() {
  const r = lanyard.parentElement.getBoundingClientRect();
  const lift = parseFloat(getComputedStyle(lanyard).getPropertyValue("--lift")) || 0;
  return { x: r.left + r.width / 2, y: r.top - lift };
}
function render() { lanyard.style.transform = `rotate(${angle}rad)`; }
function step() {
  if (!dragging) {
    velocity += -0.022 * angle - 0.045 * velocity;
    angle += velocity;
  }
  render();
  if (dragging || Math.abs(angle) > 0.0005 || Math.abs(velocity) > 0.0005) requestAnimationFrame(step);
  else { angle = 0; velocity = 0; render(); running = false; }
}
function kick() { if (!running && !reduceMotion) { running = true; requestAnimationFrame(step); } }

function setFlipped(flipped) {
  badge.classList.toggle("is-flipped", flipped);
  backFace.inert = !flipped;
  frontFace.inert = flipped;
  (flipped ? backBtn : frontBtn).focus({ preventScroll: true });
}

lanyard.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || e.target.closest("a, .badge__back-btn")) return;
  dragging = true; moved = false; startX = e.clientX; lastAngle = angle;
  lanyard.setPointerCapture(e.pointerId);
  lanyard.classList.add("is-dragging");
  kick();
});
lanyard.addEventListener("pointermove", (e) => {
  if (!dragging) return;
  if (Math.abs(e.clientX - startX) > 5) moved = true;
  if (!moved || reduceMotion) return;
  const p = pivot();
  const target = clamp(Math.atan2(p.x - e.clientX, e.clientY - p.y), -1.1, 1.1);
  velocity = target - lastAngle;
  angle = lastAngle = target;
});
function endDrag(e) {
  if (!dragging) return;
  dragging = false;
  lanyard.classList.remove("is-dragging");
  if (!moved && e.type === "pointerup" && !badge.classList.contains("is-flipped")) setFlipped(true);
  velocity = clamp(velocity, -0.12, 0.12);
  kick();
}
lanyard.addEventListener("pointerup", endDrag);
lanyard.addEventListener("pointercancel", endDrag);
frontBtn.addEventListener("click", (e) => { if (e.detail === 0) setFlipped(true); }); // keyboard
backBtn.addEventListener("click", () => { setFlipped(false); if (!reduceMotion) { velocity += 0.03; kick(); } });
frontFace.inert = false;

/* Work cards stack: earlier cards ease back as the next one slides over */
const cards = [...document.querySelectorAll(".work")];
function updateStack() {
  if (reduceMotion) return;
  cards.forEach((card, i) => {
    const next = cards[i + 1];
    if (!next || getComputedStyle(next).position !== "sticky") return;
    const top = parseFloat(getComputedStyle(next).top) || 0;
    const progress = clamp(1 - (next.getBoundingClientRect().top - top) / card.offsetHeight, 0, 1);
    card.style.transform = `scale(${1 - progress * 0.06})`;
  });
}

/* Experience: the big year follows the entry you're reading */
const yearEl = document.getElementById("year");
const yearIO = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    const y = e.target.dataset.year;
    if (yearEl.textContent === y) return;
    const down = Number(y) < Number(yearEl.textContent);
    yearEl.textContent = y;
    if (!reduceMotion) {
      yearEl.animate(
        [{ transform: `translateY(${down ? 60 : -60}%)`, opacity: 0 }, { transform: "none", opacity: 1 }],
        { duration: 520, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
      );
    }
  });
}, { rootMargin: "-40% 0px -55% 0px" });
document.querySelectorAll(".job[data-year]").forEach((el) => yearIO.observe(el));

/* Scroll loop */
let lastY = scrollY;
let ticking = false;
addEventListener("scroll", () => {
  const dy = scrollY - lastY;
  lastY = scrollY;
  if (!reduceMotion && scrollY < innerHeight && !dragging) {
    velocity += clamp(dy * 0.0006, -0.02, 0.02);
    kick();
  }
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => { updateNav(); updateStack(); ticking = false; });
}, { passive: true });
addEventListener("resize", updateStack);
updateNav();
updateStack();
kick();

/* More public repos on GitHub that aren't already featured */
(async () => {
  const featured = new Set(["sdventan.github.io", "genomic-gnn-thesis", "aim-ds-cases", "backyardlive-ticketing-system"]);
  try {
    const res = await fetch("https://api.github.com/users/sdventan/repos?sort=pushed&per_page=30");
    if (!res.ok) return;
    const repos = (await res.json()).filter((r) => !r.fork && !featured.has(r.name)).slice(0, 4);
    if (!repos.length) return;
    const list = document.getElementById("repoList");
    repos.forEach((r) => {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = r.html_url; a.target = "_blank"; a.rel = "noopener";
      const name = document.createElement("span"); name.className = "more__name"; name.textContent = r.name;
      const desc = document.createElement("span"); desc.className = "more__desc"; desc.textContent = r.description || "";
      const lang = document.createElement("span"); lang.className = "more__lang"; lang.textContent = r.language || "";
      a.append(name, desc, lang); li.append(a); list.append(li);
    });
    document.getElementById("moreRepos").hidden = false;
  } catch {}
})();

document.getElementById("copyYear").textContent = new Date().getFullYear();

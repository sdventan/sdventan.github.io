// Theme toggle
const root = document.documentElement;
document.getElementById("themeToggle").addEventListener("click", () => {
  const next = root.dataset.theme === "dark" ? "light" : "dark";
  root.dataset.theme = next;
  localStorage.setItem("theme", next);
});

// Nav background on scroll
const nav = document.getElementById("nav");
const onScroll = () => nav.classList.toggle("is-scrolled", window.scrollY > 20);
onScroll();
window.addEventListener("scroll", onScroll, { passive: true });

// Reveal on scroll
const io = new IntersectionObserver(
  (entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
  }),
  { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
);
document.querySelectorAll(".reveal").forEach((el, i) => {
  el.style.transitionDelay = `${Math.min(i % 6, 5) * 60}ms`;
  io.observe(el);
});

// Active nav link
const links = [...document.querySelectorAll(".nav__links a")];
const spy = new IntersectionObserver(
  (entries) => entries.forEach((e) => {
    if (e.isIntersecting) links.forEach((a) => a.classList.toggle("is-active", a.getAttribute("href") === `#${e.target.id}`));
  }),
  { rootMargin: "-45% 0px -50% 0px" }
);
document.querySelectorAll("main section[id]").forEach((s) => spy.observe(s));

// Year
document.getElementById("year").textContent = new Date().getFullYear();

// Latest public GitHub repos
(async () => {
  const list = document.getElementById("repoList");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  try {
    const res = await fetch("https://api.github.com/users/sdventan/repos?sort=pushed&per_page=12");
    if (!res.ok) throw new Error(res.status);
    const repos = (await res.json()).filter((r) => !r.fork && r.name !== "sdventan.github.io").slice(0, 3);
    if (!repos.length) throw new Error("none");
    list.innerHTML = repos.map((r) => `
      <li class="repo">
        <a href="${esc(r.html_url)}" target="_blank" rel="noopener">
          <span class="repo__name">${esc(r.name)}</span>
          <span class="repo__desc">${esc(r.description || "No description yet.")}</span>
          <span class="repo__meta">
            ${r.language ? `<span class="repo__lang">${esc(r.language)}</span>` : ""}
            <span>Updated ${new Date(r.pushed_at).toLocaleDateString(undefined, { month: "short", year: "numeric" })}</span>
          </span>
        </a>
      </li>`).join("");
  } catch {
    list.closest(".repos").remove();
  }
})();

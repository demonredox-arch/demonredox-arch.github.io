{
const all = (q) => [...document.querySelectorAll(q)];
const calm = document.documentElement.classList.contains("calm");

// Buttons that turn the animations on or off, and remember the choice.
for (const b of all(".motion")) {
  if (b.closest("footer")) b.textContent = calm ? "Turn animations on" : "Turn animations off";
  b.addEventListener("click", () => {
    try { localStorage.setItem("motion", calm ? "on" : "off"); } catch {}
    const root = document.documentElement;
    if (calm) scrollTo(0, 0);
    try { if (localStorage.getItem("motion")) return location.reload(); } catch {}
    root.classList.toggle("calm"); root.classList.toggle("moving");
  });
}

// Slide each piece in. Neighbours follow each other.
for (const el of all(".in")) {
  const row = [...el.parentElement.children].filter((c) => c.classList.contains("in"));
  el.style.setProperty("--d", row.indexOf(el) * .12 + "s");
}
const count = (dd) => {
  const to = +dd.dataset.to, t0 = performance.now();
  const tick = (t) => { const k = Math.min(1, (t - t0) / 1100); dd.textContent = Math.round(to * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
};
const seen = new IntersectionObserver((list) => {
  for (const e of list) {
    const parts = e.target.matches(".in") ? [e.target] : e.target.querySelectorAll(".in");
    if (!e.isIntersecting) { // below the screen again: play it next time
      if (e.boundingClientRect.top > innerHeight) parts.forEach((el) => el.classList.remove("on"));
      continue;
    }
    for (const el of parts) {
      if (el.classList.contains("on")) continue;
      el.classList.add("on");
      const dd = el.querySelector("[data-to]"); if (dd && !calm) count(dd);
    }
  }
}, { threshold: .01, rootMargin: "120px 160px -4% 160px" });
// Boxes that clip their contents are watched as a whole.
new Set(all(".in").map((el) => el.closest(".panels, .show") || el)).forEach((el) => seen.observe(el));

// The tool names loop, so they need a second copy.
if (!calm) { const ul = document.querySelector(".belt ul"), copy = ul.cloneNode(true); copy.setAttribute("aria-hidden", "true"); ul.after(copy); }

// The machine follows the mouse and opens up as you scroll away.
const hero = document.querySelector(".hero"), box = document.querySelector(".layers");
let want = [0, 0, 0], now = [0, 0, 0], run = 0;
const draw = () => {
  run = 0; let moving = false;
  now = now.map((v, i) => { const d = want[i] - v; if (Math.abs(d) > .002) moving = true; return v + d * .09; });
  box.style.setProperty("--mx", now[0].toFixed(2) + "px"); box.style.setProperty("--my", now[1].toFixed(2) + "px"); box.style.setProperty("--lift", now[2].toFixed(4));
  if (moving) run = requestAnimationFrame(draw);
};
const go = () => { if (!run && !calm) run = requestAnimationFrame(draw); };
hero.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") { want[0] = (e.clientX / innerWidth - .5) * 26; want[1] = (e.clientY / innerHeight - .5) * 14; go(); } });
addEventListener("scroll", () => { if (scrollY < innerHeight * 1.2) { want[2] = Math.min(1, scrollY / (innerHeight * .7)); go(); } }, { passive: true });
}

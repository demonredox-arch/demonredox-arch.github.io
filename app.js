{
const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const root = document.documentElement, calm = root.classList.contains("calm");
const EASE = "cubic-bezier(.76,0,.18,1)", OUT = "cubic-bezier(.16,1,.3,1)";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const move = (el, frames, o) => el.animate(frames, { duration: 1200, easing: EASE, fill: "backwards", ...o });
if (!calm) $$("#name b, #end b").forEach((b, i) => b.style.transitionDelay = (i % 7) * 55 + "ms");

// Spread the seven letters of the name across the page
const fit = () => {
  const n = $("#name"), room = n.clientWidth; n.style.fontSize = "100px";
  const used = $$("i", n).reduce((s, i) => s + i.getBoundingClientRect().width, 0);
  n.style.fontSize = Math.min(100 * room / used * .985, innerHeight * .42) + "px";
};
document.fonts.load("850 100px Archivo").finally(fit); addEventListener("resize", fit);

// Opening: pictures flick past in a small frame, which then grows into the portrait
async function intro() {
  scrollTo(0, 0);
  root.classList.add("intro", "wait");
  const frame = $(".frame"), pct = $("#pct"), names = ["p3000", "p5000", "p8000", "p3306", "p27017", "p443", "hero"];
  frame.replaceChildren(...names.map((n) => { const i = new Image(); i.src = `img/${n}.webp`; i.alt = ""; return i; }));
  const pics = [...frame.children]; let ready = 0;
  pics.forEach((p) => p.decode().catch(() => {}).then(() => { ready++; }));
  let shown = -1, count = 0, t0 = performance.now();
  while (count < 100) {
    const goal = performance.now() - t0 > 9000 ? 100 : ready / pics.length * 100; // never waits longer than nine seconds
    count = Math.min(goal, count + 6); pct.textContent = Math.round(count);
    const k = Math.min(pics.length - 1, Math.floor(count / 100 * pics.length));
    if (k !== shown) { pics[shown]?.classList.remove("on"); pics[k].classList.add("on"); shown = k; }
    await wait(count > 85 ? 60 : 85);
  }
  await wait(250);
  $(".portrait").style.transition = "none"; $(".portrait").style.opacity = 1; $(".portrait").offsetWidth; $(".portrait").style.transition = "";
  $("#loader").style.visibility = "hidden"; root.classList.remove("wait");
  await wait(850);
  root.classList.remove("intro"); $("#loader").style.visibility = ""; $(".portrait").style.opacity = "";
}
const setMotion = (on) => { try { localStorage.setItem("motion", on ? "on" : "off"); } catch {} };
$(".play").addEventListener("click", () => {
  if (!calm) return intro();
  setMotion(true); scrollTo(0, 0); location.reload();
});
const toggle = $(".motion"); toggle.textContent = calm ? "Turn animations on" : "Turn animations off";
toggle.addEventListener("click", () => { setMotion(calm); if (calm) { history.replaceState(null, "", location.pathname); scrollTo(0, 0); } location.reload(); });
if (!calm) {
  if (location.hash.length < 2 || location.hash === "#top") { history.scrollRestoration = "manual"; intro(); }
}

// Split paragraphs into the lines the browser made, so each line can rise in turn
const split = () => $$(".lines").forEach((p) => {
  const text = p.dataset.text ||= p.textContent; p.innerHTML = text.split(" ").map((w) => `<span>${w}</span>`).join(" ");
  const rows = []; let top = null;
  for (const s of p.children) { if (top === null || s.offsetTop > top + 4) { rows.push([]); top = s.offsetTop; } rows.at(-1).push(s.textContent); }
  p.innerHTML = rows.map((r, i) => `<span class="line" style="--l:${i}"><span>${r.join(" ")} </span></span>`).join("");
});
if (!calm) { document.fonts.ready.then(split); let w = innerWidth; addEventListener("resize", () => { if (innerWidth !== w) { w = innerWidth; split(); } }); }

const seen = new IntersectionObserver((list) => list.forEach((e) => { if (e.isIntersecting) e.target.classList.add("on"); else if (e.boundingClientRect.top > innerHeight) e.target.classList.remove("on"); }), { rootMargin: "0px 0px -8% 0px", threshold: .02 });
$$(".shot, .lines, #end").forEach((el) => seen.observe(el));

// Leaving the first screen: the portrait closes into a frame and the letters drift apart
const portrait = $(".portrait"), title = $(".title"), hero = $(".hero"), letters = $$("#name i");
let queued = 0;
const leave = () => {
  queued = 0; if (root.classList.contains("intro")) return;
  const k = Math.min(1, Math.max(0, scrollY / (hero.offsetHeight - innerHeight || 1)));
  if (scrollY > hero.offsetHeight) return;
  portrait.style.transition = k ? "none" : "";
  const p = k * k * (3 - 2 * k);
  portrait.style.clipPath = k ? `inset(${(p * 12).toFixed(2)}% ${(p * (innerWidth < 800 ? 14 : 33)).toFixed(2)}%)` : ""; portrait.style.scale = k ? 1 + p * .16 : "";
  letters.forEach((l, i) => l.style.transform = k ? `translate(${((i - 3) * p * 2.4).toFixed(2)}vw,${(-p * 7 * (1 + (i % 3) * .55)).toFixed(2)}vh)` : "");
  $(".caps").style.opacity = k ? 1 - Math.min(1, k * 2.4) : "";
};
if (!calm) addEventListener("scroll", () => { queued ||= requestAnimationFrame(leave); }, { passive: true });

// Echo: four copies of one picture follow the pointer, each a little later than the last
for (const box of $$(".echo")) {
  if (calm) { $$("img", box).slice(1).forEach((i) => i.remove()); continue; }
  const pics = $$("img", box), at = pics.map((_, i) => ({ x: 0, y: 0, z: 0 })); let want = { x: 0, y: 0, z: 0 }, run = 0;
  const draw = () => {
    run = 0; let busy = false;
    pics.forEach((p, i) => {
      const a = at[i], s = .14 - i * .032;
      for (const k of ["x", "y", "z"]) { const d = want[k] - a[k]; if (Math.abs(d) > .02) busy = true; a[k] += d * s; }
      p.style.transform = `translate3d(${(a.x * 1.1).toFixed(2)}px,${(a.y * .8 + a.z).toFixed(2)}px,0) rotateY(${(a.x * .22).toFixed(2)}deg) rotateX(${(-a.y * .2).toFixed(2)}deg)`;
    });
    if (busy) run = requestAnimationFrame(draw);
  };
  const go = () => { run ||= requestAnimationFrame(draw); };
  (box.closest("dialog") || box.closest("section")).addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; want.x = (e.clientX / innerWidth - .5) * 44; want.y = (e.clientY / innerHeight - .5) * 34; go(); });
  box.enter = () => { at.forEach((a, i) => { a.x = -70 - i * 40; a.y = 30; a.z = 40 + i * 30; }); go(); };
  let last = scrollY; if (!box.closest("dialog")) addEventListener("scroll", () => { want.z = Math.max(-46, Math.min(46, (scrollY - last) * 1.2)); last = scrollY; go(); clearTimeout(box.t); box.t = setTimeout(() => { want.z = 0; go(); }, 90); }, { passive: true });
}

// Small grid or large pictures: every photo glides from its old place to its new one
const build = $(".build"), mode = $("#mode"), shots = $$(".shot");
mode.addEventListener("click", () => {
  const pics = shots.map((s) => $(".pic", s)), nums = shots.map((s) => $(".num", s)), a = pics.map((p) => p.getBoundingClientRect()), from = nums.map((n) => n.getBoundingClientRect());
  const near = a.reduce((m, r, i) => Math.abs(r.top + r.height / 2 - innerHeight / 2) < Math.abs(a[m].top + a[m].height / 2 - innerHeight / 2) ? i : m, 0);
  const open = build.classList.toggle("open"); mode.setAttribute("aria-pressed", open); $("span", mode).textContent = open ? "Shrink" : "Expand";
  shots.forEach((s) => s.classList.add("on"));
  const r = pics[near].getBoundingClientRect(); scrollBy({ top: r.top + r.height / 2 - innerHeight / 2, behavior: "instant" });
  if (calm) return;
  pics.forEach((p, i) => {
    const b = p.getBoundingClientRect(), o = { delay: i * 35, duration: 1300 };
    move(p, [{ transformOrigin: "0 0", transform: `translate(${a[i].left - b.left}px,${a[i].top - b.top}px) scale(${a[i].width / b.width},${a[i].height / b.height})` }, { transformOrigin: "0 0", transform: "none" }], o);
    const n = nums[i].getBoundingClientRect(), k = from[i].height / n.height;
    move(nums[i], [{ transform: `translate(${from[i].left - n.left}px,${from[i].top - n.top}px) scale(${k})` }, { transform: "none" }], o);
  });
});

// Menu
const menu = $("#menu"), zoom = $("#zoom");
const show = (d) => { d.showModal(); root.style.overflow = "hidden"; };
const hide = async (d) => { if (!d.open || d.busy) return; d.busy = true; if (!calm) await move(d, [{ clipPath: "inset(0)" }, { clipPath: "inset(0 0 100%)" }], { duration: 750, fill: "forwards" }).finished.then((x) => { d.close(); x.cancel(); }); else d.close(); d.busy = false; root.style.overflow = ""; $("#open").setAttribute("aria-expanded", "false"); };
$("#open").addEventListener("click", () => {
  show(menu); $("#open").setAttribute("aria-expanded", "true"); if (calm) return;
  move(menu, [{ clipPath: "inset(0 0 100%)" }, { clipPath: "inset(0)" }], { duration: 900 }); $(".echo", menu).enter?.();
  $$("nav a", menu).forEach((l, i) => move(l, [{ transform: "translateY(110%)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 1000, delay: 350 + i * 70, easing: OUT }));
});
for (const d of [menu, zoom]) { $(".close", d).addEventListener("click", () => hide(d)); d.addEventListener("cancel", (e) => { e.preventDefault(); hide(d); }); }
$$('a[href^="#"]', menu).forEach((l) => l.addEventListener("click", async (e) => { e.preventDefault(); const to = $(l.getAttribute("href")); await hide(menu); to.scrollIntoView(); history.replaceState(null, "", l.getAttribute("href")); }));

// Viewer
const slides = $$("article", zoom); let now = 0;
function turn(i, way, rect) {
  const old = slides[now], next = slides[now = (i + slides.length) % slides.length];
  slides.forEach((s) => { s.getAnimations({ subtree: true }).forEach((x) => x.finish()); s.className = ""; }); if (old !== next && way) old.className = "was"; next.className = "now";
  $("#where").textContent = `${now + 1} / ${slides.length}`; if (calm) return;
  const box = rect ? `inset(${rect.top}px ${innerWidth - rect.right}px ${innerHeight - rect.bottom}px ${rect.left}px)` : way > 0 ? "inset(0 0 0 100%)" : "inset(0 100% 0 0)";
  move(next, [{ clipPath: box }, { clipPath: "inset(0px 0px 0px 0px)" }], { duration: 1100 });
  move($("img", next), [{ transform: `scale(1.25) translateX(${(way || 0) * 9}%)` }, { transform: "none" }], { duration: 1500 });
  move($(".big", next), [{ transform: "translateY(40%)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 1100, delay: 450, easing: OUT });
  move($("div", next), [{ transform: "translateY(40px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 1000, delay: 600, easing: OUT });
}
$$(".shot button").forEach((b) => b.addEventListener("click", () => { const r = $(".pic", b).getBoundingClientRect(); show(zoom); if (!calm) move(zoom, [{ backgroundColor: "transparent" }, { backgroundColor: "#17191a" }], { duration: 900 }); turn(+b.dataset.i, 0, r); }));
$$("[data-go]").forEach((b) => b.addEventListener("click", () => turn(now + +b.dataset.go, +b.dataset.go)));
zoom.addEventListener("keydown", (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) turn(now + d, d); });
let x0 = null; zoom.addEventListener("pointerdown", (e) => x0 = e.clientX); zoom.addEventListener("pointerup", (e) => { const d = e.clientX - x0; if (x0 !== null && Math.abs(d) > 60) turn(now + (d < 0 ? 1 : -1), d < 0 ? 1 : -1); x0 = null; });
}

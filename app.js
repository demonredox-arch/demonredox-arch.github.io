{
const $ = (id) => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Hero: rolls level on load, then banks gently towards the pointer.
const hero = $("top");
let bank = calm ? 0 : -11, pitch = 0, toBank = 0, toPitch = 0, frame = 0;
const paint = () => {
  hero.style.setProperty("--bank", bank.toFixed(2) + "deg");
  hero.style.setProperty("--pitch", pitch.toFixed(1) + "px");
};
const fly = () => {
  bank += (toBank - bank) * .045;
  pitch += (toPitch - pitch) * .045;
  const settled = Math.abs(toBank - bank) < .02 && Math.abs(toPitch - pitch) < .1;
  if (settled) { bank = toBank; pitch = toPitch; }
  paint();
  frame = settled ? 0 : requestAnimationFrame(fly);
};
const wake = () => { if (!frame && !calm) frame = requestAnimationFrame(fly); };
paint(); wake();
hero.addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse") return;
  toBank = (e.clientX / innerWidth - .5) * -9;
  toPitch = (e.clientY / innerHeight - .5) * 30;
  wake();
});
hero.addEventListener("pointerleave", () => { toBank = toPitch = 0; wake(); });
}

{
const $ = (id) => document.getElementById(id);
// Engine replay. Each row: [flight, low, middle, high, true answer]
const NOTES = {
  34: "Engine 34 is a good result. The last estimate is close to the true answer.",
  20: "Engine 20 is a good result. The last estimate is one flight from the true answer.",
  41: "Engine 41 is a miss. The last estimate is too late, which is the dangerous direction.",
  49: "Engine 49 is a miss. The last estimate is too early, which would waste engine life.",
};
let id = 34, step = 0, timer = 0;
const svg = $("plot"), scrub = $("scrub"), play = $("play"), read = $("read");
const rows = () => FLIGHTS[id];

function draw() {
  const all = rows(), seen = all.slice(0, step + 1), now = all[step];
  const w = svg.clientWidth, h = svg.clientHeight, L = 44, R = 14, T = 16, B = 44;
  const top = Math.max(140, all[0][4]), first = all[0][0], last = all[all.length - 1][0];
  const x = (t) => L + (t - first) / (last - first) * (w - L - R);
  const y = (v) => h - B - v / top * (h - T - B);
  const line = (list, k) => list.map((r, i) => (i ? "L" : "M") + x(r[0]).toFixed(1) + " " + y(r[k]).toFixed(1)).join("");
  const band = line(seen, 3) + seen.slice().reverse().map((r) => "L" + x(r[0]).toFixed(1) + " " + y(r[1]).toFixed(1)).join("") + "Z";
  const xs = [], ys = [];
  for (let t = 50; t < last; t += 50) xs.push(t);
  for (let v = 0; v <= top; v += 50) ys.push(v);
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  svg.innerHTML =
    ys.map((v) => `<path d="M${L} ${y(v)}H${w - R}" stroke="#cdd6dd"/><text x="${L - 8}" y="${y(v) + 5}" text-anchor="end" fill="#4b5b69">${v}</text>`).join("") +
    xs.map((t) => `<text x="${x(t)}" y="${h - B + 20}" text-anchor="middle" fill="#4b5b69">${t}</text>`).join("") +
    `<text x="${w - R}" y="${h - 4}" text-anchor="end" fill="#4b5b69">Flight number</text><text x="${L + 6}" y="${y(0) - 10}" fill="#4b5b69">Flights left</text>` +
    `<path d="${band}" fill="#bcd7ee"/>` +
    ($("truth").checked ? `<path d="${line(all, 4)}" fill="none" stroke="#6b4122" stroke-width="3" stroke-dasharray="8 5"/>` : "") +
    `<path d="${line(seen, 2)}" fill="none" stroke="#1566b0" stroke-width="3.5" stroke-linejoin="round"/>` +
    `<path d="M${x(now[0])} ${T}V${h - B}" stroke="#10202e"/><circle cx="${x(now[0])}" cy="${y(now[2])}" r="7" fill="#ffc62b" stroke="#10202e" stroke-width="2.5"/>`;
  const cap = now[2] >= 120;
  read.innerHTML = `At flight ${now[0]}, the model expects <b>${cap ? "at least 120" : now[2]}</b> more flights${cap ? "" : `, likely ${now[1]} to ${now[3]}`}.` +
    ($("truth").checked ? ` The true answer is <b>${now[4]}</b>.` : "");
  scrub.value = step;
  scrub.setAttribute("aria-valuetext", read.textContent);
}
function stop() { clearInterval(timer); timer = 0; play.textContent = step === rows().length - 1 ? "Play again" : "Play"; }
function choose(n) {
  id = n; step = rows().length - 1; scrub.max = step;
  for (const b of $("picks").children) b.setAttribute("aria-pressed", b.dataset.n == n);
  $("note").textContent = NOTES[n] + " The model can predict 125 flights at most, because early wear does not show in the sensors.";
  stop(); draw();
}
$("picks").innerHTML = [34, 20, 41, 49].map((n) => `<button type="button" data-n="${n}">${n}</button>`).join("");
$("picks").addEventListener("click", (e) => { if (e.target.dataset.n) choose(+e.target.dataset.n); });
play.addEventListener("click", () => {
  if (timer) return stop();
  if (step === rows().length - 1) step = 0;
  play.textContent = "Pause";
  timer = setInterval(() => { step++; draw(); if (step >= rows().length - 1) stop(); }, 45);
});
scrub.addEventListener("input", () => { step = +scrub.value; stop(); draw(); });
$("truth").addEventListener("change", draw);
choose(34);
const watch = new ResizeObserver(draw);
watch.observe(svg);
}

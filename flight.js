import * as T from "./vendor/three.module.min.js";
import { buildAircraft } from "./aircraft.js";

const $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)];
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const step = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const mix = (a, b, t) => a + (b - a) * t;
const root = document.documentElement;

// Each scene: sky colours (top, middle, bottom), text colour, button text, cloud amount and cloud colour
const SKY = [
  ["#17609f", "#5f9cc4", "#ffc49a", "#ffffff", "#10324f", 1, "#ffe9dc"],
  ["#2a95dc", "#45a9e8", "#8fd0f2", "#06263f", "#ffffff", .8, "#ffffff"],
  ["#f3f5f7", "#f3f5f7", "#f3f5f7", "#1238c9", "#ffffff", 0, "#f3f5f7"],
  ["#ffc400", "#ffc400", "#ffc400", "#1c1600", "#ffffff", 0, "#ffc400"],
  ["#030b16", "#071a2d", "#0d2c45", "#eaf6ff", "#071a2d", 0, "#0d2c45"],
  ["#86170a", "#b92f14", "#d64a20", "#ffffff", "#8f2110", 0, "#d64a20"],
  ["#0b4f8a", "#1d6fae", "#7fbbdc", "#ffffff", "#0f4f86", .9, "#ffffff"],
].map((r) => r.map((v) => typeof v === "string" ? new T.Color(v) : v));

// Aircraft pose in each scene. nose and up are directions; at is the place on a wide screen, tall on a phone.
const POSE = [
  { nose: [.66, .1, .74], up: [-.3, .95, .1], at: [.4, -1.2, 0], size: 1.24, tall: [0, .3, 0], tallSize: .56 },
  { nose: [-.8, .08, .6], up: [.14, 1, .16], at: [3.9, -.1, 2], size: 1.3, tall: [0, 1.9, 0], tallSize: .56 },
  { nose: [.25, .97, 0], up: [0, 0, 1], at: [4.3, -.1, 0], size: .88, tall: [0, 2.2, 0], tallSize: .43 },
  { nose: [-.72, -.16, .68], up: [.16, .88, .46], at: [4.0, .1, 0], size: .84, tall: [0, 2.3, 0], tallSize: .36 },
  { nose: [.97, .1, .3], up: [-.12, .96, .34], at: [3.9, .2, 0], size: 1.02, tall: [.4, 2.3, 0], tallSize: .48 },
  { nose: [.42, .8, .42], up: [-.72, .52, -.42], at: [5.2, .2, 0], size: .98, tall: [.7, 3.05, -2], tallSize: .37 },
  { nose: [-.14, .3, -.94], up: [.1, .95, .3], at: [5.5, 1.2, -34], size: 1.25, tall: [-1, -1.5, -34], tallSize: .85 },
].map((p) => {
  const x = new T.Vector3(...p.nose).normalize(), z = x.clone().cross(new T.Vector3(...p.up)).normalize(), y = z.clone().cross(x);
  p.q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
  p.at = new T.Vector3(...p.at); p.tall = new T.Vector3(...p.tall);
  return p;
});

// Labels fixed to parts of the aircraft: [text, scene, part, point on the aircraft]
const TAGS = [
  ["Layout", 2, "wingL", [-.6, .1, 3.6]], ["Type", 2, "nose", [4.2, .2, 0]], ["Motion", 2, "engineR", [1, -.7, -1.72]], ["Colour", 2, "stabL", [-4.4, .4, 1.3]],
  ["Interface", 3, "nose", [4.3, .5, 0]], ["API", 3, "wingL", [-.4, .1, 2.9]], ["Server", 3, "engineR", [1.1, -.9, -1.72]], ["Database", 3, "cabin", [.6, .56, 0]], ["Deploy", 3, "fin", [-4, 1.7, 0]],
].map(([text, scene, part, p]) => { const el = document.createElement("span"); el.textContent = text; $("#tags").append(el); return { el, scene, part, p: new T.Vector3(...p) }; });

// Stretch each line of the name to the full width, using the width axis of the typeface.
function fitName() {
  const box = $("#name").clientWidth;
  for (const s of $$("#name span")) {
    let lo = 50, hi = 150;
    s.style.transform = "";
    for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; s.style.fontStretch = m + "%"; s.offsetWidth > box ? hi = m : lo = m; }
    s.style.fontStretch = lo + "%";
    s.style.transform = `scaleX(${clamp(box / s.offsetWidth, .7, 1.25)})`;
  }
}

const scenes = $$(".scene"), copies = $$(".copy"), links = $$("nav a");
let marks = [];
function measure() {
  fitName();
  marks = scenes.map((s) => { const top = s.offsetTop; return [top, top + s.offsetHeight - s.firstElementChild.offsetHeight]; });
}
// Scroll position as a scene number: 2 is the third scene, 2.5 is half way to the fourth.
function place() {
  const y = scrollY;
  for (let i = marks.length - 1; i >= 0; i--) if (y >= marks[i][0]) {
    if (y <= marks[i][1] || i === marks.length - 1) return i;
    return i + clamp((y - marks[i][1]) / (marks[i + 1][0] - marks[i][1]));
  }
  return 0;
}
const col = new T.Color();
function paintPage(s) {
  const i = Math.min(SKY.length - 2, Math.floor(s)), t = step(.25, .75, s - i), A = SKY[i], B = SKY[i + 1];
  ["--a", "--b", "--c"].forEach((v, k) => root.style.setProperty(v, "#" + col.copy(A[k]).lerp(B[k], t).getHexString()));
  const now = t < .5 ? A : B;
  root.style.setProperty("--ink", "#" + now[3].getHexString()); root.style.setProperty("--on", "#" + now[4].getHexString());
  copies.forEach((c, k) => c.style.setProperty("--show", clamp(1.9 - Math.abs(s - k) * 3.8).toFixed(2)));
  links.forEach((a, k) => Math.round(s) === k + 1 ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
  return { i, t, A, B };
}

// Three cloud shapes: many small round puffs on a flat base, lit from above.
function cloudShape(seed) {
  const W = 512, H = 256, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) {
    const k = rnd() * 2 - 1, top = (1 - k * k) * (70 + 50 * Math.sin(k * 5 + seed % 3)), px = W / 2 + k * 195, py = 188 - rnd() * top, r = 12 + rnd() * 26 * (1.2 - Math.abs(k));
    const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, "rgba(255,255,255,.42)"); g.addColorStop(.55, "rgba(255,255,255,.2)"); g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2);
  }
  x.globalCompositeOperation = "source-atop";
  const g = x.createLinearGradient(0, 60, 0, 215); g.addColorStop(0, "rgba(120,150,185,0)"); g.addColorStop(1, "rgba(120,150,185,.55)"); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

function start() {
  const canvas = $("#flight"), phone = innerWidth < 760;
  const gl = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  gl.localClippingEnabled = true; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  gl.toneMapping = T.NeutralToneMapping; gl.toneMappingExposure = 1.18;
  let ratio = Math.min(devicePixelRatio, phone ? 2 : 1.75);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .5, 160); cam.position.z = 20;

  // A small painted sky gives the paint and metal something to reflect.
  const room = new T.Scene();
  room.add(new T.Mesh(new T.SphereGeometry(50, 32, 24), new T.ShaderMaterial({ side: T.BackSide,
    vertexShader: "varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "varying vec3 d;void main(){vec3 n=normalize(d);vec3 c=mix(vec3(.95,.97,1.),vec3(.12,.36,.75),smoothstep(0.,.8,n.y));c=mix(c,vec3(.62,.66,.7),smoothstep(0.,-.35,n.y));float s=max(0.,dot(n,normalize(vec3(-.5,.62,.6))));c+=vec3(1.,.9,.75)*(pow(s,350.)*60.+pow(s,12.)*.7);gl_FragColor=vec4(c,1.);}" })));
  const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(room, .01).texture; pm.dispose(); scene.environmentIntensity = .75;
  const sun = new T.DirectionalLight("#fff1dd", 2.6); sun.position.set(-7, 11, 10); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 }); sun.shadow.normalBias = .035;
  scene.add(sun, sun.target);

  const plane = buildAircraft(phone ? 16000 : 34000), pose = new T.Group(), sway = new T.Group();
  scene.add(pose); pose.add(sway); sway.add(plane.root);

  // Cutting surfaces: they sweep from nose to tail to change the aircraft's form.
  const keep = new T.Plane(), rest = new T.Plane(); plane.mats.forEach((m) => m.clippingPlanes = [keep]);
  plane.paper.clippingPlanes = plane.line.clippingPlanes = [rest];
  const solids = [], sheets = []; plane.root.traverse((o) => { if (o.userData.solid) solids.push(o); if (o.userData.sheet) sheets.push(o); });

  const puffs = [11, 58, 903].map(cloudShape), clouds = [];
  for (let i = 0; i < (phone ? 16 : 28); i++) {
    const front = i % 7 === 0, z = front ? 6 : -4 - (i * 11 % 30), wide = (20 - z) * .5;
    const m = new T.Sprite(new T.SpriteMaterial({ map: puffs[i % 3], transparent: true, depthWrite: false, toneMapped: false }));
    const k = front ? 5 + i % 3 : (4 + i * 5 % 6) * (1 + (4 - z) * .02);
    m.position.set((i * .618 % 1 * 2 - 1) * wide * 1.6, front ? -4.1 : -(20 - z) * (.12 + .14 * (i * .37 % 1)), z); m.scale.set(k * 2, k, 1);
    m.userData = { wide: wide * 1.8, speed: front ? 1.6 : .25 + 6 / (20 - z), alpha: front ? .75 : .95 };
    scene.add(m); clouds.push(m);
  }

  let W, H, tall, aim = { x: 0, y: 0 }, near = { x: 0, y: 0 }, s = 0, first = true;
  const resize = () => {
    W = canvas.clientWidth; H = canvas.clientHeight; tall = W / H < .85;
    gl.setPixelRatio(ratio); gl.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); measure();
  };
  addEventListener("resize", resize); resize();
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") { aim.x = e.clientX / innerWidth * 2 - 1; aim.y = e.clientY / innerHeight * 2 - 1; } });

  const q = new T.Quaternion(), v = new T.Vector3(), v2 = new T.Vector3(), cc = new T.Color(), E = new T.Euler();
  const clock = new T.Clock(); let time = 0, slow = 0, busy = 0;

  function frame(fixed) {
    const dt = fixed ? 0 : Math.min(.05, clock.getDelta()), want = place();
    s = first || calm ? want : s + (want - s) * (1 - Math.exp(-dt * 7)); if (Math.abs(want - s) < .0005) s = want; first = false;
    if (!calm) time += dt;
    near.x += (aim.x - near.x) * .05; near.y += (aim.y - near.y) * .05;
    const { i, t, A, B } = paintPage(s), f = s - i;

    // Pose. On a narrow window that is not a phone, shrink and pull in a little.
    const P = POSE[i], Q = POSE[i + 1], m = step(.05, .95, f), wideness = clamp(W / H / 1.78, .55, 1.15);
    v.copy(tall ? P.tall : P.at).lerp(tall ? Q.tall : Q.at, i === 5 ? m * m : m); if (!tall) v.x *= wideness;
    pose.position.copy(v); q.copy(P.q).slerp(Q.q, m); pose.quaternion.copy(q);
    pose.scale.setScalar(tall ? mix(P.tallSize, Q.tallSize, m) * clamp(W / H / .48, .9, 1.4) : mix(P.size, Q.size, m) * mix(.75, 1, clamp((wideness - .55) / .45)));
    const live = calm ? 0 : 1 - .75 * step(1.3, 2, s) * (1 - step(3, 4, s));
    E.set((Math.sin(time * .7) * .05 + near.x * .16) * live, near.x * -.12 * live, (Math.sin(time * .9 + 1) * .025 - near.y * .08) * live);
    sway.quaternion.setFromEuler(E); sway.position.y = Math.sin(time * 1.1) * .09 * live;

    // Form: solid, drawing, separated parts, points
    const draw = s < 2 ? step(1.2, 1.95, s) : 1 - step(2.05, 2.6, s), apart = s < 3 ? step(2.5, 2.98, s) : 1 - step(3.02, 3.5, s), dots = s < 4 ? step(3.42, 3.97, s) : 1 - step(4.05, 4.7, s);
    for (const g of Object.values(plane.parts)) g.position.copy(g.userData.offset).multiplyScalar(apart);
    plane.root.updateWorldMatrix(true, true);
    const cutA = mix(6.6, -6.6, draw), cutB = mix(6.6, -6.6, dots), cut = Math.min(cutA, cutB) + (draw || dots ? 0 : 20);
    keep.normal.set(-1, 0, 0); keep.constant = cut; keep.applyMatrix4(plane.root.matrixWorld);
    rest.normal.set(1, 0, 0); rest.constant = -cutA; rest.applyMatrix4(plane.root.matrixWorld);
    for (const o of solids) o.visible = cut > -6.5; for (const o of sheets) o.visible = draw > 0;
    plane.paper.color.copy(A[1]).lerp(B[1], t); plane.paper.toneMapped = false;
    const u = plane.points.material.uniforms; plane.points.visible = dots > 0; u.sweep.value = cutB; u.time.value = time; u.size.value = ratio * (H / 900) * (tall ? 2 : 2.7); u.wind.value = calm ? 0 : dots;
    plane.trail.uniforms.on.value = step(5.35, 5.9, s);
    for (const g of plane.fans) g.rotation.x = time * 9;

    const amount = mix(A[5], B[5], t); cc.copy(A[6]).lerp(B[6], t);
    for (const c of clouds) {
      c.visible = amount > .01; c.position.x -= c.userData.speed * dt; if (c.position.x < -c.userData.wide) c.position.x += c.userData.wide * 2;
      c.material.opacity = amount * c.userData.alpha; c.material.color.copy(cc);
    }

    for (const g of TAGS) {
      const show = clamp(1 - Math.abs(s - g.scene) * 7);
      if (show > 0) {
        v2.copy(g.p); plane.parts[g.part].localToWorld(v2).project(cam);
        const w = g.el.offsetWidth, x = clamp((v2.x * .5 + .5) * W - w / 2, 8, W - w - 8), y = clamp((-v2.y * .5 + .5) * H - 16, 60, H - 40);
        g.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      }
      g.el.style.opacity = show;
    }
    gl.render(scene, cam);

    // If the device struggles, lower the resolution instead of the frame rate.
    if (!fixed && dt) { slow += dt > .03 ? 1 : 0; if (++busy === 90) { if (slow > 45 && ratio > .8) { ratio *= .75; resize(); } slow = busy = 0; } }
  }
  if (new URLSearchParams(location.search).has("still")) { window.still = (tm) => { time = tm ?? 3; first = true; frame(true); }; return; }
  gl.setAnimationLoop(() => frame(false));
}

document.fonts.load("900 40px Anybody").finally(() => {
  measure();
  try { start(); } catch (e) {
    console.warn("3D is off:", e); root.classList.add("flat"); // no 3D on this device: the page still works as text over colour
    const plain = () => paintPage(place()); addEventListener("scroll", plain, { passive: true }); addEventListener("resize", measure); plain();
  }
});

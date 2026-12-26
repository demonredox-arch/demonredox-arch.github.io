// Builds the aircraft from curves. Nose points to +x, up is +y, 10 units long.
import * as T from "./vendor/three.module.min.js";

const { PI, sin, cos, sqrt, abs, max, min } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const RED = "#e01f0c";

// A grid of points becomes one surface, plus the lines used by the drawing.
function surface(rows, closed) {
  const n = rows.length, m = rows[0].length, pos = [], uv = [], idx = [];
  rows.forEach((r, i) => r.forEach((p, j) => { pos.push(p[0], p[1], p[2]); uv.push(p[3] ?? i / (n - 1), p[4] ?? j / (m - 1)); }));
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) {
    const a = i * m + j, b = a + m;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (closed) { // smooth the join
    const N = g.attributes.normal;
    for (let i = 0; i < n; i++) {
      const a = i * m, b = a + m - 1;
      const v = new T.Vector3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize();
      N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z);
    }
  }
  return g;
}
function gridLines(rows, everyRow, everyCol) {
  const out = [], seg = (a, b) => out.push(a[0], a[1], a[2], b[0], b[1], b[2]);
  rows.forEach((r, i) => { if (i % everyRow === 0 || i === rows.length - 1) for (let j = 0; j < r.length - 1; j++) seg(r[j], r[j + 1]); });
  for (let j = 0; j < rows[0].length; j += everyCol) for (let i = 0; i < rows.length - 1; i++) seg(rows[i][j], rows[i + 1][j]);
  return out;
}

// Fuselage shape along its length: t is 0 at the tail and 1 at the nose.
const R = .56;
function body(t) {
  let r = R, y = 0;
  if (t > .84) { const k = (t - .84) / .16; r = R * sqrt(max(0, 1 - k ** 2.15)); y = -.13 * k ** 2; }
  if (t < .34) { const k = 1 - t / .34; r = R * (1 - .9 * k ** 1.7); y = .4 * k ** 1.7; }
  return [r, y];
}
const X0 = -5, LEN = 10;
function bodyRows(t0, t1, n) {
  const rows = [];
  for (let i = 0; i <= n; i++) {
    let k = i / n;
    if (t1 === 1) k = 1 - (1 - k) ** 1.8;
    const t = mix(t0, t1, k), [r, y] = body(t), row = [];
    for (let j = 0; j <= 64; j++) { const a = j / 64 * 2 * PI; row.push([X0 + t * LEN, y + cos(a) * r, sin(a) * r, t, 1 - j / 64]); }
    rows.push(row);
  }
  return rows;
}

// Livery: windows, doors, cockpit glass and the name, painted on a flat sheet.
function livery() {
  const W = 4096, H = 1400, c = document.createElement("canvas"), x = c.getContext("2d");
  c.width = W; c.height = H;
  x.fillStyle = "#f7f8f8"; x.fillRect(0, 0, W, H);
  x.fillStyle = "#c9d0d6"; x.fillRect(0, H * .41, W, H * .18);                      // belly
  const side = () => {
    const y = H * .222;
    x.fillStyle = RED;                                                               // tail sweep
    x.beginPath(); x.moveTo(0, 0); x.lineTo(W * .27, 0); x.bezierCurveTo(W * .2, H * .2, W * .17, H * .3, W * .1, H * .5); x.lineTo(0, H * .5); x.fill();
    x.fillStyle = "#1d2a36";
    for (let i = 0; i < 58; i++) { const px = W * .235 + i * W * .0106; if (abs(i - 30) === 0) continue; x.beginPath(); x.roundRect(px, y, 19, 32, 9); x.fill(); }
    x.strokeStyle = "#8c98a3"; x.lineWidth = 4;
    for (const p of [.215, .858]) { x.beginPath(); x.roundRect(W * p, y - 42, 54, 128, 14); x.stroke(); }
    x.fillStyle = RED; x.font = "900 118px Anybody, sans-serif"; x.textBaseline = "alphabetic"; x.fillText("SASANKA", W * .62, y - 26);
    x.fillStyle = "#12202c";                                                         // cockpit glass
    x.beginPath(); x.moveTo(W * .915, H * .16); x.lineTo(W * .945, H * .105); x.lineTo(W * .962, H * .125); x.lineTo(W * .953, H * .185); x.lineTo(W * .921, H * .2); x.fill();
    x.beginPath(); x.moveTo(W * .948, H * .1); x.lineTo(W * .958, H * .0); x.lineTo(W * .972, H * .0); x.lineTo(W * .966, H * .118); x.fill();
  };
  side();
  x.save(); x.translate(0, H); x.scale(1, -1);
  side(); x.restore();
  // The far side is mirrored, so paint its name again the right way round.
  x.fillStyle = "#f7f8f8"; x.fillRect(W * .6, H * .79, W * .25, 150);
  x.save(); x.translate(W * .84, H * .778 + 26); x.rotate(PI); x.fillStyle = RED; x.font = "900 118px Anybody, sans-serif"; x.fillText("SASANKA", 0, 0); x.restore();
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// Wings, tail and fin: aerofoil sections joined from root to tip.
function foil(stations, upright) {
  const N = 26;
  return stations.map(([px, py, pz, chord, thick]) => {
    const row = [];
    for (let j = 0; j <= N * 2; j++) {
      const s = j <= N ? 1 - j / N : j / N - 1, c = (1 - cos(s * PI)) / 2, side = j <= N ? 1 : -1;
      const h = 5 * thick * (.2969 * sqrt(c) - .126 * c - .3516 * c * c + .2843 * c ** 3 - .1036 * c ** 4) * chord * side + (upright ? 0 : .025 * chord * sin(c * PI));
      row.push(upright ? [px - c * chord, py, pz + h] : [px - c * chord, py + h, pz]);
    }
    return row;
  });
}
const flip = (rows) => rows.map((r) => r.map((p) => [p[0], p[1], -p[2], p[3], p[4]]));

function wing() {
  const st = [];
  for (let i = 0; i <= 16; i++) {
    const k = i / 16, kink = .34, c = k < kink ? mix(2.25, 1.32, k / kink) : mix(1.32, .5, (k - kink) / (1 - kink));
    st.push([1.25 - k * 2.75, -.3 + k * .42 + .16 * k * k, .3 + k * 4.5, c, mix(.14, .095, k)]);
  }
  for (let i = 1; i <= 6; i++) { const a = i / 6; st.push([-1.5 - a * .62, .28 + a ** 1.5 * .78, 4.8 + .3 * sin(a * PI / 2), mix(.5, .2, a), .09]); }
  st.push([-2.14, 1.07, 5.1, .16, .005]);
  return st;
}

function lathe(profile, seg = 48) { // profile: [x, radius]
  return profile.map(([x, r]) => { const row = []; for (let j = 0; j <= seg; j++) { const a = j / seg * 2 * PI; row.push([x, cos(a) * r, sin(a) * r]); } return row; });
}
const move = (rows, dx, dy, dz) => rows.map((r) => r.map((p) => [p[0] + dx, p[1] + dy, p[2] + dz, p[3], p[4]]));

export function buildAircraft(count) {
  const mat = (color, rough, metal, extra) => new T.MeshPhysicalMaterial({ color, roughness: rough, metalness: metal, side: T.DoubleSide, clippingPlanes: [], ...extra });
  const paint = mat("#ffffff", .32, 0, { map: livery(), clearcoat: 1, clearcoatRoughness: .08 });
  const red = mat(RED, .32, 0, { clearcoat: 1, clearcoatRoughness: .08 });
  const grey = mat("#cdd5db", .38, .25, { clearcoat: .5 });
  const metal = mat("#dfe4e8", .16, 1);
  const dark = mat("#161c22", .5, .6);
  const blade = mat("#59646f", .28, .9);
  const mats = [paint, red, grey, metal, dark, blade];
  const paper = new T.MeshBasicMaterial({ side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 });
  const line = new T.LineBasicMaterial({ color: "#1238c9", transparent: true });

  const root = new T.Group(), parts = {}, fans = [], samples = [];
  const part = (name, offset) => { const g = new T.Group(); g.userData.offset = new T.Vector3(...offset); root.add(g); return parts[name] = g; };
  const add = (g, rows, m, closed, er, ec) => {
    const geo = surface(rows, closed), solid = new T.Mesh(geo, m), sheet = new T.Mesh(geo, paper);
    solid.castShadow = solid.receiveShadow = true;
    solid.userData.solid = true; sheet.userData.sheet = true;
    const lg = new T.BufferGeometry(); lg.setAttribute("position", new T.Float32BufferAttribute(gridLines(rows, er, ec), 3));
    const ink = new T.LineSegments(lg, line); ink.userData.sheet = true;
    g.add(solid, sheet, ink); samples.push(geo);
    return solid;
  };

  add(part("nose", [2.1, .1, 0]), bodyRows(.8, 1, 26), paint, true, 5, 8);
  add(part("cabin", [0, 0, 0]), bodyRows(.36, .8, 20), paint, true, 2, 8);
  add(part("tail", [-1.5, .15, 0]), bodyRows(0, .36, 26), paint, true, 4, 8);

  const w = foil(wing()), wl = part("wingL", [0, .1, 1.5]), wr = part("wingR", [0, .1, -1.5]);
  const cut = w.slice(0, 17), tip = w.slice(16);
  add(wl, cut, grey, false, 2, 6); add(wl, tip, red, false, 2, 13);
  add(wr, flip(cut), grey, false, 2, 6); add(wr, flip(tip), red, false, 2, 13);
  for (const [z, x] of [[2.35, -1.05], [3.3, -1.5]]) for (const s of [1, -1]) // flap fairings
    add(s > 0 ? wl : wr, move(lathe([...Array(11)].map((_, i) => [.42 - i * .085, .075 * sin(i / 10 * PI)]), 16), x, -.2 + z * .085, z * s), grey, true, 5, 8);

  const fin = foil([[-3.0, .3, 0, 1.75, .1], [-3.5, .85, 0, 1.45, .1], [-4.35, 2.35, 0, .8, .09], [-4.42, 2.44, 0, .7, .01]], true);
  const finFull = []; for (let i = 0; i < fin.length - 1; i++) for (let k = 0; k < 5; k++) finFull.push(fin[i].map((p, j) => p.map((v, q) => mix(v, fin[i + 1][j][q], k / 5)))); finFull.push(fin[3]);
  add(part("fin", [-1.5, 1.15, 0]), finFull, red, false, 3, 6);
  const st = []; for (let i = 0; i <= 8; i++) { const k = i / 8; st.push([-3.75 - k * 1.05, .3 + k * .16, .12 + k * 1.72, mix(1.05, .42, k), .09]); } st.push([-4.82, .46, 1.88, .36, .005]);
  const sl = foil(st);
  add(part("stabL", [-1.7, .15, 1]), sl, grey, false, 2, 6); add(part("stabR", [-1.7, .15, -1]), flip(sl), grey, false, 2, 6);

  for (const s of [1, -1]) {
    const g = part(s > 0 ? "engineL" : "engineR", [1.7, -1.05, 1.2 * s]), at = [.95, -.72, 1.72 * s];
    const put = (p, m, er, ec, seg) => add(g, move(lathe(p, seg), ...at), m, true, er, ec);
    put([[.56, .405], [.4, .455], [.1, .48], [-.3, .465], [-.75, .37], [-.98, .3]], paint === null ? grey : red, 1, 6);
    put([[.40, .455], [.52, .425], [.585, .39], [.6, .368], [.58, .35], [.48, .345]], metal, 2, 6);  // bright lip
    put([[.48, .345], [.2, .35], [.12, .35]], dark, 2, 8);
    put([[.02, .35], [.02, .02]], dark, 1, 8);
    put([[-.7, .28], [-1.0, .23], [-1.2, .17]], metal, 1, 8); put([[-1.0, .15], [-1.25, .1], [-1.5, .005]], dark, 1, 8);
    const spin = new T.Group(); spin.position.set(...at); g.add(spin); fans.push(spin);
    const cone = surface(lathe([[.4, .002], [.33, .05], [.22, .095], [.1, .11]], 24), true); const cm = new T.Mesh(cone, metal); cm.userData.solid = true; spin.add(cm);
    const br = []; for (let i = 0; i <= 6; i++) { const k = i / 6, r = mix(.09, .342, k), tw = mix(.35, 1.05, k), ch = mix(.045, .075, sin(k * PI * .7)), row = []; for (const e of [-1, -.4, .4, 1]) row.push([.17 + e * ch * cos(tw), r, e * ch * sin(tw) + .02 * k * k]); br.push(row); }
    const bg = surface(br, false);
    for (let i = 0; i < 22; i++) { const b = new T.Mesh(bg, blade); b.rotation.x = i / 22 * 2 * PI; b.userData.solid = true; spin.add(b); }
    add(g, foil([[.95, -.29, 1.72 * s, 1.75, .05], [.7, -.1, 1.72 * s, 1.5, .05]], true), grey, false, 1, 13); // pylon
  }

  // Points spread evenly over every surface
  const tri = [], a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(); let total = 0;
  for (const g of samples) { const p = g.attributes.position, x = g.index.array; for (let i = 0; i < x.length; i += 3) { a.fromBufferAttribute(p, x[i]); b.fromBufferAttribute(p, x[i + 1]); c.fromBufferAttribute(p, x[i + 2]); const area = b.clone().sub(a).cross(c.clone().sub(a)).length(); if (area > 1e-7) { total += area; tri.push([total, a.clone(), b.clone(), c.clone()]); } } }
  const P = new Float32Array(count * 3), S = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const r = Math.random() * total; let lo = 0, hi = tri.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; tri[m][0] < r ? lo = m + 1 : hi = m; }
    let u = Math.random(), v = Math.random(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const t = tri[lo];
    for (let k = 0; k < 3; k++) { const q = "xyz"[k]; P[i * 3 + k] = t[1][q] + u * (t[2][q] - t[1][q]) + v * (t[3][q] - t[1][q]); }
    for (let k = 0; k < 4; k++) S[i * 4 + k] = Math.random();
  }
  const pg = new T.BufferGeometry(); pg.setAttribute("position", new T.BufferAttribute(P, 3)); pg.setAttribute("seed", new T.BufferAttribute(S, 4));
  const points = new T.Points(pg, new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { sweep: { value: 9 }, time: { value: 0 }, size: { value: 1 }, wind: { value: 1 } },
    vertexShader: `attribute vec4 seed; uniform float sweep,time,size,wind; varying float al; varying vec3 col;
      void main(){ vec3 p=position; float on=smoothstep(sweep-.3,sweep+.5,position.x); al=on*(.35+.65*seed.x);
        float edge=on*(1.-smoothstep(sweep+.5,sweep+2.,position.x)); p+=(seed.xyz-.5)*edge*1.4;
        p+=.022*sin(time*1.3+seed.xyz*40.);
        float loose=step(.72,seed.w), life=fract(time*(.05+.09*seed.y)+seed.z);
        p.x-=loose*wind*life*7.; p.y+=loose*wind*life*life*(seed.x-.45)*2.4+loose*wind*life*.12*sin(p.x*1.6+time+seed.y*3.); p.z+=loose*wind*life*life*(seed.y-.5)*2.4;
        al*=mix(1.,.55*(1.-life),loose);
        col=mix(vec3(.55,.85,1.),vec3(1.,.72,.38),step(.86,seed.y)); 
        vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=size*(.6+1.5*seed.x*seed.x)*20./-m.z; }`,
    fragmentShader: `varying float al; varying vec3 col; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(col,al*smoothstep(.5,.12,d)); }`,
  }));
  points.frustumCulled = false; root.add(points);

  // Contrails
  const trail = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { on: { value: 0 } },
    vertexShader: "varying vec2 q; void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "varying vec2 q; uniform float on; void main(){float w=1.-abs(q.y*2.-1.);gl_FragColor=vec4(1.,1.,1.,on*smoothstep(0.,.75,w)*smoothstep(0.,.35,q.x)*smoothstep(1.,.985,q.x)*.85);}" });
  for (const s of [1, -1]) for (const up of [0, 1]) { const m = new T.Mesh(new T.PlaneGeometry(70, 1), trail); m.position.set(-36, -.72, 1.72 * s); if (up) m.rotation.x = PI / 2; m.scale.y = .8; m.frustumCulled = false; root.add(m); }

  return { root, parts, fans, mats, paper, line, points, trail };
}

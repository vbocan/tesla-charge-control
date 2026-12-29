// The 3D scene: a model of the house on a turntable, with the solar roof, the
// inverter and home battery on the front wall, the street's power line and the
// car. Energy runs along the wiring as moving pulses: their direction is the
// direction of the energy, their speed is the power as a share of the inverter's
// maximum output, on one scale for every wire. More power also makes the line thicker.
//
// app.js feeds it through window.EnergyScene.update() and keeps working without
// it: if WebGL or this module is missing, the page shows the same numbers as text.
//
// Units are metres, y is up. The front of the house faces south (+z), so east is
// +x, where the street runs. The ridge runs north to south: one string of nine
// panels lies on the east side of the roof and one on the west side.

import * as T from './vendor/three-0.184.0/three.module.min.js';
// The version in our own URL travels on, so a cache can't pair a new scene with an old car.
const { buildCar, CHARGE_PORT } = await import('./car.js' + new URL(import.meta.url).search);

const stage = document.getElementById('stage');
const canvas = document.getElementById('scene');
const labelLayer = document.getElementById('labels');
const leaderLayer = document.getElementById('leaders');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
renderer.toneMapping = T.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;

const scene = new T.Scene();
const camera = new T.PerspectiveCamera(26, 1, 1, 160);
const V = (x, y, z) => new T.Vector3(x, y, z);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;

// === Materials ===

const std = (color, roughness = .85, metalness = 0, extra = {}) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });

const M = {
  grass: std(0x87a06a, 1),
  soil: std(0xb9b3a6, .95),
  plinth: std(0xe9edef, .7),
  road: std(0x59626a, .95),
  kerb: std(0xb7bec2, .9),
  paving: std(0xc3c6c5, .92),
  line: std(0xf2f4f4, .8),
  wall: std(0xf1efe9, .9),
  wood: std(0xa8764a, .75),
  deck: std(0xb58a60, .8),
  roof: std(0x39424a, .55, .35),
  frame: std(0x2a3238, .5, .3),
  cabinet: std(0xf3f5f6, .38, .05),
  seam: std(0xaab2b8, .6),
  concrete: std(0xa6abab, .95),
  metal: std(0x707a82, .45, .7),
  leaf: std(0x5c8054, 1),
  leaf2: std(0x76935c, 1),
  bark: std(0x6b5544, 1),
  glass: new T.MeshPhysicalMaterial({ color: 0x1a2830, roughness: .08, metalness: .1, clearcoat: 1, emissive: 0xffb765, emissiveIntensity: 0 }),
  lampHead: std(0xdfe5e8, .5, 0, { emissive: 0xffcf8f, emissiveIntensity: 0 }),
};

function mesh(geo, mat, x = 0, y = 0, z = 0, parent = scene, shadow = true) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
const box = (w, h, d, mat, x, y, z, parent, shadow) => mesh(new T.BoxGeometry(w, h, d), mat, x, y, z, parent, shadow);

// A box with softened vertical and front edges, for the appliances on the wall.
function softBox(w, h, d, r, mat, x, y, z, parent = scene) {
  const s = new T.Shape(), a = w / 2, b = h / 2;
  s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r);
  s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b);
  s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
  const bevel = Math.min(.025, d / 4);
  const g = new T.ExtrudeGeometry(s, { depth: d - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 6 });
  g.translate(0, 0, -d / 2 + bevel);
  return mesh(g, mat, x, y, z, parent);
}

// === Ground: a round model base with the street along its east side ===

const R = 11.5;
{
  mesh(new T.CylinderGeometry(R, R, .3, 128), [M.soil, M.grass, M.soil], 0, -.15, 0, scene, false);
  mesh(new T.CylinderGeometry(R + .12, R - .15, .42, 128), M.plinth, 0, -.51, 0, scene, false);

  // A slice of the disc between two x values, slightly raised.
  const slice = (x0, x1, h, mat) => {
    const s = new T.Shape(), n = 24, r = R - .002;
    for (let i = 0; i <= n; i++) { const x = mix(x0, x1, i / n), z = Math.sqrt(Math.max(0, r * r - x * x)); i ? s.lineTo(x, z) : s.moveTo(x, z); }
    for (let i = n; i >= 0; i--) { const x = mix(x0, x1, i / n); s.lineTo(x, -Math.sqrt(Math.max(0, r * r - x * x))); }
    const g = new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false });
    g.rotateX(Math.PI / 2);
    return mesh(g, mat, 0, h, 0, scene, false);
  };
  slice(7.35, 10.7, .015, M.road);
  slice(6.2, 7.25, .07, M.paving);
  slice(7.22, 7.36, .09, M.kerb);
  for (let z = -5.6; z <= 5.7; z += 1.6) box(.1, .012, .8, M.line, 9.1, .022, z, scene, false);

  box(7.6, .05, 3.5, M.paving, 2.42, .03, 3.95, scene, false);        // drive
  for (let x = -.6; x < 6.2; x += 1.15) box(.02, .012, 3.5, M.kerb, x, .056, 3.95, scene, false);
  box(1.2, .05, 1.45, M.paving, 1.22, .03, 1.5, scene, false);        // path to the door
  box(5.6, .1, 1.75, M.deck, -2.45, .05, 1.7, scene, false);          // terrace
  for (let z = .95; z < 2.55; z += .2) box(5.6, .004, .015, M.bark, -2.45, .102, z, scene, false);
}

// === House ===

const HX = -.5, HW = 9, HD = 6, WALL_Z = .8, EAVE = 3.1, RIDGE = 5.5, RIDGE_Z = -2.2;
const SLOPE = Math.atan((RIDGE - EAVE) / (HW / 2));
const ROOF_LEN = (HW / 2 + .35) / Math.cos(SLOPE);

const CHIMNEY = V(HX, 6.5, -4.7);

const house = new T.Group();
scene.add(house);
const eastRoof = new T.Group(), westRoof = new T.Group();
{
  const s = new T.Shape();
  s.moveTo(-HW / 2, 0); s.lineTo(HW / 2, 0); s.lineTo(HW / 2, EAVE); s.lineTo(0, RIDGE); s.lineTo(-HW / 2, EAVE); s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: HD, bevelEnabled: false });
  g.translate(0, 0, -HD / 2);
  mesh(g, M.wall, HX, 0, RIDGE_Z, house);

  // In each side's own axes x runs along the ridge and z down the slope.
  for (const [side, turn] of [[eastRoof, Math.PI / 2], [westRoof, -Math.PI / 2]]) {
    side.position.set(HX, RIDGE, RIDGE_Z);
    side.rotation.set(SLOPE, turn, 0, 'YXZ');
    box(HD + .7, .14, ROOF_LEN, M.roof, 0, .07, ROOF_LEN / 2, side);
    const rib = new T.InstancedMesh(new T.BoxGeometry(.03, .05, ROOF_LEN), M.roof, 14);
    const m = new T.Matrix4();
    for (let i = 0; i < 14; i++) rib.setMatrixAt(i, m.makeTranslation(-HD / 2 - .33 + i * (HD + .66) / 13, .16, ROOF_LEN / 2));
    rib.castShadow = rib.receiveShadow = true;
    side.add(rib);
    house.add(side);
  }
  box(.3, .08, HD + .74, M.roof, HX, RIDGE + .15, RIDGE_Z, house);
  box(.6, 1.3, .6, M.wall, CHIMNEY.x, 5.85, CHIMNEY.z, house);
  box(.72, .08, .72, M.frame, CHIMNEY.x, 6.52, CHIMNEY.z, house);

  // Timber around the entrance.
  const slats = new T.InstancedMesh(new T.BoxGeometry(.1, 2.42, .05), M.wood, 22);
  const m = new T.Matrix4();
  for (let i = 0; i < 22; i++) slats.setMatrixAt(i, m.makeTranslation(.42 + i * .118, 1.23, WALL_Z + .03));
  slats.receiveShadow = true;
  house.add(slats);
}

function windowFront(x0, x1, y0, y1, mullions = 0) {
  const w = x1 - x0, h = y1 - y0, x = (x0 + x1) / 2, y = (y0 + y1) / 2, z = WALL_Z;
  box(w, h, .06, M.glass, x, y, z + .035, house, false);
  const t = .06;
  box(w + t, t, .12, M.frame, x, y1, z + .05, house); box(w + t, t, .12, M.frame, x, y0, z + .05, house);
  box(t, h, .12, M.frame, x0, y, z + .05, house); box(t, h, .12, M.frame, x1, y, z + .05, house);
  for (let i = 1; i <= mullions; i++) box(t, h, .1, M.frame, x0 + w * i / (mullions + 1), y, z + .05, house);
}
function windowSide(sign, z0, z1, y0, y1) {
  const x = HX + sign * HW / 2, w = z1 - z0, h = y1 - y0, z = (z0 + z1) / 2, y = (y0 + y1) / 2, t = .06;
  box(.06, h, w, M.glass, x + sign * .035, y, z, house, false);
  for (const yy of [y0, y1]) box(.12, t, w + t, M.frame, x + sign * .05, yy, z, house);
  for (const zz of [z0, z, z1]) box(.12, h, t, M.frame, x + sign * .05, y, zz, house);
}
windowFront(-2.15, .2, .12, 2.18, 1);
windowFront(2.05, 2.75, 1.0, 2.18);
windowFront(HX - .75, HX + .75, 3.45, 4.4, 1);
box(.95, 2.1, .07, M.frame, 1.2, 1.1, WALL_Z + .06, house);
box(.12, 1.7, .02, M.glass, .92, 1.15, WALL_Z + .105, house, false);
box(.03, .5, .05, M.metal, 1.56, 1.1, WALL_Z + .13, house);
windowSide(-1, -3.9, -2.5, .9, 2.2);
windowSide(-1, -1.5, -.3, .9, 2.2);
windowSide(1, -3.9, -2.7, .9, 2.2);
windowSide(1, -1.9, -1.3, .9, 2.2);
for (const x of [-3.2, -.6, 1.6]) {     // back windows
  box(1.2, 1.3, .06, M.glass, x, 1.55, RIDGE_Z - 3.035, house, false);
  box(1.32, .06, .12, M.frame, x, 2.22, RIDGE_Z - 3.05, house); box(1.32, .06, .12, M.frame, x, .9, RIDGE_Z - 3.05, house);
}

// === Solar panels: a string of nine on each side of the roof, three by three ===

const panelTexture = (() => {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 416;
  const g = c.getContext('2d');
  g.fillStyle = '#c3ccd3'; g.fillRect(0, 0, 256, 416);
  g.fillStyle = '#0a1a33'; g.fillRect(7, 7, 242, 402);
  const cw = 240 / 6, ch = 400 / 10;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 10; j++) {
    const x = 8 + i * cw, y = 8 + j * ch;
    g.fillStyle = (i + j) % 2 ? '#143058' : '#122b51';
    g.fillRect(x + 1.5, y + 1.5, cw - 3, ch - 3);
    g.fillStyle = 'rgba(190,210,230,.28)';
    for (const k of [.25, .5, .75]) g.fillRect(x + cw * k, y + 1.5, 1, ch - 3);
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  t.center.set(.5, .5); t.rotation = Math.PI / 2;      // the panels lie on their long side
  return t;
})();
const FIELD = 1.0;      // where the panels begin, down from the ridge
const [eastPanels, westPanels] = [eastRoof, westRoof].map(side => {
  const mat = new T.MeshPhysicalMaterial({ map: panelTexture, roughness: .6, metalness: 0, clearcoat: .2, clearcoatRoughness: .3, envMapIntensity: .3, emissive: 0xffb02e, emissiveMap: panelTexture, emissiveIntensity: 0 });
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) {
    box(1.7, .04, 1.04, [M.metal, M.metal, mat, M.metal, M.metal, M.metal], (c - 1) * 1.76, .25, FIELD + .52 + 1.08 * r, side);
  }
  side.updateMatrixWorld(true);
  return mat;
});
// A point on one side of the roof: how far north or south, how high above it, how far down.
const onRoof = (side, worldZ, y, down) => side.localToWorld(V((side === eastRoof ? -1 : 1) * (worldZ - RIDGE_Z), y, down));

// === Inverter, home battery and wall connector on the front wall ===

const INV = V(-3.0, 1.64, .95);
softBox(.58, .78, .24, .05, M.cabinet, INV.x, INV.y, INV.z);
box(.3, .13, .01, M.frame, INV.x, INV.y + .16, INV.z + .125, scene, false);

const BATT = V(-4.27, .1, 1.1);
for (let i = 0; i < 3; i++) softBox(1.0, .5, .44, .04, M.cabinet, BATT.x, BATT.y + .27 + i * .51, BATT.z);

// The battery's light column: ten steps, lit up to the state of charge.
const socBar = new T.ShaderMaterial({
  uniforms: { uSoc: { value: 0 }, uTime: { value: 0 }, uDir: { value: 0 }, uColor: { value: new T.Color() }, uNight: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `
    varying vec2 vUv; uniform float uSoc, uTime, uDir, uNight; uniform vec3 uColor;
    void main() {
      float lit = 1. - smoothstep(uSoc - .004, uSoc + .004, vUv.y);
      float step10 = fract(vUv.y * 10.);
      float gap = smoothstep(.06, .1, step10) * (1. - smoothstep(.9, .94, step10));
      float wave = uDir == 0. ? 0. : pow(fract(vUv.y * 1.3 - uTime * .55 * uDir), uDir > 0. ? 5. : .2) * (uDir > 0. ? 1. : .0)
        + (uDir < 0. ? pow(1. - fract(vUv.y * 1.3 + uTime * .55), 5.) : 0.);
      vec3 off = mix(vec3(.10, .13, .15), vec3(.03, .05, .07), uNight);
      vec3 on = uColor * (1. + wave * .9) + wave * .18;
      gl_FragColor = vec4(mix(vec3(.02, .03, .035), mix(off, on, lit), gap), 1.);
      #include <colorspace_fragment>
    }`,
});
mesh(new T.PlaneGeometry(.2, 1.36), socBar, BATT.x, BATT.y + .78, BATT.z + .225, scene, false);

const teslaParts = new T.Group();
scene.add(teslaParts);
const TWC = V(3.3, 1.38, .92);
softBox(.24, .52, .13, .05, M.cabinet, TWC.x, TWC.y, TWC.z, teslaParts);
box(.018, .3, .012, new T.MeshBasicMaterial({ color: 0x7ee2a8 }), TWC.x, TWC.y + .05, TWC.z + .07, teslaParts, false);
const coil = new T.Group();
for (let i = 0; i < 4; i++) {
  const c = mesh(new T.TorusGeometry(.2 + i * .012, .02, 10, 40), M.frame, TWC.x, TWC.y - .32, TWC.z + .02 + i * .03, coil);
  c.scale.y = 1.35;
}
teslaParts.add(coil);

const car = buildCar(T);
const CAR = V(1.7, .055, 3.95);
car.group.position.copy(CAR);
car.group.rotation.y = Math.PI;          // nose to the west, parked off the street
teslaParts.add(car.group);
const PORT = V(CAR.x - CHARGE_PORT[0], CAR.y + CHARGE_PORT[1], CAR.z - CHARGE_PORT[2]);

// === Street: poles, wires, a lamp ===

const POLE = V(6.62, 0, -5.4), POLE2 = V(6.62, 0, 7.4);
for (const p of [POLE, POLE2]) {
  mesh(new T.CylinderGeometry(.085, .15, 6.6, 16), M.concrete, p.x, 3.3, p.z);
  box(1.5, .1, .1, M.metal, p.x, 6.2, p.z);
  for (const dx of [-.65, 0, .65]) mesh(new T.CylinderGeometry(.045, .06, .2, 12), M.cabinet, p.x + dx, 6.35, p.z);
}
const wireMat = std(0x2c353b, .7);
function wire(a, b, sag, r = .014) {
  const mid = a.clone().add(b).multiplyScalar(.5);
  mid.y -= sag * 2;
  const m = mesh(new T.TubeGeometry(new T.QuadraticBezierCurve3(a, mid, b), 40, r, 6), wireMat);
  m.receiveShadow = false;
}
for (const dx of [-.65, 0, .65]) {
  wire(V(POLE.x + dx, 6.46, POLE.z), V(POLE2.x + dx, 6.46, POLE2.z), .45);
  for (const [p, s] of [[POLE, -1], [POLE2, 1]]) {
    const x = p.x + dx, end = s * Math.sqrt(R * R - x * x);
    if (Math.abs(end) > Math.abs(p.z)) wire(V(x, 6.46, p.z), V(x, 6.3, end), .05);
  }
}
const LAMP = V(6.62, 0, 1.4);
mesh(new T.CylinderGeometry(.04, .07, 4.2, 12), M.metal, LAMP.x, 2.1, LAMP.z);
box(.9, .05, .08, M.metal, LAMP.x + .4, 4.2, LAMP.z);
box(.5, .05, .16, M.lampHead, LAMP.x + .65, 4.16, LAMP.z);

// === Garden ===

function tree(x, z, h, mat, seed) {
  mesh(new T.CylinderGeometry(.07, .12, h * .5, 10), M.bark, x, h * .25, z);
  const rnd = n => { const s = Math.sin(seed * 91.7 + n * 47.3) * 43758.5; return s - Math.floor(s); };
  for (let i = 0; i < 5; i++) {
    const r = h * mix(.17, .25, rnd(i));
    const b = mesh(new T.IcosahedronGeometry(r, 4), mat, x + (rnd(i + 9) - .5) * h * .32, h * mix(.55, .85, i / 4), z + (rnd(i + 20) - .5) * h * .32);
    b.scale.y = .92;
  }
}
tree(-7.4, -5.2, 4.6, M.leaf, 1);
tree(-9.1, -2.2, 3.1, M.leaf2, 2);
tree(3.4, -8.3, 4.2, M.leaf2, 3);
tree(-2.6, -8.8, 3.4, M.leaf, 4);
tree(-8.6, 4.6, 2.6, M.leaf2, 5);
for (let i = 0; i < 9; i++) mesh(new T.IcosahedronGeometry(.36 + .06 * Math.sin(i * 5), 3), i % 2 ? M.leaf : M.leaf2, -5.7 - .12 * Math.sin(i * 3), .26, -4.9 + i * .62);
for (let i = 0; i < 5; i++) mesh(new T.IcosahedronGeometry(.3, 3), M.leaf, 4.75, .22, -4.4 + i * .55);

// === Wiring ===

// A path of straight runs with rounded corners, the way conduit is laid.
function conduit(points, radius = .12) {
  const path = new T.CurvePath();
  let from = points[0];
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i], a = points[i - 1].clone().sub(p), b = points[i + 1].clone().sub(p);
    const r = Math.min(radius, a.length() / 2, b.length() / 2);
    const p1 = p.clone().add(a.setLength(r)), p2 = p.clone().add(b.setLength(r));
    path.add(new T.LineCurve3(from, p1));
    path.add(new T.QuadraticBezierCurve3(p1, p, p2));
    from = p2;
  }
  path.add(new T.LineCurve3(from, points[points.length - 1]));
  return path;
}
const smooth = pts => new T.CatmullRomCurve3(pts, false, 'centripetal');

const FLOW_VERT = `
  uniform float uRadius; varying float vU; varying vec3 vN; varying vec3 vView;
  void main() {
    vU = uv.x;
    vec4 p = modelViewMatrix * vec4(position + normal * uRadius, 1.);
    vN = normalize(normalMatrix * normal); vView = normalize(-p.xyz);
    gl_Position = projectionMatrix * p;
  }`;
const FLOW_FRAG = `
  uniform vec3 uColor, uIdle; uniform float uLen, uPhase, uDir, uOn, uAlpha, uHalo, uNight;
  varying float vU; varying vec3 vN; varying vec3 vView;
  void main() {
    float d = fract((vU * uLen - uPhase) / 1.5);
    if (uDir < 0.) d = 1. - d;
    float pulse = pow(d, 2.6) * (1. - smoothstep(.955, 1., d));
    float facing = max(dot(normalize(vN), normalize(vView)), 0.);
    // By day the pulses are dark on a light line, by night bright on a dim one.
    vec3 line = mix(mix(uColor, vec3(1.), .14), uColor * .55, uNight);
    vec3 head = mix(uColor * .5, mix(uColor, vec3(1.), .7), uNight);
    vec3 c = mix(uIdle, mix(line, head, pulse), uOn);
    float a = uAlpha;
    if (uHalo > .5) { c = uColor * (1. + uNight * .5); a *= uOn * pow(facing, 2.2) * (.25 + .75 * pulse) * mix(.55, 1., uNight); }
    else c *= mix(.8, 1.04, facing);
    if (a < .004) discard;
    gl_FragColor = vec4(c, a);
    #include <colorspace_fragment>
  }`;

const flows = [];
function flow(key, curve, parent = scene) {
  const len = curve.getLength(), seg = Math.max(24, Math.round(len * 14));
  const shared = {
    uColor: { value: new T.Color() }, uIdle: { value: new T.Color() }, uLen: { value: len }, uPhase: { value: 0 },
    uDir: { value: 1 }, uOn: { value: 0 }, uNight: { value: 0 },
  };
  // The tube is built hair-thin; the shader inflates it to the thickness the power calls for.
  const geo = new T.TubeGeometry(curve, seg, .002, 12);
  const layer = (radius, alpha, halo, opts) => {
    const u = { ...shared, uRadius: { value: radius }, uAlpha: { value: alpha }, uHalo: { value: halo } };
    const m = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: u, vertexShader: FLOW_VERT, fragmentShader: FLOW_FRAG, ...opts }));
    m.frustumCulled = false;
    parent.add(m);
    return u;
  };
  const f = {
    key, shared, watts: 0, power: 0, on: 0,
    core: layer(.03, 1, 0, {}),
    halo: layer(.1, .5, 1, { transparent: true, depthWrite: false }),
    // Seen faintly through walls, so turning the house never hides where energy goes.
    ghost: layer(.03, .22, 0, { transparent: true, depthWrite: false, depthFunc: T.GreaterDepth }),
  };
  flows.push(f);
  return f;
}

function stringRun(side, invX, wallY) {
  const foot = FIELD + 3 * 1.08 + .14, edge = onRoof(side, 1.27, .24, foot);
  return [onRoof(side, -4.7, .24, foot), edge, V(edge.x, edge.y - .5, 1.27), V(edge.x, wallY, .9), V(invX, wallY, .9), V(invX, 2.0, .93)];
}

const F = {
  // Each string's cable runs along the foot of its panels, over the front edge of
  // the roof and down the front wall to the inverter. On the inverter's top the
  // cables stand in the order they part, so that none crosses another: west, home
  // (up to the attic window, above all the others), east, grid; the car leaves by the side.
  east: flow('solar', conduit(stringRun(eastRoof, -2.92, 2.96))),
  west: flow('solar', conduit(stringRun(westRoof, -3.22, 2.96))),
  batt: flow('battery', conduit([V(-3.0, 1.28, .95), V(-3.0, .72, .95), V(-3.8, .72, 1.05)])),
  grid: flow('grid', smooth([V(POLE.x, 5.75, POLE.z), V(5.7, 4.55, -3.9), V(4.95, 3.6, -2.2), V(4.47, 3.0, -.9)])),
  gridWall: flow('grid', conduit([V(4.47, 3.0, -.9), V(4.47, 2.74, -.9), V(4.09, 2.74, -.9), V(4.09, 2.74, .89), V(-2.77, 2.74, .89), V(-2.77, 2.0, .93)])),
  home: flow('home', conduit([V(-3.07, 2.0, .93), V(-3.07, 3.2, .89), V(HX, 3.2, .89), V(HX, 3.45, .89)])),
  car: flow('car', conduit([V(-2.72, 1.62, .95), V(-2.36, 1.62, .89), V(-2.36, 2.56, .89), V(TWC.x, 2.56, .89), V(TWC.x, 1.64, .92)]), teslaParts),
  cable: flow('car', smooth([V(TWC.x, 1.14, .96), V(3.32, .62, 1.12), V(3.6, .13, 1.6), V(4.5, .11, 2.5), V(4.92, .11, 3.7), V(4.86, .16, 4.95), V(4.45, .5, 5.32), V(3.98, .9, 5.2), PORT]), teslaParts),
};
const plug = mesh(new T.CapsuleGeometry(.045, .16, 6, 12), M.frame, PORT.x + .06, PORT.y, PORT.z + .08, teslaParts);
plug.rotation.set(Math.PI / 2 - .2, 0, -.5);

// === Light and sky ===

const sun = new T.DirectionalLight(0xffffff, 3);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 5, far: 60 });
sun.shadow.normalBias = .035;
sun.shadow.bias = -.0004;
sun.shadow.radius = 3;
const hemi = new T.HemisphereLight(0xffffff, 0x8a9a80, 1);
const porch = new T.PointLight(0xffb765, 0, 9, 1.8);
porch.position.set(-1, 1.9, 2.0);
const door = new T.PointLight(0xffb765, 0, 6, 1.8);
door.position.set(1.2, 2.3, 1.7);
const lamp = new T.PointLight(0xffcf8f, 0, 14, 1.7);
lamp.position.set(LAMP.x + .65, 4.0, LAMP.z);
scene.add(sun, hemi, porch, door, lamp);

// Looks through the day, keyed by how high the sun stands: 1 at noon, 0 on the
// horizon, below 0 at night.
const SKIES = [
  { e: -.35, top: '#0b1730', mid: '#1b2f52', low: '#2b4166', sun: '#a9c2ff', power: 1, hemi: .75, env: .4, glow: 1 },
  { e: -.08, top: '#22335c', mid: '#5b5d8a', low: '#c58f86', sun: '#ffb59a', power: .7, hemi: .65, env: .45, glow: .9 },
  { e: .08, top: '#5d83b4', mid: '#c9bfc4', low: '#f6cfa6', sun: '#ffb46e', power: 2.3, hemi: .85, env: .7, glow: .5 },
  { e: .4, top: '#79addb', mid: '#bfd9ea', low: '#eaf1f2', sun: '#ffe6c4', power: 3.2, hemi: 1, env: .9, glow: 0 },
  { e: 1, top: '#6da8dc', mid: '#b7d7ec', low: '#e8f2f6', sun: '#fff4e2', power: 3.5, hemi: 1.05, env: .95, glow: 0 },
].map(s => ({ ...s, top: new T.Color(s.top), mid: new T.Color(s.mid), low: new T.Color(s.low), sun: new T.Color(s.sun) }));

function skyAt(e) {
  let i = 0;
  while (i < SKIES.length - 2 && e > SKIES[i + 1].e) i++;
  const a = SKIES[i], b = SKIES[i + 1], t = clamp((e - a.e) / (b.e - a.e), 0, 1);
  const out = {};
  for (const k of ['top', 'mid', 'low', 'sun']) out[k] = a[k].clone().lerp(b[k], t);
  for (const k of ['power', 'hemi', 'env', 'glow']) out[k] = mix(a[k], b[k], t);
  return out;
}

const pmrem = new T.PMREMGenerator(renderer);
const envMat = new T.ShaderMaterial({
  side: T.BackSide,
  uniforms: { top: { value: new T.Color() }, low: { value: new T.Color() }, dir: { value: V(0, 1, 0) }, glow: { value: new T.Color() } },
  vertexShader: 'varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec3 p; uniform vec3 top, low, dir, glow;
    void main() { vec3 n = normalize(p);
      vec3 c = n.y > 0. ? mix(low, top, pow(n.y, .55)) : mix(low * .75, low * .35, min(1., -n.y * 3.));
      c += glow * pow(max(dot(n, dir), 0.), 40.) * 5.;
      gl_FragColor = vec4(c, 1.); }`,
});
const envScene = new T.Scene();
envScene.add(new T.Mesh(new T.SphereGeometry(20, 32, 24), envMat));
let envTarget = null;

// Colours of the flows; the same hues as the page's --solar, --batt, --grid, --car, --home.
const FLOW_COLORS = {
  day: { solar: '#e59a10', battery: '#12a878', grid: '#b53a94', car: '#1c7fd6', home: '#4c6474', idle: '#aeb8bd' },
  night: { solar: '#f0ac2c', battery: '#25c795', grid: '#dd6cc0', car: '#4aa6f5', home: '#d3dfe8', idle: '#4d5c70' },
};

// The direction to the sun, from its azimuth (clockwise from north) and elevation
// in degrees. North is -z. The sun stops just above the horizon: any lower and the
// shadows would run off the model.
const LOWEST_SUN = 5;
function sunDirection(az, el) {
  const a = az * Math.PI / 180, b = Math.max(LOWEST_SUN, el) * Math.PI / 180;
  return V(Math.sin(a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b));
}

let lightKey = '';
let darkUI = false;
let shadowGoal = 1;
// cloud is how sunny it is: 1 under a clear sky, towards 0 when overcast.
// Without a position (the switch held at day), the sun stands at mid-morning.
function setLight(clock, cloud) {
  const { h, rise, set, az = 138, el = 42 } = clock;
  const day = Math.max(.5, set - rise);
  const t = (h - rise) / day;
  // Below the horizon the same curve runs on, so dusk fades into night.
  const e = t >= 0 && t <= 1 ? Math.sin(Math.PI * t) : -Math.min(1, (t < 0 ? -t : t - 1) * day / 3);
  // Shadows are as strong as the sunshine; the moon's don't depend on it.
  shadowGoal = e < -.04 ? 1 : cloud;
  const key = e.toFixed(2) + '|' + cloud.toFixed(1) + '|' + az.toFixed(0) + '|' + el.toFixed(0);
  if (key === lightKey) return;
  lightKey = key;

  const s = skyAt(e), night = e < -.04;
  const dir = night ? V(-.55, .85, .5).normalize() : sunDirection(az, el);
  sun.position.copy(dir).multiplyScalar(32);
  sun.color.copy(s.sun);
  sun.intensity = s.power * (night ? 1 : mix(.45, 1, cloud));
  hemi.color.copy(s.mid).lerp(new T.Color('#ffffff'), night ? .1 : .4);
  hemi.groundColor.copy(s.low).multiplyScalar(.45);
  hemi.intensity = s.hemi * (night ? 1.5 : 1.1);
  M.glass.emissiveIntensity = s.glow * 1.5;
  M.lampHead.emissiveIntensity = s.glow * 3;
  porch.intensity = s.glow * 9; door.intensity = s.glow * 6; lamp.intensity = s.glow * 26;
  car.setLamps(0);
  car.setNight(s.glow);

  envMat.uniforms.top.value.copy(s.top); envMat.uniforms.low.value.copy(s.low);
  envMat.uniforms.dir.value.copy(dir); envMat.uniforms.glow.value.copy(s.sun).multiplyScalar(night ? .1 : 1);
  const next = pmrem.fromScene(envScene, .02);
  scene.environment = next.texture;
  scene.environmentIntensity = s.env;
  if (envTarget) envTarget.dispose();
  envTarget = next;

  // Below the model the sky runs out into the page's own background.
  const css = stage.style;
  const greyed = c => '#' + c.clone().lerp(new T.Color('#c9d2d8'), night ? 0 : (1 - cloud) * .55).getHexString();
  css.setProperty('--sky-top', greyed(s.top));
  css.setProperty('--sky-mid', greyed(s.mid));
  css.setProperty('--sky-low', greyed(s.low));

  darkUI = e < .02;
  const pal = FLOW_COLORS[darkUI ? 'night' : 'day'];
  for (const f of flows) {
    f.shared.uColor.value.set(pal[f.key]);
    f.shared.uIdle.value.set(pal.idle);
    f.shared.uNight.value = darkUI ? 1 : 0;
  }
  socBar.uniforms.uColor.value.set(pal.battery);
  socBar.uniforms.uNight.value = darkUI ? 1 : 0;
  renderer.shadowMap.needsUpdate = true;
}

// === State from the page ===

let presence = 1, presenceGoal = 1, plugged = true, socGoal = 0;

// Pulses move at SPEED_MAX metres a second at the inverter's maximum output, in
// proportion below it and no faster above it. SPEED_MIN only keeps a trickle
// (under about 200 W of 6 kW) from looking frozen.
const SPEED_MAX = 2.4, SPEED_MIN = .08;

function setFlow(f, watts, full) {
  f.watts = watts;
  f.power = clamp(Math.abs(watts) / full, 0, 1);
  if (Math.abs(watts) >= 50) f.shared.uDir.value = Math.sign(watts);
}

function update(s) {
  setLight(s.clock, s.cloud);
  setFlow(F.east, s.east, s.limit);
  setFlow(F.west, s.west, s.limit);
  eastPanels.emissiveIntensity = .55 * clamp(s.east / s.pvMax, 0, 1);
  westPanels.emissiveIntensity = .55 * clamp(s.west / s.pvMax, 0, 1);
  setFlow(F.batt, -s.batt, s.limit);          // the path runs from the inverter to the battery
  setFlow(F.grid, s.grid, s.limit);
  setFlow(F.gridWall, s.grid, s.limit);
  setFlow(F.home, s.home, s.limit);
  setFlow(F.car, s.car, s.limit);
  setFlow(F.cable, s.car, s.limit);
  socGoal = s.soc / 100;
  socBar.uniforms.uDir.value = s.batt < -10 ? 1 : s.batt > 10 ? -1 : 0;

  teslaParts.visible = s.tesla;
  if (plugged !== s.plugged) {
    plugged = s.plugged;
    renderer.shadowMap.needsUpdate = true;
  }
  presenceGoal = plugged ? 1 : .26;
  coil.visible = !plugged;
  plug.visible = plugged;
  for (const l of ['core', 'halo', 'ghost']) F.cable[l].uAlpha.value = plugged ? { core: 1, halo: .5, ghost: .22 }[l] : 0;
  for (const f of flows) f.shared.uIdle.value.set(s.gridDown && f.key === 'grid' ? '#d23b3b' : FLOW_COLORS[darkUI ? 'night' : 'day'].idle);
}

// === Camera: drag to turn, pinch or the buttons to zoom ===

// From the front and a little above, where both sides of the roof show.
const HOME_VIEW = { az: -.26, el: .5, zoom: 1, target: V(-.1, 1.75, .3) };
const VIEWS = {
  solar: { az: -.12, el: .95, zoom: 1.6, target: V(HX, 4.0, -2.1) },
  east: { az: .85, el: .72, zoom: 1.8, target: V(1.6, 4.0, -1.8) },
  west: { az: -.85, el: .72, zoom: 1.8, target: V(-2.6, 4.0, -1.8) },
  battery: { az: -.3, el: .2, zoom: 3.3, target: V(-3.5, 1.35, 1) },
  grid: { az: .62, el: .24, zoom: 1.75, target: V(4.4, 3.3, -2.2) },
  home: { az: -.12, el: .2, zoom: 1.9, target: V(-.5, 2.1, .8) },
  car: { az: -.62, el: .24, zoom: 2.7, target: V(2.0, .85, 3.6) },
};
const want = { ...HOME_VIEW, target: HOME_VIEW.target.clone() };
const cam = { ...HOME_VIEW, target: HOME_VIEW.target.clone() };
let focused = null, close = false, away = false, spin = false, spinVel = 0, usedAt = 0;
const RETURN_AFTER = 8000;                         // ms without a touch before the view goes back
const used = () => { usedAt = performance.now(); };

function goTo(v, name) {
  // Turn the short way round.
  const turns = Math.round((cam.az - v.az) / (2 * Math.PI)) * 2 * Math.PI;
  want.az = v.az + turns; want.el = v.el; want.zoom = v.zoom; want.target.copy(v.target);
  focused = name;
  spinVel = 0;
  used();
}
// Once the view has left the start, the page offers the way back.
function checkAway() {
  const turn = Math.abs(Math.sin((want.az - HOME_VIEW.az) / 2)) * 2;
  const now = focused !== null || turn > .05 || Math.abs(want.el - HOME_VIEW.el) > .05 || Math.abs(want.zoom - HOME_VIEW.zoom) > .05;
  if (now === away) return;
  away = now;
  stage.dispatchEvent(new CustomEvent('viewchange', { detail: { away } }));
}
const zoomBy = k => { want.zoom = clamp(want.zoom * k, .7, 6); used(); };

const story = stage.querySelector('.story');
let size = { w: 1, h: 1, left: 0, right: 0, top: 0, bottom: 0, air: 0, storyRight: 0, storyBottom: 0 };
function measure() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const cs = getComputedStyle(stage), px = n => parseFloat(cs.getPropertyValue(n)) || 0;
  size = { w, h, left: px('--pad-left'), right: px('--pad-right'), top: px('--pad-top'), bottom: px('--pad-bottom'), air: w < 700 ? 74 : 30, storyRight: 0, storyBottom: 0 };
  for (const el of story.children) {
    if (!el.offsetWidth) continue;
    size.storyRight = Math.max(size.storyRight, story.offsetLeft + el.offsetLeft + el.offsetWidth);
    size.storyBottom = Math.max(size.storyBottom, story.offsetTop + el.offsetTop + el.offsetHeight);
  }
  // On a phone or tablet the headline stands above the house, so a taller one pushes the model down.
  if (w <= 1020) size.top = Math.max(size.top, Math.min(size.storyBottom, h * .5));
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, quality));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  leaderLayer.setAttribute('viewBox', `0 0 ${w} ${h}`);
}

function placeCamera() {
  // The labels stand above the roof, on a phone in two rows; air is their room.
  const { w, h, left, right, bottom } = size, top = size.top + size.air;
  const availW = Math.max(120, w - left - right), availH = Math.max(120, h - top - bottom);
  const tan = Math.tan(camera.fov * Math.PI / 360);
  const dist = Math.max(12.6 * h / availH, (w < 700 ? 17.5 : 21.5) * h / availW) / (2 * tan) / cam.zoom;
  camera.position.set(
    cam.target.x + dist * Math.sin(cam.az) * Math.cos(cam.el),
    Math.max(.35, cam.target.y + dist * Math.sin(cam.el)),
    cam.target.z + dist * Math.cos(cam.az) * Math.cos(cam.el));
  camera.lookAt(cam.target);
  camera.near = Math.max(.3, dist - 30); camera.far = dist + 40;
  // Centre the model in the part of the stage the panel leaves free.
  camera.setViewOffset(w, h, (right - left) / 2, (bottom - top) / 2, w, h);
  camera.updateMatrixWorld();
}

const pointers = new Map();
let pinch = 0, moved = 0, movedAt = 0;
canvas.addEventListener('pointerdown', e => {
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  canvas.setPointerCapture(e.pointerId);
  moved = 0; spinVel = 0; pinch = 0;
  stage.classList.add('dragging');
});
canvas.addEventListener('pointermove', e => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch) { zoomBy(d / pinch); cam.zoom = want.zoom; }
    pinch = d;
    moved = Infinity;                                // lifting the fingers is not a tap
    return;
  }
  moved += Math.abs(dx) + Math.abs(dy);
  const k = 3.4 / Math.max(500, size.w);
  want.az -= dx * k * 1.6;
  spinVel = clamp(-dx * k * 1.6, -.035, .035);
  movedAt = e.timeStamp;
  if (e.pointerType === 'mouse' || e.pointerType === 'pen') want.el = clamp(want.el + dy * k, .05, 1.4);
});
const release = e => {
  if (!pointers.delete(e.pointerId)) return;
  used();
  pinch = 0;
  if (!pointers.size) stage.classList.remove('dragging');
};
canvas.addEventListener('pointerup', e => {
  release(e);
  if (e.timeStamp - movedAt > 80) spinVel = 0;       // let go at rest: no glide
  if (moved < 6) pick(e);
});
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('wheel', e => {          // plain scrolling belongs to the page
  if (!e.ctrlKey && !e.metaKey) return;
  e.preventDefault();
  zoomBy(Math.exp(-e.deltaY * .004));
}, { passive: false });
canvas.addEventListener('keydown', e => {
  const act = {
    ArrowLeft: () => { want.az -= .2; }, ArrowRight: () => { want.az += .2; },
    ArrowUp: () => { want.el = clamp(want.el + .1, .05, 1.4); }, ArrowDown: () => { want.el = clamp(want.el - .1, .05, 1.4); },
    '+': () => zoomBy(1.2), '=': () => zoomBy(1.2), '-': () => zoomBy(1 / 1.2), Escape: () => goTo(HOME_VIEW, null),
  }[e.key];
  if (!act) return;
  e.preventDefault();
  used();
  act();
});

// Clicking a part of the model does what clicking its label does.
const ray = new T.Raycaster();
const ZONES = [
  ['battery', new T.Box3(V(-4.9, 0, .8), V(-3.6, 1.9, 1.5))],
  ['car', new T.Box3(V(-.8, 0, 2.9), V(4.2, 1.75, 5.1))],
  ['grid', new T.Box3(V(5.8, 0, -6), V(7.5, 6.8, -4.8))],
  ['grid', new T.Box3(V(5.8, 0, 7), V(7.5, 6.8, 7.8))],
  ['east', new T.Box3(V(HX, 3.05, -5.5), V(4.4, 5.7, 1.2))],
  ['west', new T.Box3(V(-5.4, 3.05, -5.5), V(HX, 5.7, 1.2))],
  ['home', new T.Box3(V(-5, 0, -5.2), V(4, 3.05, 1))],
];
function pick(e) {
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
  let best = null, bestD = Infinity;
  const hit = V(0, 0, 0);
  for (const [name, b] of ZONES) {
    if (name === 'car' && !teslaParts.visible) continue;
    if (ray.ray.intersectBox(b, hit)) {
      const d = hit.distanceTo(ray.ray.origin);
      if (d < bestD) { bestD = d; best = name; }
    }
  }
  if (best && best !== focused) goTo(VIEWS[best], best);
}

// === Labels: HTML, tied to the model by a thin leader line ===

const ANCHORS = {
  // The total hangs over the ridge, with a line down to the panels on either side.
  solar: { at: V(HX, RIDGE + .2, -2.2), ends: [westRoof, eastRoof].map(side => onRoof(side, -2.2, .28, FIELD + .45)), dx: 0, dy: -92, phoneDy: -160 },
  east: { at: onRoof(eastRoof, -2.2, .28, FIELD + 1.6), dx: 56, dy: -96 },
  west: { at: onRoof(westRoof, -2.2, .28, FIELD + 1.6), dx: -60, dy: -96 },
  battery: { at: V(-4.4, 1.65, 1.1), dx: -128, dy: 46 },
  grid: { at: V(POLE.x, 6.3, POLE.z), dx: 30, dy: -54 },
  // On the attic window, where the house cable ends.
  home: { at: V(HX, 3.95, .9), dx: 0, dy: 0 },
  car: { at: V(2.3, .6, 4.95), dx: 34, dy: 86 },
};
const labels = [...labelLayer.querySelectorAll('[data-part]')].map(el => {
  // One line and dot for each point the label belongs to.
  const { at, ends = [at] } = ANCHORS[el.dataset.part];
  const leaders = ends.map(to => {
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('r', '3');
    line.dataset.of = dot.dataset.of = el.dataset.part;
    leaderLayer.append(line, dot);
    return { to, line, dot };
  });
  el.addEventListener('click', () => focused === el.dataset.part ? goTo(HOME_VIEW, null) : goTo(VIEWS[el.dataset.part], el.dataset.part));
  return { el, leaders, part: el.dataset.part, x: null, y: null, w: 0, h: 0 };
});
const labelSizes = new ResizeObserver(() => labels.forEach(l => { l.w = l.el.offsetWidth; l.h = l.el.offsetHeight; }));
labels.forEach(l => labelSizes.observe(l.el));

const tmp = V(0, 0, 0);
function placeLabels(dt) {
  const { w, h, left, right, top } = size;
  const bottom = close ? 72 : size.bottom;       // clear of the view buttons
  const k = w < 700 ? .62 : 1;
  const shown = [];
  for (const l of labels) {
    const a = ANCHORS[l.part];
    tmp.copy(a.at).project(camera);
    l.ax = (tmp.x + 1) / 2 * w; l.ay = (1 - tmp.y) / 2 * h;
    const off = l.ax < left - 30 || l.ax > w - right + 30 || l.ay < 30 || l.ay > h - (close ? 60 : 6);
    const show = l.w > 0 && !off && tmp.z < 1;
    l.el.classList.toggle('away', !show);
    for (const e of l.leaders) e.line.style.opacity = e.dot.style.opacity = show ? '' : 0;
    if (!show) { l.x = null; continue; }
    // The roof labels stand outward, also seen from behind, and clear of the panels close up.
    const roof = l.part === 'east' || l.part === 'west';
    const dx = roof ? a.dx * Math.cos(cam.az) : a.dx, dy = roof && focused === l.part ? -205 : w < 700 && !close && a.phoneDy || a.dy;
    l.tx = clamp(l.ax + dx * k, left + 10 + l.w / 2, w - right - 10 - l.w / 2);
    l.ty = clamp(l.ay + dy * k, (close ? 72 : top) + l.h / 2, h - Math.max(8, bottom) - l.h / 2);
    shown.push(l);
  }
  // Push overlapping labels apart along the shorter way.
  for (let pass = 0; pass < 16; pass++) {
    for (let i = 0; i < shown.length; i++) for (let j = i + 1; j < shown.length; j++) {
      const p = shown[i], q = shown[j];
      const ox = (p.w + q.w) / 2 + 8 - Math.abs(p.tx - q.tx), oy = (p.h + q.h) / 2 + 8 - Math.abs(p.ty - q.ty);
      if (ox <= 0 || oy <= 0) continue;
      if (oy < ox) { const s = p.ty < q.ty ? -oy / 2 : oy / 2; p.ty += s; q.ty -= s; }
      else { const s = p.tx < q.tx ? -ox / 2 : ox / 2; p.tx += s; q.tx -= s; }
    }
    for (const l of shown) {
      l.tx = clamp(l.tx, left + 10 + l.w / 2, w - right - 10 - l.w / 2);
      l.ty = clamp(l.ty, (close ? 72 : top) + l.h / 2, h - Math.max(8, bottom) - l.h / 2);
      // Stay clear of the headline.
      if (!close && l.tx - l.w / 2 < size.storyRight + 8 && l.ty - l.h / 2 < size.storyBottom + 8) l.ty = size.storyBottom + 8 + l.h / 2;
    }
  }
  const ease = 1 - Math.exp(-dt * 14);
  for (const l of shown) {
    l.x = l.x === null ? l.tx : mix(l.x, l.tx, ease);
    l.y = l.y === null || l.y === undefined ? l.ty : mix(l.y, l.ty, ease);
    l.el.style.transform = `translate(${(l.x - l.w / 2).toFixed(1)}px, ${(l.y - l.h / 2).toFixed(1)}px)`;
    for (const { to, line, dot } of l.leaders) {
      tmp.copy(to).project(camera);
      const x = (tmp.x + 1) / 2 * w, y = (1 - tmp.y) / 2 * h;
      const inside = Math.abs(x - l.x) < l.w / 2 && Math.abs(y - l.y) < l.h / 2;
      // From the nearest point of the label's edge to the anchor.
      const ex = clamp(x, l.x - l.w / 2 + 14, l.x + l.w / 2 - 14), ey = y > l.y ? l.y + l.h / 2 : l.y - l.h / 2;
      line.setAttribute('d', inside ? '' : `M${ex.toFixed(1)} ${ey.toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}`);
      dot.setAttribute('cx', x.toFixed(1)); dot.setAttribute('cy', y.toFixed(1));
      dot.style.opacity = inside ? 0 : '';
    }
  }
}

// === Loop: runs only while the scene can be seen ===

let quality = 2, slow = 0, visible = true, running = false, queued = 0, last = 0, time = 0;

function frame(now) {
  queued = requestAnimationFrame(frame);
  // The first frame's time can be a little before the moment the loop was started.
  const dt = clamp((now - last) / 1000, 0, .1);
  last = now;
  time += dt;

  // On a slow device draw fewer pixels rather than fewer frames.
  if (dt > .034 && dt < .1) slow++; else slow = Math.max(0, slow - 1);
  if (slow > 50 && quality > 1) { quality = Math.max(1, quality - .5); slow = 0; measure(); }

  const still = reducedMotion.matches;
  if (!pointers.size) {
    if (Math.abs(spinVel) > 1e-4) { want.az += spinVel; spinVel *= Math.exp(-dt * 5); }
    if (spin && !still) want.az += dt * .12;
  }
  checkAway();
  // Left alone, it goes back by itself; not under a finger, nor while it is set to turn.
  if (away && !pointers.size && !spin && performance.now() - usedAt > RETURN_AFTER) goTo(HOME_VIEW, null);
  const ease = still ? 1 : 1 - Math.exp(-dt * (pointers.size ? 18 : 4.2));
  for (const k of ['az', 'el', 'zoom']) cam[k] = mix(cam[k], want[k], ease);
  cam.target.lerp(want.target, ease);

  const soft = 1 - Math.exp(-dt * 3);
  for (const f of flows) {
    const live = Math.abs(f.watts) >= 50 ? 1 : 0;
    f.on = mix(f.on, live, soft);
    f.shared.uOn.value = f.on;
    const p = f.shown = mix(f.shown || 0, live ? f.power : 0, soft);
    const r = .03 + .062 * Math.sqrt(p);
    f.core.uRadius.value = f.ghost.uRadius.value = r;
    f.halo.uRadius.value = r + .05 + .12 * Math.sqrt(p);
    if (!still) f.shared.uPhase.value += f.shared.uDir.value * dt * Math.max(SPEED_MAX * p, SPEED_MIN * f.on);
  }
  sun.shadow.intensity = mix(sun.shadow.intensity, shadowGoal, soft);
  const u = socBar.uniforms;
  u.uSoc.value = mix(u.uSoc.value, socGoal, soft);
  if (still) u.uDir.value = 0; else u.uTime.value = time;
  if (Math.abs(presence - presenceGoal) > .001) {
    presence = Math.abs(presence - presenceGoal) < .01 ? presenceGoal : mix(presence, presenceGoal, soft);
    car.setPresence(presence);
    renderer.shadowMap.needsUpdate = true;
  }

  // Close up, the model fills the stage: the page takes its headline out of the way.
  if (close !== want.zoom > 1.25) { close = !close; stage.classList.toggle('close', close); }

  placeCamera();
  renderer.render(scene, camera);
  placeLabels(dt);
}
function setRunning() {
  const go = visible && !document.hidden;
  if (go === running) return;
  running = go;
  // A hidden tab gets no frames, so the next one stays queued: cancel it, or
  // showing the page would start a second loop that moves everything once more.
  if (go) { last = performance.now(); queued = requestAnimationFrame(frame); }
  else cancelAnimationFrame(queued);
}
new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; setRunning(); }).observe(canvas);
document.addEventListener('visibilitychange', setRunning);
const resized = new ResizeObserver(measure);
resized.observe(canvas);
resized.observe(story);
// The car panel appears with the first reading and takes its share of the stage.
resized.observe(document.getElementById('teslaSection'));
canvas.addEventListener('webglcontextlost', () => { stage.classList.remove('has-scene'); });
canvas.addEventListener('webglcontextrestored', () => { stage.classList.add('has-scene'); lightKey = ''; });

// Until the first reading arrives, light the model to match the page's theme.
const lightTheme = document.documentElement.getAttribute('data-theme') === 'light';
setLight({ h: lightTheme ? 10.2 : .5, rise: 6, set: 20 }, 1);

stage.classList.add('has-scene');
measure();
if (!reducedMotion.matches) { cam.az = HOME_VIEW.az - .7; cam.el = .62; cam.zoom = .8; }   // settle in once, on load

window.EnergyScene = {
  update,
  reset: () => goTo(HOME_VIEW, null),
  zoom: zoomBy,
  setSpin(on) { spin = on; used(); },
};
setRunning();
window.dispatchEvent(new Event('energyscene'));

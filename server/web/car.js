// The car in the 3D scene: a compact SUV with a Model Y silhouette, built in
// code so the page needs no model file. Everything is in metres, the car points
// along +x, y is up and the ground is at y = 0.
//
// The body is one smooth skin: a cross-section is swept from the tail to the
// nose, and the curves below say how high and how wide it is at each point.
// Glass, trim, lamps and door gaps are not separate parts. The fragment shader
// decides per pixel which of them it is painting, so they stay crisp at any zoom.

const NOSE = 2.375, TAIL = -2.375;
export const WHEEL_FRONT = 1.47, WHEEL_REAR = -1.42, WHEEL_R = 0.365;
// Where the cable plugs in: left rear corner (the left side is -z here).
export const CHARGE_PORT = [-1.9, 0.98, -0.925];

// Curve through [x, y] knots without overshoot (monotone cubic).
function curve(knots) {
  const xs = knots.map(k => k[0]), ys = knots.map(k => k[1]), n = xs.length;
  const d = [], m = [];
  for (let i = 0; i < n - 1; i++) d[i] = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
  return x => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] +
      (3 * t2 - 2 * t3) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

const topY = curve([[-2.375, .7], [-2.365, .88], [-2.345, 1.04], [-2.3, 1.16], [-2.23, 1.215], [-2.1, 1.25],
  [-1.8, 1.375], [-1.4, 1.51], [-1, 1.592], [-.5, 1.626], [-.1, 1.618], [.2, 1.55], [.55, 1.4], [1.0, 1.175],
  [1.13, 1.125], [1.5, 1.065], [1.9, .975], [2.17, .86], [2.31, .74], [2.375, .6]]);
const botY = curve([[-2.375, .5], [-2.25, .33], [-2, .25], [-1.4, .21], [1.5, .2], [2, .22], [2.25, .29], [2.375, .44]]);
const halfW = curve([[-2.375, 0], [-2.368, .24], [-2.345, .46], [-2.29, .66], [-2.18, .81], [-1.95, .905], [-1.5, .955],
  [-.8, .955], [.3, .95], [1.1, .955], [1.6, .945], [1.95, .885], [2.15, .79], [2.28, .64], [2.345, .44], [2.368, .24], [2.375, 0]]);
const beltY = curve([[-2.375, .64], [-2.345, .93], [-2.24, 1.08], [-2, 1.14], [-1.5, 1.15], [-.6, 1.11], [.3, 1.065],
  [1, 1.03], [1.6, .97], [2, .875], [2.25, .735], [2.375, .54]]);
const railY = curve([[-2.375, .68], [-2.345, .98], [-2.24, 1.145], [-2.05, 1.205], [-1.8, 1.295], [-1.4, 1.42], [-1, 1.495],
  [-.5, 1.528], [-.05, 1.51], [.25, 1.43], [.62, 1.26], [1.02, 1.075], [1.15, 1.055], [1.6, 1.015], [2, .91], [2.25, .765], [2.375, .57]]);
const railZ = curve([[-2.375, 0], [-2.345, .4], [-2.29, .56], [-2.18, .68], [-1.95, .7], [-1.4, .64], [-.6, .605], [0, .625],
  [.55, .7], [1.02, .8], [1.35, .775], [1.8, .7], [2.15, .58], [2.3, .42], [2.375, 0]]);

function bodyGeometry(THREE) {
  const STATIONS = 190, PER = 7;               // samples along the car; samples per control point
  const pos = [], sec = [], gap = [], idx = [];
  for (let i = 0; i <= STATIONS; i++) {
    // More stations near the nose and the tail, where the plan view turns.
    const x = NOSE * Math.sin((i / STATIONS - .5) * Math.PI);
    const w = halfW(x), b = botY(x), t = topY(x), by = Math.min(beltY(x), t - .005), ry = Math.min(railY(x), t - .003);
    const rz = Math.min(railZ(x), w * .93), h = by - b;
    const half = [
      [0, b], [w * .78, b + .005], [w * .95, b + h * .1], [w * .995, b + h * .42], [w, b + h * .74],
      [w * .935, by], [rz, ry], [rz * .6, t - (t - ry) * .26], [0, t],
    ];
    const pts = [];
    for (let k = 0; k <= 8; k++) pts.push(new THREE.Vector3(0, half[k][1], half[k][0]));
    for (let k = 7; k >= 1; k--) pts.push(new THREE.Vector3(0, half[k][1], -half[k][0]));
    const c = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
    const M = 16 * PER, v = new THREE.Vector3();
    for (let j = 0; j <= M; j++) {
      c.getPoint((j % M) / M, v);
      pos.push(x, v.y, v.z);
      const s = j / PER;
      sec.push(Math.min(s, 16 - s));
      gap.push(v.y - by, ry - v.y, rz - Math.abs(v.z));
    }
  }
  const row = 16 * PER + 1;
  for (let i = 0; i < STATIONS; i++) {
    for (let j = 0; j < row - 1; j++) {
      const a = i * row + j, b = a + 1, c = a + row, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aSec', new THREE.Float32BufferAttribute(sec, 1));
  g.setAttribute('aGap', new THREE.Float32BufferAttribute(gap, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // The first and last point of each ring are the same place: join their normals.
  const n = g.attributes.normal;
  for (let i = 0; i <= STATIONS; i++) {
    const a = i * row, b = a + row - 1;
    const v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), 0).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
  return g;
}

const BODY_PARS = /* glsl */`
  varying vec3 vP; varying float vS; varying vec3 vG;
  uniform float uLamps;
  float aa(float d) { float w = fwidth(d) + 1e-5; return clamp(.5 - d / w, 0., 1.); }   // 1 inside (d < 0)
  float seam(float d, float r) { return aa(abs(d) - r); }
  float boxd(vec2 p, vec2 c, vec2 h, float r) { vec2 q = abs(p - c) - h + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
`;

const BODY_MASKS = /* glsl */`
  float az = abs(vP.z);
  float dF = length(vP.xy - vec2(${WHEEL_FRONT.toFixed(3)}, ${WHEEL_R}));
  float dR = length(vP.xy - vec2(${WHEEL_REAR.toFixed(3)}, ${WHEEL_R}));
  float arch = min(dF, dR);
  if (az > .55 && vP.y < .95 && arch < .43) discard;

  // Side windows: between the belt line and the roof rail.
  float sideD = max(max(.028 - vG.x, .034 - vG.y), max(-1.78 - vP.x + (vP.y - 1.1) * .25, vP.x - .87));
  float side = aa(sideD) * step(4.9, vS) * step(vS, 6.05);
  // Windscreen, glass roof and rear window are one dark surface.
  float roofD = max(.03 - vG.z, max(vP.x - 1.01, -2.1 - vP.x));
  float roof = aa(roofD) * step(5.95, vS);
  float glass = max(side, roof);
  float pillar = side * max(seam(vP.x + .33 + (vP.y - 1.2) * .08, .035), seam(vP.x + 1.28 - (vP.y - 1.2) * .55, .014));
  float bands = roof * max(seam(vP.x - .16, .02), max(seam(vP.x + .52, .035), seam(vP.x + 1.3, .02)));

  // Black trim: wheel arches, sills, lower bumpers, cowl.
  float trim = aa(arch - .468) * step(.55, az) * step(vP.y, .95);
  trim = max(trim, aa(vP.y - .355) * step(.4, az));
  trim = max(trim, aa(max(boxd(vec2(az, vP.y), vec2(0., .36), vec2(.62, .075), .05), 1.9 - vP.x)));
  trim = max(trim, aa(max(vP.y - .47, vP.x + 2.02)));
  trim = max(trim, aa(max(max(1.01 - vP.x, vP.x - 1.075), .02 - vG.z)) * step(5.95, vS));

  // Panel gaps: doors, bonnet, tailgate.
  float onSide = step(2., vS) * step(vS, 5.02);
  float gaps = onSide * aa(vP.y * -1. + .34) * max(
    max(seam(vP.x - .74 + max(0., .62 - vP.y) * .25, .0045), seam(vP.x + .33, .0045)),
    seam(vP.x + 1.22 - smoothstep(.6, 1.12, vP.y) * -.22 - max(0., .72 - vP.y) * .55, .0045));
  gaps = max(gaps, step(5., vS) * step(1.08, vP.x) * step(vP.x, 2.1) * seam(vG.z - .02, .005));
  gaps = max(gaps, step(vP.x, -1.9) * step(vP.y, 1.15) * max(seam(az - .7, .005) * step(.62, vP.y), seam(vP.y - .62, .005) * step(az, .7)));
  float handle = onSide * max(aa(boxd(vP.xy, vec2(-.17, .965), vec2(.105, .013), .012)), aa(boxd(vP.xy, vec2(-1.05, .99), vec2(.105, .013), .012)));

  // Lamps.
  float hz = clamp((az - .46) / .4, 0., 1.);
  float headD = max(abs(vP.y - (.735 + .125 * hz)) - (.018 + .03 * hz), max(.46 - az, 1.86 - vP.x));
  float head = aa(headD);
  float tz = clamp((az - .4) / .45, 0., 1.);
  float tailD = max(abs(vP.y - (1.02 + .02 * tz)) - (.026 + .03 * tz), max(.4 - az, vP.x + 1.95));
  float tail = aa(tailD);
  float plate = max(aa(max(boxd(vec2(vP.z, vP.y), vec2(0., .8), vec2(.26, .055), .01), vP.x + 2.)),
                    aa(max(boxd(vec2(vP.z, vP.y), vec2(0., .46), vec2(.26, .05), .01), 2. - vP.x)));
`;

function bodyMaterial(THREE, uniforms) {
  const m = new THREE.MeshPhysicalMaterial({
    color: 0x0d3f86, metalness: .55, roughness: .34, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.25,
  });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSec; attribute vec3 aGap; varying vec3 vP; varying float vS; varying vec3 vG;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vS = aSec; vG = aGap;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + BODY_PARS)
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + BODY_MASKS + /* glsl */`
        vec3 c = diffuseColor.rgb;
        c = mix(c, vec3(.012), trim);
        c = mix(c, vec3(.008, .011, .016), glass);
        c = mix(c, vec3(.004), max(pillar, bands * .8));
        c = mix(c, c * .12, gaps * (1. - trim));
        c = mix(c, c * .45, handle);
        c = mix(c, vec3(.5, .54, .58), head);
        c = mix(c, vec3(.3, .004, .008), tail);
        c = mix(c, vec3(.72), plate);
        diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, .75, trim);
        roughnessFactor = mix(roughnessFactor, .05, glass);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor *= 1. - max(max(trim, glass), max(max(head, tail), plate));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += head * vec3(.9, .95, 1.) * uLamps * .9 + tail * vec3(.9, .02, .03) * (.03 + uLamps * .9);`)
      .replace('#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>')
      .replace('material.clearcoat = clearcoat;', 'material.clearcoat = clearcoat * (1. - trim);');
  };
  return m;
}

function wheel(THREE, mats) {
  const g = new THREE.Group();
  const w = .235, r = WHEEL_R, rim = .262;
  const prof = [[rim, -w / 2], [r - .03, -w / 2], [r - .006, -w / 2 + .02], [r, -w / 2 + .05], [r, w / 2 - .05], [r - .006, w / 2 - .02], [r - .03, w / 2], [rim, w / 2 - .012]]
    .map(p => new THREE.Vector2(p[0], p[1]));
  const tyre = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), mats.rubber);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(rim, rim, .05, 40), mats.dark);
  dish.position.y = w / 2 - .09;
  const lip = new THREE.Mesh(new THREE.TorusGeometry(rim - .008, .012, 10, 48), mats.rim);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = w / 2 - .02;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(.05, .06, .05, 24), mats.rim);
  hub.position.y = w / 2 - .045;
  g.add(tyre, dish, lip, hub);
  const spoke = new THREE.BoxGeometry(rim - .03, .026, .038);
  spoke.translate((rim - .03) / 2 + .02, 0, 0);
  for (let i = 0; i < 5; i++) {
    for (const k of [-1, 1]) {
      const s = new THREE.Mesh(spoke, mats.rim);
      s.position.y = w / 2 - .042;
      s.rotation.y = i * Math.PI * 2 / 5 + k * .15;
      g.add(s);
    }
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function buildCar(THREE) {
  const car = new THREE.Group();
  const uniforms = { uLamps: { value: 0 } };
  const paint = bodyMaterial(THREE, uniforms);
  const mats = {
    rubber: new THREE.MeshStandardMaterial({ color: 0x101214, roughness: .85 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x0a0b0d, roughness: .9 }),
    rim: new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: .32, metalness: .85 }),
    mirror: new THREE.MeshPhysicalMaterial({ color: 0x0d3f86, metalness: .55, roughness: .34, clearcoat: 1 }),
  };
  const body = new THREE.Mesh(bodyGeometry(THREE), paint);
  body.castShadow = true;
  car.add(body);

  // The inside of the skin and the underbody, seen through the wheel arches.
  const lining = new THREE.Mesh(body.geometry, new THREE.MeshBasicMaterial({ color: 0x050607, side: THREE.BackSide }));
  car.add(lining);
  const under = new THREE.Mesh(new THREE.BoxGeometry(4.1, .6, 1.2), mats.dark);
  under.position.y = .52;
  car.add(under);

  for (const x of [WHEEL_FRONT, WHEEL_REAR]) {
    for (const side of [-1, 1]) {
      const w = wheel(THREE, mats);
      w.rotation.x = side * Math.PI / 2;
      w.position.set(x, WHEEL_R, side * .815);
      car.add(w);
    }
  }
  for (const side of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), mats.mirror);
    m.scale.set(.075, .065, .105);
    m.position.set(.72, 1.12, side * 1.0);
    m.castShadow = true;
    car.add(m);
  }

  under.castShadow = false;
  const all = [paint, ...Object.values(mats)];
  return {
    group: car,
    setLamps(v) { uniforms.uLamps.value = v; },
    // 1 = solid; lower values leave a glassy outline, for a car that isn't plugged in.
    setPresence(v) {
      const ghost = v < .999;
      for (const m of all) {
        if (m.transparent !== ghost) { m.transparent = ghost; m.needsUpdate = true; }
        m.opacity = v;
      }
      lining.visible = !ghost;
      car.traverse(o => { if (o.isMesh) o.castShadow = !ghost; });
    },
  };
}

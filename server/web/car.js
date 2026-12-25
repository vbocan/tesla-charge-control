// The car in the 3D scene: a white Tesla Model Y Premium, the 2025 "Juniper"
// refresh, built in code so the page needs no model file. Everything is in
// metres, the car points along +x, y is up and the ground is at y = 0. Overall
// size and wheelbase follow the real one: 4.79 long, 1.62 high, 2.89 between axles.
//
// The body is one smooth skin: a cross-section is swept from the tail to the
// nose, and the curves below say how high and how wide it is at each point.
// Glass, trim, lamps and door gaps are not separate parts. The fragment shader
// decides per pixel which of them it is painting, so they stay crisp at any zoom.

const NOSE = 2.395;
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

const topY = curve([[-2.395, .5], [-2.39, .6], [-2.36, .7], [-2.345, .85], [-2.33, 1.02], [-2.315, 1.15], [-2.295, 1.215], [-2.26, 1.24],
  [-2.15, 1.256], [-1.95, 1.318], [-1.72, 1.405], [-1.36, 1.515], [-1, 1.59], [-.5, 1.624], [-.1, 1.615], [.2, 1.555], [.55, 1.415],
  [1.0, 1.2], [1.13, 1.15], [1.5, 1.085], [1.9, .995], [2.15, .912], [2.28, .85], [2.35, .795], [2.38, .74], [2.392, .62], [2.395, .5]]);
const botY = curve([[-2.395, .42], [-2.385, .34], [-2.3, .28], [-2, .24], [-1.4, .21], [1.5, .2], [2, .2], [2.25, .215], [2.36, .25], [2.388, .32], [2.395, .42]]);
const halfW = curve([[-2.395, 0], [-2.392, .34], [-2.375, .6], [-2.33, .745], [-2.22, .835], [-1.95, .908], [-1.5, .957],
  [-.8, .957], [.3, .95], [1.1, .957], [1.6, .95], [1.95, .9], [2.15, .82], [2.28, .7], [2.35, .54], [2.385, .32], [2.395, 0]]);
const beltY = curve([[-2.395, .47], [-2.385, .58], [-2.35, .72], [-2.33, .95], [-2.3, 1.07], [-2.2, 1.12], [-2, 1.165], [-1.5, 1.185], [-.6, 1.14], [.3, 1.095],
  [1, 1.06], [1.6, 1], [2, .905], [2.25, .8], [2.35, .725], [2.385, .62], [2.395, .47]]);
const railY = curve([[-2.395, .49], [-2.385, .62], [-2.35, .78], [-2.33, .99], [-2.3, 1.15], [-2.24, 1.19], [-2.05, 1.235], [-1.8, 1.31], [-1.4, 1.425], [-1, 1.495],
  [-.5, 1.528], [-.05, 1.51], [.25, 1.435], [.62, 1.27], [1.02, 1.1], [1.15, 1.08], [1.6, 1.035], [2, .945], [2.25, .835], [2.35, .765], [2.385, .66], [2.395, .49]]);
const railZ = curve([[-2.395, 0], [-2.385, .4], [-2.33, .62], [-2.2, .72], [-1.95, .71], [-1.4, .64], [-.6, .605], [0, .625],
  [.55, .7], [1.02, .8], [1.35, .79], [1.8, .73], [2.15, .63], [2.3, .48], [2.38, .24], [2.395, 0]]);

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
  uniform float uLamps, uNight;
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
  float fore = step(1.8, vP.x), aft = step(vP.x, -1.8);

  // Side windows: between the belt line and the roof rail, rising to a point at the back.
  float kick = 1.2 - max(0., vP.x + 1.2) * .12 + max(0., -1.2 - vP.x) * .3 + max(0., -1.42 - vP.x) * .55;
  float sideD = max(max(.028 - vG.x, .034 - vG.y), max(max(kick - vP.y, -1.72 - vP.x), vP.x - .84));
  float side = aa(sideD) * step(4.9, vS) * step(vS, 6.05);
  // Windscreen, glass roof and rear window are one dark surface.
  float roofD = max(.03 - vG.z, max(vP.x - 1.01, -1.98 - vP.x));
  float roof = aa(roofD) * step(5.95, vS);
  float glass = max(side, roof);
  float pillar = side * max(seam(vP.x + .35 + (vP.y - 1.2) * .1, .04), seam(vP.x + 1.17 - (vP.y - 1.2) * .3, .014));
  float bands = roof * max(seam(vP.x - .16, .02), seam(vP.x + 1.3, .014));

  // Black trim: wheel arches, sills, front lip, cowl.
  float trim = aa(arch - .468) * step(.55, az) * step(vP.y, .95);
  trim = max(trim, aa(vP.y - .325) * max(step(.4, az), fore));
  trim = max(trim, aa(max(max(1.01 - vP.x, vP.x - 1.075), .02 - vG.z)) * step(5.95, vS));
  // Front: the wide lower intake, and the slot at each end of the bumper.
  trim = max(trim, fore * aa(max(abs(vP.y - .375) - .05, az - .72 + (vP.y - .325) * 1.1)));
  // Rear: the black lower bumper, wider towards the ground.
  float skirtD = max(vP.y - .625, az - .6 - (.625 - vP.y) * .55);
  trim = max(trim, aft * step(vP.x, -2.05) * aa(skirtD));

  // Panel gaps: doors, bonnet, tailgate.
  float onSide = step(2., vS) * step(vS, 5.02);
  float gaps = onSide * aa(.325 - vP.y) * max(
    max(seam(vP.x - .98 + max(0., vP.y - .9) * .5, .0045), seam(vP.x + .25 + (vP.y - .7) * .13, .0045)),
    seam(vP.x + 1.2 - smoothstep(.75, 1.15, vP.y) * -.1 - max(0., .8 - vP.y) * .5, .0045));
  gaps = max(gaps, step(5., vS) * step(1.08, vP.x) * step(vP.x, 2.2) * seam(vG.z - .02, .005));
  gaps = max(gaps, step(vP.x, -2.05) * aa(.625 - vP.y) * step(vP.y, 1.) * seam(az - .63, .005));
  float handle = onSide * max(aa(boxd(vP.xy, vec2(-.06, .985), vec2(.1, .015), .014)), aa(boxd(vP.xy, vec2(-1.07, 1.03), vec2(.1, .015), .014)));
  // The dark camera wedge behind the front wheel arch.
  handle = max(handle, onSide * aa(max(abs(vP.y - .875 + (1.12 - vP.x) * .1) - .032 + max(0., 1.12 - vP.x) * .2, max(vP.x - 1.17, 1.01 - vP.x))));

  // Front light bar: a thin line across the nose that opens into a slim lamp at
  // each end. The low beams sit apart, in dark pods below it.
  float hz = clamp((az - .36) / .45, 0., 1.);
  hz *= hz * (3. - 2. * hz);
  float barD = max(abs(vP.y - (.792 + .06 * hz)) - (.011 + .023 * hz * (1.6 - .6 * hz)), 1.96 - vP.x);
  float bar = fore * aa(barD);
  float barRim = fore * aa(barD - .009);
  float lit = fore * aa(max(abs(vP.y - (.794 + .078 * hz)) - (.007 + .004 * hz), 1.99 - vP.x));   // the strip inside it
  float pod = fore * aa(max(max(abs(vP.y - .635) - .034, .53 + (.635 - vP.y) * .9 - az), 1.98 - vP.x));
  float beam = pod * aa(boxd(vec2(az, vP.y), vec2(.7, .64), vec2(.05, .014), .01));

  // Rear light bar: a black band around the tail with a recessed panel, and a
  // red line that lights the panel from under its upper edge.
  float bandD = max(abs(vP.y - 1.05) - .068, vP.x + 1.89 + (1.118 - vP.y) * .9);
  float open = aa(max(1.012 - vP.y, az - .44 + (vP.y - 1.) * .3));
  float band = aft * aa(bandD) * max(open, max(step(.44, az), step(1.012, vP.y)));
  float panel = band * aa(boxd(vec2(vP.z, vP.y), vec2(0., 1.044), vec2(.63, .034), .01));
  float tail = aft * aa(boxd(vec2(vP.z, vP.y), vec2(0., 1.072), vec2(.6, .013), .012));
  tail = max(tail, band * step(.7, az) * aa(boxd(vP.xy, vec2(-2.1, 1.06), vec2(.13, .022), .01)));
  float reflector = aft * aa(boxd(vec2(az, vP.y), vec2(.51, .575), vec2(.075, .014), .008)) * step(vP.x, -2.1);
  float plateD = min(max(boxd(vec2(vP.z, vP.y), vec2(0., .5), vec2(.26, .055), .01), vP.x + 2.),
                     max(boxd(vec2(vP.z, vP.y), vec2(0., .555), vec2(.26, .055), .01), 2. - vP.x));
  float plate = aa(plateD), frame = aa(plateD - .014);
`;

const PAINT = 0xd3d8dc;                       // white, held under the house walls so its shape still shows in full sun

const NIGHT_FILL = [.19, .165, .125];

function bodyMaterial(THREE, uniforms) {
  const m = new THREE.MeshPhysicalMaterial({
    color: PAINT, metalness: 0, roughness: .42, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: .9,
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
        c = mix(c, c * .16, gaps * (1. - trim));
        c = mix(c, vec3(.012), handle);
        c = mix(c, vec3(.01), max(max(barRim, frame), max(pod, band)));
        c = mix(c, vec3(.05, .058, .066), bar);
        c = mix(c, vec3(.74, .79, .84), max(lit, beam));
        c = mix(c, vec3(.045, .048, .052), panel);
        float red = max(tail, reflector);
        c = mix(c, vec3(.5, .006, .012), red);
        c = mix(c, vec3(.72), plate);
        float gloss = max(max(barRim, frame), max(pod, band)), lens = max(max(lit, beam), red);
        diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, .75, trim);
        roughnessFactor = mix(roughnessFactor, .2, gloss);
        roughnessFactor = mix(roughnessFactor, .05, glass);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor *= 1. - max(max(trim, glass), max(max(gloss, lens), plate));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += max(lit, beam) * vec3(.9, .95, 1.) * uLamps * .9 + tail * vec3(.9, .02, .03) * (.06 + uLamps * .9);
        // The blue night sky would turn white paint blue: a little neutral light keeps it white.
        totalEmissiveRadiance += diffuseColor.rgb * vec3(${NIGHT_FILL.join(', ')}) * uNight * (1. - max(max(trim, glass), max(gloss, lens)));`)
      .replace('#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>')
      .replace('material.clearcoat = clearcoat;', 'material.clearcoat = clearcoat * (1. - trim);');
  };
  return m;
}

// The dark 19-inch aero cover: five broad swept vanes, with a narrow blade
// between two slots in each gap.
function coverGeometry(THREE, R) {
  const R0 = .1, N = 10, shapes = [];
  const sweep = r => .5 * (r - R0) / (R - R0);           // how far a blade has turned at this radius
  const blade = (a0, inner, outer) => {
    const s = new THREE.Shape(), pts = [];
    const half = r => inner + (outer - inner) * Math.sin(Math.PI / 2 * (r - R0) / (R - R0));
    for (let k = 0; k <= N; k++) { const r = R0 + (R - R0) * k / N; pts.push([r, a0 + sweep(r) - half(r)]); }
    for (let k = 1; k < 8; k++) pts.push([R, a0 + sweep(R) + outer * (k / 4 - 1)]);
    for (let k = N; k >= 0; k--) { const r = R0 + (R - R0) * k / N; pts.push([r, a0 + sweep(r) + half(r)]); }
    s.setFromPoints(pts.map(([r, a]) => new THREE.Vector2(r * Math.cos(a), r * Math.sin(a))));
    shapes.push(s);
  };
  for (let i = 0; i < 5; i++) {
    blade(i * 2 * Math.PI / 5, .36, .4);
    blade((i + .5) * 2 * Math.PI / 5, .09, .1);
  }
  const hub = new THREE.Shape();
  hub.absarc(0, 0, .108, 0, Math.PI * 2);
  shapes.push(hub);
  return new THREE.ExtrudeGeometry(shapes, { depth: .012, bevelEnabled: true, bevelSize: .004, bevelThickness: .006, bevelOffset: -.004, bevelSegments: 2, curveSegments: 20 });
}

function wheel(THREE, mats) {
  const g = new THREE.Group();
  const w = .235, r = WHEEL_R, rim = .262;
  const prof = [[rim, -w / 2], [r - .03, -w / 2], [r - .006, -w / 2 + .02], [r, -w / 2 + .05], [r, w / 2 - .05], [r - .006, w / 2 - .02], [r - .03, w / 2], [rim, w / 2 - .012]]
    .map(p => new THREE.Vector2(p[0], p[1]));
  const tyre = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), mats.rubber);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(rim, rim, .05, 40), mats.dark);
  dish.position.y = w / 2 - .07;
  const lip = new THREE.Mesh(new THREE.TorusGeometry(rim - .008, .012, 10, 48), mats.rim);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = w / 2 - .02;
  const cover = new THREE.Mesh(coverGeometry(THREE, rim - .012), mats.rim);
  cover.rotation.x = -Math.PI / 2;
  cover.position.y = w / 2 - .046;
  g.add(tyre, dish, lip, cover);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function buildCar(THREE) {
  const car = new THREE.Group();
  const uniforms = { uLamps: { value: 0 }, uNight: { value: 0 } };
  const paint = bodyMaterial(THREE, uniforms);
  const mats = {
    rubber: new THREE.MeshStandardMaterial({ color: 0x101214, roughness: .85 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x0a0b0d, roughness: .9 }),
    rim: new THREE.MeshStandardMaterial({ color: 0x565c63, roughness: .42, metalness: .35 }),
    mirror: new THREE.MeshPhysicalMaterial({ color: PAINT, roughness: .42, clearcoat: 1, envMapIntensity: .9 }),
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
  // Mirrors: a painted shell on a black foot.
  const shell = new THREE.SphereGeometry(1, 28, 18), p = shell.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const f = c => Math.sign(c) * Math.pow(Math.abs(c), .62);
    p.setXYZ(i, f(p.getX(i)) * (1 - .18 * p.getZ(i)), f(p.getY(i)), f(p.getZ(i)));
  }
  shell.computeVertexNormals();
  for (const side of [-1, 1]) {
    const m = new THREE.Mesh(shell, mats.mirror);
    m.scale.set(.068, .062, .1);
    m.position.set(.67, 1.19, side * 1.01);
    m.rotation.y = side * -.12;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(.085, .026, .2), mats.dark);
    foot.position.set(.69, 1.118, side * .96);
    m.castShadow = foot.castShadow = true;
    car.add(m, foot);
  }

  under.castShadow = false;
  const all = [paint, ...Object.values(mats)];
  mats.mirror.emissive.setRGB(...NIGHT_FILL).multiply(mats.mirror.color);
  mats.mirror.emissiveIntensity = 0;
  return {
    group: car,
    setLamps(v) { uniforms.uLamps.value = v; },
    // 0 by day, 1 at night.
    setNight(v) { uniforms.uNight.value = mats.mirror.emissiveIntensity = v; },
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

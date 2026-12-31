// The drive unit on the home page: an original model, shaped only by what Lucid has
// published (one shaft line, inverter on top, differential inside the hollow rotor, a stepped
// planetary set on each side). Sizes and tooth counts are invented, but the motion is worked
// out from the teeth: 24, 32, 16 and 72 give exactly 7 to 1.
// Loaded by drive.js only when the section comes near. Runs without any page around it.
import {
  ACESFilmicToneMapping, BackSide, BoxGeometry, CatmullRomCurve3, Color, CylinderGeometry, DirectionalLight, ExtrudeGeometry, FrontSide, Group,
  InstancedMesh, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Path, PerspectiveCamera, Plane,
  PMREMGenerator, Raycaster, Scene, Shape, TubeGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const TAU = Math.PI * 2;
export const TEETH = { sun: 24, big: 32, small: 16, ring: 72 };
export const RATIO = 1 + (TEETH.big * TEETH.ring) / (TEETH.sun * TEETH.small);
export const SLOWED = 400;
const POLES = 4; // pole pairs
const MOD = (2 * 0.76) / TEETH.ring;
const ORBIT = ((TEETH.sun + TEETH.big) * MOD) / 2;

const rgb = (r, g, b) => new Color(`rgb(${r},${g},${b})`);
// The cut faces: the casting in the site's orange, then darker with each layer.
const CUT = { shell: rgb(233, 119, 59), stator: rgb(116, 52, 27), rotor: rgb(178, 84, 42) };

export function build(canvas) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.localClippingEnabled = true;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environmentIntensity = 0.5;
  const key = new DirectionalLight(rgb(255, 244, 230), 2.1);
  key.position.set(-3, 5, 6);
  const rim = new DirectionalLight(rgb(160, 190, 255), 1.1);
  rim.position.set(5, 2, -5);
  scene.add(key, rim);
  const camera = new PerspectiveCamera(17, 1, 1, 160);
  const unit = new Group();
  scene.add(unit);

  // A museum cutaway: three wedges of different width, so each layer shows past the last one.
  const wedge = (from, to) => ({ from, to, local: [new Plane(), new Plane()], world: [new Plane(), new Plane()] });
  const wedges = { shell: wedge(-58, 82), stator: wedge(-44, 66), rotor: wedge(-32, 52) };

  const parts = {};
  const part = (name) => {
    const g = new Group();
    g.userData.part = name;
    unit.add(g);
    parts[name] ||= { groups: [], mats: [] };
    parts[name].groups.push(g);
    return g;
  };
  const mat = (name, color, { metal = 0.9, rough = 0.36, cut, ...rest } = {}) => {
    const m = new MeshStandardMaterial({ color, metalness: metal, roughness: rough, side: FrontSide, ...rest });
    if (cut) { m.clippingPlanes = wedges[cut].world; m.clipIntersection = true; }
    m.userData = { color: m.color.clone(), cut };
    parts[name].mats.push(m);
    return m;
  };
  // Where a solid is cut, its far inside walls show. Painted flat, they read as the cut face.
  const cap = {};
  const capMat = (name, cut) => (cap[name + cut] ||= (() => {
    const m = new MeshBasicMaterial({ color: CUT[cut], toneMapped: false, side: BackSide, clippingPlanes: wedges[cut].world, clipIntersection: true });
    m.userData = { color: CUT[cut].clone() };
    parts[name].mats.push(m);
    return m;
  })());
  const add = (group, geometry, material) => {
    const mesh = new Mesh(geometry, material);
    group.add(mesh);
    if (material.userData.cut) group.add(new Mesh(geometry, capMat(group.userData.part || group.parent.userData.part, material.userData.cut)));
    return mesh;
  };
  const many = (group, geometry, material, spots) => {
    const o = new Object3D();
    const list = [material];
    if (material.userData.cut) list.push(capMat(group.userData.part, material.userData.cut));
    return list.map((m) => {
      const mesh = new InstancedMesh(geometry, m, spots.length);
      spots.forEach((s, i) => { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); s(o); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
      group.add(mesh);
      return mesh;
    })[0];
  };
  const around = (n, r, x, turn = 0) => Array.from({ length: n }, (_, i) => (o) => {
    const a = turn + (i / n) * TAU;
    o.position.set(x, Math.cos(a) * r, Math.sin(a) * r);
    o.rotation.x = a;
  });

  // Solids of revolution about the shaft. Points are [x, radius], listed as a closed loop.
  const spin = (loop, n = 96) => {
    const g = new LatheGeometry([...loop, loop[0]].map(([x, r]) => new Vector2(r, x)), n);
    g.rotateZ(-Math.PI / 2);
    // The loop's direction decides which side is out. Make that independent of how it was typed.
    let area = 0;
    loop.forEach(([x, r], i) => { const [x2, r2] = loop[(i + 1) % loop.length]; area += x * r2 - x2 * r; });
    if (area > 0) flip(g);
    return g;
  };
  const flip = (g) => {
    const ix = g.index;
    for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); }
    g.computeVertexNormals();
    return g;
  };
  const tube = (x1, x2, ri, ro, b = 0.012) => crisp2(spin([[x1, ri], [x2, ri], [x2, ro - b], [x2 - b, ro], [x1 + b, ro], [x1, ro - b]]));
  // Lathe normals smooth over hard corners. Split only the corners, keep the round smooth.
  function crisp2(g) {
    const n = g.toNonIndexed();
    const p = n.attributes.position; const q = n.attributes.normal;
    const a = new Vector3(); const b = new Vector3(); const c = new Vector3();
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
      const f = b.clone().sub(a).cross(c.clone().sub(a));
      if (f.lengthSq() < 1e-14) continue;
      f.normalize();
      const radial = Math.hypot(f.y, f.z);
      [a, b, c].forEach((v, k) => {
        const r = Math.hypot(v.y, v.z) || 1;
        const s = (f.y * v.y + f.z * v.z) >= 0 ? 1 : -1;
        q.setXYZ(i + k, f.x, (s * radial * v.y) / r, (s * radial * v.z) / r);
      });
    }
    return n;
  }

  // Flat shapes pushed along the shaft.
  const push = (shape, x1, x2, bevel = 0) => {
    const g = new ExtrudeGeometry(shape, { depth: x2 - x1 - bevel * 2, bevelEnabled: !!bevel, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 40 });
    // Shape x, y become the unit's y, z, so an angle in the shape is the angle about the shaft.
    const p = g.attributes.position; const q = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      p.setXYZ(i, p.getZ(i) + x1 + bevel, p.getX(i), p.getY(i));
      q.setXYZ(i, q.getZ(i), q.getX(i), q.getY(i));
    }
    return g;
  };
  const circle = (r, ShapeType = Path) => { const c = new ShapeType(); c.absarc(0, 0, r, 0, TAU, false); return c; };
  // A tooth sits at angle 0. Inner gears use the same outline, inside out.
  const teeth = (n, r, inner = false, m = (2 * r) / n, Type = Shape) => {
    const s = new Type();
    const out = r + m * (inner ? 1.15 : 0.95); const root = r - m * (inner ? 0.95 : 1.15);
    const step = TAU / n;
    // Half-widths of the metal at the root, the pitch circle and the tip, as parts of a pitch.
    const w = inner ? [[out, 0.36], [r, 0.24], [root, 0.13]] : [[root, 0.36], [r, 0.24], [out, 0.12]];
    const at = (a, d) => [Math.cos(a) * d, Math.sin(a) * d];
    for (let i = 0; i < n; i++) {
      const c = i * step;
      const line = [...w.map(([d, h]) => [c - h * step, d]), ...w.slice().reverse().map(([d, h]) => [c + h * step, d])];
      line.forEach(([a, d], k) => { const [x, y] = at(a, d); if (!i && !k) s.moveTo(x, y); else s.lineTo(x, y); });
    }
    s.closePath();
    return s;
  };
  const gear = (n, r, x1, x2, bore, holes = 0) => {
    const s = teeth(n, r);
    s.holes.push(circle(bore));
    for (let i = 0; i < holes; i++) {
      const a = ((i + 0.5) / holes) * TAU; const mid = (bore + r) / 2 - 0.005;
      const h = new Path(); h.absarc(Math.cos(a) * mid, Math.sin(a) * mid, (r - bore) * 0.21, 0, TAU, false); s.holes.push(h);
    }
    return push(s, x1, x2, 0.006);
  };
  // Big end at x1, narrowing toward x2: the point both gears share is the middle of the unit.
  // The teeth stand on the cone, not on the rim, so they lean toward that point.
  const bevel = (n, other, r, x1, x2, bore) => {
    const s = teeth(n, r, false, ((2 * r) / n) * 0.8); s.holes.push(circle(bore));
    const g = push(s, x1, x2);
    const p = g.attributes.position; const lean = Math.atan2(n, other); const way = Math.sign(x2 - x1);
    for (let i = 0; i < p.count; i++) {
      const d = Math.hypot(p.getY(i), p.getZ(i));
      const t = (p.getX(i) - x1) / (x2 - x1);
      if (d < bore * 1.02) continue;
      const off = d - r; const k = 1 - 0.42 * t;
      const d2 = (r + off * Math.cos(lean)) * k;
      p.setX(i, p.getX(i) + way * off * Math.sin(lean) * k);
      p.setY(i, (p.getY(i) / d) * d2); p.setZ(i, (p.getZ(i) / d) * d2);
    }
    if (way < 0) for (let i = 0; i < p.count; i += 3) for (const a of [p]) {
      const [x, y, z] = [a.getX(i), a.getY(i), a.getZ(i)];
      a.setXYZ(i, a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)); a.setXYZ(i + 1, x, y, z);
    }
    g.computeVertexNormals();
    return g;
  };

  // Housing: two castings that meet on a bolted flange.
  const castings = [-1, 1].map((side) => {
    const g = part('housing');
    const alloy = mat('housing', rgb(170, 168, 162), { metal: 0.85, rough: 0.5, cut: 'shell' });
    const loop = [[0, 1.05], [0, 1.24], [0.07, 1.24], [0.09, 1.15], [0.95, 1.15], [1.42, 1.08], [1.5, 1], [1.56, 0.5], [1.7, 0.42], [1.7, 0.3], [1.46, 0.3], [1.46, 0.86], [1.36, 1], [0.9, 1.05]];
    add(g, crisp2(spin(loop.map(([x, r]) => [x * side, r]))), alloy);
    many(g, new CylinderGeometry(0.075, 0.075, 0.13, 20).rotateZ(Math.PI / 2), alloy, around(10, 1.235, side * 0.066, 0.16));
    many(g, new BoxGeometry(0.86, 0.1, 0.035), alloy, around(20, 1.165, side * 0.5));
    if (side < 0) {
      const steel = mat('housing', rgb(66, 65, 64), { rough: 0.32, cut: 'shell' });
      many(g, new CylinderGeometry(0.042, 0.042, 0.05, 6).rotateZ(Math.PI / 2), steel, around(10, 1.235, -0.155, 0.16));
    }
    many(g, new CylinderGeometry(0.035, 0.035, 0.05, 6).rotateZ(Math.PI / 2), mat('housing', rgb(66, 65, 64), { rough: 0.32, cut: 'shell' }), around(8, 0.46, side * 1.7));
    // The ring gear is pressed into the casting, so it stays with it.
    const ring = circle(0.99, Shape);
    ring.holes.push(teeth(TEETH.ring, (TEETH.ring * MOD) / 2, true, MOD, Path));
    const [a, b] = [1.1, 1.29].map((x) => x * side).sort((p, q) => p - q);
    const steel = mat('housing', rgb(128, 128, 130), { rough: 0.3, cut: 'shell' });
    steel.flatShading = true;
    add(g, push(ring, a, b), steel);
    return g;
  });

  // Stator: a slotted iron stack, with copper that arches from slot to slot at both ends.
  const SLOTS = 48;
  const stator = part('stator');
  {
    const s = circle(1.02, Shape);
    const h = new Path();
    for (let i = 0; i < SLOTS; i++) {
      const c = ((i + 0.5) / SLOTS) * TAU; const w = (0.21 / SLOTS) * TAU;
      [[c - w * 2.3, 0.705], [c - w, 0.705], [c - w, 0.89], [c + w, 0.89], [c + w, 0.705]].forEach(([a, d], k) => {
        const [x, y] = [Math.cos(a) * d, Math.sin(a) * d];
        if (!i && !k) h.moveTo(x, y); else h.lineTo(x, y);
      });
    }
    h.closePath(); s.holes.push(h);
    const iron = mat('stator', rgb(62, 63, 66), { metal: 0.8, rough: 0.46, cut: 'stator' });
    iron.flatShading = true;
    add(stator, push(s, -0.55, 0.55), iron);
    const black = mat('stator', rgb(34, 34, 36), { metal: 0.6, rough: 0.55, cut: 'stator' });
    [-0.3, 0, 0.3].forEach((x) => add(stator, tube(x - 0.008, x + 0.008, 1.0, 1.032, 0.002), black));
  }
  const copper = mat('stator', rgb(255, 255, 255), { metal: 0.85, rough: 0.3, cut: 'stator' });
  const step = TAU / SLOTS;
  const hoop = (() => {
    const pt = (x, a, r) => new Vector3(x, Math.cos(a) * r, Math.sin(a) * r);
    const span = step * 5;
    return new TubeGeometry(new CatmullRomCurve3([pt(0.5, 0, 0.8), pt(0.58, 0, 0.8), pt(0.7, span * 0.28, 0.855), pt(0.775, span * 0.5, 0.835), pt(0.7, span * 0.72, 0.79), pt(0.58, span, 0.76), pt(0.5, span, 0.76)]), 26, 0.021, 7);
  })();
  const spots = Array.from({ length: SLOTS }, (_, i) => (o) => { o.rotation.x = (i + 0.5) * step; });
  const back = Array.from({ length: SLOTS }, (_, i) => (o) => { o.rotation.set((i + 0.5) * step, 0, 0); o.scale.x = -1; });
  const mirrored = hoop.clone(); { const ix = mirrored.index; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); } }
  const bars = many(stator, new BoxGeometry(1.1, 0.15, 0.034), copper, Array.from({ length: SLOTS }, (_, i) => (o) => {
    const a = (i + 0.5) * step; o.position.set(0, Math.cos(a) * 0.805, Math.sin(a) * 0.805); o.rotation.x = a;
  }));
  const coils = [bars, many(stator, hoop, copper, spots), many(stator, mirrored, copper, back)];
  const tint = new Color();
  coils.forEach((c) => { for (let i = 0; i < SLOTS; i++) c.setColorAt(i, tint); });

  // Cooling ring.
  const cooling = part('cooling');
  add(cooling, crisp2(spin([[0.83, 0.62], [0.87, 0.62], [0.87, 0.95], [0.93, 0.97], [0.93, 1.03], [0.83, 1.03]])), mat('cooling', rgb(196, 176, 140), { metal: 0.7, rough: 0.42, cut: 'stator' }));
  many(cooling, new CylinderGeometry(0.014, 0.02, 0.03, 10).rotateZ(Math.PI / 2), mat('cooling', rgb(120, 104, 80), { cut: 'stator' }), around(24, 0.79, 0.82));

  // Rotor: a hollow drum with its magnets showing at the ends.
  const rotor = part('rotor');
  add(rotor, tube(-0.52, 0.52, 0.45, 0.685, 0.01), mat('rotor', rgb(150, 151, 156), { rough: 0.34, cut: 'rotor' }));
  const magnet = [0, 1].map((k) => mat('rotor', k ? rgb(98, 122, 160) : rgb(176, 178, 186), { metal: 0.75, rough: 0.22, cut: 'rotor' }));
  [0, 1].forEach((k) => many(rotor, new BoxGeometry(1.07, 0.034, 0.17), magnet[k], Array.from({ length: POLES * 2 }, (_, i) => (o) => {
    const pole = (((i >> 1) * 2 + k) / (POLES * 2)) * TAU; const lean = i % 2 ? 1 : -1;
    const a = pole + lean * 0.155;
    o.position.set(0, Math.cos(a) * 0.59, Math.sin(a) * 0.59); o.rotation.x = a + lean * 0.5;
  })));
  const dark = mat('rotor', rgb(84, 84, 88), { rough: 0.5, cut: 'rotor' });
  [-1, 1].forEach((s) => add(rotor, tube(...[0.52 * s, 0.545 * s].sort((a, b) => a - b), 0.45, 0.5, 0.003), dark));

  // Differential: a pin fixed across the rotor, two small gears on it, one side gear per wheel.
  const diff = part('differential');
  const brass = mat('differential', rgb(214, 164, 92), { rough: 0.3 });
  const bright = mat('differential', rgb(196, 196, 200), { rough: 0.24 });
  brass.flatShading = true; bright.flatShading = true;
  const cage = new Group(); diff.add(cage);
  cage.add(new Mesh(new CylinderGeometry(0.05, 0.05, 0.94, 24), mat('differential', rgb(120, 120, 124), { rough: 0.25 })));
  const spiders = [1, -1].map((s) => {
    const g = new Group(); g.rotation.z = (s * Math.PI) / 2; cage.add(g); // shape axis x now points along the pin
    const m = new Mesh(bevel(10, 16, 0.17, 0.29, 0.169, 0.05), brass); g.add(m);
    m.rotation.x = Math.PI / 10; m.userData.s = s;
    return m;
  });
  const sides = [-1, 1].map((s) => {
    const g = new Group(); diff.add(g);
    const m = new Mesh(bevel(16, 10, 0.29, 0.17, 0.099, 0.06), bright);
    if (s < 0) m.rotation.z = Math.PI;
    g.add(m);
    const boss = new Mesh(new CylinderGeometry(0.2, 0.27, 0.09, 40).rotateZ((s * Math.PI) / 2), bright); boss.position.x = s * 0.215; g.add(boss);
    const shaft = new Mesh(new CylinderGeometry(0.1, 0.1, 0.78, 32).rotateZ(Math.PI / 2), mat('differential', rgb(150, 150, 154), { rough: 0.28 }));
    shaft.position.x = s * 0.56; g.add(shaft);
    return g;
  });

  // Gear sets, one per side: sun, three stepped planets, and the carrier that turns the wheel.
  const trains = [-1, 1].map((s) => {
    const g = part('gears');
    const steel = mat('gears', rgb(192, 193, 198), { rough: 0.26 }); steel.flatShading = true;
    const warm = mat('gears', rgb(206, 170, 112), { rough: 0.3 }); warm.flatShading = true;
    const plate = mat('gears', rgb(112, 112, 116), { rough: 0.42 });
    const x = (a, b) => [a * s, b * s].sort((p, q) => p - q);
    const sun = new Group(); g.add(sun);
    sun.add(new Mesh(gear(TEETH.sun, (TEETH.sun * MOD) / 2, ...x(0.9, 1.06), 0.09), warm));
    const carrier = new Group(); g.add(carrier);
    const planets = [0, 1, 2].map((k) => {
      const a = (k / 3) * TAU;
      const p = new Group(); p.position.set(0, Math.cos(a) * ORBIT, Math.sin(a) * ORBIT); carrier.add(p);
      const big = new Mesh(gear(TEETH.big, (TEETH.big * MOD) / 2, ...x(0.91, 1.05), 0.075, 6), steel);
      const small = new Mesh(gear(TEETH.small, (TEETH.small * MOD) / 2, ...x(1.05, 1.28), 0.06), steel);
      big.rotation.x = a + Math.PI - Math.PI / TEETH.big; small.rotation.x = a - Math.PI / TEETH.small;
      p.add(big, small);
      const pin = new Mesh(new CylinderGeometry(0.055, 0.055, 0.5, 20).rotateZ(Math.PI / 2), plate);
      pin.position.set(s * 1.14, p.position.y, p.position.z); carrier.add(pin);
      return p;
    });
    // A three-armed plate, so the gears behind it stay in view.
    const arm = new Shape();
    for (let i = 0; i <= 120; i++) {
      const a = (i / 120) * TAU; const r = 0.47 + 0.2 * Math.cos(a * 3);
      if (i) arm.lineTo(Math.cos(a) * r, Math.sin(a) * r); else arm.moveTo(r, 0);
    }
    carrier.add(new Mesh(push(arm, ...x(1.31, 1.39), 0.012), plate));
    const hub = new Mesh(new CylinderGeometry(0.2, 0.2, 0.46, 40).rotateZ(Math.PI / 2), plate); hub.position.x = s * 1.6; carrier.add(hub);
    carrier.add(new Mesh(tube(...x(1.8, 1.87), 0.1, 0.36), steel));
    const bolts = new InstancedMesh(new CylinderGeometry(0.036, 0.036, 0.05, 6).rotateZ(Math.PI / 2), plate, 6);
    const o = new Object3D();
    around(6, 0.27, s * 1.89).forEach((f, i) => { f(o); o.updateMatrix(); bolts.setMatrixAt(i, o.matrix); });
    carrier.add(bolts);
    const stub = new Mesh(new CylinderGeometry(0.1, 0.1, 0.5, 32).rotateZ(Math.PI / 2), steel); stub.position.x = s * 2.05; carrier.add(stub);
    return { g, sun, carrier, planets };
  });

  // Inverter: a box of electronics on top, three bars down to the copper.
  const inverter = part('inverter');
  {
    const lid = mat('inverter', rgb(44, 44, 47), { metal: 0.7, rough: 0.42 });
    const tray = mat('inverter', rgb(150, 148, 143), { metal: 0.85, rough: 0.48 });
    const plug = mat('inverter', rgb(232, 118, 58), { metal: 0.1, rough: 0.5 });
    const bus = mat('inverter', rgb(222, 158, 92), { rough: 0.28 });
    const box = (w, h, d, x, y, z, m, r = 0.05) => { const b = new Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m); b.position.set(x, y, z); inverter.add(b); };
    box(1.75, 0.16, 1.4, 0.18, 1.34, -0.1, tray);
    box(1.62, 0.24, 1.28, 0.18, 1.5, -0.1, lid);
    [-0.45, 0.8].forEach((x) => [-0.62, -0.14].forEach((z) => box(0.16, 0.44, 0.14, x, 1.12, z, tray, 0.02)));
    for (let i = 0; i < 9; i++) box(1.3, 0.05, 0.045, 0.18, 1.635, -0.58 + i * 0.12, lid, 0.015);
    [-0.13, 0.13].forEach((z) => { const c = new Mesh(new CylinderGeometry(0.075, 0.075, 0.22, 24).rotateZ(Math.PI / 2), plug); c.position.set(1.12, 1.47, z - 0.1); inverter.add(c); });
    [-0.16, 0, 0.16].forEach((z) => box(0.03, 0.62, 0.09, -0.74, 1.12, z, bus, 0.008));
    box(0.16, 0.03, 0.44, -0.69, 1.42, 0, tray, 0.01);
  }

  // Where each part goes when the unit is pulled apart, in shaft order.
  const slide = [[castings[0], -4.7], [trains[0].g, -2.7], [stator, -1.7], [cooling, -0.95], [rotor, 0.75], [diff, 2.35], [trains[1].g, 3.05], [castings[1], 4.95]];

  const state = { rpm: 0, bend: 0, open: 0, chosen: '', yaw: -0.62, pitch: 0.24, left: 0, right: 0 };
  const angle = { rotor: 0.3, left: 0.3, right: 0.3 };
  const live = { open: -1, bend: 0, yaw: -0.62, pitch: 0.24 };
  const smooth = (t) => t * t * (3 - 2 * t);
  let glow = 0;
  const pin = new Vector3();

  function pose() {
    const t = smooth(live.open);
    Object.values(cap).forEach((m) => { m.visible = t < 0.985; });
    slide.forEach(([g, x]) => { g.position.x = x * t; });
    inverter.position.set(-0.4 * t, 0.75 * t - 0.03, 0);
    Object.values(wedges).forEach((w) => {
      const mid = 12; const shut = 1 - t;
      const [a, b] = [mid + (w.from - mid) * shut, mid + (w.to - mid) * shut].map((d) => (d * Math.PI) / 180);
      // Angles run from the front (z) up to the top (y). Only what both planes reject is cut away.
      w.local[0].set(pin.set(0, -Math.cos(a), Math.sin(a)), t > 0.985 ? 9 : 0);
      w.local[1].set(pin.set(0, Math.cos(b), -Math.sin(b)), t > 0.985 ? 9 : 0);
    });
  }

  function fit() {
    const w = canvas.clientWidth; const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  function place() {
    const t = smooth(live.open);
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    const half = 2.3 + (6.7 - 2.3) * t; const tall = 1.62 + 1.05 * t;
    const c = Math.abs(Math.cos(live.yaw)); const s = Math.abs(Math.sin(live.yaw));
    const wide = half * c + 1.25 * s;
    const near = half * s;
    const d = Math.max(tall / tan, wide / (tan * camera.aspect)) + near * 0.62;
    camera.position.set(0, d * Math.sin(live.pitch), d * Math.cos(live.pitch));
    camera.lookAt(0, 0.2 + 0.05 * t, 0);
    unit.rotation.y = -live.yaw;
  }

  // Copper brightens where the current is. The pattern runs round the slots with the magnets.
  function current() {
    const on = parts.stator.dim ?? 1;
    for (let i = 0; i < SLOTS; i++) {
      const wave = Math.cos(POLES * ((i + 0.5) * step - angle.rotor));
      const hot = glow * Math.max(0, wave) ** 1.5; const cold = glow * Math.max(0, -wave) ** 1.5;
      tint.setRGB((0.62 + 2.6 * hot - 0.3 * cold) * on, (0.235 + 1.1 * hot - 0.12 * cold) * on, (0.1 + 0.22 * hot - 0.03 * cold) * on);
      coils.forEach((c) => c.setColorAt(i, tint));
    }
    coils.forEach((c) => { c.instanceColor.needsUpdate = true; });
  }

  function tick(dt) {
    const ease = (from, to, rate) => from + (to - from) * (1 - Math.exp(-dt * rate));
    if (live.open < 0) live.open = state.open;
    const go = dt / 1.25;
    live.open += Math.max(-go, Math.min(go, state.open - live.open));
    live.yaw = ease(live.yaw, state.yaw, 9);
    live.pitch = ease(live.pitch, state.pitch, 9);
    live.bend = ease(live.bend, state.bend, 7);
    glow = ease(glow, 0.25 + 0.75 * Math.min(1, state.rpm / 9000), 6);

    // The differential's pin turns with the rotor. The two wheels always average its speed.
    const w = ((state.rpm / 60) * TAU) / SLOWED;
    const wl = w * (1 + live.bend); const wr = w * (1 - live.bend);
    angle.rotor += w * dt; angle.left += wl * dt; angle.right += wr * dt;
    state.left = (state.rpm * (1 + live.bend)) / RATIO; state.right = (state.rpm * (1 - live.bend)) / RATIO;
    rotor.rotation.x = angle.rotor; cage.rotation.x = angle.rotor;
    spiders.forEach((m) => { m.rotation.x = Math.PI / 10 + m.userData.s * (angle.left - angle.rotor) * 1.6; });
    [angle.left, angle.right].forEach((a, i) => {
      sides[i].rotation.x = a;
      const { sun, carrier, planets } = trains[i];
      sun.rotation.x = a;
      carrier.rotation.x = a / RATIO;
      planets.forEach((p) => { p.rotation.x = -(a - a / RATIO) * (TEETH.sun / TEETH.big); });
    });

    Object.entries(parts).forEach(([name, p]) => {
      const want = !state.chosen || state.chosen === name ? 1 : 0.2;
      p.dim = ease(p.dim ?? 1, want, 9);
      p.mats.forEach((m) => {
        if (m !== copper) m.color.copy(m.userData.color).multiplyScalar(p.dim);
        if ('envMapIntensity' in m) m.envMapIntensity = p.dim;
      });
    });
    current();
    pose(); place();
    unit.updateMatrixWorld();
    Object.values(wedges).forEach((v) => v.local.forEach((l, i) => v.world[i].copy(l).applyMatrix4(unit.matrixWorld)));
    renderer.render(scene, camera);
  }

  const ray = new Raycaster(); const spot = new Vector2();
  const pick = (px, py) => {
    const b = canvas.getBoundingClientRect();
    spot.set(((px - b.left) / b.width) * 2 - 1, -((py - b.top) / b.height) * 2 + 1);
    ray.setFromCamera(spot, camera);
    const hit = ray.intersectObject(unit, true).find(({ object, point }) => {
      const planes = object.material.clippingPlanes;
      return !planes?.length || planes.some((p) => p.distanceToPoint(point) >= 0);
    });
    let o = hit?.object;
    while (o && !o.userData.part) o = o.parent;
    return o?.userData.part || '';
  };

  fit();
  return { state, tick, fit, pick, live };
}

// The drive unit on the home page: an original model, shaped after public photos and figures of
// Lucid's (one shaft line, inverter on top, differential inside the hollow rotor, a stepped
// planetary set on each side). Hidden shapes, sizes and tooth counts are invented, but the motion
// is worked out from the teeth: 24, 32, 16 and 72 give exactly 7 to 1.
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
// The cut faces: the casting in the site's orange, then plain steel further in.
const CUT = { shell: rgb(203, 196, 183), cover: rgb(66, 64, 62), stator: rgb(72, 75, 81), rotor: rgb(118, 120, 126) };

export function build(canvas) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.localClippingEnabled = true;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environmentIntensity = 0.62;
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
  const wedges = { shell: wedge(-64, 46), cover: wedge(-64, 46), stator: wedge(-50, 37), rotor: wedge(-38, 28) };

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
  // The grain of a rough casting, worked out per pixel, so it needs no picture and no mapping.
  const cast = (m, depth) => {
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGrain;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrain = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vGrain;
float gh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float gn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(gh(i),gh(i+vec3(1,0,0)),f.x),mix(gh(i+vec3(0,1,0)),gh(i+vec3(1,1,0)),f.x),f.y),mix(mix(gh(i+vec3(0,0,1)),gh(i+vec3(1,0,1)),f.x),mix(gh(i+vec3(0,1,1)),gh(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{vec3 g=vGrain*46.;float n=gn(g);vec3 d=vec3(gn(g+vec3(.35,0,0)),gn(g+vec3(0,.35,0)),gn(g+vec3(0,0,.35)))-n;
float far=clamp(1.4-length(fwidth(g)),0.,1.);normal=normalize(normal-d*${depth.toFixed(2)}*far);}`);
    };
    m.customProgramCacheKey = () => 'cast' + depth;
    return m;
  };
  // Where a solid is cut, its far inside walls show. Painted flat, they read as the cut face.
  const cap = {};
  const capMat = (name, cut) => (cap[name + cut] ||= (() => {
    const m = new MeshBasicMaterial({ color: CUT[cut], toneMapped: false, side: BackSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 6, clippingPlanes: wedges[cut].world, clipIntersection: true });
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
  const push = (shape, x1, x2, bevel = 0, twist) => {
    const g = new ExtrudeGeometry(shape, { depth: x2 - x1 - bevel * 2, bevelEnabled: !!bevel, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 40, steps: twist ? 6 : 1 });
    // Shape x, y become the unit's y, z, so an angle in the shape is the angle about the shaft.
    const p = g.attributes.position; const q = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      p.setXYZ(i, p.getZ(i) + x1 + bevel, p.getX(i), p.getY(i));
      q.setXYZ(i, q.getZ(i), q.getX(i), q.getY(i));
      if (twist) {
        const a = twist[0] * (p.getX(i) - twist[1]); const [y, z] = [p.getY(i), p.getZ(i)];
        p.setY(i, y * Math.cos(a) - z * Math.sin(a)); p.setZ(i, y * Math.sin(a) + z * Math.cos(a));
      }
    }
    if (twist) g.computeVertexNormals();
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
  const gear = (n, r, x1, x2, bore, holes, twist) => {
    const s = teeth(n, r);
    s.holes.push(circle(bore));
    for (let i = 0; i < holes; i++) {
      const a = ((i + 0.5) / holes) * TAU; const mid = (bore + r) / 2 - 0.005;
      const h = new Path(); h.absarc(Math.cos(a) * mid, Math.sin(a) * mid, (r - bore) * 0.21, 0, TAU, false); s.holes.push(h);
    }
    return push(s, x1, x2, 0.006, twist);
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

  // Shapes below follow Lucid's press photo of the unit taken apart and a visitor's photo of
  // one on show in the New York studio. x runs from the sand-cast gear housing to the other end.
  const BOLTS = ({ x, l, w }) => [...[-0.47, -0.2, 0.09, 0.3, 0.47].flatMap((k) => [[x + k * l, -w / 2 + 0.02], [x + k * l, w / 2 - 0.02]]), ...[-0.5, 0.05, 0.55].flatMap((z) => [[x - l / 2 + 0.02, z], [x + l / 2 - 0.02, z]])];
  const sand = (name = 'housing') => cast(mat(name, rgb(114, 112, 107), { metal: 0.6, rough: 0.56, cut: 'shell' }), 0.3);
  const die = (name = 'housing') => cast(mat(name, rgb(112, 114, 117), { metal: 0.75, rough: 0.46, cut: 'shell' }), 0.22);
  const ink = (name) => cast(mat(name, rgb(52, 52, 55), { metal: 0.45, rough: 0.42, cut: 'cover' }), 0.16);
  const order = (a, b) => [a, b].sort((p, q) => p - q);
  // A bolt ear: a rounded tab that grows out of the rim, with a hole through it.
  const ear = (r, size, hole, x1, x2) => {
    const s = new Shape();
    s.moveTo(r - 0.2, -size * 1.7); s.lineTo(r, -size); s.absarc(r, 0, size, -Math.PI / 2, Math.PI / 2, false); s.lineTo(r - 0.2, size * 1.7); s.closePath();
    const h = new Path(); h.absarc(r, 0, hole, 0, TAU, true); s.holes.push(h);
    return push(s, x1, x2, 0.012);
  };
  const turn = (list) => list.map((d) => (o) => { o.rotation.x = (d * Math.PI) / 180; });
  const block = (w, h, d, x, y, z, m, g, r = 0.03, tilt = 0) => {
    const b = add(g, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m);
    g.children.slice(m.userData.cut ? -2 : -1).forEach((c) => { c.position.set(x, y, z); c.rotation.x = tilt; });
    return b;
  };

  // Gear housing: a short sand casting. Long bolt posts run down it and carry the end cover.
  const SPLIT = -0.74;
  const gearbox = part('housing');
  const POSTS = [8, 52, 97, 140, 188, 231, 275, 318];
  {
    const alloy = sand();
    add(gearbox, crisp2(spin([[SPLIT, 1.04], [SPLIT, 1.18], [-0.82, 1.18], [-0.86, 1.09], [-1.1, 1.1], [-1.38, 1.05], [-1.42, 1.12], [-1.5, 1.12], [-1.5, 0.96], [-1.36, 0.96], [-1.34, 1], [-0.9, 1.04]])), alloy);
    add(gearbox, crisp2(spin([[-1.508, 0.97], [-1.508, 1.1], [-1.49, 1.1], [-1.49, 0.97]])), mat('housing', rgb(176, 174, 168), { rough: 0.3, cut: 'shell' }));
    many(gearbox, ear(1.18, 0.07, 0.034, -1.5, -1.4), alloy, turn(POSTS));
    many(gearbox, ear(1.15, 0.045, 0.02, -1.5, -1.42), alloy, turn([24, 68, 115, 158, 206, 250, 292, 338]));
    many(gearbox, ear(1.2, 0.07, 0.03, -0.84, SPLIT), alloy, turn([20, 58, 96, 134, 172, 210, 248, 286, 324]));
    many(gearbox, new CylinderGeometry(0.058, 0.066, 0.62, 20).rotateZ(Math.PI / 2), alloy, POSTS.map((d) => (o) => { const a = (d * Math.PI) / 180; o.position.set(-1.12, Math.cos(a) * 1.13, Math.sin(a) * 1.13); }));
    many(gearbox, new BoxGeometry(0.5, 0.1, 0.035), alloy, around(16, 1.1, -1.08, 0.5));
    [[30, 0.3, 0.16], [75, 0.34, 0.2], [112, 0.3, 0.12], [200, 0.3, 0.16], [262, 0.34, 0.2]].forEach(([d, l, w]) => {
      const a = (d * Math.PI) / 180;
      block(l, 0.09, w, -1.06, Math.cos(a) * 1.1, Math.sin(a) * 1.1, alloy, gearbox, 0.035, a);
    });
    // Black screw plugs on the flanks, the oil filler with its bright cap, and the blue connector.
    const dark = mat('housing', rgb(20, 20, 22), { metal: 0.3, rough: 0.5 });
    const steel = mat('housing', rgb(186, 186, 188), { rough: 0.25 });
    const pot = cast(mat('housing', rgb(114, 112, 107), { metal: 0.55, rough: 0.56 }), 0.3);
    const mount = (x, deg, r) => { const g = new Group(); const a = (deg * Math.PI) / 180; g.position.set(x, Math.cos(a) * r, Math.sin(a) * r); g.rotation.x = a; gearbox.add(g); return (geo, m, px, py, pz) => { const b = new Mesh(geo, m); b.position.set(px, py, pz); g.add(b); return b; }; };
    [[-1.1, 296]].forEach(([x, d]) => { const put = mount(x, d, 1.1); put(new CylinderGeometry(0.13, 0.15, 0.1, 32), pot, 0, 0.03, 0); put(new CylinderGeometry(0.105, 0.115, 0.07, 32), dark, 0, 0.11, 0); put(new CylinderGeometry(0.035, 0.035, 0.02, 6), steel, 0, 0.14, 0); });
    {
      const put = mount(-1.14, 322, 1.06);
      put(new CylinderGeometry(0.15, 0.2, 0.2, 32), pot, 0, 0.06, 0);
      put(new CylinderGeometry(0.1, 0.1, 0.2, 32), steel, 0, 0.24, 0);
      put(new CylinderGeometry(0.155, 0.155, 0.1, 40), steel, 0, 0.38, 0);
      put(new CylinderGeometry(0.135, 0.135, 0.012, 40), mat('housing', rgb(120, 120, 122), { rough: 0.5 }), 0, 0.434, 0);
    }
    const blue = mat('housing', rgb(28, 88, 186), { metal: 0, rough: 0.42 });
    const put = mount(-1.16, 34, 1.07);
    put(new CylinderGeometry(0.15, 0.18, 0.1, 32), pot, 0, 0.04, 0);
    put(new RoundedBoxGeometry(0.19, 0.2, 0.19, 3, 0.025), blue, 0, 0.17, 0);
    put(new RoundedBoxGeometry(0.24, 0.1, 0.24, 3, 0.03), blue, 0, 0.29, 0);
    put(new BoxGeometry(0.17, 0.02, 0.17), dark, 0, 0.335, 0);
    [-0.19, 0.19].forEach((z) => put(new CylinderGeometry(0.036, 0.036, 0.05, 6), steel, 0, 0.09, z));
  }

  // Motor housing: one smooth casting, closed at the far end, with the inverter's deck on top.
  const DECK = { x: 0.3, l: 2.24, w: 2.06 };
  const barrel = part('housing');
  const webs = new Group(); // ribs on the inside of the closed end
  {
    const alloy = die();
    add(barrel, crisp2(spin([[SPLIT, 1.05], [SPLIT, 1.18], [-0.64, 1.18], [-0.6, 1.11], [-0.1, 1.13], [0.5, 1.12], [1.12, 1.08], [1.16, 1.1], [1.22, 1.1], [1.25, 1.06], [1.3, 1.06], [1.33, 1.14], [1.4, 1.14], [1.4, 0.98], [1.3, 0.98], [1.26, 1.03]])), alloy);
    many(barrel, ear(1.2, 0.07, 0.03, SPLIT, -0.62), alloy, turn([20, 58, 96, 134, 172, 210, 248, 286, 324]));
    many(barrel, new CylinderGeometry(0.062, 0.062, 0.24, 20).rotateZ(Math.PI / 2), alloy, [58, 96, 134, 172, 210, 248, 286].map((d) => (o) => { const a = (d * Math.PI) / 180; o.position.set(-0.56, Math.cos(a) * 1.18, Math.sin(a) * 1.18); }));
    many(barrel, ear(1.17, 0.07, 0.035, 1.3, 1.4), alloy, turn([15, 75, 105, 135, 165, 195, 225, 255, 285, 345]));
    // Two raised bands, flat pads and the little staple-shaped lugs, in rows round the barrel.
    add(barrel, tube(0.86, 0.9, 1.08, 1.118, 0.008), alloy); add(barrel, tube(-0.44, -0.41, 1.1, 1.135, 0.008), alloy);
    const pad = (x, l, w, h) => new RoundedBoxGeometry(l, h, w, 2, 0.02).translate(x, 0, 0);
    const rows = [72, 112, 152, 208, 248, 288];
    const at = (list, r) => list.map((d) => (o) => { const a = (d * Math.PI) / 180; o.position.set(0, Math.cos(a) * r, Math.sin(a) * r); o.rotation.x = a; });
    many(barrel, pad(0.24, 0.17, 0.44, 0.05), alloy, at(rows.map((d) => d + 6), 1.13));
    many(barrel, pad(0.98, 0.3, 0.42, 0.06), alloy, at([80, 130, 180, 230, 280], 1.085));
    [0.02, 0.5].forEach((x) => {
      many(barrel, pad(x, 0.17, 0.05, 0.09), alloy, at(rows.map((d) => d - 8), 1.14));
      [-0.065, 0.065].forEach((k) => many(barrel, pad(x + k, 0.04, 0.2, 0.07), alloy, at(rows.map((d) => d - 3), 1.14)));
    });
    // The neck between barrel and deck: hollowed sides, end plates with holes, webs between.
    const neck = (flank, low) => { const s = new Shape(); s.moveTo(1.3, -1); s.lineTo(1.3, 1); s.lineTo(1.2, 0.98); s.quadraticCurveTo(0.96, flank, low, 0.84); s.absarc(0, 0, 1.085, 0.86, -0.86, true); s.lineTo(low, -0.84); s.quadraticCurveTo(0.96, -flank, 1.2, -0.98); s.closePath(); return s; };
    add(barrel, push(neck(0.8, 0.74), -0.7, 1.3), alloy);
    [[-0.72, -0.64], [0.1, 0.14], [0.62, 0.66], [1.3, 1.38]].forEach(([a, b], i) => add(barrel, push(neck(i % 3 ? 0.9 : 0.97, 0.7), a, b), alloy));
    many(barrel, new CylinderGeometry(0.075, 0.075, 0.02, 24).rotateZ(Math.PI / 2), mat('housing', rgb(14, 14, 15), { metal: 0.2, rough: 0.8 }), [[-0.725, 1.12, 0.8], [-0.725, 1.12, -0.8], [1.385, 1.12, 0.8], [1.385, 1.12, -0.8]].map((p) => (o) => o.position.set(...p)));
    // The oil gallery: a tube cast into the shoulder on each side, with a boss at its end.
    [-1, 1].forEach((s) => {
      const bar = (r, l, x, y, z, tilt = 0) => { add(barrel, new CylinderGeometry(r, r, l, 24).rotateZ(Math.PI / 2 + tilt).translate(x, y, z), alloy); };
      bar(0.085, 0.94, -0.18, 1.0, s * 0.86); bar(0.07, 0.34, 1.16, 0.84, s * 0.9); bar(0.03, 0.78, 0.66, 0.92, s * 0.9, 0.2);
      add(barrel, new CylinderGeometry(0.1, 0.1, 0.16, 28).rotateX(Math.PI / 2).translate(0.3, 1.0, s * 0.92), alloy);
      add(barrel, new CylinderGeometry(0.05, 0.05, 0.02, 24).rotateX(Math.PI / 2).translate(0.3, 1.0, s * 1.0), mat('housing', rgb(18, 18, 19), { metal: 0.3, rough: 0.6 }));
    });
    // Deck rim, scalloped where the inverter's bolts go in.
    block(DECK.l, 0.07, DECK.w - 0.06, DECK.x, 1.305, 0, alloy, barrel, 0.015);
    many(barrel, new CylinderGeometry(0.075, 0.055, 0.16, 20), alloy, BOLTS(DECK).map(([x, z]) => (o) => o.position.set(x, 1.265, z)));
    // The closed end, with the far bearing in the middle.
    const inner = mat('housing', rgb(104, 106, 108), { metal: 0.75, rough: 0.42, cut: 'shell' });
    add(barrel, crisp2(spin([[0.872, 0.27], [0.872, 1.07], [0.9, 1.07], [0.9, 0.27]])), inner);
    webs.position.x = 0.872; barrel.add(webs); webs.userData.part = 'housing';
    const ring = (ri, ro, d) => { const r = new Mesh(tube(-d, 0, ri, ro, 0.01), inner); webs.add(r); };
    ring(0.9, 0.93, 0.2); ring(0.66, 0.7, 0.28); ring(0.46, 0.52, 0.34); ring(0.27, 0.36, 0.4);
    const ribs = new InstancedMesh(new BoxGeometry(0.22, 0.6, 0.03).translate(-0.11, 0.74, 0), inner, 16);
    const o = new Object3D(); for (let i = 0; i < 16; i++) { o.rotation.x = (i / 16) * TAU; o.updateMatrix(); ribs.setMatrixAt(i, o.matrix); }
    webs.add(ribs);
    const nubs = new InstancedMesh(new CylinderGeometry(0.05, 0.05, 0.3, 20).rotateZ(Math.PI / 2).translate(-0.15, 0.58, 0), mat('housing', rgb(190, 190, 192), { rough: 0.3, cut: 'shell' }), 9);
    for (let i = 0; i < 9; i++) { o.rotation.x = ((i + 0.3) / 9) * TAU; o.updateMatrix(); nubs.setMatrixAt(i, o.matrix); }
    webs.add(nubs);
  }

  // End covers: black, with slanted pockets. The wheel side turns in the middle of them.
  const covers = [-1, 1].map((s) => {
    const g = part('housing');
    const black = ink('housing'); const pit = mat('housing', rgb(9, 9, 10), { metal: 0.3, rough: 0.7, cut: 'cover' });
    const from = s < 0 ? 1.51 : 1.41;
    const face = circle(1.1, Shape); face.holes.push(circle(0.64));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU; const at = (t, r) => [Math.cos(a + t) * r, Math.sin(a + t) * r];
      const h = new Path(); h.moveTo(...at(0.06, 0.74)); h.lineTo(...at(0.84, 0.98)); h.lineTo(...at(0.16, 0.97)); h.closePath(); face.holes.push(h);
    }
    add(g, push(face, ...order(s * (from + 0.06), s * (from + 0.15)), 0.01), black);
    add(g, crisp2(spin([[s * from, 0.64], [s * from, 1.13], [s * (from + 0.065), 1.13], [s * (from + 0.065), 0.64]])), pit);
    add(g, crisp2(spin([[s * from, 1.06], [s * from, 1.14], [s * (from + 0.1), 1.14], [s * (from + 0.13), 1.1], [s * (from + 0.13), 1.06]])), black);
    add(g, crisp2(spin([[s * (from + 0.05), 0.6], [s * (from + 0.05), 0.68], [s * (from + 0.19), 0.66], [s * (from + 0.19), 0.6]])), black);
    many(g, ear(1.13, 0.062, 0.012, ...order(s * from, s * (from + 0.1))), black, turn([15, 45, 75, 105, 135, 165, 195, 225, 255, 285, 315, 345]));
    many(g, new CylinderGeometry(0.038, 0.038, 0.08, 20).rotateZ(Math.PI / 2), mat('housing', rgb(196, 156, 84), { metal: 0.95, rough: 0.28, cut: 'shell' }), around(12, 1.13, s * (from + 0.12), TAU / 24));
    return g;
  });
  // Ring gears: one pressed into the gear housing, the other carried by the far cover.
  const LEAN = 1.1; // how many teeth the helix moves across a face
  const ringGear = (g, s, ...ends) => {
    const ring = circle(0.975, Shape);
    ring.holes.push(teeth(TEETH.ring, (TEETH.ring * MOD) / 2, true, MOD, Path));
    const steel = mat('housing', rgb(150, 149, 146), { rough: 0.3, cut: 'shell' });
    steel.flatShading = true;
    add(g, push(ring, ...order(s * ends[0], s * ends[1]), 0, [(LEAN * TAU) / TEETH.ring / 0.24, s * 1.17]), steel);
  };
  ringGear(gearbox, -1, 1.05, 1.29); ringGear(covers[1], 1, 1.05, 1.29);
  {
    const black = ink('housing');
    add(covers[1], crisp2(spin([[1.06, 0.968], [1.06, 1.03], [1.2, 1.03], [1.2, 0.968]])), black);
  }

  // Stator: a dark iron stack in two halves, with flat copper that weaves round both ends.
  const SLOTS = 72;
  const stator = part('stator');
  {
    const s = circle(1.02, Shape);
    const h = new Path();
    for (let i = 0; i < SLOTS; i++) {
      const c = ((i + 0.5) / SLOTS) * TAU; const w = (0.25 / SLOTS) * TAU;
      [[c - w * 1.9, 0.705], [c - w * 0.5, 0.705], [c - w, 0.725], [c - w, 0.9], [c + w, 0.9], [c + w, 0.725], [c + w * 0.5, 0.705]].forEach(([a, d], k) => {
        const [x, y] = [Math.cos(a) * d, Math.sin(a) * d];
        if (!i && !k) h.moveTo(x, y); else h.lineTo(x, y);
      });
    }
    h.closePath(); s.holes.push(h);
    const iron = mat('stator', rgb(50, 53, 58), { metal: 0.55, rough: 0.5, cut: 'stator' });
    add(stator, push(s, -0.55, -0.025), iron); add(stator, push(s, 0.025, 0.55), iron);
    add(stator, tube(-0.03, 0.03, 0.92, 0.985, 0.002), mat('stator', rgb(12, 12, 13), { metal: 0.2, rough: 0.8, cut: 'stator' }));
    const strip = mat('stator', rgb(38, 40, 44), { metal: 0.5, rough: 0.55, cut: 'stator' });
    many(stator, new BoxGeometry(1.1, 0.022, 0.05), strip, around(6, 1.02, 0, 0.35));
  }
  const copper = mat('stator', rgb(255, 255, 255), { metal: 0.8, rough: 0.34, cut: 'stator' });
  const step = TAU / SLOTS;
  const mirror = (g) => { const m = g.clone(); const ix = m.index; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); } return m; };
  const coils = [many(stator, new BoxGeometry(1.1, 0.16, 0.03), copper, Array.from({ length: SLOTS }, (_, i) => (o) => {
    const a = (i + 0.5) * step; o.position.set(0, Math.cos(a) * 0.812, Math.sin(a) * 0.812); o.rotation.x = a;
  }))];
  // Each layer leans the other way from the one under it, which gives the woven look.
  [0.745, 0.785, 0.825, 0.865].forEach((r, layer) => {
    const way = layer % 2 ? -1 : 1; const span = step * 6 * way;
    const pt = (x, a, d) => new Vector3(x, Math.cos(a) * d, Math.sin(a) * d);
    const g = new TubeGeometry(new CatmullRomCurve3([pt(0.53, 0, r), pt(0.575, span * 0.05, r), pt(0.655, span * 0.42, r), pt(0.685, span * 0.5, r + 0.012), pt(0.655, span * 0.58, r + 0.022), pt(0.575, span * 0.95, r + 0.022), pt(0.53, span, r + 0.022)]), 20, 0.0165, 5);
    const at = (flip) => Array.from({ length: SLOTS }, (_, i) => (o) => { o.rotation.x = (i + 0.5) * step; if (flip) o.scale.x = -1; });
    coils.push(many(stator, g, copper, at(false)), many(stator, mirror(g), copper, at(true)));
  });
  const tint = new Color();
  coils.forEach((c) => { for (let i = 0; i < SLOTS; i++) c.setColorAt(i, tint); });

  // Cooling manifold: a pale molded ring that sits over the copper.
  const cooling = part('cooling');
  {
    const resin = mat('cooling', rgb(206, 192, 165), { metal: 0, rough: 0.5, cut: 'stator' });
    add(cooling, crisp2(spin([[0.74, 0.66], [0.72, 0.69], [0.74, 0.9], [0.62, 0.95], [0.62, 1.02], [0.78, 1.02], [0.86, 0.92], [0.86, 0.66]])), resin);
    many(cooling, new BoxGeometry(0.22, 0.035, 0.014), resin, around(36, 1.0, 0.72));
    many(cooling, new RoundedBoxGeometry(0.03, 0.026, 0.1, 2, 0.012), mat('cooling', rgb(74, 62, 46), { metal: 0, rough: 0.8, cut: 'stator' }), around(20, 0.76, 0.727));
    many(cooling, new CylinderGeometry(0.03, 0.03, 0.05, 16).rotateZ(Math.PI / 2), mat('cooling', rgb(176, 170, 156), { cut: 'stator' }), around(3, 0.69, 0.72, 0.6));
  }

  // Rotor: a bright drum, closed at both ends around a hub. The magnets show where it is cut.
  const rotor = part('rotor');
  {
    const drum = mat('rotor', rgb(178, 179, 181), { metal: 0.95, rough: 0.3, cut: 'rotor' });
    const plate = mat('rotor', rgb(192, 191, 188), { metal: 0.9, rough: 0.34, cut: 'rotor' });
    const dark = mat('rotor', rgb(58, 58, 60), { rough: 0.45, cut: 'rotor' });
    add(rotor, tube(-0.5, 0.5, 0.45, 0.685, 0.006), drum);
    [-1, 1].forEach((s) => {
      add(rotor, crisp2(spin([[s * 0.5, 0.2], [s * 0.5, 0.685], [s * 0.53, 0.685], [s * 0.545, 0.665], [s * 0.545, 0.36], [s * 0.57, 0.34], [s * 0.57, 0.28], [s * 0.64, 0.27], [s * 0.64, 0.2]])), plate);
      add(rotor, tube(...order(s * 0.63, s * 0.655), 0.15, 0.21, 0.004), dark);
      many(rotor, new CylinderGeometry(0.03, 0.03, 0.03, 20).rotateZ(Math.PI / 2), drum, around(8, 0.53, s * 0.552));
    });
    const magnet = [0, 1].map((k) => mat('rotor', k ? rgb(70, 92, 132) : rgb(132, 134, 142), { metal: 0.75, rough: 0.25, cut: 'rotor' }));
    [0, 1].forEach((k) => many(rotor, new BoxGeometry(0.99, 0.034, 0.17), magnet[k], Array.from({ length: POLES * 2 }, (_, i) => (o) => {
      const pole = (((i >> 1) * 2 + k) / (POLES * 2)) * TAU; const lean = i % 2 ? 1 : -1;
      const a = pole + lean * 0.155;
      o.position.set(0, Math.cos(a) * 0.59, Math.sin(a) * 0.59); o.rotation.x = a + lean * 0.5;
    })));
  }

  // Differential: a pin fixed across the rotor, two small gears on it, one side gear per wheel.
  const diff = part('differential');
  const brass = mat('differential', rgb(206, 158, 92), { rough: 0.3 });
  const bright = mat('differential', rgb(188, 188, 190), { rough: 0.26 });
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

  // Gear sets, one per side: sun and three stepped planets on bearings. The carrier that holds
  // them turns the wheel, and stays with the cover when the unit comes apart.
  const trains = [-1, 1].map((s, side) => {
    const g = part('gears');
    const steel = mat('gears', rgb(186, 184, 180), { rough: 0.27 }); steel.flatShading = true;
    const shiny = mat('gears', rgb(206, 205, 202), { rough: 0.2 });
    const shade = mat('gears', rgb(70, 69, 67), { rough: 0.45 });
    const x = (a, b) => order(a * s, b * s);
    // Helical teeth. Each pair leans so that it still meshes at every point across its face.
    const sunTwist = (LEAN * TAU) / TEETH.sun / 0.16; const ringTwist = (LEAN * TAU) / TEETH.ring / 0.24;
    const lean = { sun: [sunTwist, s * 0.98], big: [(-sunTwist * TEETH.sun) / TEETH.big, s * 0.98], small: [(ringTwist * TEETH.ring) / TEETH.small, s * 1.17] };
    const races = (into, list) => list.forEach(([a, b, ri, ro, m]) => into.add(new Mesh(tube(...x(a, b), ri, ro, 0.006), m)));
    const sun = new Group(); g.add(sun);
    sun.add(new Mesh(gear(TEETH.sun, (TEETH.sun * MOD) / 2, ...x(0.9, 1.06), 0.09, 0, lean.sun), steel));
    races(sun, [[1.06, 1.24, 0.05, 0.15, shade], [1.14, 1.3, 0.17, 0.235, shiny], [1.14, 1.29, 0.1, 0.165, shade], [1.24, 1.33, 0.035, 0.1, shiny]]);
    const carrier = new Group(); g.add(carrier);
    const planets = [0, 1, 2].map((k) => {
      const a = (k / 3) * TAU;
      const p = new Group(); p.position.set(0, Math.cos(a) * ORBIT, Math.sin(a) * ORBIT); carrier.add(p);
      const big = new Mesh(gear(TEETH.big, (TEETH.big * MOD) / 2, ...x(0.91, 1.05), 0.075, 0, lean.big), steel);
      const small = new Mesh(gear(TEETH.small, (TEETH.small * MOD) / 2, ...x(1.05, 1.28), 0.06, 0, lean.small), steel);
      big.rotation.x = a + Math.PI - Math.PI / TEETH.big; small.rotation.x = a - Math.PI / TEETH.small;
      p.add(big, small);
      races(p, [[1.28, 1.34, 0.1, 0.15, shiny], [1.28, 1.325, 0.05, 0.1, shade], [1.28, 1.37, 0.045, 0.085, shiny], [0.86, 0.91, 0.06, 0.16, shiny]]);
      return p;
    });
    const hub = new Group(); covers[side].add(hub);
    const out = s < 0 ? 1.62 : 1.52;
    hub.userData.part = 'gears';
    hub.add(new Mesh(tube(...x(1.385, 1.43), 0.02, 0.58, 0.01), shade));
    hub.add(new Mesh(tube(...x(1.41, out + 0.08), 0.49, 0.585, 0.012), shiny));
    hub.add(new Mesh(tube(...x(1.43, out - 0.05), 0, 0.33, 0.02), ink('gears')));
    hub.children[2].material.clippingPlanes = null; hub.children[2].material.userData.cut = undefined;
    const tab = new Shape(); tab.moveTo(0.52, -0.11); tab.lineTo(0.43, -0.06); tab.absarc(0.43, 0, 0.06, -Math.PI / 2, Math.PI / 2, true); tab.lineTo(0.52, 0.11); tab.closePath();
    const lugs = (geometry, m, n, r) => {
      const o = new Object3D(); const mesh = new InstancedMesh(geometry, m, n);
      for (let i = 0; i < n; i++) { o.rotation.x = (i / n) * TAU; o.position.set(0, Math.cos(o.rotation.x) * r, Math.sin(o.rotation.x) * r); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }
      hub.add(mesh);
    };
    lugs(push(tab, ...x(1.45, out + 0.03), 0.008), shiny, 6, 0);
    lugs(new CylinderGeometry(0.03, 0.03, 0.02, 20).rotateZ(Math.PI / 2).translate(s * (out + 0.03), 0, 0), shade, 6, 0.435);
    return { g, sun, carrier, planets, hub };
  });

  // Inverter, after Lucid's own pictures of it: a flat-topped black casting in steps, the gold
  // heat exchanger standing off its near end on two pipes, and the orange plug in a back corner.
  const inverter = part('inverter');
  {
    const black = cast(mat('inverter', rgb(42, 42, 46), { metal: 0.5, rough: 0.4 }), 0.1);
    const satin = mat('inverter', rgb(34, 34, 37), { metal: 0.4, rough: 0.42 });
    const hole = mat('inverter', rgb(6, 6, 7), { metal: 0, rough: 0.9 });
    const brass = mat('inverter', rgb(172, 152, 112), { metal: 0.92, rough: 0.33 });
    const zinc = mat('inverter', rgb(196, 160, 92), { metal: 0.95, rough: 0.28 });
    const steel = mat('inverter', rgb(186, 186, 188), { rough: 0.28 });
    const copperish = mat('inverter', rgb(214, 142, 74), { metal: 0.95, rough: 0.22 });
    const orange = mat('inverter', rgb(245, 128, 20), { metal: 0, rough: 0.42 });
    const white = mat('inverter', rgb(232, 226, 212), { metal: 0, rough: 0.5 });
    const put = (g, m, x = 0, y = 0, z = 0) => { const b = new Mesh(g, m); b.position.set(x, y, z); inverter.add(b); return b; };
    const box = (w, h, d, x, y, z, m, r = 0.02) => put(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m, x, y, z);
    const rod = (r, l, x, y, z, m, axis = 'y', sides = 28, r2 = r) => { const c = put(new CylinderGeometry(r2, r, l, sides), m, x, y, z); if (axis === 'x') c.rotation.z = Math.PI / 2; if (axis === 'z') c.rotation.x = Math.PI / 2; return c; };
    const lots = (g, m, spots) => many(inverter, g, m, spots.map((p) => (o) => { o.position.set(p[0], p[1], p[2]); if (p[3]) o.rotation.y = p[3]; }));
    // A slab: an outline in x, z raised from y1 to y2, drawn in a little toward the top.
    const slab = (line, y1, y2, m = black) => {
      const s = new Shape(); line.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z))); s.closePath();
      const e = 0.018;
      const g = new ExtrudeGeometry(s, { depth: y2 - y1 - 2 * e, bevelEnabled: true, bevelSize: e, bevelThickness: e, bevelOffset: -e, bevelSegments: 3 }).rotateX(-Math.PI / 2).translate(0, y1 + e, 0);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const k = 1 - 0.035 * (p.getY(i) - 1.38); p.setX(i, DECK.x + (p.getX(i) - DECK.x) * k); p.setZ(i, p.getZ(i) * k); }
      g.computeVertexNormals();
      return put(g, m);
    };
    const [x1, x2] = [DECK.x - DECK.l / 2, DECK.x + DECK.l / 2];
    // Foot, then the steps of the body. The corner at the back is cut out for the plug.
    box(DECK.l, 0.045, DECK.w, DECK.x, 1.362, 0, black, 0.012);
    lots(new CylinderGeometry(0.075, 0.075, 0.05, 24), black, BOLTS(DECK).map(([x, z]) => [x, 1.364, z]));
    lots(new CylinderGeometry(0.046, 0.046, 0.06, 24), zinc, BOLTS(DECK).map(([x, z]) => [x, 1.41, z]));
    lots(new CylinderGeometry(0.022, 0.022, 0.064, 6), hole, BOLTS(DECK).map(([x, z]) => [x, 1.412, z]));
    slab([[x1 + 0.07, -0.95], [0.98, -0.95], [0.98, -0.74], [x2 - 0.05, -0.74], [x2 - 0.05, 0.95], [x1 + 0.07, 0.95]], 1.38, 1.98);
    slab([[x1 + 0.3, -0.955], [0.54, -0.955], [0.54, -0.9], [0.98, -0.9], [0.98, -0.74], [x2 - 0.05, -0.74], [x2 - 0.05, 0.5], [0.62, 0.5], [0.62, 0.95], [x1 + 0.3, 0.95]], 1.96, 2.38);
    slab([[x1 + 0.07, -0.95], [x1 + 0.34, -0.95], [x1 + 0.34, 0.1], [x1 + 0.07, 0.1]], 1.96, 2.18);
    slab([[0.6, 0.46], [x2 - 0.05, 0.46], [x2 - 0.05, 0.95], [0.6, 0.95]], 1.96, 2.16);
    // Lid: a fine-ribbed band between two plain margins, a lug at each corner.
    lots(new BoxGeometry(1.66, 0.02, 0.016), satin, Array.from({ length: 27 }, (_, i) => [DECK.x + 0.09, 2.385, -0.52 + i * 0.036]));
    [[x1 + 0.38, -0.86], [x1 + 0.38, 0.84], [x2 - 0.12, -0.66], [x2 - 0.12, 0.42]].forEach(([x, z]) => {
      rod(0.085, 0.42, x, 2.19, z, black, 'y', 28, 0.085); rod(0.1, 0.045, x, 2.41, z, black); rod(0.042, 0.05, x, 2.412, z, hole);
    });
    // Blades that stiffen the walls: a few tall ones behind, a close row of spikes in front.
    const blade = (h, out, thick) => { const s = new Shape(); s.moveTo(0, 0); s.lineTo(out, 0); s.lineTo(0, h); s.closePath(); return new ExtrudeGeometry(s, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2).rotateY(-Math.PI / 2); };
    lots(blade(0.42, 0.09, 0.022), black, [0.84, 0.53, 0.36, -0.21, -0.62].map((x) => [x, 1.38, -0.93, Math.PI]));
    lots(blade(0.4, 0.085, 0.07), black, Array.from({ length: 10 }, (_, i) => [x1 + 0.3 + i * 0.19, 1.38, 0.93]));
    lots(blade(0.34, 0.08, 0.022), black, [-0.7, -0.42, -0.14, 0.14, 0.42, 0.7].map((z) => [x2 - 0.06, 1.38, z, Math.PI / 2]));
    // The vertical strip with four holes, and a small bracket below the recessed panel.
    box(0.08, 0.98, 0.05, 0.1, 1.87, -0.945, satin, 0.012);
    lots(new CylinderGeometry(0.016, 0.016, 0.012, 16).rotateX(Math.PI / 2), hole, [1.62, 1.8, 1.96, 2.12, 2.28].map((y) => [0.1, y, -0.971]));
    lots(new RoundedBoxGeometry(0.03, 0.13, 0.03, 2, 0.01), black, [[0.9, 2.05, -0.9], [0.62, 2.05, -0.9]]);
    // High-voltage plug: an upright diamond plate, a square shroud, white blades inside.
    {
      const px = 1.17; const py = 1.86; const pz = -0.76;
      const s = new Shape(); [[0, 0.37], [0.17, 0.22], [0.18, -0.22], [0, -0.37], [-0.18, -0.22], [-0.17, 0.22]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath();
      put(new ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.01, bevelSegments: 3 }), orange, px, py, pz - 0.04);
      [[0, 0.16, 0.32, 0.03], [0, -0.16, 0.32, 0.03], [0.15, 0, 0.03, 0.33], [-0.15, 0, 0.03, 0.33]].forEach(([x, y, w, h]) => box(w, h, 0.22, px + x, py + y, pz - 0.14, orange, 0.012));
      [[0, 0.17, 0.35, 0.03], [0, -0.17, 0.35, 0.03], [0.165, 0, 0.03, 0.36], [-0.165, 0, 0.03, 0.36]].forEach(([x, y, w, h]) => box(w, h, 0.03, px + x, py + y, pz - 0.22, orange, 0.01));
      box(0.27, 0.29, 0.02, px, py, pz - 0.05, mat('inverter', rgb(120, 44, 10), { metal: 0, rough: 0.7 }), 0.005);
      box(0.06, 0.24, 0.16, px - 0.05, py, pz - 0.13, white, 0.01);
      [0.1, 0.035, -0.035, -0.1].forEach((y) => box(0.17, 0.034, 0.2, px, py + y, pz - 0.15, white, 0.01));
      [0.28, -0.28].forEach((y) => rod(0.026, 0.05, px, py + y, pz - 0.05, hole, 'z'));
      rod(0.075, 0.2, x2 - 0.05, 2.25, -0.82, satin, 'z'); rod(0.05, 0.21, x2 - 0.05, 2.25, -0.82, hole, 'z');
    }
    // Heat exchanger: a flange with four ears, a deep box, a recessed face with a raised rim.
    {
      const fx = -1.1; const cz = -0.42; const cy = 2.08; const [w, h] = [1.36, 0.58];
      const round = (Type, a, b, r) => { const s = new Type(); s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5); return s; };
      // Shape x is height here, shape y is z.
      const plate = (s, a, b, e, m = brass) => put(push(s, a, b, e), m, 0, cy, cz);
      plate(round(Shape, h / 2 + 0.03, w / 2 + 0.03, 0.12), fx - 0.025, fx + 0.025, 0.006);
      const ears = [[0.34, -0.36], [0.34, 0.46], [-0.35, -0.6], [-0.35, 0.6]];
      ears.forEach(([y, z]) => {
        const s = new Shape(); const up = Math.sign(y);
        s.moveTo(y - up * 0.16, z - 0.17); s.quadraticCurveTo(y - up * 0.04, z - 0.1, y, z - 0.085); s.absarc(y + up * 0.01, z, 0.085, -Math.PI / 2, Math.PI / 2, up < 0); s.quadraticCurveTo(y - up * 0.04, z + 0.1, y - up * 0.16, z + 0.17); s.closePath();
        plate(s, fx - 0.025, fx + 0.025, 0.006);
        rod(0.045, 0.07, fx - 0.05, cy + y + up * 0.01, cz + z, steel, 'x'); rod(0.022, 0.074, fx - 0.052, cy + y + up * 0.01, cz + z, hole, 'x', 6);
        rod(0.075, 0.12, fx + 0.07, cy + y + up * 0.01, cz + z, satin, 'x');
      });
      plate(round(Shape, h / 2 - 0.01, w / 2 - 0.01, 0.1), fx - 0.44, fx - 0.02, 0.02);
      const rim = round(Shape, h / 2 - 0.02, w / 2 - 0.02, 0.1); rim.holes.push(round(Path, h / 2 - 0.045, w / 2 - 0.045, 0.08)); plate(rim, fx - 0.465, fx - 0.43, 0.006);
      [[1, -1], [-1, 1]].forEach(([a, b]) => { const s = round(Shape, 0.095, 0.085, 0.04); put(push(s, fx - 0.458, fx - 0.43, 0.006), brass, 0, cy + a * (h / 2 - 0.135), cz + b * (w / 2 - 0.125)); rod(0.014, 0.01, fx - 0.462, cy + a * (h / 2 - 0.12), cz + b * (w / 2 - 0.12), hole, 'x'); });
      [[1, 1], [-1, -1]].forEach(([a, b]) => put(push(round(Shape, 0.06, 0.022, 0.02), fx - 0.45, fx - 0.43, 0.004), brass, 0, cy + a * (h / 2 - 0.13), cz + b * (w / 2 - 0.1)));
      // Pipes back to the body, each with a hose collar.
      [-0.78, 0.04].forEach((z) => { rod(0.1, 0.72, -0.78, 2.2, z, satin, 'x'); rod(0.13, 0.07, -0.98, 2.2, z, satin, 'x'); rod(0.118, 0.05, -0.9, 2.2, z, satin, 'x', 12); });
      box(0.3, 0.5, 1.1, -0.95, 1.92, -0.35, satin, 0.05); box(0.2, 0.36, 0.5, -0.9, 1.56, 0.1, satin, 0.03);
    }
    // Near end, beside it: the block with two copper fittings, and the fat black tube under it.
    box(0.26, 0.62, 0.5, x1 - 0.04, 1.72, 0.66, black, 0.04);
    rod(0.075, 0.22, x1 - 0.2, 2.24, 0.52, copperish, 'x'); rod(0.105, 0.1, x1 - 0.2, 2.24, 0.52, copperish, 'x', 6); rod(0.095, 0.05, x1 - 0.31, 2.24, 0.52, copperish, 'x'); rod(0.06, 0.02, x1 - 0.33, 2.24, 0.52, hole, 'x'); box(0.2, 0.24, 0.24, x1 - 0.0, 2.2, 0.52, black, 0.03);
    rod(0.06, 0.34, -1.02, 2.02, 0.42, copperish, 'z'); rod(0.085, 0.08, -1.02, 2.02, 0.36, copperish, 'z', 6); rod(0.072, 0.05, -1.02, 2.02, 0.5, copperish, 'z'); box(0.24, 0.2, 0.14, -0.95, 2.0, 0.62, black, 0.03);
    rod(0.15, 1.02, -1.16, 1.6, -0.08, satin, 'z', 40); rod(0.158, 0.04, -1.16, 1.6, 0.3, black, 'z', 40);
    // Underneath: cooling channels and the three bars that feed the stator.
    lots(new BoxGeometry(1.7, 0.05, 0.05), mat('inverter', rgb(92, 93, 95), { rough: 0.4 }), Array.from({ length: 9 }, (_, i) => [DECK.x + 0.1, 1.325, -0.64 + i * 0.16]));
    [-0.14, 0, 0.14].forEach((z) => box(0.05, 0.5, 0.05, 0.66, 1.1, z - 0.3, copperish, 0.008));
  }

  // Where each part goes when the unit is pulled apart, in shaft order.
  // The near cover goes right out of the picture, so the gears behind it can be seen.
  const slide = [[covers[0], -9], [gearbox, -2.75], [trains[0].g, -2.85], [stator, -1.55], [cooling, -0.7], [rotor, 0.95], [diff, 2.5], [barrel, 4.1], [trains[1].g, 5.85], [covers[1], 5.95]];

  const state = { rpm: 0, bend: 0, open: 0, cut: 1, chosen: '', yaw: -0.62, pitch: 0.2, held: false, left: 0, right: 0 };
  const angle = { rotor: 0.3, left: 0.3, right: 0.3 };
  const live = { open: -1, cut: 1, bend: 0, yaw: -0.62, pitch: 0.2 };
  const smooth = (t) => t * t * (3 - 2 * t);
  let glow = 0;
  const pin = new Vector3();

  function pose() {
    const t = smooth(live.open); const wide = smooth(live.cut) * (1 - t); const whole = wide < 0.015;
    Object.values(cap).forEach((m) => { m.visible = !whole; });
    slide.forEach(([g, x]) => { g.position.x = x * t; });
    inverter.position.set(4.1 * t, 0.95 * t, 0);
    webs.scale.x = Math.max(0.02, t); webs.visible = t > 0.02;
    Object.values(wedges).forEach((w) => {
      const mid = -8;
      const [a, b] = [mid + (w.from - mid) * wide, mid + (w.to - mid) * wide].map((d) => (d * Math.PI) / 180);
      // Angles run from the front (z) up to the top (y). Only what both planes reject is cut away.
      w.local[0].set(pin.set(0, -Math.cos(a), Math.sin(a)), whole ? 9 : 0);
      w.local[1].set(pin.set(0, Math.cos(b), -Math.sin(b)), whole ? 9 : 0);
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
    // Pulled apart, the camera comes close, so the near end looms and the far end recedes.
    camera.fov = 17 + 15 * t; camera.updateProjectionMatrix();
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    const half = 1.9 + 3.6 * t; const tall = 1.95 + 0.42 * t;
    const c = Math.abs(Math.cos(live.yaw)); const s = Math.abs(Math.sin(live.yaw));
    const wide = half * c + 1.25 * s;
    const near = half * s;
    const d = Math.max(tall / tan, wide / (tan * camera.aspect)) + near * (0.62 - 0.12 * t);
    camera.position.set(0, 0.5 + d * Math.sin(live.pitch), d * Math.cos(live.pitch));
    camera.lookAt(-0.1 * t, 0.56 - 0.14 * t, 0);
    unit.rotation.y = -live.yaw;
  }

  // Copper brightens where the current is. The pattern runs round the slots with the magnets.
  function current() {
    const on = parts.stator.dim ?? 1;
    for (let i = 0; i < SLOTS; i++) {
      const wave = Math.cos(POLES * ((i + 0.5) * step - angle.rotor));
      const hot = glow * Math.max(0, wave) ** 1.5; const cold = glow * Math.max(0, -wave) ** 1.5;
      tint.setRGB((0.62 + 1.5 * hot - 0.3 * cold) * on, (0.235 + 0.62 * hot - 0.12 * cold) * on, (0.1 + 0.22 * hot - 0.03 * cold) * on);
      coils.forEach((c) => c.setColorAt(i, tint));
    }
    coils.forEach((c) => { c.instanceColor.needsUpdate = true; });
  }

  function tick(dt) {
    const ease = (from, to, rate) => from + (to - from) * (1 - Math.exp(-dt * rate));
    if (live.open < 0) { live.open = state.open; live.cut = state.cut; live.yaw = state.yaw; }
    const go = dt / 1.25;
    live.open += Math.max(-go, Math.min(go, state.open - live.open));
    live.cut += Math.max(-go, Math.min(go, state.cut - live.cut));
    // A long turn goes at a steady pace, unless a hand is doing the turning.
    const reach = state.held ? 99 : dt * 1.9; const to = ease(live.yaw, state.yaw, 9) - live.yaw;
    live.yaw += Math.max(-reach, Math.min(reach, to));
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
      const { sun, carrier, planets, hub } = trains[i];
      sun.rotation.x = a;
      carrier.rotation.x = a / RATIO; hub.rotation.x = a / RATIO;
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

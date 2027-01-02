// Tests the STEP tools (public/tools/face and public/tools/cut) with the page's own code:
// reading STEP files, finding faces and outlines, packing, and the cut files.
// Run by every build, and by hand with: node scripts/check-cut.mjs
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInThisContext } from 'node:vm';

const dir = 'public/tools/cut/';
globalThis.self = globalThis;
for (const f of ['lib/clipper.js', 'parts.js', 'nest.js', 'files.js']) runInThisContext(readFileSync(dir + f, 'utf8'), f);
const { CutParts, Nest, CutFiles } = globalThis;
let n = 0;
const bad = [];
const is = (what, got, want, tol = 0.01) => { n++; if (!(typeof want === 'number' ? Math.abs(got - want) <= tol : got === want)) bad.push(`${what}: got ${got}, expected ${want}`); };

// STEP files with sizes known from the script that drew them.
const holder = { exports: {} };
new Function('module', 'exports', 'require', '__dirname', '__filename', readFileSync(dir + 'lib/occt-import-js.js', 'utf8'))(holder, holder.exports, createRequire(import.meta.url), dir + 'lib', dir + 'lib/occt-import-js.js');
const occt = await holder.exports({ locateFile: (f) => dir + 'lib/' + f });
const read = (f, d) => occt.ReadStepFile(readFileSync(dir + f), { linearUnit: 'millimeter', linearDeflectionType: 'absolute_value', linearDeflection: d, angularDeflection: 0.12 });
const shelf = CutParts.fromFile(read('example-bookcase.step', 0.03), 'example-bookcase.step');
const list = (ps) => ps.map((p) => `${p.name} ${p.qty} ${[p.w, p.h, p.t].map((x) => Math.round(x * 10) / 10).join('x')}${p.flat ? '' : ' no'}`).join(', ');
is('bookcase parts', list(shelf), 'Side 2 900x280x18, Shelf 3 614x280x18, Top 1 640x290x18, Toe kick 1 602x41x18, Back 1 900x638x6, Screw 8 8x8x43 no');
is('dado seen as a pocket', shelf[0].pocket, true);
const trayFile = read('example-tray.step', 0.01);
const tray = CutParts.fromFile(trayFile, 'example-tray.step').filter((p) => p.flat);
is('tray parts', list(tray), 'Front 2 200x55x3, End 2 120x55x3, Floor 1 194x114x3, Phone arm 2 110x85x3, Cup ring 3 84x84x3, Foot 4 44x38.1x3');
is('ring area', tray[4].area, Math.PI * (42 ** 2 - 31 ** 2), 1.5);

// One face to one file, with true arcs.
const arm = trayFile.meshes.find((m) => m.name === 'Phone arm');
const mesh = { position: arm.attributes.position.array, index: arm.index.array, faces: arm.brep_faces };
const faces = mesh.faces.map((_, i) => CutParts.face(mesh, i));
const top = faces.filter((f) => f.flat).sort((a, b) => b.w * b.h - a.w * a.h)[0];
is('arm length', top.w, 110, 0.002); is('arm width', top.h, 85, 0.002); is('arm thickness', top.deep, 3, 0.001);
is('arm holes', top.rings.length - 1, 3); is('no pockets in it', top.rings.some((r) => r.blind), false); is('a rounded corner is not flat', faces.some((f) => !f.flat), true);
const curves = top.rings.map((r) => CutFiles.curve(r.pts));
is('fillets become arcs', curves[0].to.filter((s) => s.b).length, 6); is('with the drawn radius', Math.max(...curves[0].to.filter((s) => s.b).map((s) => Math.abs(s.r - 5))), 0, 0.005); is('holes become circles', curves.slice(1).every((c) => Math.abs(c.r - 2) < 0.002), true);
const wide = CutFiles.grown(top.rings.map((r) => r.pts), 0.2).map(CutFiles.curve);
is('kerf shrinks holes by half on each side', wide.filter((c) => c.c).every((c) => Math.abs(c.r - 1.9) < 0.003), true);
const svg = CutFiles.svgOf(110, 85, [top.rings.map((r) => r.pts)]);
is('svg size in mm', /width="110mm" height="85mm"/.test(svg), true); is('svg units are 1/96 inch', +svg.match(/viewBox="0 0 ([\d.]+)/)[1], (110 * 96) / 25.4, 0.001);

// A 40 mm block with a 10 mm deep pocket, made by hand as triangles, to test holes with a floor.
{
  const P = [], I = [], F = [];
  const quad = (a, b, c, d) => { const k = P.length / 3; P.push(...a, ...b, ...c, ...d); I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const ring = (z, out, hole) => { for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad([...out[i], z], [...out[j], z], [...hole[j], z], [...hole[i], z]); } };
  const sq = (r) => [[-r, -r], [r, -r], [r, r], [-r, r]];
  const mark = (fn) => { const a = I.length / 3; fn(); F.push({ first: a, last: I.length / 3 - 1 }); };
  mark(() => ring(20, sq(20), sq(8)));
  mark(() => quad(...sq(8).map((p) => [...p, 10])));
  mark(() => quad(...sq(20).reverse().map((p) => [...p, 0])));
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, o = sq(20), h = sq(8); mark(() => quad([...o[i], 0], [...o[j], 0], [...o[j], 20], [...o[i], 20])); mark(() => quad([...h[j], 10], [...h[i], 10], [...h[i], 20], [...h[j], 20])); }
  const f = CutParts.face({ position: P, index: I, faces: F }, 0);
  is('pocket is found', f.rings.length === 2 && f.rings[1].blind, true); is('right through is the plain square', f.all && f.all.rings.length, 1); is('block depth', f.deep, 20);
}

// Packing. Layouts are checked by a separate routine that measures the real outlines.
const rect = (id, w, h, qty, grain = 'any') => ({ id, w, h, qty, grain, outer: CutParts.rect(w, h), holes: [], area: w * h });
const run = (pb, tries, seed = 1) => { const j = new Nest.Job(pb, seed); for (let i = 0; i < tries; i++) j.step(); n++; const b = Nest.inspect(j.best, pb); if (b) bad.push(`${b} parts too close or off the sheet`); return j.best; };
const placedCount = (b) => b.sheets.reduce((z, s) => z + s.items.length, 0);
const exact = run({ mode: 'saw', gap: 0, margin: 0, stock: [{ id: 's', w: 100, h: 100, qty: null }], parts: [rect('a', 50, 50, 8)] }, 50);
is('8 quarter squares fill 2 sheets', exact.sheets.length, 2); is('with no waste', exact.used / exact.area, 1, 1e-9);
is('a blade width makes that impossible', run({ mode: 'saw', gap: 3, margin: 0, stock: [{ id: 's', w: 100, h: 100, qty: null }], parts: [rect('a', 50, 50, 4)] }, 50).sheets.length, 4);
is('grain stops a turn', Object.values(run({ mode: 'saw', gap: 3, margin: 0, stock: [{ id: 's', w: 200, h: 90, qty: 1 }], parts: [rect('a', 150, 80, 1, 'across')] }, 20).missing)[0], 1);
const few = run({ mode: 'saw', gap: 3, margin: 0, stock: [{ id: 's', w: 100, h: 100, qty: 1 }], parts: [rect('a', 60, 60, 3)] }, 50);
is('what does not fit is reported', few.missing.a, 2);
// Every saw layout must come apart with edge to edge cuts alone.
const splits = (items, x, y, w, h) => {
  if (items.length < 2) return true;
  for (const [a, l] of [['x', 'w'], ['y', 'h']]) for (const c of items.map((i) => i[a] + i[l])) {
    const lo = items.filter((i) => i[a] + i[l] <= c + 0.01), hi = items.filter((i) => i[a] >= c - 0.01);
    if (hi.length && lo.length + hi.length === items.length) return splits(lo) && splits(hi);
  }
  return false;
};
let r = 12345; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
for (let k = 0; k < 25; k++) {
  const parts = Array.from({ length: 6 }, (_, i) => rect('p' + i, Math.round(150 + rnd() * 700), Math.round(60 + rnd() * 400), 1 + Math.floor(rnd() * 4))), total = parts.reduce((z, p) => z + p.qty, 0);
  const b = run({ mode: 'saw', gap: 3.2, margin: k % 2 * 5, stock: [{ id: 'a', w: 1219, h: 1219, qty: null }, { id: 'b', w: 2438, h: 1219, qty: null }], parts }, 120, k + 1);
  is('every part is placed once', placedCount(b), total); is('straight cuts only', b.sheets.every((s) => splits(s.items)), true);
  is('never below the fewest possible', run({ mode: 'saw', gap: 3.2, margin: 0, stock: [{ id: 'b', w: 2438, h: 1219, qty: null }], parts }, 60, k + 1).sheets.length >= Nest.fewest({ mode: 'saw', gap: 3.2, margin: 0, parts }, { w: 2438, h: 1219 }), true);
}
const laser = tray.map((p, i) => ({ ...p, id: 'p' + i, grain: 'any' }));
for (const gap of [0, 2, 5]) { const b = run({ mode: 'shape', gap, margin: 3, stock: [{ id: 's', w: 400, h: 300, qty: null }], parts: laser }, 312, 3 + gap); is(`nested at ${gap} mm`, placedCount(b), 14); }
const odd = run({ mode: 'shape', gap: 2, margin: 0, fine: true, stock: [{ id: 's', w: 300, h: 300, qty: null }], parts: [{ ...laser[3], qty: 3 }, { ...laser[5], qty: 2 }] }, 312, 9); is('nested at odd angles', placedCount(odd), 5);
// A disc fits inside the ring, and nowhere else on this sheet.
const disc = CutParts.hull(tray[4].outer.map(([x, y]) => [x * 0.6, y * 0.6]));
is('a part goes inside a hole', placedCount(run({ mode: 'shape', gap: 2, margin: 0, stock: [{ id: 's', w: 85, h: 85, qty: 1 }], parts: [{ ...laser[4], qty: 1 }, { id: 'd', w: 50.4, h: 50.4, qty: 1, grain: 'any', outer: disc, holes: [], area: CutParts.area(disc) }] }, 320)), 2);
is('a smaller last sheet is used', Nest.downsize(run({ mode: 'saw', gap: 0, margin: 0, stock: [{ id: 'b', w: 200, h: 100, qty: null }], parts: [rect('a', 100, 100, 3)] }, 30), { mode: 'saw', gap: 0, margin: 0, parts: [rect('a', 100, 100, 3)] }, [{ id: 's', w: 100, h: 100 }], 20).area, 30000);

// Lengths as people type them.
for (const [s, u, v] of [['600', 'mm', 600], ['23 3/4', 'in', 603.25], ['48"', 'mm', 1219.2], ["4'", 'mm', 1219.2], ["4' 2 1/2\"", 'mm', 1282.7], ['4 ft', 'in', 1219.2], ['60cm', 'in', 600], ['3/4', 'in', 19.05], ['1½', 'in', 38.1], ['2-1/4', 'in', 57.15], ['12,5', 'mm', 12.5]]) is(`"${s}"`, CutFiles.toMm(s, u), v, 1e-6);
for (const s of ['', 'abc', '0', '-5', '4x8']) is(`"${s}" is refused`, CutFiles.toMm(s, 'mm'), null);
is('inches', CutFiles.show(603.25, 'in'), '23 3/4 in'); is('not a fraction', CutFiles.show(280, 'in'), '11.02 in'); is('whole', CutFiles.show(1219.2, 'in'), '48 in');

if (bad.length) { console.error(`STEP tools: ${bad.length} of ${n} checks failed.\n` + bad.join('\n')); process.exit(1); }
console.log(`STEP tools: ${n} checks passed.`);

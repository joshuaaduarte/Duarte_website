/* Turns a triangle mesh of a solid into what a saw or a laser needs: an outline, its holes and a thickness.
   No page code, so scripts/check-cut.mjs can test it. Lengths are in mm. */
(function (root) {
  'use strict';
  var CL = root.ClipperLib;
  var S = 1000; /* clipper works in whole numbers, here thousandths of a mm */

  var sub = function (a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; };
  var dot = function (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; };
  var cross = function (a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; };
  var len = function (a) { return Math.sqrt(dot(a, a)); };
  var unit = function (a) { var l = len(a); return [a[0] / l, a[1] / l, a[2] / l]; };

  function area(p) { var s = 0; for (var i = 0, j = p.length - 1; i < p.length; j = i++) s += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return s / 2; }
  function length(p) { var s = 0; for (var i = 0, j = p.length - 1; i < p.length; j = i++) s += Math.hypot(p[i][0] - p[j][0], p[i][1] - p[j][1]); return s; }
  function box(p) {
    var b = [Infinity, Infinity, -Infinity, -Infinity];
    p.forEach(function (q) { if (q[0] < b[0]) b[0] = q[0]; if (q[1] < b[1]) b[1] = q[1]; if (q[0] > b[2]) b[2] = q[0]; if (q[1] > b[3]) b[3] = q[1]; });
    return b;
  }
  function hull(pts) {
    var p = pts.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }), turn = function (o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); };
    var half = function (list) { var h = []; list.forEach(function (q) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); }); h.pop(); return h; };
    return half(p).concat(half(p.slice().reverse()));
  }
  var turned = function (p, c, s) { return p.map(function (q) { return [q[0] * c - q[1] * s, q[0] * s + q[1] * c]; }); };

  /* Drops points that sit on a straight line between their neighbours. */
  function tidy(p) {
    var out = p.slice(), i, n, a, b, c, d;
    for (i = 0; i < out.length && out.length > 3;) {
      n = out.length; a = out[(i + n - 1) % n]; b = out[i]; c = out[(i + 1) % n];
      d = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.002 || (d > 0 && Math.abs((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / d < 0.002 && (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) >= 0)) { out.splice(i, 1); if (i) i--; } else i++;
    }
    return out;
  }

  /* The smallest box around the outline, long side along x, its corner at 0,0. */
  function settle(outer, holes) {
    var h = hull(outer), best = null;
    h.forEach(function (a, i) {
      var b = h[(i + 1) % h.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 1e-6) return;
      var c = (b[0] - a[0]) / l, s = -(b[1] - a[1]) / l, k = box(turned(h, c, s)), A = (k[2] - k[0]) * (k[3] - k[1]);
      /* A longer edge wins a near tie, so a part lies on its longest straight side. */
      if (!best || A < best.A * (1 - 1e-4) || (A < best.A * (1 + 1e-4) && l > best.l)) best = { A: A, c: c, s: s, l: l, w: k[2] - k[0], h: k[3] - k[1] };
    });
    var c = best.c, s = best.s;
    if (best.h > best.w + 1e-3) { var t = c; c = -s; s = t; }
    var o = turned(outer, c, s), b = box(o), move = function (p) { return p.map(function (q) { return [q[0] - b[0], q[1] - b[1]]; }); };
    return { outer: move(o), holes: holes.map(function (p) { return move(turned(p, c, s)); }), w: b[2] - b[0], h: b[3] - b[1], c: c, s: s };
  }

  /* Every spot on the part is under some upward-facing triangle, so together they are its shadow:
     the line a cut that goes right through has to follow. */
  function shadow(up) {
    var c1 = new CL.Clipper(), got = []; c1.AddPaths(up, CL.PolyType.ptSubject, true);
    c1.Execute(CL.ClipType.ctUnion, got, CL.PolyFillType.pftNonZero, CL.PolyFillType.pftNonZero);
    var off = function (paths, d) { var o = new CL.ClipperOffset(4), r = []; o.AddPaths(paths, CL.JoinType.jtMiter, CL.EndType.etClosedPolygon); o.Execute(r, d); return r; };
    got = off(off(got, 4), -4);
    return got.map(function (p) { return tidy(p.map(function (q) { return [q.X / S, q.Y / S]; })); }).filter(function (p) { return p.length > 2 && Math.abs(area(p)) > 0.05; });
  }

  /* One face of a solid, as it looks from straight outside. rings[0] is its edge, the rest are holes in it.
     {flat, rings: [{pts, blind}], w, h, deep, all} where deep is how far the part goes back from this face,
     blind marks a hole that has material behind it, and all is the outline of the whole part from this side. */
  function face(mesh, f) {
    var P = mesh.position, I = mesh.index, F = mesh.faces[f], o = [P[3 * I[3 * F.first]], P[3 * I[3 * F.first] + 1], P[3 * I[3 * F.first] + 2]], n = I.length / 3, k;
    var at = function (v) { return [P[3 * v] - o[0], P[3 * v + 1] - o[1], P[3 * v + 2] - o[2]]; }, sum = [0, 0, 0], A = 0;
    for (k = F.first; k <= F.last; k++) { var a = at(I[3 * k]), x = cross(sub(at(I[3 * k + 1]), a), sub(at(I[3 * k + 2]), a)); A += len(x); sum[0] += x[0]; sum[1] += x[1]; sum[2] += x[2]; }
    if (!(A > 1e-9) || len(sum) < A * 0.99999) return { flat: false };
    var N = unit(sum), U = unit(cross(Math.abs(N[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], N)), V = cross(N, U), to = function (q) { return [dot(q, U), dot(q, V)]; };
    for (k = F.first; k <= F.last; k++) for (var c = 0; c < 3; c++) if (Math.abs(dot(at(I[3 * k + c]), N)) > 0.005) return { flat: false };
    /* Edges used by one triangle only are the border. Points are matched by place, since a seam can double them. */
    var ids = {}, pts = [], id = function (v) { var q = to(at(v)), s = Math.round(q[0] * 1e4) + ',' + Math.round(q[1] * 1e4); if (!(s in ids)) { ids[s] = pts.length; pts.push(q); } return ids[s]; }, edge = {};
    for (k = F.first; k <= F.last; k++) { var t = [id(I[3 * k]), id(I[3 * k + 1]), id(I[3 * k + 2])]; for (c = 0; c < 3; c++) { var u = t[c], v = t[(c + 1) % 3]; if (u === v) continue; if (edge[v + '>' + u]) delete edge[v + '>' + u]; else edge[u + '>' + v] = [u, v]; } }
    var next = {}; Object.keys(edge).forEach(function (e) { var q = edge[e]; (next[q[0]] = next[q[0]] || []).push(q[1]); });
    var loops = []; Object.keys(next).forEach(function (s) { while (next[s].length) { var loop = [], z = +s; while (next[z] && next[z].length) { loop.push(pts[z]); z = next[z].pop(); } if (loop.length > 2) loops.push(tidy(loop)); } });
    loops = loops.filter(function (p) { return p.length > 2 && Math.abs(area(p)) > 1e-3; }).sort(function (p, q) { return Math.abs(area(q)) - Math.abs(area(p)); });
    if (!loops.length) return { flat: false };
    /* Look straight down into each hole, just inside its edge. Anything facing back up means it has a floor. */
    var ups = [], up = [], deep = 0;
    for (k = 0; k < n; k++) {
      var T = [at(I[3 * k]), at(I[3 * k + 1]), at(I[3 * k + 2])], zs = T.map(function (q) { return dot(q, N); }); deep = Math.min(deep, zs[0], zs[1], zs[2]);
      var nn = cross(sub(T[1], T[0]), sub(T[2], T[0])); if (dot(nn, N) <= 1e-9 * (1 + len(nn))) continue;
      var w = T.map(to); if ((zs[0] + zs[1] + zs[2]) / 3 < -0.01) ups.push(w);
      var path = w.map(function (q) { return { X: Math.round(q[0] * S), Y: Math.round(q[1] * S) }; }); if (CL.Clipper.Area(path) > 0) up.push(path);
    }
    var within = function (q, w) { for (var i = 0; i < 3; i++) { var a = w[i], b = w[(i + 1) % 3]; if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) < 0) return false; } return true; };
    var blind = function (p) {
      var step = Math.max(1, Math.floor(p.length / 12)), hit = 0, seen = 0;
      for (var i = 0; i < p.length; i += step) { var a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), q = [(a[0] + b[0]) / 2 + (b[1] - a[1]) / l * 0.05, (a[1] + b[1]) / 2 - (b[0] - a[0]) / l * 0.05]; seen++; if (ups.some(function (w) { return within(q, w); })) hit++; }
      return hit > seen / 2;
    };
    var outer = loops[0]; if (area(outer) < 0) outer = outer.slice().reverse();
    var holes = loops.slice(1), sh = shadow(up), big = sh.filter(function (p) { return area(p) > 0; }).sort(function (p, q) { return area(q) - area(p); })[0] || outer;
    /* The face and the whole part are laid down the same way round, straight on the longest side. */
    var net = function (l) { return l.reduce(function (z, q) { return z + area(q); }, 0); }, shut = holes.map(blind), r = settle(outer, holes);
    var same = !shut.some(Boolean) && Math.abs(net(sh) - net([outer]) + holes.reduce(function (z, q) { return z + Math.abs(area(q)); }, 0)) < 0.05 + 2e-4 * area(outer), all = same ? null : settle(big, sh.filter(function (p) { return area(p) < 0; }));
    return { flat: true, normal: N, right: U.map(function (x, i) { return r.c * x - r.s * V[i]; }), deep: -deep, w: r.w, h: r.h, rings: [{ pts: r.outer, blind: false }].concat(r.holes.map(function (p, i) { return { pts: p, blind: shut[i] }; })), all: all ? { w: all.w, h: all.h, rings: [all.outer].concat(all.holes).map(function (p) { return { pts: p, blind: false }; }) } : null };
  }

  /* One solid in, one flat part out: {w, h, t, outer, holes, area, flat, why, pocket}. */
  function flatten(mesh) {
    var P = mesh.attributes.position.array, I = mesh.index.array, n = I.length / 3, tri = [], i, v0 = null, vol = 0;
    var at = function (k) { return [P[3 * k], P[3 * k + 1], P[3 * k + 2]]; };
    for (i = 0; i < n; i++) {
      var a = at(I[3 * i]), b = at(I[3 * i + 1]), c = at(I[3 * i + 2]); v0 = v0 || a;
      a = sub(a, v0); b = sub(b, v0); c = sub(c, v0);
      var x = cross(sub(b, a), sub(c, a)); vol += dot(a, cross(b, c)) / 6;
      tri.push({ p: [a, b, c], x: x, a: len(x) / 2 });
    }
    if (!n) return null;
    /* Which way is flat: add up the area of every plane face by the direction it looks in. */
    var dirs = [];
    (mesh.brep_faces && mesh.brep_faces.length ? mesh.brep_faces : [{ first: 0, last: n - 1 }]).forEach(function (f) {
      var s = [0, 0, 0], A = 0;
      for (var k = f.first; k <= f.last; k++) { A += tri[k].a; s[0] += tri[k].x[0]; s[1] += tri[k].x[1]; s[2] += tri[k].x[2]; }
      if (A < 1e-6 || len(s) / 2 < A * 0.99995) return;
      var d = unit(s), hit = dirs.filter(function (q) { return Math.abs(dot(q.d, d)) > 0.99999; })[0];
      if (hit) hit.a += A; else dirs.push({ d: d, a: A });
    });
    if (!dirs.length) return { flat: false, why: 'It has no flat face to lay on a sheet.' };
    dirs.sort(function (p, q) { return q.a - p.a; });
    var N = dirs[0].d, top = [-Infinity, 0], low = [Infinity, 0];
    /* Look at the side with the pockets and bevels, the one with less flat face, so they end up facing up. */
    tri.forEach(function (t) { t.p.forEach(function (q) { var z = dot(q, N); if (z > top[0]) top[0] = z; if (z < low[0]) low[0] = z; }); });
    tri.forEach(function (t) { var z = t.p.map(function (q) { return dot(q, N); }); if (z.every(function (e) { return e > top[0] - 1e-4; })) top[1] += t.a; if (z.every(function (e) { return e < low[0] + 1e-4; })) low[1] += t.a; });
    if (top[1] > low[1] * 1.0001) N = [-N[0], -N[1], -N[2]];
    var U = unit(cross(Math.abs(N[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], N)), V = cross(N, U), lo = Infinity, hi = -Infinity, up = [];
    tri.forEach(function (t) {
      t.p.forEach(function (q) { var z = dot(q, N); if (z < lo) lo = z; if (z > hi) hi = z; });
      if (dot(t.x, N) <= 1e-9 * (1 + len(t.x))) return;
      var path = t.p.map(function (q) { return { X: Math.round(dot(q, U) * S), Y: Math.round(dot(q, V) * S) }; });
      if (CL.Clipper.Area(path) > 0) up.push(path);
    });
    var rings = shadow(up);
    var outs = rings.filter(function (p) { return area(p) > 0; }).sort(function (p, q) { return area(q) - area(p); });
    if (!outs.length) return { flat: false, why: 'No outline could be found.' };
    var s = settle(outs[0], rings.filter(function (p) { return area(p) < 0; })), t = hi - lo;
    var A = area(s.outer) + s.holes.reduce(function (z, p) { return z + area(p); }, 0), full = Math.abs(vol) / (A * t);
    var r = { w: s.w, h: s.h, t: t, outer: s.outer, holes: s.holes, area: A, flat: true, why: '', pocket: full < 0.995 };
    if (outs.length > 1 && area(outs[1]) > 1) { r.flat = false; r.why = 'It is in separate pieces that touch nowhere.'; }
    else if (t > Math.min(s.w, s.h) + 0.01) { r.flat = false; r.why = 'It is taller than it is wide when laid flat.'; }
    else if (full < 0.55) { r.flat = false; r.why = 'It fills only ' + Math.round(full * 100) + '% of a flat blank, so it looks like a 3D shape.'; }
    return r;
  }

  /* Names that CAD gives by itself and that tell nobody anything. */
  var DULL = /^(|open cascade.*|(body|solid|part|compound|component|shape|product|unnamed|untitled|extrude|boss|pad|cut|feature)[\s_-]*[\d.]*(:\d+)?|\d+|=>.*|\[.*\])$/i;
  /* A whole file: solids that are the same shape and name become one line with a count. */
  function fromFile(result, file) {
    var base = String(file).replace(/^.*[\\/]/, '').replace(/\.(step|stp)$/i, ''), list = [], dull = 0, names = {};
    var walk = function (n, up) { var own = DULL.test(n.name || '') ? up : n.name; (n.meshes || []).forEach(function (m) { names[m] = own; }); (n.children || []).forEach(function (c) { walk(c, own); }); };
    /* A name from above is only useful on a part, not the name of the whole assembly. */
    walk(result.root, '');
    result.meshes.forEach(function (m, i) {
      var p = flatten(m); if (!p) return;
      var name = DULL.test(m.name || '') ? (names[i] && result.meshes.length === 1 ? names[i] : '') : m.name;
      name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 60);
      p.sig = p.outer ? [p.w, p.h, p.t, Math.sqrt(p.area), length(p.outer) / 4, p.holes.length] : [i];
      var same = list.filter(function (q) { return q.raw === name && q.sig.length === p.sig.length && q.sig.every(function (z, k) { return Math.abs(z - p.sig[k]) < 0.03; }); })[0];
      if (same) { same.qty++; return; }
      p.raw = name; p.qty = 1; p.file = base;
      list.push(p);
    });
    var blank = list.filter(function (p) { return !p.raw; }).length;
    list.forEach(function (p) { p.name = p.raw || (blank > 1 ? base + ' ' + (++dull) : base); delete p.raw; delete p.sig; });
    return list;
  }

  function rect(w, h) { return [[0, 0], [w, 0], [w, h], [0, h]]; }
  var api = { face: face, DULL: DULL, flatten: flatten, fromFile: fromFile, settle: settle, area: area, box: box, tidy: tidy, hull: hull, rect: rect, S: S };
  root.CutParts = api;
})(globalThis);

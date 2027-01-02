/* Finds where each part goes on the sheets. Two ways of packing:
   saw    every cut runs straight from edge to edge of the piece in hand, so parts are treated as rectangles
   shape  a laser, a router or a jigsaw can follow the outline, so parts can sit inside each other's hollows
   Both try an order, keep it if it beats the best so far, change it a little, and try again.
   No page code, so scripts/check-cut.mjs can test it. Lengths are in mm, angles in degrees.

   problem  {mode, parts: [{id, w, h, outer, holes, qty, grain: 'any'|'along'|'across'}],
             stock: [{id, w, h, qty}]  (qty null = as many as needed; grain runs along w),
             gap (saw blade width or space between parts), margin (unusable edge), fine (try odd angles)}
   answer   {sheets: [{stock, w, h, items: [{part, x, y, a, w, h}], cuts, left}], missing: {id: n}, area, used}
            x, y is the lower left corner of the turned part's own box */
(function (root) {
  'use strict';
  var CL = root.ClipperLib, CP = root.CutParts, S = CP.S, EPS = 0.01;

  function random(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  var angles = function (p, fine) {
    if (p.grain === 'along') return [0, 180];
    if (p.grain === 'across') return [90, 270];
    if (!fine) return [0, 90, 180, 270];
    var a = []; for (var i = 0; i < 360; i += 15) a.push(i); return a;
  };
  function turn(path, a) {
    var r = a * Math.PI / 180, c = a % 90 ? Math.cos(r) : [1, 0, -1, 0][(a / 90) % 4], s = a % 90 ? Math.sin(r) : [0, 1, 0, -1][(a / 90) % 4];
    return path.map(function (q) { return [q[0] * c - q[1] * s, q[0] * s + q[1] * c]; });
  }
  /* The part's real outline where it lies on the sheet. Used to draw, to export and to check. */
  function placed(part, item) {
    var o = turn(part.outer, item.a), b = CP.box(o), mv = function (p) { return p.map(function (q) { return [q[0] - b[0] + item.x, q[1] - b[1] + item.y]; }); };
    return { outer: mv(o), holes: part.holes.map(function (h) { return mv(turn(h, item.a)); }) };
  }
  var fits = function (p, s, pb, angs) {
    return angs.some(function (a) { var b = a % 90 ? CP.box(turn(p.outer, a)) : null, w = b ? b[2] - b[0] : a % 180 ? p.h : p.w, h = b ? b[3] - b[1] : a % 180 ? p.w : p.h; return w <= s.w - 2 * pb.margin + EPS && h <= s.h - 2 * pb.margin + EPS; });
  };

  /* Which size to open next. With mix set, each new sheet can start from a different size. */
  var start = function (rule, n) { return rule.mix ? Math.floor(rule.mix[n % rule.mix.length] * rule.stock.length) : 0; };

  /* ---- saw ---- */
  function sawBuild(pb, order, rule, rnd) {
    var k = pb.gap, m = pb.margin, sheets = [], left = pb.stock.map(function (s) { return s.qty == null ? Infinity : s.qty; }), missing = {};
    var open = function (p) {
      var from = start(rule, sheets.length);
      for (var i = 0; i < rule.stock.length; i++) {
        var j = rule.stock[(i + from) % rule.stock.length], s = pb.stock[j];
        if (left[j] > 0 && p.fits[j]) { left[j]--; var sh = { stock: s.id, w: s.w, h: s.h, items: [], cuts: [], free: [{ x: m, y: m, w: s.w - 2 * m, h: s.h - 2 * m }] }; sheets.push(sh); return sh; }
      }
      return null;
    };
    var tryOn = function (sh, p, best) {
      for (var i = 0; i < sh.free.length; i++) for (var r = 0; r < 2; r++) {
        if (r ? !p.r90 : !p.r0) continue;
        var f = sh.free[i], w = r ? p.h : p.w, h = r ? p.w : p.h, dx = f.w - w, dy = f.h - h, sc;
        if (dx < -EPS || dy < -EPS) continue;
        sc = rule.fit === 0 ? Math.min(dx, dy) : rule.fit === 1 ? f.w * f.h - w * h : rule.fit === 2 ? Math.max(dx, dy) : f.x * 3 + f.y + Math.min(dx, dy) * 0.01;
        if (!best || sc < best.sc) best = { sc: sc, sh: sh, i: i, r: r, w: w, h: h };
      }
      return best;
    };
    order.forEach(function (p) {
      var best = null, i;
      for (i = 0; i < sheets.length; i++) { best = tryOn(sheets[i], p, best); if (best && rule.first) break; }
      if (!best) { var sh = open(p); if (sh) best = tryOn(sh, p, null); }
      if (!best) { missing[p.id] = (missing[p.id] || 0) + 1; return; }
      var s = best.sh, f = s.free.splice(best.i, 1)[0], w = best.w, h = best.h, dx = f.w - w, dy = f.h - h, n = s.items.length;
      s.items.push({ part: p.id, x: f.x, y: f.y, a: best.r ? 90 : 0, w: w, h: h });
      /* Two ways to free the part from the piece. Leave whichever gives the bigger single remnant, or now and then the other. */
      var rx = Math.max(0, dx - k), ry = Math.max(0, dy - k), up = rx * f.h >= ry * f.w;
      if (rule.split === 1) up = !up; else if (rule.split === 2) up = dx >= dy; else if (rule.split === 3) up = rnd() < 0.5; else if (rule.split === 4) up = true; else if (rule.split === 5) up = false;
      var cutX = { dir: 'x', at: f.x + w, from: f.y, to: f.y + (up ? f.h : h), piece: [f.w, up ? f.h : h], off: w, item: n };
      var cutY = { dir: 'y', at: f.y + h, from: f.x, to: f.x + (up ? w : f.w), piece: [up ? w : f.w, f.h], off: h, item: n };
      if (dx > EPS && dy > EPS) s.cuts.push(up ? cutX : cutY, up ? cutY : cutX); else if (dx > EPS) s.cuts.push(cutX); else if (dy > EPS) s.cuts.push(cutY);
      if (rx > 1) s.free.push({ x: f.x + w + k, y: f.y, w: rx, h: up ? f.h : h });
      if (ry > 1) s.free.push({ x: f.x, y: f.y + h + k, w: up ? w : f.w, h: ry });
    });
    return { sheets: sheets, missing: missing };
  }

  /* ---- shape ---- */
  var toInt = function (p) { return p.map(function (q) { return { X: Math.round(q[0] * S), Y: Math.round(q[1] * S) }; }); };
  var grow = function (paths, d) { if (!d) return paths; var o = new CL.ClipperOffset(2), r = []; o.AddPaths(paths, CL.JoinType.jtMiter, CL.EndType.etClosedPolygon); o.Execute(r, d * S); return r; };
  /* Fewer points, never more than tol away from the outline. */
  function thin(p, tol) {
    var far = function (a, b) { var n = p.length, m = -1, d = 0, i, ax = p[a][0], ay = p[a][1], bx = p[b][0] - ax, by = p[b][1] - ay, l2 = bx * bx + by * by;
      for (i = (a + 1) % n; i !== b; i = (i + 1) % n) { var t = l2 ? Math.max(0, Math.min(1, ((p[i][0] - ax) * bx + (p[i][1] - ay) * by) / l2)) : 0, e = Math.hypot(p[i][0] - ax - t * bx, p[i][1] - ay - t * by); if (e > d) { d = e; m = i; } }
      return d > tol ? m : -1; };
    var b = 0, d = 0; p.forEach(function (q, i) { var e = Math.hypot(q[0] - p[0][0], q[1] - p[0][1]); if (e > d) { d = e; b = i; } });
    var run = function (i, j) { var m = far(i, j); return m < 0 ? [p[i]] : run(i, m).concat(run(m, j)); };
    var r = run(0, b).concat(run(b, 0)); return r.length > 2 ? r : p;
  }
  function convex(path) { for (var i = 0, n = path.length, a, b, c; i < n; i++) { a = path[i]; b = path[(i + 1) % n]; c = path[(i + 2) % n]; if ((b.X - a.X) * (c.Y - b.Y) - (b.Y - a.Y) * (c.X - b.X) < 0) return false; } return true; }
  /* The outline used for packing: a little larger than the real one, with slots too narrow to hold anything filled in. */
  function blank(part, gap) {
    var tol = Math.min(1, Math.max(0.15, 0.0015 * (part.w + part.h))), d = Math.max(0, gap / 2 - EPS), shut = Math.min(3, 0.02 * (part.w + part.h));
    var hs = part.holes.filter(function (h) { var k = CP.box(h); return Math.min(k[2] - k[0], k[3] - k[1]) > 8; });
    /* A plain straight-edged outline keeps its exact corners. Anything busier is thinned and padded to match. */
    var busy = part.outer.length > 8, paths = [part.outer].concat(hs), lost = 0;
    if (busy) paths = CL.JS.Clone(grow(grow(paths.map(toInt), shut), -shut)).map(function (p) { return p.map(function (q) { return [q.X / S, q.Y / S]; }); });
    paths = paths.map(function (p) { var q = p.length > 8 ? thin(p, tol) : p; if (q.length < p.length) lost = tol; return q; });
    paths = CL.Clipper.CleanPolygons(grow(paths.map(toInt), d + lost), 2).filter(function (p) { return p.length > 2; });
    return paths.filter(function (p) { return CL.Clipper.Area(p) < 0; }).concat(paths.filter(function (p) { return CL.Clipper.Area(p) > 0; }).sort(function (p, q) { return CL.Clipper.Area(p) - CL.Clipper.Area(q); })).reverse();
  }
  var spin = function (paths, a) { return a ? paths.map(function (p) { return turn(p.map(function (q) { return [q.X, q.Y]; }), a).map(function (q) { return { X: Math.round(q[0]), Y: Math.round(q[1]) }; }); }) : paths; };
  /* paths stay in the part's own coordinates, turned about 0,0. bx, by is the corner of the real part's box. */
  function variant(part, a, base) {
    var b = CP.box(turn(part.outer, a)), paths = spin(base.paths, a);
    return { part: part, base: base, a: a, bx: Math.round(b[0] * S), by: Math.round(b[1] * S), w: b[2] - b[0], h: b[3] - b[1], paths: paths, outer: paths[0] };
  }
  var sameShape = function (a, b) { return Math.abs(a.w - b.w) < EPS && Math.abs(a.h - b.h) < EPS && a.paths.length === b.paths.length && a.outer.length === b.outer.length && a.paths.every(function (p, k) { return p.every(function (q) { return b.paths[k].some(function (z) { return Math.abs(z.X - b.bx - q.X + a.bx) < 12 && Math.abs(z.Y - b.by - q.Y + a.by) < 12; }); }); }); };
  /* Every position of B that would touch A, as a region: A added to B turned inside out. */
  function touching(A, B) {
    /* Only the angle between the two matters, so each pair is worked out once per angle and then turned. */
    var k = A.base.key + '|' + B.base.key + '|' + (B.a - A.a + 360) % 360, c0 = A.base.cache, full = k + '|' + A.a;
    if (!c0[k]) c0[k] = sum(A.base, { outer: spin([B.base.paths[0]], (B.a - A.a + 360) % 360)[0], simple: B.base.simple });
    return c0[full] || (c0[full] = spin(c0[k], A.a));
  }
  function sum(A, B) {
    var out = [], neg = B.outer.map(function (q) { return { X: -q.X, Y: -q.Y }; }), c, i, j;
    if (A.simple && B.simple) {
      /* Two convex outlines: join their edges in order of direction. */
      var low = function (p) { var k = 0; p.forEach(function (q, n) { if (q.Y < p[k].Y || (q.Y === p[k].Y && q.X < p[k].X)) k = n; }); return p.slice(k).concat(p.slice(0, k)); };
      var P = low(A.paths[0]), Q = low(neg), n = P.length, m = Q.length, r = []; i = j = 0;
      while (i < n || j < m) {
        r.push({ X: P[i % n].X + Q[j % m].X, Y: P[i % n].Y + Q[j % m].Y });
        var z = (P[(i + 1) % n].X - P[i % n].X) * (Q[(j + 1) % m].Y - Q[j % m].Y) - (P[(i + 1) % n].Y - P[i % n].Y) * (Q[(j + 1) % m].X - Q[j % m].X);
        if (j >= m || (i < n && z > 0)) i++; else if (i >= n || z < 0) j++; else { i++; j++; }
      }
      out = [r];
    } else {
      var quads = [], a0 = A.paths[0][0];
      quads.push(neg.map(function (q) { return { X: q.X + a0.X, Y: q.Y + a0.Y }; }));
      A.paths.forEach(function (p) { for (i = 0; i < p.length; i++) { var a = p[i], b = p[(i + 1) % p.length];
        for (j = 0; j < neg.length; j++) { var u = neg[j], v = neg[(j + 1) % neg.length], k = (b.X - a.X) * (v.Y - u.Y) - (b.Y - a.Y) * (v.X - u.X);
          if (!k) continue;
          var q = [{ X: a.X + u.X, Y: a.Y + u.Y }, { X: b.X + u.X, Y: b.Y + u.Y }, { X: b.X + v.X, Y: b.Y + v.Y }, { X: a.X + v.X, Y: a.Y + v.Y }]; quads.push(k > 0 ? q : q.reverse()); } } });
      c = new CL.Clipper(); c.AddPaths(quads, CL.PolyType.ptClip, true);
      c.AddPaths(A.paths.map(function (p) { return p.map(function (q) { return { X: q.X + neg[0].X, Y: q.Y + neg[0].Y }; }); }), CL.PolyType.ptSubject, true);
      c.Execute(CL.ClipType.ctUnion, out, CL.PolyFillType.pftEvenOdd, CL.PolyFillType.pftNonZero);
      out = CL.Clipper.CleanPolygons(out, 3).filter(function (p) { return p.length > 2; });
    }
    return out;
  }
  function shapeBuild(pb, order, rule) {
    var m = pb.margin, sheets = [], left = pb.stock.map(function (s) { return s.qty == null ? Infinity : s.qty; }), missing = {};
    var bestOn = function (sh, p) {
      var best = null;
      /* A sheet only gets fuller, so a part that did not fit once never will. */
      if (sh.room < p.area || sh.full[p.id]) return null;
      (rule.odd && rule.odd[p.id] ? p.vars.concat(rule.odd[p.id]) : p.vars).forEach(function (v) {
        var x1 = sh.w - m - v.w, y1 = sh.h - m - v.h;
        if (x1 < m - EPS || y1 < m - EPS) return;
        /* The region already ruled out for this part on this sheet grows as parts are laid down. */
        var z = sh.no[v.key] || (sh.no[v.key] = { n: 0, paths: [] }), c;
        if (z.n < sh.items.length) {
          c = new CL.Clipper(); c.AddPaths(z.paths, CL.PolyType.ptSubject, true);
          for (; z.n < sh.items.length; z.n++) { var it = sh.items[z.n], dx = Math.round(it.x * S) - it.v.bx + v.bx, dy = Math.round(it.y * S) - it.v.by + v.by; c.AddPaths(touching(it.v, v).map(function (q) { return q.map(function (e) { return { X: e.X + dx, Y: e.Y + dy }; }); }), CL.PolyType.ptClip, true); }
          var u = []; c.Execute(CL.ClipType.ctUnion, u, CL.PolyFillType.pftEvenOdd, CL.PolyFillType.pftNonZero); z.paths = u;
        }
        var X0 = Math.round((m - EPS) * S), Y0 = X0, X1 = Math.round((x1 + EPS) * S), Y1 = Math.round((y1 + EPS) * S), free = [[{ X: X0, Y: Y0 }, { X: X1, Y: Y0 }, { X: X1, Y: Y1 }, { X: X0, Y: Y1 }]];
        if (z.paths.length) { c = new CL.Clipper(); c.AddPaths(free, CL.PolyType.ptSubject, true); c.AddPaths(z.paths, CL.PolyType.ptClip, true); free = []; c.Execute(CL.ClipType.ctDifference, free, CL.PolyFillType.pftEvenOdd, CL.PolyFillType.pftEvenOdd); }
        for (var i = 0; i < free.length; i++) for (var j = 0; j < free[i].length; j++) {
          var x = Math.min(Math.max(free[i][j].X / S, m), x1), y = Math.min(Math.max(free[i][j].Y / S, m), y1), r = x + v.w, t = y + v.h, R = Math.max(sh.r, r), T = Math.max(sh.t, t), sc;
          sc = rule.put === 0 ? r + t * 0.02 + x * 0.01 : rule.put === 1 ? t + r * 0.02 + y * 0.01 : rule.put === 2 ? R * T / (sh.w + sh.h) + (r + t) * 0.02 : R + T * sh.w / sh.h * 0.2 + (r + t) * 0.05;
          if (!best || sc < best.sc - 1e-9) best = { sc: sc, x: x, y: y, v: v };
        }
      });
      if (!best) sh.full[p.id] = true;
      return best;
    };
    order.forEach(function (p) {
      var i, from, b = null, sh;
      for (i = 0; i < sheets.length && !b; i++) { sh = sheets[i]; b = bestOn(sh, p); }
      for (i = 0, from = start(rule, sheets.length); i < rule.stock.length && !b; i++) { var j = rule.stock[(i + from) % rule.stock.length], s = pb.stock[j]; if (left[j] > 0 && p.fits[j]) { sh = { stock: s.id, w: s.w, h: s.h, items: [], cuts: [], no: {}, full: {}, r: 0, t: 0, room: (s.w - 2 * m) * (s.h - 2 * m) }; b = bestOn(sh, p); if (b) { left[j]--; sheets.push(sh); } } }
      if (!b) { missing[p.id] = (missing[p.id] || 0) + 1; return; }
      sh.items.push({ part: p.id, x: b.x, y: b.y, a: b.v.a, w: b.v.w, h: b.v.h, v: b.v }); sh.room -= p.area; sh.r = Math.max(sh.r, b.x + b.v.w); sh.t = Math.max(sh.t, b.y + b.v.h);
    });
    return { sheets: sheets, missing: missing };
  }

  /* ---- shared ---- */
  /* The largest clear rectangle left on a sheet, leaving room for the cut around each part. */
  function leftover(sh, pb) {
    var m = pb.margin, free = [{ x: m, y: m, w: sh.w - 2 * m, h: sh.h - 2 * m }], k = pb.gap;
    sh.items.forEach(function (it) {
      var a = it.x - k, b = it.y - k, c = it.x + it.w + k, d = it.y + it.h + k, next = [];
      free.forEach(function (f) {
        if (a >= f.x + f.w || c <= f.x || b >= f.y + f.h || d <= f.y) { next.push(f); return; }
        if (a > f.x) next.push({ x: f.x, y: f.y, w: a - f.x, h: f.h });
        if (c < f.x + f.w) next.push({ x: c, y: f.y, w: f.x + f.w - c, h: f.h });
        if (b > f.y) next.push({ x: f.x, y: f.y, w: f.w, h: b - f.y });
        if (d < f.y + f.h) next.push({ x: f.x, y: d, w: f.w, h: f.y + f.h - d });
      });
      free = next.filter(function (f, i) { return f.w > 1 && f.h > 1 && !next.some(function (g, j) { return j !== i && g.x <= f.x && g.y <= f.y && g.x + g.w >= f.x + f.w && g.y + g.h >= f.y + f.h && (j < i || g.w !== f.w || g.h !== f.h || g.x !== f.x || g.y !== f.y); }); });
    });
    return free.sort(function (p, q) { return q.w * q.h - p.w * p.h; })[0] || null;
  }
  /* Fewest sheets of one size that could ever be enough, from area and from parts too big to share a sheet. */
  function fewest(pb, s) {
    var k = pb.gap, W = s.w - 2 * pb.margin, H = s.h - 2 * pb.margin, saw = pb.mode === 'saw', need = 0, alone = 0;
    pb.parts.forEach(function (p) { need += p.qty * (saw ? (p.w + k) * (p.h + k) : p.area); if (saw && 2 * Math.min(p.w, p.h) + k > Math.max(W, H) + EPS) alone += p.qty; });
    return Math.max(alone, Math.ceil(need / (saw ? (W + k) * (H + k) : W * H) - 1e-6), need ? 1 : 0);
  }
  var clear = function (sol, pb) {
    var byId = {}; pb.parts.forEach(function (p) { byId[p.id] = p; });
    var r = { missing: sol.missing, area: 0, used: 0, sheets: sol.sheets.map(function (s) { return { stock: s.stock, w: s.w, h: s.h, cuts: s.cuts, items: s.items.map(function (i) { return { part: i.part, x: i.x, y: i.y, a: i.a, w: i.w, h: i.h }; }) }; }) };
    r.sheets.forEach(function (s) { s.left = leftover(s, pb); s.used = s.items.reduce(function (z, i) { return z + byId[i.part].area; }, 0); r.area += s.w * s.h; r.used += s.used; });
    return r;
  };

  function Job(pb, seed) {
    var rnd = this.rnd = random(seed || 1), saw = pb.mode === 'saw', self = this;
    /* An outline layout starts from a quick one made of plain rectangles, so there is an answer at once. */
    this.quick = saw ? 0 : 300;
    this.pb = pb; this.tries = 0; this.best = null; this.score = null;
    var n = 0, list = [], cache = {};
    this.parts = pb.parts.map(function (p) {
      var angs = angles(p, pb.fine && !saw), q = { id: p.id, w: p.w, h: p.h, area: saw ? p.w * p.h : p.area, r0: p.grain !== 'across', r90: p.grain !== 'along', fits: pb.stock.map(function (s) { return fits(p, s, pb, saw ? (p.grain === 'along' ? [0] : p.grain === 'across' ? [90] : [0, 90]) : angs); }) };
      if (!saw) { q.vars = []; var base = { paths: blank(p, pb.gap), key: p.id, cache: cache }; base.simple = base.paths.length === 1 && convex(base.paths[0]);
        q.odd = []; angs.forEach(function (a) { var v = variant(p, a, base), to = a % 90 ? q.odd : q.vars; if (!q.vars.concat(q.odd).some(function (z) { return sameShape(z, v); })) { v.key = 'v' + n++; to.push(v); } }); }
      for (var i = 0; i < p.qty; i++) list.push(q);
      return q;
    });
    this.list = list;
    this.sorts = [function (p) { return -p.area; }, function (p) { return -Math.max(p.w, p.h); }, function (p) { return -Math.min(p.w, p.h); }, function (p) { return -(p.w + p.h); }, function (p) { return -p.h * 1e5 - p.w; }];
    var idx = pb.stock.map(function (s, i) { return i; }), A = function (i) { return pb.stock[i].w * pb.stock[i].h; };
    this.stocks = [idx.slice().sort(function (a, b) { return A(a) - A(b); }), idx.slice().sort(function (a, b) { return A(b) - A(a); })];
    this.rule = function () {
      var st = self.stocks[rnd() < 0.5 ? 0 : 1].slice();
      if (st.length > 1 && rnd() < 0.5) for (var i = st.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = st[i]; st[i] = st[j]; st[j] = t; }
      return { fit: Math.floor(rnd() * 4), split: Math.floor(rnd() * 6), put: Math.floor(rnd() * 4), first: rnd() < 0.5, stock: st, mix: st.length > 1 && rnd() < 0.7 ? [1, 2, 3, 4, 5, 6, 7].map(rnd) : null, odd: pb.fine && !saw ? self.oddTurns() : null };
    };
  }
  /* Odd angles are tried a few at a time, on top of the quarter turns. */
  Job.prototype.oddTurns = function () { var o = {}, rnd = this.rnd; this.parts.forEach(function (p) { if (p.odd.length) o[p.id] = [0, 1, 2].map(function () { return p.odd[Math.floor(rnd() * p.odd.length)]; }); }); return o; };
  /* One more attempt. True if it beat the best so far. */
  Job.prototype.step = function () {
    var rnd = this.rnd, pb = this.pb, t = this.tries++, order, rule, i, j, x, saw = pb.mode === 'saw' || t < this.quick, s0 = this.sorts.length;
    if (t === this.quick) this.cur = null;
    if (t >= this.quick) t -= this.quick;
    if (t < s0 * 4 || !this.cur || rnd() < (saw ? 0.02 : 0.05)) {
      var f = this.sorts[t % s0]; order = this.list.slice().sort(function (a, b) { return f(a) - f(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); });
      rule = this.rule(); if (t < s0) { rule.odd = rule.mix = null; rule.stock = this.stocks[0]; rule.fit = 0; rule.split = 0; rule.put = 0; rule.first = true; } else if (t < 2 * s0) { rule.put = 1; rule.stock = this.stocks[1]; }
    } else {
      order = this.cur.order.slice(); rule = this.cur.rule;
      var many = 1 + Math.floor(rnd() * 3);
      while (many--) { i = Math.floor(rnd() * order.length); j = Math.floor(rnd() * order.length); if (rnd() < 0.5) { x = order[i]; order[i] = order[j]; order[j] = x; } else order.splice(j, 0, order.splice(i, 1)[0]); }
      if (rnd() < 0.3) { var r2 = this.rule(), key = ['fit', 'split', 'put', 'first', 'stock', 'odd', 'mix'][Math.floor(rnd() * 7)]; rule = Object.assign({}, rule); rule[key] = r2[key]; }
    }
    var sol = saw ? sawBuild(pb, order, rule, rnd) : shapeBuild(pb, order, rule), areas = {}, miss = 0, area = 0, least = Infinity, spare = 0;
    this.parts.forEach(function (p) { areas[p.id] = p.area; if (sol.missing[p.id]) miss += sol.missing[p.id] * p.area; });
    sol.sheets.forEach(function (s) {
      var A = s.w * s.h, u = 0; area += A; s.items.forEach(function (q) { u += areas[q.part]; }); least = Math.min(least, u);
      var g = 0; if (saw) s.free.forEach(function (q) { g = Math.max(g, q.w * q.h); }); else g = Math.max((s.w - s.r) * s.h, (s.h - s.t) * s.w); spare = Math.max(spare, g);
    });
    var score = [miss, area, sol.sheets.length, sol.sheets.length > 1 ? least : 0, -spare], cmp = function (a, b) { for (var z = 0; z < a.length; z++) if (Math.abs(a[z] - b[z]) > 1) return a[z] - b[z]; return 0; };
    if (!this.cur || cmp(score, this.cur.score) <= 0) this.cur = { order: order, rule: rule, score: score };
    if (!this.score || cmp(score, this.score) < 0) { this.score = score; this.best = clear(sol, pb); return true; }
    return false;
  };
  /* Nothing left to gain: everything is on one sheet or the count is already the fewest possible. */
  Job.prototype.proven = function () {
    return !!this.best && this.pb.stock.length === 1 && !this.score[0] && this.best.sheets.length <= fewest(this.pb, this.pb.stock[0]);
  };

  /* Swap any sheet whose parts would all fit on a smaller size. */
  function downsize(best, pb, sizes, tries) {
    var byId = {}, done = false; pb.parts.forEach(function (p) { byId[p.id] = p; });
    var sheets = best.sheets.map(function (s) {
      var n = {}; s.items.forEach(function (i) { n[i.part] = (n[i.part] || 0) + 1; });
      var parts = Object.keys(n).map(function (id) { return Object.assign({}, byId[id], { qty: n[id] }); });
      var small = sizes.filter(function (z) { return z.w * z.h < s.w * s.h - 1 && z.w * z.h >= s.used; }).sort(function (a, b) { return a.w * a.h - b.w * b.h; });
      for (var i = 0; i < small.length; i++) {
        var j = new Job(Object.assign({}, pb, { parts: parts, stock: [Object.assign({}, small[i], { qty: 1 })] }), 7 + i);
        if (!j.parts.every(function (p) { return p.fits[0]; })) continue;
        for (var t = 0; t < tries; t++) { j.step(); if (!j.score[0]) break; }
        if (!j.score[0]) { done = true; return j.best.sheets[0]; }
      }
      return s;
    });
    return done ? { sheets: sheets, missing: best.missing, used: best.used, area: sheets.reduce(function (z, s) { return z + s.w * s.h; }, 0) } : null;
  }

  /* Looks at a finished answer with the real outlines: the closest two parts come, and how far any part leaves its sheet. */
  function inspect(best, pb) {
    var byId = {}, bad = 0; pb.parts.forEach(function (p) { byId[p.id] = p; });
    best.sheets.forEach(function (s) {
      var shapes = s.items.map(function (i) {
        var q = pb.mode === 'saw' ? { outer: [[i.x, i.y], [i.x + i.w, i.y], [i.x + i.w, i.y + i.h], [i.x, i.y + i.h]], holes: [] } : placed(byId[i.part], i), b = CP.box(q.outer);
        if (b[0] < pb.margin - 0.02 || b[1] < pb.margin - 0.02 || b[2] > s.w - pb.margin + 0.02 || b[3] > s.h - pb.margin + 0.02) bad++;
        return { b: b, p: [toInt(q.outer)].concat(q.holes.map(toInt)) };
      }), g = Math.max(0, pb.gap - 0.05);
      shapes.forEach(function (a, i) {
        var fat = null;
        for (var j = i + 1; j < shapes.length; j++) {
          var b = shapes[j]; if (a.b[0] - g > b.b[2] || b.b[0] - g > a.b[2] || a.b[1] - g > b.b[3] || b.b[1] - g > a.b[3]) continue;
          if (!fat) { var o = new CL.ClipperOffset(2, 20); fat = []; o.AddPaths(a.p, CL.JoinType.jtRound, CL.EndType.etClosedPolygon); o.Execute(fat, g * S); }
          var c = new CL.Clipper(), r = []; c.AddPaths(fat, CL.PolyType.ptSubject, true); c.AddPaths(b.p, CL.PolyType.ptClip, true); c.Execute(CL.ClipType.ctIntersection, r, CL.PolyFillType.pftNonZero, CL.PolyFillType.pftEvenOdd);
          if (r.reduce(function (z, q) { return z + Math.abs(CL.Clipper.Area(q)); }, 0) > 0.02 * S * S) bad++;
        }
      });
    });
    return bad;
  }
  root.Nest = { Job: Job, fewest: fewest, leftover: leftover, placed: placed, downsize: downsize, inspect: inspect, turn: turn };
})(globalThis);

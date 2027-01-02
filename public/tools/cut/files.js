/* Lengths as people write them, and the cut files. No page code, so scripts/check-cut.mjs can test it. */
(function (root) {
  'use strict';
  /* "600", "23 3/4", '48"', "4 ft", "4' 2 1/2"", "60 cm" in mm. null if it is not a length. */
  function toMm(text, unit) {
    var s = String(text == null ? '' : text).toLowerCase().replace(/[″”“]|''/g, '"').replace(/[′’]/g, "'").replace(/,(\d{3})\b/g, '$1').replace(',', '.').replace(/½/g, ' 1/2').replace(/¼/g, ' 1/4').replace(/¾/g, ' 3/4').replace(/(\d)-(\d)/g, '$1 $2').trim();
    var num = '(\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d*\\.?\\d+)', val = function (q) { return q.trim().split(/\s+/).reduce(function (z, e) { var f = e.split('/'); return z + (f.length > 1 ? f[0] / f[1] : +e); }, 0); };
    var m = s.match(new RegExp("^" + num + "\\s*(?:'|ft|feet|foot)\\s*(?:" + num + "\\s*(?:\"|in|inch|inches)?)?$")), r;
    if (m) r = val(m[1]) * 304.8 + (m[2] ? val(m[2]) * 25.4 : 0);
    else { m = s.match(new RegExp('^' + num + '\\s*(mm|cm|m|"|in|inch|inches)?$')); if (!m) return null; r = val(m[1]) * ({ mm: 1, cm: 10, m: 1000 }[m[2]] || (m[2] || unit === 'in' ? 25.4 : 1)); }
    return isFinite(r) && r > 0 ? r : null;
  }
  /* mm to one decimal. Inches as a fraction when it truly is one, to 1/32, and as a decimal when it is not. */
  function show(mm, unit, bare) {
    if (unit !== 'in') return String(Math.round(mm * 10) / 10) + (bare ? '' : ' mm');
    var i = mm / 25.4, n = Math.round(i * 32), w = Math.floor(n / 32), f = n % 32, d = 32;
    if (Math.abs(i - n / 32) > 0.004 || (!w && !f)) return i.toFixed(i < 1 ? 3 : 2) + (bare ? '' : ' in');
    while (f && f % 2 === 0) { f /= 2; d /= 2; }
    return (w || !f ? w : '') + (f ? (w ? ' ' : '') + f + '/' + d : '') + (bare ? '' : ' in');
  }
  /* Each ring grown by half the kerf, so the cut part comes out at the drawn size. Holes shrink by the same. */
  function grown(rings, kerf) {
    if (!kerf) return rings;
    var C = root.ClipperLib, S = 20000, o = new C.ClipperOffset(3, 0.005 * S), r = [];
    o.AddPaths(rings.map(function (e) { return e.map(function (z) { return { X: Math.round(z[0] * S), Y: Math.round(z[1] * S) }; }); }), C.JoinType.jtMiter, C.EndType.etClosedPolygon); o.Execute(r, kerf / 2 * S);
    return r.map(function (e) { return e.map(function (z) { return [z.X / S, z.Y / S]; }); });
  }
  /* Curves arrive as runs of short lines. Where a run lies on one circle it is written as a true arc again.
     Gives {c, r} for a whole circle, or {from, to: [{p, b}]} where b is the DXF bulge, 0 for a straight line. */
  var TOL = 0.004, SAG = 0.045;
  function circle(a, b, c) {
    var x = b[0] - a[0], y = b[1] - a[1], u = c[0] - a[0], v = c[1] - a[1], d = 2 * (x * v - y * u); if (Math.abs(d) < 1e-9) return null;
    var p = x * x + y * y, q = u * u + v * v, X = (v * p - y * q) / d, Y = (x * q - u * p) / d; return { x: a[0] + X, y: a[1] + Y, r: Math.hypot(X, Y) };
  }
  var on = function (k, p) { return Math.abs(Math.hypot(p[0] - k.x, p[1] - k.y) - k.r) < TOL; };
  var flatEnough = function (k, a, b) { var h = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2; return h < k.r && k.r - Math.sqrt(k.r * k.r - h * h) < SAG && h < k.r * 0.35; };
  function curve(ring) {
    var n = ring.length, i, j, k, best = 0, at = 0;
    if (n >= 12) { k = circle(ring[0], ring[Math.floor(n / 3)], ring[Math.floor(2 * n / 3)]); if (k && k.r < 1e4 && ring.every(function (p, z) { return on(k, p) && flatEnough(k, p, ring[(z + 1) % n]); })) return { c: [k.x, k.y], r: k.r }; }
    /* Start at the end of the longest line, so that no arc is split by the start point. */
    for (i = 0; i < n; i++) { var l = Math.hypot(ring[(i + 1) % n][0] - ring[i][0], ring[(i + 1) % n][1] - ring[i][1]); if (l > best) { best = l; at = (i + 1) % n; } }
    var P = ring.slice(at).concat(ring.slice(0, at)); P.push(P[0]); var out = [];
    var side = function (a, b, c) { return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); };
    for (i = 0; i < n;) {
      var got = null;
      if (i + 4 <= n) {
        /* Fit on the first few points, then again over the whole run, and keep it only if every point still sits on it. */
        k = circle(P[i], P[i + 2], P[i + 4]);
        if (k && k.r < 5000) {
          var turn = side(P[i], P[i + 1], P[i + 2]) > 0, good = function (q, e) { for (var z = i; z < e; z++) if (!on(q, P[z + 1]) || !flatEnough(q, P[z], P[z + 1]) || (z > i && side(P[z - 1], P[z], P[z + 1]) > 0 !== turn)) return false; return true; };
          if (good(k, i + 4)) { j = i + 4; got = { k: k, j: j }; while (j < n) { var k2 = circle(P[i], P[Math.floor((i + j + 1) / 2)], P[j + 1]); if (!k2 || !good(k2, j + 1)) break; j++; got = { k: k2, j: j }; } }
        }
      }
      if (got && !(got.j === n && i === 0)) {
        var sweep = 0; for (j = i; j < got.j; j++) sweep += 2 * Math.asin(Math.min(1, Math.hypot(P[j + 1][0] - P[j][0], P[j + 1][1] - P[j][1]) / 2 / got.k.r));
        out.push({ p: P[got.j], b: Math.tan(sweep / 4) * (turn ? 1 : -1), r: got.k.r, big: sweep > Math.PI }); i = got.j;
      } else { out.push({ p: P[i + 1], b: 0 }); i++; }
    }
    return { from: P[0], to: out };
  }
  var n3 = function (x) { return String(Math.round(x * 1000) / 1000 || 0); }, PX = 96 / 25.4, n4 = function (x) { return String(Math.round(x * PX * 1e4) / 1e4 || 0); };
  function pathOf(ring, H) {
    var c = curve(ring), at = function (p) { return n4(p[0]) + ' ' + n4(H - p[1]); };
    if (c.c) { var r = n4(c.r), a = at([c.c[0] - c.r, c.c[1]]), b = at([c.c[0] + c.r, c.c[1]]); return 'M' + a + 'A' + [r, r, 0, 1, 0, b].join(' ') + 'A' + [r, r, 0, 1, 0, a].join(' ') + 'Z'; }
    return 'M' + at(c.from) + c.to.map(function (s) { return s.b ? 'A' + [n4(s.r), n4(s.r), 0, s.big ? 1 : 0, s.b > 0 ? 0 : 1, at(s.p)].join(' ') : 'L' + at(s.p); }).join('') + 'Z';
  }
  /* groups: [[ring, ring], ...]. One unit is 1/96 inch and the size is also given in mm, so programs that
     read only one of the two still open it at true size. xTool's software assumes 96 per inch. */
  function svgOf(w, h, groups) {
    return '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="' + n3(w) + 'mm" height="' + n3(h) + 'mm" viewBox="0 0 ' + n4(w) + ' ' + n4(h) + '">\n' +
      groups.map(function (g) { return '<g fill="none" stroke="#ff0000" stroke-width="0.3">' + g.map(function (r) { return '<path d="' + pathOf(r, h) + '"/>'; }).join('') + '</g>'; }).join('\n') + '\n</svg>\n';
  }
  function dxfOf(groups) {
    var n6 = function (x) { return String(Math.round(x * 1e6) / 1e6 || 0); }, a = ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', '4', '9', '$MEASUREMENT', '70', '1', '0', 'ENDSEC', '0', 'SECTION', '2', 'TABLES', '0', 'TABLE', '2', 'LTYPE', '70', '1', '0', 'LTYPE', '2', 'CONTINUOUS', '70', '0', '3', 'Solid line', '72', '65', '73', '0', '40', '0', '0', 'ENDTAB', '0', 'TABLE', '2', 'LAYER', '70', '1', '0', 'LAYER', '2', 'CUT', '70', '0', '62', '1', '6', 'CONTINUOUS', '0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES'];
    groups.forEach(function (g) { g.forEach(function (ring) {
      var c = curve(ring);
      if (c.c) { a.push('0', 'CIRCLE', '8', 'CUT', '10', n6(c.c[0]), '20', n6(c.c[1]), '30', '0', '40', n6(c.r)); return; }
      a.push('0', 'POLYLINE', '8', 'CUT', '66', '1', '10', '0', '20', '0', '30', '0', '70', '1');
      var p = c.from; c.to.forEach(function (s) { a.push('0', 'VERTEX', '8', 'CUT', '10', n6(p[0]), '20', n6(p[1]), '30', '0', '42', n6(s.b)); p = s.p; }); a.push('0', 'SEQEND', '8', 'CUT');
    }); });
    return a.concat('0', 'ENDSEC', '0', 'EOF').join('\r\n') + '\r\n';
  }
  /* Holes first, so a part is still held by the sheet while they are cut. */
  var inOrder = function (rings) { return rings.slice().sort(function (a, b) { return Math.abs(root.CutParts.area(a)) - Math.abs(root.CutParts.area(b)); }); };
  function outlines(sheet, parts, kerf) { return sheet.items.map(function (it) { var q = root.Nest.placed(parts[it.part], it); return inOrder(grown([q.outer].concat(q.holes), kerf)); }); }
  var svg = function (sheet, parts, kerf) { return svgOf(sheet.w, sheet.h, outlines(sheet, parts, kerf)); }, dxf = function (sheet, parts, kerf) { return dxfOf(outlines(sheet, parts, kerf)); };
  root.CutFiles = { toMm: toMm, show: show, svg: svg, dxf: dxf, outlines: outlines, curve: curve, grown: grown, svgOf: svgOf, dxfOf: dxfOf, inOrder: inOrder };
})(globalThis);

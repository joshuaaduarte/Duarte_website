/* Verification for the toolbox. Every check compares a calculation in calc.js with a number that was
   worked out somewhere else: a published table, a textbook example, or a hand calculation.
   Run `node checks.js` to execute them from the command line. The page runs the same list live.

   kind: 'ref'  = the expected value comes from a published source
         'hand' = the expected value is a hand calculation or closed-form result
         'prop' = a property that must hold (for example, box panels must fill the shell exactly once)
   Checks that call tool() run the finished tool the way the page does, from its input fields to the text on
   the result tile, so they also catch unit and labelling mistakes. The others test calc.js directly. */
(function (root) {
  'use strict';
  var C = typeof module !== 'undefined' && module.exports ? require('./calc.js') : root.Calc;
  var SEARCHED = 'confirmed by web search on 21 Dec 2026';
  var Shop = typeof module !== 'undefined' && module.exports ? require('./shop.js') : root.Shop;
  var Work = typeof module !== 'undefined' && module.exports ? require('./work.js') : root.Work;
  var TOOLS = [];
  function fieldsOf(t) { return [].concat.apply([], (t.groups || [{ fields: t.fields }]).map(function (g) { return g.fields; })).filter(function (f) { return f.id; }); }
  function runTool(id, input) {
    var t = TOOLS.filter(function (x) { return x.id === id; })[0], v = {};
    fieldsOf(t).forEach(function (f) {
      var raw = input && Object.prototype.hasOwnProperty.call(input, f.id) ? input[f.id] : f.value;
      v[f.id] = f.options || f.groups || f.kind ? String(raw) : raw === '' ? NaN : parseFloat(raw);
    });
    return t.run(v);
  }
  /* First number on the named result tile (part of the tile's label is enough). */
  function tool(id, input, label) {
    var r = runTool(id, input);
    if (r.error) throw new Error(r.error);
    var t = r.tiles.filter(function (x) { return x.k.indexOf(label) >= 0; })[0];
    return parseFloat(String(t.v).replace(/−/g, '-').replace(/^[^\d-]+/, ''));
  }
  var list = [];
  function sqrt2ln(u) { return Math.sqrt(-2 * Math.log(u)); }
  function check(tool, kind, name, source, got, want, tol) { list.push({ tool: tool, kind: kind, name: name, source: source, got: got, want: want, tol: tol == null ? 1e-9 : tol }); }

  /* ---- fits ---- */
  check('fits', 'ref', 'H7 hole at 25 mm, upper limit (µm)', 'ISO 286-2 table', function () { return C.holeLimits('H', 7, 25).hi; }, 21);
  check('fits', 'ref', 'g6 shaft at 35 mm, upper limit (µm)', 'ISO 286 table as published by a bearing supplier, ' + SEARCHED, function () { return C.shaftLimits('g', 6, 35).hi; }, -9);
  check('fits', 'ref', 'g6 shaft at 35 mm, lower limit (µm)', 'ISO 286 table as published by a bearing supplier, ' + SEARCHED, function () { return C.shaftLimits('g', 6, 35).lo; }, -25);
  check('fits', 'ref', 'p6 shaft at 25 mm, limits +22 / +35 (µm)', 'ISO 286-2 table', function () { var s = C.shaftLimits('p', 6, 25); return s.lo * 100 + s.hi; }, 2235);
  check('fits', 'ref', 's6 shaft at 50 mm, upper limit (µm)', 'ISO 286-2 table', function () { return C.shaftLimits('s', 6, 50).hi; }, 59);
  check('fits', 'prop', 'Tolerance grades, and d, e, f, g, k and n deviations, above 3 mm agree with the ISO 286-1 formulas to within 10 % (count of mismatches)', 'ISO 286-1 formulas: i = 0.45 ∛D + 0.001 D, d = −16 D^0.44, e = −11 D^0.41, f = −5.5 D^0.41, g = −2.5 D^0.34, k = 0.6 ∛D, n = 5 D^0.34', function () {
    var lo = [3, 6, 10, 18, 30, 50, 80, 120, 180, 250, 315, 400], hi = [6, 10, 18, 30, 50, 80, 120, 180, 250, 315, 400, 500];
    var mult = { 5: 7, 6: 10, 7: 16, 8: 25, 9: 40, 10: 64, 11: 100 }, bad = 0;
    var off = function (got, exp, tol) { return Math.abs(got - exp) > Math.max(tol * Math.abs(exp), 1.01); };
    hi.forEach(function (h, i) {
      var D = Math.sqrt(lo[i] * h), mid = (lo[i] + h) / 2, unit = 0.45 * Math.cbrt(D) + 0.001 * D, g;
      for (g in mult) if (off(C.itValue(+g, mid), mult[g] * unit, 0.08)) bad++;
      var f = { d: -16 * Math.pow(D, 0.44), e: -11 * Math.pow(D, 0.41), f: -5.5 * Math.pow(D, 0.41), g: -2.5 * Math.pow(D, 0.34), k: 0.6 * Math.cbrt(D), n: 5 * Math.pow(D, 0.34) };
      for (var l in f) { var s = C.shaftLimits(l, 6, mid); if (off('defg'.indexOf(l) >= 0 ? s.hi : s.lo, f[l], 0.1)) bad++; }
    });
    return bad;
  }, 0);

  /* ---- bolt torque ---- */
  check('torque', 'ref', 'Stress area of M8 × 1.25 (mm²)', 'ISO 898-1 thread table', function () { return C.stressArea(8, 1.25); }, 36.6, 0.05);
  check('torque', 'ref', 'Stress area of M12 × 1.75 (mm²)', 'ISO 898-1 thread table', function () { return C.stressArea(12, 1.75); }, 84.3, 0.05);
  check('torque', 'ref', 'Proof strength of class 8.8 up to M16 (MPa)', 'ISO 898-1 as published by a fastener supplier, ' + SEARCHED, function () { return C.proof('8.8', 12); }, 580);
  check('torque', 'ref', 'Proof strength of class 10.9 (MPa)', 'ISO 898-1 as published by a fastener supplier, ' + SEARCHED, function () { return C.proof('10.9', 12); }, 830);
  check('torque', 'ref', 'Torque for K = 0.18, 132.3 kN, M20 (N·m)', 'Worked example using Shigley table 8-15, ' + SEARCHED, function () { return C.torqueKFd(0.18, 132300, 20); }, 476, 0.5);
  check('torque', 'hand', 'M8 class 8.8 at 75 % of proof, K = 0.20 (N·m)', '0.20 × (0.75 × 580 × 36.6) × 0.008', function () { return C.boltTorque(8, 1.25, '8.8', 75, 0.2).torque; }, 25.5, 0.1);

  /* ---- metric holes ---- */
  [['M3', 3.2, 3.4, 3.6], ['M4', 4.3, 4.5, 4.8], ['M8', 8.4, 9, 10], ['M12', 13, 13.5, 14.5], ['M20', 21, 22, 24]].forEach(function (r) {
    check('holes', 'ref', r[0] + ' clearance holes, close / normal / loose', 'ISO 273 as published by several fastener references, ' + SEARCHED, function () { var m = C.metric(r[0]); return m.close * 1e4 + m.normal * 1e2 + m.loose; }, r[1] * 1e4 + r[2] * 1e2 + r[3], 1e-6);
  });
  check('holes', 'ref', 'Standard tap drill for M6 × 1 (mm)', 'Every tap drill chart: diameter minus pitch', function () { return C.tapDrill(6, 1, 76.98); }, 5, 1e-6);

  /* ---- motion ---- */
  check('motion', 'ref', 'GT2 belt, 20 tooth pulley, 1.8° motor, 1/16 microstepping (steps/mm)', 'Common 3D printer firmware default', function () { return C.beltStepsPerMm(200, 16, 2, 20); }, 80);
  check('motion', 'ref', 'T8 leadscrew with 8 mm lead, 1/16 microstepping (steps/mm)', 'Common 3D printer firmware default', function () { return C.screwStepsPerMm(200, 16, 8); }, 400);
  check('motion', 'hand', 'CoreXY diagonal move of 50, 50: motor B travel (mm)', 'A = X + Y, B = X − Y', function () { return C.coreXY(50, 50).b; }, 0);

  /* ---- capability and charts ---- */
  check('cpk', 'ref', 'Normal tail beyond 3 sigma (ppm)', 'Standard normal table: 1350 ppm', function () { return C.normTail(3) * 1e6; }, 1349.9, 0.2);
  check('cpk', 'ref', 'Normal tail beyond 4.5 sigma (ppm)', 'The six sigma figure of 3.4 ppm', function () { return C.normTail(4.5) * 1e6; }, 3.4, 0.01);
  check('cpk', 'hand', 'Ppk for readings 1 to 5 with limits 0 and 6', 'mean 3, s = 1.5811, Ppk = 3 / (3 × 1.5811)', function () { return C.capability([1, 2, 3, 4, 5], 0, 6).overall.cpk; }, 0.6325, 1e-4);
  check('cpk', 'hand', 'Within sigma for readings 1 to 5', 'average moving range 1 divided by d2 = 1.128', function () { return C.capability([1, 2, 3, 4, 5], 0, 6).sWithin; }, 0.8865, 1e-4);
  check('chart', 'hand', 'Upper limit for readings alternating 10 and 12', 'mean 11 + 2.66 × moving range 2', function () { return C.imr([10, 12, 10, 12, 10, 12, 10, 12]).ucl; }, 16.32, 1e-9);
  check('chart', 'prop', 'A steady alternating series raises no signals', 'No point is beyond a limit and no run exists', function () { return C.imr([10, 12, 10, 12, 10, 12, 10, 12]).flags.length; }, 0);
  check('yield', 'ref', 'Cpk 1.33 centred, both sides (ppm)', 'Widely published figure of 63 ppm', function () { return 2 * C.normTail(4) * 1e6; }, 63.3, 0.1);
  check('position', 'hand', 'Position for a miss of 0.03 and 0.04', '2 × √(0.03² + 0.04²)', function () { return tool('position', { dx: 0.03, dy: 0.04, tol: 0.1, mod: 'rfs' }, 'Position'); }, 0.1, 1e-9);
  check('position', 'hand', 'Allowed zone for a 6.03 hole with MMC 6.00 and Ø0.1 tolerance', '0.1 + 0.03 bonus', function () { return tool('position', { dx: 0, dy: 0, tol: 0.1, mod: 'hole', mmc: 6, act: 6.03 }, 'Allowed'); }, 0.13, 1e-9);

  /* ---- sample size ---- */
  check('sample', 'ref', 'Zero-failure sample for 90 % reliability at 90 % confidence', 'Success-run table, ' + SEARCHED, function () { return C.sampleSize(0.9, 0.9, 0); }, 22);
  check('sample', 'ref', 'Zero-failure sample for 95 % reliability at 95 % confidence', 'Success-run table, ' + SEARCHED, function () { return C.sampleSize(0.95, 0.95, 0); }, 59);
  check('sample', 'hand', 'Zero-failure sample for 99 % reliability at 90 % confidence', 'ln(0.1) / ln(0.99) = 229.1, rounded up', function () { return C.sampleSize(0.99, 0.9, 0); }, 230);
  check('sample', 'prop', 'A plan allowing one failure really gives 90 % confidence', 'Binomial probability of passing a 90 % reliable lot must be 10 % or less', function () { var n = C.sampleSize(0.9, 0.9, 1); return C.binomCdf(1, n, 0.1) <= 0.1 && C.binomCdf(1, n - 1, 0.1) > 0.1 ? 1 : 0; }, 1);
  check('sample', 'hand', 'Reliability shown by 22 passes at 90 % confidence', '0.1 to the power 1/22', function () { return C.demonstrated(22, 0, 0.9); }, 0.9006, 1e-4);

  /* ---- two-sample test ---- */
  check('compare', 'ref', 't value for 95 % with 10 degrees of freedom', 'Student t table: 2.228', function () { return C.tCritical(0.05, 10); }, 2.228, 5e-4);
  check('compare', 'ref', 't value for 95 % with 30 degrees of freedom', 'Student t table: 2.042', function () { return C.tCritical(0.05, 30); }, 2.042, 5e-4);
  check('compare', 'hand', 't for sets 10 to 14 and 12 to 16', 'difference 2 over √(2.5/5 + 2.5/5)', function () { return C.welch([10, 11, 12, 13, 14], [12, 13, 14, 15, 16], 0.95).t; }, 2, 1e-9);

  /* ---- structures ---- */
  check('stack', 'hand', 'RSS of ±0.1 and ±0.05', '√(0.01 + 0.0025)', function () { return C.stack([{ nominal: 10, tol: 0.1, sign: 1 }, { nominal: 4, tol: 0.05, sign: -1 }]).rss; }, 0.111803, 1e-6);
  check('beam', 'hand', 'Steel bar 20 × 20, 1 m between supports, 100 N at centre (mm)', 'P L³ / 48 E I with I = 13 333 mm⁴', function () { return C.beam('ss-point', 100, 1000, 200000, C.section('rect', 20, 20).I).deflection; }, 0.78125, 1e-6);
  check('beam', 'hand', 'Second moment of a 50 × 40 tube (mm⁴)', 'π (50⁴ − 40⁴) / 64', function () { return C.section('tube', 50, 40).I; }, 181132.5, 0.1);
  check('press', 'hand', 'Steel on steel, Ø25 in Ø50 hub, 35 µm interference (MPa)', 'Same-material closed form: E δ / (2 d) × (1 − (d/D)²)', function () { return C.pressFit(25, 50, 0, 0.035, 20, 200000, 0.29, 200000, 0.29, 0.12).pressure; }, 105, 1e-6);
  check('spring', 'hand', '1 mm wire, 10 mm mean diameter, 10 coils, G = 79.3 GPa (N/mm)', 'G d⁴ / (8 D³ n)', function () { return C.springRate(1, 10, 10, 79300); }, 0.99125, 1e-6);
  check('bend', 'hand', 'Allowance for 2 mm sheet, 2 mm radius, 90°, K 0.4 (mm)', 'π/2 × (2 + 0.4 × 2)', function () { return C.bend(2, 2, 90, 0.4).allowance; }, 4.39823, 1e-5);

  /* ---- shop ---- */
  check('feeds', 'hand', '6 mm cutter at 250 m/min (rpm)', '1000 × 250 / (π × 6)', function () { return C.spindleRpm(250, 6); }, 13262.9, 0.1);
  check('wire', 'ref', '12 AWG diameter (mm)', 'ASTM B258 wire table: 2.053', function () { return C.awgDiameter(12); }, 2.053, 0.001);
  check('wire', 'ref', '18 AWG resistance per metre (mΩ)', 'Copper wire tables: 20.95', function () { var d = C.awgDiameter(18); return C.copperResistance(Math.PI * d * d / 4, 1) * 1000; }, 20.95, 0.05);
  check('belt', 'hand', 'Two equal 20 tooth GT2 pulleys 100 mm apart (mm)', '2 × 100 + 40', function () { return C.beltLength(40 / Math.PI, 40 / Math.PI, 100); }, 240, 1e-9);
  check('belt', 'prop', 'Solving back from a 300 mm belt returns a 300 mm belt', 'Round trip through the geometry', function () { var c = C.beltCentre(40 / Math.PI, 80 / Math.PI, 300); return C.beltLength(40 / Math.PI, 80 / Math.PI, c); }, 300, 1e-6);
  check('move', 'hand', '100 mm at 100 mm/s and 1000 mm/s² (s)', 'd / v + v / a', function () { return C.moveProfile(100, 100, 1000).time; }, 1.1, 1e-9);
  check('move', 'hand', 'Peak speed of a 5 mm move at 1000 mm/s² (mm/s)', '√(5 × 1000)', function () { return C.moveProfile(5, 100, 1000).peak; }, 70.7107, 1e-4);
  check('stitch', 'hand', 'Stitches in 200 mm at 3.85 mm', '200 / 3.85 rounded', function () { return C.stitch(200, 3.85, 3, 2, 80).stitches; }, 52);

  /* ---- wood ---- */
  [[30, 6.2], [50, 9.2], [65, 12.0], [80, 16.0]].forEach(function (r) {
    check('wood', 'ref', 'Moisture content of wood at 70 °F and ' + r[0] + ' % humidity', 'USDA Wood Handbook, table 4-2, ' + SEARCHED, function () { return C.emc(r[0], 21.11); }, r[1], 0.06);
  });
  check('wood', 'ref', 'Red oak coefficients, radial and tangential', 'USDA Wood Handbook table 13-5 as quoted by several references, ' + SEARCHED, function () { return C.WOODS.redoak[1] * 1e5 + C.WOODS.redoak[2]; }, 158.00369, 1e-9);
  check('wood', 'hand', '12 in flatsawn red oak from 6 to 10 % moisture (in)', '12 × 0.00369 × 4', function () { return C.woodMove(12, 0.00369, 6, 10); }, 0.17712, 1e-9);
  check('miter', 'ref', 'Crown with 38° spring angle, 90° corner: miter', 'Miter saw crown charts: 31.62°, ' + SEARCHED, function () { return C.compoundMiter(38, 90).miter; }, 31.62, 0.005);
  check('miter', 'ref', 'Crown with 38° spring angle, 90° corner: bevel', 'Miter saw crown charts: 33.86° (some print 33.85°), ' + SEARCHED, function () { return C.compoundMiter(38, 90).bevel; }, 33.86, 0.01);
  check('miter', 'hand', 'Flat hexagonal frame: miter', '30°, half of the 60° turn', function () { return C.compoundMiter(90, 120).miter; }, 30, 1e-9);
  check('miter', 'hand', 'Square box with upright sides: bevel', '45°', function () { return C.compoundMiter(0, 90).bevel; }, 45, 1e-9);
  check('shelf', 'hand', 'Oak shelf 800 × 250 × 19 mm with 300 N spread evenly (mm)', '5 W L³ / (384 E I), E = 12.5 GPa', function () { return C.beam('ss-udl', 300, 800, 12500, C.section('rect', 250, 19).I).deflection; }, 1.1198, 1e-3);
  check('cutlist', 'prop', 'No board is over-filled and every part is placed', 'Sum of cuts and kerfs on each board', function () {
    var r = C.cutList(96, 0.125, [{ length: 30, qty: 4 }, { length: 22.5, qty: 4 }, { length: 16, qty: 6 }, { length: 9.25, qty: 8 }]);
    var placed = 0, ok = r.boards.every(function (b) { placed += b.cuts.length; return b.cuts.reduce(function (a, c) { return a + c; }, 0) + 0.125 * (b.cuts.length - 1) <= 96 + 1e-9; });
    return ok && placed === 22 ? 1 : 0;
  }, 1);
  check('cutlist', 'hand', 'Four 600 parts from 2400 stock with a 3 mm kerf (boards)', 'Kerf pushes the fourth part onto a second board', function () { return C.cutList(2400, 3, [{ length: 600, qty: 4 }]).boards.length; }, 2);
  check('fraction', 'hand', '0.3125 in as a fraction', '5/16', function () { var f = C.fraction(0.3125, 64); return f.num * 100 + f.den; }, 516);
  check('fraction', 'hand', '2 ft 3 1/2 in, in inches', '27.5', function () { return C.parseInches('2\' 3 1/2"'); }, 27.5);

  /* ---- laser ---- */
  function inside(pts, x, y) {
    var c = false;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) if ((pts[i][1] > y) !== (pts[j][1] > y) && x < (pts[j][0] - pts[i][0]) * (y - pts[i][1]) / (pts[j][1] - pts[i][1]) + pts[i][0]) c = !c;
    return c;
  }
  /* Put the flat panels together in space and count the points that are in no panel, or in more than one. */
  function assemblyFaults(w, d, h, t, finger, lid) {
    var P = {}, bad = 0, N = 41;
    C.boxPanels(w, d, h, t, finger, lid).panels.forEach(function (p) { P[p.name] = p.pts; });
    var axis = function (len) { var a = [t * 0.31, t * 0.77, len - t * 0.31, len - t * 0.77]; for (var i = 0; i < N; i++) a.push((i + 0.4137) * len / N); return a; };
    axis(w).forEach(function (x) { axis(d).forEach(function (y) { axis(h).forEach(function (z) {
      var shell = x < t || x > w - t || y < t || y > d - t || z > h - t || (lid && z < t); /* z runs down from the top edge */
      if (!shell) return;
      var n = 0;
      if (y < t && inside(P.Front, x, z)) n++;
      if (y > d - t && inside(P.Back, x, z)) n++;
      if (x < t && inside(P.Left, y, z)) n++;
      if (x > w - t && inside(P.Right, y, z)) n++;
      if (z > h - t && inside(P.Bottom, x, y)) n++;
      if (lid && z < t && inside(P.Lid, x, y)) n++;
      if (n !== 1) bad++;
    }); }); });
    return bad;
  }
  [[false, 120, 80, 60, 3], [true, 200, 150, 90, 6], [false, 75, 75, 75, 4.5], [true, 61, 143, 38, 3.2]].forEach(function (b) {
    check('box', 'prop', 'A ' + b[1] + ' × ' + b[2] + ' × ' + b[3] + ' box' + (b[0] ? ' with lid' : '') + ' goes together with no gap or overlap (faulty points)', 'Panels assembled in software and sampled at more than 20 000 points in the walls. Each must be inside exactly one panel.', function () { return assemblyFaults(b[1], b[2], b[3], b[4], 10, b[0]); }, 0);
  });
  check('box', 'prop', 'Kerf offset grows a 10 mm square by 1 mm per side to 144 mm²', 'Offsetting a square outward', function () { return C.polygonArea(C.offsetRectilinear([[0, 0], [10, 0], [10, 10], [0, 10]], 1)); }, 144, 1e-9);


  /* ---- added with the second round of research ---- */
  [['g', [-4, -5, -6, -9, -10, -12, -14, -15, -17, -18, -20], 'hi'], ['k', [9, 10, 12, 18, 21, 25, 28, 33, 36, 40, 45], 'hi'], ['m', [12, 15, 18, 25, 30, 35, 40, 46, 52, 57, 63], 'hi'],
    ['n', [16, 19, 23, 33, 39, 45, 52, 60, 66, 73, 80], 'hi'], ['p', [20, 24, 29, 42, 51, 59, 68, 79, 88, 98, 108], 'hi']].forEach(function (r) {
    check('fits', 'ref', r[0] + '6 upper limit in 11 size bands from 3 to 500 mm (mismatches)', 'ISO 286 tables on two reference sites, ' + SEARCHED, function () {
      return [4, 8, 14, 40, 60, 100, 150, 200, 300, 350, 450].filter(function (d, i) { return C.shaftLimits(r[0], 6, d)[r[2]] !== r[1][i]; }).length;
    }, 0);
  });
  check('fits', 'ref', 'All of d9, e8, f7, k6, m6, n6, p6, r6 and s6 at 25 mm (mismatches)', 'ISO 286 tables, ' + SEARCHED, function () {
    return [['d', 9, -65, -117], ['e', 8, -40, -73], ['f', 7, -20, -41], ['k', 6, 15, 2], ['m', 6, 21, 8], ['n', 6, 28, 15], ['p', 6, 35, 22], ['r', 6, 41, 28], ['s', 6, 48, 35]].filter(function (x) { var s = C.shaftLimits(x[0], x[1], 25); return s.hi !== x[2] || s.lo !== x[3]; }).length;
  }, 0);
  check('fits', 'ref', 'r6 and s6 at 4, 8, 14, 40 and 60 mm (mismatches)', 'ISO 286 tables, ' + SEARCHED, function () {
    return [['r', 4, 23, 15], ['r', 8, 28, 19], ['r', 14, 34, 23], ['r', 40, 50, 34], ['r', 60, 60, 41], ['s', 4, 27, 19], ['s', 8, 32, 23], ['s', 14, 39, 28], ['s', 40, 59, 43], ['s', 60, 72, 53]].filter(function (x) { var s = C.shaftLimits(x[0], 6, x[1]); return s.hi !== x[2] || s.lo !== x[3]; }).length;
  }, 0);
  check('holes', 'ref', 'Clearance holes for M2, M5, M10, M14, M16 and M24 (mismatches)', 'ISO 273 as listed by five reference sites, ' + SEARCHED, function () {
    return [['M2', 2.2, 2.4, 2.6], ['M5', 5.3, 5.5, 5.8], ['M10', 10.5, 11, 12], ['M14', 15, 15.5, 16.5], ['M16', 17, 17.5, 18.5], ['M24', 25, 26, 28]].filter(function (r) { var m = C.metric(r[0]); return m.close !== r[1] || m.normal !== r[2] || m.loose !== r[3]; }).length;
  }, 0);
  check('inch', 'ref', '1/4-20 tap drill #7 (mm)', 'University shop chart, ' + SEARCHED, function () { return parseFloat(runTool('inch', { size: '1/4-20' }).tiles[0].s.split(', ')[1]); }, 5.11, 0.005);
  check('grr', 'ref', 'Repeatability of the AIAG example study', 'Worked example quoting 0.202, ' + SEARCHED, function () { return tool('grr', {}, 'Repeatability'); }, 0.202, 0.0005);
  check('grr', 'hand', 'Gage R&R of the same study (%)', 'Recalled from the AIAG manual as 26.68. The inputs were not found online, but the figures agree with each other.', function () { return tool('grr', {}, 'Gage R&R'); }, 26.7, 0.05);
  check('grr', 'hand', 'Distinct categories in the same study', '1.41 × 1.10456 / 0.30575 = 5.09, rounded down', function () { return tool('grr', {}, 'Distinct'); }, 5);
  check('oring', 'ref', 'Squeeze of a 0.103 in ring in a gland 0.081 to 0.083 in deep (%)', 'Published groove chart: 17 to 24 % with tolerances, ' + SEARCHED, function () { return C.oring(2.616, 50, 50, 2.083, 3.62).squeeze * 100; }, 20.5, 3.5);
  check('oring', 'hand', 'Fill of a 0.139 in ring in a 0.112 × 0.1895 in gland (%)', 'π/4 × 0.139² / (0.112 × 0.1895)', function () { return C.oring(0.139, 2, 2, 0.112, 0.1895).fill * 100; }, 71.5, 0.05);
  check('hinge', 'ref', 'Strips for 3 mm sheet, 3 mm strips, 0.2 mm kerf, 90° bend', 'Published lattice hinge example: 23, ' + SEARCHED, function () { return C.hingeLinks(3, 3, 0.2, 90); }, 23);
  check('sheet', 'prop', '200 random jobs: no overlap, nothing off the sheet, kerf kept, no part lost (faults)', 'Every pair of parts on every sheet compared', function () {
    var seed = 7, rnd = function () { seed = seed * 16807 % 2147483647; return seed / 2147483647; }, bad = 0;
    for (var k = 0; k < 200; k++) {
      var kerf = rnd() * 4, parts = [], want = 0;
      for (var i = 0; i < 4; i++) { var q = 1 + Math.floor(rnd() * 5); want += q; parts.push({ w: 40 + rnd() * 500, h: 40 + rnd() * 500, qty: q, name: '' + i }); }
      var r = C.sheetLayout(1200, 800, kerf, parts, k % 2 === 0), got = 0;
      r.sheets.forEach(function (s) {
        got += s.length;
        s.forEach(function (a, i) {
          if (a.x < 0 || a.y < 0 || a.x + a.w > 1200 + 1e-6 || a.y + a.h > 800 + 1e-6) bad++;
          for (var j = i + 1; j < s.length; j++) { var b = s[j]; if (a.x < b.x + b.w + kerf - 1e-6 && b.x < a.x + a.w + kerf - 1e-6 && a.y < b.y + b.h + kerf - 1e-6 && b.y < a.y + a.h + kerf - 1e-6) bad++; }
        });
      });
      if (got !== want) bad++;
    }
    return bad;
  }, 0);
  check('sheet', 'hand', 'Eight 600 × 600 parts from 2440 × 1220 with a 3 mm kerf (sheets)', '4 × 603 = 2412 across, 2 × 603 = 1206 down', function () { return tool('sheet', { parts: '600 x 600 x 8', w: 2440, h: 1220, kerf: 3 }, 'Sheets'); }, 1);

  /* ---- whole-tool checks for tools that had none ---- */
  check('thermal', 'hand', '100 mm of aluminium from 20 to 80 °C (µm)', '23.6 × 0.1 × 60', function () { return tool('thermal', { len: 100, t0: 20, t1: 80, a: 'al', b: 'steel' }, 'Aluminium'); }, 142, 0.5);
  check('circle', 'hand', 'Neighbour distance for 6 holes on a 60 mm circle (mm)', 'A hexagon\'s side equals its radius', function () { return tool('circle', { n: 6, pcd: 60 }, 'Hole to hole'); }, 30, 1e-6);
  check('drive', 'hand', 'Power at 0.4 N·m and 300 rpm (W)', '0.4 × 300 × 2π / 60', function () { return tool('drive', { t: 0.4, rpm: 300 }, 'Power'); }, 12.6, 0.05);
  check('drive', 'hand', 'Thrust of an 8 mm lead screw at 0.4 N·m and 35 % (N)', '2π × 0.4 × 0.35 / 0.008', function () { return tool('drive', { t: 0.4, rpm: 300, ratio: 1, lead: 8, eff: 35 }, 'thrust'); }, 110, 0.5);
  check('kerf', 'hand', 'Kerf from a 19.86 piece and a 20.15 hole (mm)', '(20.15 − 19.86) / 2', function () { return tool('kerf', { drawn: 20, part: 19.86, hole: 20.15 }, 'Kerf'); }, 0.145, 1e-9);
  check('coupon', 'hand', 'Narrowest slot for 3 mm sheet starting 0.3 below (mm)', '3 − 0.3', function () { return tool('coupon', { t: 3, start: 0.3 }, 'Slots'); }, 2.7, 1e-9);
  check('shelf', 'hand', 'Tool result for a 32 × 10 × 3/4 in red oak shelf with 60 lb (in)', '5 W L³ / (384 E I) with E = 1.813 Mpsi and I = 0.3516 in⁴', function () { return tool('shelf', { u: 'in', span: 32, depth: 10, thick: 0.75, mat: 'redoak', load: 60, lu: 'lbf', ends: 'ss' }, 'when loaded'); }, 0.040, 0.0006);

  /* ---- every tool, abused ---- */
  check('all', 'prop', 'Every tool, preset and field survives blank, zero, negative, huge and tiny input (failures)', 'More than 1000 runs. A tool must give a result or a plain message, never a crash, NaN or undefined.', function () {
    var bad = 0;
    var ok = function (id, input, mustWork) {
      var r;
      try { r = runTool(id, input); } catch (e) { return false; }
      if (r.error) return !mustWork && !/NaN|undefined|Infinity/.test(r.error);
      var text = r.tiles.map(function (t) { return [t.k, t.v, t.u || '', t.s || ''].join(' '); }).join('|') + (r.status || '') + (r.figure || '') + (r.table || '') + (r.caption || '');
      return !/NaN|undefined|Infinity/.test(text);
    };
    api.failures = [];
    TOOLS.forEach(function (t) {
      var note = function (what, pass) { if (!pass) { bad++; api.failures.push(t.id + ' ' + what); } };
      note('defaults', ok(t.id, null, true));
      (t.presets || []).forEach(function (p) { note('preset ' + p[0], ok(t.id, p[1], true)); });
      fieldsOf(t).forEach(function (f) {
        var vals = f.options ? f.options.map(function (o) { return o[0]; }) : f.groups ? [].concat.apply([], f.groups.map(function (g) { return g.items.map(function (o) { return o[0]; }); })) : f.kind ? ['', 'abc', '0', '-5'] : ['', 0, -1, 1e6, 1e-6, 2.5];
        vals.forEach(function (x) { var i = {}; i[f.id] = x; note(f.id + ' = ' + x, ok(t.id, i, false)); });
      });
    });
    return bad;
  }, 0);

  /* ---- bend test ---- */
  check('ktest', 'ref', 'K-factor from a published test bend: 0.060 in sheet and radius, 6.000 in strip, legs 3.054 and 3.056', 'SolidWorks forum worked example: 0.38, ' + SEARCHED, function () { return tool('ktest', { t: 1.524, r: 1.524, ang: 90, flat: 152.4, l1: 77.5716, l2: 77.6224 }, 'K-factor'); }, 0.38, 0.005);
  check('ktest', 'prop', 'Bends made with a known K-factor give the same K-factor back (largest error)', 'Sheet metal bend run forwards, Bend test run backwards, 60 combinations', function () {
    var worst = 0;
    [0.5, 1, 2, 3, 6].forEach(function (t) { [0.5, 2, 8].forEach(function (r) { [30, 60, 90, 120].forEach(function (a) {
      var flat = 100 - C.bend(t, r, a, 0.37).deduction; worst = Math.max(worst, Math.abs(C.kFromTest(t, r, a, flat, 60, 40).k - 0.37));
    }); }); });
    return worst;
  }, 0, 1e-9);

  /* ---- wood joints ---- */
  check('joint', 'ref', 'Slope of 1:8 in degrees', 'Popular Woodworking dovetail layout article: 7.1, ' + SEARCHED, function () { return tool('joint', { ratio: 8 }, 'Slope'); }, 7.1);
  check('joint', 'ref', 'Slope of 1:6 in degrees', 'Popular Woodworking dovetail layout article: 9.5, ' + SEARCHED, function () { return tool('joint', { ratio: 6 }, 'Slope'); }, 9.5);
  check('joint', 'hand', 'Tail width at the end: 120 mm board, 3 tails, 6 mm half pins, 8 mm pins (mm)', '(120 − 2 × 6 − 2 × 8) / 3', function () { return tool('joint', {}, 'Tail at'); }, 30.7, 1e-9);
  check('joint', 'prop', 'Tails and pins fill the board exactly, with no overlap, at the end and at the baseline (failures)', '360 layouts', function () {
    var bad = 0;
    [60, 120, 300].forEach(function (w) { [1, 2, 3, 5].forEach(function (n) { [3, 6].forEach(function (h) { [4, 8, 12].forEach(function (g) { [6, 7, 8].forEach(function (q) { [6, 12].forEach(function (t) {
      var d = C.dovetail(w, n, h, g, t, q);
      if (!(d.base > 0)) return;
      var atEnd = 2 * h + (n - 1) * g + n * d.end, atBase = 2 * d.halfBase + (n - 1) * d.pinBase + n * d.base, m = d.marks, last = m[n - 1];
      if (Math.abs(atEnd - w) > 1e-9 || Math.abs(atBase - w) > 1e-9 || Math.abs(w - last[1] - h) > 1e-9 || Math.abs(w - last[3] - d.halfBase) > 1e-9) bad++;
      for (var i = 1; i < n; i++) if (m[i][0] <= m[i - 1][1] || m[i][2] <= m[i - 1][3]) bad++;
    }); }); }); }); }); });
    return bad;
  }, 0);

  /* ---- projects ---- */
  check('flap', 'ref', '28BYJ-48 half steps per turn, from its gear teeth', 'Published count of the opened gearbox: 4075.7728, ' + SEARCHED, function () { return tool('flap', { micro: 2, n: 2 }, 'Steps per flap') * 2; }, 4075.7728, 0.002);
  check('flap', 'hand', 'Steps per flap, 40 flaps, 2048 steps', '2048 / 40', function () { return tool('flap', { motor: 'byj64' }, 'Steps per flap'); }, 51.2);
  check('flap', 'prop', 'Rounded targets counted from zero never drift, over 1000 turns (largest error in steps)', 'The method given in the notes, simulated', function () {
    var rev = C.MOTOR_STEPS.byj, n = 40, worst = 0;
    for (var i = 0; i < n * 1000; i++) worst = Math.max(worst, Math.abs(Math.round(i * rev / n) - i * rev / n));
    return worst <= 0.5 ? 0 : worst;
  }, 0);
  check('flap', 'prop', 'Turns until one flap wrong agrees with a step by step simulation (difference in turns)', 'Rounded step count added again and again', function () {
    var rev = C.MOTOR_STEPS.byj, n = 40, per = rev / n, sent = 0, i = 0;
    while (Math.abs(sent - i * per) < per) { sent += Math.round(per); i++; }
    return Math.abs(i / n - C.flapDrive(n, rev).turns);
  }, 0, 0.03);
  check('bookcase', 'prop', 'Boards and openings add up to the outside size (failures)', '240 bookshelves', function () {
    var bad = 0;
    [24, 32, 48].forEach(function (w) { [30, 60, 84].forEach(function (h) { [0.72, 0.75].forEach(function (t) { [0, 1, 3, 5].forEach(function (n) { [0, 0.25].forEach(function (g) { [0, 3].forEach(function (k) {
      var b = C.bookcase(w, h, 12, t, n, g, k, 0.25);
      if (Math.abs(k + (n + 2) * t + (n + 1) * b.opening - h) > 1e-9 || Math.abs(b.shelf - 2 * g + 2 * t - w) > 1e-9) bad++;
    }); }); }); }); }); });
    return bad;
  }, 0);
  check('bookcase', 'hand', 'Clear height: 60 in tall, 3 in kick, 4 shelves, 0.72 in boards (in)', '(60 − 3 − 6 × 0.72) / 5', function () { return tool('bookcase', {}, 'Clear height'); }, 10.54, 0.005);
  check('table', 'hand', 'Long apron: 44 in top, 1 in overhang, 1.75 in legs, 1 in tenons (in)', '44 − 2 − 3.5 + 2', function () { return C.apronTable(44, 22, 0.875, 17, 1.75, 1, 1).long; }, 40.5);
  check('table', 'prop', 'Top movement matches the Wood movement tool (difference, in)', 'Same board in both tools', function () { return tool('table', {}, 'Top moves') - tool('wood', { w: 22, sp: 'walnut', cut: 't', lo: 30, hi: 65, temp: 21 }, 'Seasonal'); }, 0, 1e-9);
  check('journal', 'hand', 'Outside height for a 140 mm notebook (mm)', '140 + 2 × (3.5 + 2)', function () { return C.journal(90, 140, 14, 1.6, 3.5, 2, 55).h; }, 151);
  check('journal', 'prop', 'Width equals the length of the leather traced round the notebook (difference, mm)', 'Path at mid-thickness added up in 20,000 pieces', function () {
    var r = 0.8, side = 90 + 5.5, len = 2 * side + 14, n = 10000, x = r, y = 0;
    for (var i = 1; i <= n; i++) { var a = Math.PI / 2 * i / n, X = r * Math.cos(a), Y = r * Math.sin(a); len += 2 * Math.hypot(X - x, Y - y); x = X; y = Y; }
    return Math.abs(len - C.journal(90, 140, 14, 1.6, 3.5, 2, 55).w);
  }, 0, 1e-4);
  check('battery', 'ref', 'Days from 1600 mAh at an average of 0.615 mA', 'Published ESP32 worked example: about 108, ' + SEARCHED, function () { return C.batteryLife(1600, 615, 0, 0, 600, 0).days; }, 108, 0.5);
  check('battery', 'hand', 'Average current: 120 mA for 5 s every hour, 10 µA asleep (µA)', '120000 × 5 / 3600 + 10 × 3595 / 3600', function () { return tool('battery', {}, 'Average'); }, 177, 0.5);
  check('battery', 'prop', 'Self-discharge formula matches an hour by hour simulation (difference in days)', '2000 mAh, 0.18 mA, 3 % a month', function () {
    var q = 2000, k = -Math.log(0.97) / (30.44 * 24), h = 0;
    while (q > 0) { q -= 0.18 + k * q; h++; }
    return Math.abs(h / 24 - C.batteryLife(2000, 180, 0, 0, 3600, 3).days);
  }, 0, 0.3);
  check('mirror', 'hand', 'Width of a 24 in 16:9 picture (mm)', '24 × 25.4 × 16 / √337', function () { return C.screen(24, 16, 9).w; }, 531.3, 0.05);
  check('mirror', 'ref', 'Weight of 1 m² of 4 mm glass (kg)', 'Published 2.5 kg/m² per mm, ' + SEARCHED, function () { return tool('mirror', { gw: 1000, gh: 1000, gt: 4, kg: 0 }, 'Weight'); }, 10);
  check('rail', 'ref', 'Allowable pull of a 0.190 in screw in wood of density 0.45, per inch (lb)', 'Engineering ToolBox worked example: 109, ' + SEARCHED, function () { return C.screwHold(0.45, 0.19 * 25.4, 25.4) / 0.453592; }, 109, 1);
  check('rail', 'hand', 'Hook spacing: 900 mm, 6 hooks, 75 mm ends (mm)', '(900 − 150) / 5', function () { return tool('rail', {}, 'Hook spacing'); }, 150);
  check('rail', 'hand', 'Wood between two 150 mm bowls in 900 mm (mm)', '(900 − 300) / 3', function () { return tool('rail', {}, 'Wood between'); }, 200);

  /* ---- my shop ---- */
  var SAMPLE = { sheets: [{ id: 'a', name: 'Birch', t: 3.05, kerf: 0.12, p: 100, v: 3 }, { id: 'b', name: 'MDF', t: 2.9 }], bends: [{ id: 'c', name: '5052', t: 2, r: 1.6, k: 0.42 }], bench: { sawMm: 2.4, sq: 57 }, active: { sheet: 'a', bend: 'c' } };
  check('shop', 'prop', 'Every tool field My shop fills in really exists (missing)', 'Compared with the live list of tools', function () {
    var miss = 0, all = [];
    Object.keys(Shop.FILLS).forEach(function (g) { Object.keys(Shop.FILLS[g]).forEach(function (k) { all = all.concat(Shop.FILLS[g][k]); }); });
    all.concat(Shop.GUESSES).forEach(function (p) { p = p.split('.'); var t = TOOLS.filter(function (x) { return x.id === p[0]; })[0]; if (!t || !fieldsOf(t).some(function (f) { return f.id === p[1] && !f.options; })) miss++; });
    return miss;
  }, 0);
  check('shop', 'hand', 'The sheet in use sets the kerf in the box tool (mm)', 'Saved as 0.12', function () { return Shop.fills(Shop.clean(SAMPLE))['box.kerf']; }, 0.12);
  check('shop', 'prop', 'A sheet with no measured kerf leaves the box tool alone (values filled)', 'MDF saved without a kerf', function () { var s = Shop.clean(SAMPLE); s.active.sheet = 'b'; return Shop.fills(s)['box.kerf'] === undefined ? 0 : 1; }, 0);
  check('shop', 'prop', 'A backup restores exactly what was copied (differences)', 'Round trip', function () { var s = Shop.clean(SAMPLE); return JSON.stringify(Shop.fromBackup(Shop.toBackup(s))) === JSON.stringify(s) ? 0 : 1; }, 0);
  check('shop', 'prop', 'Damaged backups and impossible values are refused (let through)', '14 bad inputs', function () {
    var bad = 0;
    ['', 'hello', '{}', '[]', 'null', '{"toolbox":1}', '{"toolbox":2,"shop":{}}'].forEach(function (x) { if (Shop.fromBackup(x) !== null) bad++; });
    [{ sheets: 'x' }, { sheets: [null, 5, {}] }, { sheets: [{ id: 'a', name: 'n', t: -1 }] }, { sheets: [{ id: 'a', name: '', t: 3 }] }, { bends: [{ id: 'a', name: 'n', k: 0.9 }] }].forEach(function (d) { var s = Shop.clean(d); if (s.sheets.length || s.bends.length) bad++; });
    if (Object.keys(Shop.clean({ bench: { sq: 'NaN', sawMm: 1e9, nope: 3 } }).bench).length) bad++;
    if (Shop.clean({ active: { sheet: 'gone' } }).active.sheet) bad++;
    return bad;
  }, 0);

  check('all', 'prop', 'No input box shares a page id with a results panel, and no label hides a µ behind capitals (clashes)', 'Labels are shown in capitals, where µA would read as MA', function () {
    var ids = {}, bad = 0;
    TOOLS.forEach(function (t) {
      [t.id + '-out'].concat(fieldsOf(t).map(function (f) { return t.id + '-' + f.id; })).forEach(function (i) { if (ids[i]) bad++; ids[i] = 1; });
      fieldsOf(t).forEach(function (f) { if (/µ/.test(f.label)) bad++; });
      (t.presets || []).forEach(function (p) { if (/µ/.test(p[0])) bad++; });
      var r = runTool(t.id);
      r.tiles.forEach(function (x) { if (/µ/.test(x.k)) bad++; });
      if (/µ/.test(String(r.status)) || /<th>[^<]*µ/.test(r.table || '')) bad++;
    });
    return bad;
  }, 0);

  /* One realistic job for every tool, answered separately in Python before the tool was tried. */
  Object.keys(Work.JOBS).forEach(function (id) {
    Work.JOBS[id].want.forEach(function (w) {
      check(id, 'job', w[0].replace(/^~table /, '') + ' for this job: ' + Work.JOBS[id].q, 'Same job worked out in Python, 25 Dec 2026', function () { return Work.answer(w, runTool(id, Work.JOBS[id].set)); }, w[1], w[2]);
    });
  });
  check('all', 'prop', 'The working shown under each tool agrees with its answer, for the starting values, every preset and the example job (disagreements)', 'The working is a second calculation that does not use the tool\'s own code', function () {
    var bad = 0;
    TOOLS.forEach(function (t) {
      [{}, Work.JOBS[t.id].set].concat((t.presets || []).map(function (p) { return p[1]; })).forEach(function (set) {
        var r = runTool(t.id, set), v = {};
        fieldsOf(t).forEach(function (f) { var raw = f.id in set ? set[f.id] : f.value; v[f.id] = f.options || f.groups || f.kind ? String(raw) : raw === '' ? NaN : parseFloat(raw); });
        Work.WORK[t.id](v, TOOLS.data).forEach(function (s) { if (Work.agrees(s, r.tiles) === false) bad++; });
      });
    });
    return bad;
  }, 0);

  /* ---- what gives first in a bolted joint ---- */
  check('torque', 'ref', 'Area that shears when M8 bolt threads strip (mm² per mm engaged)', 'published metric thread area table; the tool is within 1 %', function () { return C.threadShear(8, 1.25).ext; }, 12.2, 0.15);
  check('torque', 'ref', 'Area that shears when M8 nut threads strip (mm² per mm engaged)', 'published metric thread area table', function () { return C.threadShear(8, 1.25).int; }, 16.8, 0.15);
  check('torque', 'hand', 'M8 class 8.8 with K 0.20 snaps at (N·m)', 'pull and twist combined by von Mises, worked in Python', function () { return tool2('torque', { size: 'M8', cls: '8.8', cond: '0.20' }, 'snap'); }, 36.005, 0.05);
  check('torque', 'hand', 'M8 class 8.8 with K 0.20 stretches for good at (N·m)', 'pull and twist combined by von Mises, worked in Python', function () { return tool2('torque', { size: 'M8', cls: '8.8', cond: '0.20' }, 'stretch'); }, 28.804, 0.05);
  check('torque', 'hand', 'M6 class 12.9 in 6 mm of aluminium thread strips the aluminium at (N·m)', 'thread area from the ISO 965 size limits, 0.577 × 310 MPa, worked in Python. The tool works the limits out by formula, so 1 % is allowed', function () { return tool2('torque', { size: 'M6', cls: '12.9', cond: '0.18', into: 'al', eng: 6 }, 'hole'); }, 14.13, 0.14);
  check('fits', 'hand', '25 mm H7/k6, pairs that need pressing (%)', 'normal spread worked in Python', function () { return tool('fits', { size: 25, hl: 'H', hg: '7', sl: 'k', sg: '6' }, 'Pairs that need'); }, 31.353, 0.5);
  check('stack', 'hand', 'Example stack with limits 0.65 to 0.85 mm, builds inside (%)', 'normal spread worked in Python', function () { return tool('stack', { min: 0.65, max: 0.85 }, 'Builds inside'); }, 99.674, 0.01);

  check('cutlist', 'prop', 'The cutting table has one row for every board, and its cuts are the parts asked for', '22 parts across 5 boards in the starting example', function () { var t = runTool('cutlist', {}).table; return (t.match(/<tr>/g).length - 1) * 100 + t.match(/<td style[^>]*>[^<]*/g).join('').split(' · ').length + 4; }, 522);
  /* ---- pictures ---- */
  function tool2(id, input, row) { return runTool(id, input).joint.rows.filter(function (x) { return x.id === row; })[0].torque; }
  check('all', 'prop', 'Every picture draws with no broken numbers, at both sizes and in every view, for the starting values, presets, example jobs and both ends of every slider (faults)', 'every shape and caption searched for NaN, Infinity, undefined and negative sizes', function () {
    var Pics = typeof module !== 'undefined' && module.exports ? require('./pics.js') : root.Pics, bad = 0;
    TOOLS.forEach(function (t) {
      var sets = [{}].concat((t.presets || []).map(function (p) { return p[1]; }), Work.JOBS[t.id] ? [Work.JOBS[t.id].set || {}] : []);
      Object.keys(Pics.SLIDES).forEach(function (k) { var a = k.split('.'), o, q; if (a[0] !== t.id) return; o = {}; o[a[1]] = Pics.SLIDES[k][0]; q = {}; q[a[1]] = Pics.SLIDES[k][1]; sets.push(o, q); });
      sets.forEach(function (set) {
        var v = {}, r, pic = Pics.PICS[t.id];
        fieldsOf(t).forEach(function (f) { var raw = Object.prototype.hasOwnProperty.call(set, f.id) ? set[f.id] : f.value; v[f.id] = f.options || f.groups || f.kind ? String(raw) : raw === '' ? NaN : parseFloat(raw); });
        r = t.run(v); if (r.error) return;
        [360, 640].forEach(function (W) {
          var views = pic.views; if (views && pic.show) views = pic.show(v, views);
          (views || [['']]).forEach(function (x) {
            var out; try { out = pic.draw(v, r, TOOLS.data, W, x[0], ''); out = JSON.stringify(out); } catch (e) { out = 'NaN ' + e.message; }
            if (/NaN|Infinity|undefined|(width|height|r)=\\?"-/.test(out)) { bad++; if (api.failures.length < 20) api.failures.push('picture ' + t.id + ' ' + x[0] + ' ' + W + ' ' + JSON.stringify(set).slice(0, 80) + ' ' + (/.{40}(NaN|Infinity|undefined|(width|height|r)=\\?"-).{0,30}/.exec(out) || [out.slice(0, 90)])[0]); }
          });
        });
      });
    });
    return bad;
  }, 0);

  /* ---- going deeper: each answer below was worked out in Python with a different method from the one in the tool ---- */
  var PY = function (how) { return 'Worked out in Python, 30 Dec 2026, ' + how; };
  var J1 = { size: 'M8', cls: '8.8', part: 'al', grip: 20, pull: 3000 }, TUBE = { kind: 'cant-point', len: 400, load: 5, lu: 'kgf', mat: 'al', sec: 'rtube', a: 20, b: 2 };
  check('torque', 'hand', 'Share of an outside pull an M8 bolt feels, 20 mm of aluminium (%)', PY('by integrating the squeezed cones'), function () { return tool('torque', J1, 'Share of the pull'); }, 40.333, 0.06);
  check('torque', 'hand', 'Pull that opens the same joint (kN)', PY('from the integrated stiffness'), function () { return tool('torque', J1, 'Pull that opens'); }, 26.689, 0.06);
  check('torque', 'hand', 'Sideways load before it slides, 3 kN pull on (kN)', PY('from the integrated stiffness'), function () { return tool('torque', J1, 'Sideways load'); }, 1.523, 0.006);
  check('beam', 'hand', 'Sag of the same tube fixed at both ends, 5 kg at centre (mm)', PY('F L³ / (192 E I)'), function () { return tool('beam', { kind: 'ff-point', len: 400, load: 5, lu: 'kgf', mat: 'al', sec: 'rtube', a: 20, b: 2 }, 'Max deflection'); }, 0.030091, 0.0001);
  [['cant-point', 11.316, 86.04], ['cant-udl', 22.704, 113.72], ['ss-point', 45.090, 285.95], ['ss-udl', 63.732, 319.21], ['ff-point', 90.337, 616.01], ['ff-udl', 144.474, 723.60]].forEach(function (k) {
    [5, 0.05].forEach(function (kg, i) {
      check('beam', 'hand', 'Wobble of a 400 mm aluminium tube, ' + k[0].replace('cant', 'cantilever').replace('ss', 'resting on both ends').replace('ff', 'fixed at both ends').replace('-point', ', one weight').replace('-udl', ', weight spread out') + ', ' + kg + ' kg (Hz)', PY('with a 60 element finite element model'), function () { return tool('beam', { kind: k[0], len: 400, load: kg, lu: 'kgf', mat: 'al', sec: 'rtube', a: 20, b: 2 }, 'Wobbles at'); }, k[i + 1], k[i + 1] * 0.012);
    });
  });
  check('beam', 'hand', 'Load that brings the tube to its limit (kg)', PY('stress × I / (length × half depth)'), function () { return tool('beam', TUBE, 'Load that reaches'); }, 55.388, 0.06);
  check('spring', 'ref', 'Strength of 2.5 mm music wire (MPa)', 'Worked solution using Shigley table 10-4, confirmed by web search on 30 Dec 2026', function () { return C.wireStrength('music', 2.5); }, 1936, 1);
  check('spring', 'hand', 'Margin of a 1.5 mm music wire spring, 14 mm outside, 8 mm squeeze (×)', PY('Wahl stress against 45 % of strength'), function () { return tool('spring', { wire: 1.5, od: 14, coils: 6, free: 35, defl: 8, mat: 'music' }, 'Margin when'); }, 2.4689, 0.006);
  check('spring', 'hand', 'The same spring made 120 mm long bows after (mm)', PY('Shigley equation 10-10'), function () { return tool('spring', { wire: 1.5, od: 14, coils: 6, free: 120, defl: 8, mat: 'music' }, 'Bows sideways'); }, 15.694, 0.06);
  check('press', 'hand', 'Combined stress at the bore of an aluminium hub, 35 µm (MPa)', PY('from the full stress tensor'), function () { return tool('press', { d: 20, od: 40, bore: 0, len: 15, imin: 14, imax: 35, hub: 'al', shaft: 'steel', mu: 0.12 }, 'Hub stress, combined'); }, 125.69, 0.6);
  check('press', 'hand', 'Torque the aluminium hub still holds at 40 °C (N·m)', PY('Lamé equations with the interference that is left'), function () { return tool('press', { d: 20, od: 40, bore: 0, len: 15, imin: 14, imax: 35, hub: 'al', shaft: 'steel', mu: 0.12, temp: 40 }, 'Torque held at'); }, 16.084, 0.06);
  check('fits', 'hand', 'H7/g6 at 25 mm, aluminium hole and steel shaft at 60 °C, tightest (µm)', '7 + (23.6 − 11.7) × 0.025 × 40', function () { return tool('fits', { temp: 60, hm: 'al', sm: 'steel' }, 'Tightest at'); }, 19, 0.5);
  check('holes', 'ref', 'M8 blind hole for 16 mm of thread, spiral flute tap (mm)', 'A machinist\'s example of about 20 mm, found by web search on 30 Dec 2026', function () { return tool('holes', { size: 'M8', deep: 16, tap: '3' }, 'Drill this deep'); }, 19.8, 0.06);
  check('feeds', 'ref', 'Power for 80 wide × 2 deep at 280 mm/min and 1800 N/mm², 80 % efficient (kW)', 'Mitsubishi Materials worked example, found by web search on 30 Dec 2026', function () { return C.milling(200, 80, 2, 0.2, 280, 1800, 0).power / 1000 / 0.8; }, 1.68, 0.001);
  check('feeds', 'hand', 'Power for a 10 mm, 4 flute cutter in steel, 2 mm wide, 5 mm deep, 0.06 mm chips (W)', PY('by integrating the chip along the arc'), function () { return tool('feeds', { mat: 'steel', tool: 'carbide', dia: 10, flutes: 4, max: '', fz: 0.06, ae: 2, ap: 5 }, 'Power at'); }, 647.6, 0.6);
  check('cpk', 'prop', 'The bell-shape test rejects about 1 in 20 truly normal samples of 30 (%)', 'Must be 5 %. 20 000 random samples in Python gave 5.2 %; 2 000 here', function () {
    var seed = 7, rnd = function () { seed = seed * 16807 % 2147483647; return seed / 2147483647; }, bad = 0;
    for (var i = 0; i < 2000; i++) { for (var a = [], j = 0; j < 30; j++) a.push(sqrt2ln(rnd()) * Math.cos(2 * Math.PI * rnd())); if (C.andersonDarling(a).p < 0.05) bad++; }
    return bad / 20;
  }, 5, 1.2);
  check('cpk', 'hand', 'Bell-shape statistic of a lopsided sample of 12', 'Same data through SciPy, with the small-sample correction', function () { return C.andersonDarling([1.2, 0.3, 2.5, 0.8, 0.1, 3.9, 0.6, 1.7, 0.4, 0.9, 5.2, 0.2]).A; }, 1.01296, 0.0001);
  check('cpk', 'hand', 'What a measured 1.33 proves with 50 parts', PY('Bissell\'s formula. In 40 000 simulated samples it held 97 % of the time'), function () { return C.cpkFloor(1.33, 50); }, 1.0958, 0.0005);
  check('compare', 'hand', 'Smallest shift the example would catch', PY('normal curve from SciPy'), function () { return tool('compare', {}, 'Smallest shift'); }, 0.06055, 0.0006);
  check('compare', 'hand', 'Parts in each group to catch a shift of 0.05', PY('normal curve from SciPy'), function () { return tool('compare', { care: 0.05 }, 'Parts needed'); }, 17, 0);
  check('thermal', 'hand', 'Stress in steel held rigid through 100 °C (MPa)', '200 GPa × 11.7 × 100 / 1000', function () { return tool('thermal', { a: 'steel', t0: 0, t1: 100 }, 'Stress if held'); }, 234, 0.1);
  check('bend', 'ref', '2 mm mild steel in a 16 mm die, one metre long (kN)', 'A tooling chart gives 16.3 tonnes, 160 kN, for its steel. Found by web search on 30 Dec 2026. The formula here gives 142 at 400 MPa', function () { return tool('bend', { t: 2, die: 16, wide: 1000 }, 'Force to bend'); }, 160, 20);
  check('bend', 'ref', 'Shortest leg on a 16 mm die (mm)', 'The same chart gives 12.4 mm', function () { return tool('bend', { t: 2, die: 16 }, 'Shortest leg'); }, 12.4, 1.2);
  check('oring', 'hand', '2 mm ring at its loosest, depth 1.6 ± 0.05 (% squeeze)', PY('constant rubber volume'), function () { return tool('oring', { type: 'radial', cs: 2, id: 20, seat: 20.4, depth: 1.6, width: 2.7 }, 'Squeeze at the'); }, 13.282, 0.06);
  check('stack', 'hand', 'Drift allowance on the example stack, lower end (mm)', '0.75 − 1.5 × √(0.05² + 0.06² + 0.03² + 0.05² + 0.03²)', function () { return tool('stack', {}, 'With parts drifting'); }, 0.75 - 1.5 * Math.sqrt(0.0104), 0.0006);

  /* ---- typing into a number box ---- */
  [['3/8 in', 'mm', 9.525], ['1 3/8"', 'mm', 34.925], ['1-3/8 in', 'mm', 34.925], ['25.4/2', 'mm', 12.7], ['5\' 2"', 'in', 62], ['2,5', 'mm', 2.5], ['1,000', 'rpm', 1000], ['70 F', '°C', 21.1111], ['10 thou', 'µm', 254], ['5 lb', 'N', 22.2411], ['(2+3)*4', 'mm', 20], ['1½', 'in', 1.5], ['−3', 'mm', -3], ['5 cm', 'mm', 50]].forEach(function (x) {
    check('all', 'hand', 'Typing ' + x[0] + ' into a box in ' + x[1], 'Unit conversion by hand', function () { return C.parseEntry(x[0], x[1]); }, x[2], 0.0001);
  });
  check('all', 'prop', 'Nonsense in a number box is refused, not guessed (count accepted)', 'abc, 5/0, 3 kg in a mm box, 2(3), 4 5, 1..2', function () { return ['abc', '5/0', '3 kg', '2(3)', '4 5', '1..2', '', '-', '3/'].filter(function (x) { return isFinite(C.parseEntry(x, 'mm')); }).length; }, 0);

  /* Where each tool's numbers come from, and what still needs checking.
     status: 'ok' = confirmed against a published source, 'memory' = typed from memory and not yet confirmed,
             'bench' = depends on your machine or material, so it has to be measured. */
  var DATA = {
    fits: [['ok', 'g6, k6, m6, n6 and p6 match published tables in every band from 3 to 500 mm. d9, e8, f7, r6 and s6 confirmed at the sizes listed above.'], ['memory', 'r and s deviations above 65 mm, and everything at or below 3 mm, were typed from memory.'], ['ok', 'Heat changes use the same expansion values as Thermal growth.']],
    torque: [['ok', 'Proof strengths match ISO 898-1. Nut factors 0.30, 0.20, 0.18 and 0.16 match Shigley table 8-15 as quoted online; 0.12 for anti-seize comes from the SolidWorks help page.'], ['ok', 'Bolt strengths match ISO 898-1, and bearing pressures for steel and aluminium match a published fastener table.'], ['memory', 'Stainless bolt values, and the strength of brass, stainless and plastic parts, were not confirmed.'], ['memory', 'What gives first ignores uneven threads, bending and prying. Real joints usually give earlier, so treat it as an order and not a promise.'], ['bench', 'The real nut factor of your joint. Published scatter is about ±25 % on clamp load.'], ['memory', 'The 0.15 grip between plain metal parts is a cautious figure with no standard behind it. US steel rules give 0.30 for clean mill-scale steel.']],
    holes: [['ok', 'Clearance holes confirmed for 11 of 13 sizes. Cap screw head heights and key sizes match a published ISO 4762 table for every size.'], ['memory', 'Clearance holes for M2.5 and M6 agree with a CAD library but not a second source.'], ['bench', 'Head diameters are for plain heads. Knurled heads run up to 0.4 mm larger, so allow for that in a counterbore.'], ['memory', 'Tapered threads per tap type are the usual ranges. Makers differ.']],
    inch: [['ok', 'All 14 tap drills and the clearance drills match published US shop charts.']],
    feeds: [['ok', 'Surface speeds for the metals and plastics, and chip loads for aluminium, brass, steel and stainless, sit inside published ranges.'], ['ok', 'For carbide in mild steel a university shop guide is more cautious, at 76 m/min against 120 here. Start lower on a light machine.'], ['memory', 'Wood speeds and plastic and wood chip loads were not looked up.'], ['bench', 'Your machine\'s rigidity and the actual cutter decide the real limits.'], ['ok', 'Cutting force values come from published tables, which differ from each other by 20 % or more.']],
    beam: [['memory', 'Material stiffness and strength values are typical handbook figures. Printed plastic values are rough.'], ['memory', 'Densities used for the wobble and own weight are typical handbook figures.']],
    press: [['bench', 'Friction coefficient and the interference lost to surface roughness.'], ['memory', 'Hub strengths are typical. Brass and cast iron are rough.']],
    thermal: [['ok', 'Stainless 304, titanium, brass, ABS, copper, cast iron and acrylic sit inside published ranges, and steel and aluminium are close to them.'], ['memory', 'PLA, PETG and nylon were not confirmed.'], ['memory', 'Stiffness of copper, titanium, ABS and nylon are typical values, not looked up.']],
    wood: [['ok', 'The humidity equation reproduces the Wood Handbook table. Coefficients for all ten species match published copies of table 13-5 (white oak, maple and cherry to two figures).'], ['bench', 'How fast your piece follows the room. Finish and thickness slow it down.']],
    shelf: [['ok', 'Stiffness for all ten species matches published Wood Handbook values. MDF and particleboard use the low end of the published range.'], ['memory', 'The Eurocode creep factors were found on one secondary site only.'], ['bench', 'Sheet goods vary by brand. The maker\'s data sheet beats these numbers.']],
    kerf: [['bench', 'No published kerf figure was found for the xTool D1 Pro 10 W. Kerf is a property of your machine, material and settings, and with a 0.08 × 0.06 mm spot it may differ between X and Y.']],
    coupon: [['bench', 'This tool is the bench test. Nothing in it is assumed.']],
    box: [['ok', 'Joint geometry proven by assembling the panels in software.'], ['memory', 'Sources give the D1 Pro 10 W bed as 430 × 400 mm or 430 × 390 mm. The tool uses the smaller size.'], ['bench', 'Fit depends on measured kerf and sheet thickness. The 0.15 mm default kerf is a placeholder.']],
    spring: [['ok', 'Shear modulus for all three wires matches published spring tables.'], ['ok', 'Strength of music wire and of stainless up to 2.5 mm, and the 45 % and 35 % limits, match published copies of Shigley tables 10-4 and 10-6.'], ['memory', 'Strength of stainless above 2.5 mm and of phosphor bronze was not found in a second source.']],
    flap: [['ok', 'The 28BYJ-48 gear teeth and the 0.76 mm, 54 × 42.8 mm flaps are published figures.'], ['bench', 'Steps per turn of your motor, its current, and whether the hanging flaps clear the frame.']],
    bookcase: [['ok', 'Shelf spacing, depth and span guidance comes from a published shelf design guide.'], ['ok', 'The 22 lb per foot of books used for the sag check sits inside a published range of 20 to 25 lb. Heavy books run to 40 lb.'], ['bench', 'Measure your sheet. Plywood sold as 3/4 in is usually thinner.']],
    table: [['ok', 'Wood movement uses the confirmed Wood Handbook coefficients.'], ['bench', 'The real humidity swing in your room.']],
    journal: [['ok', 'Pocket (90 × 140 mm), 3 1/2 × 5 1/2 in and A6 sizes are published. A5 is the ISO size.'], ['bench', 'Your notebook, with its cover on, and how much ease your leather needs.']],
    battery: [['ok', 'ESP32 sleep at 10 µA, a dev board at 3.8 mA and self-discharge of 1 to 3 % a month are published measurements.'], ['bench', 'Sleep current, awake current and awake time of your own board.']],
    mirror: [['ok', 'Glass weight per square metre is published.'], ['memory', 'Acrylic density of 1.19 was not confirmed.'], ['bench', 'The panel outside its metal edge, and how bright it looks through your mirror.']],
    rail: [['ok', 'The screw formula reproduces its published example.'], ['memory', 'Stud density of 0.42 is a typical value for spruce, pine and fir, not looked up.'], ['bench', 'Bowl size under the rim, and that every screw is in a stud.']],
    ktest: [['ok', 'The formula reproduces a published test bend. Two published calculators use the same formula.'], ['bench', 'The result is only as good as your measurements. The tool shows how much a 0.1 mm error matters.']],
    joint: [['ok', 'The 1:6 and 1:8 slopes and their angles are published conventions.'], ['bench', 'The real width of your cutter, and whether the joint is tight. Test on scrap.']],
    bend: [['bench', 'K-factor depends on your material and tooling. Bend a test strip.'], ['ok', 'Force formula and the 8 × thickness die rule are published, and agree with a tooling chart to about 12 %.'], ['memory', 'Sheet strengths, and the radius for aluminium and stainless as a share of the die, are typical values.']],
    stitch: [['bench', 'Thread use varies with how hard you pull and the thread size. Check against one real seam.']],
    grr: [['ok', 'K1, K2 and K3 for the 10 part, 3 person, 3 trial study confirmed.'], ['ok', 'K2 and K3 for the other study sizes match a published table (confirmed 25 Dec 2026).'], ['memory', 'K1 of 0.8862 for two trials was not looked up.']],
    oring: [['ok', 'Fill and stretch limits as quoted from the Parker handbook.'], ['memory', 'Squeeze ranges come from secondary design guides that differ by a few percent.'], ['bench', 'Swell in your fluid and temperature. Ask the seal maker.'], ['ok', 'Section tolerances match published AS568 tables.']],
    hinge: [['ok', 'The strip count reproduces a published example.'], ['bench', 'Whether your sheet survives the bend. Nothing here predicts strength.']]
  };

  function run(tools) {
    TOOLS = tools || TOOLS;
    return list.map(function (c) {
      var got, pass;
      try { got = c.got(); pass = Math.abs(got - c.want) <= c.tol; } catch (e) { got = NaN; pass = false; }
      return { tool: c.tool, kind: c.kind, name: c.name, source: c.source, want: c.want, got: got, pass: pass };
    });
  }
  var api = { run: run, DATA: DATA, failures: [] };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
    if (require.main === module) {
      var res = run(require('./tools.js')), failed = res.filter(function (r) { return !r.pass; });
      res.forEach(function (r) { console.log((r.pass ? 'pass  ' : 'FAIL  ') + r.tool + ': ' + r.name + '  (got ' + r.got + ', want ' + r.want + ')'); });
      console.log('\n' + (res.length - failed.length) + ' of ' + res.length + ' checks pass');
      if (api.failures.length) console.log(api.failures.join('\n'));
      process.exitCode = failed.length ? 1 : 0;
    }
  } else root.Checks = api;
})(typeof self !== 'undefined' ? self : this);

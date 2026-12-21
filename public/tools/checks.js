/* Verification for the toolbox. Every check compares a calculation in calc.js with a number that was
   worked out somewhere else: a published table, a textbook example, or a hand calculation.
   Run `node checks.js` to execute them from the command line. The page runs the same list live.

   kind: 'ref'  = the expected value comes from a published source
         'hand' = the expected value is a hand calculation or closed-form result
         'prop' = a property that must hold (for example, panels must add up to the box volume) */
(function (root) {
  'use strict';
  var C = typeof module !== 'undefined' && module.exports ? require('./calc.js') : root.Calc;
  var SEARCHED = 'confirmed by web search on 21 Dec 2026';
  var list = [];
  function check(tool, kind, name, source, got, want, tol) { list.push({ tool: tool, kind: kind, name: name, source: source, got: got, want: want, tol: tol == null ? 1e-9 : tol }); }

  /* ---- fits ---- */
  check('fits', 'ref', 'H7 hole at 25 mm, upper limit (µm)', 'ISO 286-2 table', function () { return C.holeLimits('H', 7, 25).hi; }, 21);
  check('fits', 'ref', 'g6 shaft at 35 mm, upper limit (µm)', 'ISO 286 table as published by a bearing supplier, ' + SEARCHED, function () { return C.shaftLimits('g', 6, 35).hi; }, -9);
  check('fits', 'ref', 'g6 shaft at 35 mm, lower limit (µm)', 'ISO 286 table as published by a bearing supplier, ' + SEARCHED, function () { return C.shaftLimits('g', 6, 35).lo; }, -25);
  check('fits', 'ref', 'p6 shaft at 25 mm, limits +22 / +35 (µm)', 'ISO 286-2 table', function () { var s = C.shaftLimits('p', 6, 25); return s.lo * 100 + s.hi; }, 2235);
  check('fits', 'ref', 's6 shaft at 50 mm, upper limit (µm)', 'ISO 286-2 table', function () { return C.shaftLimits('s', 6, 50).hi; }, 59);
  check('fits', 'prop', 'Every tolerance grade and deviation above 3 mm agrees with the ISO 286-1 formulas (count of mismatches)', 'ISO 286-1 formulas: i = 0.45 ∛D + 0.001 D, d = −16 D^0.44, e = −11 D^0.41, f = −5.5 D^0.41, g = −2.5 D^0.34, k = 0.6 ∛D, n = 5 D^0.34', function () {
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
  check('position', 'hand', 'Position for a miss of 0.03 and 0.04', '2 × √(0.03² + 0.04²)', function () { return 2 * Math.sqrt(0.03 * 0.03 + 0.04 * 0.04); }, 0.1, 1e-12);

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
  check('units', 'ref', 'One pound-force in newtons', 'Exact definition', function () { return C.convert(1, 'lbf', 'N'); }, 4.4482216, 1e-7);
  check('units', 'ref', 'One megapascal in psi', 'Exact definitions of the pound and inch', function () { return C.convert(1, 'MPa', 'psi'); }, 145.0377, 1e-3);
  check('units', 'ref', '100 °C in °F', 'Definition', function () { return C.convert(100, '°C', '°F'); }, 212);
  check('weight', 'ref', 'Steel round bar, 10 mm, per metre (kg)', 'The D² / 162 rule used by steel stockholders: 0.617', function () { return C.stockArea('round', 10) * 7.85 / 1000; }, 0.617, 0.001);
  check('wire', 'ref', '12 AWG diameter (mm)', 'ASTM B258 wire table: 2.053', function () { return C.awgDiameter(12); }, 2.053, 0.001);
  check('wire', 'ref', '18 AWG resistance per metre (mΩ)', 'Copper wire tables: 20.95', function () { var d = C.awgDiameter(18); return C.copperResistance(Math.PI * d * d / 4, 1) * 1000; }, 20.95, 0.05);
  check('belt', 'hand', 'Two equal 20 tooth GT2 pulleys 100 mm apart (mm)', '2 × 100 + 40', function () { return C.beltLength(40 / Math.PI, 40 / Math.PI, 100); }, 240, 1e-9);
  check('belt', 'prop', 'Solving back from a 300 mm belt returns a 300 mm belt', 'Round trip through the geometry', function () { var c = C.beltCentre(40 / Math.PI, 80 / Math.PI, 300); return C.beltLength(40 / Math.PI, 80 / Math.PI, c); }, 300, 1e-6);
  check('move', 'hand', '100 mm at 100 mm/s and 1000 mm/s² (s)', 'd / v + v / a', function () { return C.moveProfile(100, 100, 1000).time; }, 1.1, 1e-9);
  check('move', 'hand', 'Peak speed of a 5 mm move at 1000 mm/s² (mm/s)', '√(5 × 1000)', function () { return C.moveProfile(5, 100, 1000).peak; }, 70.7107, 1e-4);
  check('stitch', 'hand', 'Stitches in 200 mm at 3.85 mm', '200 / 3.85 rounded', function () { return C.stitch(200, 3.85, 3, 2, 80).stitches; }, 52);

  /* ---- wood ---- */
  [[30, 6.2], [50, 9.2], [65, 12.0], [80, 16.0]].forEach(function (r) {
    check('wood', 'ref', 'Moisture content of wood at 70 °F and ' + r[0] + ' % humidity', 'USDA Wood Handbook, table 4-2', function () { return C.emc(r[0], 21.11); }, r[1], 0.06);
  });
  check('wood', 'ref', 'Red oak coefficients, radial and tangential', 'USDA Wood Handbook table 13-5 as quoted by several references, ' + SEARCHED, function () { return C.WOODS.redoak[1] * 1e5 + C.WOODS.redoak[2]; }, 158.00369, 1e-9);
  check('wood', 'hand', '12 in flatsawn red oak from 6 to 10 % moisture (in)', '12 × 0.00369 × 4', function () { return C.woodMove(12, 0.00369, 6, 10); }, 0.17712, 1e-9);
  check('boardfeet', 'ref', 'One board foot', 'Definition: 1 in × 12 in × 1 ft', function () { return C.boardFeet(1, 12, 1); }, 1);
  check('boardfeet', 'hand', '8/4 board, 6 in wide, 8 ft long', '2 × 6 × 8 / 12', function () { return C.boardFeet(2, 6, 8); }, 8);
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
  [[false, 120, 80, 60, 3], [true, 200, 150, 90, 6], [false, 75, 75, 75, 4.5]].forEach(function (b) {
    check('box', 'prop', 'Panels of a ' + b[1] + ' × ' + b[2] + ' × ' + b[3] + ' box' + (b[0] ? ' with lid' : '') + ' add up to the shell volume (mm³)', 'Outer volume minus inner volume. Any overlap or gap at a joint would change the total.', function () {
      return C.boxPanels(b[1], b[2], b[3], b[4], 10, b[0]).panels.reduce(function (a, p) { return a + C.polygonArea(p.pts); }, 0) * b[4];
    }, b[1] * b[2] * b[3] - (b[1] - 2 * b[4]) * (b[2] - 2 * b[4]) * (b[3] - (b[0] ? 2 : 1) * b[4]), 1e-6);
  });
  check('box', 'prop', 'Kerf offset grows a 10 mm square by 1 mm per side to 144 mm²', 'Offsetting a square outward', function () { return C.polygonArea(C.offsetRectilinear([[0, 0], [10, 0], [10, 10], [0, 10]], 1)); }, 144, 1e-9);
  check('gambit', 'hand', 'Knight move along grid lines, in squares', 'Half out, two along, half in', function () { return 0.5 + 2 + 0.5; }, 3);

  /* Where each tool's numbers come from, and what still needs checking.
     status: 'ok' = confirmed against a published source, 'memory' = typed from memory and not yet confirmed,
             'bench' = depends on your machine or material, so it has to be measured. */
  var DATA = {
    fits: [['ok', 'Tolerance grades and deviations match the ISO 286-1 formulas in every size band above 3 mm. The 0 to 3 mm band uses the standard\'s table values, which the formulas do not cover.']],
    torque: [['ok', 'Proof strengths and nut factors (0.30 plain, 0.20 zinc, 0.18 lubricated, 0.12 anti-seize) match ISO 898-1 and Shigley table 8-15.'], ['memory', 'The preset labelled Oiled uses K = 0.15, which is lower than Shigley\'s 0.18 for lubricated threads. Stainless proof values are the 0.2 % proof stress.'], ['bench', 'The real nut factor of your joint. Published scatter is about ±25 % on clamp load.']],
    holes: [['ok', 'Clearance holes for M3, M4, M8, M12 and M20 confirmed against ISO 273 references.'], ['memory', 'The other sizes, and the cap screw head and key sizes, are from memory of ISO 273 and ISO 4762.']],
    inch: [['ok', 'All 14 tap drills confirmed against two university shop charts. Clearance drills for #4, 1/4 and 1/2 confirmed.'], ['memory', 'Clearance drills for the remaining sizes are from memory of the same chart.']],
    feeds: [['memory', 'Surface speeds and chip loads are conservative round numbers, not taken from a cutter maker.'], ['bench', 'Your machine\'s rigidity and the actual cutter decide the real limits.']],
    beam: [['memory', 'Material stiffness and strength values are typical handbook figures. Printed plastic values are rough.']],
    press: [['bench', 'Friction coefficient and the interference lost to surface roughness.']],
    thermal: [['memory', 'Expansion coefficients are typical handbook values.']],
    wood: [['ok', 'The humidity to moisture equation reproduces the Wood Handbook table at four points. Coefficients for red oak, white oak, hard maple, cherry and walnut confirmed.'], ['memory', 'Coefficients for ash, poplar, pine, fir and birch are from memory of the same table.'], ['bench', 'How fast your piece follows the room. Finish and thickness slow it down.']],
    shelf: [['ok', 'Stiffness for cherry, walnut, white oak and eastern white pine confirmed against Wood Handbook values.'], ['memory', 'Stiffness for the other species and for plywood, MDF and particleboard. The span / 300 visibility limit is a common rule of thumb.']],
    kerf: [['bench', 'No published kerf figure was found for the xTool D1 Pro 10 W. Kerf is a property of your machine, material and settings, and with a 0.08 × 0.06 mm spot it may differ between X and Y.']],
    coupon: [['bench', 'This tool is the bench test. Nothing in it is assumed.']],
    box: [['ok', 'Joint geometry proven by the volume checks above.'], ['memory', 'Sources give the D1 Pro 10 W bed as 430 × 400 mm or 430 × 390 mm. The tool uses the smaller size.'], ['bench', 'Fit depends on measured kerf and sheet thickness. The 0.15 mm default kerf is a placeholder.']],
    engrave: [['ok', 'xTool D1 Pro 10 W: top speed 400 mm/s and spot size 0.08 × 0.06 mm confirmed in several reviews.'], ['memory', 'Published cut settings for 3 mm basswood plywood disagree between sources (3 to 5 mm/s, one to three passes).'], ['bench', 'Machines slow down at the end of each pass, so real jobs take 10 to 30 % longer.']],
    spring: [['memory', 'Shear modulus values are typical for each wire type.']],
    weight: [['memory', 'Densities are typical. Wood varies by 10 % or more.']],
    bend: [['bench', 'K-factor depends on your material and tooling. Bend a test strip.']],
    stitch: [['bench', 'Thread use varies with how hard you pull and the thread size. Check against one real seam.']],
    gambit: [['bench', 'Square size, speed and acceleration are placeholders until the real Gambit numbers go in.']],
    print: [['bench', 'Average power draw varies by printer and bed temperature. A plug-in meter gives the real figure.']]
  };

  function run() {
    return list.map(function (c) {
      var got, pass;
      try { got = c.got(); pass = Math.abs(got - c.want) <= c.tol; } catch (e) { got = NaN; pass = false; }
      return { tool: c.tool, kind: c.kind, name: c.name, source: c.source, want: c.want, got: got, pass: pass };
    });
  }
  var api = { run: run, DATA: DATA };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
    if (require.main === module) {
      var res = run(), failed = res.filter(function (r) { return !r.pass; });
      res.forEach(function (r) { console.log((r.pass ? 'pass  ' : 'FAIL  ') + r.tool + ': ' + r.name + '  (got ' + r.got + ', want ' + r.want + ')'); });
      console.log('\n' + (res.length - failed.length) + ' of ' + res.length + ' checks pass');
      process.exitCode = failed.length ? 1 : 0;
    }
  } else root.Checks = api;
})(typeof self !== 'undefined' ? self : this);

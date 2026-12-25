/* Toolbox UI. Each tool is a plain object: its fields, optional presets and a run()
   function that turns field values into tiles, a figure and a table. The calculations
   themselves live in calc.js. */
(function () {
  'use strict';
  var C = typeof window === 'undefined' ? require('./calc.js') : window.Calc;
  var STORE = 'jd-toolbox-v1';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var fx = function (x, d) { return isFinite(x) ? x.toFixed(d).replace('-', '−') : '–'; };
  /* Significant-figure format that drops trailing zeros. */
  var sig = function (x, n) {
    if (!isFinite(x)) return '–';
    if (x === 0) return '0';
    var a = Math.abs(x);
    var s = a >= 1e7 || a < 1e-4 ? x.toExponential(n - 1) : String(Number(x.toPrecision(n || 4)));
    return s.replace('-', '−');
  };
  var signed = function (x, d) { return (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(d == null ? 0 : d); };
  var num = function (x) { return isFinite(x); };

  var TOOLS = [];

  /* ------------------------------------------------------------------ T-01 fits */
  TOOLS.push({
    id: 'fits', cat: 'Design', name: 'Fits and limits',
    blurb: 'Pick a hole and shaft tolerance class and get the limit sizes and how tight the fit can get.',
    fields: [
      { id: 'size', label: 'Nominal size', unit: 'mm', value: 25, step: 'any' },
      { id: 'hl', label: 'Hole letter', value: 'H', options: C.HOLE_LETTERS.map(function (l) { return [l, l]; }) },
      { id: 'hg', label: 'Hole grade', value: '7', options: C.GRADES.map(function (g) { return [String(g), 'IT' + g]; }) },
      { id: 'sl', label: 'Shaft letter', value: 'g', options: C.SHAFT_LETTERS.map(function (l) { return [l, l]; }) },
      { id: 'sg', label: 'Shaft grade', value: '6', options: C.GRADES.map(function (g) { return [String(g), 'IT' + g]; }) }
    ],
    presets: [
      ['H9/d9 free running', { hl: 'H', hg: '9', sl: 'd', sg: '9' }],
      ['H8/f7 close running', { hl: 'H', hg: '8', sl: 'f', sg: '7' }],
      ['H7/g6 sliding', { hl: 'H', hg: '7', sl: 'g', sg: '6' }],
      ['H7/h6 locating', { hl: 'H', hg: '7', sl: 'h', sg: '6' }],
      ['H7/k6 transition', { hl: 'H', hg: '7', sl: 'k', sg: '6' }],
      ['H7/p6 press', { hl: 'H', hg: '7', sl: 'p', sg: '6' }],
      ['H7/s6 drive', { hl: 'H', hg: '7', sl: 's', sg: '6' }]
    ],
    run: function (v) {
      if (!(v.size > 0 && v.size <= 500)) return { error: 'Enter a nominal size above 0 and up to 500 mm.' };
      var f = C.fit(v.size, v.hl, +v.hg, v.sl, +v.sg);
      if (!f) return { error: 'That combination is not in the table.' };
      var d = v.size, lim = function (dev) { return fx(d + dev / 1000, 3); };
      var gap = function (x) { return x >= 0 ? fx(x, 0) + ' µm clearance' : fx(-x, 0) + ' µm interference'; };
      var tone = { clearance: 'good', transition: 'warn', interference: 'bad' }[f.type];
      return {
        status: [f.type + ' fit', tone === 'bad' ? 'plain' : tone === 'warn' ? 'warn' : 'good'],
        tiles: [
          { k: 'Hole Ø' + sig(d, 6) + ' ' + v.hl + v.hg, v: lim(f.hole.lo) + ' to ' + lim(f.hole.hi), u: 'mm', s: signed(f.hole.lo, f.hole.lo % 1 ? 1 : 0) + ' / ' + signed(f.hole.hi, f.hole.hi % 1 ? 1 : 0) + ' µm', wide: true },
          { k: 'Shaft Ø' + sig(d, 6) + ' ' + v.sl + v.sg, v: lim(f.shaft.lo) + ' to ' + lim(f.shaft.hi), u: 'mm', s: signed(f.shaft.lo, f.shaft.lo % 1 ? 1 : 0) + ' / ' + signed(f.shaft.hi, f.shaft.hi % 1 ? 1 : 0) + ' µm', wide: true },
          { k: 'Loosest', v: gap(f.loosest), key: true, wide: true, s: 'largest hole with smallest shaft' },
          { k: 'Tightest', v: gap(f.tightest), key: true, wide: true, s: 'smallest hole with largest shaft' }
        ],
        figure: fitFigure(f, v),
        caption: 'Tolerance zones against the nominal size (zero line). Not to scale with the diameter.',
        link: f.tightest < 0 ? { label: 'Work out the press fit', tool: 'press', set: { d: d, imin: Math.max(0, -f.loosest), imax: -f.tightest } } : null
      };
    },
    notes: [
      'Values follow the ISO 286 tables for sizes up to 500 mm and grades IT5 to IT11.',
      'Holes are limited to H, G, F, E, D and JS, which covers hole-basis fits. Shafts run from d to s.',
      'Limits are at 20 °C. A steel shaft grows about 12 µm per metre per °C, so 25 mm warmed by 10 °C grows 3 µm.'
    ]
  });
  function fitFigure(f, v) {
    var vals = [0, f.hole.hi, f.hole.lo, f.shaft.hi, f.shaft.lo];
    var hi = Math.max.apply(null, vals), lo = Math.min.apply(null, vals), span = hi - lo || 1;
    var y = function (dev) { return 24 + (hi - dev) / span * 132; };
    var bar = function (x, z, cls, name) {
      var top = y(z.hi), h = Math.max(2, y(z.lo) - top);
      return '<rect x="' + x + '" y="' + top + '" width="86" height="' + h + '" class="' + cls + '" opacity=".9"/>' +
        '<text x="' + (x + 43) + '" y="' + (top - 6) + '" text-anchor="middle" class="t-ink">' + esc(name) + '</text>' +
        '<text x="' + (x + 92) + '" y="' + (top + 4) + '">' + signed(z.hi, z.hi % 1 ? 1 : 0) + '</text>' +
        '<text x="' + (x + 92) + '" y="' + (top + h + 4) + '">' + signed(z.lo, z.lo % 1 ? 1 : 0) + '</text>';
    };
    return '<svg viewBox="0 0 360 180" role="img" aria-label="Tolerance zone diagram">' +
      '<line x1="34" x2="350" y1="' + y(0) + '" y2="' + y(0) + '" class="dimline" stroke-dasharray="4 3"/>' +
      '<text x="6" y="' + (y(0) + 4) + '">0</text>' +
      bar(70, f.hole, 'f-dim', 'Hole ' + v.hl + v.hg) + bar(210, f.shaft, 'f-acc', 'Shaft ' + v.sl + v.sg) +
      '<text x="6" y="176">µm</text></svg>';
  }

  /* ------------------------------------------------------------------ T-02 torque */
  var sizeOptions = C.METRIC.map(function (m) { return [m[0], m[0]]; });
  TOOLS.push({
    id: 'torque', cat: 'Design', name: 'Bolt torque',
    blurb: 'Tightening torque and clamp load for metric bolts, from property class and friction condition.',
    fields: [
      { id: 'size', label: 'Thread', value: 'M8', options: sizeOptions },
      { id: 'pitch', label: 'Pitch', value: 'coarse', options: [['coarse', 'Coarse'], ['fine', 'Fine']] },
      { id: 'cls', label: 'Property class', value: '8.8', options: ['4.8', '8.8', '10.9', '12.9', 'A2-70', 'A4-80'].map(function (c) { return [c, c]; }) },
      { id: 'pct', label: 'Preload target', unit: '% of proof', value: 75, step: 'any' },
      { id: 'cond', label: 'Thread condition', value: '0.20', options: [['0.12', 'Anti-seize, K 0.12'], ['0.16', 'Cadmium plated, K 0.16'], ['0.18', 'Lubricated, K 0.18'], ['0.20', 'Zinc plated, K 0.20'], ['0.30', 'Plain black finish, dry, K 0.30']] },
      { id: 'k', label: 'Nut factor K override', value: '', step: 'any', placeholder: 'optional' }
    ],
    run: function (v) {
      var m = C.metric(v.size), pitch = v.pitch === 'fine' && m.fine ? m.fine : m.coarse;
      var k = num(v.k) && v.k > 0 ? v.k : +v.cond;
      if (!(v.pct > 0 && v.pct <= 100)) return { error: 'Preload target should be between 1 and 100 % of proof load.' };
      var r = C.boltTorque(m.d, pitch, v.cls, v.pct, k);
      return {
        status: v.pitch === 'fine' && !m.fine ? ['No standard fine pitch for ' + m.name + ', using coarse', 'warn'] : null,
        tiles: [
          { k: 'Tightening torque', v: sig(r.torque, 3), u: 'N·m', key: true, s: sig(C.convert(r.torque, 'N·m', 'lbf·ft'), 3) + ' lbf·ft  ·  ' + sig(C.convert(r.torque, 'N·m', 'lbf·in'), 3) + ' lbf·in' },
          { k: 'Clamp load', v: sig(r.preload / 1000, 3), u: 'kN', s: sig(C.convert(r.preload, 'N', 'lbf'), 3) + ' lbf' },
          { k: 'Likely clamp range', v: sig(r.preload * 0.75 / 1000, 3) + ' to ' + sig(r.preload * 1.25 / 1000, 3), u: 'kN', s: 'torque wrench scatter, about ±25 %' },
          { k: 'Thread', v: m.name + ' × ' + pitch, s: 'stress area ' + sig(r.area, 3) + ' mm²' },
          { k: 'Proof strength', v: r.proof, u: 'MPa', s: 'class ' + v.cls },
          { k: 'Nut factor', v: sig(k, 3), s: 'T = K · F · d' }
        ]
      };
    },
    notes: [
      'Uses the short-form equation <code>T = K · F · d</code> with clamp load <code>F = % × proof strength × stress area</code>.',
      'K is the biggest unknown. The same torque can give clamp loads 25 % either side of the target, so treat the result as a starting point for joints that matter and follow the drawing or a torque-angle spec where one exists.',
      'Nut factors are the published values from Shigley, table 8-15. Use 0.20 when you do not know the condition.',
      'Stainless classes use the 0.2 % proof stress in place of proof strength. Stainless on stainless galls, so use anti-seize.'
    ]
  });

  /* ------------------------------------------------------------------ T-03 holes */
  TOOLS.push({
    id: 'holes', cat: 'Shop', name: 'Tap and clearance holes',
    blurb: 'Drill sizes for tapping and for clearance, plus socket head cap screw head sizes.',
    fields: [
      { id: 'size', label: 'Thread', value: 'M5', options: sizeOptions },
      { id: 'pitch', label: 'Pitch', value: 'coarse', options: [['coarse', 'Coarse'], ['fine', 'Fine']] },
      { id: 'pct', label: 'Thread engagement', unit: '%', value: 65, step: 'any' }
    ],
    run: function (v) {
      var m = C.metric(v.size), pitch = v.pitch === 'fine' && m.fine ? m.fine : m.coarse;
      if (!(v.pct >= 40 && v.pct <= 100)) return { error: 'Thread engagement is normally between 50 and 80 %. Enter 40 to 100.' };
      var rows = C.METRIC.map(function (r) {
        return '<tr' + (r[0] === m.name ? ' class="sel"' : '') + '><td>' + r[0] + '</td><td>' + r[2] + '</td><td>' + fx(r[1] - r[2], 2) +
          '</td><td>' + r[4] + '</td><td>' + r[5] + '</td><td>' + r[6] + '</td><td>' + r[7] + '</td><td>' + r[8] + '</td></tr>';
      }).join('');
      return {
        status: v.pitch === 'fine' && !m.fine ? ['No standard fine pitch for ' + m.name + ', using coarse', 'warn'] : null,
        tiles: [
          { k: 'Tap drill, standard', v: fx(m.d - pitch, 2), u: 'mm', key: true, s: m.name + ' × ' + pitch + ', diameter minus pitch' },
          { k: 'Tap drill at ' + sig(v.pct, 3) + ' %', v: fx(C.tapDrill(m.d, pitch, v.pct), 2), u: 'mm', s: 'easier tapping in tough material' },
          { k: 'Clearance, close', v: m.close, u: 'mm' },
          { k: 'Clearance, normal', v: m.normal, u: 'mm' },
          { k: 'Clearance, loose', v: m.loose, u: 'mm' },
          { k: 'Cap screw head', v: 'Ø' + m.head + ' × ' + m.d, u: 'mm', s: 'hex key ' + m.key + ' mm' }
        ],
        table: '<table><thead><tr><th>Thread</th><th>Pitch</th><th>Tap</th><th>Close</th><th>Normal</th><th>Loose</th><th>Head Ø</th><th>Key</th></tr></thead><tbody>' + rows + '</tbody></table>'
      };
    },
    notes: [
      'Clearance holes follow ISO 273 (fine, medium and coarse series). Head sizes are for ISO 4762 socket head cap screws.',
      'Tap drill at a chosen engagement uses <code>D − % × P / 76.98</code>. Diameter minus pitch gives about 77 %.',
      'For 3D printed holes, print a test coupon first. Small holes usually come out 0.1 to 0.3 mm undersize.'
    ]
  });

  /* ------------------------------------------------------------------ T-04 motion */
  TOOLS.push({
    id: 'motion', cat: 'Motion', name: 'Steppers and CoreXY',
    blurb: 'Steps per millimetre for belt and leadscrew axes, and what each CoreXY motor does for a given move.',
    groups: [
      { fields: [
        { id: 'drive', label: 'Drive', value: 'belt', options: [['belt', 'Belt and pulley'], ['screw', 'Leadscrew']] },
        { id: 'spr', label: 'Motor', value: '200', options: [['200', '1.8° (200 steps)'], ['400', '0.9° (400 steps)']] },
        { id: 'micro', label: 'Microstepping', value: '16', options: [1, 2, 4, 8, 16, 32, 64, 128, 256].map(function (x) { return [String(x), '1/' + x]; }) },
        { id: 'bp', label: 'Belt pitch', unit: 'mm', value: 2, step: 'any', show: function (v) { return v.drive === 'belt'; } },
        { id: 'teeth', label: 'Pulley teeth', value: 20, step: 1, show: function (v) { return v.drive === 'belt'; } },
        { id: 'lead', label: 'Screw lead', unit: 'mm/rev', value: 8, step: 'any', show: function (v) { return v.drive === 'screw'; } },
        { id: 'speed', label: 'Target speed', unit: 'mm/s', value: 150, step: 'any' }
      ] },
      { fields: [
        { id: 'dx', label: 'CoreXY move in X', unit: 'mm', value: 50, step: 'any' },
        { id: 'dy', label: 'CoreXY move in Y', unit: 'mm', value: 50, step: 'any' }
      ] }
    ],
    presets: [
      ['GT2, 20 tooth, 1/16', { drive: 'belt', spr: '200', micro: '16', bp: 2, teeth: 20 }],
      ['GT2, 16 tooth, 1/16', { drive: 'belt', spr: '200', micro: '16', bp: 2, teeth: 16 }],
      ['T8 leadscrew, 8 mm lead', { drive: 'screw', spr: '200', micro: '16', lead: 8 }],
      ['T8 leadscrew, 2 mm lead', { drive: 'screw', spr: '200', micro: '16', lead: 2 }]
    ],
    run: function (v) {
      var spr = +v.spr, micro = +v.micro, perRev = v.drive === 'belt' ? v.bp * v.teeth : v.lead;
      if (!(perRev > 0)) return { error: v.drive === 'belt' ? 'Enter a belt pitch and tooth count above zero.' : 'Enter a screw lead above zero.' };
      var spm = spr * micro / perRev, rpm = v.speed / perRev * 60, rate = v.speed * spm;
      var dx = num(v.dx) ? v.dx : 0, dy = num(v.dy) ? v.dy : 0, m = C.coreXY(dx, dy);
      var turn = function (mm) { return mm === 0 ? 'holds still' : sig(Math.abs(mm) / perRev, 3) + ' rev ' + (mm > 0 ? 'forward' : 'reverse'); };
      return {
        tiles: [
          { k: 'Steps per mm', v: sig(spm, 6), key: true, s: 'firmware value' },
          { k: 'Resolution', v: sig(1000 / spm, 3), u: 'µm', s: 'per microstep, ' + sig(1000 * perRev / spr, 3) + ' µm per full step' },
          { k: 'Travel per rev', v: sig(perRev, 4), u: 'mm' },
          { k: 'At ' + sig(v.speed, 4) + ' mm/s', v: sig(rpm, 3), u: 'rpm', s: sig(rate / 1000, 3) + ' kHz step rate' },
          { k: 'Motor A', v: signed(m.a, 1) + ' mm', s: fx(Math.round(m.a * spm), 0) + ' steps, ' + turn(m.a) },
          { k: 'Motor B', v: signed(m.b, 1) + ' mm', s: fx(Math.round(m.b * spm), 0) + ' steps, ' + turn(m.b) }
        ],
        figure: coreFigure(dx, dy, m),
        caption: m.a === 0 || m.b === 0 ? 'A pure diagonal runs on one motor while the other holds.' : dx === 0 || dy === 0 ? 'A straight move along one axis needs both motors.' : 'Both motors turn, by different amounts.'
      };
    },
    notes: [
      'CoreXY mixing: <code>A = X + Y</code> and <code>B = X − Y</code>, in millimetres of belt at each motor. Which direction counts as forward depends on how the belts are routed and the motors are wired.',
      'Step rate matters for the controller. An 8-bit board tops out near 40 kHz, so drop the microstepping before you drop the speed.',
      'Microstep resolution is not accuracy. Belt stretch, pulley runout and missed microstep positions under load all sit on top of it.'
    ]
  });
  function coreFigure(dx, dy, m) {
    var max = Math.max(Math.abs(dx), Math.abs(dy), 1), s = 46 / max, cx = 180, cy = 96;
    var ex = cx + dx * s, ey = cy - dy * s;
    var motor = function (x, name, mm) {
      var dir = mm === 0 ? '' : mm > 0 ? '↻' : '↺';
      return '<circle cx="' + x + '" cy="30" r="15" fill="none" class="' + (mm === 0 ? 'dimline' : 'acc') + '" stroke-width="1.5"/>' +
        '<text x="' + x + '" y="34" text-anchor="middle" class="' + (mm === 0 ? '' : 't-acc') + '">' + name + ' ' + dir + '</text>' +
        '<text x="' + x + '" y="62" text-anchor="middle">' + signed(mm, 1) + ' mm</text>';
    };
    return '<svg viewBox="0 0 360 180" role="img" aria-label="CoreXY move and motor directions">' +
      '<defs><marker id="arr" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" class="f-acc"/></marker></defs>' +
      '<rect x="22" y="12" width="316" height="156" fill="none" class="hair"/>' +
      '<path d="M57 30H303M42 45V150H318V45" fill="none" class="hair" stroke-dasharray="3 3"/>' +
      motor(42, 'A', m.a) + motor(318, 'B', m.b) +
      '<line x1="' + (cx - 60) + '" x2="' + (cx + 60) + '" y1="' + cy + '" y2="' + cy + '" class="hair"/><line y1="' + (cy - 60) + '" y2="' + (cy + 60) + '" x1="' + cx + '" x2="' + cx + '" class="hair"/>' +
      '<text x="' + (cx + 64) + '" y="' + (cy + 4) + '">+X</text><text x="' + (cx - 8) + '" y="' + (cy - 64) + '">+Y</text>' +
      '<rect x="' + (cx - 5) + '" y="' + (cy - 5) + '" width="10" height="10" fill="none" class="dimline"/>' +
      (dx || dy ? '<line x1="' + cx + '" y1="' + cy + '" x2="' + ex + '" y2="' + ey + '" class="acc" stroke-width="2" marker-end="url(#arr)"/>' : '') +
      '</svg>';
  }

  /* ------------------------------------------------------------------ T-05 capability */
  var SAMPLE = '25.012 25.009 25.011 25.014 25.010 25.008 25.013 25.011 25.012 25.015\n25.010 25.009 25.012 25.011 25.013 25.007 25.010 25.012 25.014 25.011\n25.009 25.013 25.012 25.010 25.016 25.011 25.008 25.012 25.010 25.013';
  TOOLS.push({
    id: 'cpk', cat: 'Quality', name: 'Process capability',
    blurb: 'Paste measurements in the order they were taken to get Cp, Cpk, Pp, Ppk and the expected fallout.',
    groups: [
      { cls: 'full', fields: [{ id: 'data', label: 'Measurements, in run order', kind: 'area', value: SAMPLE, placeholder: 'Paste numbers separated by spaces, commas or new lines' }] },
      { fields: [
        { id: 'lsl', label: 'Lower spec limit', value: 25.000, step: 'any', placeholder: 'none' },
        { id: 'usl', label: 'Upper spec limit', value: 25.021, step: 'any', placeholder: 'none' }
      ] }
    ],
    run: function (v) {
      var data = C.parseNumbers(v.data);
      if (data.length < 5) return { error: 'Paste at least 5 measurements. 30 or more gives a result you can trust.' };
      if (!num(v.lsl) && !num(v.usl)) return { error: 'Enter at least one spec limit.' };
      if (num(v.lsl) && num(v.usl) && v.usl <= v.lsl) return { error: 'The upper spec limit must be above the lower one.' };
      var r = C.capability(data, v.lsl, v.usl);
      if (!(r.sOverall > 0)) return { error: 'All the measurements are identical, so there is no spread to analyse.' };
      var ck = r.within.cpk, tone = ck >= 1.33 ? 'good' : ck >= 1 ? 'warn' : 'bad';
      var word = ck >= 1.67 ? 'Capable, Cpk 1.67 or better' : ck >= 1.33 ? 'Capable, Cpk 1.33 or better' : ck >= 1 ? 'Marginal, Cpk between 1.00 and 1.33' : 'Not capable, Cpk below 1.00';
      var dp = Math.max(0, Math.min(6, 1 - Math.floor(Math.log10(r.sOverall))));
      var centre = num(v.lsl) && num(v.usl) ? r.mean - (v.lsl + v.usl) / 2 : NaN;
      return {
        status: [word, tone],
        tiles: [
          { k: 'Cpk', v: fx(ck, 2), key: true, s: 'short-term, moving range' },
          { k: 'Cp', v: fx(r.within.cp, 2), s: 'potential if centred' },
          { k: 'Ppk', v: fx(r.overall.cpk, 2), s: 'long-term, overall' },
          { k: 'Pp', v: fx(r.overall.cp, 2) },
          { k: 'Mean', v: fx(r.mean, dp), s: num(centre) ? signed(centre, dp) + ' from mid-spec' : 'n = ' + r.n },
          { k: 'Std deviation', v: fx(r.sOverall, dp + 1), s: 'within ' + fx(r.sWithin, dp + 1) },
          { k: 'Expected out of spec', v: r.ppm < 0.01 ? 'under 0.01' : sig(r.ppm, 3), u: 'ppm', s: 'normal model, overall spread' },
          { k: 'Sample', v: 'n = ' + r.n, s: 'range ' + fx(r.min, dp) + ' to ' + fx(r.max, dp) }
        ],
        figure: histFigure(data, r, v.lsl, v.usl, dp),
        caption: (r.n < 30 ? 'Only ' + r.n + ' points. Under 30, treat the indices as rough. ' : '') + 'Bars are your data, the curve is a normal fit, dashed lines are the spec limits.',
        link: { label: 'See these readings on a control chart', tool: 'chart', set: { data: v.data } }
      };
    },
    notes: [
      'Cp and Cpk use the within spread, estimated from the average moving range divided by 1.128. That only means something if the data is in the order it was made.',
      'Pp and Ppk use the overall sample standard deviation. A Ppk well below Cpk says the process is drifting or shifting between runs.',
      'The fallout estimate assumes a normal distribution. Check the histogram before you quote it.'
    ]
  });
  function histFigure(data, r, lsl, usl, dp) {
    var lo = Math.min(r.min, num(lsl) ? lsl : r.min, r.mean - 3.2 * r.sOverall), hi = Math.max(r.max, num(usl) ? usl : r.max, r.mean + 3.2 * r.sOverall);
    var pad = (hi - lo) * 0.06; lo -= pad; hi += pad;
    var bins = Math.max(6, Math.min(18, Math.ceil(Math.sqrt(data.length)) + 2));
    var bw = (r.max - r.min) / bins || 1, counts = [];
    for (var i = 0; i < bins; i++) counts.push(0);
    data.forEach(function (d) { counts[Math.min(bins - 1, Math.floor((d - r.min) / bw))]++; });
    var peak = data.length * bw / (r.sOverall * Math.sqrt(2 * Math.PI));
    var top = Math.max(Math.max.apply(null, counts), peak);
    var X = function (x) { return 20 + (x - lo) / (hi - lo) * 320; }, Y = function (c) { return 150 - c / top * 118; };
    var out = '<svg viewBox="0 0 360 180" role="img" aria-label="Histogram with spec limits"><line x1="20" x2="340" y1="150" y2="150" class="dimline"/>';
    counts.forEach(function (c, i) {
      if (c) out += '<rect x="' + (X(r.min + i * bw) + 0.5) + '" y="' + Y(c) + '" width="' + Math.max(1, X(r.min + (i + 1) * bw) - X(r.min + i * bw) - 1) + '" height="' + (150 - Y(c)) + '" class="f-dim" opacity=".55"/>';
    });
    var path = '';
    for (var k = 0; k <= 80; k++) {
      var x = lo + (hi - lo) * k / 80, z = (x - r.mean) / r.sOverall;
      path += (k ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(peak * Math.exp(-z * z / 2)).toFixed(1);
    }
    out += '<path d="' + path + '" fill="none" class="acc" stroke-width="1.5"/>';
    var spec = function (x, name, anchor) {
      return '<line x1="' + X(x) + '" x2="' + X(x) + '" y1="22" y2="150" class="s-bad" stroke-dasharray="4 3"/>' +
        '<text x="' + X(x) + '" y="16" text-anchor="' + anchor + '">' + name + ' ' + fx(x, dp) + '</text>';
    };
    if (num(lsl)) out += spec(lsl, 'LSL', 'start');
    if (num(usl)) out += spec(usl, 'USL', 'end');
    out += '<line x1="' + X(r.mean) + '" x2="' + X(r.mean) + '" y1="150" y2="156" class="acc"/><text x="' + X(r.mean) + '" y="170" text-anchor="middle" class="t-acc">mean ' + fx(r.mean, dp) + '</text>';
    return out + '</svg>';
  }

  /* ------------------------------------------------------------------ T-06 stack */
  var stackDefaults = [['Housing pocket depth', '+', 42, 0.05], ['Bearing width', '-', 12, 0.06], ['Spacer length', '-', 17.5, 0.03], ['Gear hub width', '-', 10, 0.05], ['Retaining ring', '-', 1.75, 0.03], ['', '-', '', '']];
  var stackFields = [{ head: 'Part or feature' }, { head: 'Dir' }, { head: 'Nominal' }, { head: '± Tol' }];
  stackDefaults.forEach(function (d, i) {
    var n = i + 1;
    stackFields.push({ id: 'n' + n, label: 'Name of row ' + n, kind: 'text', value: d[0], nolabel: true, placeholder: 'unused' });
    stackFields.push({ id: 'd' + n, label: 'Direction of row ' + n, value: d[1], options: [['+', '+'], ['-', '−']], nolabel: true });
    stackFields.push({ id: 'v' + n, label: 'Nominal of row ' + n, value: d[2], step: 'any', nolabel: true });
    stackFields.push({ id: 't' + n, label: 'Tolerance of row ' + n, value: d[3], step: 'any', nolabel: true });
  });
  TOOLS.push({
    id: 'stack', cat: 'Design', name: 'Tolerance stack',
    blurb: 'Add up a one-dimensional stack and compare worst case with the statistical (RSS) result.',
    groups: [
      { cls: 'rows4', fields: stackFields },
      { fields: [{ id: 'min', label: 'Smallest gap allowed', unit: 'mm', value: 0.5, step: 'any', placeholder: 'optional' }, { id: 'max', label: 'Largest gap allowed', unit: 'mm', value: '', step: 'any', placeholder: 'optional' }] }
    ],
    run: function (v) {
      var rows = [];
      for (var i = 1; i <= stackDefaults.length; i++) {
        if (num(v['v' + i])) rows.push({ name: v['n' + i] || 'Row ' + i, sign: v['d' + i] === '-' ? -1 : 1, nominal: v['v' + i], tol: num(v['t' + i]) ? Math.abs(v['t' + i]) : 0 });
      }
      if (!rows.length) return { error: 'Enter a nominal for at least one row.' };
      var r = C.stack(rows);
      var check = function (half) {
        var lo = r.nominal - half, hi = r.nominal + half;
        return (!num(v.min) || lo >= v.min) && (!num(v.max) || hi <= v.max);
      };
      var limits = num(v.min) || num(v.max), wcOk = check(r.wc), rssOk = check(r.rss);
      var bars = rows.filter(function (x) { return x.tol > 0; }).sort(function (a, b) { return b.tol - a.tol; });
      return {
        status: !limits ? null : wcOk ? ['Passes at worst case', 'good'] : rssOk ? ['Passes statistically, fails at worst case', 'warn'] : ['Fails both checks', 'bad'],
        tiles: [
          { k: 'Nominal gap', v: fx(r.nominal, 3), u: 'mm', key: true, wide: true },
          { k: 'Worst case', v: fx(r.nominal - r.wc, 3) + ' to ' + fx(r.nominal + r.wc, 3), u: 'mm', s: '± ' + fx(r.wc, 3) + ', every part at its limit' },
          { k: 'RSS', v: fx(r.nominal - r.rss, 3) + ' to ' + fx(r.nominal + r.rss, 3), u: 'mm', s: '± ' + fx(r.rss, 3) + ', covers about 99.7 % of builds' }
        ],
        figure: bars.length ? shareFigure(bars, r.sq) : '',
        caption: bars.length ? 'Share of the variation each row contributes. Tighten the top bar first.' : ''
      };
    },
    notes: [
      'Mark a row + if making it bigger opens the gap and − if it closes it. Tolerances are symmetric. For an uneven tolerance, shift the nominal to the middle of the band first.',
      'RSS assumes each tolerance is a ±3σ band on an independent, centred, normal process. Real parts drift, so many teams multiply the RSS result by 1.5 before they trust it.',
      'Contribution is each tolerance squared over the sum of squares.'
    ]
  });
  function shareFigure(rows, sq) {
    var h = 22 * rows.length + 8, out = '<svg viewBox="0 0 360 ' + h + '" role="img" aria-label="Contribution of each row">';
    rows.forEach(function (r, i) {
      var share = r.tol * r.tol / sq, y = 6 + i * 22;
      out += '<text x="0" y="' + (y + 11) + '" class="t-ink">' + esc(r.name.length > 22 ? r.name.slice(0, 21) + '…' : r.name) + '</text>' +
        '<rect x="160" y="' + y + '" width="150" height="14" fill="none" class="hair"/>' +
        '<rect x="160" y="' + y + '" width="' + (150 * share).toFixed(1) + '" height="14" class="' + (i ? 'f-dim' : 'f-acc') + '"/>' +
        '<text x="356" y="' + (y + 11) + '" text-anchor="end">' + fx(share * 100, 0) + ' %</text>';
    });
    return out + '</svg>';
  }

  /* ------------------------------------------------------------------ T-07 beam */
  /* [label, E in GPa, yield or (for brittle and printed materials) breaking stress in MPa] */
  var MATERIALS = { steel: ['Mild steel', 200, 250], al: ['Aluminium 6061-T6', 69, 276], ss: ['Stainless 304', 193, 215], pla: ['PLA, printed', 3.0, 45], petg: ['PETG, printed', 2.0, 40], ply: ['Birch plywood', 9, 35], acr: ['Acrylic', 3.1, 65] };
  TOOLS.push({
    id: 'beam', cat: 'Design', name: 'Beam deflection',
    blurb: 'How far a bar, tube or printed arm sags under load, and how close it is to yielding.',
    fields: [
      { id: 'kind', label: 'Support and load', value: 'cant-point', options: [['cant-point', 'Cantilever, load at the tip'], ['cant-udl', 'Cantilever, load spread evenly'], ['ss-point', 'Supported both ends, load at centre'], ['ss-udl', 'Supported both ends, load spread evenly']] },
      { id: 'len', label: 'Length', unit: 'mm', value: 300, step: 'any' },
      { id: 'load', label: 'Total load', value: 2, step: 'any' },
      { id: 'lu', label: 'Load unit', value: 'kgf', options: [['N', 'N'], ['kgf', 'kg'], ['lbf', 'lb']] },
      { id: 'mat', label: 'Material', value: 'al', options: Object.keys(MATERIALS).map(function (k) { return [k, MATERIALS[k][0]]; }) },
      { id: 'sec', label: 'Section', value: 'rect', options: [['rect', 'Solid rectangle'], ['round', 'Solid round'], ['tube', 'Round tube'], ['rtube', 'Square tube']] },
      { id: 'a', label: 'Width', unit: 'mm', value: 20, step: 'any', labelFn: function (v) { return { rect: 'Width', round: 'Diameter', tube: 'Outer diameter', rtube: 'Outer side' }[v.sec]; } },
      { id: 'b', label: 'Height', unit: 'mm', value: 5, step: 'any', show: function (v) { return v.sec !== 'round'; }, labelFn: function (v) { return { rect: 'Height (in load direction)', tube: 'Inner diameter', rtube: 'Wall thickness' }[v.sec] || 'Height'; } }
    ],
    run: function (v) {
      if (!(v.len > 0)) return { error: 'Enter a length above zero.' };
      if (!(v.a > 0)) return { error: 'Enter the section size.' };
      if (v.sec !== 'round' && !(v.b > 0)) return { error: 'Enter both section dimensions.' };
      if (v.sec === 'tube' && v.b >= v.a) return { error: 'The inner diameter must be smaller than the outer diameter.' };
      if (v.sec === 'rtube' && v.b * 2 >= v.a) return { error: 'The wall is too thick for that outer size.' };
      if (!num(v.load)) return { error: 'Enter a load.' };
      var mat = MATERIALS[v.mat], s = C.section(v.sec, v.a, v.b), P = C.convert(v.load, v.lu, 'N');
      var r = C.beam(v.kind, P, v.len, mat[1] * 1000, s.I), stress = r.moment * s.c / s.I, ratio = Math.abs(stress) / mat[2];
      var tone = ratio < 0.5 ? 'good' : ratio < 1 ? 'warn' : 'bad';
      return {
        status: [ratio < 0.5 ? 'Stress under half of yield' : ratio < 1 ? 'Stress above half of yield' : 'Stress above yield, expect it to bend or break', tone],
        tiles: [
          { k: 'Max deflection', v: sig(r.deflection, 3), u: 'mm', key: true, s: 'span / ' + (r.deflection ? fx(Math.abs(v.len / r.deflection), 0) : '∞') + (v.kind.indexOf('cant') === 0 ? ', at the tip' : ', at mid-span') },
          { k: 'Max bending stress', v: sig(stress, 3), u: 'MPa', s: fx(ratio * 100, 0) + ' % of ' + mat[2] + ' MPa' },
          { k: 'Max moment', v: sig(r.moment / 1000, 3), u: 'N·m', s: v.kind.indexOf('cant') === 0 ? 'at the fixed end' : 'at mid-span' },
          { k: 'Second moment I', v: sig(s.I, 4), u: 'mm⁴', s: 'area ' + sig(s.area, 3) + ' mm²' },
          { k: 'Load', v: sig(P, 3), u: 'N', s: mat[0] + ', E = ' + mat[1] + ' GPa' }
        ],
        figure: beamFigure(v.kind),
        caption: 'Deflected shape, exaggerated.'
      };
    },
    notes: [
      'Classic Euler-Bernoulli formulas for small deflections of a straight, uniform beam. Self-weight is ignored.',
      'A real cantilever is only as stiff as its clamp. Bolted and printed joints give more sag than the formula.',
      'Printed plastics depend on layer direction and infill and they creep under steady load. The PLA and PETG values assume solid walls loaded along the layers. Design to a fraction of them.'
    ]
  });
  function beamFigure(kind) {
    var cant = kind.indexOf('cant') === 0, udl = kind.indexOf('udl') > 0, x0 = 50, x1 = 310, y0 = 60, amp = 46;
    var shape = function (t) {
      if (kind === 'cant-point') return t * t * (3 - t) / 2;
      if (kind === 'cant-udl') return t * t * (6 - 4 * t + t * t) / 3;
      if (kind === 'ss-point') { var u = t <= 0.5 ? t : 1 - t; return u * (3 - 4 * u * u); }
      return 16 / 5 * t * (1 - 2 * t * t + t * t * t);
    };
    var path = '';
    for (var i = 0; i <= 40; i++) path += (i ? 'L' : 'M') + (x0 + (x1 - x0) * i / 40).toFixed(1) + ' ' + (y0 + amp * shape(i / 40)).toFixed(1);
    var out = '<svg viewBox="0 0 360 150" role="img" aria-label="Beam sketch"><defs><marker id="ld" viewBox="0 0 8 8" refX="4" refY="7" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 0L4 8z" class="f-ink"/></marker></defs>';
    out += '<line x1="' + x0 + '" x2="' + x1 + '" y1="' + y0 + '" y2="' + y0 + '" class="dimline" stroke-dasharray="4 3"/>';
    out += '<path d="' + path + '" fill="none" class="acc" stroke-width="3"/>';
    if (cant) {
      out += '<line x1="' + x0 + '" x2="' + x0 + '" y1="30" y2="96" class="ink" stroke-width="2"/>';
      for (var h = 0; h < 6; h++) out += '<line x1="' + x0 + '" x2="' + (x0 - 10) + '" y1="' + (36 + h * 11) + '" y2="' + (46 + h * 11) + '" class="dimline"/>';
    } else {
      out += '<path d="M' + x0 + ' ' + (y0 + 3) + 'l-9 16h18z M' + x1 + ' ' + (y0 + 3) + 'l-9 16h18z" fill="none" class="ink"/>';
    }
    var arrow = function (x) { return '<line x1="' + x + '" x2="' + x + '" y1="18" y2="' + (y0 - 6) + '" class="ink" marker-end="url(#ld)"/>'; };
    if (udl) { for (var k = 0; k <= 6; k++) out += arrow(x0 + (x1 - x0) * k / 6); out += '<line x1="' + x0 + '" x2="' + x1 + '" y1="18" y2="18" class="ink"/>'; }
    else out += arrow(cant ? x1 : (x0 + x1) / 2);
    var mx = cant ? x1 : (x0 + x1) / 2;
    out += '<text x="' + (cant ? mx - 6 : mx) + '" y="' + (y0 + amp + 22) + '" text-anchor="' + (cant ? 'end' : 'middle') + '" class="t-acc">max deflection</text>';
    return out + '</svg>';
  }

  /* ------------------------------------------------------------------ T-08 feeds */
  /* [label, surface speed carbide, surface speed HSS (m/min), chip load per tooth as a fraction of cutter diameter] */
  var CUT = { al: ['Aluminium', 250, 90, 0.010], steel: ['Mild steel', 120, 30, 0.006], ss: ['Stainless steel', 80, 18, 0.005], brass: ['Brass', 180, 60, 0.008], plastic: ['Acrylic and plastics', 200, 100, 0.015], wood: ['Hardwood and plywood', 400, 150, 0.020] };
  TOOLS.push({
    id: 'feeds', cat: 'Shop', name: 'Speeds and feeds',
    blurb: 'Spindle speed and feed rate to start from for milling, routing and drilling.',
    fields: [
      { id: 'mat', label: 'Material', value: 'al', options: Object.keys(CUT).map(function (k) { return [k, CUT[k][0]]; }) },
      { id: 'tool', label: 'Cutter', value: 'carbide', options: [['carbide', 'Carbide'], ['hss', 'High speed steel']] },
      { id: 'dia', label: 'Cutter diameter', unit: 'mm', value: 6, step: 'any' },
      { id: 'flutes', label: 'Flutes', value: 2, step: 1 },
      { id: 'max', label: 'Spindle top speed', unit: 'rpm', value: 10000, step: 'any' },
      { id: 'vc', label: 'Surface speed override', unit: 'm/min', value: '', step: 'any', placeholder: 'optional' },
      { id: 'fz', label: 'Chip load override', unit: 'mm/tooth', value: '', step: 'any', placeholder: 'optional' }
    ],
    run: function (v) {
      if (!(v.dia > 0)) return { error: 'Enter a cutter diameter above zero.' };
      if (!(v.flutes >= 1)) return { error: 'Enter at least one flute.' };
      var c = CUT[v.mat], vc = num(v.vc) && v.vc > 0 ? v.vc : c[v.tool === 'carbide' ? 1 : 2];
      var ideal = C.spindleRpm(vc, v.dia), limited = num(v.max) && v.max > 0 && ideal > v.max, rpm = limited ? v.max : ideal;
      var fz = num(v.fz) && v.fz > 0 ? v.fz : c[3] * v.dia, feed = rpm * v.flutes * fz;
      return {
        status: limited ? ['Spindle limited, running below the ideal surface speed', 'warn'] : null,
        tiles: [
          { k: 'Spindle speed', v: fx(Math.round(rpm / 10) * 10, 0), u: 'rpm', key: true, s: limited ? 'ideal would be ' + fx(Math.round(ideal / 10) * 10, 0) + ' rpm' : 'at ' + sig(vc, 3) + ' m/min' },
          { k: 'Feed rate', v: sig(feed, 3), u: 'mm/min', key: true, s: sig(feed / 25.4, 3) + ' in/min' },
          { k: 'Chip load', v: sig(fz, 3), u: 'mm/tooth', s: sig(fz * v.flutes, 3) + ' mm per rev' },
          { k: 'Surface speed', v: sig(Math.PI * v.dia * rpm / 1000, 3), u: 'm/min', s: sig(Math.PI * v.dia * rpm / 304.8, 3) + ' ft/min' }
        ]
      };
    },
    notes: [
      '<code>rpm = 1000 × surface speed / (π × diameter)</code> and <code>feed = rpm × flutes × chip load</code>.',
      'The presets are conservative starting points for a rigid setup, with chip load taken as a fraction of cutter diameter. Use the cutter maker\'s chart when you have one.',
      'On a light machine, keep the chip load and take a shallower cut. Slowing the feed alone makes the cutter rub and heat up.',
      'For drilling, set flutes to 1 and enter the feed per revolution as the chip load.'
    ]
  });

  /* ------------------------------------------------------------------ T-09 units */
  var unitGroups = Object.keys(C.UNITS).map(function (g) { return { group: g, items: Object.keys(C.UNITS[g]).map(function (u) { return [u, u]; }) }; });
  TOOLS.push({
    id: 'units', cat: 'Shop', name: 'Unit converter',
    blurb: 'Type a value, pick its unit and read it in every related unit at once.',
    fields: [
      { id: 'val', label: 'Value', value: 25, step: 'any' },
      { id: 'from', label: 'Unit', value: 'N·m', groups: unitGroups }
    ],
    run: function (v) {
      if (!num(v.val)) return { error: 'Enter a value to convert.' };
      var g = C.unitGroup(v.from);
      var rows = Object.keys(C.UNITS[g]).filter(function (u) { return u !== v.from; }).map(function (u) {
        return '<tr><td>' + esc(u) + '</td><td>' + sig(C.convert(v.val, v.from, u), 6) + '</td></tr>';
      }).join('');
      return {
        tiles: [{ k: g, v: sig(v.val, 8), u: v.from, key: true, wide: true }],
        table: '<table><thead><tr><th>Unit</th><th>Value</th></tr></thead><tbody>' + rows + '</tbody></table>'
      };
    },
    notes: ['Results are shown to six significant figures. kg under Force means kilogram-force, the weight of one kilogram.']
  });

  /* ------------------------------------------------------------------ T-10 stitch */
  TOOLS.push({
    id: 'stitch', cat: 'Craft', name: 'Saddle stitch',
    blurb: 'Hole count and thread length for a hand-sewn leather seam, so you cut the thread once.',
    fields: [
      { id: 'seam', label: 'Seam length', unit: 'mm', value: 420, step: 'any' },
      { id: 'pitch', label: 'Stitch spacing', unit: 'mm', value: 3.85, step: 'any' },
      { id: 'thick', label: 'Total leather thickness', unit: 'mm', value: 3.2, step: 'any' },
      { id: 'back', label: 'Backstitches', value: 3, step: 1 },
      { id: 'tail', label: 'Spare per needle', unit: 'mm', value: 100, step: 'any' }
    ],
    presets: [['3.0 mm irons', { pitch: 3 }], ['3.38 mm irons', { pitch: 3.38 }], ['3.85 mm irons', { pitch: 3.85 }], ['4.0 mm chisels', { pitch: 4 }], ['5.0 mm chisels', { pitch: 5 }]],
    run: function (v) {
      if (!(v.seam > 0 && v.pitch > 0)) return { error: 'Enter a seam length and a stitch spacing above zero.' };
      var t = num(v.thick) && v.thick > 0 ? v.thick : 0;
      var r = C.stitch(v.seam, v.pitch, t, num(v.back) ? Math.max(0, v.back) : 0, num(v.tail) ? Math.max(0, v.tail) : 0);
      return {
        tiles: [
          { k: 'Thread to cut', v: sig(r.thread / 1000, 3), u: 'm', key: true, s: sig(r.thread / 25.4, 3) + ' in, ' + sig(r.thread / v.seam, 3) + ' × the seam' },
          { k: 'Holes', v: r.holes, key: true, s: r.stitches + ' stitches' },
          { k: 'Spacing to land evenly', v: fx(r.even, 2), u: 'mm', s: Math.abs(r.even - v.pitch) < 0.005 ? 'matches your irons' : signed(r.even - v.pitch, 2) + ' mm from your irons' },
          { k: 'Stitches per inch', v: sig(25.4 / v.pitch, 3), s: 'at ' + sig(v.pitch, 3) + ' mm' }
        ]
      };
    },
    notes: [
      'Each end of the thread travels one spacing along the surface and one thickness through the leather for every stitch, so <code>thread = 2 × (stitches × (spacing + thickness) + spare)</code>.',
      'This lands close to the bench rule of four times the seam for thin work and more for thick work.',
      'If the seam does not divide evenly, walk the last few holes with a two-tooth iron instead of resetting the whole line.'
    ]
  });

  /* ------------------------------------------------------------------ press fit */
  /* [label, E in GPa, Poisson's ratio, expansion in µm per m per °C] */
  var SOLIDS = { steel: ['Steel', 200, 0.29, 11.7], ss: ['Stainless 304', 193, 0.29, 17.3], al: ['Aluminium', 69, 0.33, 23.6], iron: ['Cast iron', 120, 0.26, 10.8], brass: ['Brass', 100, 0.34, 19] };
  var solidOptions = Object.keys(SOLIDS).map(function (k) { return [k, SOLIDS[k][0]]; });
  TOOLS.push({
    id: 'press', cat: 'Design', name: 'Press fit',
    blurb: 'Contact pressure, press force and torque capacity of an interference fit, and how hot to make the hub to drop it on.',
    fields: [
      { id: 'd', label: 'Fit diameter', unit: 'mm', value: 25 },
      { id: 'od', label: 'Hub outer diameter', unit: 'mm', value: 50 },
      { id: 'bore', label: 'Shaft bore', unit: 'mm', value: 0 },
      { id: 'len', label: 'Engaged length', unit: 'mm', value: 20 },
      { id: 'imin', label: 'Least interference', unit: 'µm', value: 14 },
      { id: 'imax', label: 'Most interference', unit: 'µm', value: 48 },
      { id: 'hub', label: 'Hub material', value: 'steel', options: solidOptions },
      { id: 'shaft', label: 'Shaft material', value: 'steel', options: solidOptions },
      { id: 'mu', label: 'Friction coefficient', value: 0.12 },
      { id: 'slip', label: 'Clearance wanted when hot', unit: 'µm', value: 25 }
    ],
    run: function (v) {
      if (!(v.d > 0 && v.len > 0)) return { error: 'Enter the fit diameter and engaged length.' };
      if (!(v.od > v.d)) return { error: 'The hub outer diameter must be larger than the fit diameter.' };
      var bore = num(v.bore) ? v.bore : 0;
      if (bore < 0 || bore >= v.d) return { error: 'The shaft bore must be smaller than the fit diameter. Use 0 for a solid shaft.' };
      if (!(v.imin >= 0 && v.imax >= v.imin)) return { error: 'Enter the interference on diameter, least then most, both zero or more.' };
      if (!(v.mu > 0)) return { error: 'Enter a friction coefficient above zero. Dry steel on steel is about 0.12 to 0.15.' };
      var h = SOLIDS[v.hub], s = SOLIDS[v.shaft];
      var at = function (um) { return C.pressFit(v.d, v.od, bore, um / 1000, v.len, h[1] * 1000, h[2], s[1] * 1000, s[2], v.mu); };
      var lo = at(v.imin), hi = at(v.imax), slip = num(v.slip) ? Math.max(0, v.slip) : 0;
      var dT = (v.imax + slip) / (h[3] * v.d / 1000);
      return {
        tiles: [
          { k: 'Torque it will hold', v: sig(lo.torque, 3), u: 'N·m', key: true, s: 'at least interference, before any safety factor' },
          { k: 'Press force', v: sig(hi.force / 1000, 3), u: 'kN', key: true, s: 'at most interference, ' + sig(C.convert(hi.force, 'N', 'lbf'), 3) + ' lbf' },
          { k: 'Contact pressure', v: sig(lo.pressure, 3) + ' to ' + sig(hi.pressure, 3), u: 'MPa' },
          { k: 'Hub hoop stress', v: sig(hi.hubStress, 3), u: 'MPa', s: 'at the bore, most interference' },
          { k: 'Axial grip', v: sig(lo.force / 1000, 3), u: 'kN', s: 'push-out force at least interference' },
          { k: 'Heat the hub by', v: fx(dT, 0), u: '°C', s: 'above the shaft, for ' + fx(slip, 0) + ' µm of slip clearance' }
        ]
      };
    },
    notes: [
      'Lamé thick-cylinder equations for a plain hub on a plain shaft, both elastic, with the full length in contact.',
      'Interference is on diameter. Take the least and most values from the Fits and limits tool: for H7/s6 at 25 mm they are 14 and 48 µm.',
      'Surface roughness flattens during pressing and eats part of the interference. Subtract about 0.8 × (Rz of the hole + Rz of the shaft) from both values for a closer answer.',
      'Compare the hoop stress with the hub material\'s yield strength. Cast iron and printed parts crack well before the number suggests.'
    ]
  });

  /* ------------------------------------------------------------------ spring */
  var WIRE = { music: ['Music wire', 79.3], ss: ['Stainless 302', 69], bronze: ['Phosphor bronze', 41.4] };
  TOOLS.push({
    id: 'spring', cat: 'Design', name: 'Compression spring',
    blurb: 'Spring rate, force and stress for a round-wire compression spring.',
    fields: [
      { id: 'wire', label: 'Wire diameter', unit: 'mm', value: 1 },
      { id: 'od', label: 'Outer diameter', unit: 'mm', value: 10 },
      { id: 'coils', label: 'Active coils', value: 8 },
      { id: 'free', label: 'Free length', unit: 'mm', value: 30 },
      { id: 'defl', label: 'Compressed by', unit: 'mm', value: 10 },
      { id: 'mat', label: 'Wire', value: 'music', options: Object.keys(WIRE).map(function (k) { return [k, WIRE[k][0]]; }) }
    ],
    run: function (v) {
      if (!(v.wire > 0 && v.od > 2 * v.wire)) return { error: 'The outer diameter must be more than twice the wire diameter.' };
      if (!(v.coils > 0)) return { error: 'Enter the number of active coils.' };
      var D = v.od - v.wire, idx = D / v.wire, k = C.springRate(v.wire, D, v.coils, WIRE[v.mat][1] * 1000);
      var solid = (v.coils + 2) * v.wire, travel = num(v.free) ? v.free - solid : NaN;
      var x = num(v.defl) ? v.defl : 0, F = k * x, over = num(travel) && x > travel;
      return {
        status: over ? ['Compressed past solid height', 'bad'] : idx < 4 || idx > 12 ? ['Spring index ' + sig(idx, 3) + ' is outside 4 to 12, hard to wind', 'warn'] : null,
        tiles: [
          { k: 'Spring rate', v: sig(k, 3), u: 'N/mm', key: true, s: sig(k * 5.7101, 3) + ' lbf/in' },
          { k: 'Force at ' + sig(x, 3) + ' mm', v: sig(F, 3), u: 'N', key: true, s: sig(F / 9.80665, 3) + ' kg' },
          { k: 'Shear stress', v: sig(C.springStress(F, v.wire, D), 3), u: 'MPa', s: 'with Wahl correction' },
          { k: 'Solid height', v: sig(solid, 3), u: 'mm', s: 'closed ends, ' + sig(v.coils + 2, 3) + ' total coils' },
          { k: 'Travel to solid', v: num(travel) ? sig(travel, 3) : '–', u: 'mm', s: num(travel) ? sig(k * Math.max(0, travel), 3) + ' N at solid' : 'enter a free length' },
          { k: 'Spring index', v: sig(idx, 3), s: 'mean diameter ' + sig(D, 3) + ' mm' }
        ]
      };
    },
    notes: [
      '<code>k = G d⁴ / (8 D³ n)</code> with D the mean coil diameter (outer diameter minus wire).',
      'Solid height assumes closed ends, which add two inactive coils.',
      'Keep working shear stress under roughly 45 % of the wire\'s tensile strength for a spring that should last. Music wire at 1 mm is about 2000 MPa tensile.'
    ]
  });

  /* ------------------------------------------------------------------ control chart */
  var DRIFT = '12.02 11.98 12.01 12.03 11.99 12.00 12.02 11.97 12.01 12.00 11.99 12.03 12.01 11.98 12.00 12.02 12.04 12.03 12.05 12.04 12.06 12.05 12.11 12.06';
  TOOLS.push({
    id: 'chart', cat: 'Quality', name: 'Control chart',
    blurb: 'An individuals and moving range chart from pasted readings, with the points that signal a change picked out.',
    groups: [{ cls: 'full', fields: [{ id: 'data', label: 'Readings, in run order', kind: 'area', value: DRIFT, placeholder: 'Paste numbers separated by spaces, commas or new lines' }] }],
    run: function (v) {
      var data = C.parseNumbers(v.data);
      if (data.length < 8) return { error: 'Paste at least 8 readings. 20 or more gives steadier limits.' };
      var r = C.imr(data);
      if (!(r.mrBar > 0)) return { error: 'All the readings are identical, so there are no limits to draw.' };
      var dp = Math.max(0, Math.min(6, 1 - Math.floor(Math.log10(r.mrBar))));
      var rows = r.flags.map(function (f) { return '<tr><td>' + (f.index + 1) + '</td><td>' + fx(data[f.index], dp) + '</td><td>' + esc(f.why.join(', ')) + '</td></tr>'; }).join('');
      return {
        status: r.flags.length ? [r.flags.length + (r.flags.length === 1 ? ' point signals' : ' points signal') + ' a change', 'bad'] : ['In control, no signals', 'good'],
        tiles: [
          { k: 'Centre line', v: fx(r.mean, dp), key: true, s: 'n = ' + data.length },
          { k: 'Upper limit', v: fx(r.ucl, dp) },
          { k: 'Lower limit', v: fx(r.lcl, dp) },
          { k: 'Average moving range', v: fx(r.mrBar, dp + 1), s: 'range chart limit ' + fx(r.mrUcl, dp) }
        ],
        figure: chartFigure(data, r, dp),
        caption: 'Dashed lines are the control limits. Flagged points are drawn solid.',
        table: rows ? '<table><thead><tr><th>Point</th><th>Value</th><th style="text-align:left">Signal</th></tr></thead><tbody>' + rows.replace(/<td>([^<]*)<\/td><\/tr>/g, '<td style="text-align:left">$1</td></tr>') + '</tbody></table>' : ''
      };
    },
    notes: [
      'Limits are the mean ± 2.66 × the average moving range. They come from the process itself and have nothing to do with the spec limits.',
      'Three tests are applied: a point beyond a limit, eight in a row on one side of the centre line, and six in a row rising or falling.',
      'If the first readings came from a period you know was unstable, leave them out before you set limits.'
    ]
  });
  function chartFigure(data, r, dp) {
    var lo = Math.min(r.lcl, Math.min.apply(null, data)), hi = Math.max(r.ucl, Math.max.apply(null, data)), pad = (hi - lo) * 0.1;
    lo -= pad; hi += pad;
    var n = data.length, X = function (i) { return 26 + i / (n - 1) * 258; }, Y = function (y) { return 12 + (hi - y) / (hi - lo) * 150; };
    var flagged = {}; r.flags.forEach(function (f) { flagged[f.index] = 1; });
    var line = function (y, cls, name) {
      return '<line x1="26" x2="284" y1="' + Y(y) + '" y2="' + Y(y) + '" class="' + cls + '"' + (name === 'CL' ? '' : ' stroke-dasharray="4 3"') + '/>' +
        '<text x="290" y="' + (Y(y) + 4) + '">' + name + ' ' + fx(y, dp) + '</text>';
    };
    var out = '<svg viewBox="0 0 360 176" role="img" aria-label="Individuals control chart">' + line(r.ucl, 's-bad', 'UCL') + line(r.mean, 'dimline', 'CL') + line(r.lcl, 's-bad', 'LCL');
    out += '<path d="' + data.map(function (d, i) { return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(d).toFixed(1); }).join('') + '" fill="none" class="dimline"/>';
    data.forEach(function (d, i) { out += '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(d).toFixed(1) + '" r="' + (flagged[i] ? 3.5 : 2.5) + '" class="' + (flagged[i] ? 'f-bad' : 'f-ink') + '"/>'; });
    return out + '</svg>';
  }

  /* ------------------------------------------------------------------ true position */
  TOOLS.push({
    id: 'position', cat: 'Quality', name: 'True position',
    blurb: 'Turn measured X and Y deviations into a position value and check it against the callout, with MMC bonus if it applies.',
    fields: [
      { id: 'dx', label: 'Deviation in X', unit: 'mm', value: 0.04 },
      { id: 'dy', label: 'Deviation in Y', unit: 'mm', value: -0.03 },
      { id: 'tol', label: 'Position tolerance Ø', unit: 'mm', value: 0.1 },
      { id: 'mod', label: 'Modifier', value: 'rfs', options: [['rfs', 'None (RFS)'], ['hole', 'MMC, hole'], ['pin', 'MMC, pin or shaft']] },
      { id: 'mmc', label: 'MMC size', unit: 'mm', value: 6.0, show: function (v) { return v.mod !== 'rfs'; }, labelFn: function (v) { return v.mod === 'pin' ? 'Largest allowed size (MMC)' : 'Smallest allowed size (MMC)'; } },
      { id: 'act', label: 'Measured size', unit: 'mm', value: 6.03, show: function (v) { return v.mod !== 'rfs'; } }
    ],
    run: function (v) {
      if (!num(v.dx) || !num(v.dy)) return { error: 'Enter the measured deviation in X and in Y.' };
      if (!(v.tol >= 0)) return { error: 'Enter the position tolerance from the drawing.' };
      var pos = 2 * Math.sqrt(v.dx * v.dx + v.dy * v.dy), bonus = 0;
      if (v.mod !== 'rfs') {
        if (!num(v.mmc) || !num(v.act)) return { error: 'Enter the MMC size and the measured size to work out the bonus.' };
        bonus = v.mod === 'hole' ? v.act - v.mmc : v.mmc - v.act;
        if (bonus < -1e-9) return { error: 'The measured size is beyond MMC, so the feature is out of size tolerance before position matters.' };
        bonus = Math.max(0, bonus);
      }
      var allowed = v.tol + bonus, ok = pos <= allowed + 1e-12;
      return {
        status: [ok ? 'In tolerance' : 'Out of tolerance', ok ? 'good' : 'bad'],
        tiles: [
          { k: 'Position', v: 'Ø' + fx(pos, 3), u: 'mm', key: true, s: 'radial miss ' + fx(pos / 2, 3) + ' mm' },
          { k: 'Allowed', v: 'Ø' + fx(allowed, 3), u: 'mm', s: bonus ? fx(v.tol, 3) + ' + ' + fx(bonus, 3) + ' bonus' : 'no bonus' },
          { k: 'Tolerance used', v: allowed > 0 ? fx(pos / allowed * 100, 0) : '–', u: '%' },
          { k: 'Direction', v: fx(Math.atan2(v.dy, v.dx) * 180 / Math.PI, 0) + '°', s: 'from +X, counter-clockwise' }
        ],
        figure: posFigure(v.dx, v.dy, allowed, v.tol, ok),
        caption: 'The circle is the tolerance zone around the true position. The dot is where the feature landed.'
      };
    },
    notes: [
      '<code>position = 2 × √(ΔX² + ΔY²)</code>. The result is a diameter, so a feature 0.05 mm off centre has a position of 0.10.',
      'With an MMC modifier the zone grows by however far the feature has departed from its maximum material size.',
      'Deviations must be measured in the datum reference frame on the drawing.'
    ]
  });
  function posFigure(dx, dy, allowed, tol, ok) {
    var r = Math.sqrt(dx * dx + dy * dy), max = Math.max(allowed / 2, r, 1e-9) * 1.25, s = 70 / max, cx = 180, cy = 88;
    var out = '<svg viewBox="0 0 360 176" role="img" aria-label="Tolerance zone and measured position">' +
      '<line x1="' + (cx - 80) + '" x2="' + (cx + 80) + '" y1="' + cy + '" y2="' + cy + '" class="hair"/><line x1="' + cx + '" x2="' + cx + '" y1="' + (cy - 80) + '" y2="' + (cy + 80) + '" class="hair"/>';
    if (allowed > tol) out += '<circle cx="' + cx + '" cy="' + cy + '" r="' + (tol / 2 * s) + '" fill="none" class="dimline" stroke-dasharray="3 3"/>';
    out += '<circle cx="' + cx + '" cy="' + cy + '" r="' + (allowed / 2 * s) + '" fill="none" class="ink" stroke-width="1.5"/>' +
      '<line x1="' + cx + '" y1="' + cy + '" x2="' + (cx + dx * s) + '" y2="' + (cy - dy * s) + '" class="' + (ok ? 'acc' : 's-bad') + '"/>' +
      '<circle cx="' + (cx + dx * s) + '" cy="' + (cy - dy * s) + '" r="4" class="' + (ok ? 'f-acc' : 'f-bad') + '"/>' +
      '<text x="' + (cx + 84) + '" y="' + (cy + 4) + '">+X</text><text x="' + (cx + 4) + '" y="' + (cy - 76) + '">+Y</text>';
    return out + '</svg>';
  }

  /* ------------------------------------------------------------------ sample size */
  TOOLS.push({
    id: 'sample', cat: 'Quality', name: 'Test sample size',
    blurb: 'How many parts to test to demonstrate a reliability at a given confidence, and what a finished test actually proved.',
    groups: [
      { fields: [
        { id: 'rel', label: 'Reliability to show', unit: '%', value: 95 },
        { id: 'conf', label: 'Confidence', unit: '%', value: 90 },
        { id: 'fail', label: 'Failures allowed', value: 0, step: 1 }
      ] },
      { fields: [
        { id: 'n', label: 'Parts actually tested', value: 30, step: 1, placeholder: 'optional' },
        { id: 'x', label: 'Failures seen', value: 0, step: 1 }
      ] }
    ],
    presets: [['R90 / C90', { rel: 90, conf: 90 }], ['R95 / C90', { rel: 95, conf: 90 }], ['R95 / C95', { rel: 95, conf: 95 }], ['R99 / C90', { rel: 99, conf: 90 }], ['R99 / C95', { rel: 99, conf: 95 }]],
    run: function (v) {
      if (!(v.rel > 0 && v.rel < 100)) return { error: 'Reliability must be between 0 and 100 %, for example 95.' };
      if (!(v.conf > 0 && v.conf < 100)) return { error: 'Confidence must be between 0 and 100 %, for example 90.' };
      var f = num(v.fail) ? Math.max(0, Math.round(v.fail)) : 0;
      if (f > 50) return { error: 'This tool handles up to 50 allowed failures.' };
      var R = v.rel / 100, Cf = v.conf / 100, n = C.sampleSize(R, Cf, f);
      var tiles = [
        { k: 'Parts to test', v: num(n) ? n : 'over 2 million', key: true, s: f === 0 ? 'all must pass' : 'with no more than ' + f + ' failing' },
        { k: 'With one more failure allowed', v: C.sampleSize(R, Cf, f + 1), s: 'the cost of a single failure' }
      ];
      if (num(v.n) && v.n >= 1) {
        var tested = Math.round(v.n), x = num(v.x) ? Math.max(0, Math.round(v.x)) : 0;
        if (x > tested) return { error: 'Failures seen cannot be more than parts tested.' };
        var shown = C.demonstrated(tested, x, Cf);
        tiles.push({ k: tested + ' tested, ' + x + ' failed', v: fx(shown * 100, 2), u: '%', key: true, wide: true, s: 'reliability demonstrated at ' + sig(v.conf, 4) + ' % confidence' });
      }
      return { tiles: tiles };
    },
    notes: [
      'Pass or fail testing with the binomial distribution. With no failures allowed this is the success-run formula <code>n = ln(1 − C) / ln(R)</code>.',
      'The result says nothing about life beyond the test. Each part has to see the full duty it is meant to survive.',
      'The demonstrated figure is the exact one-sided lower bound (Clopper-Pearson).'
    ]
  });

  /* ------------------------------------------------------------------ bolt circle */
  TOOLS.push({
    id: 'circle', cat: 'Shop', name: 'Bolt circle',
    blurb: 'X and Y coordinates for holes spaced evenly around a circle, ready for the DRO or a CAD sketch.',
    fields: [
      { id: 'n', label: 'Number of holes', value: 6, step: 1 },
      { id: 'pcd', label: 'Circle diameter', unit: 'mm', value: 60 },
      { id: 'start', label: 'Angle of first hole', unit: '°', value: 0 },
      { id: 'cx', label: 'Centre X', unit: 'mm', value: 0 },
      { id: 'cy', label: 'Centre Y', unit: 'mm', value: 0 }
    ],
    run: function (v) {
      var n = Math.round(v.n);
      if (!(n >= 2 && n <= 72)) return { error: 'Enter between 2 and 72 holes.' };
      if (!(v.pcd > 0)) return { error: 'Enter a circle diameter above zero.' };
      var cx = num(v.cx) ? v.cx : 0, cy = num(v.cy) ? v.cy : 0, a0 = num(v.start) ? v.start : 0, pts = [], rows = '';
      for (var i = 0; i < n; i++) {
        var deg = a0 + 360 * i / n, a = deg * Math.PI / 180, x = cx + v.pcd / 2 * Math.cos(a), y = cy + v.pcd / 2 * Math.sin(a);
        pts.push([Math.cos(a), Math.sin(a)]);
        rows += '<tr><td>' + (i + 1) + '</td><td>' + fx(((deg % 360) + 360) % 360, 2) + '</td><td>' + fx(x, 3) + '</td><td>' + fx(y, 3) + '</td></tr>';
      }
      var out = '<svg viewBox="0 0 360 176" role="img" aria-label="Hole pattern"><line x1="100" x2="260" y1="88" y2="88" class="hair"/><line x1="180" x2="180" y1="8" y2="168" class="hair"/><circle cx="180" cy="88" r="64" fill="none" class="dimline" stroke-dasharray="4 3"/>';
      pts.forEach(function (p, i) {
        var x = 180 + 64 * p[0], y = 88 - 64 * p[1];
        out += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="5" fill="none" class="' + (i ? 'ink' : 'acc') + '" stroke-width="1.5"/>';
        if (n <= 24) out += '<text x="' + (180 + 80 * p[0]).toFixed(1) + '" y="' + (92 - 80 * p[1]).toFixed(1) + '" text-anchor="middle"' + (i ? '' : ' class="t-acc"') + '>' + (i + 1) + '</text>';
      });
      return {
        tiles: [
          { k: 'Hole to hole', v: fx(v.pcd * Math.sin(Math.PI / n), 3), u: 'mm', key: true, s: 'straight-line distance between neighbours' },
          { k: 'Angle between holes', v: sig(360 / n, 6) + '°' }
        ],
        figure: out + '</svg>',
        caption: 'Hole 1 is highlighted. Angles run counter-clockwise from +X.',
        table: '<table><thead><tr><th>Hole</th><th>Angle °</th><th>X</th><th>Y</th></tr></thead><tbody>' + rows + '</tbody></table>'
      };
    },
    notes: ['Coordinates are <code>X = centre + r cos θ</code> and <code>Y = centre + r sin θ</code>. Use the hole-to-hole distance to check the layout with calipers before you drill.']
  });

  /* ------------------------------------------------------------------ stock weight */
  /* [label, density in g/cm³] */
  var DENS = { steel: ['Steel', 7.85], ss: ['Stainless steel', 8.0], al: ['Aluminium', 2.70], brass: ['Brass', 8.5], cu: ['Copper', 8.96], ti: ['Titanium', 4.43], pla: ['PLA', 1.24], petg: ['PETG', 1.27], abs: ['ABS', 1.04], acr: ['Acrylic', 1.18], ply: ['Birch plywood', 0.68], oak: ['Oak', 0.75] };
  TOOLS.push({
    id: 'weight', cat: 'Shop', name: 'Stock weight',
    blurb: 'Weight of bar, tube, plate and sheet from its size and material, for quoting, shipping or checking a design.',
    fields: [
      { id: 'shape', label: 'Shape', value: 'flat', options: [['flat', 'Plate or flat bar'], ['round', 'Round bar'], ['tube', 'Round tube'], ['square', 'Square tube'], ['hex', 'Hex bar']] },
      { id: 'mat', label: 'Material', value: 'al', options: Object.keys(DENS).map(function (k) { return [k, DENS[k][0]]; }) },
      { id: 'a', label: 'Width', unit: 'mm', value: 50, labelFn: function (v) { return { flat: 'Width', round: 'Diameter', tube: 'Outer diameter', square: 'Outer side', hex: 'Across flats' }[v.shape]; } },
      { id: 'b', label: 'Thickness', unit: 'mm', value: 6, show: function (v) { return v.shape !== 'round' && v.shape !== 'hex'; }, labelFn: function (v) { return v.shape === 'flat' ? 'Thickness' : 'Wall thickness'; } },
      { id: 'len', label: 'Length', unit: 'mm', value: 500 },
      { id: 'qty', label: 'Quantity', value: 1, step: 1 },
      { id: 'price', label: 'Price per kg', value: '', placeholder: 'optional' }
    ],
    run: function (v) {
      if (!(v.a > 0 && v.len > 0)) return { error: 'Enter the section size and the length.' };
      var needB = v.shape !== 'round' && v.shape !== 'hex';
      if (needB && !(v.b > 0)) return { error: 'Enter the thickness.' };
      if ((v.shape === 'tube' || v.shape === 'square') && v.b * 2 >= v.a) return { error: 'The wall is too thick for that outer size.' };
      var area = C.stockArea(v.shape, v.a, v.b), qty = num(v.qty) && v.qty > 0 ? v.qty : 1, rho = DENS[v.mat][1];
      var each = area * v.len * rho / 1e6, total = each * qty;
      var tiles = [
        { k: qty > 1 ? 'Total weight' : 'Weight', v: sig(total, 3), u: 'kg', key: true, s: sig(total * 2.20462, 3) + ' lb' + (qty > 1 ? ', ' + sig(each, 3) + ' kg each' : '') },
        { k: 'Per metre', v: sig(area * rho / 1000, 3), u: 'kg/m', s: sig(area * rho / 1000 * 0.671969, 3) + ' lb/ft' },
        { k: 'Cross-section', v: sig(area, 4), u: 'mm²' },
        { k: 'Volume', v: sig(area * v.len * qty / 1000, 4), u: 'cm³', s: DENS[v.mat][0] + ', ' + rho + ' g/cm³' }
      ];
      if (num(v.price) && v.price > 0) tiles.push({ k: 'Material cost', v: fx(total * v.price, 2), s: 'at ' + sig(v.price, 4) + ' per kg' });
      return { tiles: tiles };
    },
    notes: ['Densities are typical values. Wood and plywood vary by 10 % or more with species and moisture, and printed parts weigh less than solid by roughly their infill.']
  });

  /* ------------------------------------------------------------------ belt length */
  TOOLS.push({
    id: 'belt', cat: 'Motion', name: 'Belt and pulleys',
    blurb: 'Closed timing belt length for two pulleys, the nearest whole-tooth belt and the centre distance it really needs.',
    fields: [
      { id: 'pitch', label: 'Belt pitch', unit: 'mm', value: 2 },
      { id: 'z1', label: 'Small pulley teeth', value: 20, step: 1 },
      { id: 'z2', label: 'Large pulley teeth', value: 60, step: 1 },
      { id: 'c', label: 'Centre distance wanted', unit: 'mm', value: 80 },
      { id: 'zb', label: 'Stock belt teeth', value: '', step: 1, placeholder: 'optional' }
    ],
    presets: [['GT2 20:60', { pitch: 2, z1: 20, z2: 60 }], ['GT2 20:40', { pitch: 2, z1: 20, z2: 40 }], ['GT2 16:16', { pitch: 2, z1: 16, z2: 16 }], ['HTD 3M 15:45', { pitch: 3, z1: 15, z2: 45 }]],
    run: function (v) {
      if (!(v.pitch > 0 && v.z1 >= 8 && v.z2 >= 8)) return { error: 'Enter a pitch and at least 8 teeth on each pulley.' };
      var zs = Math.min(v.z1, v.z2), zl = Math.max(v.z1, v.z2), d1 = zs * v.pitch / Math.PI, d2 = zl * v.pitch / Math.PI;
      var useStock = num(v.zb) && v.zb > 0, teeth;
      if (useStock) teeth = Math.round(v.zb);
      else {
        if (!(v.c > (d1 + d2) / 2)) return { error: 'The pulleys would touch. Centre distance must be more than ' + fx((d1 + d2) / 2, 1) + ' mm.' };
        teeth = Math.round(C.beltLength(d1, d2, v.c) / v.pitch);
      }
      var c = C.beltCentre(d1, d2, teeth * v.pitch);
      if (!num(c) || c <= (d1 + d2) / 2) return { error: 'A ' + teeth + ' tooth belt is too short for these pulleys.' };
      var mesh = zs * (0.5 - Math.asin((d2 - d1) / (2 * c)) / Math.PI);
      return {
        status: mesh < 6 ? ['Only ' + fx(mesh, 1) + ' teeth in mesh on the small pulley, aim for 6 or more', 'warn'] : null,
        tiles: [
          { k: 'Belt', v: teeth + ' teeth', key: true, s: sig(teeth * v.pitch, 5) + ' mm long' },
          { k: 'Centre distance', v: fx(c, 2), u: 'mm', key: true, s: useStock || !num(v.c) ? 'for the stock belt' : signed(c - v.c, 2) + ' mm from what you wanted' },
          { k: 'Ratio', v: sig(zl / zs, 4) + ' : 1', s: zs + ' and ' + zl + ' teeth' },
          { k: 'Pitch diameters', v: fx(d1, 2) + ' / ' + fx(d2, 2), u: 'mm' },
          { k: 'Teeth in mesh', v: fx(mesh, 1), s: 'on the small pulley' }
        ]
      };
    },
    notes: [
      'Uses the exact open-belt geometry, then solves back for the centre distance of a whole-tooth belt.',
      'Closed belts come in set tooth counts. Enter the one you can buy under Stock belt teeth to get its centre distance.',
      'Leave a slot or an idler for tensioning. About 1 % of the centre distance is enough adjustment for GT2.'
    ]
  });

  /* ------------------------------------------------------------------ drive */
  TOOLS.push({
    id: 'drive', cat: 'Motion', name: 'Torque, power and thrust',
    blurb: 'What a motor delivers at a given speed, and the push it gives through a leadscrew or a belt.',
    fields: [
      { id: 't', label: 'Motor torque', unit: 'N·m', value: 0.4 },
      { id: 'rpm', label: 'Speed', unit: 'rpm', value: 300 },
      { id: 'ratio', label: 'Reduction ratio', unit: ': 1', value: 1 },
      { id: 'lead', label: 'Screw lead', unit: 'mm/rev', value: 8 },
      { id: 'eff', label: 'Screw efficiency', unit: '%', value: 35 },
      { id: 'teeth', label: 'Belt pulley teeth', value: 20, step: 1 },
      { id: 'bp', label: 'Belt pitch', unit: 'mm', value: 2 }
    ],
    run: function (v) {
      if (!num(v.t) || !num(v.rpm)) return { error: 'Enter the motor torque and speed.' };
      var ratio = num(v.ratio) && v.ratio > 0 ? v.ratio : 1, T = v.t * ratio, rpm = v.rpm / ratio, P = v.t * v.rpm * 2 * Math.PI / 60;
      var tiles = [
        { k: 'Power', v: sig(P, 3), u: 'W', key: true, s: sig(P / 745.6999, 3) + ' hp' },
        { k: 'At the output', v: sig(T, 3), u: 'N·m', s: sig(rpm, 4) + ' rpm, ' + sig(C.convert(T, 'N·m', 'lbf·in'), 3) + ' lbf·in' }
      ];
      if (v.lead > 0) {
        var eff = num(v.eff) && v.eff > 0 ? Math.min(100, v.eff) / 100 : 1, F = 2 * Math.PI * T * eff / (v.lead / 1000);
        tiles.push({ k: 'Leadscrew thrust', v: sig(F, 3), u: 'N', s: sig(F / 9.80665, 3) + ' kg at ' + sig(rpm * v.lead / 60, 3) + ' mm/s' });
      }
      if (v.teeth > 0 && v.bp > 0) {
        var r = v.teeth * v.bp / (2 * Math.PI), Fb = T / (r / 1000);
        tiles.push({ k: 'Belt pull', v: sig(Fb, 3), u: 'N', s: sig(Fb / 9.80665, 3) + ' kg at ' + sig(rpm * v.teeth * v.bp / 60, 3) + ' mm/s' });
      }
      return { tiles: tiles };
    },
    notes: [
      '<code>P = T × ω</code>, leadscrew thrust <code>F = 2π T η / lead</code>, belt pull <code>F = T / pitch radius</code>.',
      'Stepper torque falls as speed rises. Use the torque from the motor\'s curve at your speed, not the holding torque on the label.',
      'A plain T8 leadscrew with a brass nut runs at roughly 25 to 40 % efficiency. Ball screws reach about 90 %.'
    ]
  });

  /* ------------------------------------------------------------------ print cost */
  TOOLS.push({
    id: 'print', cat: 'Craft', name: '3D print cost',
    blurb: 'What a print really costs in filament and power, and how much filament it pulls off the spool.',
    fields: [
      { id: 'g', label: 'Filament used', unit: 'g', value: 180 },
      { id: 'mat', label: 'Filament', value: 'pla', options: [['pla', 'PLA'], ['petg', 'PETG'], ['abs', 'ABS']] },
      { id: 'dia', label: 'Filament diameter', unit: 'mm', value: 1.75 },
      { id: 'spool', label: 'Spool price', value: 22 },
      { id: 'kg', label: 'Spool weight', unit: 'g', value: 1000 },
      { id: 'hours', label: 'Print time', unit: 'h', value: 7.5 },
      { id: 'watts', label: 'Average power draw', unit: 'W', value: 110 },
      { id: 'rate', label: 'Electricity price', unit: 'per kWh', value: 0.35 },
      { id: 'fail', label: 'Allowance for failed prints', unit: '%', value: 10 }
    ],
    run: function (v) {
      if (!(v.g > 0)) return { error: 'Enter the filament weight from your slicer.' };
      if (!(v.kg > 0 && v.dia > 0)) return { error: 'Enter the spool weight and filament diameter.' };
      var mat = (num(v.spool) ? v.spool : 0) * v.g / v.kg, kwh = (num(v.hours) ? v.hours : 0) * (num(v.watts) ? v.watts : 0) / 1000;
      var power = kwh * (num(v.rate) ? v.rate : 0), extra = (mat + power) * (num(v.fail) ? Math.max(0, v.fail) : 0) / 100;
      var len = v.g / DENS[v.mat][1] / (Math.PI * v.dia * v.dia / 4);
      return {
        tiles: [
          { k: 'Cost of this print', v: fx(mat + power + extra, 2), key: true, wide: true, s: 'filament ' + fx(mat, 2) + ', power ' + fx(power, 2) + ', failures ' + fx(extra, 2) },
          { k: 'Filament length', v: sig(len, 3), u: 'm' },
          { k: 'Share of spool', v: fx(v.g / v.kg * 100, 1), u: '%', s: sig(v.kg / v.g, 3) + ' of these per spool' },
          { k: 'Energy', v: sig(kwh, 3), u: 'kWh' }
        ]
      };
    },
    notes: ['Costs are in whatever currency you type the prices in. Power draw is the average over the print, which is far below the printer\'s rated wattage once the bed is up to temperature.']
  });

  /* ------------------------------------------------------------------ thermal */
  /* [label, expansion in µm per m per °C] */
  var CTE = { steel: ['Steel', 11.7], ss: ['Stainless 304', 17.3], al: ['Aluminium', 23.6], iron: ['Cast iron', 10.8], brass: ['Brass', 19], cu: ['Copper', 16.5], ti: ['Titanium', 8.6], pla: ['PLA', 68], petg: ['PETG', 60], abs: ['ABS', 90], acr: ['Acrylic', 70], nylon: ['Nylon', 80] };
  var cteOptions = Object.keys(CTE).map(function (k) { return [k, CTE[k][0]]; });
  TOOLS.push({
    id: 'thermal', cat: 'Design', name: 'Thermal growth',
    blurb: 'How much a part grows or shrinks with temperature, and how two materials drift apart.',
    fields: [
      { id: 'len', label: 'Length or diameter', unit: 'mm', value: 100 },
      { id: 't0', label: 'From', unit: '°C', value: 20 },
      { id: 't1', label: 'To', unit: '°C', value: 80 },
      { id: 'a', label: 'Material', value: 'al', options: cteOptions },
      { id: 'b', label: 'Mating material', value: 'steel', options: cteOptions }
    ],
    run: function (v) {
      if (!(v.len > 0) || !num(v.t0) || !num(v.t1)) return { error: 'Enter a size and both temperatures.' };
      var dT = v.t1 - v.t0, ga = CTE[v.a][1] * v.len / 1000 * dT, gb = CTE[v.b][1] * v.len / 1000 * dT;
      return {
        tiles: [
          { k: CTE[v.a][0] + ' changes by', v: signed(ga, Math.abs(ga) < 10 ? 1 : 0), u: 'µm', key: true, s: fx(v.len + ga / 1000, 4) + ' mm at ' + sig(v.t1, 4) + ' °C' },
          { k: CTE[v.b][0] + ' changes by', v: signed(gb, Math.abs(gb) < 10 ? 1 : 0), u: 'µm', s: fx(v.len + gb / 1000, 4) + ' mm at ' + sig(v.t1, 4) + ' °C' },
          { k: 'Difference between them', v: signed(ga - gb, Math.abs(ga - gb) < 10 ? 1 : 0), u: 'µm', key: true, wide: true, s: 'for a ' + signed(dT, 0) + ' °C change. A bore in the first material on a shaft in the second ' + (ga - gb > 0 ? 'loosens' : ga - gb < 0 ? 'tightens' : 'stays the same') + ' by this much.' }
        ]
      };
    },
    notes: [
      '<code>ΔL = α × L × ΔT</code>. A hole grows as if it were solid material, so a bore diameter follows the same rule.',
      'Expansion values are room-temperature averages. Plastics vary a lot by grade and by print direction.',
      'Parts measured warm off the machine read large. A 100 mm aluminium part 5 °C above the gauge reads about 12 µm over.'
    ]
  });

  /* ------------------------------------------------------------------ gears */
  TOOLS.push({
    id: 'gears', cat: 'Motion', name: 'Spur gear pair',
    blurb: 'Diameters, centre distance and ratio for a pair of standard metric spur gears.',
    fields: [
      { id: 'm', label: 'Module', unit: 'mm', value: 1 },
      { id: 'z1', label: 'Pinion teeth', value: 16, step: 1 },
      { id: 'z2', label: 'Gear teeth', value: 48, step: 1 },
      { id: 'pa', label: 'Pressure angle', unit: '°', value: 20 },
      { id: 'rpm', label: 'Pinion speed', unit: 'rpm', value: 600 }
    ],
    run: function (v) {
      if (!(v.m > 0 && v.z1 >= 5 && v.z2 >= 5)) return { error: 'Enter a module and at least 5 teeth on each gear.' };
      if (num(v.pa) && !(v.pa >= 10 && v.pa <= 35)) return { error: 'Pressure angle should be between 10 and 35°. Standard gears use 20°, older ones 14.5°.' };
      var z1 = Math.round(v.z1), z2 = Math.round(v.z2), pa = (num(v.pa) ? v.pa : 20) * Math.PI / 180;
      var under = Math.ceil(2 / Math.pow(Math.sin(pa), 2));
      var row = function (name, z) { return '<tr><td>' + name + '</td><td>' + z + '</td><td>' + fx(v.m * z, 3) + '</td><td>' + fx(v.m * (z + 2), 3) + '</td><td>' + fx(v.m * (z - 2.5), 3) + '</td><td>' + fx(v.m * z * Math.cos(pa), 3) + '</td></tr>'; };
      return {
        status: Math.min(z1, z2) < under ? ['Under ' + under + ' teeth undercuts at this pressure angle. Use profile shift or more teeth.', 'warn'] : null,
        tiles: [
          { k: 'Centre distance', v: fx(v.m * (z1 + z2) / 2, 3), u: 'mm', key: true },
          { k: 'Ratio', v: sig(z2 / z1, 5) + ' : 1', key: true, s: num(v.rpm) ? 'gear turns at ' + sig(v.rpm * z1 / z2, 4) + ' rpm' : '' },
          { k: 'Circular pitch', v: fx(Math.PI * v.m, 3), u: 'mm' },
          { k: 'Tooth depth', v: fx(2.25 * v.m, 3), u: 'mm', s: 'addendum ' + sig(v.m, 4) + ', dedendum ' + sig(1.25 * v.m, 4) }
        ],
        table: '<table><thead><tr><th>Gear</th><th>Teeth</th><th>Pitch Ø</th><th>Outside Ø</th><th>Root Ø</th><th>Base Ø</th></tr></thead><tbody>' + row('Pinion', z1) + row('Gear', z2) + '</tbody></table>'
      };
    },
    notes: [
      'Standard full-depth teeth with no profile shift: pitch diameter <code>m × z</code>, outside diameter <code>m × (z + 2)</code>, root diameter <code>m × (z − 2.5)</code>.',
      'For printed gears, open the centre distance by 0.1 to 0.2 mm or the mesh will bind.'
    ]
  });

  /* ------------------------------------------------------------------ move time */
  TOOLS.push({
    id: 'move', cat: 'Motion', name: 'Move time',
    blurb: 'How long a point-to-point move takes with a speed and acceleration limit, and whether it ever reaches full speed.',
    fields: [
      { id: 'd', label: 'Distance', unit: 'mm', value: 120 },
      { id: 'v', label: 'Top speed', unit: 'mm/s', value: 150 },
      { id: 'a', label: 'Acceleration', unit: 'mm/s²', value: 1500 },
      { id: 'mass', label: 'Moving mass', unit: 'kg', value: 0.4, placeholder: 'optional' }
    ],
    run: function (v) {
      if (!(v.d > 0 && v.v > 0 && v.a > 0)) return { error: 'Enter a distance, top speed and acceleration above zero.' };
      var r = C.moveProfile(v.d, v.v, v.a), W = 300, H = 120;
      var X = function (t) { return 30 + t / r.time * W; }, Y = function (s) { return 136 - s / Math.max(v.v, r.peak) * H; };
      var path = 'M' + X(0) + ' ' + Y(0) + 'L' + X(r.tAccel).toFixed(1) + ' ' + Y(r.peak).toFixed(1) + 'L' + X(r.time - r.tAccel).toFixed(1) + ' ' + Y(r.peak).toFixed(1) + 'L' + X(r.time) + ' ' + Y(0);
      var fig = '<svg viewBox="0 0 360 160" role="img" aria-label="Speed against time"><line x1="30" x2="330" y1="136" y2="136" class="dimline"/><line x1="30" x2="30" y1="10" y2="136" class="dimline"/>' +
        (r.triangular ? '<line x1="30" x2="330" y1="' + Y(v.v) + '" y2="' + Y(v.v) + '" class="hair" stroke-dasharray="4 3"/><text x="326" y="' + (Y(v.v) + 14) + '" text-anchor="end">top speed ' + sig(v.v, 4) + '</text>' : '') +
        '<path d="' + path + '" fill="none" class="acc" stroke-width="2"/><text x="330" y="152" text-anchor="end">' + sig(r.time, 3) + ' s</text><text x="30" y="152">0</text><text x="36" y="18">mm/s</text></svg>';
      var tiles = [
        { k: 'Move time', v: sig(r.time, 3), u: 's', key: true, s: sig(v.d / r.time, 3) + ' mm/s average' },
        { k: 'Peak speed', v: sig(r.peak, 3), u: 'mm/s', s: r.triangular ? 'never reaches top speed' : 'cruises for ' + sig(r.cruise, 3) + ' s' },
        { k: 'Ramp', v: sig(r.tAccel, 3), u: 's', s: sig(r.peak * r.tAccel / 2, 3) + ' mm each end' }
      ];
      if (num(v.mass) && v.mass > 0) tiles.push({ k: 'Force to accelerate', v: sig(v.mass * v.a / 1000, 3), u: 'N', s: 'plus friction, ' + sig(v.a / 9806.65, 3) + ' g' });
      return {
        status: r.triangular ? ['Short move: acceleration sets the time, not top speed', 'warn'] : null,
        tiles: tiles, figure: fig,
        caption: r.triangular ? 'A triangle. Raising top speed will not make this move any faster.' : 'A trapezoid: ramp up, cruise, ramp down.'
      };
    },
    notes: [
      'Constant-acceleration (trapezoid) profile with equal ramps. Firmware with jerk limiting or S-curves takes a little longer.',
      'A move shorter than <code>v² / a</code> never reaches top speed. On a chessboard-sized machine most moves are like that, so acceleration is the number to tune.'
    ]
  });

  /* ------------------------------------------------------------------ inch threads */
  /* [name, major Ø in, tap drill, tap in, close drill, close in, free drill, free in] */
  var INCH = [
    ['#2-56', 0.086, '#50', 0.07, '#43', 0.089, '#41', 0.096], ['#4-40', 0.112, '#43', 0.089, '#32', 0.116, '#30', 0.1285],
    ['#6-32', 0.138, '#36', 0.1065, '#27', 0.144, '#25', 0.1495], ['#8-32', 0.164, '#29', 0.136, '#18', 0.1695, '#16', 0.177],
    ['#10-24', 0.19, '#25', 0.1495, '#9', 0.196, '#7', 0.201], ['#10-32', 0.19, '#21', 0.159, '#9', 0.196, '#7', 0.201],
    ['1/4-20', 0.25, '#7', 0.201, 'F', 0.257, 'H', 0.266], ['1/4-28', 0.25, '#3', 0.213, 'F', 0.257, 'H', 0.266],
    ['5/16-18', 0.3125, 'F', 0.257, 'P', 0.323, 'Q', 0.332], ['5/16-24', 0.3125, 'I', 0.272, 'P', 0.323, 'Q', 0.332],
    ['3/8-16', 0.375, '5/16', 0.3125, 'W', 0.386, 'X', 0.397], ['3/8-24', 0.375, 'Q', 0.332, 'W', 0.386, 'X', 0.397],
    ['1/2-13', 0.5, '27/64', 0.4219, '33/64', 0.5156, '17/32', 0.5312], ['1/2-20', 0.5, '29/64', 0.4531, '33/64', 0.5156, '17/32', 0.5312]
  ];
  TOOLS.push({
    id: 'inch', cat: 'Shop', name: 'Inch threads',
    blurb: 'Tap and clearance drills for common UNC and UNF screws, with millimetre equivalents and the nearest metric size.',
    fields: [{ id: 'size', label: 'Thread', value: '1/4-20', options: INCH.map(function (r) { return [r[0], r[0]]; }) }],
    run: function (v) {
      var r = INCH.filter(function (x) { return x[0] === v.size; })[0], mm = function (x) { return fx(x * 25.4, 2) + ' mm'; };
      var tpi = +r[0].split('-')[1], near = C.METRIC.slice().sort(function (a, b) { return Math.abs(a[1] - r[1] * 25.4) - Math.abs(b[1] - r[1] * 25.4); })[0];
      var rows = INCH.map(function (x) {
        return '<tr' + (x === r ? ' class="sel"' : '') + '><td>' + x[0] + '</td><td>' + x[2] + '</td><td>' + fx(x[3], 4) + '</td><td>' + x[4] + '</td><td>' + fx(x[5], 4) + '</td><td>' + x[6] + '</td><td>' + fx(x[7], 4) + '</td></tr>';
      }).join('');
      return {
        tiles: [
          { k: 'Tap drill', v: r[2], key: true, s: fx(r[3], 4) + ' in, ' + mm(r[3]) },
          { k: 'Clearance, close', v: r[4], s: fx(r[5], 4) + ' in, ' + mm(r[5]) },
          { k: 'Clearance, free', v: r[6], s: fx(r[7], 4) + ' in, ' + mm(r[7]) },
          { k: 'Major diameter', v: fx(r[1], 4), u: 'in', s: mm(r[1]) },
          { k: 'Pitch', v: fx(25.4 / tpi, 3), u: 'mm', s: tpi + ' threads per inch' },
          { k: 'Nearest metric', v: near[0], s: 'not interchangeable' }
        ],
        table: '<table><thead><tr><th>Thread</th><th>Tap</th><th>in</th><th>Close</th><th>in</th><th>Free</th><th>in</th></tr></thead><tbody>' + rows + '</tbody></table>'
      };
    },
    notes: ['Tap drills give about 75 % thread. Clearance drills are the close and free fits on common US shop charts.', 'ASME B18.2.8 is a different, roomier set. For a 1/4 in screw it gives 17/64 close, 9/32 normal and 19/64 loose, against F (0.257) and H (0.266) here. If a drawing calls out B18.2.8, use the standard.']
  });

  /* ------------------------------------------------------------------ bend */
  TOOLS.push({
    id: 'bend', cat: 'Shop', name: 'Sheet metal bend',
    blurb: 'Flat length for a single bend, from the two outside leg lengths, the inside radius and a K-factor.',
    fields: [
      { id: 't', label: 'Thickness', unit: 'mm', value: 2 },
      { id: 'r', label: 'Inside radius', unit: 'mm', value: 2 },
      { id: 'ang', label: 'Bend angle', unit: '°', value: 90 },
      { id: 'k', label: 'K-factor', value: 0.4 },
      { id: 'l1', label: 'Leg 1, outside', unit: 'mm', value: 40 },
      { id: 'l2', label: 'Leg 2, outside', unit: 'mm', value: 25 }
    ],
    presets: [['Air bend, K 0.33', { k: 0.33 }], ['Typical steel, K 0.40', { k: 0.4 }], ['Soft or large radius, K 0.50', { k: 0.5 }]],
    run: function (v) {
      if (!(v.t > 0) || !(v.r >= 0)) return { error: 'Enter the thickness and the inside radius.' };
      if (!(v.ang > 0 && v.ang < 180)) return { error: 'Enter a bend angle between 0 and 180°. A right-angle bracket is 90.' };
      if (!(v.k > 0 && v.k <= 0.5)) return { error: 'K-factor is between 0 and 0.5. Use 0.4 if you have no test data.' };
      var b = C.bend(v.t, v.r, v.ang, v.k), flat = num(v.l1) && num(v.l2) ? v.l1 + v.l2 - b.deduction : NaN;
      return {
        status: num(v.l1) && num(v.l2) && (v.l1 < b.setback || v.l2 < b.setback) ? ['A leg is shorter than the setback of ' + fx(b.setback, 2) + ' mm', 'bad'] : null,
        tiles: [
          { k: 'Flat length', v: fx(flat, 2), u: 'mm', key: true, wide: true, s: 'leg 1 + leg 2 − bend deduction' },
          { k: 'Bend deduction', v: fx(b.deduction, 3), u: 'mm' },
          { k: 'Bend allowance', v: fx(b.allowance, 3), u: 'mm', s: 'arc length along the neutral line' },
          { k: 'Bend line from edge', v: num(v.l1) ? fx(v.l1 - b.deduction / 2, 2) : '–', u: 'mm', s: 'measured from the leg 1 end of the flat' }
        ]
      };
    },
    notes: [
      'Bend angle is how far the sheet is folded from flat. Leg lengths are outside dimensions, measured to the outside corner where the two faces would meet.',
      '<code>allowance = angle × (R + K × T)</code>, <code>deduction = 2 × tan(angle / 2) × (R + T) − allowance</code>.',
      'K-factor depends on material, tooling and radius. Bend a strip, put it through the Bend test tool and save the result before cutting a batch.'
    ]
  });

  /* ------------------------------------------------------------------ yield */
  TOOLS.push({
    id: 'yield', cat: 'Quality', name: 'Yield and ppm',
    blurb: 'Roll step yields into a line yield, and convert between Cpk, sigma level and defects per million.',
    groups: [
      { cls: 'full', fields: [{ id: 'steps', label: 'First-pass yield of each step, %', kind: 'area', value: '99.2 98.5 99.8 97.9 99.5', placeholder: 'One yield per process step' }] },
      { fields: [{ id: 'cpk', label: 'Cpk to convert', value: 1.33 }, { id: 'ppm', label: 'Or defects per million', value: '', placeholder: 'optional' }] }
    ],
    run: function (v) {
      var steps = C.parseNumbers(v.steps), tiles = [];
      if (steps.some(function (y) { return y <= 0 || y > 100; })) return { error: 'Each step yield must be above 0 and no more than 100 %.' };
      if (steps.length) {
        var rty = steps.reduce(function (a, y) { return a * y / 100; }, 1), worst = Math.min.apply(null, steps);
        tiles.push({ k: 'Rolled throughput yield', v: fx(rty * 100, 2), u: '%', key: true, wide: true, s: steps.length + ' steps. ' + fx((1 - rty) * 1000, 0) + ' of every 1000 units need rework or scrap somewhere. Weakest step is ' + sig(worst, 4) + ' %.' });
        tiles.push({ k: 'Average step yield', v: fx(Math.pow(rty, 1 / steps.length) * 100, 2), u: '%', s: 'geometric mean' });
        tiles.push({ k: 'Units to start for 100 good', v: Math.ceil(100 / rty - 1e-9), s: 'if nothing is reworked' });
      }
      if (num(v.cpk) && v.cpk > 0) {
        var one = C.normTail(3 * v.cpk) * 1e6;
        tiles.push({ k: 'Cpk ' + sig(v.cpk, 3) + ' gives', v: one < 0.001 ? 'under 0.001' : sig(one, 3), u: 'ppm', key: true, s: 'out on the near side. ' + (2 * one < 0.001 ? 'Under 0.001' : sig(2 * one, 3)) + ' ppm if centred, both sides' });
      }
      if (num(v.ppm) && v.ppm > 0 && v.ppm < 1e6) {
        var lo = 0, hi = 10;
        for (var i = 0; i < 60; i++) { var mid = (lo + hi) / 2; if (C.normTail(mid) * 1e6 > v.ppm) lo = mid; else hi = mid; }
        tiles.push({ k: sig(v.ppm, 4) + ' ppm is', v: 'Cpk ' + fx(lo / 3, 2), s: sig(lo, 3) + ' sigma to the nearest limit, yield ' + fx(100 - v.ppm / 1e4, 4) + ' %' });
      }
      return tiles.length ? { tiles: tiles } : { error: 'Enter some step yields, a Cpk or a ppm value.' };
    },
    notes: [
      'Rolled throughput yield is the product of the first-pass yields. It is always lower than the final inspection yield, because it counts units that were reworked along the way.',
      'Cpk to ppm assumes a normal, stable process and counts only the nearer spec limit unless stated. No 1.5 sigma shift is applied.'
    ]
  });

  /* ------------------------------------------------------------------ compare */
  TOOLS.push({
    id: 'compare', cat: 'Quality', name: 'Before and after',
    blurb: 'Did the change move the process? Paste two sets of measurements and get the shift, its confidence interval and a p-value.',
    groups: [
      { fields: [
        { id: 'a', label: 'Before', kind: 'area', value: '4.82 4.91 4.77 4.88 4.95 4.80 4.86 4.90 4.79 4.84 4.93 4.87' },
        { id: 'b', label: 'After', kind: 'area', value: '4.71 4.78 4.69 4.80 4.74 4.66 4.77 4.72 4.75 4.70' }
      ] },
      { fields: [{ id: 'conf', label: 'Confidence', unit: '%', value: 95 }] }
    ],
    run: function (v) {
      var a = C.parseNumbers(v.a), b = C.parseNumbers(v.b);
      if (a.length < 3 || b.length < 3) return { error: 'Paste at least 3 measurements in each box.' };
      if (!(v.conf > 50 && v.conf < 100)) return { error: 'Confidence should be between 50 and 100 %, for example 95.' };
      var r = C.welch(a, b, v.conf / 100);
      if (!(r.se > 0)) return { error: 'Both sets have no spread, so there is nothing to test.' };
      var dp = Math.max(0, Math.min(6, 1 - Math.floor(Math.log10(r.se)))), real = r.p < 1 - v.conf / 100;
      var ratio = Math.max(r.a.sd, r.b.sd) / Math.min(r.a.sd, r.b.sd);
      return {
        status: [real ? 'The shift is real at ' + sig(v.conf, 4) + ' % confidence' : 'No clear shift at ' + sig(v.conf, 4) + ' % confidence', real ? 'good' : 'plain'],
        tiles: [
          { k: 'Shift in the mean', v: signed(r.diff, dp), key: true, s: signed(r.diff / r.a.mean * 100, 1) + ' % of the before mean' },
          { k: sig(v.conf, 4) + ' % interval', v: signed(r.lo, dp) + ' to ' + signed(r.hi, dp), s: 'where the true shift probably lies' },
          { k: 'p-value', v: r.p < 0.0001 ? 'under 0.0001' : sig(r.p, 2), s: 't = ' + fx(r.t, 2) + ', ' + fx(r.df, 1) + ' degrees of freedom' },
          { k: 'Before', v: fx(r.a.mean, dp), s: 'n = ' + r.a.n + ', std dev ' + fx(r.a.sd, dp + 1) },
          { k: 'After', v: fx(r.b.mean, dp), s: 'n = ' + r.b.n + ', std dev ' + fx(r.b.sd, dp + 1) },
          { k: 'Spread ratio', v: isFinite(ratio) ? fx(ratio, 2) : '–', s: ratio > 2 ? 'the spread changed too, look at that first' : 'spreads are similar' }
        ],
        figure: dotFigure(a, b, r),
        caption: 'Every measurement as a dot. The tick marks each mean.'
      };
    },
    notes: [
      'Welch\'s two-sample t-test, which does not assume the two sets have the same spread.',
      'It assumes independent, roughly normal measurements. If the same parts were measured before and after, a paired test is the right one and will be more sensitive.',
      'A real shift is not always a useful one. Compare the interval with what the tolerance needs.'
    ]
  });
  function dotFigure(a, b, r) {
    var all = a.concat(b), lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), pad = (hi - lo) * 0.08 || 1;
    lo -= pad; hi += pad;
    var X = function (x) { return 70 + (x - lo) / (hi - lo) * 270; };
    var row = function (data, y, name, mean, cls) {
      return '<text x="4" y="' + (y + 4) + '" class="t-ink">' + name + '</text><line x1="70" x2="340" y1="' + y + '" y2="' + y + '" class="hair"/>' +
        data.map(function (d) { return '<circle cx="' + X(d).toFixed(1) + '" cy="' + y + '" r="3.5" class="' + cls + '" opacity=".7"/>'; }).join('') +
        '<line x1="' + X(mean) + '" x2="' + X(mean) + '" y1="' + (y - 14) + '" y2="' + (y + 14) + '" class="acc" stroke-width="2"/>';
    };
    return '<svg viewBox="0 0 360 120" role="img" aria-label="Dot plot of both sets">' + row(a, 36, 'Before', r.a.mean, 'f-dim') + row(b, 80, 'After', r.b.mean, 'f-ink') +
      '<text x="70" y="114">' + sig(lo, 4) + '</text><text x="340" y="114" text-anchor="end">' + sig(hi, 4) + '</text></svg>';
  }

  /* ------------------------------------------------------------------ wire */
  var awgOptions = [10, 12, 14, 16, 18, 20, 22, 24, 26, 28].map(function (g) { return [String(g), g + ' AWG, ' + sig(Math.PI * Math.pow(C.awgDiameter(g), 2) / 4, 3) + ' mm²']; });
  TOOLS.push({
    id: 'wire', cat: 'Craft', name: 'Wire voltage drop',
    blurb: 'Voltage lost in a low-voltage DC run, for LED strips, steppers, heated beds and battery projects.',
    fields: [
      { id: 'volts', label: 'Supply', unit: 'V', value: 24 },
      { id: 'amps', label: 'Current', unit: 'A', value: 5 },
      { id: 'len', label: 'One-way length', unit: 'm', value: 3 },
      { id: 'awg', label: 'Wire', value: '18', options: awgOptions }
    ],
    run: function (v) {
      if (!(v.volts > 0 && v.amps > 0 && v.len > 0)) return { error: 'Enter the supply voltage, current and length.' };
      var area = function (g) { return Math.PI * Math.pow(C.awgDiameter(g), 2) / 4; };
      var drop = function (g) { return v.amps * C.copperResistance(area(g), 2 * v.len); };
      var d = drop(+v.awg), pct = d / v.volts * 100, best = [28, 26, 24, 22, 20, 18, 16, 14, 12, 10].filter(function (g) { return drop(g) / v.volts <= 0.03; })[0];
      return {
        status: pct <= 3 ? ['Drop is within 3 %', 'good'] : pct <= 5 ? ['Drop is between 3 and 5 %', 'warn'] : ['Drop is over 5 %, use heavier wire', 'bad'],
        tiles: [
          { k: 'Voltage drop', v: sig(d, 3), u: 'V', key: true, s: fx(pct, 1) + ' % of supply, out and back' },
          { k: 'At the load', v: sig(v.volts - d, 4), u: 'V' },
          { k: 'Heat in the wire', v: sig(d * v.amps, 3), u: 'W', s: sig(d * v.amps / (2 * v.len), 3) + ' W per metre of wire' },
          { k: 'Thinnest wire for 3 %', v: best ? best + ' AWG' : 'heavier than 10 AWG', s: best ? sig(area(best), 3) + ' mm²' : 'shorten the run or raise the voltage' }
        ]
      };
    },
    notes: [
      'Copper at 20 °C, <code>R = 0.01724 × length / area</code>, counted over both the supply and return wire.',
      'Voltage drop is not the only limit. Check the wire\'s current rating for the insulation and how it is bundled.'
    ]
  });

  /* ------------------------------------------------------------------ gambit */
  TOOLS.push({
    id: 'gambit', cat: 'Motion', name: 'Gambit move planner',
    blurb: 'Plan one chess move on the Gambit board: the path the magnet takes, what each CoreXY motor does and how long it takes.',
    fields: [
      { id: 'mv', label: 'Move', kind: 'text', value: 'g8f6', placeholder: 'e7e5' },
      { id: 'sq', label: 'Square size', unit: 'mm', value: 50 },
      { id: 'route', label: 'Route', value: 'auto', options: [['auto', 'Auto: knights follow the grid lines'], ['straight', 'Always straight'], ['grid', 'Always along grid lines']] },
      { id: 'v', label: 'Top speed', unit: 'mm/s', value: 120 },
      { id: 'a', label: 'Acceleration', unit: 'mm/s²', value: 800 },
      { id: 'spm', label: 'Steps per mm', value: 80 }
    ],
    presets: [['Knight g8f6', { mv: 'g8f6' }], ['Pawn e7e5', { mv: 'e7e5' }], ['Bishop f8b4', { mv: 'f8b4' }], ['Queen d8h4', { mv: 'd8h4' }]],
    run: function (v) {
      var m = /^\s*([a-h])([1-8])\s*[-x ]?\s*([a-h])([1-8])\s*$/i.exec(v.mv || '');
      if (!m) return { error: 'Type a move as two squares, for example g8f6 or e7-e5.' };
      if (!(v.sq > 0 && v.v > 0 && v.a > 0)) return { error: 'Enter a square size, top speed and acceleration above zero.' };
      var col = function (c) { return c.toLowerCase().charCodeAt(0) - 97; };
      var x0 = col(m[1]), y0 = +m[2] - 1, x1 = col(m[3]), y1 = +m[4] - 1, dx = x1 - x0, dy = y1 - y0;
      if (!dx && !dy) return { error: 'The two squares are the same.' };
      var knight = Math.abs(dx * dy) === 2, line = !dx || !dy || Math.abs(dx) === Math.abs(dy);
      var grid = v.route === 'grid' || (v.route === 'auto' && (knight || !line)), pts = [[x0, y0]];
      if (grid) {
        /* Step half a square onto a grid line, run along the lines, step half a square in. */
        var sx = dx ? Math.sign(dx) * 0.5 : 0.5, sy = dy ? Math.sign(dy) * 0.5 : 0.5;
        if (Math.abs(dy) >= Math.abs(dx)) { pts.push([x0 + sx, y0]); if (dx) { pts.push([x0 + sx, y1 - sy]); pts.push([x1 - sx, y1 - sy]); pts.push([x1 - sx, y1]); } else pts.push([x0 + sx, y1]); }
        else { pts.push([x0, y0 + sy]); if (dy) { pts.push([x1 - sx, y0 + sy]); pts.push([x1 - sx, y1 - sy]); pts.push([x1, y1 - sy]); } else pts.push([x1, y0 + sy]); }
      }
      pts.push([x1, y1]);
      pts = pts.filter(function (p, i) { return !i || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]; });
      /* Drop points that sit on a straight run, so the gantry does not stop mid-line. */
      pts = pts.filter(function (p, i) {
        if (!i || i === pts.length - 1) return true;
        var q = pts[i - 1], n = pts[i + 1];
        return Math.abs((p[0] - q[0]) * (n[1] - p[1]) - (p[1] - q[1]) * (n[0] - p[0])) > 1e-9;
      });
      var len = 0, time = 0, a = 0, b = 0;
      for (var i = 1; i < pts.length; i++) {
        var ex = (pts[i][0] - pts[i - 1][0]) * v.sq, ey = (pts[i][1] - pts[i - 1][1]) * v.sq, d = Math.sqrt(ex * ex + ey * ey), mix = C.coreXY(ex, ey);
        len += d; time += C.moveProfile(d, v.v, v.a).time; a += Math.abs(mix.a); b += Math.abs(mix.b);
      }
      var S = 18, ox = 108, oy = 8, P = function (p) { return (ox + (p[0] + 0.5) * S).toFixed(1) + ' ' + (oy + (7.5 - p[1]) * S).toFixed(1); };
      var fig = '<svg viewBox="0 0 360 172" role="img" aria-label="Board with the planned path"><defs><marker id="gm" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L8 4L0 8z" class="f-acc"/></marker></defs>';
      for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) if ((r + c) % 2 === 1) fig += '<rect x="' + (ox + c * S) + '" y="' + (oy + (7 - r) * S) + '" width="' + S + '" height="' + S + '" class="f-dim" opacity=".22"/>';
      fig += '<rect x="' + ox + '" y="' + oy + '" width="' + 8 * S + '" height="' + 8 * S + '" fill="none" class="dimline"/>';
      for (var k = 0; k < 8; k++) fig += '<text x="' + (ox + (k + 0.5) * S) + '" y="168" text-anchor="middle">' + 'abcdefgh'.charAt(k) + '</text><text x="' + (ox - 8) + '" y="' + (oy + (7.5 - k) * S + 4) + '" text-anchor="middle">' + (k + 1) + '</text>';
      fig += '<path d="M' + pts.map(P).join('L') + '" fill="none" class="acc" stroke-width="2" marker-end="url(#gm)"/><circle cx="' + P(pts[0]).split(' ')[0] + '" cy="' + P(pts[0]).split(' ')[1] + '" r="4" class="f-acc"/></svg>';
      var straight = Math.sqrt(dx * dx + dy * dy) * v.sq;
      return {
        status: !grid && !line ? ['Not a straight chess line, so this would cut across squares', 'warn'] : null,
        tiles: [
          { k: 'Move time', v: sig(time, 3), u: 's', key: true, s: (pts.length - 1) + (pts.length === 2 ? ' leg' : ' legs, stopping at each corner') },
          { k: 'Path length', v: sig(len, 4), u: 'mm', s: grid ? sig(len - straight, 3) + ' mm longer than a straight line' : 'straight line' },
          { k: 'Motor A', v: sig(a, 4), u: 'mm', s: num(v.spm) ? fx(Math.round(a * v.spm), 0) + ' steps of belt travel' : '' },
          { k: 'Motor B', v: sig(b, 4), u: 'mm', s: num(v.spm) ? fx(Math.round(b * v.spm), 0) + ' steps of belt travel' : '' }
        ],
        figure: fig,
        caption: (grid ? 'The piece steps onto the line between squares, runs along it and steps in. ' : 'The piece slides centre to centre. ') + 'Board drawn from White\'s side.'
      };
    },
    notes: [
      'Built from how Gambit works: the gantry slides pieces along clear lines, and knights travel the gaps between squares so they never bump a neighbour.',
      'The square size, speed, acceleration and steps per mm are placeholders. Put in the real numbers and the tool remembers them.',
      'Not modelled yet: the trip from wherever the gantry was parked, and dragging a captured piece off the board first.'
    ]
  });

  /* ================================================================== WOOD */
  var woodOptions = Object.keys(C.WOODS).map(function (k) { return [k, C.WOODS[k][0]]; });
  var lenUnit = { id: 'u', label: 'Units', value: 'in', options: [['in', 'Inches'], ['mm', 'Millimetres']] };
  /* Inches shown as a shop fraction next to the decimal. */
  var inFrac = function (inches) {
    var f = C.fraction(inches, 32), s = (f.sign < 0 ? '−' : '') + (f.whole || !f.num ? f.whole : '') + (f.num ? (f.whole ? ' ' : '') + f.num + '/' + f.den : '');
    return s + '"';
  };

  TOOLS.push({
    id: 'wood', cat: 'Wood', name: 'Wood movement',
    blurb: 'How much a panel swells and shrinks across the grain between a dry winter and a humid summer, so you can size gaps, slots and breadboard ends.',
    fields: [
      { id: 'w', label: 'Width across the grain', value: 36 }, lenUnit,
      { id: 'sp', label: 'Species', value: 'redoak', options: woodOptions },
      { id: 'cut', label: 'How it was sawn', value: 't', options: [['t', 'Flatsawn'], ['r', 'Quartersawn'], ['m', 'Mixed or unknown']] },
      { id: 'lo', label: 'Driest humidity', unit: '% RH', value: 30 },
      { id: 'hi', label: 'Dampest humidity', unit: '% RH', value: 65 },
      { id: 'temp', label: 'Room temperature', unit: '°C', value: 21 }
    ],
    run: function (v) {
      if (!(v.w > 0)) return { error: 'Enter the width of the panel across the grain.' };
      if (!(v.lo >= 5 && v.hi <= 95 && v.hi >= v.lo)) return { error: 'Enter humidity as driest then dampest, between 5 and 95 %.' };
      var wd = C.WOODS[v.sp], coef = v.cut === 't' ? wd[2] : v.cut === 'r' ? wd[1] : (wd[1] + wd[2]) / 2;
      var temp = num(v.temp) ? v.temp : 21, m0 = C.emc(v.lo, temp), m1 = C.emc(v.hi, temp), move = C.woodMove(v.w, coef, m0, m1);
      var show = function (x) { return v.u === 'in' ? fx(x, 3) + ' in' : fx(x, 2) + ' mm'; };
      var out = m0 < 6 || m1 > 14;
      return {
        status: out ? ['Outside 6 to 14 % moisture, where the straight-line rule is less exact', 'warn'] : null,
        tiles: [
          { k: 'Seasonal movement', v: show(move), key: true, wide: true, s: (v.u === 'in' ? 'about ' + inFrac(move) + ', ' : '') + fx(move / v.w * 100, 2) + ' % of the width, from driest to dampest' },
          { k: 'Moisture when driest', v: fx(m0, 1), u: '%', s: 'at ' + sig(v.lo, 3) + ' % RH' },
          { k: 'Moisture when dampest', v: fx(m1, 1), u: '%', s: 'at ' + sig(v.hi, 3) + ' % RH' },
          { k: 'Coefficient', v: fx(coef, 5), s: wd[0] + (wd[4] ? ', confirmed' : ', not yet confirmed') },
          { k: 'If quartersawn instead', v: show(C.woodMove(v.w, wd[1], m0, m1)), s: 'flatsawn: ' + show(C.woodMove(v.w, wd[2], m0, m1)) }
        ]
      };
    },
    notes: [
      'Moisture content comes from humidity through the Hailwood-Horrobin equation in the USDA Wood Handbook (chapter 4). Movement is <code>width × coefficient × change in moisture</code> with the handbook\'s dimensional change coefficients (table 13-5).',
      'Wood takes weeks to catch up with the air, and a film finish slows it further, so real movement is usually less than this figure. Treat it as the gap to allow for.',
      'Movement along the grain is about a tenth of a percent in total and is ignored. Plywood and MDF move far less than solid wood.'
    ]
  });

  TOOLS.push({
    id: 'boardfeet', cat: 'Wood', name: 'Board feet',
    blurb: 'Board feet and cost for rough lumber, with an allowance for waste.',
    fields: [
      { id: 't', label: 'Thickness', value: '1', options: [['0.75', '3/4 in'], ['1', '4/4 (1 in)'], ['1.25', '5/4'], ['1.5', '6/4'], ['2', '8/4'], ['2.5', '10/4'], ['3', '12/4'], ['4', '16/4']] },
      { id: 'w', label: 'Width', unit: 'in', value: 7.5 },
      { id: 'l', label: 'Length', unit: 'ft', value: 8 },
      { id: 'q', label: 'Boards', value: 4, step: 1 },
      { id: 'price', label: 'Price per board foot', value: 9.5, placeholder: 'optional' },
      { id: 'waste', label: 'Waste allowance', unit: '%', value: 20 }
    ],
    run: function (v) {
      if (!(v.w > 0 && v.l > 0)) return { error: 'Enter the width in inches and the length in feet.' };
      var q = num(v.q) && v.q > 0 ? v.q : 1, each = C.boardFeet(Math.max(1, +v.t), v.w, v.l), total = each * q;
      var waste = num(v.waste) ? Math.max(0, v.waste) : 0, buy = total * (1 + waste / 100);
      var tiles = [
        { k: 'Board feet', v: fx(total, 2), u: 'BF', key: true, s: fx(each, 2) + ' BF per board' },
        { k: 'To buy with waste', v: fx(buy, 1), u: 'BF', s: 'adds ' + sig(waste, 3) + ' %' },
        { k: 'Volume', v: sig(total * 2359.737 / 1e6, 3), u: 'm³', s: sig(total / 12, 3) + ' cubic feet' }
      ];
      if (num(v.price) && v.price > 0) tiles.push({ k: 'Cost', v: fx(buy * v.price, 2), key: true, s: fx(total * v.price, 2) + ' before waste' });
      return { status: +v.t < 1 ? ['Lumber under 1 in thick is billed as 1 in', 'plain'] : null, tiles: tiles };
    },
    notes: [
      '<code>board feet = thickness (in) × width (in) × length (ft) / 12</code>, using the rough (nominal) thickness. Stock thinner than one inch is counted as one inch.',
      'Allow 15 to 30 % for defects, grain matching and milling. Use more for figured or lower-grade stock.'
    ]
  });

  /* [label, E in GPa, long-term creep factor]. Low end of published values; creep factors 1 + kdef from Eurocode 5. */
  var SHEET = { ply: ['Plywood (typical)', 8.0, 1.8], mdf: ['MDF', 2.2, 3.25], pb: ['Particleboard', 2.0, 3.25] };
  var shelfOptions = woodOptions.concat(Object.keys(SHEET).map(function (k) { return [k, SHEET[k][0]]; }));
  TOOLS.push({
    id: 'shelf', cat: 'Wood', name: 'Shelf sag',
    blurb: 'Will the shelf sag? Deflection of a loaded shelf by material, with the long-term creep that books cause.',
    fields: [
      lenUnit,
      { id: 'span', label: 'Span between supports', value: 32 },
      { id: 'depth', label: 'Shelf depth', value: 10 },
      { id: 'thick', label: 'Thickness', value: 0.75 },
      { id: 'mat', label: 'Material', value: 'redoak', options: shelfOptions },
      { id: 'load', label: 'Total load', value: 60 },
      { id: 'lu', label: 'Load unit', value: 'lbf', options: [['lbf', 'lb'], ['kgf', 'kg']] },
      { id: 'ends', label: 'Ends', value: 'ss', options: [['ss', 'Resting on pins or cleats'], ['fixed', 'Glued into dados, both ends']] }
    ],
    run: function (v) {
      if (!(v.span > 0 && v.depth > 0 && v.thick > 0)) return { error: 'Enter the span, depth and thickness.' };
      if (!num(v.load)) return { error: 'Enter the load on the shelf.' };
      var k = v.u === 'in' ? 25.4 : 1, L = v.span * k, E = (C.WOODS[v.mat] ? C.WOODS[v.mat][3] : SHEET[v.mat][1]) * 1000;
      var sec = C.section('rect', v.depth * k, v.thick * k), W = C.convert(v.load, v.lu, 'N');
      var sag = C.beam('ss-udl', W, L, E, sec.I).deflection * (v.ends === 'fixed' ? 0.2 : 1), cf = C.WOODS[v.mat] ? 1.5 : SHEET[v.mat][2], creep = sag * cf;
      var limit = L / 384, first = L / 600, show = function (mm) { return v.u === 'in' ? fx(mm / 25.4, 3) + ' in' : fx(mm, 2) + ' mm'; };
      var over = Math.max(creep / limit, sag / first), tone = over <= 1 ? 'good' : sag <= first ? 'warn' : 'bad';
      var need = v.thick * Math.pow(over, 1 / 3);
      return {
        status: [tone === 'good' ? 'Stays flat to the eye' : tone === 'warn' ? 'Fine at first, visible sag over the years' : 'Visible sag from day one', tone],
        tiles: [
          { k: 'Sag when loaded', v: show(sag), key: true, s: 'span / ' + fx(L / sag, 0) },
          { k: 'Sag after years', v: show(creep), key: true, s: fx(cf, 2) + ' × the first sag, from creep' },
          { k: 'Limits used', v: show(first) + ' / ' + show(limit), s: 'new / after years: 0.02 in and 1/32 in per foot' },
          { k: 'Thickness to stay flat', v: v.u === 'in' ? fx(need, 2) + ' in' : fx(need, 1) + ' mm', s: over <= 1 ? 'you have margin' : 'or shorten the span to ' + (v.u === 'in' ? fx(v.span * Math.pow(1 / over, 1 / 3), 1) + ' in' : fx(v.span * Math.pow(1 / over, 1 / 3), 0) + ' mm') }
        ]
      };
    },
    notes: [
      'Evenly loaded beam on two supports: <code>sag = 5 W L³ / (384 E I)</code>. Stiffness values are the Wood Handbook averages for clear wood at 12 % moisture, bending with the grain along the span.',
      'Wood under a steady load keeps sagging. Solid wood uses half again, a common allowance. Sheet goods use the Eurocode 5 creep factors: 1.8 for plywood, 3.25 for MDF and particleboard, which sag far more over the years.',
      'Sag limits are the usual furniture ones: 0.02 in per foot when new and 1/32 in per foot in the long run.',
      'Published stiffness for MDF runs from 2.2 to 3.4 GPa and for particleboard from 2.0 to 3.8 GPa. The low end is used, so real shelves should do a little better.',
      'Fully fixed ends cut the sag to a fifth in theory. A real dado gives less than that, so treat the fixed result as the best case.',
      'A hardwood edging strip glued to the front adds a lot of stiffness and is not counted. Sheet goods vary by brand and grade.'
    ]
  });

  TOOLS.push({
    id: 'miter', cat: 'Wood', name: 'Miter angles',
    blurb: 'Saw settings for frames, many-sided boxes, flared sides and crown molding cut flat on the table.',
    fields: [
      { id: 'mode', label: 'Corner set by', value: 'sides', options: [['sides', 'Number of sides'], ['corner', 'Corner angle']] },
      { id: 'n', label: 'Sides', value: 4, step: 1, show: function (v) { return v.mode === 'sides'; } },
      { id: 'corner', label: 'Corner angle', unit: '°', value: 90, show: function (v) { return v.mode === 'corner'; } },
      { id: 'tilt', label: 'Lean of the sides from vertical', unit: '°', value: 15 }
    ],
    presets: [['Square box, straight sides', { mode: 'sides', n: 4, tilt: 0 }], ['Flat picture frame', { mode: 'sides', n: 4, tilt: 90 }], ['Hexagon, straight sides', { mode: 'sides', n: 6, tilt: 0 }], ['Crown 52/38', { mode: 'corner', corner: 90, tilt: 38 }], ['Crown 45/45', { mode: 'corner', corner: 90, tilt: 45 }]],
    run: function (v) {
      var corner = v.mode === 'sides' ? 180 - 360 / Math.round(v.n) : v.corner;
      if (v.mode === 'sides' && !(v.n >= 3 && v.n <= 64)) return { error: 'Enter between 3 and 64 sides.' };
      if (!(corner > 0 && corner < 180)) return { error: 'Enter a corner angle between 0 and 180°.' };
      if (!(v.tilt >= 0 && v.tilt <= 90)) return { error: 'Lean is 0° for upright sides and 90° for a frame lying flat.' };
      var r = C.compoundMiter(v.tilt, corner);
      return {
        tiles: [
          { k: 'Miter (turn the table)', v: fx(r.miter, 2) + '°', key: true },
          { k: 'Bevel (tilt the blade)', v: fx(r.bevel, 2) + '°', key: true },
          { k: 'Corner angle', v: fx(corner, 2) + '°', s: v.mode === 'sides' ? Math.round(v.n) + ' equal sides' : 'between the two walls' },
          { k: 'Joint angle on each piece', v: fx(corner / 2, 2) + '°', s: 'half the corner' }
        ]
      };
    },
    notes: [
      'For a board lying flat on the saw table: <code>miter = atan(sin(lean) / tan(corner / 2))</code> and <code>bevel = asin(cos(lean) × cos(corner / 2))</code>.',
      'Lean is measured from vertical. For crown molding it is the spring angle, the angle between the back of the molding and the wall (38° for common 52/38 crown).',
      'Half a degree of error on an eight-sided ring opens a visible gap. Cut test pieces in scrap and adjust before cutting the real stock.'
    ]
  });

  TOOLS.push({
    id: 'cutlist', cat: 'Wood', name: 'Cut list',
    blurb: 'Fit a list of part lengths into stock boards, counting the saw kerf, and see what is left of each board.',
    groups: [
      { cls: 'full', fields: [{ id: 'parts', label: 'Parts: length x quantity, one per line', kind: 'area', value: '30 x 4\n22.5 x 4\n16 x 6\n9.25 x 8', placeholder: '30 x 4' }] },
      { fields: [{ id: 'stock', label: 'Stock length', value: 96 }, { id: 'kerf', label: 'Saw kerf', value: 0.125 }] }
    ],
    run: function (v) {
      if (!(v.stock > 0)) return { error: 'Enter the stock length.' };
      var parts = [], bad = '';
      String(v.parts).split(/\n/).forEach(function (line) {
        if (!line.trim()) return;
        var m = /^\s*([\d.]+)\s*(?:[x×*,@]\s*(\d+))?\s*$/i.exec(line);
        if (!m || !(parseFloat(m[1]) > 0)) { bad = bad || line.trim(); return; }
        parts.push({ length: parseFloat(m[1]), qty: m[2] ? +m[2] : 1 });
      });
      if (bad) return { error: 'Could not read "' + bad + '". Write each line as length x quantity, for example 30 x 4.' };
      if (!parts.length) return { error: 'Add at least one part.' };
      if (parts.reduce(function (a, p) { return a + p.qty; }, 0) > 2000) return { error: 'That is more than 2000 parts. Split the job up.' };
      var kerf = num(v.kerf) ? Math.max(0, v.kerf) : 0, r = C.cutList(v.stock, kerf, parts);
      if (r.error) return { error: 'A ' + sig(r.error, 6) + ' part is longer than the stock.' };
      var floor = Math.ceil(r.total / v.stock - 1e-9), H = 20 * r.boards.length + 6;
      var fig = '<svg viewBox="0 0 360 ' + H + '" role="img" aria-label="Cutting plan">';
      var rows = '';
      r.boards.forEach(function (b, i) {
        var x = 0, y = 4 + i * 20;
        fig += '<rect x="24" y="' + y + '" width="332" height="14" fill="none" class="hair"/><text x="0" y="' + (y + 11) + '">' + (i + 1) + '</text>';
        b.cuts.forEach(function (c) {
          var wpx = c / v.stock * 332;
          fig += '<rect x="' + (24 + x + 0.5).toFixed(1) + '" y="' + (y + 0.5) + '" width="' + Math.max(0.5, wpx - 1).toFixed(1) + '" height="13" class="f-acc" opacity=".85"/>';
          x += (c + kerf) / v.stock * 332;
        });
        rows += '<tr><td>' + (i + 1) + '</td><td style="text-align:left;white-space:normal">' + b.cuts.map(function (c) { return sig(c, 6); }).join(' · ') + '</td><td>' + sig(b.left, 4) + '</td></tr>';
      });
      return {
        status: r.boards.length === floor ? ['Uses the fewest boards possible', 'good'] : null,
        tiles: [
          { k: 'Boards needed', v: r.boards.length, key: true, s: r.parts + ' parts, ' + sig(r.total, 6) + ' in total' },
          { k: 'Material used', v: fx(r.yield * 100, 0), u: '%', s: 'the rest is kerf and offcuts' },
          { k: 'Longest offcut', v: sig(Math.max.apply(null, r.boards.map(function (b) { return b.left; })), 4), s: 'same units as your parts' }
        ],
        figure: fig + '</svg>', caption: 'One bar per board. Filled blocks are parts, the gap at the end is the offcut.',
        table: '<table><thead><tr><th>Board</th><th style="text-align:left">Cuts, longest first</th><th>Left</th></tr></thead><tbody>' + rows + '</tbody></table>'
      };
    },
    notes: [
      'Works in whatever unit you type, as long as parts, stock and kerf all use the same one.',
      'Uses the first-fit-decreasing method: longest parts first, each into the first board with room. It is proven to stay within about 22 % of the best possible plan and usually matches it. When the board count equals total length divided by stock length, rounded up, the plan cannot be beaten.',
      'It does not plan around knots, grain match or snipe. Trim the ends square first and enter the usable length.'
    ]
  });

  TOOLS.push({
    id: 'fraction', cat: 'Wood', name: 'Fractions and decimals',
    blurb: 'Convert between tape-measure fractions, decimal inches and millimetres, and see how far off the nearest fraction is.',
    fields: [
      { id: 'val', label: 'Measurement', kind: 'text', value: '3 5/8', placeholder: '3 5/8, 2\' 3 1/2", 92.1' },
      { id: 'as', label: 'Read plain numbers as', value: 'in', options: [['in', 'Inches'], ['mm', 'Millimetres']] }
    ],
    run: function (v) {
      var text = String(v.val || '').trim(), mmIn = /mm$/i.test(text), plain = /^-?\d+(\.\d+)?$/.test(text), inches;
      if (mmIn || (plain && v.as === 'mm')) inches = parseFloat(text) / 25.4; else inches = C.parseInches(text);
      if (!num(inches)) return { error: 'Type something like 3 5/8, 2\' 3 1/2", 0.3125 or 92 mm.' };
      var rows = [8, 16, 32, 64].map(function (den) {
        var f = C.fraction(inches, den), s = (f.sign < 0 ? '−' : '') + (f.whole || !f.num ? f.whole : '') + (f.num ? (f.whole ? ' ' : '') + f.num + '/' + f.den : '');
        return '<tr><td>Nearest 1/' + den + '</td><td>' + s + '"</td><td>' + signed(f.error, 4) + ' in</td><td>' + signed(f.error * 25.4, 2) + ' mm</td></tr>';
      }).join('');
      var ft = Math.floor(Math.abs(inches) / 12), rest = Math.abs(inches) - ft * 12;
      return {
        tiles: [
          { k: 'Inches', v: fx(inches, 4), u: 'in', key: true, s: 'nearest 1/32: ' + inFrac(inches) },
          { k: 'Millimetres', v: fx(inches * 25.4, 2), u: 'mm', key: true },
          { k: 'Feet and inches', v: (inches < 0 ? '−' : '') + ft + '\' ' + inFrac(rest), s: fx(inches / 12, 4) + ' ft' }
        ],
        table: '<table><thead><tr><th>Rounded to</th><th>Fraction</th><th>Error</th><th>Error</th></tr></thead><tbody>' + rows + '</tbody></table>'
      };
    },
    notes: ['Exact conversion at 25.4 mm per inch. Error is the rounded fraction minus what you typed, so a plus sign means the fraction is slightly long.']
  });

  /* ================================================================== LASER */
  TOOLS.push({
    id: 'kerf', cat: 'Laser', name: 'Kerf and slot fit',
    blurb: 'Measure your laser\'s kerf from one test cut, then get the size to draw so slots and tabs come out right.',
    groups: [
      { fields: [
        { id: 'drawn', label: 'Square as drawn', unit: 'mm', value: 20 },
        { id: 'part', label: 'Cut-out piece measures', unit: 'mm', value: 19.86 },
        { id: 'hole', label: 'Hole it left measures', unit: 'mm', value: 20.15, placeholder: 'optional' }
      ] },
      { fields: [
        { id: 't', label: 'Sheet thickness, measured', unit: 'mm', value: 3.05 },
        { id: 'fit', label: 'Fit wanted', value: '0.05', options: [['-0.1', 'Loose, slides freely (+0.10)'], ['0', 'Size for size'], ['0.05', 'Snug press, plywood (−0.05)'], ['0.1', 'Tight press, plywood or MDF (−0.10)']] },
        { id: 'want', label: 'Part size wanted', unit: 'mm', value: 50 }
      ] }
    ],
    run: function (v) {
      if (!(v.drawn > 0) || !num(v.part)) return { error: 'Enter the size you drew and what the cut piece measures.' };
      var kPart = v.drawn - v.part, kerf = num(v.hole) ? (v.hole - v.part) / 2 : kPart;
      if (!(kerf > 0 && kerf < 2)) return { error: 'That gives a kerf of ' + fx(kerf, 2) + ' mm, which is not believable. Check the measurements.' };
      var disagree = num(v.hole) && Math.abs(kPart - (v.hole - v.drawn)) > 0.06;
      var tiles = [
        { k: 'Kerf', v: fx(kerf, 3), u: 'mm', key: true, s: 'offset the path by ' + fx(kerf / 2, 3) + ' mm' },
        { k: 'From the piece alone', v: fx(kPart, 3), u: 'mm', s: num(v.hole) ? 'from the hole alone: ' + fx(v.hole - v.drawn, 3) + ' mm' : 'measure the hole too for a cross-check' }
      ];
      if (v.t > 0) {
        var tight = +v.fit, slot = v.t - kerf - tight;
        tiles.push({ k: 'Draw slots', v: fx(slot, 2), u: 'mm wide', key: true, s: 'cuts to ' + fx(slot + kerf, 2) + ' mm for a ' + fx(v.t, 2) + ' mm sheet' });
        tiles.push({ k: 'Draw tabs', v: '+' + fx(kerf, 2), u: 'mm wider', s: 'than the width you want. Tab length needs no change, draw it ' + fx(v.t, 2) + ' mm to finish flush.' });
      }
      if (v.want > 0) tiles.push({ k: 'For a ' + sig(v.want, 5) + ' mm part', v: 'draw ' + fx(v.want + kerf, 2), u: 'mm', s: 'and draw ' + fx(v.want - kerf, 2) + ' mm for a ' + sig(v.want, 5) + ' mm hole' });
      return { save: { label: 'Save this kerf to My shop', kind: 'sheet', set: v.t > 0 ? { t: v.t, kerf: +kerf.toFixed(3) } : { kerf: +kerf.toFixed(3) } }, status: disagree ? ['Piece and hole disagree by more than 0.06 mm. The edge is probably tapered, measure both faces.', 'warn'] : null, tiles: tiles };
    },
    notes: [
      'The beam removes a strip of material, so a cut-out piece comes out one kerf smaller than drawn and the hole one kerf larger. <code>kerf = (hole − piece) / 2</code>.',
      'Kerf changes with material, thickness, power, speed, focus and the number of passes. I found no published kerf figure for the xTool D1 Pro 10 W, so the example numbers here are placeholders. Measure your own for each material and write it on the offcut.',
      'The D1 Pro\'s spot is not round (0.08 × 0.06 mm), so kerf can differ between cuts running along X and along Y. Measure the test square in both directions, and if they differ, use the larger value for slots.',
      'A blue diode laser passes straight through clear and blue acrylic. It cuts opaque acrylic, with black working best.',
      'Plywood crushes a little, so press fits can be 0.05 to 0.1 mm tight. Acrylic does not give and cracks: use size for size or looser.',
      'Sheet thickness varies by a few tenths between batches. Measure the actual sheet with calipers every time.'
    ]
  });

  /* Josh's laser: xTool D1 Pro 10 W diode. Bed taken as the smaller of the two published sizes. */
  var BED = [430, 390], LASER_MAX_SPEED = 400;
  var svgDoc = function (w, h, body) {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + fx(w, 2) + 'mm" height="' + fx(h, 2) + 'mm" viewBox="0 0 ' + +w.toFixed(3) + ' ' + +h.toFixed(3) + '">\n' + body + '</svg>\n';
  };
  var cutPath = function (pts, dx, dy) {
    return '<path d="M' + pts.map(function (p) { return +(p[0] + dx).toFixed(3) + ' ' + +(p[1] + dy).toFixed(3); }).join('L') + 'Z" fill="none" stroke="#ff0000" stroke-width="0.1"/>\n';
  };
  /* Inline preview of a generated drawing, restyled for the dark page. */
  var preview = function (svg, w, h) {
    return svg.replace(/^<svg[^>]*>/, '<svg viewBox="-2 -2 ' + (w + 4) + ' ' + (h + 4) + '" role="img" aria-label="Preview of the drawing">')
      .replace(/stroke="#ff0000" stroke-width="0.1"/g, 'class="acc" stroke-width="' + Math.max(0.3, w / 500).toFixed(2) + '"')
      .replace(/fill="#0000ff"/g, 'class="f-dim" style="font-size:' + '3px"');
  };

  TOOLS.push({
    id: 'coupon', cat: 'Laser', name: 'Fit test comb',
    blurb: 'Generates a small test comb with slots in steps around your sheet thickness. Cut it once per material and read the best fit straight off the labels.',
    fields: [
      { id: 't', label: 'Sheet thickness, measured', unit: 'mm', value: 3.0 },
      { id: 'step', label: 'Step between slots', unit: 'mm', value: 0.05 },
      { id: 'n', label: 'Slots', value: 7, step: 1 },
      { id: 'start', label: 'Narrowest slot, below thickness by', unit: 'mm', value: 0.3 }
    ],
    run: function (v) {
      var n = Math.round(v.n);
      if (!(v.t > 0.5 && v.t <= 20)) return { error: 'Enter a sheet thickness between 0.5 and 20 mm.' };
      if (!(n >= 3 && n <= 15) || !(v.step > 0)) return { error: 'Use 3 to 15 slots and a step above zero.' };
      var depth = Math.max(8, v.t * 3), gap = Math.max(7, v.t * 2.2), margin = 8, widths = [], x = margin, pts = [[0, 0]], labels = '';
      for (var i = 0; i < n; i++) widths.push(v.t - (num(v.start) ? v.start : 0.3) + i * v.step);
      widths.forEach(function (w) {
        pts.push([x, 0], [x, depth], [x + w, depth], [x + w, 0]);
        labels += '<text x="' + +(x + w / 2).toFixed(2) + '" y="' + +(depth + 5).toFixed(2) + '" font-size="2.6" font-family="sans-serif" text-anchor="middle" fill="#0000ff">' + w.toFixed(2) + '</text>\n';
        x += w + gap;
      });
      var W = x - gap + margin, H = depth + 16;
      pts.push([W, 0], [W, H], [0, H]);
      var tab = '<rect x="' + +(W + 4).toFixed(2) + '" y="0" width="20" height="20" fill="none" stroke="#ff0000" stroke-width="0.1"/>\n';
      var svg = svgDoc(W + 24, Math.max(H, 20), cutPath(pts, 0, 0) + labels + tab);
      return {
        tiles: [
          { k: 'Slots', v: fx(widths[0], 2) + ' to ' + fx(widths[n - 1], 2), u: 'mm', key: true, wide: true, s: n + ' slots as drawn, in ' + sig(v.step, 3) + ' mm steps. Each cuts wider than its label by your kerf.' },
          { k: 'Drawing size', v: fx(W + 24, 0) + ' × ' + fx(Math.max(H, 20), 0), u: 'mm' },
          { k: 'Also in the file', v: '20 mm square', s: 'measure it for the Kerf and slot fit tool' }
        ],
        figure: preview(svg, W + 24, Math.max(H, 20)),
        caption: 'Red lines cut, blue numbers engrave. The square beside the comb is the 20 mm kerf test piece.',
        copy: { label: 'Copy SVG', file: 'comb.svg', text: svg }
      };
    },
    notes: [
      'Push an offcut of the same sheet into each slot. The label on the slot that grips the way you want is the width to draw from then on, with no kerf sums needed.',
      'Paste the copied SVG into a text file saved as comb.svg, or straight into Inkscape or LightBurn. Sizes are in millimetres. Check the 20 mm square measures 20 after import, because some programs rescale SVG.',
      'Results only hold for the same sheet, power, speed and focus. Cut a new comb when any of them changes.'
    ]
  });

  TOOLS.push({
    id: 'box', cat: 'Laser', name: 'Finger joint box',
    blurb: 'Draws the panels of a finger-jointed box from its outside size, sheet thickness and kerf, ready to cut.',
    fields: [
      { id: 'w', label: 'Width, outside', unit: 'mm', value: 120 },
      { id: 'd', label: 'Depth, outside', unit: 'mm', value: 80 },
      { id: 'h', label: 'Height, outside', unit: 'mm', value: 60 },
      { id: 't', label: 'Sheet thickness, measured', unit: 'mm', value: 3 },
      { id: 'finger', label: 'Finger width, about', unit: 'mm', value: 10 },
      { id: 'kerf', label: 'Kerf', unit: 'mm', value: 0.15 },
      { id: 'lid', label: 'Top', value: 'open', options: [['open', 'Open top'], ['lid', 'Closed, with a top panel']] }
    ],
    run: function (v) {
      if (!(v.w > 0 && v.d > 0 && v.h > 0 && v.t > 0)) return { error: 'Enter the outside size and the sheet thickness.' };
      if (!(v.finger > 0)) return { error: 'Enter a finger width.' };
      if (Math.min(v.w, v.d, v.h) < v.t * 4) return { error: 'Every side must be at least four times the sheet thickness.' };
      if (Math.max(v.w, v.d, v.h) > 1500) return { error: 'Keep each side under 1500 mm.' };
      var kerf = num(v.kerf) ? Math.max(0, v.kerf) : 0, lid = v.lid === 'lid', b = C.boxPanels(v.w, v.d, v.h, v.t, v.finger, lid);
      if (Math.min(b.fingers.w, b.fingers.d, b.fingers.h) <= v.t) return { error: 'The fingers would be narrower than the sheet is thick. Make the box bigger or the sheet thinner.' };
      var gap = 4, x = gap, y = gap, rowH = 0, body = '', W = 0;
      b.panels.forEach(function (p) {
        if (x > gap && x + p.w + gap > BED[0]) { x = gap; y += rowH + gap; rowH = 0; } /* wrap rows to the bed width */
        body += cutPath(C.offsetRectilinear(p.pts, kerf / 2), x, y) +
          '<text x="' + +(x + p.w / 2).toFixed(2) + '" y="' + +(y + p.h / 2 + 1.5).toFixed(2) + '" font-size="4" font-family="sans-serif" text-anchor="middle" fill="#0000ff">' + p.name + '</text>\n';
        x += p.w + gap; rowH = Math.max(rowH, p.h); W = Math.max(W, x);
      });
      var H = y + rowH + gap, svg = svgDoc(W, H, body);
      var area = b.panels.reduce(function (a, p) { return a + C.polygonArea(p.pts); }, 0);
      return {
        status: W > BED[0] || H > BED[1] ? ['Layout is ' + fx(W, 0) + ' × ' + fx(H, 0) + ' mm, larger than the ' + BED[0] + ' × ' + BED[1] + ' mm bed. Cut it as two jobs.', 'warn'] : ['Fits the ' + BED[0] + ' × ' + BED[1] + ' mm bed in one job', 'good'],
        tiles: [
          { k: 'Inside size', v: fx(v.w - 2 * v.t, 1) + ' × ' + fx(v.d - 2 * v.t, 1) + ' × ' + fx(v.h - (lid ? 2 : 1) * v.t, 1), u: 'mm', key: true, wide: true, s: b.panels.length + ' panels. Fingers ' + fx(b.fingers.w, 1) + ', ' + fx(b.fingers.d, 1) + ' and ' + fx(b.fingers.h, 1) + ' mm along width, depth and height.' },
          { k: 'Sheet needed', v: fx(W, 0) + ' × ' + fx(H, 0), u: 'mm', s: 'as laid out, 4 mm between panels' },
          { k: 'Material in the box', v: sig(area / 100, 4), u: 'cm²', s: 'kerf offset ' + fx(kerf / 2, 3) + ' mm per edge' }
        ],
        figure: preview(svg, W, H).replace(/font-size:3px/g, 'font-size:' + Math.max(4, W / 60).toFixed(1) + 'px'),
        caption: 'Red lines cut, blue names engrave (delete them if you do not want them). Outlines are already grown by half the kerf.',
        copy: { label: 'Copy SVG', file: 'box.svg', text: svg }
      };
    },
    notes: [
      'Each edge is split into an odd number of equal fingers close to the width you ask for. Front and back keep the corners, the sides fit between them, and the bottom sits inside all four walls.',
      'Kerf is compensated by growing every outline by half the kerf, so tabs come out at full size and slots at full size. Set kerf slightly high for a tighter press fit, or to 0 to see the nominal geometry.',
      'The geometry is tested by assembling the panels in software and checking that every point of the shell is filled by exactly one panel. The fit on your machine still depends on your measured kerf and sheet thickness, so cut the Fit test comb first.',
      'Paste the copied SVG into a file saved as box.svg, or into Inkscape or LightBurn, and confirm one panel measures right after import.'
    ]
  });

  TOOLS.push({
    id: 'engrave', cat: 'Laser', name: 'Laser time and energy',
    blurb: 'Estimate how long an engraving takes on the D1 Pro, and carry a known-good power and speed setting across to a new speed.',
    groups: [
      { fields: [
        { id: 'w', label: 'Engraving width', unit: 'mm', value: 120 },
        { id: 'h', label: 'Engraving height', unit: 'mm', value: 80 },
        { id: 'speed', label: 'Scan speed', unit: 'mm/s', value: 150 },
        { id: 'lpi', label: 'Line spacing', value: '0.1', options: [['0.2', '0.20 mm (127 lines per inch)'], ['0.1', '0.10 mm (254 lines per inch)'], ['0.08', '0.08 mm (318 lines per inch)'], ['0.05', '0.05 mm (508 lines per inch)']] },
        { id: 'over', label: 'Overscan each side', unit: 'mm', value: 5 }
      ] },
      { fields: [
        { id: 'p1', label: 'Known good power', unit: '%', value: 100 },
        { id: 'v1', label: 'At speed', unit: 'mm/s', value: 4 },
        { id: 'v2', label: 'New speed', unit: 'mm/s', value: 3 }
      ] }
    ],
    run: function (v) {
      var tiles = [];
      if (v.w > 0 && v.h > 0 && v.speed > 0) {
        var lines = Math.ceil(v.h / +v.lpi), over = num(v.over) ? Math.max(0, v.over) : 0, secs = lines * (v.w + 2 * over) / v.speed;
        var hms = secs >= 3600 ? Math.floor(secs / 3600) + ' h ' + Math.round(secs % 3600 / 60) + ' min' : secs >= 60 ? Math.floor(secs / 60) + ' min ' + Math.round(secs % 60) + ' s' : fx(secs, 0) + ' s';
        tiles.push({ k: 'Engraving time', v: hms, key: true, wide: true, s: lines + ' passes of ' + sig(v.w + 2 * over, 4) + ' mm. Real jobs run 10 to 30 % longer for the turn-around at each end.' });
      }
      var status = null;
      if (v.speed > LASER_MAX_SPEED) status = ['The D1 Pro tops out at ' + LASER_MAX_SPEED + ' mm/s', 'warn'];
      if (v.p1 > 0 && v.v1 > 0) {
        var e = v.p1 / 100 * 10 / v.v1;
        tiles.push({ k: 'Line energy', v: sig(e, 3), u: 'J/mm', s: sig(v.p1, 4) + ' % of 10 W at ' + sig(v.v1, 4) + ' mm/s' });
        if (v.v2 > 0) {
          var p2 = v.p1 * v.v2 / v.v1;
          tiles.push({ k: 'Power at ' + sig(v.v2, 4) + ' mm/s', v: sig(Math.min(p2, 100), 3), u: '%', key: true, s: p2 > 100 ? 'would need ' + sig(p2, 3) + ' %. Slow to ' + sig(v.v1 * 100 / v.p1, 3) + ' mm/s or add a pass.' : 'for the same energy per millimetre' });
          if (p2 > 100 && !status) status = ['Not enough power at that speed', 'warn'];
        }
      }
      return tiles.length ? { status: status, tiles: tiles } : { error: 'Enter an engraving size and speed, or a known power and speed.' };
    },
    notes: [
      '<code>time = lines × (width + overscan) / speed</code> and <code>line energy = power / speed</code>.',
      'Set up for the xTool D1 Pro 10 W: 10 W of optical output and a top speed of 400 mm/s.',
      'Equal line energy is a starting point, not a guarantee. A fast pass at high power chars less than a slow pass at low power with the same energy. Run a power and speed test grid on an offcut.',
      'Published cut settings for 3 mm basswood plywood on this machine disagree: 100 % power at 3 to 5 mm/s, in one to three passes. Start from xTool\'s own figure of 3 mm/s, 100 %, 2 passes, and test on scrap.'
    ]
  });

  /* ------------------------------------------------------------------ gage R&R */
  TOOLS.push({
    id: 'grr', cat: 'Quality', name: 'Gage R&R',
    blurb: 'Is the gauge good enough? Splits the variation in a measurement study into repeatability, reproducibility and real part-to-part difference.',
    groups: [
      { cls: 'full', fields: [{ id: 'data', label: 'One line per trial, one number per part', kind: 'area', value: '0.29 -0.56 1.34 0.47 -0.80 0.02 0.59 -0.31 2.26 -1.36\n0.41 -0.68 1.17 0.50 -0.92 -0.11 0.75 -0.20 1.99 -1.25\n0.64 -0.58 1.27 0.64 -0.84 -0.21 0.66 -0.17 2.01 -1.31\n0.08 -0.47 1.19 0.01 -0.56 -0.20 0.47 -0.63 1.80 -1.68\n0.25 -1.22 0.94 1.03 -1.20 0.22 0.55 0.08 2.12 -1.62\n0.07 -0.68 1.34 0.20 -1.28 0.06 0.83 -0.34 2.19 -1.50\n0.04 -1.38 0.88 0.14 -1.46 -0.29 0.02 -0.46 1.77 -1.49\n-0.11 -1.13 1.09 0.20 -1.07 -0.67 0.01 -0.56 1.45 -1.77\n-0.15 -0.96 0.67 0.11 -1.45 -0.49 0.21 -0.49 1.87 -2.16', placeholder: 'All trials of appraiser A, then B, then C' }] },
      { fields: [
        { id: 'm', label: 'Appraisers', value: '3', options: [['2', '2'], ['3', '3']] },
        { id: 'r', label: 'Trials each', value: '3', options: [['2', '2'], ['3', '3']] },
        { id: 'tol', label: 'Tolerance width', value: '', placeholder: 'optional' }
      ] }
    ],
    run: function (v) {
      var m = +v.m, r = +v.r, lines = String(v.data).split(/\n/).filter(function (l) { return l.trim(); }).map(C.parseNumbers);
      if (lines.length !== m * r) return { error: 'Expected ' + m * r + ' lines (' + m + ' appraisers × ' + r + ' trials) but found ' + lines.length + '.' };
      var n = lines[0].length;
      if (lines.some(function (l) { return l.length !== n; })) return { error: 'Every line needs the same number of parts.' };
      if (n < 2 || n > 10) return { error: 'Use between 2 and 10 parts. Ten is the usual study.' };
      var rows = [];
      for (var a = 0; a < m; a++) rows.push(lines.slice(a * r, a * r + r));
      var g = C.gageRR(rows);
      if (!(g.grr > 0)) return { error: 'The gauge shows no variation at all. It probably cannot resolve differences this small.' };
      var pct = g.grr / g.tv * 100, tone = pct < 10 ? 'good' : pct <= 30 ? 'warn' : 'bad', share = function (x) { return fx(x / g.tv * 100, 1) + ' % of total'; };
      var tiles = [
        { k: 'Gage R&R', v: fx(pct, 1), u: '%', key: true, s: 'of total variation' },
        { k: 'Distinct categories', v: g.ndc, key: true, s: g.ndc >= 5 ? '5 or more is what you want' : 'below 5, the gauge cannot sort these parts' },
        { k: 'Repeatability', v: sig(g.ev, 4), s: share(g.ev) + ', same person, same part' },
        { k: 'Reproducibility', v: sig(g.av, 4), s: share(g.av) + ', between people' },
        { k: 'Part to part', v: sig(g.pv, 4), s: share(g.pv) },
        { k: 'Total variation', v: sig(g.tv, 4) }
      ];
      if (v.tol > 0) tiles.push({ k: 'Share of tolerance', v: fx(600 * g.grr / v.tol, 1), u: '%', s: '6 × gage R&R over the tolerance width' });
      return {
        status: [pct < 10 ? 'Acceptable, under 10 %' : pct <= 30 ? 'Marginal, 10 to 30 %' : 'Not acceptable, over 30 %', tone],
        tiles: tiles,
        table: '<table><thead><tr><th>Appraiser</th><th>Average</th></tr></thead><tbody>' + g.means.map(function (x, i) { return '<tr><td>' + 'ABC'.charAt(i) + '</td><td>' + sig(x, 4) + '</td></tr>'; }).join('') + '</tbody></table>'
      };
    },
    notes: [
      'Average and range method from the AIAG measurement systems manual. The percentages are of standard deviations, so they do not add up to 100.',
      'The parts must span the real spread of the process. Ten nearly identical parts make any gauge look bad, and hand-picked extremes make any gauge look good.',
      'This method cannot separate out an appraiser-by-part interaction. If one person reads some parts differently from the others, use an ANOVA study.',
      'Measure the parts in random order, without the appraisers seeing earlier readings.'
    ]
  });

  /* ------------------------------------------------------------------ o-ring */
  var GLAND = { radial: ['Static, radial', 15, 30], face: ['Static, face', 20, 30], dyn: ['Reciprocating', 10, 20] };
  TOOLS.push({
    id: 'oring', cat: 'Design', name: 'O-ring gland',
    blurb: 'Check a groove against the usual limits for squeeze, gland fill and stretch before you cut it.',
    fields: [
      { id: 'type', label: 'Seal type', value: 'radial', options: Object.keys(GLAND).map(function (k) { return [k, GLAND[k][0]]; }) },
      { id: 'cs', label: 'O-ring cross-section', unit: 'mm', value: 3.53 },
      { id: 'id', label: 'O-ring inside diameter', unit: 'mm', value: 47.22 },
      { id: 'seat', label: 'Diameter it sits on', unit: 'mm', value: 48 },
      { id: 'depth', label: 'Gland depth, with clearance', unit: 'mm', value: 2.8 },
      { id: 'width', label: 'Groove width', unit: 'mm', value: 4.8 }
    ],
    run: function (v) {
      if (!(v.cs > 0 && v.id > 0 && v.seat > 0 && v.depth > 0 && v.width > 0)) return { error: 'Enter all five sizes.' };
      if (v.depth >= v.cs) return { error: 'The gland is deeper than the O-ring is thick, so it would not seal.' };
      var g = GLAND[v.type], r = C.oring(v.cs, v.id, v.seat, v.depth, v.width), sq = r.squeeze * 100, fill = r.fill * 100, st = r.stretch * 100, bad = [];
      if (sq < g[1]) bad.push('squeeze is low'); if (sq > g[2]) bad.push('squeeze is high');
      if (fill > 85) bad.push('groove is too full'); if (fill < 60) bad.push('groove is roomy');
      if (st > 5) bad.push('ring is overstretched'); if (st < 0) bad.push('ring is loose on its seat');
      var text = bad.join(', ');
      return {
        status: bad.length ? [text.charAt(0).toUpperCase() + text.slice(1), fill > 85 || st > 5 || sq < g[1] ? 'bad' : 'warn'] : ['Within the usual limits', 'good'],
        tiles: [
          { k: 'Squeeze', v: fx(sq, 1), u: '%', key: true, s: 'aim for ' + g[1] + ' to ' + g[2] + ' %' },
          { k: 'Gland fill', v: fx(fill, 1), u: '%', key: true, s: 'aim for 60 to 85 %, best near 75 %' },
          { k: 'Stretch', v: fx(st, 1), u: '%', s: 'keep between 0 and 5 %' },
          { k: 'Section once stretched', v: fx(r.cs, 3), u: 'mm' },
          { k: 'Depth range', v: fx(r.cs * (1 - g[2] / 100), 2) + ' to ' + fx(r.cs * (1 - g[1] / 100), 2), u: 'mm', s: 'for the squeeze range above' },
          { k: 'Narrowest groove', v: fx(Math.PI * r.cs * r.cs / 4 / (0.85 * v.depth), 2), u: 'mm', s: 'at 85 % fill' }
        ]
      };
    },
    notes: [
      'Gland depth is the full gap the ring is squeezed into: groove depth plus the clearance between the parts.',
      'The limits are general guidance: fill and stretch follow the Parker O-ring handbook, squeeze ranges come from several gland design guides. Use the seal maker\'s chart for the final groove.',
      'Run it twice, once with every tolerance at its tightest and once at its loosest. The nominal case alone hides both leaks and over-filled grooves.',
      'Not covered: rubber swelling in fluid, heat, and extrusion at high pressure.'
    ]
  });

  /* ------------------------------------------------------------------ hardness */
  TOOLS.push({
    id: 'hardness', cat: 'Shop', name: 'Hardness conversion',
    blurb: 'Rockwell C, Vickers and Brinell for steel, with a rough tensile strength.',
    fields: [
      { id: 'val', label: 'Reading', value: 40 },
      { id: 'scale', label: 'Scale', value: '0', options: [['0', 'Rockwell C (HRC)'], ['1', 'Vickers (HV)'], ['2', 'Brinell (HBW)']] }
    ],
    run: function (v) {
      var t = C.HARDNESS, s = +v.scale, r = C.hardness(v.val, s);
      if (!r) return { error: 'The table covers ' + t[0][s] + ' to ' + t[t.length - 1][s] + ' on this scale.' };
      var rows = t.filter(function (x) { return x[0] % 5 === 0; }).map(function (x) { return '<tr><td>' + x[0] + '</td><td>' + x[1] + '</td><td>' + x[2] + '</td></tr>'; }).join('');
      var tiles = [
        { k: 'Rockwell C', v: fx(r[0], 1), u: 'HRC', key: s !== 0 },
        { k: 'Vickers', v: fx(r[1], 0), u: 'HV', key: s !== 1 },
        { k: 'Brinell', v: fx(r[2], 0), u: 'HBW', key: s !== 2 }
      ];
      tiles.push(r[2] <= 400 ? { k: 'Tensile strength, roughly', v: sig(3.45 * r[2], 2), u: 'MPa', s: '3.45 × Brinell, within about 10 %' } : { k: 'Tensile strength', v: '–', s: 'the rule of thumb stops at 400 HBW' });
      return { tiles: tiles, table: '<table><thead><tr><th>HRC</th><th>HV</th><th>HBW</th></tr></thead><tbody>' + rows + '</tbody></table>' };
    },
    notes: [
      'For carbon, alloy and tool steels only (the non-austenitic table in ASTM E140). Do not use it for stainless 304, aluminium, brass or cast iron.',
      'A conversion is an estimate. Quote the reading you actually took, with the converted figure in brackets.',
      'Case-hardened and thin parts convert badly, because the scales press to different depths.'
    ]
  });

  /* ------------------------------------------------------------------ sheet layout */
  TOOLS.push({
    id: 'sheet', cat: 'Wood', name: 'Sheet layout',
    blurb: 'Lay rectangular parts out on plywood or laser sheet, counting the kerf, using cuts a table saw can make.',
    groups: [
      { cls: 'full', fields: [{ id: 'parts', label: 'Parts: width x height x quantity, one per line', kind: 'area', value: '600 x 400 x 4\n700 x 300 x 5\n380 x 280 x 6\n900 x 120 x 4', placeholder: '600 x 400 x 4' }] },
      { fields: [
        { id: 'w', label: 'Sheet width', value: 2440 }, { id: 'h', label: 'Sheet height', value: 1220 }, { id: 'kerf', label: 'Kerf', value: 3 },
        { id: 'rot', label: 'Turning parts', value: 'yes', options: [['yes', 'Allowed'], ['no', 'Keep grain direction']] }
      ] }
    ],
    presets: [['Plywood 2440 × 1220', { w: 2440, h: 1220, kerf: 3 }], ['Plywood 96 × 48 in', { w: 96, h: 48, kerf: 0.125, parts: '24 x 16 x 4\n28 x 12 x 5\n15 x 11 x 6' }], ['xTool D1 Pro bed', { w: 430, h: 390, kerf: 0.15, parts: '120 x 60 x 4\n80 x 60 x 4\n120 x 80 x 2' }]],
    run: function (v) {
      if (!(v.w > 0 && v.h > 0)) return { error: 'Enter the sheet size.' };
      var parts = [], bad = '', total = 0;
      String(v.parts).split(/\n/).forEach(function (line) {
        if (!line.trim()) return;
        var m = /^\s*([\d.]+)\s*[x×*,]\s*([\d.]+)\s*(?:[x×*,@]\s*(\d+))?\s*$/i.exec(line);
        if (!m || !(parseFloat(m[1]) > 0 && parseFloat(m[2]) > 0)) { bad = bad || line.trim(); return; }
        var qty = m[3] ? +m[3] : 1; total += qty;
        parts.push({ w: parseFloat(m[1]), h: parseFloat(m[2]), qty: qty, name: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.charAt(parts.length % 26) });
      });
      if (bad) return { error: 'Could not read "' + bad + '". Write each line as width x height x quantity, for example 600 x 400 x 4.' };
      if (!total) return { error: 'Add at least one part.' };
      if (total > 400) return { error: 'That is more than 400 parts. Split the job up.' };
      var r = C.sheetLayout(v.w, v.h, num(v.kerf) ? Math.max(0, v.kerf) : 0, parts, v.rot === 'yes');
      if (r.error) return { error: 'A ' + sig(r.error.w, 6) + ' × ' + sig(r.error.h, 6) + ' part does not fit on the sheet' + (v.rot === 'yes' ? '.' : ' without turning it.') };
      var N = r.sheets.length, floor = Math.ceil(r.area / (v.w * v.h) - 1e-9), show = Math.min(N, 6), s = 340 / v.w, sh = v.h * s, tot = show * (sh + 20);
      var fig = '<svg viewBox="0 0 360 ' + tot.toFixed(1) + '" role="img" aria-label="Sheet layout">';
      r.sheets.slice(0, show).forEach(function (sheet, i) {
        var oy = i * (sh + 20) + 14;
        fig += '<text x="10" y="' + (oy - 3).toFixed(1) + '">Sheet ' + (i + 1) + '</text><rect x="10" y="' + oy.toFixed(1) + '" width="340" height="' + sh.toFixed(1) + '" fill="none" class="dimline"/>';
        sheet.forEach(function (p) {
          fig += '<rect x="' + (10 + p.x * s).toFixed(1) + '" y="' + (oy + p.y * s).toFixed(1) + '" width="' + (p.w * s).toFixed(1) + '" height="' + (p.h * s).toFixed(1) + '" class="f-dim ink" opacity=".45"/>';
          if (p.w * s > 12 && p.h * s > 12) fig += '<text x="' + (10 + (p.x + p.w / 2) * s).toFixed(1) + '" y="' + (oy + (p.y + p.h / 2) * s + 4).toFixed(1) + '" text-anchor="middle" class="t-ink">' + p.name + '</text>';
        });
      });
      return {
        status: N === floor ? ['Uses the fewest sheets possible', 'good'] : null,
        tiles: [
          { k: 'Sheets', v: N, key: true, s: r.count + ' parts' + (N > floor ? ', at least ' + floor + ' by area alone' : '') },
          { k: 'Sheet used', v: fx(r.area / (N * v.w * v.h) * 100, 0), u: '%', s: 'the rest is kerf and offcuts' }
        ],
        figure: fig + '</svg>',
        caption: parts.map(function (p) { return p.name + ' = ' + sig(p.w, 6) + ' × ' + sig(p.h, 6); }).join(', ') + (N > show ? '. First ' + show + ' sheets shown.' : '.')
      };
    },
    notes: [
      'Use one unit throughout. Every cut runs edge to edge, so the plan works on a table or track saw as well as a laser.',
      'It tries eight packing orders and keeps the best. That is a good plan, not a proven best one, unless the status line says it uses the fewest sheets possible.',
      'It does not allow for damaged factory edges. Take 10 mm off the sheet size if you trim them.'
    ]
  });

  /* ------------------------------------------------------------------ living hinge */
  TOOLS.push({
    id: 'hinge', cat: 'Laser', name: 'Living hinge',
    blurb: 'Draws a pattern of staggered slits that lets flat sheet bend round a corner, sized from the bend angle and your kerf.',
    fields: [
      { id: 't', label: 'Sheet thickness, measured', unit: 'mm', value: 3 },
      { id: 'link', label: 'Strip between cuts', unit: 'mm', value: 3 },
      { id: 'kerf', label: 'Kerf', unit: 'mm', value: 0.15 },
      { id: 'ang', label: 'Bend angle', unit: '°', value: 90 },
      { id: 'h', label: 'Hinge height, along the bend', unit: 'mm', value: 80 },
      { id: 'slit', label: 'Slit length, about', unit: 'mm', value: 30 },
      { id: 'gap', label: 'Bridge between slits', unit: 'mm', value: 3 }
    ],
    run: function (v) {
      if (!(v.t > 0 && v.link > 0 && v.kerf > 0 && v.h > 0 && v.slit > 0 && v.gap > 0)) return { error: 'Enter every size, all above zero.' };
      if (!(v.ang > 0 && v.ang <= 180)) return { error: 'Enter a bend angle up to 180°.' };
      if (v.kerf >= v.link) return { error: 'The strip between cuts must be wider than the kerf.' };
      if (v.h < v.gap * 4) return { error: 'The hinge must be at least four bridges high.' };
      var n = C.hingeLinks(v.t, v.link, v.kerf, v.ang);
      if (!num(n)) return { error: 'This would need more than 2000 strips. Use a wider kerf or a smaller angle.' };
      if (n > 400) return { error: 'This needs ' + n + ' strips. Use a wider kerf, a thinner sheet or a smaller angle.' };
      var pitch = v.link, W = n * pitch, R = W / (v.ang * Math.PI / 180), rows = Math.max(1, Math.round((v.h - v.gap) / (v.slit + v.gap))), L = (v.h - v.gap * (rows + 1)) / rows, body = '', cuts = 0, len = 0;
      if (L <= v.gap) return { error: 'The slits come out shorter than the bridges. Use a longer slit or a smaller bridge.' };
      var cut = function (x, a, b) {
        a = Math.max(0, a); b = Math.min(v.h, b);
        if (b - a < 0.01) return;
        cuts++; len += b - a;
        body += '<path d="M' + +x.toFixed(3) + ' ' + +a.toFixed(3) + 'L' + +x.toFixed(3) + ' ' + +b.toFixed(3) + '" fill="none" stroke="#ff0000" stroke-width="0.1"/>\n';
      };
      for (var i = 0; i <= n; i++) {
        var y, k;
        if (i % 2 === 0) for (k = 0; k < rows; k++) { y = v.gap + k * (L + v.gap); cut(i * pitch, y, y + L); }
        else for (k = 0; k <= rows; k++) { y = v.gap + (k - 0.5) * (L + v.gap); cut(i * pitch, y, y + L); } /* shifted by half a slit, running out through both edges */
      }
      var svg = svgDoc(W, v.h, body), inner = R - v.t / 2;
      return {
        status: inner <= 0 ? ['The inside radius comes out below zero, so it cannot fold this tight', 'bad'] : W > BED[0] || v.h > BED[1] ? ['Larger than the ' + BED[0] + ' × ' + BED[1] + ' mm bed', 'warn'] : null,
        tiles: [
          { k: 'Strips needed', v: n, key: true, s: 'so the corners clear with one cut each' },
          { k: 'Hinge width', v: fx(W, 1), u: 'mm', key: true, s: 'flat, before bending' },
          { k: 'Inside radius', v: fx(inner, 1), u: 'mm', s: 'tightest without the strips touching' },
          { k: 'Slits', v: cuts, s: fx(L, 1) + ' mm long, ' + sig(v.gap, 3) + ' mm bridges' },
          { k: 'Cutting distance', v: sig(len / 1000, 3), u: 'm', s: fx(len / 4 / 60, 0) + ' min per pass at 4 mm/s' }
        ],
        figure: preview(svg, W, v.h),
        caption: 'The bend runs top to bottom. Slits are single lines, the laser\'s kerf makes the gap.',
        copy: { label: 'Copy SVG', file: 'hinge.svg', text: svg }
      };
    },
    notes: [
      'As the sheet bends, each strip turns a little and its corners need room. The strip count is the fewest that keeps that room inside one kerf: <code>w cos a + t sin a − w ≤ kerf</code>, with a the angle per strip.',
      'This checks geometry only. Whether the wood survives the twist depends on the sheet, the grain and the slit length, and nothing here predicts that. Longer slits bend more easily and break less.',
      'Kerf matters a lot here: half the kerf needs about twice the strips. Measure it first. The slits are drawn at true pitch and the kerf comes out of the strips.',
      'Cut a 30 mm high sample on the same sheet and bend it before committing to the real part. Run the slits along the grain of the outer veneer and across it on two samples, and keep the one that survives.'
    ]
  });

  /* ------------------------------------------------------------------ bend test */
  TOOLS.push({
    id: 'ktest', cat: 'Shop', name: 'Bend test',
    blurb: 'Bend one strip, measure it, and get the real K-factor for your material and tooling.',
    fields: [
      { id: 't', label: 'Thickness, measured', unit: 'mm', value: 2 },
      { id: 'r', label: 'Inside radius, measured', unit: 'mm', value: 2 },
      { id: 'ang', label: 'Bend angle', unit: '°', value: 90 },
      { id: 'flat', label: 'Strip length before bending', unit: 'mm', value: 100 },
      { id: 'l1', label: 'Leg 1 after, outside', unit: 'mm', value: 62.6 },
      { id: 'l2', label: 'Leg 2 after, outside', unit: 'mm', value: 41 }
    ],
    run: function (v) {
      if (!(v.t > 0 && v.r >= 0 && v.flat > 0 && v.l1 > 0 && v.l2 > 0)) return { error: 'Enter the thickness, inside radius, strip length and both legs.' };
      if (!(v.ang >= 10 && v.ang <= 150)) return { error: 'Use a bend between 10 and 150°. 90° is easiest to measure.' };
      var r = C.kFromTest(v.t, v.r, v.ang, v.flat, v.l1, v.l2), usable = r.k > 0 && r.k <= 0.5, swing = 0.1 * r.perMm;
      if (!(Math.abs(r.k) < 3)) return { error: 'That gives a K-factor of ' + sig(r.k, 3) + ', which is not believable. Check that the legs are outside lengths and the strip was measured before bending.' };
      return {
        status: !usable ? ['K-factor must land between 0 and 0.5. Measure again', 'bad'] : r.k < 0.25 ? ['Low for sheet metal. Check the inside radius', 'warn'] : ['Believable', 'good'],
        tiles: [
          { k: 'K-factor', v: fx(r.k, 3), key: true },
          { k: 'Measuring error', v: '± ' + fx(swing, 3), key: true, s: 'on K if the two legs together are 0.1 mm out' },
          { k: 'Bend deduction', v: fx(r.deduction, 3), u: 'mm', s: 'legs − strip. Use this directly for the same bend.' },
          { k: 'Bend allowance', v: fx(r.allowance, 3), u: 'mm' }
        ],
        save: usable ? { label: 'Save this K-factor to My shop', kind: 'bend', set: { t: v.t, r: v.r, k: +r.k.toFixed(3) } } : null
      };
    },
    notes: [
      '<code>deduction = leg 1 + leg 2 − strip</code>, <code>allowance = 2 × tan(angle / 2) × (R + T) − deduction</code>, <code>K = (allowance / angle − R) / T</code>.',
      'Thin sheet magnifies measuring errors, so look at the second tile. If it is above 0.05, bend three strips and average the K-factors.',
      'Measure the radius you actually got with a radius gauge or pin. In air bending it depends on the die opening, not on the punch.',
      'The result holds for this material, thickness, radius and tooling. Test again when one changes.'
    ]
  });

  /* ------------------------------------------------------------------ wood joints */
  TOOLS.push({
    id: 'joint', cat: 'Wood', name: 'Dovetails and box joints',
    blurb: 'Marking-out distances for through dovetails or box joints, measured from one edge of the board.',
    fields: [
      { id: 'kind', label: 'Joint', value: 'tail', options: [['tail', 'Through dovetail'], ['box', 'Box joint']] },
      { id: 'u', label: 'Units', value: 'mm', options: [['mm', 'Millimetres'], ['in', 'Inches']] },
      { id: 'w', label: 'Board width', value: 120 },
      { id: 't', label: 'Thickness of the other board', value: 18 },
      { id: 'n', label: 'Tails', value: 3, step: 1, show: function (v) { return v.kind === 'tail'; } },
      { id: 'half', label: 'Half pin at each edge', value: 6, show: function (v) { return v.kind === 'tail'; } },
      { id: 'gap', label: 'Pin between tails, narrow side', value: 8, show: function (v) { return v.kind === 'tail'; } },
      { id: 'ratio', label: 'Slope', value: '8', options: [['6', '1:6, usual for softwood'], ['7', '1:7'], ['8', '1:8, usual for hardwood']], show: function (v) { return v.kind === 'tail'; } },
      { id: 'cut', label: 'Cutter width', value: 6, show: function (v) { return v.kind === 'box'; } }
    ],
    presets: [
      ['Drawer side, 18 mm', { kind: 'tail', u: 'mm', w: 120, t: 18, n: 3, half: 6, gap: 8, ratio: '8' }],
      ['5 1/2 in pine board', { kind: 'tail', u: 'in', w: 5.5, t: 0.75, n: 3, half: 0.25, gap: 0.375, ratio: '6' }],
      ['Box joint, 1/4 in dado', { kind: 'box', u: 'in', w: 3.75, t: 0.5, cut: 0.25 }]
    ],
    run: function (v) {
      var inch = v.u === 'in', big = inch ? 60 : 1500;
      if (!(v.w > 0 && v.t > 0)) return { error: 'Enter the board width and the thickness of the board it joins.' };
      if (v.w > big || v.t > big) return { error: 'Keep sizes under ' + big + ' ' + v.u + '.' };
      /* Inches are read off a ruler, so show the nearest 1/32. */
      var show = function (x) {
        if (!inch) return fx(x, 1);
        var f = C.fraction(x, 32), part = f.num ? f.num + '/' + f.den : '';
        return (f.whole || !part ? f.whole : '') + (f.whole && part ? ' ' : '') + part;
      };
      var u = v.u, W = 320, H = Math.max(40, Math.min(200, v.t / v.w * W * 1.6)), sc = W / v.w, dep = Math.min(v.t * sc, H - 12), X = function (x) { return (20 + x * sc).toFixed(2); };
      var top = 26, base = top + dep, frame = '<path d="M20 ' + top + 'V' + (top + H) + 'H340V' + top + '" fill="none" class="dimline"/><line x1="20" x2="340" y1="' + base + '" y2="' + base + '" class="dimline" stroke-dasharray="4 3"/>';
      var svg = function (inner) { return '<svg viewBox="0 0 360 ' + (top + H + 8).toFixed(0) + '" role="img" aria-label="Board marked for the joint">' + frame + inner + '<text x="20" y="16">measure from this edge</text></svg>'; };
      if (v.kind === 'box') {
        if (!(v.cut > 0)) return { error: 'Enter the cutter width.' };
        var n = Math.floor(v.w / v.cut + 1e-6), left = v.w - n * v.cut, clean = left < v.cut * 0.01;
        if (n < 2) return { error: 'The board is narrower than two cuts. Use a smaller cutter.' };
        if (n > 80) return { error: 'That makes ' + n + ' fingers. Use a wider cutter.' };
        var rects = '', rows = '';
        for (var i = 0; i * v.cut < v.w - 1e-6; i++) {
          var a = i * v.cut, b = Math.min(v.w, a + v.cut), keep = i % 2 === 0;
          if (!keep) rects += '<rect x="' + X(a) + '" y="' + top + '" width="' + ((b - a) * sc).toFixed(2) + '" height="' + dep.toFixed(2) + '" class="acc" fill="none"/>';
          rows += '<tr><td>' + (i + 1) + '</td><td>' + show(a) + '</td><td>' + show(b) + '</td><td>' + (keep ? 'Finger' : 'Slot') + '</td><td>' + (keep ? 'Slot' : 'Finger') + '</td></tr>';
        }
        return {
          status: !clean ? ['The last finger is only ' + show(left) + ' ' + u + ' wide. Trim the board', 'warn'] : n % 2 ? ['Finger at both edges', 'good'] : ['Finger at one edge, slot at the other', 'plain'],
          tiles: [
            { k: 'Whole fingers and slots', v: n, key: true, s: 'each ' + sig(v.cut, 4) + ' ' + u + ' wide' },
            { k: 'Slot depth', v: show(v.t), u: u, key: true, s: 'thickness of the other board' },
            { k: 'Board widths that finish even', v: show((n % 2 ? n : n - 1) * v.cut) + ' or ' + show((n % 2 ? n + 2 : n + 1) * v.cut), u: u, wide: true, s: 'an odd count puts a finger at both edges' }
          ],
          figure: svg(rects), caption: 'Orange slots are cut away on the first board. The second board starts with a slot.',
          table: '<table><thead><tr><th>No.</th><th>From</th><th>To</th><th>Board 1</th><th>Board 2</th></tr></thead><tbody>' + rows + '</tbody></table>'
        };
      }
      var tails = Math.round(v.n);
      if (!(tails >= 1 && tails <= 40)) return { error: 'Enter between 1 and 40 tails.' };
      if (!(v.half > 0) || !(v.gap > 0)) return { error: 'Enter the half pin and the pin between tails, both above zero.' };
      var d = C.dovetail(v.w, tails, v.half, v.gap, v.t, +v.ratio);
      if (!(d.end > 0)) return { error: 'The pins use up the whole board. Use fewer tails or smaller pins.' };
      if (!(d.base > 0)) return { error: 'The tails narrow to nothing before the baseline. Use fewer tails or a shallower slope.' };
      return {
        status: d.base < d.pinBase ? ['Tails are narrower than the pins at the baseline', 'warn'] : v.half < v.t / 6 ? ['Half pins are thin and may split', 'warn'] : null,
        tiles: [
          { k: 'Tail at the board end', v: show(d.end), u: u, key: true, s: 'narrows to ' + show(d.base) + ' ' + u + ' at the baseline' },
          { k: 'Baseline from the end', v: show(v.t), u: u, key: true, s: 'thickness of the other board' },
          { k: 'Slope', v: fx(d.angle, 1), u: '°', s: '1:' + v.ratio + ', ' + show(d.shift) + ' ' + u + ' sideways each side' },
          { k: 'Pins on the wide side', v: show(d.pinBase), u: u, s: 'half pins ' + show(d.halfBase) + ' ' + u },
          { k: 'Widest chisel that fits', v: show(inch ? Math.floor(v.gap * 32 + 1e-6) / 32 : v.gap), u: u, s: 'the narrow side of the pin gap' }
        ],
        figure: svg(d.marks.map(function (m) { return '<path d="M' + X(m[0]) + ' ' + top + 'L' + X(m[2]) + ' ' + base.toFixed(2) + 'M' + X(m[1]) + ' ' + top + 'L' + X(m[3]) + ' ' + base.toFixed(2) + '" class="acc" fill="none" stroke-width="1.5"/><text x="' + ((+X(m[0]) + +X(m[1])) / 2).toFixed(1) + '" y="' + (top + dep / 2 + 4).toFixed(1) + '" text-anchor="middle">tail</text>'; }).join('')),
        caption: 'Tail board, outside face. The dashed line is the baseline.',
        table: '<table><thead><tr><th>Tail</th><th>End, from</th><th>End, to</th><th>Baseline, from</th><th>Baseline, to</th></tr></thead><tbody>' + d.marks.map(function (m, i) { return '<tr><td>' + (i + 1) + '</td>' + m.map(function (x) { return '<td>' + show(x) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>'
      };
    },
    notes: [
      'All marks are measured from the same edge, so errors do not add up across the board. Inches are rounded to the nearest 1/32.',
      'Cut the tails first and mark the pins from them with a knife. The numbers get the tails even, the knife gets the fit.',
      'The slopes are convention, not strength data. Published ones are 1:6 (9.5°) for softwood and 1:8 (7.1°) for hardwood, and old furniture runs from 7 to 14°. Tail count and pin size are a matter of taste.',
      'For box joints, measure the slot your cutter really makes, because a dado set is rarely its nominal width. Test the fit on scrap.'
    ]
  });

  /* ================================================================== PROJECTS */
  TOOLS.push({
    id: 'flap', cat: 'Projects', name: 'Split-flap display',
    blurb: 'Drum size, motor steps per flap, flip time and power for a split-flap display, and how fast it drifts if the step count is wrong.',
    groups: [
      { fields: [
        { id: 'n', label: 'Flaps on each drum', value: 40, step: 1 },
        { id: 'ft', label: 'Flap thickness', unit: 'mm', value: 0.76 },
        { id: 'cl', label: 'Play at each hinge', unit: 'mm', value: 0.5 },
        { id: 'fw', label: 'Flap width', unit: 'mm', value: 54 },
        { id: 'fh', label: 'Flap height', unit: 'mm', value: 42.8 }
      ] },
      { fields: [
        { id: 'motor', label: 'Motor', value: 'byj', options: [['byj', '28BYJ-48, geared (2037.89)'], ['byj64', '28BYJ-48 sold as 64:1 (2048)'], ['nema', 'NEMA 17, 200 steps']] },
        { id: 'micro', label: 'Microsteps', value: '1', options: [['1', 'Full step'], ['2', 'Half step'], ['4', '1/4'], ['8', '1/8'], ['16', '1/16']] },
        { id: 'gear', label: 'Motor turns per drum turn', value: 1 },
        { id: 'rpm', label: 'Drum speed', unit: 'rpm', value: 10 },
        { id: 'mods', label: 'Characters in the display', value: 12, step: 1 },
        { id: 'ma', label: 'Current per moving motor', unit: 'mA', value: 240 }
      ] }
    ],
    run: function (v) {
      var n = Math.round(v.n), mods = Math.round(v.mods);
      if (!(n >= 2 && n <= 200)) return { error: 'Enter between 2 and 200 flaps.' };
      if (!(v.ft > 0 && v.fw > 0 && v.fh > 0 && v.gear > 0 && v.rpm > 0) || !(mods >= 1 && mods <= 2000)) return { error: 'Enter the flap size, gearing, speed and number of characters, all above zero.' };
      var play = num(v.cl) ? Math.max(0, v.cl) : 0, rev = C.MOTOR_STEPS[v.motor] * +v.micro * v.gear, r = C.flapDrive(n, rev), dia = n * (v.ft + play) / Math.PI, turn = 60 / v.rpm;
      var other = C.MOTOR_STEPS[v.motor === 'byj' ? 'byj64' : 'byj'] * +v.micro * v.gear, drift = Math.abs(other - rev) / r.per, geared = v.motor !== 'nema';
      return {
        status: r.whole ? ['A whole number of steps per flap', 'good'] : ['Not a whole number of steps, so count in fractions', 'plain'],
        tiles: [
          { k: 'Steps per flap', v: fx(r.per, 3), key: true, s: sig(rev, 7) + ' steps per drum turn' },
          { k: 'Smallest hinge circle', v: 'Ø' + fx(dia, 1), u: 'mm', key: true, s: n + ' hinges, ' + fx(v.ft + play, 2) + ' mm apart' },
          { k: 'Drift from rounding', v: r.whole ? 'none' : fx(r.lost, 1) + ' steps', s: r.whole ? '' : 'every turn, if you always send ' + r.round + '. One flap out after ' + (r.turns < 1 ? 'less than one turn' : fx(r.turns, 1) + ' turns') },
          { k: 'Longest flip', v: fx(turn * (n - 1) / n, 1), u: 's', s: 'average ' + fx(turn * (n - 1) / n / 2, 1) + ' s between two random characters' },
          { k: 'Character size', v: fx(v.fw, 0) + ' × ' + fx(2 * v.fh, 0), u: 'mm', s: 'two flaps tall' }
        ].concat(geared ? [{ k: 'If the gearing is the other one', v: fx(1 / drift, 1), u: 'turns', s: 'until the display is a whole flap wrong' }] : [])
          .concat(num(v.ma) && v.ma > 0 ? [{ k: 'Supply for all at once', v: fx(mods * v.ma / 1000, 1), u: 'A', s: mods + ' motors moving together. Start them in groups to need less.' }] : [])
          .concat([{ k: 'Flaps to make', v: n * mods }])
      };
    },
    notes: [
      'Fit a magnet and a Hall sensor on every drum and re-zero once a turn. It removes the drift above whatever the gearing is.',
      'The 28BYJ-48 is sold as 64:1, but its gear teeth (22 × 26 × 31 × 32 over 9 × 9 × 10 × 11) give 63.684:1, which is 2037.89 full steps a turn. Batches vary, so count the steps between two sensor pulses on yours.',
      'To avoid drift between pulses, work out each target as <code>round(flap × steps per turn / flaps)</code> from zero. Never add a rounded step count again and again.',
      'The hinge circle is only the size at which the flaps stop touching at their pivots. It does not check that the hanging flaps clear the frame, so build one drum before cutting the rest.',
      'The starting flap size, thickness and count are those of Scott Bezek\'s open-source design. Motor current is a placeholder: measure one motor turning.'
    ]
  });

  TOOLS.push({
    id: 'bookcase', cat: 'Projects', name: 'Bookshelf',
    blurb: 'Turns the outside size of a bookshelf into a parts list, then checks the shelves for sag and lays the parts out on sheets.',
    fields: [
      { id: 'u', label: 'Units', value: 'in', options: [['in', 'Inches'], ['mm', 'Millimetres']] },
      { id: 'w', label: 'Width, outside', value: 32 },
      { id: 'h', label: 'Height, outside', value: 60 },
      { id: 'd', label: 'Depth, with the back', value: 11.5 },
      { id: 't', label: 'Board thickness, measured', value: 0.72 },
      { id: 'n', label: 'Shelves between top and bottom', value: 4, step: 1 },
      { id: 'dado', label: 'Groove depth in the sides', value: 0.25 },
      { id: 'kick', label: 'Toe kick height', value: 3 },
      { id: 'back', label: 'Back thickness', value: 0.25 }
    ],
    presets: [['32 × 60 in, plywood', { u: 'in', w: 32, h: 60, d: 11.5, t: 0.72, n: 4, dado: 0.25, kick: 3, back: 0.25 }], ['800 × 1800 mm, 18 mm board', { u: 'mm', w: 800, h: 1800, d: 300, t: 18, n: 4, dado: 6, kick: 70, back: 6 }]],
    run: function (v) {
      var n = Math.round(v.n), z = function (x) { return num(x) ? Math.max(0, x) : 0; }, inch = v.u === 'in', big = inch ? 120 : 3000;
      if (!(v.w > 0 && v.h > 0 && v.d > 0 && v.t > 0)) return { error: 'Enter the outside size and the board thickness.' };
      if (Math.max(v.w, v.h, v.d) > big) return { error: 'Keep each side under ' + big + ' ' + v.u + '.' };
      if (!(n >= 0 && n <= 20)) return { error: 'Use up to 20 shelves.' };
      if (z(v.dado) >= v.t) return { error: 'The grooves would cut right through the sides.' };
      var b = C.bookcase(v.w, v.h, v.d, v.t, n, z(v.dado), z(v.kick), z(v.back));
      if (!(b.span > 0 && b.depth > 0)) return { error: 'The boards are too thick for that width or depth.' };
      if (!(b.opening > 0)) return { error: 'The shelves and boards are taller than the bookshelf. Use fewer shelves.' };
      var f = function (x) { return inch ? fx(x, 2) : fx(x, 0); }, dec = function (x) { return String(+x.toFixed(inch ? 3 : 1)); };
      var low = inch ? 7 : 178, sheet = b.parts.filter(function (p) { return p.name !== 'Back'; }), long = b.span > (inch ? 36 : 914);
      var sc = 190 / v.h, X = function (x) { return (20 + x * sc).toFixed(1); }, Y = function (y) { return (10 + (v.h - y) * sc).toFixed(1); };
      var rect = function (x, y, w, h) { return '<rect x="' + X(x) + '" y="' + Y(y + h) + '" width="' + (w * sc).toFixed(1) + '" height="' + (h * sc).toFixed(1) + '" class="ink" fill="none"/>'; };
      var fig = rect(0, 0, v.t, v.h) + rect(v.w - v.t, 0, v.t, v.h);
      for (var i = 0; i < n + 2; i++) fig += rect(v.t, z(v.kick) + i * (b.opening + v.t), b.span, v.t);
      return {
        status: long ? ['Long span. Check the sag', 'warn'] : b.opening < low ? ['Openings are under 7 in, tight for books', 'warn'] : null,
        tiles: [
          { k: 'Clear height per shelf', v: f(b.opening), u: v.u, key: true, s: n + 1 + ' equal openings' },
          { k: 'Clear span', v: f(b.span), u: v.u, key: true, s: 'between the sides' },
          { k: 'Shelf length to cut', v: f(b.shelf), u: v.u, s: 'with ' + dec(z(v.dado)) + ' ' + v.u + ' into each side' },
          { k: 'Shelf depth', v: f(b.depth), u: v.u, s: 'in front of the back panel' },
          { k: 'Room for books', v: inch ? fx(b.span * (n + 1) / 12, 1) + ' ft' : fx(b.span * (n + 1) / 1000, 1) + ' m', s: 'total shelf run' }
        ],
        figure: '<svg viewBox="0 0 ' + Math.max(200, 40 + v.w * sc).toFixed(0) + ' 210" role="img" aria-label="Front view of the bookshelf" style="max-height:320px">' + fig + '</svg>',
        table: '<table><thead><tr><th>Part</th><th>Qty</th><th>Length</th><th>Width</th></tr></thead><tbody>' + b.parts.map(function (p) { return '<tr><td>' + p.name + '</td><td>' + p.qty + '</td><td>' + f(p.l) + '</td><td>' + f(p.w) + '</td></tr>'; }).join('') + '</tbody></table>',
        link: [
          { label: 'Check the sag', tool: 'shelf', fresh: true, set: { u: v.u, span: dec(b.span), depth: dec(b.depth), thick: dec(v.t), mat: 'ply', load: Math.round((inch ? b.span : b.span / 25.4) * 60 / 32), lu: 'lbf' } },
          { label: 'Lay out on sheets', tool: 'sheet', fresh: true, set: Object.assign({ parts: sheet.map(function (p) { return dec(p.l) + ' x ' + dec(p.w) + ' x ' + p.qty; }).join('\n') }, inch ? { w: 96, h: 48, kerf: 0.125 } : { w: 2440, h: 1220 }) }
        ]
      };
    },
    notes: [
      'Construction assumed: full-height sides, with top, bottom and shelves set into grooves between them, and the back screwed over the rear edges. The back comes from a separate, thinner sheet.',
      'Published guides give 8 to 12 in between shelves as common for books, 10 to 12 in for depth, and 30 to 36 in as the practical span in 3/4 in stock.',
      'The sag check opens with about 22 lb of books per foot. Heavy art books weigh more, so weigh a foot of yours.',
      'Fix the bookshelf to a wall stud. Nothing here checks whether it can tip.'
    ]
  });

  TOOLS.push({
    id: 'table', cat: 'Projects', name: 'Coffee table',
    blurb: 'Leg, apron and top sizes for a table with an apron, and how much the solid top will move through the year.',
    fields: [
      { id: 'u', label: 'Units', value: 'in', options: [['in', 'Inches'], ['mm', 'Millimetres']] },
      { id: 'l', label: 'Top length', value: 44 },
      { id: 'w', label: 'Top width, across the grain', value: 22 },
      { id: 't', label: 'Top thickness', value: 0.875 },
      { id: 'h', label: 'Finished height', value: 17 },
      { id: 'leg', label: 'Leg thickness', value: 1.75 },
      { id: 'over', label: 'Top overhang', value: 1 },
      { id: 'ap', label: 'Apron height', value: 3.5 },
      { id: 'ten', label: 'Tenon length', value: 0.75 },
      { id: 'sp', label: 'Top species', value: 'walnut', options: woodOptions },
      { id: 'lo', label: 'Driest humidity', unit: '% RH', value: 30 },
      { id: 'hi', label: 'Dampest humidity', unit: '% RH', value: 65 }
    ],
    run: function (v) {
      var inch = v.u === 'in', big = inch ? 120 : 3000, z = function (x) { return num(x) ? Math.max(0, x) : 0; };
      if (!(v.l > 0 && v.w > 0 && v.t > 0 && v.h > 0 && v.leg > 0 && v.ap > 0)) return { error: 'Enter the top, height, leg and apron sizes, all above zero.' };
      if (Math.max(v.l, v.w, v.h) > big) return { error: 'Keep each side under ' + big + ' ' + v.u + '.' };
      if (!(v.lo >= 5 && v.hi <= 95 && v.hi >= v.lo)) return { error: 'Enter humidity as driest then dampest, between 5 and 95 %.' };
      if (z(v.ten) >= v.leg) return { error: 'The tenons would come out the far side of the legs.' };
      var a = C.apronTable(v.l, v.w, v.t, v.h, v.leg, z(v.over), z(v.ten));
      if (!(a.longGap > 0 && a.shortGap > 0)) return { error: 'The legs and overhang use up the whole top.' };
      if (!(a.leg > v.ap)) return { error: 'The apron is taller than the legs.' };
      var wd = C.WOODS[v.sp], move = C.woodMove(v.w, wd[2], C.emc(v.lo, 21), C.emc(v.hi, 21)), f = function (x) { return inch ? fx(x, 2) : fx(x, 0); }, m = function (x) { return inch ? fx(x, 3) + ' in' : fx(x, 1) + ' mm'; };
      var clash = 2 * z(v.ten) > v.leg;
      return {
        status: clash ? ['Tenons from the two aprons may meet inside the leg. Miter their ends', 'warn'] : null,
        tiles: [
          { k: 'Top moves across its width', v: m(move), key: true, s: 'driest to dampest, flatsawn ' + wd[0].toLowerCase() },
          { k: 'Slot each fixing needs', v: '± ' + m(move / 2), key: true, s: 'at the long aprons, if the top is held at its middle' },
          { k: 'Leg length', v: f(a.leg), u: v.u, s: 'height less the top' },
          { k: 'Under the apron', v: f(a.leg - v.ap), u: v.u, s: 'clear height' }
        ],
        table: '<table><thead><tr><th>Part</th><th>Qty</th><th>Length</th><th>Width</th><th>Thick</th></tr></thead><tbody>' +
          [['Top', 1, v.l, v.w, f(v.t)], ['Leg', 4, a.leg, v.leg, f(v.leg)], ['Long apron', 2, a.long, v.ap, '–'], ['Short apron', 2, a.short, v.ap, '–']].map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td><td>' + f(r[2]) + '</td><td>' + f(r[3]) + '</td><td>' + r[4] + '</td></tr>'; }).join('') + '</tbody></table>',
        link: { label: 'More on this movement', tool: 'wood', fresh: true, set: { w: v.w, u: v.u, sp: v.sp, cut: 't', lo: v.lo, hi: v.hi } }
      };
    },
    notes: [
      'Apron lengths include the tenons at both ends. Aprons are taken as set anywhere on the leg face, which does not change their length.',
      'Never glue or screw a solid top rigidly to the aprons, or it will split. Use figure-eight fasteners, wood buttons or slotted holes that let it slide by the amount shown.',
      'The movement assumes flatsawn boards and wood that has fully caught up with the room, so real movement is usually smaller. A plywood top hardly moves.',
      'It sizes parts only. Stiffness and joint strength are not checked.'
    ]
  });

  TOOLS.push({
    id: 'journal', cat: 'Projects', name: 'Journal cover',
    blurb: 'Leather sizes for a slip-on cover, from the notebook you measure, with the seam length for the thread.',
    fields: [
      { id: 'w', label: 'Notebook width', unit: 'mm', value: 90 },
      { id: 'h', label: 'Notebook height', unit: 'mm', value: 140 },
      { id: 'th', label: 'Notebook thickness', unit: 'mm', value: 14 },
      { id: 'lt', label: 'Leather thickness', unit: 'mm', value: 1.6 },
      { id: 'edge', label: 'Stitch line from the edge', unit: 'mm', value: 3.5 },
      { id: 'ease', label: 'Ease inside the stitching', unit: 'mm', value: 2 },
      { id: 'pocket', label: 'Pocket width', unit: 'mm', value: 55 },
      { id: 'pitch', label: 'Stitch spacing', unit: 'mm', value: 3.38 }
    ],
    presets: [['Pocket, 90 × 140', { w: 90, h: 140 }], ['A6, 105 × 148', { w: 105, h: 148 }], ['3 1/2 × 5 1/2 in, slim', { w: 88.9, h: 139.7, th: 5 }], ['A5, 148 × 210', { w: 148, h: 210 }]],
    run: function (v) {
      if (!(v.w > 0 && v.h > 0 && v.th > 0 && v.lt > 0 && v.edge > 0 && v.pocket > 0)) return { error: 'Enter the notebook size, leather thickness, stitch line and pocket width.' };
      if (Math.max(v.w, v.h) > 600 || v.th > 150 || v.lt > 10) return { error: 'Those sizes are larger than this tool is meant for.' };
      var ease = num(v.ease) ? Math.max(0, v.ease) : 0, j = C.journal(v.w, v.h, v.th, v.lt, v.edge, ease, v.pocket);
      if (v.pocket <= v.edge) return { error: 'The pocket must be wider than the distance from the edge to the stitch line.' };
      if (v.pocket > v.w - 5) return { error: 'The pocket reaches the spine. Keep it at least 5 mm narrower than the notebook.' };
      var sc = 300 / j.w, H = j.h * sc, p = v.pocket * sc, e = v.edge * sc, sp = j.spine * sc, mid = (300 - sp) / 2;
      return {
        status: ease < v.lt ? ['Tight. Leave at least the leather thickness as ease', 'warn'] : v.pocket < v.w * 0.4 ? ['Shallow pockets, the notebook may slip out', 'warn'] : null,
        tiles: [
          { k: 'Outside piece', v: fx(j.w, 0) + ' × ' + fx(j.h, 0), u: 'mm', key: true, wide: true, s: 'cut one, width × height, lying flat' },
          { k: 'Pockets', v: fx(v.pocket, 0) + ' × ' + fx(j.h, 0), u: 'mm', key: true, s: 'cut two' },
          { k: 'Spine allowance', v: fx(j.spine, 1), u: 'mm', s: 'notebook plus the bend in the leather' },
          { k: 'Seam per pocket', v: fx(j.seam, 0), u: 'mm', s: 'three sides, ' + (v.pitch > 0 ? 'about ' + Math.round(j.seam / v.pitch) + ' stitches' : '') }
        ],
        figure: '<svg viewBox="-10 -10 320 ' + (H + 20).toFixed(0) + '" role="img" aria-label="Cover laid flat, inside up"><rect width="300" height="' + H.toFixed(1) + '" class="ink" fill="none"/>' +
          [0, 300 - p].map(function (x) { return '<rect x="' + x.toFixed(1) + '" width="' + p.toFixed(1) + '" height="' + H.toFixed(1) + '" class="dimline" fill="none"/>'; }).join('') +
          '<path d="M' + p.toFixed(1) + ' ' + e.toFixed(1) + 'H' + e.toFixed(1) + 'V' + (H - e).toFixed(1) + 'H' + p.toFixed(1) + 'M' + (300 - p).toFixed(1) + ' ' + e.toFixed(1) + 'H' + (300 - e).toFixed(1) + 'V' + (H - e).toFixed(1) + 'H' + (300 - p).toFixed(1) + '" class="acc" fill="none" stroke-dasharray="4 3"/>' +
          '<path d="M' + mid.toFixed(1) + ' 0V' + H.toFixed(1) + 'M' + (mid + sp).toFixed(1) + ' 0V' + H.toFixed(1) + '" class="dimline" stroke-dasharray="2 4"/><text x="' + (p / 2).toFixed(1) + '" y="' + (H / 2).toFixed(1) + '" text-anchor="middle">pocket</text><text x="' + (300 - p / 2).toFixed(1) + '" y="' + (H / 2).toFixed(1) + '" text-anchor="middle">pocket</text></svg>',
        caption: 'Inside of the cover, lying flat. Orange dashes are stitching, grey dashes the edges of the spine.',
        link: { label: 'Work out the thread', tool: 'stitch', set: { seam: +j.seam.toFixed(0), thick: +(2 * v.lt).toFixed(2), pitch: num(v.pitch) && v.pitch > 0 ? v.pitch : 3.38 } }
      };
    },
    notes: [
      '<code>height = notebook + 2 × (stitch line + ease)</code>. <code>width = 2 × (notebook + stitch line + ease) + thickness + π / 2 × leather</code>. The last term is the extra length the middle of the leather needs to turn two square corners.',
      'Measure your own notebook with its cover on. Makers\' sizes for the same model differ by a few millimetres, and the preset thickness is a guess.',
      'Leather stretches and compresses by hide and tannage, so mock it up in card or scrap first. Ease of 2 mm is a starting point, not a rule.',
      'Cut slightly large and trim both layers together after stitching for clean edges.'
    ]
  });

  TOOLS.push({
    id: 'battery', cat: 'Projects', name: 'Sensor battery life',
    blurb: 'How long a plant monitor or other sleeping sensor runs on a battery, and whether sleep or Wi-Fi is eating it.',
    fields: [
      { id: 'cap', label: 'Battery capacity', unit: 'mAh', value: 2500 },
      { id: 'use', label: 'Usable share', unit: '%', value: 80 },
      { id: 'self', label: 'Self-discharge', unit: '%/month', value: 3 },
      { id: 'sleep', label: 'Sleep current', unit: 'µA', value: 10 },
      { id: 'act', label: 'Awake current, average', unit: 'mA', value: 120 },
      { id: 'sec', label: 'Awake each time', unit: 's', value: 5 },
      { id: 'every', label: 'Wakes every', unit: 'min', value: 60 }
    ],
    presets: [['Bare ESP32 chip', { sleep: 10 }], ['Power-hungry dev board', { sleep: 3800 }], ['Twice a day', { every: 720 }]],
    run: function (v) {
      if (!(v.cap > 0 && v.use > 0 && v.use <= 100 && v.every > 0) || !(v.sleep >= 0 && v.act >= 0 && v.sec >= 0)) return { error: 'Enter the capacity, a usable share up to 100 %, the currents and the timing.' };
      if (v.sec > v.every * 60) return { error: 'It is awake for longer than the time between wake-ups.' };
      var self = num(v.self) ? Math.max(0, v.self) : 0;
      if (self >= 100) return { error: 'Self-discharge should be under 100 % a month.' };
      var b = C.batteryLife(v.cap * v.use / 100, v.sleep, v.act, v.sec, v.every * 60, self);
      if (!(b.avg > 0)) return { error: 'With no current at all there is nothing to work out.' };
      var span = function (d) { return d > 3650 ? 'over 10 years' : d >= 730 ? fx(d / 365.25, 1) + ' years' : d >= 60 ? fx(d / 30.44, 1) + ' months' : d >= 2 ? fx(d, 0) + ' days' : fx(d * 24, 1) + ' hours'; };
      var share = b.sleepPart / b.avg * 100, most = share >= 50 ? 'sleep' : 'awake';
      return {
        status: b.days > 1095 ? ['Longer than most cells last on a shelf. Do not count on it', 'warn'] : null,
        tiles: [
          { k: 'Runs for', v: span(b.days), key: true, wide: true, s: b.days > 3650 ? '' : fx(b.days, 0) + ' days on ' + sig(v.cap * v.use / 100, 4) + ' mAh usable' },
          { k: 'Average current', v: b.avg < 1 ? sig(b.avg * 1000, 3) : sig(b.avg, 3), u: b.avg < 1 ? 'µA' : 'mA' },
          { k: 'Spent asleep', v: fx(share, 0), u: '%', s: 'and ' + fx(100 - share, 0) + ' % awake' },
          { k: 'Best next step', v: most === 'sleep' ? 'Cut the sleep current' : 'Wake less often', s: most === 'sleep' ? 'halving it gives ' + span(b.half.sleep) : 'half as often gives ' + span(b.half.wake) }
        ]
      };
    },
    notes: [
      '<code>average = (awake current × awake time + sleep current × sleep time) / interval</code>. Self-discharge is taken as a steady percentage of what is left.',
      'The sleep figure decides everything. The ESP32 chip sleeps at about 10 µA, but published measurements of ready-made boards run from 10 µA to 3.8 mA because of the regulator, power light and USB chip. Measure yours.',
      'Include the sensor. Power the soil probe from a pin so that it is off while the board sleeps.',
      'Average awake current of 120 mA and 5 s are placeholders. Wi-Fi peaks reach about 240 mA, and a weak signal keeps the board awake for longer.',
      'Published lithium-ion self-discharge runs from 1 to 3 % a month. Cold, age and the regulator\'s cut-off voltage all lower the usable share.'
    ]
  });

  TOOLS.push({
    id: 'mirror', cat: 'Projects', name: 'Smart mirror',
    blurb: 'Screen size behind the glass, frame lengths and the total weight on the wall.',
    fields: [
      { id: 'diag', label: 'Screen diagonal', unit: 'in', value: 24 },
      { id: 'asp', label: 'Screen shape', value: '16:9', options: [['16:9', '16:9'], ['16:10', '16:10'], ['4:3', '4:3'], ['5:4', '5:4']] },
      { id: 'way', label: 'Screen turned', value: 'p', options: [['p', 'Upright'], ['l', 'Sideways']] },
      { id: 'gw', label: 'Mirror width', unit: 'mm', value: 450 },
      { id: 'gh', label: 'Mirror height', unit: 'mm', value: 700 },
      { id: 'gt', label: 'Mirror thickness', unit: 'mm', value: 4 },
      { id: 'mat', label: 'Mirror material', value: '2.5', options: [['2.5', 'Glass'], ['1.19', 'Acrylic']] },
      { id: 'face', label: 'Frame face width', unit: 'mm', value: 45 },
      { id: 'lip', label: 'Frame lip over the glass', unit: 'mm', value: 8 },
      { id: 'kg', label: 'Screen, frame and electronics', unit: 'kg', value: 5 }
    ],
    run: function (v) {
      if (!(v.diag > 0 && v.gw > 0 && v.gh > 0 && v.gt > 0 && v.face > 0) || !(v.lip >= 0)) return { error: 'Enter the screen, mirror and frame sizes.' };
      if (v.lip >= v.face) return { error: 'The lip must be narrower than the frame face.' };
      if (2 * v.lip >= Math.min(v.gw, v.gh)) return { error: 'The lip covers the whole mirror.' };
      var a = v.asp.split(':'), s = C.screen(v.diag, +a[0], +a[1]), sw = v.way === 'p' ? s.h : s.w, sh = v.way === 'p' ? s.w : s.h, ow = v.gw - 2 * v.lip, oh = v.gh - 2 * v.lip, bx = (ow - sw) / 2, by = (oh - sh) / 2;
      var glass = v.gw * v.gh / 1e6 * v.gt * +v.mat, all = glass + (num(v.kg) ? Math.max(0, v.kg) : 0), k = 200 / Math.max(v.gh, v.gw);
      return {
        status: bx < 0 || by < 0 ? ['The picture is larger than the mirror opening', 'bad'] : ['Picture fits the opening', 'good'],
        tiles: [
          { k: 'Weight on the wall', v: fx(all, 1), u: 'kg', key: true, s: 'mirror ' + fx(glass, 1) + ' kg, ' + fx(all * 2.20462, 0) + ' lb in all' },
          { k: 'Picture size', v: fx(sw, 0) + ' × ' + fx(sh, 0), u: 'mm', key: true, s: 'width × height as mounted' },
          { k: 'Plain mirror around it', v: fx(bx, 0) + ' and ' + fx(by, 0), u: 'mm', s: 'each side, then top and bottom' },
          { k: 'Frame rails, long point', v: fx(ow + 2 * v.face, 0), u: 'mm', s: 'cut two, mitered at 45°' },
          { k: 'Frame stiles, long point', v: fx(oh + 2 * v.face, 0), u: 'mm', s: 'cut two, mitered at 45°' },
          { k: 'Visible mirror', v: fx(ow, 0) + ' × ' + fx(oh, 0), u: 'mm' }
        ],
        figure: '<svg viewBox="-10 -10 ' + ((ow + 2 * v.face) * k + 20).toFixed(0) + ' ' + ((oh + 2 * v.face) * k + 20).toFixed(0) + '" role="img" aria-label="Front view" style="max-height:320px"><rect width="' + ((ow + 2 * v.face) * k).toFixed(1) + '" height="' + ((oh + 2 * v.face) * k).toFixed(1) + '" class="ink" fill="none"/><rect x="' + (v.face * k).toFixed(1) + '" y="' + (v.face * k).toFixed(1) + '" width="' + (ow * k).toFixed(1) + '" height="' + (oh * k).toFixed(1) + '" class="dimline" fill="none"/><rect x="' + ((v.face + bx) * k).toFixed(1) + '" y="' + ((v.face + by) * k).toFixed(1) + '" width="' + (sw * k).toFixed(1) + '" height="' + (sh * k).toFixed(1) + '" class="acc" fill="none"/></svg>',
        caption: 'Frame, visible mirror and picture area (orange), centred.'
      };
    },
    notes: [
      'Picture size is worked out from the diagonal. The metal edge around a bare panel adds 5 to 20 mm a side, so measure yours before making the frame.',
      'Glass weighs 2.5 kg per square metre for each millimetre of thickness.',
      'Cut the glass 2 to 3 mm smaller than the rebate so the frame can move. The frame lengths here are to the outside of the miters.',
      'Hang it from a stud or a French cleat. A screen in a closed box gets warm, so leave vents at the top and bottom.',
      'How bright the picture looks depends on the mirror film and the room. Test a sample over your screen before buying a full sheet.'
    ]
  });

  TOOLS.push({
    id: 'rail', cat: 'Projects', name: 'Coat rail and bowls',
    blurb: 'Even hook spacing, bowl openings underneath, and the pull on the wall screws for a coat rail with a pet feeding spot.',
    groups: [
      { fields: [
        { id: 'w', label: 'Overall width', unit: 'mm', value: 900 },
        { id: 'n', label: 'Hooks', value: 6, step: 1 },
        { id: 'edge', label: 'End to first hook', unit: 'mm', value: 75 },
        { id: 'bn', label: 'Bowls', value: 2, step: 1 },
        { id: 'bd', label: 'Bowl opening', unit: 'mm', value: 150 }
      ] },
      { fields: [
        { id: 'kg', label: 'Load on each hook', unit: 'kg', value: 5 },
        { id: 'reach', label: 'Hook sticks out', unit: 'mm', value: 60 },
        { id: 'up', label: 'Screws above the bottom edge', unit: 'mm', value: 90 },
        { id: 'sc', label: 'Wall screws in studs', value: 3, step: 1 },
        { id: 'dia', label: 'Screw diameter', unit: 'mm', value: 4.8 },
        { id: 'len', label: 'Thread in the stud', unit: 'mm', value: 35 }
      ] }
    ],
    run: function (v) {
      var n = Math.round(v.n), bn = num(v.bn) ? Math.round(v.bn) : 0, sc = Math.round(v.sc);
      if (!(v.w > 0 && v.w <= 5000) || !(n >= 1 && n <= 50) || !(v.edge >= 0)) return { error: 'Enter a width up to 5000 mm, 1 to 50 hooks and the end distance.' };
      if (2 * v.edge >= v.w) return { error: 'The end distances use up the whole width.' };
      if (!(bn >= 0 && bn <= 10) || bn > 0 && !(v.bd > 0)) return { error: 'Use up to 10 bowls and enter the opening size.' };
      var hooks = C.spread(v.w, n, v.edge), gap = bn ? (v.w - bn * v.bd) / (bn + 1) : 0, bowls = [], i;
      if (bn && gap <= 0) return { error: 'The bowls do not fit side by side in that width.' };
      for (i = 0; i < bn; i++) bowls.push(gap + v.bd / 2 + i * (gap + v.bd));
      var pitch = n > 1 ? hooks[1] - hooks[0] : 0, tiles = [
        { k: 'Hook spacing', v: n > 1 ? fx(pitch, 1) : 'centred', u: n > 1 ? 'mm' : '', key: true, s: n > 1 ? 'centre to centre' : '' }
      ];
      if (bn) tiles.push({ k: 'Wood between bowls', v: fx(gap, 1), u: 'mm', key: true, s: 'same at both ends' });
      var status = bn && gap < 25 ? ['Thin wood between the bowls', 'warn'] : null;
      if (v.kg > 0 && v.reach > 0 && v.up > 0 && sc >= 1 && v.dia > 0 && v.len > 0) {
        var pull = n * v.kg * v.reach / v.up / sc, hold = C.screwHold(0.42, v.dia, v.len);
        tiles.push({ k: 'Pull on each screw', v: sig(pull, 3), u: 'kg', s: n * v.kg + ' kg of coats, levering about the bottom edge' });
        tiles.push({ k: 'Allowed per screw', v: sig(hold, 3), u: 'kg', s: 'straight pull, spruce or pine stud' });
        if (pull > hold) status = ['More pull than the screws should carry', 'bad'];
        else if (!status) status = ['Screws are allowed ' + sig(hold / pull, 2) + ' times this pull', 'good'];
      }
      var k = 320 / v.w;
      return {
        status: status, tiles: tiles,
        figure: '<svg viewBox="0 0 340 ' + (60 + (bn ? v.bd * k + 24 : 0)).toFixed(0) + '" role="img" aria-label="Hook and bowl positions"><rect x="10" y="10" width="320" height="34" class="ink" fill="none"/>' + hooks.map(function (x) { return '<circle cx="' + (10 + x * k).toFixed(1) + '" cy="27" r="4" class="f-acc"/>'; }).join('') +
          (bn ? '<rect x="10" y="54" width="320" height="' + (v.bd * k + 16).toFixed(1) + '" class="ink" fill="none"/>' + bowls.map(function (x) { return '<circle cx="' + (10 + x * k).toFixed(1) + '" cy="' + (62 + v.bd * k / 2).toFixed(1) + '" r="' + (v.bd * k / 2).toFixed(1) + '" class="acc" fill="none"/>'; }).join('') : '') + '</svg>',
        caption: bn ? 'Rail from the front, and the bowl board from above.' : 'Rail from the front.',
        table: '<table><thead><tr><th>Mark</th><th>From the left end, mm</th></tr></thead><tbody>' + hooks.map(function (x, j) { return '<tr><td>Hook ' + (j + 1) + '</td><td>' + fx(x, 1) + '</td></tr>'; }).join('') + bowls.map(function (x, j) { return '<tr><td>Bowl ' + (j + 1) + ', centre</td><td>' + fx(x, 1) + '</td></tr>'; }).join('') + '</tbody></table>'
      };
    },
    notes: [
      'Measure every mark from the same end, so small errors do not add up.',
      'Bowl opening: measure the bowl just under its rim. The hole must be smaller than the rim and larger than the body.',
      'Screw pull uses <code>2850 × G² × D</code> pounds per inch of thread, a published allowable load, with a stud density of 0.42. It covers steady pull only. Someone hanging off a hook, or a screw that misses the stud, is outside it.',
      'Hooks near water bowls and wet coats: seal the end grain and the edges of the bowl openings.'
    ]
  });

  /* In Node there is no page: hand the tools to the test suite and stop here. */
  /* The reference tables, for the working shown under each tool. */
  TOOLS.data = { C: C, MATERIALS: MATERIALS, CUT: CUT, SOLIDS: SOLIDS, WIRE: WIRE, DENS: DENS, CTE: CTE, INCH: INCH, SHEET: SHEET };
  if (typeof document === 'undefined') { module.exports = TOOLS; return; }

  /* ================================================================== UI */
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch (e) { saved = {}; }
  var persist = function () { try { localStorage.setItem(STORE, JSON.stringify(saved)); } catch (e) { /* storage unavailable */ } };

  /* My shop: measured values, kept apart from tool inputs so clearing one never touches the other. */
  var Shop = window.Shop, SHOP_STORE = 'jd-toolbox-shop-v1', PIN_STORE = 'jd-toolbox-pins-v1';
  var load = function (key) { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } };
  var shop = Shop.clean(load(SHOP_STORE)), fromShop = Shop.fills(shop);
  var canStore = (function () { try { localStorage.setItem('jd-toolbox-test', '1'); localStorage.removeItem('jd-toolbox-test'); return true; } catch (e) { return false; } })();
  /* What an untouched field should show: the measured value if there is one, otherwise the example. */
  var startValue = function (tool, f) { var k = tool.id + '.' + f.id; return Object.prototype.hasOwnProperty.call(fromShop, k) ? fromShop[k] : f.value; };

  /* Every field My shop can fill in, so it can say where its number came from. */
  var SHOP_FIELDS = {};
  Object.keys(Shop.FILLS).forEach(function (g) { Object.keys(Shop.FILLS[g]).forEach(function (k) { Shop.FILLS[g][k].forEach(function (f) { SHOP_FIELDS[f] = 1; }); }); });
  Shop.GUESSES.forEach(function (f) { SHOP_FIELDS[f] = 1; });
  function markOrigin(tool, f) {
    var el = $(tool.id + '-' + f.id + '-from'), key = tool.id + '.' + f.id, now = $(tool.id + '-' + f.id).value;
    if (!el) return;
    var known = Object.prototype.hasOwnProperty.call(fromShop, key), text = '', cls = 'origin';
    if (known) { if (now !== '' && +now === +fromShop[key]) { text = 'from My shop'; cls += ' good'; } else text = 'My shop has ' + sig(fromShop[key], 6); }
    else if (Shop.GUESSES.indexOf(key) >= 0 && now !== '' && +now === +f.value) { text = 'example, not measured'; cls += ' warn'; }
    el.textContent = text; el.className = cls;
  }

  function fieldsOf(tool) {
    var out = [];
    (tool.groups || [{ fields: tool.fields }]).forEach(function (g) { g.fields.forEach(function (f) { if (f.id) out.push(f); }); });
    return out;
  }
  function optionsHtml(f) {
    var opt = function (o) { return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + '</option>'; };
    if (f.groups) return f.groups.map(function (g) { return '<optgroup label="' + esc(g.group) + '">' + g.items.map(opt).join('') + '</optgroup>'; }).join('');
    return f.options.map(opt).join('');
  }
  function fieldHtml(tool, f) {
    if (f.head) return '<div class="field-head">' + esc(f.head) + '</div>';
    var id = tool.id + '-' + f.id, control;
    var aria = f.nolabel ? ' aria-label="' + esc(f.label) + '"' : '';
    if (f.options || f.groups) control = '<select id="' + id + '"' + aria + '>' + optionsHtml(f) + '</select>';
    else if (f.kind === 'area') control = '<textarea id="' + id + '" spellcheck="false" placeholder="' + esc(f.placeholder || '') + '"' + aria + '></textarea>';
    else if (f.kind === 'text') control = '<input id="' + id + '" type="text" autocomplete="off" placeholder="' + esc(f.placeholder || '') + '"' + aria + '>';
    else control = '<input id="' + id + '" type="number" inputmode="decimal" step="' + (f.step || 'any') + '" placeholder="' + esc(f.placeholder || '') + '"' + aria + '>';
    var unit = f.unit ? '<span class="unit">' + esc(f.unit) + '</span>' : '';
    var inner = '<span class="control">' + control + unit + '</span>' + (SHOP_FIELDS[tool.id + '.' + f.id] ? '<small class="origin" id="' + id + '-from"></small>' : '');
    return f.nolabel ? '<div class="field" data-f="' + id + '">' + inner + '</div>'
      : '<label class="field" data-f="' + id + '"><span>' + esc(f.label) + '</span>' + inner + '</label>';
  }
  function read(tool) {
    var v = {};
    fieldsOf(tool).forEach(function (f) {
      var raw = $(tool.id + '-' + f.id).value;
      v[f.id] = f.options || f.groups || f.kind ? raw : (raw.trim() === '' ? NaN : parseFloat(raw));
    });
    return v;
  }
  function tileHtml(t) {
    return '<div class="tile' + (t.key ? ' key' : '') + (t.wide ? ' wide' : '') + '"><span class="k">' + esc(t.k) + '</span><span class="v">' + esc(t.v) +
      (t.u ? '<small>' + esc(t.u) + '</small>' : '') + '</span>' + (t.s ? '<span class="s">' + esc(t.s) + '</span>' : '') + '</div>';
  }
  function render(tool) {
    var v = read(tool);
    fieldsOf(tool).forEach(function (f) {
      var wrap = document.querySelector('[data-f="' + tool.id + '-' + f.id + '"]');
      if (f.show) wrap.hidden = !f.show(v);
      if (f.labelFn) wrap.querySelector('span').textContent = f.labelFn(v);
      markOrigin(tool, f);
    });
    var r, html = '';
    try { r = tool.run(v); } catch (e) { r = { error: 'Something in those inputs could not be calculated. Check for blanks.' }; }
    if (r.error) html = '<p class="error">' + esc(r.error) + '</p>';
    else {
      if (r.status) html += '<div class="status ' + r.status[1] + '">' + esc(r.status[0]) + '</div>';
      html += '<div class="tiles">' + r.tiles.map(tileHtml).join('') + '</div>';
      if (r.figure) html += '<figure>' + r.figure + (r.caption ? '<figcaption>' + esc(r.caption) + '</figcaption>' : '') + '</figure>';
      if (r.table) html += '<div class="tablewrap">' + r.table + '</div>';
      if (r.copy || r.save) html += '<div class="actions">';
      if (r.copy) html += '<button type="button" class="link" data-copytext>' + esc(r.copy.label) + '</button>' + (canDownload && r.copy.file ? '<button type="button" class="link" data-download>Download ' + esc(r.copy.file) + '</button>' : '');
      if (r.save) html += '<button type="button" class="link" data-save>' + esc(r.save.label) + ' →</button>';
      if (r.copy || r.save) html += '</div>';
      if (r.link) html += '<div class="actions">' + [].concat(r.link).map(function (l, i) { return '<button type="button" class="link" data-link="' + i + '">' + esc(l.label) + ' →</button>'; }).join('') + '</div>';
    }
    tool.last = r; tool.lastValues = v;
    $(tool.id + '-out').innerHTML = html;
    drawSteps(tool, r, v);
    if (placeBar) placeBar();
  }
  /* The sums under the results. Each line that ends in an answer is compared with the tile it belongs to. */
  var placeBar = null;
  function drawSteps(tool, r, v) {
    var steps = [];
    if (!r.error) try { steps = Work.WORK[tool.id](v, TOOLS.data); } catch (e) { steps = []; }
    $('steps-' + tool.id).innerHTML = steps.length ? steps.map(function (s) {
      var ok = Work.agrees(s, r.tiles);
      return '<li><span class="what">' + esc(s.n) + '</span><span class="sum"><i>' + esc(s.f) + '</i>' + (s.c && s.c !== s.f ? '<span>' + esc(s.c) + '</span>' : '') +
        (isFinite(s.r) ? '<b>= ' + esc(Work.show(s.r)) + (s.u ? ' ' + esc(s.u) : '') + '</b>' : s.u ? '<b>' + esc(s.u) + '</b>' : '') + (ok === null ? '' : '<em class="' + (ok ? 'good' : 'bad') + '">' + (ok ? 'matches the result above' : 'does not match the result above') + '</em>') + '</span></li>';
    }).join('') : '<li><span class="what">Nothing to show</span><span class="sum">Fix the inputs above and the working appears here.</span></li>';
  }
  /* Saving a file is blocked when the page is shown inside another one, so only offer it where it works. */
  var canDownload = window.top === window;
  function download(name, text) {
    var a = document.createElement('a'), url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
  }
  function setValues(tool, values, save) {
    fieldsOf(tool).forEach(function (f) {
      if (!Object.prototype.hasOwnProperty.call(values, f.id)) return;
      var el = $(tool.id + '-' + f.id);
      el.value = values[f.id];
      if (save) saved[el.id] = el.value;
    });
    if (save) persist();
    render(tool);
  }
  /* Plain-text summary of a tool's inputs and results, for pasting into notes or an email. */
  function summary(tool) {
    var r = tool.last, v = tool.lastValues, lines = [tool.name, ''];
    fieldsOf(tool).forEach(function (f) {
      var el = $(tool.id + '-' + f.id), wrap = document.querySelector('[data-f="' + el.id + '"]');
      if (wrap.hidden || el.value === '') return;
      var shown = el.tagName === 'SELECT' ? el.options[el.selectedIndex].text : el.value.replace(/\s+/g, ' ');
      var label = f.nolabel ? f.label : wrap.querySelector('span').textContent;
      lines.push(label + ': ' + shown + (f.unit ? ' ' + f.unit : ''));
    });
    lines.push('');
    if (!r || r.error) lines.push(r ? r.error : '');
    else {
      if (r.status) lines.push(r.status[0].charAt(0).toUpperCase() + r.status[0].slice(1));
      r.tiles.forEach(function (t) { lines.push(t.k + ': ' + t.v + (t.u ? ' ' + t.u : '') + (t.s ? ' (' + t.s + ')' : '')); });
    }
    return lines.join('\n');
  }
  function copyText(text, button) {
    var label = button.textContent, done = function (msg) { button.textContent = msg; setTimeout(function () { button.textContent = label; }, 1600); };
    try { navigator.clipboard.writeText(text).then(function () { done('Copied'); }, function () { done('Copy was blocked'); }); }
    catch (e) { done('Copy was blocked'); }
  }
  /* Back to the starting values, forgetting anything typed. */
  function reset(tool) {
    var d = {};
    fieldsOf(tool).forEach(function (f) { d[f.id] = startValue(tool, f); delete saved[tool.id + '-' + f.id]; });
    persist(); setValues(tool, d, false);
  }

  /* Group the index by kind of work. Order inside a group follows the order tools are defined in. */
  var CATS = ['Design', 'Quality', 'Shop', 'Wood', 'Laser', 'Motion', 'Craft', 'Projects'];
  var REF = TOOLS.data;
  TOOLS = CATS.reduce(function (all, c) { return all.concat(TOOLS.filter(function (t) { return t.cat === c; })); }, []);
  TOOLS.data = REF;
  /* Run the verification suite once and index the results by tool. */
  var RESULTS = window.Checks ? window.Checks.run(TOOLS) : [], DATA = window.Checks ? window.Checks.DATA : {};
  var byTool = function (id) { return RESULTS.filter(function (r) { return r.tool === id; }); };
  var PILL = { ok: ['Confirmed', 'good'], memory: ['Not yet confirmed', 'warn'], bench: ['Measure at the bench', 'plain'] };
  function verifyLine(tool) {
    var res = byTool(tool.id), pass = res.filter(function (r) { return r.pass; }).length, ref = res.filter(function (r) { return r.kind === 'ref'; }).length;
    var data = DATA[tool.id] || [], open = data.filter(function (d) { return d[0] === 'memory'; }).length, bench = data.filter(function (d) { return d[0] === 'bench'; }).length;
    var tone = !res.length ? 'plain' : pass < res.length ? 'bad' : open ? 'warn' : 'good';
    var text = !res.length ? 'Simple arithmetic, no separate checks' : pass + ' of ' + res.length + (res.length === 1 ? ' check passes' : ' checks pass') + (ref ? ', ' + ref + ' against published values' : '');
    if (open) text += '. Some reference data not yet confirmed';
    if (bench) text += '. Needs a bench measurement';
    return '<a class="verify ' + tone + '" href="#' + tool.id + '" data-proof="' + tool.id + '">' + esc(text) + '. See the work ↓</a>';
  }
  /* The work behind a tool: the sums with the visitor's numbers, a worked example, its tests, its sources and its limits. */
  var KIND = { ref: 'Published value', hand: 'Hand calculation', job: 'Separate calculation', prop: 'Must always hold' };
  var showNum = function (x) { return typeof x === 'number' ? sig(x, 7) : String(x); };
  var dataList = function (data) { return data.length ? '<ul class="datalist">' + data.map(function (d) { return '<li><span class="pill ' + PILL[d[0]][1] + '">' + PILL[d[0]][0] + '</span><span>' + esc(d[1]) + '</span></li>'; }).join('') + '</ul>' : ''; };
  function proofHtml(tool) {
    var job = Work.JOBS[tool.id], res = byTool(tool.id), jobs = res.filter(function (r) { return r.kind === 'job'; }), rest = res.filter(function (r) { return r.kind !== 'job'; }), links = Work.LINKS[tool.id] || [];
    return '<div class="proof" id="proof-' + tool.id + '">' +
      '<div class="notes"><h2>The sums, with your numbers</h2><ol class="steps" id="steps-' + tool.id + '"></ol></div>' +
      '<div class="notes"><h2>Worked example</h2><p class="ask">' + esc(job.q) + '</p>' +
      '<div class="tablewrap"><table><thead><tr><th>Answer</th><th>By Python</th><th>By this tool</th><th></th></tr></thead><tbody>' + jobs.map(function (r, i) {
        return '<tr><td>' + esc(job.want[i][0].replace(/^~table /, '')) + '</td><td>' + sig(r.want, 5) + '</td><td>' + sig(r.got, 5) + '</td><td class="' + (r.pass ? 'good' : 'bad') + '">' + (r.pass ? 'Match' : 'Off') + '</td></tr>';
      }).join('') + '</tbody></table></div><button type="button" data-example>Load this example</button></div>' +
      (rest.length ? '<div class="notes"><h2>Other tests, run just now</h2><ul class="tests">' + rest.map(function (r) { return '<li><b class="' + (r.pass ? 'good' : 'bad') + '">' + (r.pass ? 'Pass' : 'Fail') + '</b><span>' + esc(r.name) + '<small>' + KIND[r.kind] + ': ' + esc(r.source) + '. Expected ' + showNum(r.want) + ', got ' + showNum(r.got) + '.</small></span></li>'; }).join('') + '</ul></div>' : '') +
      '<div class="notes"><h2>Method and limits</h2><ul>' + tool.notes.map(function (n) { return '<li>' + n + '</li>'; }).join('') + '</ul></div>' +
      ((DATA[tool.id] || []).length || links.length ? '<div class="notes"><h2>Where the numbers come from</h2>' + dataList(DATA[tool.id] || []) + (links.length ? '<p class="links">' + links.map(function (l) { return '<a href="' + esc(l[1]) + '" target="_blank" rel="noopener">' + esc(l[0]) + '</a>'; }).join('') + '</p>' : '') + '</div>' : '') +
      '</div>';
  }
  /* Laser tools can switch between saved sheets, and the bend tool between saved bends, without leaving the page. */
  function usesRow(tool) {
    return ['sheet', 'bend'].filter(function (g) { return Object.keys(Shop.FILLS[g]).some(function (k) { return Shop.FILLS[g][k].some(function (f) { return f.split('.')[0] === tool.id; }); }); })[0] || '';
  }
  /* The bed size and top speed live in the laser tools. Set after the checks, which use the published figures. */
  var stockBed = BED.slice(), stockSpeed = LASER_MAX_SPEED;
  function applyMachine() { BED[0] = shop.bench.bedW || stockBed[0]; BED[1] = shop.bench.bedH || stockBed[1]; LASER_MAX_SPEED = shop.bench.laserMax || stockSpeed; }
  applyMachine();
  var nav = $('nav'), main = $('main'), lastCat = '';
  TOOLS.forEach(function (tool, i) {
    tool.code = 'T-' + (i < 9 ? '0' : '') + (i + 1);
    if (tool.cat !== lastCat) { nav.insertAdjacentHTML('beforeend', '<li class="cat">' + esc(tool.cat) + '</li>'); lastCat = tool.cat; }
    nav.insertAdjacentHTML('beforeend', '<li><a href="#' + tool.id + '" id="nav-' + tool.id + '"><span class="code">' + tool.code + '</span><span class="name">' + esc(tool.name) + '</span></a></li>');
    var groups = (tool.groups || [{ fields: tool.fields }]).map(function (g) {
      return '<div class="group' + (g.cls ? ' ' + g.cls : '') + '">' + g.fields.map(function (f) { return fieldHtml(tool, f); }).join('') + '</div>';
    }).join('');
    var presets = tool.presets ? '<div class="presets"><span class="label">Presets</span>' + tool.presets.map(function (p, n) {
      return '<button type="button" data-preset="' + n + '">' + esc(p[0]) + '</button>';
    }).join('') + '</div>' : '';
    main.insertAdjacentHTML('beforeend',
      '<section class="tool" id="tool-' + tool.id + '" hidden>' +
      '<div class="tool-head"><div class="grow"><span class="code">' + tool.code + '</span><h1>' + esc(tool.name) + '</h1><p>' + esc(tool.blurb) + '</p></div>' +
      '<div class="actions"><button type="button" data-pin aria-pressed="false">Pin</button><button type="button" data-copy>Copy results</button><button type="button" data-reset>Reset</button></div></div>' + verifyLine(tool) + (usesRow(tool) ? '<div class="using" data-using="' + usesRow(tool) + '" hidden></div>' : '') + presets +
      '<div class="work"><form class="inputs" novalidate>' + groups + '</form><div class="results" id="' + tool.id + '-out" aria-live="polite"></div></div>' +
      proofHtml(tool) + '</section>');
    var section = $('tool-' + tool.id);
    fieldsOf(tool).forEach(function (f) {
      var el = $(tool.id + '-' + f.id);
      el.value = Object.prototype.hasOwnProperty.call(saved, el.id) ? saved[el.id] : startValue(tool, f);
    });
    section.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); });
    var onEdit = function (e) { if (e.target.hasAttribute('data-pick')) return; saved[e.target.id] = e.target.value; persist(); render(tool); };
    section.addEventListener('input', onEdit);
    section.addEventListener('change', onEdit);
    section.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-copy')) copyText(summary(tool), b);
      else if (b.hasAttribute('data-copytext') && tool.last && tool.last.copy) copyText(tool.last.copy.text, b);
      else if (b.hasAttribute('data-link') && tool.last && tool.last.link) {
        var go = [].concat(tool.last.link)[+b.getAttribute('data-link')], target = TOOLS.filter(function (t) { return t.id === go.tool; })[0];
        if (go.fresh) reset(target); /* start clean, so numbers in another unit are not left behind */
        setValues(target, go.set, true);
        location.hash = target.id;
        window.scrollTo(0, 0);
      }
      else if (b.hasAttribute('data-example')) { reset(tool); setValues(tool, Work.JOBS[tool.id].set, true); section.scrollIntoView({ block: 'start' }); }
      else if (b.hasAttribute('data-reset')) reset(tool);
      else if (b.hasAttribute('data-pin')) togglePin(tool.id);
      else if (b.hasAttribute('data-download')) download(tool.last.copy.file, tool.last.copy.text);
      else if (b.hasAttribute('data-save')) offerSave(tool.last.save);
      else if (b.hasAttribute('data-preset')) setValues(tool, tool.presets[+b.getAttribute('data-preset')][1], true);
    });
    render(tool);
  });
  $('sheet-count').textContent = TOOLS.length;

  /* ------------------------------------------------------------------ My shop page */
  var toolById = function (id) { return TOOLS.filter(function (t) { return t.id === id; })[0]; };
  var KINDS = {
    sheet: { list: 'sheets', spec: Shop.SHEET, title: 'Laser sheets', none: 'No sheets yet. Cut the <a href="#coupon">Fit test comb</a>, measure its 20 mm square in <a href="#kerf">Kerf and slot fit</a>, then save it from there.', name: 'Baltic birch 3 mm', used: 'Fills thickness, kerf, power and speed in the laser tools.' },
    bend: { list: 'bends', spec: Shop.BEND, title: 'Sheet metal bends', none: 'No bends yet. Bend one strip, put it through <a href="#ktest">Bend test</a>, then save it from there.', name: '5052 aluminium, 2 mm, V16 die', used: 'Fills thickness, radius and K-factor in Sheet metal bend.' }
  };
  /* Store the new values, then refresh only the tool fields whose stored value changed. */
  function changeShop(next) {
    var before = fromShop;
    shop = Shop.clean(next); fromShop = Shop.fills(shop);
    try { localStorage.setItem(SHOP_STORE, JSON.stringify(shop)); } catch (e) { /* the page says so */ }
    applyMachine();
    TOOLS.forEach(function (tool) {
      var hit = false;
      fieldsOf(tool).forEach(function (f) {
        var k = tool.id + '.' + f.id;
        if (SHOP_FIELDS[k] && before[k] !== fromShop[k]) { $(tool.id + '-' + f.id).value = startValue(tool, f); delete saved[tool.id + '-' + f.id]; hit = true; }
      });
      if (hit || tool.cat === 'Laser') render(tool);
    });
    persist(); drawShop(); drawUsing();
  }
  var copyShop = function () { return JSON.parse(JSON.stringify(shop)); };
  function drawUsing() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-using]'), function (box) {
      var kind = box.getAttribute('data-using'), list = shop[KINDS[kind].list];
      box.hidden = !list.length;
      box.innerHTML = '<label><span class="label">' + (kind === 'sheet' ? 'Sheet on the bed' : 'Saved bend') + '</span><span class="control"><select data-pick="' + kind + '"><option value="">None, use my own numbers</option>' +
        list.map(function (r) { return '<option value="' + esc(r.id) + '"' + (shop.active[kind] === r.id ? ' selected' : '') + '>' + esc(r.name) + '</option>'; }).join('') + '</select></span></label>';
    });
  }
  function formHtml(kind) {
    var K = KINDS[kind], input = function (k, label, unit, area) {
      return '<label class="field' + (area ? ' span' : '') + '"><span>' + esc(label) + '</span><span class="control"><input name="' + k + '" ' + (area ? 'type="text" maxlength="' + (k === 'name' ? 60 : 200) + '" autocomplete="off"' : 'type="number" step="any" inputmode="decimal"') +
        (k === 'name' ? ' placeholder="' + esc(K.name) + '"' : '') + '>' + (unit ? '<span class="unit">' + unit + '</span>' : '') + '</span></label>';
    };
    return '<form class="rowform" data-form="' + kind + '" novalidate><input type="hidden" name="id">' + input('name', 'Name', '', true) +
      Object.keys(K.spec).map(function (k) { return input(k, K.spec[k][0], K.spec[k][1]); }).join('') + (kind === 'sheet' ? input('note', 'Note', '', true) : '') +
      '<div class="actions span"><button type="submit" class="link">Save</button><button type="button" data-clear="' + kind + '">Clear</button></div><p class="error span" role="alert" hidden></p></form>';
  }
  main.insertAdjacentHTML('beforeend',
    '<section class="tool" id="tool-shop" hidden><div class="tool-head"><div class="grow"><span class="code">MEASURED VALUES</span><h1>My shop</h1>' +
    '<p>Numbers you measured on your own machines. Save them once and the tools start from them instead of from examples.</p></div></div>' +
    (canStore ? '' : '<p class="error">This browser is not letting the page save anything, so these values will be gone when you close it.</p>') +
    ['sheet', 'bend'].map(function (k) { return '<div class="shopblock"><h2>' + KINDS[k].title + '</h2><p class="dim">' + KINDS[k].used + '</p><div id="shop-' + k + '"></div><details id="shop-add-' + k + '"><summary>Add or edit</summary>' + formHtml(k) + '</details></div>'; }).join('') +
    '<div class="shopblock"><h2>Machines and workshop</h2><p class="dim">Leave a box empty to keep the tool\'s own starting value.</p><form class="bench" id="shop-bench" novalidate>' +
    Shop.BENCH.map(function (g) {
      return '<fieldset><legend>' + esc(g[0]) + '</legend><div class="group">' + g[1].map(function (f) {
        return '<label class="field"><span>' + esc(f[1]) + '</span><span class="control"><input type="number" step="any" inputmode="decimal" name="' + f[0] + '">' + (f[2] ? '<span class="unit">' + esc(f[2]) + '</span>' : '') + '</span><small class="origin bad"></small></label>';
      }).join('') + '</div></fieldset>';
    }).join('') + '</form></div>' +
    '<div class="shopblock"><h2>Move to another device</h2><p class="dim">Values are kept in this browser only. Copy the backup here, then paste it in the box on your phone or the shop computer. Restoring replaces what is saved there.</p>' +
    '<div class="actions"><button type="button" id="shop-copy">Copy backup</button></div>' +
    '<label class="field"><span>Paste a backup</span><span class="control"><textarea id="shop-paste" spellcheck="false"></textarea></span></label>' +
    '<div class="actions"><button type="button" id="shop-restore">Restore</button><span class="origin" id="shop-restored" role="status"></span></div></div></section>');
  function drawShop() {
    ['sheet', 'bend'].forEach(function (kind) {
      var K = KINDS[kind], list = shop[K.list], cols = Object.keys(K.spec);
      $('shop-' + kind).innerHTML = !list.length ? '<p class="empty">' + K.none + '</p>' : '<ul class="rows">' + list.map(function (r) {
        var on = shop.active[kind] === r.id;
        return '<li class="' + (on ? 'on' : '') + '"><div class="grow"><strong>' + esc(r.name) + '</strong><span>' + cols.filter(function (c) { return r[c] != null; }).map(function (c) { return esc(K.spec[c][0].replace(', measured', '')) + ' ' + sig(r[c], 5) + (K.spec[c][1] ? ' ' + K.spec[c][1] : ''); }).join(' · ') + '</span>' + (r.note ? '<span>' + esc(r.note) + '</span>' : '') + '</div>' +
          '<div class="actions"><button type="button" data-use="' + kind + '" data-id="' + esc(r.id) + '" aria-pressed="' + on + '">' + (on ? 'In use' : 'Use') + '</button><button type="button" data-edit="' + kind + '" data-id="' + esc(r.id) + '">Edit</button><button type="button" data-remove="' + kind + '" data-id="' + esc(r.id) + '">Delete</button></div></li>';
      }).join('') + '</ul>';
    });
    Array.prototype.forEach.call($('shop-bench').elements, function (el) { if (el.name && el !== document.activeElement) el.value = shop.bench[el.name] == null ? '' : shop.bench[el.name]; });
    var n = shop.sheets.length + shop.bends.length + Object.keys(shop.bench).length;
    $('shop-count').textContent = n ? n + ' saved' : '';
  }
  function fillForm(kind, values) {
    var form = document.querySelector('[data-form="' + kind + '"]');
    Array.prototype.forEach.call(form.elements, function (el) { if (el.name) el.value = values[el.name] == null ? '' : values[el.name]; });
    form.querySelector('.error').hidden = true;
    $('shop-add-' + kind).open = true;
    return form;
  }
  /* A tool measured something: open the form with it filled in. A new row, unless the name matches an old one. */
  function offerSave(s) {
    location.hash = 'shop';
    var form = fillForm(s.kind, s.set);
    setTimeout(function () { form.scrollIntoView({ block: 'center' }); form.elements.name.focus(); }, 60);
  }
  var section = $('tool-shop'), undo = null;
  section.addEventListener('submit', function (e) {
    e.preventDefault();
    var kind = e.target.getAttribute('data-form');
    if (!kind) return;
    var form = e.target, K = KINDS[kind], input = {}, err = form.querySelector('.error');
    Array.prototype.forEach.call(form.elements, function (el) { if (el.name) input[el.name] = el.value; });
    var wrong = Shop.problem(input, kind);
    err.textContent = wrong; err.hidden = !wrong;
    if (wrong) return;
    var next = copyShop(), list = next[K.list], same = list.filter(function (r) { return r.id === input.id; })[0] || list.filter(function (r) { return r.name.toLowerCase() === input.name.replace(/\s+/g, ' ').trim().toLowerCase(); })[0];
    /* Saving over a row by name keeps the details this form left blank, such as its cut settings. */
    if (same && !input.id) Object.keys(same).forEach(function (k) { if (input[k] == null || input[k] === '') input[k] = same[k]; });
    input.id = same ? same.id : 'r' + Date.now().toString(36);
    if (same) list[list.indexOf(same)] = input; else list.push(input);
    next.active[kind] = input.id;
    changeShop(next);
    fillForm(kind, {}); $('shop-add-' + kind).open = false;
  });
  section.addEventListener('input', function (e) {
    if (!$('shop-bench').contains(e.target)) return;
    var el = e.target, spec = [].concat.apply([], Shop.BENCH.map(function (g) { return g[1]; })).filter(function (f) { return f[0] === el.name; })[0], x = parseFloat(el.value);
    var ok = !el.validity.badInput && (el.value === '' || (x >= spec[3] && x <= spec[4]));
    el.closest('.field').querySelector('.origin').textContent = ok ? '' : 'Not saved. Use ' + spec[3] + ' to ' + spec[4];
    if (!ok) return;
    var next = copyShop();
    if (el.value === '') delete next.bench[el.name]; else next.bench[el.name] = x;
    changeShop(next);
  });
  section.addEventListener('click', function (e) {
    var b = e.target.closest('button'), kind, next, id;
    if (!b) return;
    id = b.getAttribute('data-id');
    if ((kind = b.getAttribute('data-use'))) { next = copyShop(); next.active[kind] = shop.active[kind] === id ? '' : id; changeShop(next); }
    else if ((kind = b.getAttribute('data-edit'))) fillForm(kind, shop[KINDS[kind].list].filter(function (r) { return r.id === id; })[0]).scrollIntoView({ block: 'center' });
    else if ((kind = b.getAttribute('data-remove'))) {
      undo = copyShop(); next = copyShop();
      next[KINDS[kind].list] = next[KINDS[kind].list].filter(function (r) { return r.id !== id; });
      changeShop(next);
      $('shop-' + kind).insertAdjacentHTML('beforeend', '<p class="undo">Deleted. <button type="button" data-undo>Undo</button></p>');
    }
    else if (b.hasAttribute('data-undo') && undo) { changeShop(undo); undo = null; }
    else if ((kind = b.getAttribute('data-clear'))) fillForm(kind, {});
    else if (b.id === 'shop-copy') copyText(Shop.toBackup(shop), b);
    else if (b.id === 'shop-restore') {
      var got = Shop.fromBackup($('shop-paste').value);
      if (got) { changeShop(got); $('shop-paste').value = ''; }
      $('shop-restored').textContent = got ? 'Restored ' + (got.sheets.length + got.bends.length + Object.keys(got.bench).length) + ' saved values.' : 'That is not a toolbox backup. Nothing was changed.';
    }
  });
  main.addEventListener('change', function (e) {
    var kind = e.target.getAttribute && e.target.getAttribute('data-pick');
    if (!kind) return;
    var next = copyShop(); next.active[kind] = e.target.value; changeShop(next);
  });
  drawShop(); drawUsing();

  /* Tapping a filled number box selects what is in it, so typing replaces the old number instead of joining on to it.
     A second tap places the cursor as usual. */
  main.addEventListener('focusin', function (e) {
    var el = e.target;
    if (el.tagName !== 'INPUT' || el.value === '' || el.type === 'hidden') return;
    el.select();
    var keep = function (up) { up.preventDefault(); };
    el.addEventListener('mouseup', keep, { once: true });
    setTimeout(function () { el.removeEventListener('mouseup', keep); }, 500);
  });

  /* On a narrow screen the answer sits below the inputs, often behind the keyboard. A strip keeps it in view until the results are. */
  (function () {
    var bar = document.createElement('button'), view = window.visualViewport, narrow = window.matchMedia('(max-width: 980px)'), due = 0;
    bar.type = 'button'; bar.className = 'answerbar'; bar.hidden = true; document.body.appendChild(bar);
    var current = function () { return TOOLS.filter(function (t) { return !$('tool-' + t.id).hidden; })[0]; };
    var bottom = function () { return view ? view.offsetTop + view.height : window.innerHeight; };
    var draw = function () {
      due = 0;
      var tool = current(), r = tool && tool.last, first = tool && $(tool.id + '-out').firstElementChild;
      var show = narrow.matches && first && first.getBoundingClientRect().top + 90 > bottom();
      bar.hidden = !show;
      if (!show) return;
      var keys = r.error ? [] : r.tiles.filter(function (t) { return t.key; }).concat(r.tiles.filter(function (t) { return !t.key; })).slice(0, 2);
      bar.innerHTML = r.error ? '<span class="bad">' + esc(r.error) + '</span>' : (r.status ? '<i class="' + r.status[1] + '"></i>' : '') + keys.map(function (t) { return '<span><small>' + esc(t.k) + '</small><b>' + esc(t.v) + (t.u ? ' ' + esc(t.u) : '') + '</b></span>'; }).join('') + '<u aria-hidden="true">↓</u>';
      bar.setAttribute('aria-label', 'Go to the results');
      bar.style.transform = 'translateY(' + Math.min(0, bottom() - window.innerHeight) + 'px)';
    };
    placeBar = function () { if (!due) due = requestAnimationFrame(draw); };
    bar.addEventListener('click', function () { if (document.activeElement) document.activeElement.blur(); $(current().id + '-out').scrollIntoView({ block: 'start' }); });
    window.addEventListener('scroll', placeBar, { passive: true }); window.addEventListener('resize', placeBar); window.addEventListener('hashchange', placeBar);
    if (view) { view.addEventListener('resize', placeBar); view.addEventListener('scroll', placeBar); }
    /* Keep the box being typed in clear of the strip once the keyboard has opened. */
    main.addEventListener('focusin', function (e) {
      if (!narrow.matches || !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      setTimeout(function () { var over = e.target.getBoundingClientRect().bottom + 12 - (bottom() - bar.offsetHeight); if (!bar.hidden && over > 0) window.scrollBy(0, over); }, 350);
    });
    placeBar();
  })();

  /* Pinned tools sit at the top of the index, and are the quick strip on a phone. */
  var pins = (load(PIN_STORE) || []);
  pins = Array.isArray(pins) ? pins.filter(function (id) { return toolById(id); }) : [];
  function drawPins() {
    $('pins').innerHTML = pins.length ? '<li class="cat">Pinned</li>' + pins.map(function (id) { var t = toolById(id); return '<li><a href="#' + id + '" data-pinned="' + id + '"><span class="code">' + t.code + '</span><span class="name">' + esc(t.name) + '</span></a></li>'; }).join('') : '';
    TOOLS.forEach(function (t) { var b = document.querySelector('#tool-' + t.id + ' [data-pin]'), on = pins.indexOf(t.id) >= 0; b.textContent = on ? 'Unpin' : 'Pin'; b.setAttribute('aria-pressed', on); });
  }
  function togglePin(id) {
    var i = pins.indexOf(id);
    if (i < 0) pins.push(id); else pins.splice(i, 1);
    try { localStorage.setItem(PIN_STORE, JSON.stringify(pins)); } catch (e) { /* storage unavailable */ }
    drawPins(); route();
  }
  drawPins();

  $('checks-count').textContent = RESULTS.filter(function (r) { return r.pass; }).length + ' / ' + RESULTS.length;

  /* The Checks page: every test with its source, plus what is still unconfirmed for each tool. */
  (function () {
    var passed = RESULTS.filter(function (r) { return r.pass; }).length, refs = RESULTS.filter(function (r) { return r.kind === 'ref'; }).length;
    var open = 0, bench = 0;
    Object.keys(DATA).forEach(function (k) { DATA[k].forEach(function (d) { if (d[0] === 'memory') open++; if (d[0] === 'bench') bench++; }); });
    var show = showNum;
    var blocks = [{ id: 'all', code: 'ALL', name: 'Every tool' }, { id: 'shop', code: 'SHOP', name: 'My shop' }].concat(TOOLS).map(function (t) {
      var res = byTool(t.id), data = DATA[t.id] || [];
      if (!res.length && !data.length) return '';
      var rows = res.map(function (r) {
        return '<tr><td class="wrap">' + esc(r.name) + '</td><td class="wrap">' + KIND[r.kind] + '. ' + esc(r.source) + '</td><td>' + show(r.want) + '</td><td>' + show(r.got) + '</td><td class="' + (r.pass ? 'good' : 'bad') + '">' + (r.pass ? 'Pass' : 'FAIL') + '</td></tr>';
      }).join('');
      return '<div class="checkblock" id="checks-' + t.id + '"><h2>' + (t.id === 'all' ? esc(t.name) : '<a href="#' + t.id + '">' + t.code + ' ' + esc(t.name) + '</a>') + '</h2>' +
        (rows ? '<div class="tablewrap"><table class="checks"><thead><tr><th>Check</th><th>Expected value comes from</th><th>Expected</th><th>Tool gives</th><th>Result</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '') +
        (data.length ? '<ul class="datalist">' + data.map(function (d) { return '<li><span class="pill ' + PILL[d[0]][1] + '">' + PILL[d[0]][0] + '</span><span>' + esc(d[1]) + '</span></li>'; }).join('') + '</ul>' : '') + '</div>';
    }).join('');
    var untested = TOOLS.filter(function (t) { return !byTool(t.id).length; }).map(function (t) { return t.name; });
    main.insertAdjacentHTML('beforeend',
      '<section class="tool" id="tool-checks" hidden><div class="tool-head"><div class="grow"><span class="code">VERIFICATION</span><h1>Checks</h1>' +
      '<p>Every tool has at least one test, against a published value, a separate hand calculation or a rule that must always hold. These tests run in your browser each time this page loads, so what you see is the live result.</p></div></div>' +
      '<div class="tiles">' +
      tileHtml({ k: 'Checks passing', v: passed + ' of ' + RESULTS.length, key: true, s: 'run just now' }) +
      tileHtml({ k: 'Against published values', v: refs, s: 'standards, handbooks, textbook examples' }) +
      tileHtml({ k: 'Data not yet confirmed', v: open, s: 'typed from memory, flagged below' }) +
      tileHtml({ k: 'Need a bench measurement', v: bench, s: 'depend on your machine or material' }) + '</div>' +
      '<div class="notes"><h2>How to read this</h2><ul>' +
      '<li><strong>Published value</strong> means the expected number comes from a standard, a handbook or a worked textbook example. Where it says confirmed by web search, the value was found in an independent source on that date. Otherwise it is a standard table value that has not been looked up again.</li>' +
      '<li><strong>Hand calculation</strong> means the expected number was worked out separately from the formula. It proves the tool does the arithmetic it claims, not that the formula suits your case.</li>' +
      '<li><strong>Separate calculation</strong> means one realistic job was worked out in Python and then typed into the tool, on a phone-sized and a laptop-sized screen, to see that a person gets the same answer.</li>' +
      '<li><strong>Must always hold</strong> is a property test, such as the finger joint box filling every corner exactly once when its panels are put together.</li>' +
      '<li>None of this is a physical test. Anything marked Measure at the bench depends on your machine or material, and the tool tells you what to measure.</li>' +
      (untested.length ? '<li>No separate checks yet for: ' + esc(untested.join(', ')) + '. These are single-formula tools whose method is stated on their page.</li>' : '') +
      '</ul></div>' + blocks + '</section>');
  })();
  document.addEventListener('click', function (e) {
    var p = e.target.closest && e.target.closest('[data-proof]');
    if (p) { e.preventDefault(); $('proof-' + p.getAttribute('data-proof')).scrollIntoView({ block: 'start' }); }
    var a = e.target.closest && e.target.closest('[data-jump]');
    if (a) setTimeout(function () { var el = $('checks-' + a.getAttribute('data-jump')); if (el) el.scrollIntoView({ block: 'start' }); }, 60);
  });

  var index = document.querySelector('.index'), browse = $('browse');
  function route() {
    var id = location.hash.slice(1), checks = id === 'checks', mine = id === 'shop', tool = checks || mine ? null : TOOLS.filter(function (t) { return t.id === id; })[0] || TOOLS[0];
    $('tool-checks').hidden = !checks;
    $('tool-shop').hidden = !mine;
    $('shop-link').classList.toggle('on', mine);
    index.classList.remove('open'); browse.setAttribute('aria-expanded', 'false');
    Array.prototype.forEach.call(document.querySelectorAll('[data-pinned]'), function (a) { if (tool && a.getAttribute('data-pinned') === tool.id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $('checks-link').classList.toggle('on', checks);
    TOOLS.forEach(function (t) {
      $('tool-' + t.id).hidden = t !== tool;
      if (t === tool) $('nav-' + t.id).setAttribute('aria-current', 'page'); else $('nav-' + t.id).removeAttribute('aria-current');
    });
    $('sheet-code').textContent = checks ? 'CHK' : mine ? 'SHOP' : tool.code;
    document.title = (checks ? 'Checks' : mine ? 'My shop' : tool.name) + ' · Maker toolbox';
  }
  window.addEventListener('hashchange', function () { route(); window.scrollTo(0, 0); });
  browse.addEventListener('click', function () { browse.setAttribute('aria-expanded', String(index.classList.toggle('open'))); });
  route();

  /* Filter the index as you type. Slash focuses the box, Enter opens the first match. */
  var find = $('find');
  var matches = function () {
    var q = find.value.trim().toLowerCase();
    return TOOLS.filter(function (t) { return !q || (t.name + ' ' + t.cat + ' ' + t.blurb + ' ' + t.id).toLowerCase().indexOf(q) >= 0; });
  };
  find.addEventListener('input', function (e) {
    e.stopPropagation();
    if (find.value.trim()) { index.classList.add('open'); browse.setAttribute('aria-expanded', 'true'); }
    var keep = matches(), cats = {};
    keep.forEach(function (t) { cats[t.cat] = 1; });
    TOOLS.forEach(function (t) { $('nav-' + t.id).parentNode.hidden = keep.indexOf(t) < 0; });
    Array.prototype.forEach.call(nav.querySelectorAll('.cat'), function (li) { li.hidden = !cats[li.textContent]; });
    $('find-none').hidden = keep.length > 0;
  });
  find.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { var m = matches(); if (m.length) { location.hash = m[0].id; find.value = ''; find.dispatchEvent(new Event('input')); find.blur(); route(); } }
    if (e.key === 'Escape') { find.value = ''; find.dispatchEvent(new Event('input')); find.blur(); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); find.focus(); }
  });

  /* Keep a copy of the page for when there is no signal. Only where the page is a site of its own. */
  if (window.top === window && window.isSecureContext && 'serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').then(function () { return navigator.serviceWorker.ready; }).then(function () { $('offline').textContent = 'Saved for offline use on this device.'; }, function () { if (navigator.serviceWorker.controller) $('offline').textContent = 'Saved for offline use on this device.'; });
  }
})();

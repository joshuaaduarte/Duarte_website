/* Pure calculation functions for the toolbox. No DOM access, so they can be
   tested in Node and reused anywhere on the site. Units are stated per function. */
(function (root) {
  'use strict';
  var C = {};

  /* ---------- ISO 286 limits and fits (sizes up to 500 mm, values in µm) ---------- */
  var UB = [3, 6, 10, 18, 30, 50, 80, 120, 180, 250, 315, 400, 500];
  var IT = {
    5: [4, 5, 6, 8, 9, 11, 13, 15, 18, 20, 23, 25, 27],
    6: [6, 8, 9, 11, 13, 16, 19, 22, 25, 29, 32, 36, 40],
    7: [10, 12, 15, 18, 21, 25, 30, 35, 40, 46, 52, 57, 63],
    8: [14, 18, 22, 27, 33, 39, 46, 54, 63, 72, 81, 89, 97],
    9: [25, 30, 36, 43, 52, 62, 74, 87, 100, 115, 130, 140, 155],
    10: [40, 48, 58, 70, 84, 100, 120, 140, 160, 185, 210, 230, 250],
    11: [60, 75, 90, 110, 130, 160, 190, 220, 250, 290, 320, 360, 400]
  };
  /* Shaft fundamental deviations. d to h give the upper deviation, k to s the lower. */
  var SHAFT = {
    d: [-20, -30, -40, -50, -65, -80, -100, -120, -145, -170, -190, -210, -230],
    e: [-14, -20, -25, -32, -40, -50, -60, -72, -85, -100, -110, -125, -135],
    f: [-6, -10, -13, -16, -20, -25, -30, -36, -43, -50, -56, -62, -68],
    g: [-2, -4, -5, -6, -7, -9, -10, -12, -14, -15, -17, -18, -20],
    h: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    k: [0, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 4, 5],
    m: [2, 4, 6, 7, 8, 9, 11, 13, 15, 17, 20, 21, 23],
    n: [4, 8, 10, 12, 15, 17, 20, 23, 27, 31, 34, 37, 40],
    p: [6, 12, 15, 18, 22, 26, 32, 37, 43, 50, 56, 62, 68]
  };
  /* r and s use finer size steps above 50 mm: [upper bound of step, deviation]. */
  var FINE = {
    r: [[3, 10], [6, 15], [10, 19], [18, 23], [30, 28], [50, 34], [65, 41], [80, 43], [100, 51], [120, 54],
        [140, 63], [160, 65], [180, 68], [200, 77], [225, 80], [250, 84], [280, 94], [315, 98], [355, 108],
        [400, 114], [450, 126], [500, 132]],
    s: [[3, 14], [6, 19], [10, 23], [18, 28], [30, 35], [50, 43], [65, 53], [80, 59], [100, 71], [120, 79],
        [140, 92], [160, 100], [180, 108], [200, 122], [225, 130], [250, 140], [280, 158], [315, 170], [355, 190],
        [400, 208], [450, 232], [500, 252]]
  };
  C.SHAFT_LETTERS = ['d', 'e', 'f', 'g', 'h', 'js', 'k', 'm', 'n', 'p', 'r', 's'];
  C.HOLE_LETTERS = ['H', 'G', 'F', 'E', 'D', 'JS'];
  C.GRADES = [5, 6, 7, 8, 9, 10, 11];

  function sizeIndex(d) {
    if (!(d > 0) || d > 500) return -1;
    for (var i = 0; i < UB.length; i++) if (d <= UB[i]) return i;
    return -1;
  }
  C.itValue = function (grade, d) {
    var i = sizeIndex(d);
    return i < 0 || !IT[grade] ? NaN : IT[grade][i];
  };
  /* Returns {hi, lo} deviations in µm for a shaft such as g6. */
  C.shaftLimits = function (letter, grade, d) {
    var i = sizeIndex(d), it = C.itValue(grade, d);
    if (i < 0 || isNaN(it)) return null;
    if (letter === 'js') return { hi: it / 2, lo: -it / 2 };
    if (FINE[letter]) {
      var t = FINE[letter], lo = NaN;
      for (var j = 0; j < t.length; j++) if (d <= t[j][0]) { lo = t[j][1]; break; }
      return { hi: lo + it, lo: lo };
    }
    var fd = SHAFT[letter];
    if (!fd) return null;
    if (letter === 'k') {
      var kLo = grade >= 4 && grade <= 7 ? fd[i] : 0; /* k is zero outside IT4 to IT7 */
      return { hi: kLo + it, lo: kLo };
    }
    if ('defgh'.indexOf(letter) >= 0) return { hi: fd[i], lo: fd[i] - it };
    return { hi: fd[i] + it, lo: fd[i] };
  };
  /* Returns {hi, lo} deviations in µm for a hole such as H7. Clearance-side holes only. */
  C.holeLimits = function (letter, grade, d) {
    var i = sizeIndex(d), it = C.itValue(grade, d);
    if (i < 0 || isNaN(it)) return null;
    if (letter === 'JS') return { hi: it / 2, lo: -it / 2 };
    var fd = SHAFT[letter.toLowerCase()];
    if (!fd || 'HGFED'.indexOf(letter) < 0) return null;
    var lo = -fd[i]; /* general rule: EI of the hole mirrors es of the same-letter shaft */
    return { hi: lo + it, lo: lo };
  };
  C.fit = function (d, holeLetter, holeGrade, shaftLetter, shaftGrade) {
    var h = C.holeLimits(holeLetter, holeGrade, d), s = C.shaftLimits(shaftLetter, shaftGrade, d);
    if (!h || !s) return null;
    var loosest = h.hi - s.lo, tightest = h.lo - s.hi; /* positive = clearance */
    return {
      hole: h, shaft: s, loosest: loosest, tightest: tightest,
      type: tightest >= 0 ? 'clearance' : loosest <= 0 ? 'interference' : 'transition'
    };
  };

  /* ---------- Metric fasteners ---------- */
  /* [name, diameter, coarse pitch, fine pitch or 0, clearance close/normal/loose (ISO 273),
     socket head cap screw head diameter, hex key] all in mm */
  C.METRIC = [
    ['M2', 2, 0.4, 0, 2.2, 2.4, 2.6, 3.8, 1.5],
    ['M2.5', 2.5, 0.45, 0, 2.7, 2.9, 3.1, 4.5, 2],
    ['M3', 3, 0.5, 0, 3.2, 3.4, 3.6, 5.5, 2.5],
    ['M4', 4, 0.7, 0, 4.3, 4.5, 4.8, 7, 3],
    ['M5', 5, 0.8, 0, 5.3, 5.5, 5.8, 8.5, 4],
    ['M6', 6, 1, 0, 6.4, 6.6, 7, 10, 5],
    ['M8', 8, 1.25, 1, 8.4, 9, 10, 13, 6],
    ['M10', 10, 1.5, 1.25, 10.5, 11, 12, 16, 8],
    ['M12', 12, 1.75, 1.25, 13, 13.5, 14.5, 18, 10],
    ['M14', 14, 2, 1.5, 15, 15.5, 16.5, 21, 12],
    ['M16', 16, 2, 1.5, 17, 17.5, 18.5, 24, 14],
    ['M20', 20, 2.5, 1.5, 21, 22, 24, 30, 17],
    ['M24', 24, 3, 2, 25, 26, 28, 36, 19]
  ];
  C.metric = function (name) {
    for (var i = 0; i < C.METRIC.length; i++) {
      var m = C.METRIC[i];
      if (m[0] === name) return { name: m[0], d: m[1], coarse: m[2], fine: m[3], close: m[4], normal: m[5], loose: m[6], head: m[7], key: m[8] };
    }
    return null;
  };
  /* Tensile stress area in mm² for an ISO metric thread. */
  C.stressArea = function (d, pitch) { return Math.PI / 4 * Math.pow(d - 0.9382 * pitch, 2); };
  /* Proof strength in MPa by property class. Stainless uses the 0.2 % proof stress. */
  C.proof = function (cls, d) {
    return { '4.8': 310, '8.8': d <= 16 ? 580 : 600, '10.9': 830, '12.9': 970, 'A2-70': 450, 'A4-80': 600 }[cls];
  };
  /* Short-form torque equation. F in N, d in mm, result in N·m. */
  C.torqueKFd = function (k, force, d) { return k * force * d / 1000; };
  /* Torque from the short-form equation T = K F d. Returns preload in N and torque in N·m. */
  C.boltTorque = function (d, pitch, cls, pctProof, k) {
    var area = C.stressArea(d, pitch), sp = C.proof(cls, d);
    var preload = pctProof / 100 * sp * area;
    return { area: area, proof: sp, preload: preload, torque: C.torqueKFd(k, preload, d) };
  };
  /* Least tensile and yield strength in MPa (ISO 898-1; stainless ISO 3506). */
  C.boltStrength = function (cls, d) {
    return { '4.8': [420, 340], '8.8': d <= 16 ? [800, 640] : [830, 660], '10.9': [1040, 940], '12.9': [1220, 1100], 'A2-70': [700, 450], 'A4-80': [800, 600] }[cls];
  };
  /* Area that has to shear before threads strip, in mm² per mm engaged, for the loosest 6g bolt in the loosest 6H hole.
     Tolerances from the ISO 965-1 formulas, areas from FED-STD-H28/2B. */
  C.threadShear = function (d, p) {
    var band = [[0.99, 1.4], [1.4, 2.8], [2.8, 5.6], [5.6, 11.2], [11.2, 22.4], [22.4, 45]].filter(function (b) { return d <= b[1]; })[0];
    var gm = Math.sqrt(band[0] * band[1]), es = (15 + 11 * p) / 1000, td2 = 90 * Math.pow(p, 0.4) * Math.pow(gm, 0.1) / 1000;
    var td = (180 * Math.pow(p, 2 / 3) - 3.15 / Math.sqrt(p)) / 1000, tD1 = (p >= 1 ? 230 * Math.pow(p, 0.7) : 433 * p - 190 * Math.pow(p, 1.22)) / 1000;
    var minor = d - 1.0825 * p + tD1, major = d - es - td, bolt2 = d - 0.6495 * p - es - td2, nut2 = d - 0.6495 * p + 1.32 * td2, t = 0.57735;
    return { ext: Math.PI / p * minor * (p / 2 + t * (bolt2 - minor)), int: Math.PI / p * major * (p / 2 + t * (major - nut2)) };
  };
  /* The clamp load in N at which each part of a bolted joint gives. j: {d, p, cls, k, le: thread engaged, sut: strength of the
     tapped part, press: pressure the clamped part can take, od: outer diameter the head or washer presses on, hole}.
     Turning the bolt also twists it, so it yields and snaps at less than its pure pulling strength. */
  C.boltLimits = function (j) {
    var A = C.stressArea(j.d, j.p), d0 = j.d - 0.9382 * j.p, d2 = j.d - 0.6495 * j.p, S = C.boltStrength(j.cls, j.d), a = C.threadShear(j.d, j.p);
    /* friction that this nut factor stands for, with the head rubbing at a mean diameter of 1.3 d */
    var mu = Math.max(0, (j.k * j.d - 0.159 * j.p) / (0.577 * d2 + 0.65 * j.d));
    var ratio = 4 * (0.159 * j.p + 0.577 * d2 * mu) / d0, twist = Math.sqrt(1 + 3 * ratio * ratio);
    return { twist: twist, stretch: A * S[1] / twist, snap: A * S[0] / twist, bolt: 0.577 * S[0] * a.ext * j.le, hole: 0.577 * j.sut * a.int * j.le, dent: j.press * Math.PI / 4 * (j.od * j.od - j.hole * j.hole) };
  };
  /* Tap drill for a given thread engagement. D - P is about 77 %. */
  C.tapDrill = function (d, pitch, pct) { return d - pct * pitch / 76.98; };

  /* ---------- Motion ---------- */
  C.beltStepsPerMm = function (stepsPerRev, micro, beltPitch, teeth) { return stepsPerRev * micro / (beltPitch * teeth); };
  C.screwStepsPerMm = function (stepsPerRev, micro, lead) { return stepsPerRev * micro / lead; };
  /* CoreXY: belt travel at motor A and motor B for a carriage move. */
  C.coreXY = function (dx, dy) { return { a: dx + dy, b: dx - dy }; };

  /* ---------- Statistics ---------- */
  C.parseNumbers = function (text) {
    return (String(text).match(/-?\d*\.?\d+(?:[eE][-+]?\d+)?/g) || []).map(Number).filter(isFinite);
  };
  function erfc(x) {
    var z = Math.abs(x), t = 1 / (1 + 0.5 * z);
    var r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
      t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
    return x >= 0 ? r : 2 - r;
  }
  /* Upper tail of the standard normal distribution. */
  C.normTail = function (z) { return 0.5 * erfc(z / Math.SQRT2); };
  /* Share of hole and shaft pairs that touch before they slide, if both sizes are normal, centred and ±3σ wide. */
  C.bindChance = function (f) {
    var sd = Math.hypot(f.hole.hi - f.hole.lo, f.shaft.hi - f.shaft.lo) / 6;
    return C.normTail((f.loosest + f.tightest) / 2 / sd);
  };
  C.capability = function (data, lsl, usl) {
    var n = data.length;
    if (n < 2) return null;
    var mean = data.reduce(function (a, b) { return a + b; }, 0) / n;
    var ss = data.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0);
    var sOverall = Math.sqrt(ss / (n - 1));
    var mr = 0;
    for (var i = 1; i < n; i++) mr += Math.abs(data[i] - data[i - 1]);
    var sWithin = mr / (n - 1) / 1.128; /* average moving range over d2 for n = 2 */
    var hasL = isFinite(lsl), hasU = isFinite(usl);
    function idx(s) {
      var cpu = hasU ? (usl - mean) / (3 * s) : NaN, cpl = hasL ? (mean - lsl) / (3 * s) : NaN;
      return {
        cp: hasL && hasU ? (usl - lsl) / (6 * s) : NaN,
        cpk: hasL && hasU ? Math.min(cpu, cpl) : hasU ? cpu : cpl
      };
    }
    var ppm = 0;
    if (hasU) ppm += C.normTail((usl - mean) / sOverall) * 1e6;
    if (hasL) ppm += C.normTail((mean - lsl) / sOverall) * 1e6;
    return {
      n: n, mean: mean, sOverall: sOverall, sWithin: sWithin,
      min: Math.min.apply(null, data), max: Math.max.apply(null, data),
      within: idx(sWithin), overall: idx(sOverall), ppm: hasL || hasU ? ppm : NaN
    };
  };

  /* ---------- Tolerance stack ---------- */
  /* rows: [{nominal, tol, sign}] where sign is +1 or -1 and tol is a symmetric ± value. */
  C.stack = function (rows) {
    var nominal = 0, wc = 0, sq = 0;
    rows.forEach(function (r) { nominal += r.sign * r.nominal; wc += Math.abs(r.tol); sq += r.tol * r.tol; });
    return { nominal: nominal, wc: wc, rss: Math.sqrt(sq), sq: sq };
  };

  /* ---------- Beams ---------- */
  /* Returns second moment of area I (mm^4) and outer fibre distance c (mm). */
  C.section = function (type, a, b) {
    if (type === 'rect') return { I: a * Math.pow(b, 3) / 12, c: b / 2, area: a * b };
    if (type === 'own') return { I: b * 1e4, c: a / 2, area: NaN }; /* a = overall depth, b = I in cm⁴ from a datasheet */
    if (type === 'round') return { I: Math.PI * Math.pow(a, 4) / 64, c: a / 2, area: Math.PI * a * a / 4 };
    if (type === 'tube') return { I: Math.PI * (Math.pow(a, 4) - Math.pow(b, 4)) / 64, c: a / 2, area: Math.PI * (a * a - b * b) / 4 };
    if (type === 'rtube') { /* square tube: a = outer side, b = wall */
      var inner = a - 2 * b;
      return { I: (Math.pow(a, 4) - Math.pow(inner, 4)) / 12, c: a / 2, area: a * a - inner * inner };
    }
    return null;
  };
  /* load in N (total load for distributed cases), length in mm, E in MPa, I in mm^4.
     Returns max deflection in mm and max bending moment in N·mm. */
  C.beam = function (kind, load, length, E, I) {
    var k = { 'cant-point': [1 / 3, 1], 'cant-udl': [1 / 8, 1 / 2], 'ss-point': [1 / 48, 1 / 4], 'ss-udl': [5 / 384, 1 / 8], 'ff-point': [1 / 192, 1 / 8], 'ff-udl': [1 / 384, 1 / 12] }[kind];
    if (!k) return null;
    return { deflection: k[0] * load * Math.pow(length, 3) / (E * I), moment: k[1] * load * length };
  };

  /* ---------- Cutting speeds ---------- */
  C.spindleRpm = function (surfaceSpeedMPerMin, diameterMm) { return 1000 * surfaceSpeedMPerMin / (Math.PI * diameterMm); };

  /* ---------- Leather saddle stitch ---------- */
  C.stitch = function (seam, spacing, thickness, backstitches, allowance) {
    var stitches = Math.max(1, Math.round(seam / spacing));
    var even = seam / stitches;
    var perEnd = (stitches + backstitches) * (even + thickness) + allowance;
    return { stitches: stitches, holes: stitches + 1, even: even, thread: 2 * perEnd };
  };

  /* ---------- Press fits (Lamé thick-cylinder equations) ---------- */
  /* d = interface diameter, hubOD, bore (0 for a solid shaft), interference = diametral, all mm.
     E in MPa. Returns pressure in MPa, axial force in N, torque in N·m, hub hoop stress in MPa. */
  C.pressFit = function (d, hubOD, bore, interference, length, Eo, nuO, Ei, nuI, mu) {
    var d2 = d * d, o2 = hubOD * hubOD, i2 = bore * bore;
    var ko = (o2 + d2) / (o2 - d2) + nuO, ki = (d2 + i2) / (d2 - i2) - nuI;
    var p = interference / (d * (ko / Eo + ki / Ei));
    var force = mu * p * Math.PI * d * length;
    return { pressure: p, force: force, torque: force * d / 2000, hubStress: p * (o2 + d2) / (o2 - d2) };
  };

  /* ---------- Reliability demonstration (binomial) ---------- */
  /* Probability of seeing f or fewer failures in n trials when each fails with probability p. */
  C.binomCdf = function (f, n, p) {
    if (p <= 0) return 1;
    if (p >= 1) return f >= n ? 1 : 0;
    var q = 1 - p, term = Math.exp(n * Math.log(q)), sum = term;
    for (var k = 0; k < f && k < n; k++) { term *= (n - k) / (k + 1) * p / q; sum += term; }
    return Math.min(1, sum);
  };
  /* Smallest sample that demonstrates reliability R at confidence Cf with f failures allowed. */
  C.sampleSize = function (R, Cf, f) {
    var n = f + 1;
    if (f === 0) return Math.ceil(Math.log(1 - Cf) / Math.log(R) - 1e-9);
    for (; n < 2000000; n++) if (C.binomCdf(f, n, 1 - R) <= 1 - Cf) return n;
    return NaN;
  };
  /* Reliability demonstrated by n tests with x failures at confidence Cf (one-sided, exact). */
  C.demonstrated = function (n, x, Cf) {
    if (x >= n) return 0;
    var lo = 0, hi = 1;
    for (var i = 0; i < 60; i++) { var mid = (lo + hi) / 2; if (C.binomCdf(x, n, mid) > 1 - Cf) lo = mid; else hi = mid; }
    return 1 - hi;
  };

  /* ---------- Individuals and moving range chart ---------- */
  C.imr = function (data) {
    var n = data.length;
    if (n < 2) return null;
    var mean = data.reduce(function (a, b) { return a + b; }, 0) / n, mr = 0, i;
    for (i = 1; i < n; i++) mr += Math.abs(data[i] - data[i - 1]);
    mr /= n - 1;
    var ucl = mean + 2.66 * mr, lcl = mean - 2.66 * mr, flags = [];
    var side = 0, run = 0, dir = 0, trend = 0;
    for (i = 0; i < n; i++) {
      var why = [];
      if (data[i] > ucl || data[i] < lcl) why.push('beyond a limit');
      var s = data[i] > mean ? 1 : data[i] < mean ? -1 : 0;
      run = s !== 0 && s === side ? run + 1 : 1; side = s;
      if (s !== 0 && run >= 8) why.push('run of 8 on one side');
      if (i > 0) {
        var t = data[i] > data[i - 1] ? 1 : data[i] < data[i - 1] ? -1 : 0;
        trend = t !== 0 && t === dir ? trend + 1 : t !== 0 ? 1 : 0; dir = t;
        if (trend >= 6) why.push('6 in a row trending');
      }
      if (why.length) flags.push({ index: i, why: why });
    }
    return { mean: mean, mrBar: mr, ucl: ucl, lcl: lcl, mrUcl: 3.267 * mr, flags: flags };
  };

  /* ---------- Timing belts ---------- */
  /* Exact belt length for two pulleys of pitch diameters d1, d2 at centre distance c. */
  C.beltLength = function (d1, d2, c) {
    var t = Math.asin(Math.abs(d2 - d1) / (2 * c));
    return 2 * c * Math.cos(t) + Math.PI * (d1 + d2) / 2 + t * Math.abs(d2 - d1);
  };
  C.beltCentre = function (d1, d2, length) {
    var lo = Math.abs(d2 - d1) / 2 + 1e-9, hi = length;
    if (C.beltLength(d1, d2, lo) > length) return NaN;
    for (var i = 0; i < 80; i++) { var mid = (lo + hi) / 2; if (C.beltLength(d1, d2, mid) < length) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  };

  /* ---------- Compression springs ---------- */
  /* wire and mean coil diameter in mm, G in MPa. Rate in N/mm. */
  C.springRate = function (wire, meanDia, active, G) { return G * Math.pow(wire, 4) / (8 * Math.pow(meanDia, 3) * active); };
  C.springStress = function (force, wire, meanDia) {
    var c = meanDia / wire, kw = (4 * c - 1) / (4 * c - 4) + 0.615 / c;
    return kw * 8 * force * meanDia / (Math.PI * Math.pow(wire, 3));
  };

  /* ---------- Two-sample comparison (Welch's t-test) ---------- */
  function lgamma(x) {
    var c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
    var y = x, t = x + 5.5, ser = 1.000000000190015;
    t -= (x + 0.5) * Math.log(t);
    for (var j = 0; j < 6; j++) ser += c[j] / ++y;
    return -t + Math.log(2.5066282746310005 * ser / x);
  }
  function betacf(a, b, x) {
    var qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap, h;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    d = 1 / d; h = d;
    for (var m = 1; m <= 200; m++) {
      var m2 = 2 * m, aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30;
      c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30;
      d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30;
      c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30;
      d = 1 / d;
      var del = d * c; h *= del;
      if (Math.abs(del - 1) < 3e-12) break;
    }
    return h;
  }
  /* Regularised incomplete beta function. */
  function betai(a, b, x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    var bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
  }
  /* Two-sided p-value for Student's t with df degrees of freedom. */
  C.tTwoSided = function (t, df) { return betai(df / 2, 0.5, df / (df + t * t)); };
  /* t value that leaves the given two-sided tail probability. */
  C.tCritical = function (p, df) {
    var lo = 0, hi = 1000;
    for (var i = 0; i < 80; i++) { var mid = (lo + hi) / 2; if (C.tTwoSided(mid, df) > p) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  };
  C.describe = function (data) {
    var n = data.length, mean = data.reduce(function (a, b) { return a + b; }, 0) / n;
    var ss = data.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0);
    return { n: n, mean: mean, sd: n > 1 ? Math.sqrt(ss / (n - 1)) : NaN };
  };
  C.welch = function (a, b, confidence) {
    var A = C.describe(a), B = C.describe(b);
    var va = A.sd * A.sd / A.n, vb = B.sd * B.sd / B.n, se = Math.sqrt(va + vb), diff = B.mean - A.mean;
    var df = Math.pow(va + vb, 2) / (va * va / (A.n - 1) + vb * vb / (B.n - 1));
    var t = diff / se, half = C.tCritical(1 - confidence, df) * se;
    return { a: A, b: B, diff: diff, se: se, df: df, t: t, p: C.tTwoSided(t, df), lo: diff - half, hi: diff + half };
  };

  /* ---------- Motion profile ---------- */
  /* Point-to-point move with constant acceleration. Distance mm, speed mm/s, accel mm/s². */
  C.moveProfile = function (distance, speed, accel) {
    var d = Math.abs(distance), ramp = speed * speed / accel;
    if (d < ramp) { var peak = Math.sqrt(d * accel); return { time: 2 * peak / accel, peak: peak, tAccel: peak / accel, cruise: 0, triangular: true }; }
    return { time: d / speed + speed / accel, peak: speed, tAccel: speed / accel, cruise: (d - ramp) / speed, triangular: false };
  };

  /* ---------- Sheet metal ---------- */
  /* Bend allowance and deduction. Angle is the bend angle in degrees (90 for a right-angle bracket). */
  C.bend = function (thickness, radius, angle, k) {
    var a = angle * Math.PI / 180, ba = a * (radius + k * thickness), setback = Math.tan(a / 2) * (radius + thickness);
    return { allowance: ba, setback: setback, deduction: 2 * setback - ba };
  };

  /* K-factor worked back from a test bend: flat length before, two outside leg lengths after. */
  C.kFromTest = function (thickness, radius, angle, flat, leg1, leg2) {
    var a = angle * Math.PI / 180, deduction = leg1 + leg2 - flat, allowance = 2 * Math.tan(a / 2) * (radius + thickness) - deduction;
    return { deduction: deduction, allowance: allowance, k: (allowance / a - radius) / thickness, perMm: 1 / (a * thickness) };
  };

  /* ---------- Wood joints ---------- */
  /* Through dovetail marks across the tail board. half = half pin, gap = pin between tails, both at the board end;
     depth = thickness of the pin board; ratio = 6 for 1:6. Tails are widest at the end and narrow to the baseline. */
  C.dovetail = function (width, tails, half, gap, depth, ratio) {
    var end = (width - 2 * half - (tails - 1) * gap) / tails, shift = depth / ratio, marks = [];
    for (var i = 0; i < tails; i++) { var x = half + i * (end + gap); marks.push([x, x + end, x + shift, x + end - shift]); }
    return { end: end, base: end - 2 * shift, pinBase: gap + 2 * shift, halfBase: half + shift, shift: shift, angle: Math.atan(1 / ratio) * 180 / Math.PI, marks: marks };
  };

  /* ---------- Projects ---------- */
  /* Full steps per output turn. The 28BYJ-48 gear teeth are 22, 26, 31, 32 driven by 9, 9, 10, 11. */
  C.MOTOR_STEPS = { byj: 32 * (22 * 26 * 31 * 32) / (9 * 9 * 10 * 11), byj64: 2048, nema: 200 };
  /* Steps from flap to flap, and what is lost each turn by always sending the rounded number. */
  C.flapDrive = function (flaps, stepsPerTurn) {
    var per = stepsPerTurn / flaps, round = Math.round(per), lost = Math.abs(round * flaps - stepsPerTurn), whole = lost < 1e-6;
    return { per: per, round: round, lost: lost, whole: whole, turns: whole ? Infinity : per / lost };
  };
  /* Bookshelf with full-height sides and everything else grooved between them. The back covers the rear edges. */
  C.bookcase = function (w, h, d, t, shelves, dado, kick, back) {
    var span = w - 2 * t, shelf = span + 2 * dado, depth = d - back, opening = (h - kick - t * (shelves + 2)) / (shelves + 1);
    var parts = [{ name: 'Side', qty: 2, l: h, w: depth }, { name: 'Top, bottom and shelves', qty: shelves + 2, l: shelf, w: depth }];
    if (kick > 0) parts.push({ name: 'Toe kick', qty: 1, l: span, w: kick });
    if (back > 0) parts.push({ name: 'Back', qty: 1, l: h - kick, w: w });
    return { span: span, shelf: shelf, depth: depth, opening: opening, parts: parts };
  };
  C.apronTable = function (l, w, t, h, leg, over, tenon) {
    var longGap = l - 2 * over - 2 * leg, shortGap = w - 2 * over - 2 * leg;
    return { leg: h - t, longGap: longGap, shortGap: shortGap, long: longGap + 2 * tenon, short: shortGap + 2 * tenon };
  };
  /* Slip-on notebook cover. The spine is the notebook thickness plus two quarter turns at half the leather thickness. */
  C.journal = function (w, h, thick, leather, edge, ease, pocket) {
    var spine = thick + Math.PI / 2 * leather, H = h + 2 * (edge + ease);
    return { spine: spine, h: H, w: 2 * (w + edge + ease) + spine, seam: H - 2 * edge + 2 * (pocket - edge) };
  };
  /* Life of a sleeping sensor. Charge in mAh, sleep in µA, awake in mA, times in seconds, self-discharge in % a month.
     Solves dQ/dt = -I - kQ, so it is exact for a steady drain with proportional self-discharge. */
  C.batteryLife = function (mAh, sleepUa, awakeMa, awakeS, everyS, selfPct) {
    var k = -Math.log(1 - selfPct / 100) / (30.44 * 24);
    var life = function (i) { return (k > 0 ? Math.log(1 + k * mAh / i) / k : mAh / i) / 24; };
    var a = awakeMa * awakeS / everyS, s = sleepUa / 1000 * (1 - awakeS / everyS), a2 = a / 2, s2 = sleepUa / 1000 * (1 - awakeS / everyS / 2);
    return { avg: a + s, sleepPart: s, days: life(a + s), half: { sleep: life(a + s / 2), wake: life(a2 + s2) } };
  };
  /* Picture width and height in mm from a diagonal in inches. */
  C.screen = function (diagonal, a, b) { var d = diagonal * 25.4 / Math.sqrt(a * a + b * b); return { w: a * d, h: b * d }; };
  /* Evenly spaced centres with a fixed distance to each end. One item goes in the middle. */
  C.spread = function (width, n, edge) {
    var out = [];
    for (var i = 0; i < n; i++) out.push(n === 1 ? width / 2 : edge + i * (width - 2 * edge) / (n - 1));
    return out;
  };
  /* Allowable straight pull on a wood screw in side grain, in kg: 2850 G² D pounds per inch of thread. Sizes in mm. */
  C.screwHold = function (gravity, dia, thread) { return 2850 * gravity * gravity * dia / 25.4 * thread / 25.4 * 0.453592; };

  /* ---------- Wire ---------- */
  C.awgDiameter = function (awg) { return 0.127 * Math.pow(92, (36 - awg) / 39); };
  /* Resistance in ohms of a copper wire at 20 °C. Area in mm², length in m. */
  C.copperResistance = function (areaMm2, lengthM) { return 0.017241 * lengthM / areaMm2; };

  /* ---------- Wood ---------- */
  /* Equilibrium moisture content of wood in % from relative humidity (%) and temperature (°C).
     Hailwood-Horrobin fit used in the USDA Wood Handbook. */
  C.emc = function (rh, tempC) {
    var T = tempC * 1.8 + 32, h = rh / 100;
    var W = 330 + 0.452 * T + 0.00415 * T * T;
    var K = 0.791 + 0.000463 * T - 0.000000844 * T * T;
    var K1 = 6.34 + 0.000775 * T - 0.0000935 * T * T;
    var K2 = 1.09 + 0.0284 * T - 0.0000904 * T * T;
    var kh = K * h;
    return 1800 / W * (kh / (1 - kh) + (K1 * kh + 2 * K1 * K2 * kh * kh) / (1 + K1 * kh + K1 * K2 * kh * kh));
  };
  /* [label, radial coefficient, tangential coefficient, E in GPa at 12 % moisture, confirmed in research?]
     Coefficients are the fraction of width gained per 1 % rise in moisture content (Wood Handbook table 13-5). */
  C.WOODS = {
    redoak: ['Red oak', 0.00158, 0.00369, 12.5, true],
    whiteoak: ['White oak', 0.00180, 0.00365, 12.3, true],
    maple: ['Hard maple', 0.00165, 0.00353, 12.6, true],
    cherry: ['Cherry', 0.00126, 0.00248, 10.3, true],
    walnut: ['Walnut', 0.00190, 0.00274, 11.6, true],
    ash: ['White ash', 0.00169, 0.00274, 12.0, true],
    poplar: ['Yellow poplar', 0.00158, 0.00289, 10.9, true],
    pine: ['Eastern white pine', 0.00071, 0.00212, 8.5, true],
    fir: ['Douglas fir', 0.00165, 0.00267, 13.4, true],
    birch: ['Yellow birch', 0.00256, 0.00338, 13.9, true]
  };
  /* Change in width for a change in moisture content (in % points). */
  C.woodMove = function (width, coefficient, mcFrom, mcTo) { return width * coefficient * (mcTo - mcFrom); };
  /* Board feet from thickness and width in inches and length in feet. */
  /* Saw settings for a compound miter with the board flat on the table.
     tilt = lean of the sides from vertical (crown spring angle), corner = angle between the two walls. Degrees. */
  C.compoundMiter = function (tilt, corner) {
    var r = Math.PI / 180, s = tilt * r, half = corner / 2 * r;
    return { miter: Math.atan(Math.sin(s) / Math.tan(half)) / r, bevel: Math.asin(Math.cos(s) * Math.cos(half)) / r };
  };
  /* First-fit-decreasing plan for cutting parts from stock lengths. parts: [{length, qty}]. */
  C.cutList = function (stock, kerf, parts) {
    var all = [], boards = [];
    parts.forEach(function (p) { for (var i = 0; i < p.qty; i++) all.push(p.length); });
    all.sort(function (a, b) { return b - a; });
    for (var j = 0; j < all.length; j++) {
      var len = all[j], placed = false;
      if (len > stock) return { error: len };
      for (var b = 0; b < boards.length && !placed; b++) {
        if (boards[b].used + len <= stock + 1e-9) { boards[b].cuts.push(len); boards[b].used += len + kerf; placed = true; }
      }
      if (!placed) boards.push({ cuts: [len], used: len + kerf });
    }
    var total = all.reduce(function (a, x) { return a + x; }, 0);
    boards.forEach(function (bd) { bd.left = Math.max(0, stock - bd.used); });
    return { boards: boards, parts: all.length, total: total, yield: boards.length ? total / (boards.length * stock) : 0 };
  };
  /* Nearest fraction with the given denominator, reduced. Returns {whole, num, den, error}. */
  C.fraction = function (value, den) {
    var sign = value < 0 ? -1 : 1, v = Math.abs(value), n = Math.round(v * den), d = den;
    while (n % 2 === 0 && d > 1 && n !== 0) { n /= 2; d /= 2; }
    var whole = Math.floor(n / d), num = n - whole * d;
    if (num === 0) d = 1;
    return { sign: sign, whole: whole, num: num, den: d, error: sign * (Math.round(v * den) / den - v) };
  };
  /* Reads '3 5/8', '5/8', '3.625', '2\' 3 1/2"' as inches. Returns NaN if it cannot. */
  C.parseInches = function (text) {
    var t = String(text).trim().replace(/["”″]|in(ch(es)?)?\.?$/gi, '').trim(), feet = 0;
    var f = /^(-?\d+(?:\.\d+)?)\s*(?:'|′|ft)\s*(.*)$/i.exec(t);
    if (f) { feet = parseFloat(f[1]); t = f[2].trim(); if (!t) return feet * 12; }
    var m = /^(-?\d+(?:\.\d+)?)?\s*[- ]?\s*(?:(\d+)\s*\/\s*(\d+))?$/.exec(t);
    if (!m || (m[1] === undefined && m[2] === undefined) || (m[3] !== undefined && +m[3] === 0)) return NaN;
    var whole = m[1] !== undefined ? parseFloat(m[1]) : 0, frac = m[2] !== undefined ? +m[2] / +m[3] : 0;
    return feet * 12 + (whole < 0 ? whole - frac : whole + frac);
  };

  /* ---------- Laser ---------- */
  /* Finger-jointed panel outline. w, h = outer size. Each side is {n, even} where n is the (odd) number of
     segments and even says whether even-numbered segments keep their material. t = notch depth.
     Returns the polygon as [[x, y], ...] walking clockwise from the top-left, y down. */
  C.fingerPanel = function (w, h, t, sides) {
    function run(side, length) {
      var out = [], n = side ? side.n : 1;
      for (var i = 0; i < n; i++) out.push({ a: length * i / n, b: length * (i + 1) / n, inset: side && ((i % 2 === 0) !== side.even) ? t : 0 });
      return out;
    }
    var top = run(sides.top, w), right = run(sides.right, h), bottom = run(sides.bottom, w), left = run(sides.left, h), pts = [];
    var push = function (x, y) { var l = pts[pts.length - 1]; if (!l || Math.abs(l[0] - x) > 1e-9 || Math.abs(l[1] - y) > 1e-9) pts.push([x, y]); };
    var i;
    /* top side, left to right */
    push(left[0].inset, top[0].inset);
    for (i = 0; i < top.length; i++) { if (i) { push(top[i].a, top[i - 1].inset); push(top[i].a, top[i].inset); } }
    push(w - right[0].inset, top[top.length - 1].inset);
    /* right side, top to bottom */
    for (i = 1; i < right.length; i++) { push(w - right[i - 1].inset, right[i].a); push(w - right[i].inset, right[i].a); }
    push(w - right[right.length - 1].inset, h - bottom[bottom.length - 1].inset);
    /* bottom side, right to left */
    for (i = bottom.length - 1; i > 0; i--) { push(bottom[i].a, h - bottom[i].inset); push(bottom[i].a, h - bottom[i - 1].inset); }
    push(left[left.length - 1].inset, h - bottom[0].inset);
    /* left side, bottom to top */
    for (i = left.length - 1; i > 0; i--) { push(left[i].inset, left[i].a); push(left[i - 1].inset, left[i].a); }
    return pts;
  };
  C.polygonArea = function (pts) {
    var a = 0;
    for (var i = 0; i < pts.length; i++) { var p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; }
    return Math.abs(a) / 2;
  };
  /* Grow an axis-aligned polygon outward by a distance (kerf compensation). */
  C.offsetRectilinear = function (pts, dist) {
    var n = pts.length, signed = 0, i;
    for (i = 0; i < n; i++) { var p = pts[i], q = pts[(i + 1) % n]; signed += p[0] * q[1] - q[0] * p[1]; }
    var dir = signed > 0 ? 1 : -1, normals = [];
    for (i = 0; i < n; i++) {
      var a = pts[i], b = pts[(i + 1) % n], dx = Math.sign(b[0] - a[0]), dy = Math.sign(b[1] - a[1]);
      normals.push([dy * dir, -dx * dir]);
    }
    return pts.map(function (pt, k) { var prev = normals[(k + n - 1) % n], next = normals[k]; return [pt[0] + (prev[0] + next[0]) * dist, pt[1] + (prev[1] + next[1]) * dist]; });
  };
  /* The panels of a finger-jointed box. Outer size w x d x h, material thickness t, target finger width. */
  C.boxPanels = function (w, d, h, t, finger, lid) {
    var count = function (len) { var n = Math.max(3, Math.round(len / finger)); if (n % 2 === 0) n += 1; while (n > 3 && len / n <= t) n -= 2; return n; };
    var nw = count(w), nd = count(d), nh = count(h);
    var keep = function (n) { return { n: n, even: true }; }, give = function (n) { return { n: n, even: false }; };
    var wall = function (name, len, nlen, vertical) {
      return { name: name, w: len, h: h, pts: C.fingerPanel(len, h, t, { top: lid ? keep(nlen) : null, bottom: keep(nlen), left: vertical(nh), right: vertical(nh) }) };
    };
    var flat = function (name) { return { name: name, w: w, h: d, pts: C.fingerPanel(w, d, t, { top: give(nw), bottom: give(nw), left: give(nd), right: give(nd) }) }; };
    var panels = [wall('Front', w, nw, keep), wall('Back', w, nw, keep), wall('Left', d, nd, give), wall('Right', d, nd, give), flat('Bottom')];
    if (lid) panels.push(flat('Lid'));
    return { panels: panels, fingers: { w: w / nw, d: d / nd, h: h / nh } };
  };

  /* ---------- Gage R&R, average and range method (AIAG) ---------- */
  var GRR_K1 = { 2: 0.8862, 3: 0.5908 }, GRR_K2 = { 2: 0.7071, 3: 0.5231 };
  var GRR_K3 = { 2: 0.7071, 3: 0.5231, 4: 0.4467, 5: 0.4030, 6: 0.3742, 7: 0.3534, 8: 0.3375, 9: 0.3249, 10: 0.3146 };
  /* rows[appraiser][trial][part] */
  C.gageRR = function (rows) {
    var m = rows.length, r = rows[0].length, n = rows[0][0].length, avg = function (a) { return a.reduce(function (x, y) { return x + y; }, 0) / a.length; };
    var spread = function (a) { return Math.max.apply(null, a) - Math.min.apply(null, a); };
    var ranges = [], means = [], parts = [], p;
    for (p = 0; p < n; p++) {
      var all = [];
      rows.forEach(function (ap) { var cell = ap.map(function (t) { return t[p]; }); ranges.push(spread(cell)); all = all.concat(cell); });
      parts.push(avg(all));
    }
    rows.forEach(function (ap) { means.push(avg([].concat.apply([], ap))); });
    var ev = avg(ranges) * GRR_K1[r], av2 = Math.pow(spread(means) * GRR_K2[m], 2) - ev * ev / (n * r), av = Math.sqrt(Math.max(0, av2));
    var grr = Math.sqrt(ev * ev + av * av), pv = spread(parts) * GRR_K3[n];
    return { rbar: avg(ranges), ev: ev, av: av, grr: grr, pv: pv, tv: Math.sqrt(grr * grr + pv * pv), means: means, ndc: Math.floor(1.41 * pv / grr) };
  };

  /* ---------- O-ring glands ---------- */
  /* All mm. cs = cross-section, id = ring inside diameter, seat = diameter the ring sits on, depth and width of the gland.
     A stretched ring gets thinner; the section is found by holding the rubber's volume constant. */
  C.oring = function (cs, id, seat, depth, width) {
    var stretch = (seat - id) / id, cs2 = stretch > 0 ? cs / Math.sqrt(1 + stretch * id / (id + cs)) : cs;
    return { stretch: stretch, cs: cs2, squeeze: (cs2 - depth) / cs2, fill: Math.PI * cs2 * cs2 / 4 / (depth * width) };
  };

  /* ---------- Living hinge ---------- */
  /* Fewest links so that neighbouring link corners clear each other with one laser cut between them.
     A link of thickness t and width w turned by a needs w cos a + t sin a of room. */
  C.hingeLinks = function (t, link, kerf, angleDeg) {
    var th = angleDeg * Math.PI / 180;
    for (var n = 1; n <= 2000; n++) { var a = th / n; if (a < Math.PI / 4 && link * Math.cos(a) + t * Math.sin(a) - link <= kerf) return n; }
    return NaN;
  };

  /* ---------- Sheet layout ---------- */
  /* Places rectangles on sheets using guillotine cuts (every cut runs edge to edge, as on a table saw).
     parts: [{w, h, qty, name}]. Returns {sheets: [[{x, y, w, h, name}]]} or {error: part}. */
  C.sheetLayout = function (W, H, kerf, parts, rotate) {
    var all = [], best = null;
    parts.forEach(function (p) { for (var i = 0; i < p.qty; i++) all.push({ w: p.w, h: p.h, name: p.name }); });
    var orders = [function (a, b) { return b.w * b.h - a.w * a.h; }, function (a, b) { return Math.max(b.w, b.h) - Math.max(a.w, a.h); }, function (a, b) { return b.h - a.h || b.w - a.w; }, function (a, b) { return b.w - a.w || b.h - a.h; }];
    for (var q = 0; q < all.length; q++) { var c = all[q], ok = (c.w <= W && c.h <= H) || (rotate && c.h <= W && c.w <= H); if (!ok) return { error: c }; }
    orders.forEach(function (order) {
      [0, 1].forEach(function (splitLong) {
        var sheets = [];
        all.slice().sort(order).forEach(function (p) {
          var pick = null;
          var look = function (s) {
            s.free.forEach(function (f, fi) {
              [[p.w, p.h]].concat(rotate ? [[p.h, p.w]] : []).forEach(function (d) {
                if (d[0] > f.w + 1e-9 || d[1] > f.h + 1e-9) return;
                var score = Math.min(f.w - d[0], f.h - d[1]);
                if (!pick || score < pick.score) pick = { s: s, fi: fi, w: d[0], h: d[1], score: score };
              });
            });
          };
          for (var i = 0; i < sheets.length && !pick; i++) look(sheets[i]);
          if (!pick) { var fresh = { free: [{ x: 0, y: 0, w: W, h: H }], placed: [] }; sheets.push(fresh); look(fresh); }
          var f = pick.s.free.splice(pick.fi, 1)[0], rw = f.w - pick.w - kerf, rh = f.h - pick.h - kerf;
          pick.s.placed.push({ x: f.x, y: f.y, w: pick.w, h: pick.h, name: p.name });
          var tall = splitLong ? rw > rh : rw <= rh; /* which offcut keeps the full length */
          if (rw > 0) pick.s.free.push({ x: f.x + pick.w + kerf, y: f.y, w: rw, h: tall ? f.h : pick.h });
          if (rh > 0) pick.s.free.push({ x: f.x, y: f.y + pick.h + kerf, w: tall ? pick.w : f.w, h: rh });
        });
        if (!best || sheets.length < best.length) best = sheets;
      });
    });
    return { sheets: best.map(function (s) { return s.placed; }), area: all.reduce(function (a, p) { return a + p.w * p.h; }, 0), count: all.length };
  };

  /* ---------- Units ---------- */
  /* Each unit is a factor to the group's base unit. Temperature is handled separately. */
  C.UNITS = {
    'Length': { mm: 1, 'µm': 0.001, m: 1000, 'in': 25.4, thou: 0.0254, ft: 304.8 },
    'Force': { N: 1, kN: 1000, lbf: 4.4482216, kgf: 9.80665 },
    'Torque': { 'N·m': 1, 'N·mm': 0.001, 'lbf·ft': 1.3558179, 'lbf·in': 0.1129848, 'kgf·cm': 0.0980665, 'ozf·in': 0.00706155 },
    'Pressure and stress': { MPa: 1, kPa: 0.001, GPa: 1000, bar: 0.1, psi: 0.006894757, ksi: 6.894757 },
    'Mass': { g: 1, kg: 1000, lb: 453.59237, oz: 28.349523 },
    'Speed and feed': { 'mm/s': 1, 'mm/min': 1 / 60, 'm/min': 1000 / 60, 'in/min': 25.4 / 60, 'ft/min': 304.8 / 60 },
    'Power': { W: 1, kW: 1000, hp: 745.6999 },
    'Temperature': { '°C': 1, '°F': 1, K: 1 }
  };
  C.unitGroup = function (unit) {
    for (var g in C.UNITS) if (Object.prototype.hasOwnProperty.call(C.UNITS[g], unit)) return g;
    return null;
  };
  C.convert = function (value, from, to) {
    var g = C.unitGroup(from);
    if (!g || g !== C.unitGroup(to)) return NaN;
    if (g === 'Temperature') {
      var c = from === '°C' ? value : from === '°F' ? (value - 32) / 1.8 : value - 273.15;
      return to === '°C' ? c : to === '°F' ? c * 1.8 + 32 : c + 273.15;
    }
    return value * C.UNITS[g][from] / C.UNITS[g][to];
  };

  /* ---------- What a person types into a number box ---------- */
  /* Plain numbers, sums, fractions and other units: "3/8 in", "1 3/8\"", "25.4/2", "5 ft 2 in"
     One unit at the end covers the whole sum. Returns the value in the box's own unit, or NaN. */
  var SAID = { '"': 'in', "''": 'in', inch: 'in', inches: 'in', "'": 'ft', feet: 'ft', foot: 'ft', mil: 'thou', mils: 'thou', um: 'µm', micron: 'µm', microns: 'µm', n: 'N', kn: 'kN', lbs: 'lb', mpa: 'MPa', gpa: 'GPa', c: '°C', f: '°F', nm: 'N·m', 'n·m': 'N·m', 'ft-lb': 'lbf·ft', 'ft lb': 'lbf·ft', 'in-lb': 'lbf·in', 'in lb': 'lbf·in', w: 'W', kw: 'kW', ipm: 'in/min', sfm: 'ft/min', '°c': '°C', '°f': '°F' };
  C.sum = function (text) {
    var t = String(text).match(/\d*\.?\d+(?:e[-+]?\d+)?|\d+\.|[-+*\/()]/gi) || [], i = 0;
    if (t.join('') !== String(text).replace(/\s+/g, '')) return NaN;
    var atom = function () { var k = t[i++], x; if (k === '-') return -atom(); if (k === '+') return atom(); if (k === '(') { x = add(); return t[i++] === ')' ? x : NaN; } return k === undefined ? NaN : parseFloat(k); };
    var mul = function () { var x = atom(); while (t[i] === '*' || t[i] === '/') x = t[i++] === '*' ? x * atom() : x / atom(); return x; };
    var add = function () { var x = mul(); while (t[i] === '+' || t[i] === '-') x = t[i++] === '+' ? x + mul() : x - mul(); return x; };
    var r = add();
    return i === t.length && isFinite(r) ? r : NaN;
  };
  C.parseEntry = function (text, unit) { var x = C.readEntry(text, unit); return isFinite(x) ? Number(x.toPrecision(12)) : NaN; };
  C.readEntry = function (text, unit) {
    var s = String(text == null ? '' : text).trim(), said = '', m, x, g;
    if (/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return parseFloat(s);
    s = s.replace(/[−–]/g, '-').replace(/×/g, '*').replace(/÷/g, '/').replace(/[″“”]/g, '"').replace(/[′‘’]/g, "'").replace(/μ/g, 'µ');
    s = s.replace(/(\d)?\s*([½¼¾⅛⅜⅝⅞])/g, function (a, d, f) { return (d ? d + ' ' : '') + { '½': '1/2', '¼': '1/4', '¾': '3/4', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8' }[f]; });
    s = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s) ? s.replace(/,/g, '') : s.replace(/(\d),(\d)/g, '$1.$2');
    var mixed = function (q, dash) { return q.replace(dash ? /(\d+)[\s-]+(\d+)\s*\/\s*(\d+)/g : /(\d+)\s+(\d+)\s*\/\s*(\d+)/g, '($1+$2/$3)'); };
    if ((m = /^(-?)\s*([\d.]+)\s*(?:ft|feet|foot|')\s*-?\s*([\d.][\d\s.\/-]*)(?:in|inch|inches|"|'')?$/i.exec(s))) { x = (parseFloat(m[2]) * 12 + C.sum(mixed(m[3], true))) * (m[1] ? -1 : 1); said = 'in'; }
    else {
      m = /^(.*?[\d.)])\s*([a-zµ°%"'][^\d()]*)$/i.exec(s);
      if (m) { s = m[1]; said = m[2].trim(); }
      said = Object.prototype.hasOwnProperty.call(SAID, said.toLowerCase()) ? SAID[said.toLowerCase()] : said;
      x = C.sum(mixed(s, said === 'in'));
    }
    if (!said || said === unit) return x;
    if (said === 'cm') { said = 'mm'; x *= 10; }
    g = C.unitGroup(unit);
    if (g === 'Force' && (said === 'kg' || said === 'lb')) said += 'f';
    if (!g && unit && unit.split(' ')[0] === said) return x;
    return g ? C.convert(x, said, unit) : NaN;
  };

  /* ---------- Going deeper: joints, wobble, springs, statistics ---------- */
  /* Stiffness of a bolt and of the parts it squeezes, threads all the way through the grip. l = grip, E = parts, Eb = bolt.
     The squeezed parts are taken as two 30° cones (Shigley eq. 8-22), head 1.5 d across. */
  C.jointStiffness = function (d, pitch, l, E, Eb) {
    var kb = C.stressArea(d, pitch) * Eb / l, km = 0.5774 * Math.PI * E * d / (2 * Math.log(5 * (0.5774 * l + 0.5 * d) / (0.5774 * l + 2.5 * d)));
    return { kb: kb, km: km, share: kb / (kb + km) };
  };
  /* First natural frequency in Hz of a beam with its load as a weight. own = the beam's own mass in kg, load in kg. mm, MPa, mm⁴. */
  C.beamHz = function (kind, load, own, length, E, I) {
    var stiff = E * I / Math.pow(length, 3) * 1000; /* N/m */
    if (/udl/.test(kind)) return { 'cant-udl': 3.5160, 'ss-udl': 9.8696, 'ff-udl': 22.3733 }[kind] / 2 / Math.PI * Math.sqrt(stiff / (load + own));
    var k = { 'cant-point': [3, 33 / 140], 'ss-point': [48, 17 / 35], 'ff-point': [192, 13 / 35] }[kind];
    return Math.sqrt(k[0] * stiff / (load + k[1] * own)) / 2 / Math.PI;
  };
  /* Combined (von Mises) stress at the bore of a pressed hub, open ends. */
  C.hubCombined = function (hoop, pressure) { return Math.sqrt(hoop * hoop + hoop * pressure + pressure * pressure); };
  /* Tensile strength of spring wire, A / d^m, Shigley table 10-4. */
  C.wireStrength = function (mat, d) {
    var t = { music: [[6.5, 2211, 0.145]], ss: [[2.5, 1867, 0.146], [5, 2065, 0.263], [10, 2911, 0.478]], bronze: [[0.6, 1000, 0], [2, 913, 0.028], [7.5, 932, 0.064]] }[mat];
    var r = t.filter(function (x) { return d <= x[0]; })[0];
    return r ? r[1] / Math.pow(d, r[2]) : NaN;
  };
  /* How far a spring can be squeezed before it bows sideways (Shigley eq. 10-10). Infinity = never. */
  C.springBuckle = function (free, meanDia, end, E, G) {
    var lam = end * free / meanDia, c1 = E / (2 * (E - G)), c2 = 2 * Math.PI * Math.PI * (E - G) / (2 * G + E), q = 1 - c2 / (lam * lam);
    return q < 0 ? Infinity : free * c1 * (1 - Math.sqrt(q));
  };
  /* Cutting force per area, Kienzle: kc1 × chip^-m, in N/mm². Average chip for a straight cutter taking width ae. */
  C.milling = function (dia, ae, ap, fz, feed, kc1, m) {
    var x = Math.min(1, ae / dia), arc = Math.acos(1 - 2 * x), avg = 2 * fz * x / arc, peak = x < 0.5 ? 2 * fz * Math.sqrt(x * (1 - x)) : fz, kc = kc1 * Math.pow(avg, -m), q = ap * ae * feed;
    return { chip: avg, peak: peak, kc: kc, removal: q / 1000, power: q * kc / 60000 };
  };
  C.normInv = function (p) { var lo = -9, hi = 9; for (var i = 0; i < 70; i++) { var z = (lo + hi) / 2; if (1 - C.normTail(z) < p) lo = z; else hi = z; } return (lo + hi) / 2; };
  /* The capability you can be 95 % sure of, after Bissell. */
  C.cpkFloor = function (cpk, n) { return cpk - 1.6449 * Math.sqrt(1 / (9 * n) + cpk * cpk / (2 * (n - 1))); };
  /* Anderson-Darling test for a normal shape, mean and spread estimated from the data. */
  C.andersonDarling = function (data) {
    var a = data.slice().sort(function (x, y) { return x - y; }), n = a.length, q = C.describe(a), s = 0;
    a.forEach(function (x, i) { var F = Math.min(1 - 1e-12, Math.max(1e-12, 1 - C.normTail((x - q.mean) / q.sd))), H = Math.min(1 - 1e-12, Math.max(1e-12, C.normTail((a[n - 1 - i] - q.mean) / q.sd))); s += (2 * i + 1) * (Math.log(F) + Math.log(H)); });
    var A = (-n - s / n) * (1 + 0.75 / n + 2.25 / n / n);
    var p = A >= 0.6 ? Math.exp(1.2937 - 5.709 * A + 0.0186 * A * A) : A > 0.34 ? Math.exp(0.9177 - 4.279 * A - 1.38 * A * A) : A > 0.2 ? 1 - Math.exp(-8.318 + 42.796 * A - 59.938 * A * A) : 1 - Math.exp(-13.436 + 101.14 * A - 223.73 * A * A);
    return { A: A, p: Math.max(0, Math.min(1, p)) };
  };
  /* Force to air-bend a sheet, N. Rm = tensile strength, V = die opening. */
  C.bendForce = function (Rm, t, length, V) { return 1.42 * Rm * t * t * length / V; };

  if (typeof module !== 'undefined' && module.exports) module.exports = C;
  else root.Calc = C;
})(typeof self !== 'undefined' ? self : this);

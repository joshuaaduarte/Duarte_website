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
  /* Torque from the short-form equation T = K F d. Returns preload in N and torque in N·m. */
  C.boltTorque = function (d, pitch, cls, pctProof, k) {
    var area = C.stressArea(d, pitch), sp = C.proof(cls, d);
    var preload = pctProof / 100 * sp * area;
    return { area: area, proof: sp, preload: preload, torque: k * preload * d / 1000 };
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
    var k = { 'cant-point': [1 / 3, 1], 'cant-udl': [1 / 8, 1 / 2], 'ss-point': [1 / 48, 1 / 4], 'ss-udl': [5 / 384, 1 / 8] }[kind];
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

  /* ---------- Stock weight ---------- */
  /* Cross-section area in mm² for common stock shapes. */
  C.stockArea = function (shape, a, b) {
    if (shape === 'flat') return a * b;
    if (shape === 'round') return Math.PI * a * a / 4;
    if (shape === 'tube') return Math.PI * (a * a - Math.pow(a - 2 * b, 2)) / 4;
    if (shape === 'square') return a * a - Math.pow(a - 2 * b, 2);
    if (shape === 'hex') return Math.sqrt(3) / 2 * a * a;
    return NaN;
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

  /* ---------- Wire ---------- */
  C.awgDiameter = function (awg) { return 0.127 * Math.pow(92, (36 - awg) / 39); };
  /* Resistance in ohms of a copper wire at 20 °C. Area in mm², length in m. */
  C.copperResistance = function (areaMm2, lengthM) { return 0.017241 * lengthM / areaMm2; };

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

  if (typeof module !== 'undefined' && module.exports) module.exports = C;
  else root.Calc = C;
})(typeof self !== 'undefined' ? self : this);

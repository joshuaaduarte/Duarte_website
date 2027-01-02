/* The working behind each tool, line by line, with the visitor's own numbers in it.
   This is a second calculation: it uses the plain formulas below and never calls the tool's own code, so
   `node checks.js` can compare the two. A line with `t` names the result tile it must agree with.

   WORK[id](v, D) returns [{ n: what, f: formula, c: numbers put in, r: result, u: unit, t: tile label, i: which number on that tile }]
   JOBS[id] is one real job, answered separately in Python and stored here as plain numbers.
   LINKS[id] are pages where a visitor can check the method. */
(function (root) {
  'use strict';
  var P = Math.PI, sqrt = Math.sqrt, sin = Math.sin, cos = Math.cos, tan = Math.tan, atan = Math.atan, rad = P / 180;
  var g = function (x, n) { if (!isFinite(x)) return '–'; var a = Math.abs(x); return a !== 0 && (a >= 1e7 || a < 1e-4) ? x.toExponential((n || 4) - 1) : String(Number(x.toPrecision(n || 5))); };
  var s = function (n, f, c, r, u, t, i) { return { n: n, f: f, c: c, r: r, u: u || '', t: t, i: i || 0 }; };
  var nums = function (x) { return (String(x).match(/-?\d*\.?\d+(?:e-?\d+)?/gi) || []).map(Number); };
  var mean = function (a) { return a.reduce(function (p, q) { return p + q; }, 0) / a.length; };
  var sd = function (a) { var m = mean(a); return sqrt(a.reduce(function (p, q) { return p + (q - m) * (q - m); }, 0) / (a.length - 1)); };
  var mrbar = function (a) { return mean(a.slice(1).map(function (x, i) { return Math.abs(x - a[i]); })); };
  var or = function (x, y) { return isFinite(x) ? x : y; };
  /* Equilibrium moisture content, Wood Handbook chapter 4, temperature in °C. */
  var emc = function (rh, T) {
    var h = rh / 100, W = 349 + 1.29 * T + 0.0135 * T * T, K = 0.805 + 0.000736 * T - 0.00000273 * T * T, K1 = 6.27 - 0.00938 * T - 0.000303 * T * T, K2 = 1.91 + 0.0407 * T - 0.000293 * T * T, kh = K * h;
    return 1800 / W * (kh / (1 - kh) + (K1 * kh + 2 * K1 * K2 * kh * kh) / (1 + K1 * kh + K1 * K2 * kh * kh));
  };
  /* Share of a normal spread below z, summed in small steps so it shares no code with the tools. */
  var below = function (z) { if (z > 7) return 1; if (z < -7) return 0; var n = 4000, h = (z + 8) / n, a = 0; for (var i = 0; i < n; i++) { var x = -8 + (i + 0.5) * h; a += Math.exp(-x * x / 2) * h; } return a / sqrt(2 * P); };
  /* Shelf sag worked in pounds and inches, where the tool works in newtons and millimetres. */
  function sagSteps(v) { var q = v.u === 'in' ? 1 : 1 / 25.4, L = (v.w - 2 * v.t) * q, b = (v.d - or(v.back, 0)) * q, t = v.t * q, P = L * 22.5 / 12, E = 8000 / 0.00689475729, I = b * t * t * t / 12, y = 1.8 * 5 * P * L * L * L / (384 * E * I); return [s('Books on one shelf', 'span × 22.5 lb per foot', g(L) + ' in × 22.5 / 12', P, 'lb'), s('Sag after years', '1.8 × 5 W L³ / (384 E I)', '1.8 × 5 × ' + g(P) + ' × ' + g(L) + '³ / (384 × ' + g(E) + ' × ' + g(I) + ')', y / q, v.u, 'Sag with')]; }
  var W = {
    fits: function (v, D) {
      var f = D.C.fit(v.size, v.hl, +v.hg, v.sl, +v.sg); /* the limits are table lookups, so there is nothing to recompute */
      var mid = (f.loosest + f.tightest) / 2, dev = sqrt(Math.pow(f.hole.hi - f.hole.lo, 2) + Math.pow(f.shaft.hi - f.shaft.lo, 2)) / 6, steps = [s('Limits from the ISO 286 table', 'hole ' + v.hl + v.hg + ', shaft ' + v.sl + v.sg, 'hole ' + g(f.hole.lo) + ' to ' + g(f.hole.hi) + ' µm, shaft ' + g(f.shaft.lo) + ' to ' + g(f.shaft.hi) + ' µm', NaN),
        s('Loosest', 'largest hole − smallest shaft', g(f.hole.hi) + ' − (' + g(f.shaft.lo) + ')', f.hole.hi - f.shaft.lo, 'µm', 'Loosest'),
        s('Tightest', 'smallest hole − largest shaft', g(f.hole.lo) + ' − (' + g(f.shaft.hi) + ')', f.hole.lo - f.shaft.hi, 'µm', 'Tightest')];
      if (f.loosest > 0 && f.tightest < 0) steps.push(s('Pairs with no gap', 'share of a normal spread below zero, tolerance = 6 standard deviations', 'middle ' + g(mid) + ', deviation ' + g(dev) + ' µm', below(-mid / dev) * 100, '%', 'Pairs that need'));
      return steps;
    },
    torque: function (v, D) {
      var m = D.C.metric(v.size), d = m.d, p = v.pitch === 'fine' ? m.fine : m.coarse, A = P / 4 * Math.pow(d - 0.9382 * p, 2), Sp = D.C.proof(v.cls, d), F = v.pct / 100 * Sp * A, K = v.k > 0 ? v.k : +v.cond;
      return [s('Thread stress area', 'A = π/4 × (d − 0.9382 p)²', 'π/4 × (' + d + ' − 0.9382 × ' + p + ')²', A, 'mm²'), s('Clamp load', 'F = target × proof strength × A', g(v.pct / 100) + ' × ' + Sp + ' × ' + g(A), F / 1000, 'kN', 'Clamp load'), s('Torque', 'T = K × F × d', K + ' × ' + g(F / 1000) + ' × ' + d, K * F * d / 1000, 'N·m', 'Tightening torque')].concat((function () {
        /* pulling and twisting the bolt at the same time, combined by von Mises */
        var R = D.C.boltStrength(v.cls, d), ds = d - 0.9382 * p, d2 = d - 0.64952 * p, mu = Math.max(0, (K * d - p / 2 / P) / (d2 / 2 / cos(30 * rad) + 0.65 * d)), per = p / 2 / P + mu * d2 / 2 / cos(30 * rad), eq = sqrt(1 / A / A + 3 * Math.pow(16 * per / P / ds / ds / ds, 2));
        return [s('Bolt stretches for good at', 'K × d × yield / combined stress per newton', K + ' × ' + d + ' × ' + R[1] + ' / ' + g(eq, 3), K * d * R[1] / eq / 1000, 'N·m'), s('Bolt snaps at', 'the same with its breaking strength', K + ' × ' + d + ' × ' + R[0] + ' / ' + g(eq, 3), K * d * R[0] / eq / 1000, 'N·m')];
      })());
    },
    holes: function (v, D) {
      var m = D.C.metric(v.size), p = v.pitch === 'fine' ? m.fine : m.coarse;
      return [s('Tap drill for the thread you asked for', 'drill = d − engagement × pitch / 76.98', m.d + ' − ' + v.pct + ' × ' + p + ' / 76.98', m.d - v.pct * p / 76.98, 'mm', 'Tap drill at'), s('Everyday tap drill', 'drill ≈ d − pitch', m.d + ' − ' + p, m.d - p, 'mm')];
    },
    motion: function (v) {
      var t = v.drive === 'belt' ? v.bp * v.teeth : v.lead;
      return [s('Travel per motor turn', v.drive === 'belt' ? 'belt pitch × pulley teeth' : 'screw lead', v.drive === 'belt' ? v.bp + ' × ' + v.teeth : g(v.lead), t, 'mm', 'Travel per rev'), s('Steps per mm', 'steps × microsteps / travel', v.spr + ' × ' + v.micro + ' / ' + g(t), v.spr * v.micro / t, '', 'Steps per mm'), s('Motor A', 'X + Y', g(v.dx) + ' + ' + g(v.dy), v.dx + v.dy, 'mm', 'Motor A'), s('Motor B', 'X − Y', g(v.dx) + ' − ' + g(v.dy), v.dx - v.dy, 'mm', 'Motor B')];
    },
    cpk: function (v) {
      var a = nums(v.data), m = mean(a), mr = mrbar(a), w = mr / 1.128, o = sd(a), lo = isFinite(v.lsl) ? m - v.lsl : Infinity, hi = isFinite(v.usl) ? v.usl - m : Infinity, near = Math.min(lo, hi);
      return [s('Average', 'sum / count', a.length + ' readings', m, '', 'Mean'), s('Short-term spread', 'average step between neighbours / 1.128', g(mr) + ' / 1.128', w), s('Distance to the nearer limit', 'min(upper − mean, mean − lower)', 'nearest limit from ' + g(m, 7), near), s('Cpk', 'distance / (3 × short-term spread)', g(near) + ' / (3 × ' + g(w) + ')', near / 3 / w, '', 'Cpk'), s('Ppk', 'distance / (3 × overall std deviation)', g(near) + ' / (3 × ' + g(o) + ')', near / 3 / o, '', 'Ppk')];
    },
    stack: function (v) {
      var n = 0, w = 0, q = 0, a = [], b = [];
      for (var i = 1; i <= 8; i++) if (isFinite(v['v' + i])) { var t = Math.abs(or(v['t' + i], 0)); n += (v['d' + i] === '-' ? -1 : 1) * v['v' + i]; w += t; q += t * t; a.push(v['d' + i] + ' ' + g(v['v' + i])); b.push(g(t)); }
      return [s('Nominal gap', 'add the + rows, subtract the − rows', a.join(' ').replace(/-/g, '−'), n, 'mm', 'Nominal gap'), s('Worst case', 'add every tolerance', b.join(' + '), w, 'mm'), s('Smallest gap, worst case', 'nominal − worst case', g(n) + ' − ' + g(w), n - w, 'mm', 'Worst case'), s('Statistical', '√(sum of tolerances²)', '√(' + b.join('² + ') + '²)', sqrt(q), 'mm'), s('Smallest gap, statistical', 'nominal − statistical', g(n) + ' − ' + g(sqrt(q)), n - sqrt(q), 'mm', 'RSS')].concat(isFinite(v.min) || isFinite(v.max) ? [s('Builds inside your limits', 'normal spread, statistical = 3 standard deviations', 'middle ' + g(n) + ', deviation ' + g(sqrt(q) / 3) + ' mm', q > 0 ? 100 * Math.max(0, below(3 * (or(v.max, Infinity) - n) / sqrt(q)) - below(3 * (or(v.min, -Infinity) - n) / sqrt(q))) : n >= or(v.min, -Infinity) && n <= or(v.max, Infinity) ? 100 : 0, '%')] : []);
    },
    feeds: function (v, D) {
      var c = D.CUT[v.mat], vc = v.vc > 0 ? v.vc : c[v.tool === 'carbide' ? 1 : 2], n = 1000 * vc / P / v.dia, r = v.max > 0 ? Math.min(n, v.max) : n, fz = v.fz > 0 ? v.fz : c[3] * v.dia;
      return [s('Ideal spindle speed', '1000 × surface speed / (π × diameter)', '1000 × ' + vc + ' / (π × ' + g(v.dia) + ')', n, 'rpm'), s('Speed used', 'the ideal, or your top speed if lower', v.max > 0 ? 'min(' + g(n) + ', ' + g(v.max) + ')' : g(n), r, 'rpm', 'Spindle speed'), s('Feed', 'rpm × flutes × chip load', g(r) + ' × ' + g(v.flutes) + ' × ' + g(fz), r * v.flutes * fz, 'mm/min', 'Feed rate')];
    },
    stitch: function (v) {
      var n = Math.max(1, Math.round(v.seam / v.pitch)), e = v.seam / n, t = Math.max(0, or(v.thick, 0)), b = Math.max(0, or(v.back, 0)), z = Math.max(0, or(v.tail, 0));
      return [s('Stitches', 'seam / spacing, rounded', g(v.seam) + ' / ' + g(v.pitch), n), s('Holes', 'stitches + 1', n + ' + 1', n + 1, '', 'Holes'), s('Even spacing', 'seam / stitches', g(v.seam) + ' / ' + n, e, 'mm', 'Spacing to land'), s('Thread', '2 × ((stitches + backstitches) × (spacing + thickness) + spare)', '2 × ((' + n + ' + ' + b + ') × (' + g(e) + ' + ' + t + ') + ' + z + ')', 2 * ((n + b) * (e + t) + z) / 1000, 'm', 'Thread to cut')];
    },
    press: function (v, D) {
      var h = D.SOLIDS[v.hub], q = D.SOLIDS[v.shaft], d = v.d, o = v.od, b = or(v.bore, 0), A = ((o * o + d * d) / (o * o - d * d) + h[2]) / (h[1] * 1000), B = ((d * d + b * b) / (d * d - b * b) - q[2]) / (q[1] * 1000), p = function (um) { return um / 1000 / (d * (A + B)); }, lo = p(v.imin), hi = p(v.imax), area = P * d * v.len;
      return [s('Give of the hub', '((D² + d²)/(D² − d²) + ν) / E', 'D ' + g(o) + ', d ' + g(d) + ', E ' + h[1] + ' GPa, ν ' + h[2], A, '1/MPa'), s('Give of the shaft', '((d² + b²)/(d² − b²) − ν) / E', 'bore ' + g(b) + ', E ' + q[1] + ' GPa, ν ' + q[2], B, '1/MPa'), s('Pressure, least interference', 'i / (d × (hub + shaft))', g(v.imin / 1000) + ' / (' + g(d) + ' × ' + g(A + B) + ')', lo, 'MPa', 'Contact pressure'), s('Torque held', 'μ × p × π d L × d/2', g(v.mu) + ' × ' + g(lo) + ' × ' + g(area) + ' × ' + g(d / 2), v.mu * lo * area * d / 2000, 'N·m', 'Torque it will hold'), s('Press force, most interference', 'μ × p × π d L', g(v.mu) + ' × ' + g(hi) + ' × ' + g(area), v.mu * hi * area / 1000, 'kN', 'Press force')];
    },
    chart: function (v) { var a = nums(v.data), m = mean(a), r = mrbar(a); return [s('Centre line', 'average', a.length + ' readings', m, '', 'Centre line'), s('Average moving range', 'average step between neighbours', (a.length - 1) + ' steps', r, '', 'Average moving range'), s('Upper limit', 'centre + 3 × range / 1.128', g(m, 6) + ' + 3 × ' + g(r) + ' / 1.128', m + 3 * r / 1.128, '', 'Upper limit'), s('Lower limit', 'centre − 3 × range / 1.128', g(m, 6) + ' − 3 × ' + g(r) + ' / 1.128', m - 3 * r / 1.128, '', 'Lower limit')]; },
    position: function (v) { var p = 2 * sqrt(v.dx * v.dx + v.dy * v.dy), b = v.mod === 'rfs' ? 0 : Math.max(0, v.mod === 'hole' ? v.act - v.mmc : v.mmc - v.act); return [s('Position', '2 × √(x² + y²)', '2 × √(' + g(v.dx) + '² + ' + g(v.dy) + '²)', p, 'mm', 'Position'), s('Bonus', v.mod === 'rfs' ? 'none without MMC' : 'how far the size is from MMC', v.mod === 'rfs' ? '0' : g(v.act) + ' and ' + g(v.mmc), b, 'mm'), s('Allowed', 'callout + bonus', g(v.tol) + ' + ' + g(b), v.tol + b, 'mm', 'Allowed')]; },
    sample: function (v) {
      var R = v.rel / 100, A = 1 - v.conf / 100, f = Math.round(or(v.fail, 0)), tail = function (n) { var t = Math.pow(R, n), q = t; for (var i = 1; i <= f; i++) { t *= (n - i + 1) / i * (1 - R) / R; q += t; } return q; }, n = f + 1;
      while (tail(n) > A && n < 200000) n++;
      return [f ? s('Rule', 'smallest n where the chance of ' + f + ' or fewer failures is at most 1 − confidence', 'R ' + g(R) + ', 1 − C = ' + g(A), n, 'parts', 'Parts to test') : s('Parts, no failures', 'ln(1 − confidence) / ln(reliability), rounded up', 'ln(' + g(A) + ') / ln(' + g(R) + ') = ' + g(Math.log(A) / Math.log(R)), n, 'parts', 'Parts to test'), s('Chance of passing by luck', 'if the parts were only just that reliable', n + ' parts', tail(n) * 100, '%')];
    },
    circle: function (v) { var r = v.pcd / 2, n = Math.round(v.n); return [s('Angle between holes', '360 / holes', '360 / ' + n, 360 / n, '°', 'Angle between'), s('Hole to hole', 'diameter × sin(180° / holes)', g(v.pcd) + ' × sin(' + g(180 / n) + '°)', v.pcd * sin(P / n), 'mm', 'Hole to hole'), s('First hole, X', 'centre + radius × cos(start angle)', g(or(v.cx, 0)) + ' + ' + g(r) + ' × cos(' + g(or(v.start, 0)) + '°)', or(v.cx, 0) + r * cos(or(v.start, 0) * rad), 'mm')]; },
    belt: function (v) { var r = v.z1 * v.pitch / 2 / P, R = v.z2 * v.pitch / 2 / P; if (r > R) { var x = r; r = R; R = x; } var a = Math.asin((R - r) / v.c), L = 2 * v.c * cos(a) + r * (P - 2 * a) + R * (P + 2 * a); return [s('Pitch radii', 'teeth × pitch / (2π)', g(v.z1) + ' and ' + g(v.z2) + ' teeth', NaN, g(r) + ' and ' + g(R) + ' mm'), s('Belt length wanted', '2 C cos a + r (π − 2a) + R (π + 2a)', 'C ' + g(v.c) + ', a = ' + g(a / rad) + '°', L, 'mm'), s('In teeth', 'length / pitch, rounded', g(L) + ' / ' + g(v.pitch), v.zb > 0 ? NaN : Math.round(L / v.pitch), v.zb > 0 ? 'using your stock belt' : 'teeth', v.zb > 0 ? undefined : 'Belt')]; },
    drive: function (v) { var w = v.rpm * 2 * P / 60, T = v.t * v.ratio; return [s('Power', 'torque × speed in rad/s', g(v.t) + ' × ' + g(w), v.t * w, 'W', 'Power'), s('Torque after the reduction', 'torque × ratio', g(v.t) + ' × ' + g(v.ratio), T, 'N·m', 'At the output'), s('Screw thrust', '2π × torque × efficiency / lead', '2π × ' + g(T) + ' × ' + g(v.eff / 100) + ' / ' + g(v.lead / 1000), 2 * P * T * v.eff / 100 / (v.lead / 1000), 'N', 'Leadscrew thrust'), s('Belt pull', 'torque / pulley radius', g(T) + ' / ' + g(v.teeth * v.bp / 2 / P / 1000), T / (v.teeth * v.bp / 2 / P / 1000), 'N', 'Belt pull')]; },
    move: function (v) { var ramp = v.v * v.v / v.a, tri = v.d < ramp, t = tri ? 2 * sqrt(v.d / v.a) : v.d / v.v + v.v / v.a; return [s('Distance used speeding up and slowing', 'speed² / acceleration', g(v.v) + '² / ' + g(v.a), ramp, 'mm'), s('Time', tri ? 'never reaches top speed: 2 × √(distance / acceleration)' : 'distance / speed + speed / acceleration', tri ? '2 × √(' + g(v.d) + ' / ' + g(v.a) + ')' : g(v.d) + ' / ' + g(v.v) + ' + ' + g(v.v) + ' / ' + g(v.a), t, 's', 'Move time')]; },
    inch: function (v, D) { var r = D.INCH.filter(function (x) { return x[0] === v.size; })[0], tpi = +v.size.split('-').pop(); return [s('Pitch', '25.4 / threads per inch', '25.4 / ' + tpi, 25.4 / tpi, 'mm', 'Pitch'), s('Thread depth the tap drill leaves', '76.98 × (major − drill) / pitch', '76.98 × (' + r[1] + ' − ' + r[3] + ') × ' + tpi, 76.98 * (r[1] - r[3]) * tpi, '% engagement')]; },
    bend: function (v) { var a = v.ang * rad, ba = a * (v.r + v.k * v.t), dd = 2 * tan(a / 2) * (v.r + v.t) - ba; return [s('Bend allowance', 'angle × (R + K T)', g(a) + ' × (' + g(v.r) + ' + ' + g(v.k) + ' × ' + g(v.t) + ')', ba, 'mm', 'Bend allowance'), s('Bend deduction', '2 tan(angle/2) × (R + T) − allowance', '2 × ' + g(tan(a / 2)) + ' × ' + g(v.r + v.t) + ' − ' + g(ba), dd, 'mm', 'Bend deduction'), s('Flat length', 'leg 1 + leg 2 − deduction', g(v.l1) + ' + ' + g(v.l2) + ' − ' + g(dd), v.l1 + v.l2 - dd, 'mm', 'Flat length')]; },
    yield: function (v) { var a = nums(v.steps), r = a.reduce(function (p, y) { return p * y / 100; }, 1), o = []; if (a.length) o.push(s('Line yield', 'multiply the step yields', a.map(function (y) { return g(y / 100); }).join(' × '), r * 100, '%', 'Rolled throughput')); if (v.cpk > 0) o.push(s('Cpk to sigma', '3 × Cpk', '3 × ' + g(v.cpk), 3 * v.cpk, 'sigma to the nearer limit'), s('Fallout', 'area of the normal curve past that point', 'one side', NaN)); return o; },
    compare: function (v) { var a = nums(v.a), b = nums(v.b), se = sqrt(Math.pow(sd(a), 2) / a.length + Math.pow(sd(b), 2) / b.length), d = mean(b) - mean(a); return [s('Shift', 'mean after − mean before', g(mean(b)) + ' − ' + g(mean(a)), d, '', 'Shift in the mean'), s('Uncertainty of the shift', '√(s₁²/n₁ + s₂²/n₂)', '√(' + g(sd(a), 3) + '²/' + a.length + ' + ' + g(sd(b), 3) + '²/' + b.length + ')', se), s('t', 'shift / uncertainty', g(d) + ' / ' + g(se), d / se)]; },
    wire: function (v) { var d = 0.127 * Math.pow(92, (36 - v.awg) / 39), A = P * d * d / 4, R = 0.017241 * 2 * v.len / A; return [s('Wire area', 'π/4 × (0.127 × 92^((36 − AWG)/39))²', 'AWG ' + v.awg + ', Ø' + g(d, 3) + ' mm', A, 'mm²'), s('Resistance, there and back', '0.01724 × 2 × length / area', '0.01724 × 2 × ' + g(v.len) + ' / ' + g(A), R, 'Ω'), s('Drop', 'current × resistance', g(v.amps) + ' × ' + g(R), v.amps * R, 'V', 'Voltage drop'), s('Heat', 'current² × resistance', g(v.amps) + '² × ' + g(R), v.amps * v.amps * R, 'W', 'Heat in the wire')]; },
    grr: function (v) {
      var m = +v.m, r = +v.r, L = String(v.data).split('\n').filter(function (l) { return l.trim(); }).map(nums), n = L[0].length, R = [], X = [], pm = [];
      for (var a = 0; a < m; a++) { var B = L.slice(a * r, a * r + r); X.push(mean([].concat.apply([], B))); for (var p = 0; p < n; p++) { var c = B.map(function (l) { return l[p]; }); R.push(Math.max.apply(null, c) - Math.min.apply(null, c)); } }
      for (p = 0; p < n; p++) pm.push(mean(L.map(function (l) { return l[p]; })));
      var span = function (q) { return Math.max.apply(null, q) - Math.min.apply(null, q); }, K1 = r === 3 ? 0.5908 : 0.8862, K2 = m === 3 ? 0.5231 : 0.7071, K3 = [0, 0, 0.7071, 0.5231, 0.4467, 0.403, 0.3742, 0.3534, 0.3375, 0.3249, 0.3146][n];
      var ev = mean(R) * K1, av = sqrt(Math.max(0, Math.pow(span(X) * K2, 2) - ev * ev / (n * r))), G = sqrt(ev * ev + av * av), pv = span(pm) * K3, tv = sqrt(G * G + pv * pv);
      return [s('Repeatability', 'average range × K1', g(mean(R)) + ' × ' + K1, ev, '', 'Repeatability'), s('Reproducibility', '√((spread of appraisers × K2)² − EV²/(n r))', '√((' + g(span(X)) + ' × ' + K2 + ')² − ' + g(ev) + '²/' + n * r + ')', av, '', 'Reproducibility'), s('Part to part', 'spread of part averages × K3', g(span(pm)) + ' × ' + K3, pv, '', 'Part to part'), s('Gage R&R', '√(EV² + AV²) / total', g(G) + ' / ' + g(tv), G / tv * 100, '%', 'Gage R&R')];
    },
    oring: function (v) { var e = v.seat / v.id, q = Math.max(0, (v.seat - v.id) / (v.id + v.cs)), c = v.cs / sqrt(1 + q), A = P * c * c / 4; return [s('Stretch', 'seat / ring − 1', g(v.seat) + ' / ' + g(v.id) + ' − 1', (e - 1) * 100, '%', 'Stretch'), s('Section once stretched', 'section / √(1 + growth at its middle), the volume stays the same', g(v.cs) + ' / √' + g(1 + q), c, 'mm', 'Section once'), s('Squeeze', '1 − depth / section', '1 − ' + g(v.depth) + ' / ' + g(c), (1 - v.depth / c) * 100, '%', 'Squeeze'), s('Fill', 'ring area / groove area', g(A) + ' / (' + g(v.depth) + ' × ' + g(v.width) + ')', A / v.depth / v.width * 100, '%', 'Gland fill')]; },
    ktest: function (v) { var a = v.ang * rad, d = v.l1 + v.l2 - v.flat, b = 2 * tan(a / 2) * (v.r + v.t) - d; return [s('Deduction', 'leg 1 + leg 2 − strip', g(v.l1) + ' + ' + g(v.l2) + ' − ' + g(v.flat), d, 'mm', 'Bend deduction'), s('Allowance', '2 tan(angle/2) × (R + T) − deduction', '2 × ' + g(tan(a / 2)) + ' × ' + g(v.r + v.t) + ' − ' + g(d), b, 'mm', 'Bend allowance'), s('K-factor', '(allowance / angle − R) / T', '(' + g(b) + ' / ' + g(a) + ' − ' + g(v.r) + ') / ' + g(v.t), (b / a - v.r) / v.t, '', 'K-factor')]; },
    flap: function (v) { var q = { byj: 32 * 567424 / 8910, byj64: 2048, nema: 200 }[v.motor], S = q * v.micro * v.gear, n = Math.round(v.n); return [s('Steps per drum turn', 'motor steps × microsteps × gearing', g(q, 7) + ' × ' + v.micro + ' × ' + g(v.gear), S), s('Steps per flap', 'steps per turn / flaps', g(S, 7) + ' / ' + n, S / n, '', 'Steps per flap'), s('Hinge circle', 'flaps × (thickness + play) / π', n + ' × ' + g(v.ft + or(v.cl, 0)) + ' / π', n * (v.ft + or(v.cl, 0)) / P, 'mm', 'Smallest hinge'), s('Longest flip', '60 / rpm × (flaps − 1) / flaps', '60 / ' + g(v.rpm) + ' × ' + (n - 1) + ' / ' + n, 60 / v.rpm * (n - 1) / n, 's', 'Longest flip')]; },
    materials: function (v, D) {
      var m = D.C.material(v.m1), m2 = D.C.material(v.m2), a = [], S = v.stress, top = m && (m.sy || m.su); if (!m) return a;
      if (S > 0) a.push(s(m.name + ', margin', (m.sy ? 'yield' : 'tensile') + ' / your stress', g(top) + ' / ' + g(S), top / S, '×', m.name));
      if (S > 0 && m.sy && !m.ey && S <= m.su) { var u = D.C.neckStrain(m), N = Math.log((u - m.su / m.E / 1000) / 0.002) / Math.log(m.su / m.sy); a.push(s('Curve exponent', 'ln(plastic strain at tensile / 0.002) / ln(tensile / yield)', 'ln(' + g(u - m.su / m.E / 1000) + ' / 0.002) / ln(' + m.su + ' / ' + m.sy + ')', N, '')); a.push(s('Stretch at your stress', 'S / E + 0.002 × (S / yield)^n', g(S) + ' / ' + g(m.E * 1000) + ' + 0.002 × (' + g(S) + ' / ' + m.sy + ')^' + g(N, 3), 100 * (S / m.E / 1000 + 0.002 * Math.pow(S / m.sy, N)), '%')); }
      if (m2 && m2 !== m) { var j = D.C.JOBS[v.job], q = function (x) { return j[1] === 'E' ? x.E : x.sy || x.su; }, e = { '0.5': '^1/2', '1': '' }[j[0]]; if (e === undefined) e = j[0] > 0.5 ? '^2/3' : '^1/3'; a.push(s(m2.name + ', weight for the job', 'ratio of density / ' + (j[1] === 'E' ? 'stiffness' : 'strength') + e, '(' + m2.rho + ' / ' + q(m2) + e + ') / (' + m.rho + ' / ' + q(m) + e + ')', m2.rho / m.rho * Math.pow(q(m) / q(m2), j[0]), '× ' + m.name)); }
      return a;
    },
    bookcase: function (v) { var n = Math.round(v.n), k = or(v.kick, 0); return [s('Clear span', 'width − 2 × board', g(v.w) + ' − 2 × ' + g(v.t), v.w - 2 * v.t, v.u, 'Clear span'), s('Shelf length', 'span + 2 × groove', g(v.w - 2 * v.t) + ' + 2 × ' + g(or(v.dado, 0)), v.w - 2 * v.t + 2 * or(v.dado, 0), v.u, 'Shelf length'), s('Clear height', '(height − kick − all boards) / openings', '(' + g(v.h) + ' − ' + g(k) + ' − ' + (n + 2) + ' × ' + g(v.t) + ') / ' + (n + 1), (v.h - k - (n + 2) * v.t) / (n + 1), v.u, 'Clear height')].concat(sagSteps(v)); },
    table: function (v, D) { var c = D.C.WOODS[v.sp][2], a = emc(v.lo, 21), b = emc(v.hi, 21); return [s('Leg', 'height − top', g(v.h) + ' − ' + g(v.t), v.h - v.t, v.u, 'Leg length'), s('Long apron', 'top − 2 overhangs − 2 legs + 2 tenons', g(v.l) + ' − ' + g(2 * v.over) + ' − ' + g(2 * v.leg) + ' + ' + g(2 * v.ten), v.l - 2 * v.over - 2 * v.leg + 2 * v.ten, v.u), s('Moisture change', 'Wood Handbook equation', g(a, 3) + ' to ' + g(b, 3) + ' %', b - a, '%'), s('Movement', 'width × coefficient × change', g(v.w) + ' × ' + c + ' × ' + g(b - a), v.w * c * (b - a), v.u, 'Top moves')]; },
    journal: function (v) { var m = v.edge + or(v.ease, 0), z = v.th + P / 2 * v.lt, H = v.h + 2 * m; return [s('Height', 'notebook + 2 × (stitch line + ease)', g(v.h) + ' + 2 × ' + g(m), H, 'mm', 'Outside piece', 1), s('Spine', 'thickness + π/2 × leather', g(v.th) + ' + 1.571 × ' + g(v.lt), z, 'mm', 'Spine'), s('Width', '2 × (notebook + stitch line + ease) + spine', '2 × ' + g(v.w + m) + ' + ' + g(z), 2 * (v.w + m) + z, 'mm', 'Outside piece'), s('Seam', '(height − 2 edges) + 2 × (pocket − edge)', g(H - 2 * v.edge) + ' + 2 × ' + g(v.pocket - v.edge), H - 2 * v.edge + 2 * (v.pocket - v.edge), 'mm', 'Seam per')]; },
    battery: function (v) { var T = v.every * 60, a = v.act * v.sec / T, z = v.sleep / 1000 * (T - v.sec) / T, I = a + z, Q = v.cap * v.use / 100; return [s('Awake, averaged', 'current × seconds awake / interval', g(v.act) + ' × ' + g(v.sec) + ' / ' + g(T), a, 'mA'), s('Asleep, averaged', 'current × seconds asleep / interval', g(v.sleep / 1000) + ' × ' + g(T - v.sec) + ' / ' + g(T), z, 'mA'), s('Average', 'awake + asleep', g(a) + ' + ' + g(z), I < 1 ? I * 1000 : I, I < 1 ? 'µA' : 'mA', 'Average current'), s('Without self-discharge', 'usable charge / average / 24', g(Q) + ' / ' + g(I) + ' / 24', Q / I / 24, 'days'), s('With self-discharge', 'ln(1 + k Q / I) / k', 'k from ' + g(or(v.self, 0)) + ' % a month', NaN)]; },
    mirror: function (v) { var q = v.asp.split(':').map(Number), h = sqrt(q[0] * q[0] + q[1] * q[1]), d = v.diag * 25.4, w = d * (v.way === 'p' ? q[1] : q[0]) / h, m = v.gw * v.gh / 1e6 * v.gt * v.mat; return [s('Picture width as mounted', 'diagonal × side / √(a² + b²)', g(d) + ' × ' + (v.way === 'p' ? q[1] : q[0]) + ' / ' + g(h), w, 'mm', 'Picture size'), s('Mirror weight', 'area in m² × thickness × ' + v.mat, g(v.gw * v.gh / 1e6) + ' × ' + g(v.gt) + ' × ' + v.mat, m, 'kg'), s('On the wall', 'mirror + everything else', g(m) + ' + ' + g(or(v.kg, 0)), m + or(v.kg, 0), 'kg', 'Weight on'), s('Frame rail', 'mirror − 2 lips + 2 faces', g(v.gw) + ' − ' + g(2 * v.lip) + ' + ' + g(2 * v.face), v.gw - 2 * v.lip + 2 * v.face, 'mm', 'Frame rails')]; },
    rail: function (v) { var n = Math.round(v.n), b = Math.round(or(v.bn, 0)), o = []; if (n > 1) o.push(s('Hook spacing', '(width − 2 ends) / (hooks − 1)', '(' + g(v.w) + ' − ' + g(2 * v.edge) + ') / ' + (n - 1), (v.w - 2 * v.edge) / (n - 1), 'mm', 'Hook spacing')); if (b) o.push(s('Wood between bowls', '(width − bowls) / (bowls + 1)', '(' + g(v.w) + ' − ' + b + ' × ' + g(v.bd) + ') / ' + (b + 1), (v.w - b * v.bd) / (b + 1), 'mm', 'Wood between')); if (v.kg > 0 && v.reach > 0 && v.up > 0 && v.sc >= 1) o.push(s('Pull on each screw', 'load × reach / height / screws', g(n * v.kg) + ' × ' + g(v.reach) + ' / ' + g(v.up) + ' / ' + Math.round(v.sc), n * v.kg * v.reach / v.up / Math.round(v.sc), 'kg', 'Pull on')); if (v.dia > 0 && v.len > 0) o.push(s('Allowed per screw', '2850 × G² × diameter × thread, in inches and pounds', '2850 × 0.42² × ' + g(v.dia / 25.4) + ' × ' + g(v.len / 25.4), 2850 * 0.1764 * v.dia / 25.4 * v.len / 25.4 * 0.45359237, 'kg', 'Allowed per')); return o; }
  };

  /* JOBS: one realistic job per tool. The answers were worked out in Python, not with this code. want: [tile, answer, tolerance] */
  var J = {
    fits: {"q": "20 mm dowel sliding in a reamed hole, H7/g6", "set": {"size": 20, "hl": "H", "hg": "7", "sl": "g", "sg": "6"}, "want": [["Loosest", 41, 0.5], ["Tightest", 7, 0.5]]},
    torque: {"q": "Dry stainless A2-70 M6 screws into a bracket", "set": {"size": "M6", "cls": "A2-70", "cond": "0.20", "pct": 75}, "want": [["Tightening torque", 8.149948558468948, 0.05], ["Clamp load", 6.791623798724123, 0.05]]},
    holes: {"q": "What drill do I use to tap M4, and to clear it?", "set": {"size": "M4"}, "want": [["Tap drill, standard", 3.3, 1e-06], ["Clearance, normal", 4.5, 1e-06]]},
    motion: {"q": "NEMA 17, 1/16 step, 20 tooth GT2 pulley: steps per mm?", "set": {"drive": "belt", "spr": "200", "micro": "16", "bp": 2, "teeth": 20}, "want": [["Steps per mm", 80.0, 1e-06]]},
    cpk: {"q": "15 bores measured in order, spec 10 ± 0.1", "set": {"data": "10.02 9.98 10.05 10.01 9.97 10.03 10.0 9.96 10.04 10.01 9.99 10.02 10.06 9.98 10.0", "lsl": 9.9, "usl": 10.1}, "want": [["Cpk", 0.7811096774193517, 0.006], ["Ppk", 1.0457246538547196, 0.006]]},
    stack: {"q": "Two 3 mm spacers and a 6 mm bearing in a 12.3 mm pocket: will it rattle or bind?", "set": {"n1": "Pocket", "d1": "+", "v1": 12.3, "t1": 0.1, "n2": "Spacer", "d2": "-", "v2": 3, "t2": 0.05, "n3": "Bearing", "d3": "-", "v3": 6, "t3": 0.12, "n4": "Spacer", "d4": "-", "v4": 3, "t4": 0.05, "v5": "", "t5": "", "min": 0.1}, "want": [["Nominal gap", 0.3, 1e-06], ["Worst case", -0.02, 1e-06], ["RSS", 0.12853571800517752, 0.001]]},
    feeds: {"q": "1/4 in two-flute carbide bit in hardwood on an 18,000 rpm router", "set": {"mat": "wood", "tool": "carbide", "dia": 6.35, "flutes": 2, "max": 18000}, "want": [["Spindle speed", 18000, 1]]},
    stitch: {"q": "300 mm wallet seam, 4 mm chisels, 2.4 mm total leather", "set": {"seam": 300, "pitch": 4, "thick": 2.4, "back": 2, "tail": 100}, "want": [["Thread to cut", 1.1856, 0.006], ["Holes", 76, 0.1]]},
    press: {"q": "20 mm steel pin pressed into a 40 mm steel hub, H7/p6-ish, 14 to 35 µm", "set": {"d": 20, "od": 40, "bore": 0, "len": 15, "imin": 14, "imax": 35, "hub": "steel", "shaft": "steel", "mu": 0.12}, "want": [["Press force", 14.844025288211773, 0.1], ["Torque it will hold", 59.376101152847085, 0.5]]},
    chart: {"q": "Did the last bore jump, or is that normal?", "set": {"data": "10.02 9.98 10.05 10.01 9.97 10.03 10.0 9.96 10.04 10.01 9.99 10.02 10.2"}, "want": [["Upper limit", 10.16783846153846, 0.001]]},
    position: {"q": "Hole is 0.08 off in X and 0.05 in Y, Ø0.2 at MMC, hole measures 6.10 with MMC 6.00", "set": {"dx": 0.08, "dy": 0.05, "tol": 0.2, "mod": "hole", "mmc": 6, "act": 6.1}, "want": [["Position", 0.18867962264113208, 0.001], ["Allowed", 0.3, 1e-06]]},
    sample: {"q": "How many parts for 90 % reliability, 90 % confidence, no failures?", "set": {"rel": 90, "conf": 90, "fail": 0, "n": 22, "x": 0}, "want": [["Parts to test", 22, 0.1], ["22 tested, 0 failed", 90.06280202112785, 0.02]]},
    circle: {"q": "4 holes on a 70 mm circle, first at 45°", "set": {"n": 4, "pcd": 70, "start": 45}, "want": [["Hole to hole", 49.49747468305832, 0.001]]},
    belt: {"q": "GT2, 20 and 40 teeth, 100 mm apart: which belt?", "set": {"pitch": 2, "z1": 20, "z2": 40, "c": 100}, "want": [["Belt", 130, 0.1]]},
    drive: {"q": "0.5 N·m motor at 600 rpm on a 5 mm ball screw, 90 % efficient", "set": {"t": 0.5, "rpm": 600, "ratio": 1, "lead": 5, "eff": 90}, "want": [["Power", 31.41592653589793, 0.06], ["Leadscrew thrust", 565.4866776461628, 1]]},
    move: {"q": "200 mm at 300 mm/s, 2000 mm/s²", "set": {"d": 200, "v": 300, "a": 2000}, "want": [["Move time", 0.8166666666666667, 0.002]]},
    inch: {"q": "Tap drill for 1/4-20", "set": {"size": "1/4-20"}, "want": [["Tap drill", 7, 0.1]]},
    bend: {"q": "L bracket 30 × 50 mm in 1.5 mm steel, 1.5 mm radius", "set": {"t": 1.5, "r": 1.5, "ang": 90, "k": 0.42, "l1": 30, "l2": 50}, "want": [["Flat length", 77.34579617607312, 0.01]]},
    yield: {"q": "Four steps at 98, 97, 99 and 95 %", "set": {"steps": "98 97 99 95"}, "want": [["Rolled throughput yield", 89.40393, 0.006]]},
    compare: {"q": "Six parts before a fixture change and six after", "set": {"a": "5.1 5.3 5.2 5.4 5.2 5.3", "b": "5.0 4.9 5.1 5.0 4.8 5.0"}, "want": [["Shift in the mean", -0.2833333333333332, 0.001]]},
    wire: {"q": "5 m of LED strip feed, 12 V, 3 A, 22 AWG", "set": {"volts": 12, "amps": 3, "len": 5, "awg": "22"}, "want": [["Voltage drop", 1.5888665803053266, 0.01]]},
    grr: {"q": "Keep the example study", "set": {}, "want": [["Gage R&R", 26.68, 0.1]]},
    oring: {"q": "2 mm cord, 20 mm ID ring on a 20.4 mm groove", "set": {"type": "radial", "cs": 2, "id": 20, "seat": 20.4, "depth": 1.6, "width": 2.7}, "want": [["Squeeze", 19.203960493103367, 0.3], ["Stretch", 2, 0.01]]},
    ktest: {"q": "1.5 mm strip, 80 long, bends to 31.4 and 51.1", "set": {"t": 1.5, "r": 1.5, "ang": 90, "flat": 80, "l1": 31.4, "l2": 51.1}, "want": [["K-factor", 0.48544613552435667, 0.001]]},
    flap: {"q": "45 flaps on a 28BYJ-48 with half steps", "set": {"n": 45, "micro": "2"}, "want": [["Steps per flap", 90.57272888888889, 0.001]]},
    materials: {"q": "A bracket sees 250 MPa. Does 6061-T6 or annealed 304 spring back?", "set": {"m1": "6061", "m2": "304", "m3": "none", "m4": "none", "stress": 250}, "want": [["6061-T6", 1.104, 0.006], ["304 stainless", 0.86, 0.006]]},
    bookcase: {"q": "30 × 48 in bookshelf, 3 shelves", "set": {"u": "in", "w": 30, "h": 48, "d": 11.5, "t": 0.75, "n": 3, "dado": 0.25, "kick": 3, "back": 0.25}, "want": [["Clear height per shelf", 10.3125, 0.006], ["Shelf length to cut", 29, 1e-06]]},
    table: {"q": "48 × 24 in oak top", "set": {"u": "in", "l": 48, "w": 24, "sp": "redoak"}, "want": [["Top moves across its width", 0.513648, 0.02]]},
    journal: {"q": "A6 notebook, 12 mm thick", "set": {"w": 105, "h": 148, "th": 12}, "want": [["Outside piece", 235.51327412287185, 0.6]]},
    battery: {"q": "Dev board at 3.8 mA asleep, reading hourly", "set": {"sleep": 3800}, "want": [["Average current", 3.9613888888888886, 0.01]]},
    mirror: {"q": "27 in monitor behind 500 × 750 mm glass", "set": {"diag": 27, "gw": 500, "gh": 750, "gt": 4}, "want": [["Picture size", 336.2211581400089, 0.6], ["Weight on the wall", 8.75, 0.06]]},
    rail: {"q": "1200 mm rail, 7 hooks, 100 mm ends", "set": {"w": 1200, "n": 7, "edge": 100}, "want": [["Hook spacing", 166.66666666666666, 0.06]]}
  };
  var L = {
    fits: [["How ISO limits and fits work (Roy Mech)", "https://www.roymech.co.uk/Useful_Tables/ISO_Tolerances/how-to-use-iso-tolerances/"], ["ISO limits tables, H7 and g6 (Simply Bearings)", "https://simplybearings.co.uk/shop/Info-Pages-ISO-Limits/c4746_4779/index.html"]],
    torque: [["Torque and tension for metric bolts (Fastenal, PDF)", "https://crafter.fastenal.com/static-assets/pdfs/technical-resources/Torque-Tension-Relationship-for-Metric-Fasteners-Property-Class-4.6-8.8-10.9-12.9.pdf"]],
    holes: [["ISO 273 clearance holes, scope", "https://www.iso.org/standard/4183.html"]],
    motion: [["CoreXY motion (Firgelli)", "https://www.firgelliauto.com/blogs/mechanisms/corexy"], ["Steps per mm worked through (Duet3D forum)", "https://forum.duet3d.com/topic/23897/calculating-steps-per-mm/3"]],
    stack: [["Expansion coefficients (Engineering ToolBox)", "https://engineeringtoolbox.com/linear-expansion-coefficients-d_95.html"]],
    cpk: [["Process capability (NIST handbook)", "https://itl.nist.gov/div898/handbook/pmc/section1/pmc16.htm"]],
    chart: [["Individuals control charts (NIST handbook)", "https://itl.nist.gov/div898/handbook/pmc/section3/pmc322.htm"]],
    feeds: [["Feeds and speeds (University of Pennsylvania)", "https://medesign.seas.upenn.edu/index.php/Guides/FeedsAndSpeeds"]],
    stitch: [["Thread length by thickness (Leatherworker forum)", "https://leatherworker.net/forum/topic/59331-thread-length-per-thickness-and-stitch-length"]],
    press: [["Interference fit formulas (Tribonet)", "https://www.tribonet.org/calculators/interference-shrink-press-fit-design-suite/"]],
    position: [["True position and MMC bonus (Wevolver)", "https://www.wevolver.com/article/true-position-in-gdt-formula-tolerance-zones-and-mmc"]],
    sample: [["Success-run sample sizes (Quality Digest)", "https://qualitydigest.com/node/35963"]],
    belt: [["Timing belt calculator (Carnegie Mellon)", "https://courses.ideate.cmu.edu/16-223/f2023/text/code/timing-belt-calculator.html"]],
    bend: [["K-factors for the press brake (The Fabricator)", "https://thefabricator.com/thefabricator/article/bending/calculating-k-factors-for-the-press-brake"]],
    ktest: [["K-factors for the press brake (The Fabricator)", "https://thefabricator.com/thefabricator/article/bending/calculating-k-factors-for-the-press-brake"]],
    wire: [["Copper wire table (HyperPhysics)", "https://hyperphysics.gsu.edu/hbase/Tables/wirega.html"]],
    grr: [["Standard gage R&R study (Apple Rubber, PDF)", "https://www.applerubber.com/quality/src/Standard-Gage-R-R.pdf"]],
    oring: [["O-ring basics (Apple Rubber, PDF)", "https://www.applerubber.com/src/pdf/section3-o-ring-basics.pdf"], ["Gland design (Marco Rubber, PDF)", "https://www.marcorubber.com/assets/site/userAssets/file/O-Ring_Gland_General_Design_Considerations02.pdf"]],
    flap: [["28BYJ-48 steps per turn (Arduino forum)", "https://forum.arduino.cc/t/28byj-48-steps-per-revolution/876716"]],
    materials: [["Curve method from MMPDS (LearnFEA)", "https://learnfea.com/stress-strain-curve-approximation-2/"], ["A36 steel (AZoM)", "https://www.azom.com/article.aspx?ArticleID=6117"], ["4140 steel (MatWeb)", "https://matweb.com/search/DataSheet.aspx?MatGUID=07d1795c3f034c97b52cccda78ae1409"], ["5052-H32 (Aerospace Metals, PDF)", "https://www.aerospacemetals.com/wp-content/uploads/2023/06/Aluminum-5052-H32.pdf"], ["2024-T3 (Aerospace Metals, PDF)", "https://www.aerospacemetals.com/wp-content/uploads/2023/06/Aluminum-2024-T3.pdf"], ["Ti-6Al-4V (AZoM)", "https://www.azom.com/properties.aspx?ArticleID=1547"], ["Zytel 101L nylon (Protolabs, PDF)", "https://protolabs.com/media/tcebrq5j/zytel-101l.pdf"], ["Terluran GP-22 ABS (Protolabs, PDF)", "https://protolabs.com/media/wyxjrany/terluran-gp-22.pdf"], ["PEEK 450G (Victrex)", "https://www.victrex.com/en/downloads/datasheets/victrex-peek-450g"], ["Lexan 9034 sheet (Boedeker)", "https://www.boedeker.com/Product/Lexan-9034"]],
    bookcase: [["Shelf sag and book loads (WoodBin)", "https://woodbin.com/calcs/sagulator/"]],
    table: [["Wood Handbook (USDA Forest Service)", "https://research.fs.usda.gov/treesearch/37419"]],
    battery: [["ESP32 power use (JLCPCB)", "https://jlcpcb.com/blog/esp32-power-consumption-explained"], ["Self-discharge (Wikipedia)", "https://en.wikipedia.org/wiki/Self-discharge"]],
    mirror: [["Glass physical properties (Viridian)", "https://issuu.com/viridianglassnz/docs/glass-physical-properties"]],
    rail: [["Wood screw withdrawal loads (Engineering ToolBox)", "https://www.engineeringtoolbox.com/wood-screws-allowable-withdrawal-load-d_1815.html"]]
  };
  /* Every number printed on a result tile, with its number of decimals. */
  var printed = function (v) { return (String(v).replace(/−/g, '-').match(/-?\d*\.?\d+(?:e-?\d+)?/g) || []).map(function (q) { return [Number(q), (q.split('.')[1] || '').length]; }); };
  /* Does this line of working give the answer on the tile it names? null when it names none. Interference is shown without its minus sign. */
  function agrees(step, tiles) {
    if (!step.t || !isFinite(step.r)) return null;
    var t = tiles.filter(function (x) { return x.k.indexOf(step.t) >= 0; })[0], n = t && printed(t.v)[step.i];
    if (!n) return false;
    var want = /interference/.test(t.v + (t.u || '')) ? Math.abs(step.r) : step.r;
    return Math.abs(n[0] - want) <= Math.max(0.6 * Math.pow(10, -n[1]), Math.abs(want) * 0.006);
  }
  /* What the tool answered for one line of a job. A name starting with ~ is a row of the table under the tiles. */
  function answer(want, r) {
    if (want[0].charAt(0) === '~') { var u = want[0].split(' ')[1], at = String(r.table).indexOf('<td>' + u + '</td><td>'); return at < 0 ? NaN : parseFloat(r.table.slice(at + u.length + 13)); }
    var t = r.tiles.filter(function (x) { return x.k.indexOf(want[0]) >= 0; })[0];
    return t ? parseFloat(String(t.v).replace(/−/g, '-').replace(/^[^\d-]+/, '')) : NaN;
  }
  root.Work = { WORK: W, JOBS: J, LINKS: L, agrees: agrees, answer: answer, show: g };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Work;
})(typeof window !== 'undefined' ? window : this);

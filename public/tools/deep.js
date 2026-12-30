/* Going deeper: the next question an engineer asks after the first answer. Each entry adds a folded group of optional
   inputs to a tool, a second block of results, its working, and its notes. The tool's own answers are not touched.

   DEEP[id] = { title, fields, run(v, r, D) -> { tiles, status }, work(v, D) -> lines as in work.js, notes }
   A status here replaces the tool's own only when it is worse. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports, C = node ? require('./calc.js') : root.Calc, Work = node ? require('./work.js') : root.Work;
  var P = Math.PI, sqrt = Math.sqrt, num = function (x) { return isFinite(x); }, or = function (x, y) { return isFinite(x) ? x : y; };
  var fx = function (x, d) { return isFinite(x) ? x.toFixed(d).replace('-', '−') : '–'; };
  var sig = function (x, n) { if (!isFinite(x)) return '–'; if (x === 0) return '0'; var a = Math.abs(x); return (a >= 1e7 || a < 1e-4 ? x.toExponential(n - 1) : String(Number(x.toPrecision(n)))).replace('-', '−'); };
  var g = function (x, n) { return sig(x, n || 5); };
  var line = function (n, f, c, r, u, t, i) { return { n: n, f: f, c: c, r: r, u: u || '', t: t, i: i || 0 }; };
  var signed = function (x, d) { return (x > 0 ? '+' : '') + fx(x, d); };
  var gap = function (x) { return x >= 0 ? fx(x, 0) + ' µm clearance' : fx(-x, 0) + ' µm interference'; };
  var solids = [['steel', 'Steel'], ['ss', 'Stainless 304'], ['al', 'Aluminium'], ['iron', 'Cast iron'], ['brass', 'Brass']];

  var DEEP = {};

  /* ---- fits ---- */
  var USE = { d: 'Runs free, for high speed or big temperature swings', e: 'Runs easily, for long shafts or several bearings', f: 'Runs in oil at moderate speed', g: 'Slides and turns by hand, and still locates well', h: 'Slides together by hand and locates', js: 'Locates, goes in with light taps', k: 'Locates, goes in with light taps', m: 'Locates firmly, needs a mallet or a press', n: 'Locates firmly, needs a press', p: 'Pressed in, holds position', r: 'Pressed in for good', s: 'Pressed or shrunk in for good' };
  DEEP.fits = {
    title: 'When it runs hot or cold',
    fields: [{ id: 'temp', label: 'Working temperature', unit: '°C', value: 20 }, { id: 'hm', label: 'Hole material', value: 'steel', options: solids }, { id: 'sm', label: 'Shaft material', value: 'steel', options: solids }],
    run: function (v, r, D) {
      var f = C.fit(v.size, v.hl, +v.hg, v.sl, +v.sg), T = or(v.temp, 20), per = (D.SOLIDS[v.hm][3] - D.SOLIDS[v.sm][3]) * v.size / 1000, add = per * (T - 20), lo = f.tightest + add, hi = f.loosest + add, tiles = [];
      if (v.hl === 'H' && USE[v.sl.toLowerCase()]) tiles.push({ k: 'What this fit is for', v: USE[v.sl.toLowerCase()], wide: true, words: true });
      tiles.push({ k: 'Loosest at ' + sig(T, 4) + ' °C', v: gap(hi), wide: true, s: per ? 'the gap ' + (per > 0 ? 'opens' : 'closes') + ' ' + sig(Math.abs(per) * 10, 2) + ' µm for every 10 °C warmer' : 'same material, so heat does not change the gap' });
      tiles.push({ k: 'Tightest at ' + sig(T, 4) + ' °C', v: gap(lo), wide: true, s: per ? (function () { var z = 20 - f.tightest / per; return z > -273 && z < 1000 ? 'the tightest pair has no gap at ' + fx(z, 0) + ' °C' : 'the gap changes too slowly to matter'; })() : '' });
      return { tiles: tiles, status: f.tightest >= 0 && lo < 0 ? [fx(Math.abs(T), 0) + ' °C' + ' closes the gap: the tightest pairs will bind', 'bad'] : f.loosest <= 0 && hi > 0 ? ['Some pairs come loose at ' + sig(T, 4) + ' °C', 'bad'] : null };
    },
    work: function (v, D) { var T = or(v.temp, 20), a = D.SOLIDS[v.hm][3], b = D.SOLIDS[v.sm][3], f = C.fit(v.size, v.hl, +v.hg, v.sl, +v.sg), add = (a - b) * v.size / 1000 * (T - 20); return [line('Change in the gap', '(hole expansion − shaft expansion) × size in m × change in °C', '(' + a + ' − ' + b + ') × ' + g(v.size / 1000) + ' × ' + g(T - 20), add, 'µm'), line('Tightest when working', 'tightest at 20 °C + change', g(f.tightest) + ' + ' + g(add), Math.round(Math.abs(f.hole.lo - f.shaft.hi + add)), 'µm', 'Tightest at')]; },
    notes: ['The working temperature is taken as the same for shaft and hole. While a machine warms up the shaft is often hotter than its housing, and the gap is then smaller than shown.', 'What each fit is for is the usual guidance that comes with the ISO preferred fits. Speed, length and lubrication can change the choice.']
  };

  /* ---- torque ---- */
  var EPART = { steel: 200, al: 69, ss: 193, brass: 100, pla: 3.0, petg: 2.0, acr: 3.1 };
  var bolted = function (v) {
    var m = C.metric(v.size), p = v.pitch === 'fine' && m.fine ? m.fine : m.coarse, grip = v.grip > 0 ? v.grip : 2 * m.d, l = grip + (v.into === 'nut' ? 0 : m.d / 2), E = EPART[v.part] * 1000, Eb = /^A/.test(v.cls) ? 193000 : 205000;
    return { m: m, p: p, grip: grip, l: l, E: E, Eb: Eb, mu: v.mu > 0 ? v.mu : 0.15, pull: Math.max(0, or(v.pull, 0)), side: Math.max(0, or(v.side, 0)) };
  };
  DEEP.torque = {
    title: 'Loads on the finished joint',
    fields: [{ id: 'grip', label: 'Thickness clamped', unit: 'mm', value: '', placeholder: '2 × size' }, { id: 'pull', label: 'Pull along the bolt', unit: 'N', value: '', placeholder: 'per bolt' }, { id: 'side', label: 'Sideways load', unit: 'N', value: '', placeholder: 'per bolt' }, { id: 'mu', label: 'Grip between the parts', value: 0.15 }],
    run: function (v, r) {
      if (num(v.grip) && !(v.grip > 0)) return { error: 'Thickness clamped should be more than 0 mm.' };
      var q = bolted(v), j = C.jointStiffness(q.m.d, q.p, q.l, q.E, q.Eb), F = r.preload, weak = 0.75 * F, open = F / (1 - j.share), openLow = weak / (1 - j.share), left = weak - (1 - j.share) * q.pull, slip = q.mu * Math.max(0, left), bolt = F + j.share * q.pull, proof = r.preload / (v.pct / 100), bad = null;
      if (left <= 0) bad = ['This pull can open the joint', 'bad']; else if (q.side > slip) bad = ['The parts can slide sideways under this load', 'bad']; else if (q.pull > openLow / 1.5 || q.side > slip / 1.5) bad = ['Less than 1.5 times in hand against opening or sliding', 'warn'];
      return { status: bad, tiles: [
        { k: 'Pull that opens the joint', v: sig(open / 1000, 3), u: 'kN', s: sig(openLow / 1000, 3) + ' kN if the wrench falls 25 % short' },
        { k: 'Sideways load before it slides', v: sig(slip / 1000, 3), u: 'kN', s: 'per bolt, wrench 25 % short' + (q.pull ? ', with the pull on' : '') },
        { k: 'Share of the pull the bolt feels', v: sig(j.share * 100, 3), u: '%', s: 'the clamped parts take the rest' },
        { k: 'Bolt load in service', v: sig(bolt / 1000, 3), u: 'kN', s: fx(bolt / proof * 100, 0) + ' % of proof' }] };
    },
    work: function (v, D) {
      var q = bolted(v), d = q.m.d, A = P / 4 * Math.pow(d - 0.9382 * q.p, 2), F = v.pct / 100 * D.C.proof(v.cls, d) * A, kb = A * q.Eb / q.l;
      /* the squeezed cones, added up slice by slice instead of using the closed formula */
      var n = 4000, h = q.l / 2 / n, give = 0; for (var i = 0; i < n; i++) { var y = (i + 0.5) * h, w = 1.5 * d + 2 * y * Math.tan(P / 6); give += h / (q.E * P / 4 * (w * w - d * d)); }
      var km = 1 / (2 * give), c = kb / (kb + km);
      return [line('Bolt stiffness', 'stress area × E / length', g(A) + ' × ' + q.Eb + ' / ' + g(q.l), kb / 1000, 'kN/mm'), line('Stiffness of the parts', 'two 30° cones, added up in thin slices', 'grip ' + g(q.l) + ' mm, E ' + q.E + ' MPa', km / 1000, 'kN/mm'), line('Share the bolt feels', 'bolt / (bolt + parts)', g(kb / 1000) + ' / ' + g((kb + km) / 1000), c * 100, '%', 'Share of the pull'), line('Pull that opens it', 'clamp / (1 − share)', g(F / 1000) + ' / ' + g(1 - c), F / (1 - c) / 1000, 'kN', 'Pull that opens'), line('Slides at', 'grip × (0.75 × clamp − (1 − share) × pull)', g(q.mu) + ' × (' + g(0.75 * F / 1000) + ' − ' + g((1 - c) * q.pull / 1000) + ')', q.mu * Math.max(0, 0.75 * F - (1 - c) * q.pull) / 1000, 'kN', 'Sideways load')];
    },
    notes: ['A tight joint shares an outside pull between the bolt and the parts. The share uses the 30° cone method from Shigley with threads through the whole grip, a head 1.5 × size across and both clamped parts of the material under the head.', 'For a screw in a tapped hole, half a thread size is added to the grip length.', 'Grip between the parts is friction. 0.15 is a cautious figure for smooth or lightly oiled metal and was not found in a standard; clean mill-scale steel is given 0.30 in the US steel code. Loads that push back and forth can loosen a joint well below the sliding load.']
  };

  /* ---- stack ---- */
  DEEP.stack = {
    title: 'Drift and what to change', fields: [],
    run: function (v, r) {
      var S = r.stack, has = num(S.min) || num(S.max), lo = or(S.min, -Infinity), hi = or(S.max, Infinity), t = [], n = S.nominal, d = Math.min(1.5 * S.rss, S.wc), near = Math.min(n - lo, hi - n);
      t.push({ k: 'With parts drifting', v: fx(n - d, 3) + ' to ' + fx(n + d, 3), u: 'mm', s: '± ' + fx(d, 3) + ', 1.5 × RSS' + (d === S.wc ? ', held at worst case' : '') });
      if (has && S.rss > 0) t.push({ k: 'Cpk of the gap', v: fx(near / S.rss, 2), s: 'as if each tolerance were a Cpk of 1.00' });
      if (has) {
        var under = lo - (n - S.wc), over = (n + S.wc) - hi, k;
        if (hi - lo < 2 * S.wc) k = { v: 'Cut tolerances by ' + fx((1 - (hi - lo) / 2 / S.wc) * 100, 0) + ' %', s: 'the band is narrower than the worst case, so moving the nominal is not enough' };
        else if (under > 1e-9) k = { v: 'Open the gap by ' + fx(under, 3), u: 'mm', s: 'on any one nominal' };
        else if (over > 1e-9) k = { v: 'Close the gap by ' + fx(over, 3), u: 'mm', s: 'on any one nominal' };
        else k = { v: 'Nothing to change', s: fx(Math.min(-under, -over), 3) + ' mm to spare' };
        k.k = 'To pass at worst case'; k.wide = true; k.words = true; t.push(k);
      }
      return { tiles: t };
    },
    work: function (v) {
      var n = 0, w = 0, q = 0; for (var i = 1; i <= 8; i++) if (num(v['v' + i])) { var t = Math.abs(or(v['t' + i], 0)); n += (v['d' + i] === '-' ? -1 : 1) * v['v' + i]; w += t; q += t * t; }
      var e = Math.min(w, 1.5 * sqrt(q)), a = [line('Smallest gap with drift', 'nominal − 1.5 × statistical', g(n) + ' − ' + g(e), n - e, 'mm', 'With parts drifting')], near = Math.min(or(v.max, Infinity) - n, n - or(v.min, -Infinity));
      if (num(near) && q > 0) a.push(line('Cpk of the gap', 'distance to the nearer limit / statistical', g(near) + ' / ' + g(sqrt(q)), near / sqrt(q), '', 'Cpk of the gap'));
      return a;
    },
    notes: ['The 1.5 on the drifting line is Bender\'s allowance from 1962 for parts that wander off centre. It is a rule of thumb, not a prediction.']
  };

  /* ---- beam ---- */
  var DENS = { steel: 7850, al: 2700, ss: 8000, pla: 1240, petg: 1270, ply: 680, acr: 1190 };
  DEEP.beam = {
    title: 'Limits, wobble and its own weight',
    fields: [{ id: 'sag', label: 'Most sag allowed', unit: 'mm', value: '', placeholder: 'optional' }],
    run: function (v, r, D) {
      var mat = D.MATERIALS[v.mat], s = C.section(v.sec, v.a, v.b), F = C.convert(v.load, v.lu, 'N'), E = mat[1] * 1000, b = C.beam(v.kind, 1, v.len, E, s.I), fail = mat[2] * s.I / (b.moment * s.c), own = num(s.area) ? s.area * v.len * 1e-9 * DENS[v.mat] : NaN, uk = { N: 'N', kgf: 'kg', lbf: 'lb' }[v.lu], say = function (N) { return sig(C.convert(N, 'N', v.lu), 3); };
      var spread = v.kind.replace('point', 'udl'), self = C.beam(spread, own * 9.80665, v.len, E, s.I).deflection, hz = C.beamHz(v.kind, Math.abs(F) / 9.80665, or(own, 0), v.len, E, s.I), over = v.sag > 0 && Math.abs(r.deflection) > v.sag;
      var t = [{ k: 'Load that reaches the limit', v: say(fail), u: uk, s: 'stress of ' + mat[2] + ' MPa, no safety factor' }];
      if (v.sag > 0) t.push({ k: 'Load for ' + sig(v.sag, 3) + ' mm of sag', v: say(v.sag / b.deflection), u: uk });
      t.push({ k: 'Wobbles at', v: sig(hz, 3), u: 'Hz', s: 'with the load resting on it as a weight' });
      if (num(own)) t.push({ k: 'Sag from its own weight', v: sig(self, 3), u: 'mm', s: 'beam weighs ' + (own < 1 ? sig(own * 1000, 3) + ' g' : sig(own, 3) + ' kg') });
      return { tiles: t, status: over ? ['Sags more than the ' + sig(v.sag, 3) + ' mm you allow', 'bad'] : null };
    },
    work: function (v, D) {
      var a = v.a, b = v.b, m = D.MATERIALS[v.mat], E = m[1] * 1000, p4 = function (x) { return x * x * x * x; }, I = { rect: a * b * b * b / 12, round: P * p4(a) / 64, tube: P * (p4(a) - p4(b)) / 64, rtube: (p4(a) - p4(a - 2 * b)) / 12, own: b * 1e4 }[v.sec], A = { rect: a * b, round: P * a * a / 4, tube: P * (a * a - b * b) / 4, rtube: a * a - (a - 2 * b) * (a - 2 * b), own: 0 }[v.sec], c = (v.sec === 'rect' ? b : a) / 2;
      var N = { N: 1, kgf: 9.80665, lbf: 4.4482216 }[v.lu], arm = { 'cant-point': 1, 'cant-udl': 0.5, 'ss-point': 0.25, 'ss-udl': 0.125, 'ff-point': 0.125, 'ff-udl': 1 / 12 }[v.kind], M = Math.abs(v.load) * N / 9.80665, w = A * v.len * 1e-9 * DENS[v.mat];
      /* wobble by Rayleigh: energy of the sagged shape under the load, worked out numerically */
      var K = { 'cant-point': 3, 'ss-point': 48, 'ff-point': 192 }[v.kind], shape = { 'cant-point': function (x) { return x * x * (3 - x) / 2; }, 'ss-point': function (x) { x = Math.min(x, 1 - x); return x * (3 - 4 * x * x); }, 'ff-point': function (x) { x = Math.min(x, 1 - x); return 4 * x * x * (3 - 4 * x); } }[v.kind], share = 0, f;
      if (K) { for (var i = 0; i < 2000; i++) share += Math.pow(shape((i + 0.5) / 2000), 2) / 2000; f = sqrt(K * E * I * 1000 / Math.pow(v.len, 3) / (M + share * w)) / 2 / P; }
      else f = { 'cant-udl': 1.8751, 'ss-udl': P, 'ff-udl': 4.7300 }[v.kind], f = f * f / 2 / P * sqrt(E * I * 1000 / Math.pow(v.len, 3) / (M + w));
      return [line('Load at the limit', 'limit × I / (moment per unit load × c)', m[2] + ' × ' + g(I) + ' / (' + g(arm * v.len) + ' × ' + g(c) + ')', m[2] * I / (arm * v.len * c) / N, v.lu.replace('kgf', 'kg').replace('lbf', 'lb'), 'Load that reaches'), line('Wobble', K ? '√(stiffness / (load + share of the beam)) / 2π' : '(shape number² / 2π) × √(E I / (weight × L³))', 'load ' + g(M) + ' kg, beam ' + g(w) + ' kg' + (K ? ', share ' + g(share, 3) : ''), f, 'Hz', 'Wobbles at')];
    },
    notes: ['Wobble is the first natural frequency. It treats the load as a weight that moves with the beam. A machine shaking near this frequency will make it swing, and people notice anything under about 5 to 10 Hz as bouncy.', 'With both ends fixed, the ends must not turn at all. A real bolted end lies somewhere between fixed and resting, so work out both.', 'For an aluminium extrusion or an angle, choose the known section and type I and the depth from its datasheet. Its own weight is then left out.', 'Densities are typical handbook figures; plywood is taken as 680 kg/m³ and printed parts as solid.']
  };

  /* ---- press fit ---- */
  var YIELD = { steel: 250, ss: 215, al: 276, iron: 200, brass: 200 };
  DEEP.press = {
    title: 'Does the hub survive, and does it hold when hot',
    fields: [{ id: 'sy', label: 'Hub yield strength', unit: 'MPa', value: '', placeholder: 'by material' }, { id: 'temp', label: 'Working temperature', unit: '°C', value: 20 }],
    run: function (v, r, D) {
      var h = D.SOLIDS[v.hub], s = D.SOLIDS[v.shaft], bore = or(v.bore, 0), at = function (um) { return C.pressFit(v.d, v.od, bore, um / 1000, v.len, h[1] * 1000, h[2], s[1] * 1000, s[2], v.mu); }, hi = at(v.imax), Sy = v.sy > 0 ? v.sy : YIELD[v.hub], vm = C.hubCombined(hi.hubStress, hi.pressure), T = or(v.temp, 20), lost = (h[3] - s[3]) * v.d / 1000 * (T - 20), left = v.imin - lost, hot = left > 0 ? at(left).torque : 0, slip = Math.max(0, or(v.slip, 0)), cool = (v.imax + slip) / (s[3] * v.d / 1000);
      return { status: left <= 0 && v.imin > 0 ? ['Can come loose at ' + sig(T, 4) + ' °C', 'bad'] : vm > Sy ? v.hub === 'iron' ? ['The tightest pair can crack the hub', 'bad'] : ['The tightest pair stretches the hub for good at the bore', 'warn'] : null, tiles: [
        { k: 'Hub stress, combined', v: sig(vm, 3), u: 'MPa', s: fx(vm / Sy * 100, 0) + ' % of ' + sig(Sy, 4) + ' MPa, at the bore' },
        { k: 'Hub gives way at', v: fx(v.imax > 0 ? v.imax * Sy / vm : NaN, 0), u: 'µm', s: 'interference where the bore starts to ' + (v.hub === 'iron' ? 'crack' : 'yield') },
        { k: 'Torque held at ' + sig(T, 4) + ' °C', v: sig(hot, 3), u: 'N·m', s: 'least interference is then ' + fx(Math.max(0, left), 0) + ' µm' },
        { k: 'Or cool the shaft by', v: fx(cool, 0), u: '°C', s: cool <= 95 ? 'dry ice, about −78 °C, is cold enough' : 'dry ice, about −78 °C, is not enough alone' }] };
    },
    work: function (v, D) {
      var h = D.SOLIDS[v.hub], q = D.SOLIDS[v.shaft], d = v.d, o = v.od, b = or(v.bore, 0), give = ((o * o + d * d) / (o * o - d * d) + h[2]) / (h[1] * 1000) + ((d * d + b * b) / (d * d - b * b) - q[2]) / (q[1] * 1000), p = v.imax / 1000 / d / give, x = p * (o * o + d * d) / (o * o - d * d), T = or(v.temp, 20), left = Math.max(0, v.imin - (h[3] - q[3]) * d / 1000 * (T - 20));
      return [line('Combined stress at the bore', '√(hoop² + hoop × pressure + pressure²)', 'hoop ' + g(x) + ', pressure ' + g(p), sqrt(((x + p) * (x + p) + x * x + p * p) / 2), 'MPa', 'Hub stress, combined'), line('Interference when working', 'least − (hub − shaft expansion) × size in m × change', g(v.imin) + ' − (' + h[3] + ' − ' + q[3] + ') × ' + g(d / 1000) + ' × ' + g(T - 20), left, 'µm'), line('Torque held when working', 'μ × p × π d L × d/2', 'p = ' + g(left / 1000 / d / give) + ' MPa', v.mu * left / 1000 / d / give * P * d * v.len * d / 2000, 'N·m', 'Torque held at')];
    },
    notes: ['The hub is checked with the von Mises stress at its bore, for a hub free to change length. Strengths by material are typical: 250 MPa for mild steel, 276 for 6061-T6, 215 for stainless 304, and rough figures of 200 for brass and for cast iron, which cracks instead of yielding. Type your own when you know the grade.']
  };

  /* ---- spring ---- */
  var LIMIT = { music: 0.45, ss: 0.35, bronze: 0.35 }, EW = { music: 203.4, ss: 193, bronze: 103 };
  DEEP.spring = {
    title: 'Will it last, and will it stay straight',
    fields: [{ id: 'end', label: 'Ends sit on', value: '0.5', options: [['0.5', 'Two flat plates'], ['0.707', 'One flat, one pivot'], ['1', 'Two pivots'], ['2', 'One plate, other end free']] }],
    run: function (v, r, D) {
      var d = v.wire, Dm = v.od - d, S = C.wireStrength(v.mat, d), G = D.WIRE[v.mat][1], k = C.springRate(d, Dm, v.coils, G * 1000), allow = LIMIT[v.mat] * S, x = or(v.defl, 0), t = C.springStress(k * x, d, Dm), travel = v.free - (v.coils + 2) * d, solid = C.springStress(k * Math.max(0, travel), d, Dm), bow = C.springBuckle(v.free, Dm, +v.end, EW[v.mat], G), bad = null, tiles = [];
      if (num(allow)) {
        if (t > allow) bad = ['Overstressed: the spring will shorten for good', 'bad'];
        tiles.push({ k: 'Wire can take', v: sig(allow, 3), u: 'MPa', s: fx(LIMIT[v.mat] * 100, 0) + ' % of its ' + sig(S, 3) + ' MPa strength' }, { k: 'Margin when compressed', v: t > 0 ? sig(allow / t, 3) : '–', u: '×', s: 'steady load, not millions of cycles' });
        if (travel > 0) tiles.push({ k: 'If squeezed flat', v: solid <= allow ? 'Survives' : 'Takes a set', words: true, s: sig(solid, 3) + ' MPa with the coils touching' });
      } else tiles.push({ k: 'Wire can take', v: '–', s: 'no strength data at this diameter' });
      if (num(v.free) && v.free > 0) { var never = !(bow < Math.max(0, travel)); tiles.push({ k: 'Bows sideways after', v: never ? 'Never' : sig(bow, 3), u: never ? '' : 'mm', s: never ? 'short enough to stay straight' : 'run it over a rod or in a bore' }); if (!bad && x > bow && x <= travel) bad = ['It will bow sideways before this. Guide it', 'warn']; }
      return { tiles: tiles, status: bad };
    },
    work: function (v, D) {
      var d = v.wire, m = v.od - d, c = m / d, S = C.wireStrength(v.mat, d), G = D.WIRE[v.mat][1], F = G * 1000 * Math.pow(d, 4) / (8 * m * m * m * v.coils) * or(v.defl, 0), t = ((4 * c - 1) / (4 * c - 4) + 0.615 / c) * 8 * F * m / (P * d * d * d), a = LIMIT[v.mat] * S, out = [];
      if (num(S)) out.push(line('Allowed stress', 'share of the wire\'s tensile strength', g(LIMIT[v.mat]) + ' × ' + g(S), a, 'MPa', 'Wire can take'), line('Margin', 'allowed / stress when compressed', g(a) + ' / ' + g(t), t > 0 ? a / t : NaN, '×', t > 0 ? 'Margin when' : undefined));
      if (v.free > 0) out.push(line('Slenderness', 'end factor × free length / mean diameter', v.end + ' × ' + g(v.free) + ' / ' + g(m), +v.end * v.free / m), line('Always straight below', 'π × √(2 (E − G) / (2 G + E))', 'E ' + EW[v.mat] + ', G ' + G + ' GPa', P * sqrt(2 * (EW[v.mat] - G) / (2 * G + EW[v.mat]))));
      return out;
    },
    notes: ['The allowed stress is 45 % of tensile strength for music wire and 35 % for stainless and bronze, for a spring that is loaded now and then and was not pre-set at the factory. A spring that cycles millions of times needs a fatigue check.', 'Wire strength falls as wire gets thicker, by <code>A / d^m</code> from Shigley, table 10-4. Bowing uses equation 10-10 in the same chapter.']
  };

  /* ---- holes ---- */
  DEEP.holes = {
    title: 'Blind holes',
    fields: [{ id: 'deep', label: 'Full thread needed', unit: 'mm', value: '', placeholder: '1.5 × size' }, { id: 'tap', label: 'Tap', value: '3', options: [['2', 'Bottoming'], ['3', 'Spiral flute'], ['5', 'Plug'], ['10', 'Taper']] }],
    run: function (v) {
      if (num(v.deep) && !(v.deep > 0)) return { error: 'Full thread needed should be more than 0 mm.' };
      var m = C.metric(v.size), p = v.pitch === 'fine' && m.fine ? m.fine : m.coarse, t = v.deep > 0 ? v.deep : 1.5 * m.d, full = t + +v.tap * p, tip = full + (m.d - p) / 2 / Math.tan(59 * P / 180);
      return { tiles: [{ k: 'Drill this deep', v: fx(full, 1), u: 'mm', s: 'at full diameter, for ' + sig(t, 3) + ' mm of good thread' }, { k: 'Depth at the drill tip', v: fx(tip, 1), u: 'mm', s: '118° point. Leave more material than this' }, { k: 'Turns of thread', v: fx(t / p, 1), s: 'fully formed' }] };
    },
    work: function (v) { var m = C.metric(v.size), p = v.pitch === 'fine' && m.fine ? m.fine : m.coarse, t = v.deep > 0 ? v.deep : 1.5 * m.d, f = t + v.tap * p; return [line('Drill depth', 'thread + tapered threads on the tap × pitch', g(t) + ' + ' + v.tap + ' × ' + p, f, 'mm', 'Drill this deep'), line('At the tip', 'depth + 0.3 × drill size, for a 118° point', g(f) + ' + 0.3004 × ' + g(m.d - p), f + 0.30043 * (m.d - p), 'mm', 'Depth at the drill')]; },
    notes: ['Blind hole depth leaves room for the tapered threads at the front of the tap: 2 for bottoming, 3 for spiral flute, 5 for plug and 10 for taper, the long end of the usual ranges. Add a little more for chips when tapping by hand.']
  };

  /* ---- feeds ---- */
  var KC = { al: [750, 0.25], steel: [1700, 0.25], ss: [2150, 0.2], brass: [780, 0.18] };
  var cutOf = function (v, D) { var c = D.CUT[v.mat], vc = v.vc > 0 ? v.vc : c[v.tool === 'carbide' ? 1 : 2], n = 1000 * vc / P / v.dia, r = v.max > 0 ? Math.min(n, v.max) : n, fz = v.fz > 0 ? v.fz : c[3] * v.dia; return { rpm: r, fz: fz, feed: r * v.flutes * fz, ae: v.ae > 0 ? Math.min(v.ae, v.dia) : v.dia / 2, ap: v.ap > 0 ? v.ap : v.dia / 2 }; };
  DEEP.feeds = {
    title: 'Can the spindle take the cut',
    fields: [{ id: 'ae', label: 'Width of cut', unit: 'mm', value: '', placeholder: 'half the cutter' }, { id: 'ap', label: 'Depth of cut', unit: 'mm', value: '', placeholder: 'half the cutter' }, { id: 'watt', label: 'Spindle power', unit: 'W', value: '', placeholder: 'optional' }],
    run: function (v, r, D) {
      if (v.ae > v.dia) return { error: 'The width of cut cannot be more than the cutter diameter.' };
      var q = cutOf(v, D), k = KC[v.mat], m = C.milling(v.dia, q.ae, q.ap, q.fz, q.feed, k ? k[0] : NaN, k ? k[1] : 0), thin = q.fz / m.peak, t = [{ k: 'Material removed', v: sig(m.removal, 3), u: 'cm³/min', s: sig(q.ae, 3) + ' wide × ' + sig(q.ap, 3) + ' mm deep' }], bad = null;
      if (k) {
        t.push({ k: 'Power at the cutter', v: sig(m.power, 3), u: 'W', s: v.watt > 0 ? fx(m.power / v.watt * 100, 0) + ' % of the spindle' : 'plus losses in the spindle' }, { k: 'Torque on the cutter', v: sig(m.power / (q.rpm * 2 * P / 60), 3), u: 'N·m', s: 'average push ' + sig(m.power / (q.rpm * 2 * P / 60) / (v.dia / 2000), 3) + ' N at the edge' });
        if (v.watt > 0 && m.power > v.watt) bad = ['More power than the spindle has. Take a lighter cut', 'bad']; else if (v.watt > 0 && m.power > 0.8 * v.watt) bad = ['Over 80 % of the spindle power', 'warn'];
      } else t.push({ k: 'Power at the cutter', v: '–', s: 'no confirmed cutting force for this material' });
      t.push({ k: 'Thickest chip', v: sig(m.peak, 3), u: 'mm', s: thin > 1.05 ? 'narrow cuts thin the chip. Feed ' + sig(q.feed * thin, 3) + ' mm/min keeps the chip load' : 'same as the chip load' });
      return { tiles: t, status: bad };
    },
    work: function (v, D) {
      var q = cutOf(v, D), k = KC[v.mat], R = v.dia / 2, arc = Math.acos(1 - q.ae / R), n = 2000, sum = 0; for (var i = 0; i < n; i++) sum += q.fz * Math.sin(arc * (i + 0.5) / n) / n; /* average chip, added up along the arc */
      var a = [line('Material removed', 'width × depth × feed', g(q.ae) + ' × ' + g(q.ap) + ' × ' + g(q.feed), q.ae * q.ap * q.feed / 1000, 'cm³/min', 'Material removed'), line('Average chip', 'chip load × sin(angle), averaged over the cut', 'arc ' + g(arc * 180 / P) + '°', sum, 'mm')];
      if (k) { var kc = k[0] / Math.pow(sum, k[1]); a.push(line('Cutting force per mm²', 'kc₁ / chip^m', k[0] + ' / ' + g(sum) + '^' + k[1], kc, 'N/mm²'), line('Power', 'removed per second × force per mm²', g(q.ae * q.ap * q.feed / 60) + ' × ' + g(kc) + ' / 1000', q.ae * q.ap * q.feed / 60 * kc / 1000, 'W', 'Power at')); }
      return a;
    },
    notes: ['Power uses the Kienzle cutting force with group values: 750 N/mm² for aluminium, 1700 for plain steel, 2150 for stainless and 780 for free-cutting brass. Published tables differ by 20 % or more, and a dull cutter needs more again.', 'Below half the cutter width the edge meets a thinner chip than you set. The feed shown brings the chip back to the chip load.']
  };

  /* ---- capability ---- */
  DEEP.cpk = {
    title: 'How sure can you be', fields: [],
    run: function (v, r) {
      var data = C.parseNumbers(v.data), q = C.capability(data, v.lsl, v.usl), n = q.n, pk = q.overall.cpk, floor = C.cpkFloor(pk, n), t = [{ k: 'Ppk you can defend', v: fx(floor, 2), s: '95 % sure the real one is at least this' }], need = 0;
      if (pk > 1.36) { for (need = 5; need < 5000 && C.cpkFloor(pk, need) < 1.33; need++); t.push({ k: 'Parts to prove 1.33', v: need, s: need <= n ? 'you have enough' : 'if they keep coming out like these' }); }
      if (n >= 8) { var a = C.andersonDarling(data); t.push({ k: 'Bell-shaped?', v: a.p < 0.05 ? 'Probably not' : 'No sign against it', words: true, wide: true, s: 'Anderson-Darling p = ' + (a.p < 0.001 ? 'under 0.001' : sig(a.p, 2)) + (a.p < 0.05 ? '. Do not trust the ppm figure' : '') }); }
      return { tiles: t };
    },
    work: function (v) {
      var a = (String(v.data).match(/-?\d*\.?\d+(?:e-?\d+)?/gi) || []).map(Number), n = a.length, m = a.reduce(function (p, q) { return p + q; }, 0) / n, s = sqrt(a.reduce(function (p, q) { return p + (q - m) * (q - m); }, 0) / (n - 1)), k = Math.min(or(v.usl, Infinity) - m, m - or(v.lsl, -Infinity)) / 3 / s, e = sqrt(1 / 9 / n + k * k / 2 / (n - 1));
      return [line('Uncertainty of Ppk', '√(1/(9n) + Ppk²/(2(n − 1)))', 'n = ' + n + ', Ppk = ' + g(k), e), line('Ppk you can defend', 'Ppk − 1.645 × uncertainty', g(k) + ' − 1.645 × ' + g(e), k - 1.645 * e, '', 'Ppk you can defend')];
    },
    notes: ['The Ppk you can defend is Bissell\'s 95 % one-sided limit. With 30 parts a measured 1.33 only proves about 1.03, which is why customers ask for more parts.', 'The bell-shape test is Anderson-Darling. Readings rounded to a few steps of the gauge can fail it even when the process is fine, and small samples can pass when it is not.']
  };

  /* ---- before and after ---- */
  DEEP.compare = {
    title: 'Was the sample big enough',
    fields: [{ id: 'care', label: 'Smallest shift you care about', value: '', placeholder: 'optional' }],
    run: function (v, r) {
      var q = C.welch(C.parseNumbers(v.a), C.parseNumbers(v.b), v.conf / 100), z = C.normInv(0.5 + v.conf / 200) + 0.84162, t = [{ k: 'Smallest shift you would catch', v: sig(z * q.se, 2), s: '4 times out of 5, with this many parts' }];
      if (v.care > 0) t.push({ k: 'Parts needed in each group', v: Math.max(3, Math.ceil(z * z * (q.a.sd * q.a.sd + q.b.sd * q.b.sd) / v.care / v.care)), s: 'to catch a shift of ' + sig(v.care, 3) });
      return { tiles: t };
    },
    work: function (v) { var d = function (x) { var a = (String(x).match(/-?\d*\.?\d+(?:e-?\d+)?/gi) || []).map(Number), m = a.reduce(function (p, q) { return p + q; }, 0) / a.length; return { n: a.length, v: a.reduce(function (p, q) { return p + (q - m) * (q - m); }, 0) / (a.length - 1) }; }, a = d(v.a), b = d(v.b), z = C.normInv(0.5 + v.conf / 200) + 0.84162, e = sqrt(a.v / a.n + b.v / b.n); return [line('Smallest shift you would catch', '(z for the confidence + z for 80 %) × uncertainty', g(z) + ' × ' + g(e), z * e, '', 'Smallest shift')].concat(v.care > 0 ? [line('Parts in each group', '(z × spread / shift)², rounded up', g(z) + '² × ' + g(a.v + b.v) + ' / ' + g(v.care) + '²', Math.max(3, Math.ceil(z * z * (a.v + b.v) / v.care / v.care)), 'parts', 'Parts needed')] : []); },
    notes: ['The smallest shift you would catch uses the normal curve, so with fewer than about 10 parts a side the real figure is a little larger.']
  };

  /* ---- thermal ---- */
  var EM = { steel: 200, ss: 193, al: 69, iron: 120, brass: 100, cu: 117, ti: 114, pla: 3.0, petg: 2.0, abs: 2.2, acr: 3.1, nylon: 2.7 };
  DEEP.thermal = {
    title: 'If it cannot move',
    fields: [{ id: 'gap', label: 'Gap left for growth', unit: 'µm', value: '', placeholder: 'optional' }],
    run: function (v, r, D) {
      var d = v.t1 - v.t0, a = D.CTE[v.a], b = D.CTE[v.b], diff = (a[1] - b[1]) * v.len / 1000, t = [{ k: 'Stress if held rigid', v: sig(EM[v.a] * a[1] * Math.abs(d) / 1000, 3), u: 'MPa', s: a[0] + (d > 0 ? ', squeezed' : d < 0 ? ', stretched' : '') + ' between ends that do not give' }], bad = null;
      if (v.gap > 0) {
        var at = v.t0 + v.gap / diff, ok = num(at) && at > -273 && at < 2000;
        t.push({ k: 'Gap used up at', v: ok ? fx(at, 0) : 'Never', u: ok ? '°C' : '', s: a[0] + ' growing inside ' + b[0] });
        if (diff * d > v.gap) bad = ['The gap closes before ' + sig(v.t1, 4) + ' °C', 'bad'];
      }
      return { tiles: t, status: bad };
    },
    work: function (v, D) { var d = v.t1 - v.t0, a = D.CTE[v.a], b = D.CTE[v.b], o = [line('Stress if held rigid', 'stiffness × expansion × change', EM[v.a] + ' GPa × ' + a[1] + ' × ' + g(Math.abs(d)) + ' / 1000', EM[v.a] * 1e3 * a[1] * 1e-6 * Math.abs(d), 'MPa', 'Stress if held')]; if (v.gap > 0 && a[1] !== b[1]) { var T = v.t0 + v.gap / ((a[1] - b[1]) * v.len / 1000); if (T > -273 && T < 2000) o.push(line('Gap used up at', 'start + gap / difference in growth per °C', g(v.t0) + ' + ' + g(v.gap) + ' / ' + g((a[1] - b[1]) * v.len / 1000), T, '°C', 'Gap used up')); } return o; },
    notes: ['Stress if held rigid is <code>E × α × ΔT</code> and does not depend on length. Real frames give a little, and thin parts buckle first, so it is an upper limit. Plastics also relax with time.']
  };

  /* ---- bend ---- */
  var SHEETS = { steel: ['Mild steel', 400, 0.16], al: ['Aluminium 5052-H32', 230, 0.14], ss: ['Stainless 304', 600, 0.21] };
  DEEP.bend = {
    title: 'Will the press brake do it',
    fields: [{ id: 'mat', label: 'Sheet', value: 'steel', options: Object.keys(SHEETS).map(function (k) { return [k, SHEETS[k][0]]; }) }, { id: 'die', label: 'Die opening V', unit: 'mm', value: '', placeholder: '8 × thickness' }, { id: 'wide', label: 'Length of the bend', unit: 'mm', value: 100 }],
    run: function (v) {
      var V = v.die > 0 ? v.die : 8 * v.t, m = SHEETS[v.mat], F = C.bendForce(m[1], v.t, v.wide > 0 ? v.wide : 100, V), leg = V / 2 / Math.cos(v.ang / 2 * P / 180), shortest = Math.min(or(v.l1, Infinity), or(v.l2, Infinity)), R = m[2] * V;
      return { status: shortest < leg ? ['The short leg will fall into the ' + sig(V, 3) + ' mm die', 'warn'] : null, tiles: [
        { k: 'Force to bend it', v: sig(F / 1000, 3), u: 'kN', s: sig(F / 9806.65, 3) + ' tonnes over ' + sig(v.wide > 0 ? v.wide : 100, 4) + ' mm' },
        { k: 'Shortest leg', v: fx(leg, 1), u: 'mm', s: 'on a ' + sig(V, 3) + ' mm die. Allow 10 to 15 % more' },
        { k: 'Radius the die makes', v: fx(R, 1), u: 'mm', s: Math.abs(R - v.r) > 0.35 * Math.max(R, v.r) ? 'you typed ' + sig(v.r, 3) + '. Air bending follows the die' : 'close to yours' }] };
    },
    work: function (v) { var V = v.die > 0 ? v.die : 8 * v.t, m = SHEETS[v.mat], L = v.wide > 0 ? v.wide : 100, a = v.ang * P / 180; return [line('Force', '1.42 × strength × T² × length / V', '1.42 × ' + m[1] + ' × ' + g(v.t) + '² × ' + g(L) + ' / ' + g(V), 1.42 * m[1] * v.t * v.t * L / V / 1000, 'kN', 'Force to bend'), line('Shortest leg', 'half the die / cos(angle / 2)', g(V / 2) + ' / cos(' + g(v.ang / 2) + '°)', V / 2 / sqrt((1 + Math.cos(a)) / 2), 'mm', 'Shortest leg')]; },
    notes: ['Bending force is the shop formula for air bending to 90° in a V die. Strengths are typical: 400 MPa for mild steel, 230 for 5052-H32 and 600 for stainless 304.', 'The shortest leg is where the edge just rests on the shoulder of the die. Tooling charts ask for about the same or a little more.', 'In air bending the inside radius comes from the die, at roughly 16 % of the opening for mild steel, 14 % for soft aluminium and 21 % for stainless. Use it as the inside radius above if you have no sample.']
  };

  /* ---- o-ring ---- */
  var secTol = function (cs) { return cs <= 2.7 ? 0.08 : cs <= 3.6 ? 0.1 : cs <= 5.4 ? 0.13 : 0.15; };
  DEEP.oring = {
    title: 'With the tolerances at their limits',
    fields: [{ id: 'td', label: 'Gland depth, plus or minus', unit: 'mm', value: 0.05 }, { id: 'tw', label: 'Groove width, plus or minus', unit: 'mm', value: 0.1 }, { id: 'tc', label: 'O-ring section, plus or minus', unit: 'mm', value: '', placeholder: 'standard' }],
    run: function (v, r, D) {
      var td = Math.abs(or(v.td, 0)), tw = Math.abs(or(v.tw, 0)), tc = num(v.tc) ? Math.abs(v.tc) : secTol(v.cs), at = function (a, b, c) { return C.oring(v.cs + a * tc, v.id, v.seat, v.depth + b * td, v.width + c * tw); }, lo = at(-1, 1, 1), hi = at(1, -1, -1), lim = { radial: [15, 30], face: [20, 30], dyn: [10, 20] }[v.type], bad = null;
      if (!(v.depth > td && v.width > tw)) return { error: 'The tolerances are larger than the groove.' };
      if (lo.squeeze <= 0) bad = ['The loosest groove does not touch the ring', 'bad']; else if (hi.fill > 1) bad = ['The tightest groove is overfull', 'bad']; else if (lo.squeeze * 100 < lim[0] || hi.squeeze * 100 > lim[1] || hi.fill > 0.85) bad = ['Fine at nominal, outside the usual limits at the extremes', 'warn'];
      return { status: bad, tiles: [
        { k: 'Squeeze at the extremes', v: fx(lo.squeeze * 100, 1) + ' to ' + fx(hi.squeeze * 100, 1), u: '%', s: 'aim for ' + lim[0] + ' to ' + lim[1] + ' %' },
        { k: 'Fill at the extremes', v: fx(lo.fill * 100, 1) + ' to ' + fx(hi.fill * 100, 1), u: '%', s: 'keep the top end under 85 %' },
        { k: 'O-ring section', v: fx(v.cs - tc, 2) + ' to ' + fx(v.cs + tc, 2), u: 'mm', s: num(v.tc) ? 'as you typed' : 'AS568 tolerance, ± ' + tc + ' mm' }] };
    },
    work: function (v) { var tc = num(v.tc) ? Math.abs(v.tc) : secTol(v.cs), td = Math.abs(or(v.td, 0)), q = sqrt(1 + Math.max(0, (v.seat - v.id) / (v.id + v.cs - tc))), Q = sqrt(1 + Math.max(0, (v.seat - v.id) / (v.id + v.cs + tc))), a = (v.cs - tc) / q, b = (v.cs + tc) / Q; return [line('Least squeeze', '1 − deepest groove / thinnest ring', '1 − ' + g(v.depth + td) + ' / ' + g(a), (1 - (v.depth + td) / a) * 100, '%', 'Squeeze at the'), line('Most squeeze', '1 − shallowest groove / thickest ring', '1 − ' + g(v.depth - td) + ' / ' + g(b), (1 - (v.depth - td) / b) * 100, '%', 'Squeeze at the', 1)]; },
    notes: ['The section tolerance is the AS568 one for the nearest standard size. The tolerance on the ring\'s inside diameter is not included, and it moves the stretch by a percent or so.']
  };

  var worse = { good: 0, plain: 0, warn: 1, bad: 2 };
  /* Add each entry to its tool. */
  function attach(TOOLS) {
    TOOLS.forEach(function (tool) {
      var x = DEEP[tool.id], base = tool.run;
      if (!x) return;
      if (x.fields.length) tool.groups = (tool.groups || [{ fields: tool.fields }]).concat([{ more: x.title, fields: x.fields }]);
      tool.deep = x; tool.notes = tool.notes.concat(x.notes);
      tool.run = function (v) {
        var r = base(v), d;
        if (r.error) return r;
        d = x.run(v, r, TOOLS.data);
        if (d.error) return { error: d.error };
        r.tiles = r.tiles.concat(d.tiles.map(function (t) { t.deep = true; return t; }));
        if (d.status && (!r.status || worse[d.status[1]] > worse[r.status[1]])) r.status = d.status;
        return r;
      };
    });
  }
  Object.keys(DEEP).forEach(function (id) { var first = Work.WORK[id]; Work.WORK[id] = function (v, D) { return first(v, D).concat(DEEP[id].work(v, D)); }; });
  var api = { DEEP: DEEP, attach: attach };
  if (node) module.exports = api; else root.Deep = api;
})(typeof window === 'undefined' ? globalThis : window);

/* The picture beside each tool, drawn from the visitor's own numbers.

   PICS[id] = { views: [[key, label], …] (optional), draw: function (v, r, D, W, view, focus) }
   v = field values, r = what the tool's run() returned, D = TOOLS.data, W = drawing width (360 on a phone, 640 on a laptop),
   look = { field: view } turns the picture to the view a field belongs to. focus = the id of the field being edited. draw returns { svg, caption, more: { svg, caption } }.
   `svg` sits next to the inputs; `more` is a second picture under the answers.

   Colours mean the same thing everywhere: dark and light greys are the two parts, orange is the answer, red is where it fails. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports, C = node ? require('./calc.js') : root.Calc;
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var sig = function (x, n) { if (!isFinite(x)) return '–'; if (x === 0) return '0'; var a = Math.abs(x); return (a >= 1e7 || a < 1e-4 ? x.toExponential((n || 3) - 1) : String(Number(x.toPrecision(n || 3)))).replace('-', '−'); };
  var fx = function (x, d) { return isFinite(x) ? x.toFixed(d).replace('-', '−') : '–'; };
  var clamp = function (x, lo, hi) { return Math.max(lo, Math.min(hi, x)); };
  var cut = function (s, px) { s = String(s); var n = Math.floor(px / 7); return s.length > n ? s.slice(0, Math.max(1, n - 1)).trim() + '…' : s; };
  var P = Math.PI;

  /* ------------------------------------------------------------------ drawing kit */
  function Pic(W, H) { this.W = W; this.H = H; this.k = W > 500 ? 1.45 : 1; this.o = []; }
  var n1 = function (x) { return Math.round(x * 10) / 10; };
  Pic.prototype = {
    raw: function (s) { this.o.push(s); return this; },
    rect: function (x, y, w, h, c, a) { if (w < 0) { x += w; w = -w; } if (h < 0) { y += h; h = -h; } return this.raw('<rect x="' + n1(x) + '" y="' + n1(y) + '" width="' + n1(w) + '" height="' + n1(h) + '" class="' + c + '"' + (a ? ' ' + a : '') + '/>'); },
    line: function (x1, y1, x2, y2, c, a) { return this.raw('<line x1="' + n1(x1) + '" y1="' + n1(y1) + '" x2="' + n1(x2) + '" y2="' + n1(y2) + '" class="' + c + '"' + (a ? ' ' + a : '') + '/>'); },
    circ: function (x, y, r, c, a) { return this.raw('<circle cx="' + n1(x) + '" cy="' + n1(y) + '" r="' + n1(Math.max(0, r)) + '" class="' + c + '"' + (a ? ' ' + a : '') + '/>'); },
    path: function (d, c, a) { return this.raw('<path d="' + d.replace(/-?\d+\.\d+(e-?\d+)?/g, function (m) { return n1(+m); }) + '" class="' + c + '"' + (a ? ' ' + a : '') + '/>'); },
    poly: function (pts, c, a) { return this.path('M' + pts.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L') + 'Z', c, a); },
    curve: function (pts, c, a) { return this.path('M' + pts.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L'), c || 'acc', 'fill="none" ' + (a || '')); },
    /* Text is kept inside the picture whatever the numbers are. a: 's' start, 'm' middle, 'e' end */
    text: function (x, y, s, c, a) {
      s = String(s); var w = s.length * 7, m = a === 'm' ? 0.5 : a === 'e' ? 1 : 0;
      x = clamp(x, 4 + w * m, Math.max(4 + w * m, this.W - 4 - w * (1 - m)));
      return this.raw('<text x="' + n1(x) + '" y="' + n1(clamp(y, 12, this.H - 4)) + '"' + (m ? ' text-anchor="' + (m === 1 ? 'end' : 'middle') + '"' : '') + (c ? ' class="' + c + '"' : '') + '>' + esc(s) + '</text>');
    },
    head: function (x, y, ang, c, s) { s = s || 6; var q = function (t, l) { return [x - Math.cos(ang + t) * l, y - Math.sin(ang + t) * l]; }; return this.poly([[x, y], q(0.42, s * 1.5), q(-0.42, s * 1.5)], c || 'f-acc'); },
    arrow: function (x1, y1, x2, y2, c, w) { var a = Math.atan2(y2 - y1, x2 - x1), L = Math.hypot(x2 - x1, y2 - y1), s = Math.min(6, L / 2.2), f = { acc: 'f-acc', 's-bad': 'f-bad', ink: 'f-ink', dimline: 'f-dim' }[c || 'acc']; if (L < 0.5) return this; this.line(x1, y1, x2 - Math.cos(a) * s, y2 - Math.sin(a) * s, c || 'acc', 'stroke-width="' + (w || 1.75) + '"'); return this.head(x2, y2, a, f, s); },
    /* A dimension with an arrow at each end, or arrows pointing in from outside when it is too short. */
    dim: function (x1, y1, x2, y2, c) {
      var a = Math.atan2(y2 - y1, x2 - x1), L = Math.hypot(x2 - x1, y2 - y1), f = { acc: 'f-acc', 's-bad': 'f-bad', ink: 'f-ink', dimline: 'f-dim' }[c = c || 'dimline'];
      if (L > 24) return this.line(x1, y1, x2, y2, c).head(x1, y1, a + P, f, 4.5).head(x2, y2, a, f, 4.5);
      var u = Math.cos(a) * 14, w = Math.sin(a) * 14;
      return this.line(x1 - u, y1 - w, x1, y1, c).line(x2, y2, x2 + u, y2 + w, c).head(x1, y1, a, f, 4.5).head(x2, y2, a + P, f, 4.5);
    },
    /* A bell curve between lo and hi on a scale X; returns the height function. */
    bell: function (X, m, sd, lo, hi, y0, h, c, a) {
      var pts = [[X(lo), y0]]; for (var i = 0; i <= 60; i++) { var x = lo + (hi - lo) * i / 60, z = sd > 0 ? (x - m) / sd : 0; pts.push([X(x), y0 - h * Math.exp(-z * z / 2)]); }
      pts.push([X(hi), y0]); return this.poly(pts, c, a);
    },
    svg: function (label) { return '<svg viewBox="0 0 ' + this.W + ' ' + Math.round(this.H) + '" role="img" aria-label="' + esc(label) + '">' + this.o.join('') + '</svg>'; }
  };
  var PICS = {};

  /* ------------------------------------------------------------------ shaft fit */
  PICS.fits = {
    views: [['loose', 'Loosest pair'], ['mid', 'Middle'], ['tight', 'Tightest pair']], first: 'mid',
    draw: function (v, r, D, W, view) {
      var f = C.fit(v.size, v.hl, +v.hg, v.sl, +v.sg), g = view === 'loose' ? f.loosest : view === 'tight' ? f.tightest : (f.loosest + f.tightest) / 2;
      var p = new Pic(W, W > 500 ? 238 : 172), k = p.k, R = 40 * k, O = 64 * k, cy = 26 + O + 6, big = Math.max(Math.abs(f.loosest), Math.abs(f.tightest), 1), s = 20 * k / big;
      var q = g * s, rs = R - q / 2, drop = q > 0 ? q / 2 : 0, y0 = cy + drop, x0 = 52 * k, x1 = 146 * k, sx0 = 12 * k, sx1 = 186 * k, ex = W > 500 ? 470 : 281, bad = g < 0;
      var word = Math.abs(g) < 0.05 ? 'No gap at all' : sig(Math.abs(g), 3) + ' µm ' + (bad ? 'too big for the hole' : 'gap');
      /* cut through the two parts */
      p.rect(x0, cy - O, x1 - x0, O - R, 'p-a').rect(x0, cy + R, x1 - x0, O - R, 'p-a').rect(sx0, y0 - rs, sx1 - sx0, 2 * rs, 'p-b');
      if (bad) p.rect(x0, cy - rs, x1 - x0, rs - R, 'p-bad').rect(x0, cy + R, x1 - x0, rs - R, 'p-bad');
      else if (q > 0.4) p.rect(x0, cy - R, x1 - x0, q, 'p-gap');
      p.line(sx0 - 8, y0, sx1 + 8, y0, 'dimline', 'stroke-dasharray="12 4 3 4"');
      p.text((sx0 + sx1) / 2, cy - O - 10, word, bad ? 't-bad' : 't-acc', 'm');
      /* end view, the shaft resting where gravity leaves it */
      p.circ(ex, cy, O, 'p-a').circ(ex, cy, R, bad ? 'p-bad' : 'p-gap').circ(ex, y0, bad ? R : rs, 'p-b');
      if (bad) p.circ(ex, cy, rs, 'none s-bad', 'stroke-width="1.5"');
      p.text(x0 + 6, cy + O - 7, 'Hole', 't-ink').text(sx0 + 6, y0 + 5 - 12, 'Shaft', 't-dark');
      var real = s * 1000 / (2 * R / v.size);
      var feel = f.type === 'clearance' ? 'Every pair slides together by hand.' : f.type === 'interference' ? 'Every pair has to be pressed, or the hole part heated.' : 'Some pairs slide together and some need a press or a tap.';
      /* second picture: the two tolerance bands, and what a batch gives */
      var M = new Pic(W, W > 500 ? 210 : 316), wide = W > 500, zw = wide ? 330 : 360, all = [0, f.hole.hi, f.hole.lo, f.shaft.hi, f.shaft.lo], hi = Math.max.apply(null, all), lo = Math.min.apply(null, all), Y = function (d) { return 36 + (hi - d) / (hi - lo || 1) * 124; };
      M.line(8, Y(0), zw - 6, Y(0), 'dimline', 'stroke-dasharray="4 4"').text(8, Y(0) + (Y(0) < 40 ? 16 : -6), 'exact size');
      var pick = view === 'loose' ? [f.hole.hi, f.shaft.lo] : view === 'tight' ? [f.hole.lo, f.shaft.hi] : [(f.hole.hi + f.hole.lo) / 2, (f.shaft.hi + f.shaft.lo) / 2];
      [[f.hole, 92, 'Hole', 'p-a', pick[0]], [f.shaft, 214, 'Shaft', 'p-b', pick[1]]].forEach(function (z) {
        var a = Y(z[0].hi), b = Math.max(a + 2, Y(z[0].lo)), near = b - a < 26;
        M.rect(z[1], a, 64, b - a, z[3]).text(z[1] + 32, a - (near ? 8 : 8), z[2], 't-ink', 'm');
        M.text(z[1] + 70, a + (near ? 0 : 5), (z[0].hi > 0 ? '+' : '') + sig(z[0].hi)).text(z[1] + 70, b + (near ? 12 : 5), (z[0].lo > 0 ? '+' : '') + sig(z[0].lo));
        M.line(z[1] - 6, Y(z[4]), z[1] + 64, Y(z[4]), bad ? 's-bad' : 'acc', 'stroke-width="2.5"');
      });
      var bx = wide ? 370 : 24, bw = wide ? 250 : 312, by = wide ? 160 : 276, m = (f.loosest + f.tightest) / 2, sd = Math.hypot(f.hole.hi - f.hole.lo, f.shaft.hi - f.shaft.lo) / 6, a0 = Math.min(f.tightest, 0), a1 = Math.max(f.loosest, 0), X = function (x) { return bx + (x - a0) / (a1 - a0 || 1) * bw; };
      M.bell(X, m, sd, f.tightest, f.loosest, by, wide ? 104 : 74, 'p-gap');
      if (f.tightest < 0) M.bell(X, m, sd, f.tightest, Math.min(0, f.loosest), by, wide ? 104 : 74, 'p-bad', f.loosest > 0 ? 'clip-path="inset(0 0 0 0)"' : '');
      if (f.type === 'transition') { /* the part of the hill left of zero is red, cut straight at zero */
        M.o.pop(); var pts = [[X(f.tightest), by]]; for (var i = 0; i <= 30; i++) { var t = f.tightest * (1 - i / 30), z = (t - m) / sd; pts.push([X(t), by - (wide ? 104 : 74) * Math.exp(-z * z / 2)]); } pts.push([X(0), by]); M.poly(pts, 'p-bad');
      }
      M.line(bx - 8, by, bx + bw + 8, by, 'dimline').line(X(0), by - (wide ? 116 : 84), X(0), by + 5, 'ink');
      M.text(X(f.tightest), by + 20, sig(f.tightest, 3), f.tightest < 0 ? 't-bad' : '', 'm').text(X(f.loosest), by + 20, sig(f.loosest, 3) + ' µm', f.loosest < 0 ? 't-bad' : '', 'm');
      return { svg: p.svg('A shaft in its hole, seen cut through and from the end. ' + word + '. ' + feel), caption: feel + ' The ' + (bad ? 'overlap' : 'gap') + ' is drawn ' + sig(Math.max(1, real), 2) + ' times bigger than it is.',
        more: { svg: M.svg('Tolerance bands of the hole and shaft, and the spread of gaps across a batch'), caption: 'Top: where each part is allowed to be, in µm from the exact size, with the pair in the picture marked. ' + 'The hill: the gaps a batch gives. Right of the upright line is a gap, left of it has to be pressed.' } };
    }
  };

  /* ------------------------------------------------------------------ bolt torque */
  PICS.torque = {
    draw: function (v, r, D, W) {
      var j = r.joint, d = j.d, wide = W > 500, H = wide ? 400 : 318, p = new Pic(W, H), give = j.give.id, over = j.give.load / r.preload;
      var le = Math.min(j.le, 2.6 * d), grip = 1.05 * d, tail = 0.45 * d, wash = j.washer ? 0.18 * d : 0, u = Math.min((H - 30) / (0.65 * d + wash + grip + le + tail + (j.nut ? 0 : 0.25 * d)), (wide ? 74 : 54) / d);
      var cx = wide ? 190 : 118, B = d * u / 2, y = 20, yh = y + 0.65 * d * u, yw = yh + wash * u, yg = yw + grip * u, ye = yg + le * u, yt = ye + tail * u, hw = 0.75 * d * u, hole = 0.55 * d * u, pw = wide ? 160 : 104, dep = 0.6134 * j.pitch * u, pt = j.pitch * u;
      var hot = function (id) { return give === id; };
      p.H = Math.max(yt, j.nut ? 0 : Math.min(H - 8, ye + 0.35 * d * u + tail * u), wide ? 220 : 236) + 10; H = p.H;
      /* clamped part, then the tapped part or the nut */
      p.rect(cx - pw, yw, pw - hole, yg - yw, 'p-a').rect(cx + hole, yw, pw - hole, yg - yw, 'p-a');
      if (j.nut) { p.rect(cx - pw, yg - 0.38 * grip * u, 2 * pw, 0, 'none').line(cx - pw, yg - 0.45 * grip * u, cx - hole, yg - 0.45 * grip * u, 'line').line(cx + hole, yg - 0.45 * grip * u, cx + pw, yg - 0.45 * grip * u, 'line'); }
      /* one side of a screw thread as a zigzag from y1 to y2 */
      var zig = function (side, y1, y2, r0) { var out = [], n = Math.max(1, Math.round((y2 - y1) / pt)), t = (y2 - y1) / n; for (var i = 0; i < n; i++) out.push([cx + side * r0, y1 + i * t], [cx + side * (r0 - dep), y1 + (i + 0.5) * t]); out.push([cx + side * r0, y2]); return out; };
      var block = j.nut ? hw * 1.06 : pw, foot = j.nut ? ye : Math.min(H - 8, ye + 0.35 * d * u + tail * u);
      [-1, 1].forEach(function (q) { p.poly(zig(q, yg, ye, B).concat([[cx + q * B, foot], [cx + q * block, foot], [cx + q * block, yg]]), j.nut ? 'p-b' : 'p-c'); });
      if (!j.nut) p.rect(cx - B, ye, 2 * B, foot - ye - 0.12 * d * u, 'p-void');
      if (j.washer) p.rect(cx - d * u, yh, 2 * d * u, wash * u, 'p-b');
      /* the bolt: head, plain shank, thread */
      var end = Math.min(yt, foot - (j.nut ? -tail * u : 0.16 * d * u)), th0 = yg - 2 * pt, left = zig(-1, th0, end, B), right = zig(1, th0, end, B).reverse();
      p.poly([[cx - B, yh], [cx - B, th0]].concat(left, right, [[cx + B, th0], [cx + B, yh]]), 'p-b');
      p.poly([[cx - hw, yh], [cx - hw, y + 5], [cx - hw + 6, y], [cx + hw - 6, y], [cx + hw, y + 5], [cx + hw, yh]], 'p-b');
      /* share of the load each engaged thread takes: about a third on the first, then falling */
      var share = [0.33, 0.27, 0.20, 0.12, 0.08], nt = Math.max(1, Math.round((ye - yg) / pt)), step = (ye - yg) / nt;
      for (var i = 0; i < Math.min(nt, 5); i++) [-1, 1].forEach(function (q) { p.poly([[cx + q * B, yg + i * step], [cx + q * (B - dep), yg + (i + 0.5) * step], [cx + q * B, yg + (i + 1) * step]], 'f-acc', 'opacity="' + (share[i] / 0.33).toFixed(2) + '"'); });
      /* the weak spot */
      var wy = 0;
      if (hot('snap')) { var a = [], b = []; for (i = 0; i <= 8; i++) { var X = cx - B + 2 * B * i / 8, up = (i % 2 ? 3 : -2); a.push([X, yg - 4 + up]); b.unshift([X, yg + 3 + up]); } p.poly(a.concat(b), 'f-bad'); wy = yg; }
      if (hot('bolt') || hot('hole')) { [-1, 1].forEach(function (q) { var x = cx + q * (hot('bolt') ? B - dep : B); p.line(x, yg, x, ye, 's-bad', 'stroke-width="4"'); }); wy = (yg + ye) / 2; }
      if (hot('dent')) { var ow = (j.washer ? 1 : 0.75) * d * u; [-1, 1].forEach(function (q) { p.rect(cx + q * hole, yw - 1, q * (ow - hole), 6, 'f-bad'); }); wy = yw; }
      /* squeeze arrows */
      var ax = cx - pw * (wide ? 0.86 : 0.88), mid = (yw + yg) / 2; p.arrow(ax, yw + 3, ax, mid - 3, 'acc', 2.5).arrow(ax, yg - 3, ax, mid + 3, 'acc', 2.5);
      /* words on the right */
      var tx = wide ? 392 : 236, tw = W - tx - 4, call = function (yy, a, c1, b, c2) { p.text(tx, yy, a, c1); p.text(tx, yy + 18, b, c2); };
      var y1 = Math.min(yh - 4, 44); call(y1, 'Tighten to', '', sig(C.torqueKFd(r.k, r.preload, d), 3) + ' N·m', 't-acc');
      call(y1 + 50, 'It squeezes with', '', sig(r.preload / 1000, 3) + ' kN', 't-acc');
      var wl = clamp(wy, y1 + 112, H - 62), words = j.give.name.split(' '), l1 = '', l2 = ''; words.forEach(function (w) { if (!l2 && (l1 + ' ' + w).length * 7.4 < tw) l1 = (l1 + ' ' + w).trim(); else l2 = (l2 + ' ' + w).trim(); });
      p.text(tx, wl, 'Gives first', ''); p.text(tx, wl + 18, l1, 't-bad'); if (l2) p.text(tx, wl + 36, l2, 't-bad');
      p.line(cx + (hot('dent') ? (j.washer ? 1 : 0.75) * d * u : B), wy, tx - 6, wl + 13, 's-bad', 'stroke-dasharray="3 3"');
      /* second picture: keep turning, and what happens in what order */
      var rows = j.rows, M = new Pic(W, 44 + rows.length * 40), T = C.torqueKFd(r.k, r.preload, d), max = Math.max(rows[Math.min(rows.length, 4) - 1].torque, T * 1.4), x0 = 6, xw = W - 12 - (wide ? 90 : 78), Xt = function (t) { return x0 + Math.min(1, t / max) * xw; };
      M.rect(x0, 30, Xt(T) - x0, rows.length * 40 + 4, 'p-zone').line(Xt(T), 24, Xt(T), M.H - 6, 'acc', 'stroke-width="2"').text(Xt(T), 16, 'your torque, ' + sig(T, 3) + ' N·m', 't-acc', 'm');
      rows.forEach(function (q, i) {
        var yy = 40 + i * 40, off = q.torque > max, c = q.id === give ? 'f-bad' : 'f-dim';
        M.text(x0 + 4, yy + 10, q.name, q.id === give ? 't-bad halo' : 't-ink halo').rect(x0, yy + 17, Xt(q.torque) - x0, 8, c).text(Xt(q.torque) + 6, yy + 26, sig(q.torque, 3) + (off ? ' →' : ''), q.id === give ? 't-bad' : '');
      });
      return { svg: p.svg('Cut through the bolted joint. ' + j.give.name + ' first, at about ' + sig(j.give.torque, 3) + ' N·m, ' + sig(over, 2) + ' times this torque'),
        caption: 'Cut through the joint, to scale. The orange threads are the ones carrying the load: the first takes about a third of it. Red is where it gives if you keep turning.',
        more: { svg: M.svg('What gives as you keep turning, in order of torque'), caption: 'Keep turning and this is the order things give, in N·m. A bolt that has stretched still holds, but should not be used again.' } };
    }
  };

  /* ------------------------------------------------------------------ tolerance stack */
  PICS.stack = {
    focus: true,
    views: [['loop', 'Stack loop'], ['odds', 'How the gap varies'], ['share', 'What matters most']],
    draw: function (v, r, D, W, view, focus) {
      var S = r.stack, rows = S.rows.slice(), wide = W > 500, at = /^[ndvt](\d)$/.exec(focus || ''), hot = at ? +at[1] : 0, p;
      rows = rows.filter(function (x) { return x.sign > 0; }).concat(rows.filter(function (x) { return x.sign < 0; }));
      var bad = S.nominal < 0;
      if (view === 'share') {
        var by = rows.filter(function (x) { return x.tol > 0; }).sort(function (a, b) { return b.tol - a.tol; });
        p = new Pic(W, Math.max(1, by.length) * 42 + 14);
        if (!by.length) p.text(W / 2, 30, 'No tolerances entered yet', '', 'm');
        by.forEach(function (x, i) { var q = x.tol * x.tol / S.sq, yy = 8 + i * 42, full = W - 70; p.text(6, yy + 13, cut(x.name, W - 130), 't-ink').text(W - 6, yy + 13, '± ' + sig(x.tol, 4), '', 'e').rect(6, yy + 20, full, 10, 'p-zone').rect(6, yy + 20, full * q, 10, i ? 'f-dim' : 'f-acc').text(W - 6, yy + 30, fx(q * 100, 0) + ' %', i ? '' : 't-acc', 'e'); });
        return { svg: p.svg('Share of the variation from each part'), caption: 'Share of the gap’s variation that comes from each part. Tightening the top one does the most good.' };
      }
      if (view === 'odds') {
        p = new Pic(W, 236);
        var half = Math.max(S.wc, 1e-9), lo = S.nominal - half, hi = S.nominal + half, pts = [lo, hi]; if (isFinite(S.min)) pts.push(S.min); if (isFinite(S.max)) pts.push(S.max); if (lo < 0 && hi > 0) pts.push(0);
        var a = Math.min.apply(null, pts), b = Math.max.apply(null, pts), pad = (b - a) * 0.08; a -= pad; b += pad;
        var X = function (x) { return 14 + (x - a) / (b - a) * (W - 28); }, y0 = 168, sd = S.rss / 3, h = 112;
        if (isFinite(S.min)) p.rect(X(a), 34, X(S.min) - X(a), y0 - 34, 'p-badzone'); if (isFinite(S.max)) p.rect(X(S.max), 34, X(b) - X(S.max), y0 - 34, 'p-badzone');
        if (sd > 0) p.bell(X, S.nominal, sd, lo, hi, y0, h, 'p-gap'); else p.line(X(S.nominal), y0, X(S.nominal), y0 - h, 'acc', 'stroke-width="3"');
        p.line(X(a), y0, X(b), y0, 'dimline');
        if (isFinite(S.min)) p.line(X(S.min), 34, X(S.min), y0, 's-bad', 'stroke-width="2"').text(X(S.min), 26, 'smallest ' + sig(S.min, 4), 't-bad', isFinite(S.max) ? 's' : 'm');
        if (isFinite(S.max)) p.line(X(S.max), 34, X(S.max), y0, 's-bad', 'stroke-width="2"').text(X(S.max), 26, 'largest ' + sig(S.max, 4), 't-bad', isFinite(S.min) ? 'e' : 'm');
        p.dim(X(S.nominal - S.rss), y0 + 14, X(S.nominal + S.rss), y0 + 14, 'acc').text(X(S.nominal), y0 + 32, 'almost every build: ' + fx(S.nominal - S.rss, 3) + ' to ' + fx(S.nominal + S.rss, 3), 't-acc', 'm');
        p.text(X(S.nominal), y0 + 56, 'every part at its limit: ' + fx(lo, 3) + ' to ' + fx(hi, 3) + ' mm', '', 'm');
        return { svg: p.svg('Spread of gaps across many builds'), caption: isFinite(S.pass) ? 'The hill is the gap across many builds. Any of it in the red is a build outside your limits.' : 'The hill is the gap across many builds. Enter a smallest or largest gap to see where your limits fall.' };
      }
      /* the parts in place, and under them the loop: out along the + rows, back along the − rows, and the gap that closes it */
      var ends = [0], x = 0; rows.forEach(function (q) { x += q.sign * q.nominal; ends.push(x); });
      var mn = Math.min.apply(null, ends), mx = Math.max.apply(null, ends), rowH = wide ? 40 : 36, top = 64, H = top + 30 + rows.length * rowH + 58; p = new Pic(W, H);
      var L = 26, Rr = W - 26, Xl = function (t) { return L + (t - mn) / (mx - mn || 1) * (Rr - L); }, acc = 0, y = top + 34, px = Xl(0);
      var plus = 0; rows.forEach(function (q) { if (q.sign > 0) plus += q.nominal; });
      if (plus > 0) p.rect(Xl(0) - 14, 8, Xl(plus) - Xl(0) + 28, top - 10, 'p-a').rect(Xl(0), 18, Xl(plus) - Xl(0), top - 20, 'p-void');
      x = 0; rows.forEach(function (q, i) { var nx = x + q.sign * q.nominal; if (q.sign < 0) p.rect(Xl(nx), 24, Xl(x) - Xl(nx), top - 26, (rows.length - i) % 2 ? 'p-b' : 'p-c', hot && S.rows.indexOf(q) === hot - 1 ? 'style="fill:var(--accent)"' : ''); x = nx; });
      p.rect(Xl(0), 24, Xl(S.nominal) - Xl(0), top - 26, bad ? 'p-bad' : 'p-gap');
      p.line(px, top - 6, px, H - 34, 'dimline', 'stroke-dasharray="3 4"');
      var fz = S.wc > 0 ? Math.max(1, Math.min(26, (Rr - L) * 0.09) / (S.wc / (mx - mn || 1) * (Rr - L))) : 1, pxmm = (Rr - L) / (mx - mn || 1);
      x = 0; rows.forEach(function (q, i) {
        var nx = x + q.sign * q.nominal, yy = y + i * rowH, me = hot && S.rows.indexOf(q) === hot - 1, bw;
        acc += q.tol; bw = acc * pxmm * fz;
        p.rect(Xl(nx) - bw, yy - 5, 2 * bw, 10, 'p-fuzz').arrow(Xl(x), yy, Xl(nx), yy, me ? 'acc' : 'ink', me ? 3 : 2);
        var name = cut(q.name, W - 170) + '  ' + (q.sign > 0 ? '+' : '−') + sig(q.nominal, 6) + ' ± ' + sig(q.tol, 4);
        p.text((Xl(x) + Xl(nx)) / 2, yy - 9, name, (me ? 't-acc' : 't-ink') + ' halo', 'm');
        p.line(Xl(nx), yy, Xl(nx), yy + rowH, 'dimline', 'stroke-dasharray="3 4"'); x = nx;
      });
      var gy = y + rows.length * rowH; /* the closing arrow */
      p.dim(Xl(0), gy, Xl(S.nominal), gy, bad ? 's-bad' : 'acc').text((Xl(0) + Xl(S.nominal)) / 2 + 8, gy + 22, (bad ? 'Overlap ' : 'Gap ') + fx(Math.abs(S.nominal), 3) + ' mm, from ' + fx(S.nominal - S.wc, 3) + ' to ' + fx(S.nominal + S.wc, 3), bad ? 't-bad halo' : 't-acc halo', 'm');
      return { svg: p.svg('Stack loop. Out along the plus parts, back along the minus parts, and the gap left over is ' + fx(S.nominal, 3) + ' mm'), caption: 'Start at the dashed line, go out along the + parts and back along the − parts. What is left is the gap. The shaded tips show how the tolerance builds up' + (fz > 1.5 ? ', drawn ' + sig(fz, 2) + ' times bigger than it is.' : '.') };
    }
  };

  /* ------------------------------------------------------------------ beam */
  PICS.beam = {
    draw: function (v, r, D, W) {
      var k = v.kind, cant = k.indexOf('cant') === 0, fixed = k.indexOf('ff') === 0, udl = k.indexOf('udl') > 0, wide = W > 500, p = new Pic(W, wide ? 250 : 196), mat = D.MATERIALS[v.mat], F = C.convert(v.load, v.lu, 'N');
      var s = C.section(v.sec, v.a, v.b), b = C.beam(k, F, v.len, mat[1] * 1000, s.I), ratio = Math.abs(b.moment * s.c / s.I) / mat[2], up = F < 0 ? -1 : 1;
      var x0 = 40, x1 = wide ? 440 : 246, y0 = wide ? 92 : 78, L = x1 - x0, real = Math.abs(b.deflection) / v.len * L, amp = clamp(real, wide ? 44 : 32, wide ? 96 : 66) * up * (b.deflection ? 1 : 0), th = clamp(L * (v.sec === 'rect' ? v.b : v.a) / v.len, 7, 26);
      var shape = function (t) { if (k === 'cant-point') return t * t * (3 - t) / 2; if (k === 'cant-udl') return t * t * (6 - 4 * t + t * t) / 3; var u = t <= 0.5 ? t : 1 - t; if (k === 'ss-point') return u * (3 - 4 * u * u); if (k === 'ff-point') return 4 * u * u * (3 - 4 * u); if (k === 'ff-udl') return 16 * t * t * (1 - t) * (1 - t); return 16 / 5 * t * (1 - 2 * t * t + t * t * t); };
      var mom = function (t) { return k === 'cant-point' ? 1 - t : k === 'cant-udl' ? (1 - t) * (1 - t) : k === 'ss-point' ? 1 - Math.abs(2 * t - 1) : k === 'ff-point' ? Math.abs(1 - 4 * Math.min(t, 1 - t)) : k === 'ff-udl' ? Math.abs(1 - 6 * t * (1 - t)) : 4 * t * (1 - t); };
      var Y = function (t) { return y0 + amp * shape(t); }, X = function (t) { return x0 + L * t; }, n = 24;
      p.line(x0, y0, x1, y0, 'dimline', 'stroke-dasharray="4 4"');
      if (cant) p.rect(x0 - 22, y0 - 42, 22, 96, 'p-a');
      else if (fixed) p.rect(x0 - 22, y0 - 42, 22, 96, 'p-a').rect(x1, y0 - 42, 22, 96, 'p-a');
      else [x0, x1].forEach(function (x) { p.poly([[x, y0 + th / 2 + 1], [x - 11, y0 + th / 2 + 20], [x + 11, y0 + th / 2 + 20]], 'p-a'); });
      for (var i = 0; i < n; i++) { var a = i / n, c = (i + 1) / n + 0.004, q = [[X(a), Y(a) - th / 2], [X(c), Y(Math.min(1, c)) - th / 2], [X(c), Y(Math.min(1, c)) + th / 2], [X(a), Y(a) + th / 2]]; p.poly(q, 'f-part').poly(q, 'f-bad', 'opacity="' + clamp(ratio * mom((i + 0.5) / n), 0, 1).toFixed(2) + '"'); }
      var arr = function (t, l) { var y = Y(t) - up * (th / 2 + 2); p.arrow(X(t), y - up * l, X(t), y, 'ink', 2); };
      if (udl) for (i = 0; i <= 6; i++) arr(i / 6, 20); else arr(cant ? 1 : 0.5, 30);
      p.text(udl || !cant ? (x0 + x1) / 2 : x1, up > 0 ? 18 : p.H - 8, sig(v.load, 3) + ' ' + ({ kgf: 'kg', lbf: 'lb' }[v.lu] || v.lu) + (udl ? ' spread along it' : ''), 't-ink', udl || !cant ? 'm' : 'e');
      var at = cant ? 1 : 0.5, xm = X(at) + (cant ? 12 : 0), yy = Y(at);
      if (Math.abs(amp) > 3) p.line(xm, y0, xm, yy, 'acc', 'stroke-width="2"');
      p.text(cant ? x1 : xm, Math.max(y0, yy) + th / 2 + 22, 'sags ' + sig(Math.abs(b.deflection), 3) + ' mm', 't-acc halo', cant ? 'e' : 'm');
      /* the section, to scale with itself */
      var cx = wide ? 560 : 312, cy = y0 + 6, z = (wide ? 70 : 52) / Math.max(v.a, v.sec === 'rect' ? v.b : 0), w = v.a * z, h = (v.sec === 'rect' ? v.b : v.a) * z;
      if (v.sec === 'round' || v.sec === 'tube') { p.circ(cx, cy, w / 2, 'p-b'); if (v.sec === 'tube') p.circ(cx, cy, v.b * z / 2, 'p-void'); }
      else if (v.sec === 'own') p.rect(cx - w / 2, cy - h / 2, w, h, 'none ink', 'stroke-dasharray="4 4"');
      else { p.rect(cx - w / 2, cy - h / 2, w, Math.max(2, h), 'p-b'); if (v.sec === 'rtube') p.rect(cx - w / 2 + v.b * z, cy - w / 2 + v.b * z, w - 2 * v.b * z, w - 2 * v.b * z, 'p-void'); }
      p.text(cx, cy + Math.max(h / 2, 12) + 20, v.sec === 'own' ? 'I ' + sig(v.b, 3) + ' cm⁴' : v.sec === 'rect' ? sig(v.a, 4) + ' × ' + sig(v.b, 4) : 'Ø'.slice(0, v.sec === 'rtube' ? 0 : 1) + sig(v.a, 4) + (v.sec === 'round' ? '' : v.sec === 'tube' ? ' / ' + sig(v.b, 4) : ' × ' + sig(v.b, 3)), '', 'm').text(cx, cy - Math.max(h / 2, 12) - 10, 'cut through', '', 'm');
      return { svg: p.svg('Beam bending under load, sagging ' + sig(Math.abs(b.deflection), 3) + ' mm, with stress at ' + fx(ratio * 100, 0) + ' percent of its limit'), caption: 'Redder means more stressed: the worst spot is at ' + sig(ratio * 100, 2) + ' % of what the material takes. ' + (Math.abs(amp) > real * 1.2 ? 'The sag is drawn ' + sig(Math.abs(amp) / (real || 1), 2) + ' times bigger than it is.' : Math.abs(amp) < real * 0.8 ? 'The real sag is bigger than drawn, too much for these formulas.' : 'The sag is drawn to scale.') };
    }
  };

  /* ------------------------------------------------------------------ press fit */
  PICS.press = {
    draw: function (v, r, D, W) {
      var wide = W > 500, p = new Pic(W, wide ? 262 : 208), bore = isFinite(v.bore) ? v.bore : 0, h = D.SOLIDS[v.hub], s = D.SOLIDS[v.shaft];
      var at = function (um) { return C.pressFit(v.d, v.od, bore, um / 1000, v.len, h[1] * 1000, h[2], s[1] * 1000, s[2], v.mu); }, lo = at(v.imin), hi = at(v.imax);
      var O = wide ? 88 : 62, z = O / (v.od / 2), R = v.d / 2 * z, B = bore / 2 * z, cy = 34 + O, ex = wide ? 480 : 282, len = clamp(v.len * z, 22, wide ? 170 : 96), x0 = wide ? 130 : 62;
      /* the shaft part way in, from the side */
      p.rect(x0, cy - O, len, O - R, 'p-a').rect(x0, cy + R, len, O - R, 'p-a').rect(x0 - 34, cy - R, 34 + len * 0.55, 2 * R, 'p-b'); if (B > 1) p.rect(x0 - 34, cy - B, 34 + len * 0.55, 2 * B, 'p-void');
      p.rect(x0, cy - R - 1.5, len * 0.55, 3, 'f-bad').rect(x0, cy + R - 1.5, len * 0.55, 3, 'f-bad');
      p.arrow(6, cy, x0 - 38, cy, 'acc', 3).text(6, cy + O + 24, 'Push with ' + sig(hi.force / 1000, 3) + ' kN', 't-acc');
      /* end on: rings of the hub, redder where the hoop stress is higher */
      var hoop = function (q) { return 1 + O * O / (q * q); }, top = hoop(R), n = 10; p.circ(ex, cy, O, 'p-a');
      for (var i = 0; i < n; i++) { var a = O - (O - R) * i / n; p.circ(ex, cy, a, i ? 'ring' : 'none', 'style="fill:' + mix(hoop(a - (O - R) / n / 2) / top) + '"'); }
      p.circ(ex, cy, R, 'p-b'); if (B > 1) p.circ(ex, cy, B, 'p-void');
      for (i = 0; i < 8; i++) { var t = i * P / 4 + P / 8, l = Math.min(16, (O - R) * 0.8); p.arrow(ex + (R + 1) * Math.cos(t), cy + (R + 1) * Math.sin(t), ex + (R + l) * Math.cos(t), cy + (R + l) * Math.sin(t), 'ink', 1.5); }
      p.text(ex, 18, 'Holds ' + sig(lo.torque, 3) + ' N·m', 't-acc', 'm').text(ex, cy + O + 24, sig(hi.hubStress, 3) + ' MPa at the bore', 't-bad', 'm').text(x0 + len / 2, 18, 'Hub', '', 'm');
      return { svg: p.svg('Shaft being pressed into a hub, and the hub from the end showing the stress around the bore'), caption: 'Sizes are to scale. Redder means more stretch in the hub, worst at the bore: compare it with the yield strength of your hub.' };
    }
  };
  /* a grey-to-red mix, 0 to 1 */
  function mix(t) { t = clamp(t, 0, 1); var a = [63, 58, 51], b = [229, 112, 95]; return 'rgb(' + a.map(function (x, i) { return Math.round(x + (b[i] - x) * t); }).join(',') + ')'; }

  /* ------------------------------------------------------------------ spring */
  PICS.spring = {
    draw: function (v, r, D, W) {
      var wide = W > 500, p = new Pic(W, wide ? 290 : 234), x = isFinite(v.defl) ? v.defl : 0, N = v.coils + 2, solid = N * v.wire, free = isFinite(v.free) ? v.free : solid * 2, now = free - x, over = now < solid - 1e-9;
      var base = p.H - 30, z = Math.min((base - 26) / free, (wide ? 130 : 88) / v.od), Dm = v.od - v.wire, k = C.springRate(v.wire, Dm, v.coils, D.WIRE[v.mat][1] * 1000);
      var coil = function (cx, L, c) {
        var n = Math.max(2, Math.min(40, Math.round(N))), w = Math.max(1.5, v.wire * z), q = Dm / 2 * z, top = base - L * z + w / 2, step = (L * z - w) / n;
        for (var i = 0; i < n; i++) p.line(cx + q, top + (i + 0.5) * step, cx - q, top + (i + 1) * step, 'coil-back', 'stroke-width="' + n1(w) + '"');
        for (i = 0; i < n; i++) p.line(cx - q, top + i * step, cx + q, top + (i + 0.5) * step, c, 'stroke-width="' + n1(w) + '" stroke-linecap="round"');
      };
      var a = wide ? 170 : 62, b = wide ? 340 : 176, hw = v.od / 2 * z + 8, tx = b + hw + 14;
      p.line(a - hw, base, b + hw, base, 'ink', 'stroke-width="2"'); coil(a, free, 'coil'); coil(b, Math.max(now, solid), over ? 'coil-bad' : 'coil');
      p.line(a + hw, base - free * z, b + hw + 6, base - free * z, 'dimline', 'stroke-dasharray="3 4"').line(b - hw, base - solid * z, tx + 8, base - solid * z, 's-bad', 'stroke-dasharray="3 4"');
      if (x > 0) p.arrow(b, Math.max(6, base - free * z - 2), b, base - Math.max(now, solid) * z, 'acc', 2.5);
      p.text(a, base + 20, 'free, ' + sig(free, 4), '', 'm').text(b, base + 20, 'at ' + sig(now, 4) + ' mm', over ? 't-bad' : '', 'm');
      var top = Math.max(18, Math.min(base - free * z + 14, base - solid * z - 60)); p.text(tx, top, 'Pushes back', '').text(tx, top + 18, sig(k * x, 3) + ' N', 't-acc').text(tx, base - solid * z - 7, over ? 'cannot go below' : 'all coils touch', 't-bad').text(tx, base - solid * z + 17, sig(solid, 3) + ' mm', 't-bad');
      return { svg: p.svg('The spring free and compressed by ' + sig(x, 3) + ' mm'), caption: over ? 'You asked for more travel than the spring has: the coils touch before it gets there.' : 'Drawn to scale. The red line is where the coils touch and the spring turns into a solid tube.' };
    }
  };

  /* ------------------------------------------------------------------ thermal growth */
  PICS.thermal = {
    draw: function (v, r, D, W) {
      var dT = v.t1 - v.t0, g = [v.a, v.b].map(function (m) { return D.CTE[m][1] * v.len / 1000 * dT; }), wide = W > 500, p = new Pic(W, 196), big = Math.max(Math.abs(g[0]), Math.abs(g[1]), 1e-9), room = wide ? 110 : 70, x0 = 10, L = W - 20 - room - (dT < 0 ? 0 : 0), z = room / big * 0.85;
      if (dT >= 0) L = W - 24 - room;
      var xe = x0 + L;
      p.line(xe, 14, xe, 172, 'dimline', 'stroke-dasharray="4 4"');
      [0, 1].forEach(function (i) {
        var y = 34 + i * 74, w = L + g[i] * z, hot = dT > 0;
        p.rect(x0, y, w, 36, i ? 'p-a' : 'p-b'); if (Math.abs(g[i]) > 0) p.rect(Math.min(xe, x0 + w), y, Math.abs(g[i] * z), 36, hot ? 'p-gap' : 'p-cold');
        p.text(x0 + 8, y + 23, D.CTE[i ? v.b : v.a][0], i ? 't-ink' : 't-dark').text(xe, y - 7, (g[i] > 0 ? '+' : '') + sig(g[i], 3) + ' µm', 't-acc halo', 'm');
      });
      p.text(xe, 188, sig(v.len, 5) + ' mm at ' + sig(v.t0, 3) + ' °C', '', 'm');
      return { svg: p.svg('Two parts of the same length after a change of ' + sig(dT, 3) + ' degrees'), caption: 'Both parts at ' + sig(v.t1, 4) + ' °C. ' + (dT ? 'The change is drawn ' + sig(z / 1000 / (L / v.len) * 1e6 / 1, 2) + ' times bigger than it is.' : '') };
    }
  };

  /* ------------------------------------------------------------------ O-ring */
  PICS.oring = {
    draw: function (v, r, D, W) {
      var wide = W > 500, p = new Pic(W, wide ? 270 : 214), q = C.oring(v.cs, v.id, v.seat, v.depth, v.width), z = Math.min((wide ? 260 : 190) / v.width, (wide ? 130 : 96) / Math.max(v.cs, v.depth)), w = v.width * z, h = v.depth * z, x0 = wide ? 70 : 34, y0 = wide ? 78 : 62;
      var A = P * q.cs * q.cs / 4, sw = Math.min((A - P * v.depth * v.depth / 4) / v.depth + v.depth, v.width) * z, rr = Math.min(h / 2, sw / 2), cx = x0 + 14 + w / 2, full = q.fill > 0.85, st = r.status[1];
      p.rect(x0 - 14, y0 - 30, w + 56, 30, 'p-a').path('M' + (x0 - 14).toFixed(1) + ' ' + (y0 + 3).toFixed(1) + 'h28v' + h.toFixed(1) + 'h' + w.toFixed(1) + 'v' + (-h).toFixed(1) + 'h28v' + (h + 34).toFixed(1) + 'h' + (-w - 56).toFixed(1) + 'z', 'p-c');
      p.raw('<rect x="' + n1(cx - sw / 2) + '" y="' + n1(y0) + '" width="' + n1(sw) + '" height="' + n1(h + 3) + '" rx="' + n1(rr) + '" class="' + (full ? 'p-bad' : 'p-rubber') + '"/>');
      p.circ(cx, y0 + h + 3 - v.cs * z / 2, v.cs * z / 2, 'none acc', 'stroke-dasharray="4 4" stroke-width="1.5"');
      var tx = x0 + w + 54; p.text(tx, y0 + 4, 'Squeezed', '').text(tx, y0 + 22, fx(q.squeeze * 100, 0) + ' %', 't-acc').text(tx, y0 + 50, 'Groove fill', '').text(tx, y0 + 68, fx(q.fill * 100, 0) + ' %', full ? 't-bad' : 't-acc');
      p.dim(x0 + 14, y0 + h + 48, x0 + 14 + w, y0 + h + 48, 'dimline').text(cx, y0 + h + 66, sig(v.width, 4) + ' wide, ' + sig(v.depth, 4) + ' deep', '', 'm'); p.H = y0 + h + 78;
      return { svg: p.svg('O-ring squashed in its groove, ' + fx(q.squeeze * 100, 0) + ' percent squeeze, ' + fx(q.fill * 100, 0) + ' percent fill'), caption: 'Cut through the groove, to scale. The dashed circle is the ring before the parts close on it. The space left beside it is room to swell.' };
    }
  };

  /* ------------------------------------------------------------------ process capability */
  PICS.cpk = {
    draw: function (v, r, D, W) {
      var a = C.parseNumbers(v.data), q = C.capability(a, v.lsl, v.usl), hl = isFinite(v.lsl), hu = isFinite(v.usl), wide = W > 500, p = new Pic(W, 250), s = q.sOverall, w = q.sWithin, lo = Math.min(q.min, hl ? v.lsl : q.min, q.mean - 3.2 * s), hi = Math.max(q.max, hu ? v.usl : q.max, q.mean + 3.2 * s), pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
      var X = function (x) { return 10 + (x - lo) / (hi - lo) * (W - 20); }, y0 = 164, bins = clamp(Math.ceil(Math.sqrt(a.length)) + 2, 6, 18), bw = (q.max - q.min) / bins || 1, n = [], i; for (i = 0; i < bins; i++) n.push(0); a.forEach(function (d) { n[Math.min(bins - 1, Math.floor((d - q.min) / bw))]++; });
      var peak = a.length * bw / (s * Math.sqrt(2 * P)), top = Math.max(peak, Math.max.apply(null, n)), z = 120 / top;
      if (hl) p.rect(X(lo), 28, X(v.lsl) - X(lo), y0 - 28, 'p-badzone'); if (hu) p.rect(X(v.usl), 28, X(hi) - X(v.usl), y0 - 28, 'p-badzone');
      n.forEach(function (c, i) { if (c) p.rect(X(q.min + i * bw) + 0.5, y0 - c * z, Math.max(1, X(q.min + bw) - X(q.min) - 1), c * z, 'p-bars'); });
      var pts = []; for (i = 0; i <= 80; i++) { var x = lo + (hi - lo) * i / 80, t = (x - q.mean) / s; pts.push([X(x), y0 - peak * z * Math.exp(-t * t / 2)]); } p.curve(pts, 'acc', 'stroke-width="2"');
      p.line(X(lo), y0, X(hi), y0, 'dimline');
      if (hl) p.line(X(v.lsl), 26, X(v.lsl), y0 + 6, 's-bad', 'stroke-width="2"').text(X(v.lsl), 18, 'lower ' + sig(v.lsl, 7), 't-bad', hu ? 's' : 'm'); if (hu) p.line(X(v.usl), 26, X(v.usl), y0 + 6, 's-bad', 'stroke-width="2"').text(X(v.usl), 18, 'upper ' + sig(v.usl, 7), 't-bad', hl ? 'e' : 'm');
      var up = !hl || hu && v.usl - q.mean < q.mean - v.lsl, lim = up ? v.usl : v.lsl, d = up ? 1 : -1, ck = q.within.cpk, c = ck >= 1.33 ? 'acc' : 's-bad';
      p.line(X(q.mean), y0 - 6, X(q.mean), y0 + 58, 'ink');
      p.dim(X(q.mean), y0 + 20, X(lim), y0 + 20, 'ink').dim(X(q.mean), y0 + 48, clamp(X(q.mean + d * 3 * w), 4, W - 4), y0 + 48, c);
      p.text(X(q.mean) - d * 8, y0 + 25, 'room to the limit', 't-ink', up ? 'e' : 's').text(X(q.mean) - d * 8, y0 + 53, 'room it needs (3σ)', c === 'acc' ? 't-acc' : 't-bad', up ? 'e' : 's').text(X(q.mean), y0 + 78, 'Cpk = room ÷ need = ' + fx(ck, 2), 't-ink', 'm');
      return { svg: p.svg('Histogram of the measurements against the limits, Cpk ' + fx(ck, 2)), caption: (q.n < 30 ? 'Only ' + q.n + ' readings, so treat this as rough. ' : '') + 'Bars are your parts, the line is a normal fit, red is out of spec.' };
    }
  };
  PICS.yield = {
    draw: function (v, r, D, W) {
      var s = C.parseNumbers(v.steps), wide = W > 500, p = new Pic(W, 214), y0 = 172, i;
      if (!s.length) { var ck = v.cpk > 0 ? v.cpk : 1, X = function (x) { return W / 2 + x * (W / 2 - 12) / (Math.max(4, 3 * ck) + 1); }; p.rect(X(3 * ck), 20, W, y0 - 20, 'p-badzone').rect(0, 20, X(-3 * ck), y0 - 20, 'p-badzone').bell(X, 0, 1, -4, 4, y0, 130, 'p-gap').line(8, y0, W - 8, y0, 'dimline').text(W / 2, y0 + 24, 'Cpk ' + sig(ck, 3) + ' puts the limits ' + sig(3 * ck, 3) + ' σ away', '', 'm'); return { svg: p.svg('Bell curve and limits'), caption: 'The hill is the process, red is out of spec.' }; }
      var n = s.length, rty = 1, all = s.reduce(function (a, y) { return a * y / 100; }, 1), low = Math.max(0, Math.min(0.95, all - (1 - all) * 0.6)), Y = function (f) { return y0 - (f - low) / (1 - low) * 128; }, bw = (W - 16) / (n + 1), worst = Math.min.apply(null, s);
      p.line(8, y0, W - 8, y0, 'dimline'); var g = Math.min(8, bw * 0.15), every = Math.ceil(42 / bw);
      p.rect(8, Y(1), bw - g, y0 - Y(1), 'p-c').text(8 + (bw - g) / 2, Y(1) - 8, '1000', 't-ink', 'm').text(8 + (bw - g) / 2, y0 + 18, 'start', '', 'm');
      s.forEach(function (y, i) { var x = 8 + (i + 1) * bw, was = rty, end = i === n - 1; rty *= y / 100; p.rect(x, Y(rty), bw - g, y0 - Y(rty), end ? 'p-gap' : 'p-c').rect(x, Y(was), bw - g, Y(rty) - Y(was), 'p-bad'); if (end || i % every === 0) p.text(x + (bw - g) / 2, Y(was) - 8, String(Math.round(rty * 1000)), end ? 't-acc' : 't-ink', 'm').text(x + (bw - g) / 2, y0 + 18, String(i + 1), y === worst ? 't-bad' : '', 'm'); });
      p.text(W / 2, y0 + 38, 'process step', '', 'm');
      return { svg: p.svg('Units left after each step out of 1000'), caption: 'Out of 1000 units started, how many are still right first time after each step. Red is what that step loses. The bars do not start at zero.' };
    }
  };

  /* ------------------------------------------------------------------ control chart */
  PICS.chart = {
    draw: function (v, r, D, W) {
      var a = C.parseNumbers(v.data), q = C.imr(a), n = a.length, dp = Math.max(0, Math.min(6, 1 - Math.floor(Math.log10(q.mrBar)))), bad = {}, right = 66; q.flags.forEach(function (f) { bad[f.index] = 1; });
      var X = function (i) { return 12 + i / (n - 1) * (W - 24 - right); };
      var plot = function (H, d, lines, off, label) {
        var p = new Pic(W, H), lo = Math.min.apply(null, d.concat(lines.map(function (l) { return l[0]; }))), hi = Math.max.apply(null, d.concat(lines.map(function (l) { return l[0]; }))), Y = function (y) { return 16 + (hi - y) / (hi - lo || 1) * (H - 36); };
        if (lines.length === 3) p.rect(12, Y(lines[0][0]), W - 24 - right, Y(lines[2][0]) - Y(lines[0][0]), 'p-zone');
        lines.forEach(function (l) { p.line(12, Y(l[0]), W - 12 - right, Y(l[0]), l[2], l[2] === 's-bad' ? 'stroke-width="1.5"' : 'stroke-dasharray="5 4"').text(W - 6, Y(l[0]) + 5, fx(l[0], dp), l[2] === 's-bad' ? 't-bad' : '', 'e'); });
        p.curve(d.map(function (y, i) { return [X(i + off), Y(y)]; }), 'dimline', 'stroke-width="1.5"');
        d.forEach(function (y, i) { var b = off ? y > lines[0][0] : bad[i]; p.circ(X(i + off), Y(y), b ? 5 : n > 60 ? 2 : 3, b ? 'f-bad' : 'f-ink'); });
        return p.svg(label);
      };
      var mr = a.slice(1).map(function (x, i) { return Math.abs(x - a[i]); });
      return { svg: plot(W > 500 ? 250 : 212, a, [[q.ucl, '', 's-bad'], [q.mean, '', 'dimline'], [q.lcl, '', 's-bad']], 0, 'Control chart with ' + q.flags.length + ' flagged points'), caption: 'Each dot is a reading, in order. Between the red lines is the normal wobble of the process. Red dots break a rule and point to a change.',
        more: { svg: plot(130, mr, [[q.mrUcl, '', 's-bad'], [q.mrBar, '', 'dimline']], 1, 'Moving range chart'), caption: 'The jump from each reading to the next. A red dot here is a sudden jump, not a slow drift.' } };
    }
  };

  /* ------------------------------------------------------------------ true position */
  PICS.position = {
    draw: function (v, r, D, W) {
      var wide = W > 500, p = new Pic(W, wide ? 262 : 212), bonus = v.mod === 'hole' ? Math.max(0, v.act - v.mmc) : v.mod === 'pin' ? Math.max(0, v.mmc - v.act) : 0, all = v.tol + bonus, d = Math.hypot(v.dx, v.dy), ok = 2 * d <= all + 1e-12;
      var R = p.H / 2 - 18, z = R / (Math.max(all / 2, d, 1e-9) * 1.12), cx = wide ? 190 : 112, cy = p.H / 2, c = ok ? 'acc' : 's-bad', x = cx + v.dx * z, y = cy - v.dy * z;
      p.circ(cx, cy, all / 2 * z, ok ? 'zone-ok' : 'p-zone', '').line(cx - R - 6, cy, cx + R + 6, cy, 'line').line(cx, cy - R - 6, cx, cy + R + 6, 'line');
      if (bonus > 0) p.circ(cx, cy, v.tol / 2 * z, 'none dimline', 'stroke-dasharray="4 4"');
      p.circ(cx, cy, all / 2 * z, 'none ink', 'stroke-width="1.5"').line(cx, cy, x, cy, 'dimline', 'stroke-width="2"').line(x, cy, x, y, 'dimline', 'stroke-width="2"').line(cx, cy, x, y, c, 'stroke-width="2.5"').circ(x, y, 6, ok ? 'f-acc' : 'f-bad');
      var tx = wide ? 350 : 226, ty = cy - 48; p.text(tx, ty, 'Position', '').text(tx, ty + 18, 'Ø' + fx(2 * d, 3), ok ? 't-acc' : 't-bad').text(tx, ty + 46, 'Allowed', '').text(tx, ty + 64, 'Ø' + fx(all, 3), 't-ink').text(tx, ty + 92, bonus > 0 ? 'dashed: before' : ok ? 'inside the zone' : 'outside the zone', bonus > 0 ? '' : ok ? 't-good' : 't-bad'); if (bonus > 0) p.text(tx, ty + 110, 'the bonus', '');
      return { svg: p.svg('Tolerance zone with the measured centre ' + (ok ? 'inside' : 'outside') + ' it'), caption: 'The circle is where the centre is allowed to be. The dot is where yours is. Position is twice the distance to the middle, because the zone is a diameter.' };
    }
  };

  /* ------------------------------------------------------------------ sample size */
  PICS.sample = {
    draw: function (v, r, D, W) {
      var f = isFinite(v.fail) ? Math.max(0, Math.round(v.fail)) : 0, R = v.rel / 100, n = C.sampleSize(R, v.conf / 100, f), wide = W > 500, p, i;
      if (!isFinite(n)) { p = new Pic(W, 80); p.text(W / 2, 44, 'Too many parts to draw', '', 'm'); return { svg: p.svg('Too many parts to draw') }; }
      var show = Math.min(n, 900), H = wide ? 210 : 168, cell = Math.min(22, Math.sqrt((W - 16) * (H - 40) / show)), cols = Math.floor((W - 16) / cell), rows = Math.ceil(show / cols); while (rows * cell > H - 34) { cell *= 0.97; cols = Math.floor((W - 16) / cell); rows = Math.ceil(show / cols); }
      p = new Pic(W, rows * cell + 38); for (i = 0; i < show; i++) p.rect(8 + (i % cols) * cell, 8 + Math.floor(i / cols) * cell, cell * 0.78, cell * 0.78, i >= show - f ? 'f-bad' : 'f-acc');
      p.text(8, p.H - 8, n > show ? 'first ' + show + ' of ' + n + ' parts' : n + ' parts' + (f ? ', at most ' + f + ' may fail' : ', every one has to pass'), 't-ink');
      /* chance that a design with true reliability x gets through this test */
      var pass = function (x) { var t = Math.pow(x, n), s = t; for (var j = 1; j <= f; j++) { t *= (n - j + 1) / j * (1 - x) / x; s += t; } return Math.min(1, s); };
      var M = new Pic(W, 220), lo = Math.max(0.01, 1 - (1 - R) * 4), X = function (x) { return 44 + (x - lo) / (1 - lo) * (W - 60); }, Y = function (q) { return 176 - q * 150; }, pts = []; for (i = 0; i <= 80; i++) { var x = lo + (1 - lo) * i / 80; pts.push([X(x), Y(pass(Math.min(x, 0.999999999)))]); }
      M.rect(X(lo), Y(1), X(R) - X(lo), 150, 'p-badzone').line(X(lo), Y(0), X(1), Y(0), 'dimline').line(X(lo), Y(0), X(lo), Y(1), 'dimline').curve(pts, 'acc', 'stroke-width="2.5"').line(X(lo), Y(pass(R)), X(R), Y(pass(R)), 's-bad', 'stroke-dasharray="4 4"').circ(X(R), Y(pass(R)), 5, 'f-bad');
      M.text(4, Y(1) + 5, '100%').text(4, Y(0) + 5, '0').text(X(lo), Y(0) + 20, fx(lo * 100, lo > 0.99 ? 2 : 0) + ' %').text(X(1), Y(0) + 20, '100 %', '', 'e').text(X(R), Y(0) + 20, sig(v.rel, 5), 't-bad', 'm').text(W / 2, Y(0) + 38, 'how good the design really is', '', 'm').text(X(R) - 8, Y(pass(R)) - 10, 'slips through ' + sig(pass(R) * 100, 2) + ' %', 't-bad halo', 'e');
      return { svg: p.svg(n + ' parts to test'), caption: 'Every square is a part you have to test' + (f ? '. Red ones are the failures you can still accept.' : '.'), more: { svg: M.svg('Chance of passing the test against true reliability'), caption: 'The chance a design passes this test. In the red are designs worse than you want: the confidence you picked sets how rarely those get through.' } };
    }
  };

  /* ------------------------------------------------------------------ before and after */
  PICS.compare = {
    draw: function (v, r, D, W) {
      var a = C.parseNumbers(v.a), b = C.parseNumbers(v.b), q = C.welch(a, b, v.conf / 100), all = a.concat(b, q.a.mean, q.b.mean, q.a.mean + q.lo, q.a.mean + q.hi), lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), pad = (hi - lo) * 0.05 || 1; lo -= pad; hi += pad;
      var p = new Pic(W, 224), X = function (x) { return 12 + (x - lo) / (hi - lo) * (W - 24); }, real = r.status[1] === 'good', dp = Math.max(0, Math.min(6, 1 - Math.floor(Math.log10(q.se))));
      var row = function (d, y, name, m, c) { var seen = []; p.text(12, y - 30, name + ', average ' + fx(m, dp), 't-ink').line(12, y, W - 12, y, 'line'); d.slice().sort(function (s, t) { return s - t; }).forEach(function (x) { var k = 0; while (seen.some(function (s) { return s[1] === k && Math.abs(s[0] - X(x)) < 9; })) k = k > 0 ? -k : -k + 1; k = clamp(k, -2, 2); seen.push([X(x), k]); p.circ(X(x), y - k * 8, 4.5, c, 'opacity=".85"'); }); p.line(X(m), y - 22, X(m), y + 22, 'acc', 'stroke-width="3"'); };
      row(a, 50, 'Before', q.a.mean, 'f-dim'); row(b, 126, 'After', q.b.mean, 'f-ink');
      p.line(X(q.a.mean), 72, X(q.a.mean), 176, 'acc', 'stroke-dasharray="4 4"').rect(X(q.a.mean + q.lo), 164, X(q.a.mean + q.hi) - X(q.a.mean + q.lo), 12, real ? 'p-gap' : 'p-bars').arrow(X(q.a.mean), 170, X(q.b.mean), 170, 'ink', 2);
      p.text((X(q.a.mean) + X(q.b.mean)) / 2, 198, 'moved ' + (q.diff > 0 ? '+' : '') + fx(q.diff, dp) + ', likely ' + fx(q.lo, dp) + ' to ' + fx(q.hi, dp), real ? 't-acc' : '', 'm'); p.H = 208;
      return { svg: p.svg('Both sets of measurements with their averages'), caption: 'Orange marks are the averages. The bar at the bottom is where the true shift probably lies: ' + (real ? 'it does not reach the dashed line, so the change is real.' : 'it crosses the dashed line, so the change could be luck.') };
    }
  };

  /* ------------------------------------------------------------------ gage R&R */
  PICS.grr = {
    draw: function (v, r, D, W) {
      var m = +v.m, t = +v.r, L = String(v.data).split(/\n/).filter(function (l) { return l.trim(); }).map(C.parseNumbers), n = L[0].length, rows = [], i; for (i = 0; i < m; i++) rows.push(L.slice(i * t, i * t + t)); var g = C.gageRR(rows), all = [].concat.apply([], L), lo = Math.min.apply(null, all), hi = Math.max.apply(null, all);
      var p = new Pic(W, W > 500 ? 260 : 220), Y = function (y) { return 14 + (hi - y) / (hi - lo || 1) * (p.H - 62); }, cw = (W - 12) / n, c = ['f-acc', 'f-ink', 'f-blue'], s = ['acc', 'ink', 's-blue'];
      for (var j = 0; j < n; j++) { var x = 6 + j * cw; if (j % 2) p.rect(x, 6, cw, p.H - 46, 'p-zone'); rows.forEach(function (T, a) { var q = T.map(function (l) { return l[j]; }), X = x + cw * (a + 1) / (m + 1); p.line(X, Y(Math.min.apply(null, q)), X, Y(Math.max.apply(null, q)), s[a], 'stroke-width="2"'); q.forEach(function (y) { p.circ(X, Y(y), W > 500 ? 3.5 : 2.6, c[a]); }); }); p.text(x + cw / 2, p.H - 28, String(j + 1), '', 'm'); }
      var lx = 6; ['Person A', 'Person B', 'Person C'].slice(0, m).forEach(function (w, a) { p.circ(lx + 6, p.H - 11, 5, c[a]).text(lx + 16, p.H - 6, w, 't-ink'); lx += 92; }); p.text(W - 4, p.H - 6, 'part', '', 'e');
      var M = new Pic(W, 98), e = g.ev * g.ev / (g.tv * g.tv), a2 = g.av * g.av / (g.tv * g.tv), x0 = 6, w = W - 12;
      M.rect(x0, 26, w * e, 24, 'f-bad').rect(x0 + w * e, 26, w * a2, 24, 'f-acc').rect(x0 + w * (e + a2), 26, w * (1 - e - a2), 24, 'p-c').text(x0, 17, 'Where the variation comes from', 't-ink');
      M.text(x0, 70, 'same person ' + fx(e * 100, 1) + ' %', 't-bad').text(W - 4, 70, 'the parts ' + fx((1 - e - a2) * 100, 1) + ' %', '', 'e').text(x0, 90, 'between people ' + fx(a2 * 100, 1) + ' %', 't-acc');
      return { svg: p.svg('Every reading, by part and person'), caption: 'Each line is one person measuring one part over and over. A good gauge has short lines, and lines side by side for the same part.', more: { svg: M.svg('Share of variance'), caption: 'Shares of variance add up to 100 %. The percentages in the boxes above compare standard deviations, which do not.' } };
    }
  };

  /* ------------------------------------------------------------------ tap and clearance holes */
  function holeCut(W, d, pitch, tap, clear, head, fill, words) {
    var wide = W > 500, p = new Pic(W, wide ? 300 : 246), u = (wide ? 46 : 34) / d, cx = wide ? 160 : 92, pw = wide ? 124 : 82, y0 = 14, yh = y0 + d * u, y1 = yh + 1.05 * d * u, y2 = y1 + 1.9 * d * u, c = clear / 2 * u, t = tap / 2 * u, B = d / 2 * u, le = y1 + 1.35 * d * u, n = Math.max(2, Math.min(24, Math.round((y2 - y1) / (pitch * u)))), st = (y2 - y1) / n, i;
    [-1, 1].forEach(function (q) { p.rect(cx + q * c, yh, q * (pw - c), y1 - yh, 'p-a'); var z = [[cx + q * pw, y1], [cx + q * pw, y2]]; for (i = n; i > 0; i--) z.push([cx + q * B, y1 + i * st], [cx + q * t, y1 + (i - 0.5) * st]); z.push([cx + q * B, y1]); p.poly(z, 'p-c'); });
    p.rect(cx - head / 2 * u, y0, head * u, d * u, 'p-b').rect(cx - B * 0.99, yh, 1.98 * B, le - yh, 'p-b'); if (wide || u * d > 30) p.rect(cx - d * 0.42 * u, y0, d * 0.84 * u, d * 0.5 * u, 'p-void');
    p.line(cx - c, yh, cx - c, y1, 'acc', 'stroke-width="2"').line(cx + c, yh, cx + c, y1, 'acc', 'stroke-width="2"').line(cx - t, y1, cx - t, y2, 'acc', 'stroke-width="2" stroke-dasharray="4 3"').line(cx + t, y1, cx + t, y2, 'acc', 'stroke-width="2" stroke-dasharray="4 3"');
    /* one side of the thread, enlarged */
    var zx = wide ? 400 : 212, zw = W - zx - 8, h = Math.min(44, zw * 0.36), mid = zx + zw * 0.36, s = wide ? 46 : 36, top = 14, a = [[zx, top]], b = [[zx + zw, top]], reach = h * clamp(fill, 0, 1);
    for (i = 0; i < 3; i++) { a.push([mid, top + i * s], [mid + h, top + (i + 0.5) * s]); b.push([mid + h, top + (i + 0.5) * s - s / 2 * 1], [mid + h - reach, top + (i + 1) * s - s / 2 * (1 - fill) - 0.01]); if (fill < 1) b.push([mid + h - reach, top + (i + 1) * s + (i < 2 ? s / 2 * (1 - fill) : 0)]); }
    a.push([mid, top + 3 * s], [zx, top + 3 * s]); b = [[zx + zw, top], [mid + h, top]]; for (i = 0; i < 3; i++) { var yy = top + (i + 0.5) * s; b.push([mid + h, yy]); if (i < 2) b.push([mid + h - reach, yy + s / 2 * fill], [mid + h - reach, yy + s - s / 2 * fill]); } b.push([mid + h, top + 3 * s], [zx + zw, top + 3 * s]);
    p.rect(zx, top, zw, 3 * s, 'p-void').poly(a, 'p-b').poly(b, 'p-c').line(mid + h - reach, top, mid + h - reach, top + 3 * s, 'acc', 'stroke-width="2" stroke-dasharray="4 3"');
    p.text(zx + zw / 2, top + 3 * s + 18, 'thread, close up', '', 'm').text(zx + zw / 2, top + 3 * s + 36, fx(fill * 100, 0) + ' % engaged', 't-acc', 'm');
    p.text(cx - pw, y2 + 22, words[0], 't-ink').text(cx - pw, y2 + 41, words[1], 't-acc'); p.H = Math.max(y2 + 50, top + 3 * s + 46);
    return p;
  }
  PICS.holes = { draw: function (v, r, D, W) { var m = C.metric(v.size), pitch = v.pitch === 'fine' && m.fine ? m.fine : m.coarse, t = C.tapDrill(m.d, pitch, v.pct), p = holeCut(W, m.d, pitch, t, m.normal, m.head, v.pct / 100, ['Clearance hole, normal ' + sig(m.normal, 3) + ' mm', 'Tap drill ' + fx(t, 2) + ' mm for ' + sig(v.pct, 3) + ' %']); return { svg: p.svg('Screw through a clearance hole into a tapped hole'), caption: 'Drawn to scale. The dashed line is where the tap drill cuts: a bigger drill leaves less thread and makes tapping easier.' }; } };
  PICS.inch = { draw: function (v, r, D, W) { var x = D.INCH.filter(function (i) { return i[0] === v.size; })[0], d = x[1], pitch = 1 / +x[0].split('-')[1], fill = (d - x[3]) / (1.299 * pitch), p = holeCut(W, d, pitch, x[3], x[7], d * 1.5, fill, ['Free clearance, drill ' + x[6] + ', ' + fx(x[7] * 25.4, 2) + ' mm', 'Tap drill ' + x[2] + ', ' + fx(x[3] * 25.4, 2) + ' mm']); return { svg: p.svg('Screw through a clearance hole into a tapped hole'), caption: 'Drawn to scale. The dashed line is where the tap drill cuts.' }; } };

  /* ------------------------------------------------------------------ speeds and feeds */
  PICS.feeds = {
    draw: function (v, r, D, W) {
      var c = D.CUT[v.mat], vc = v.vc > 0 ? v.vc : c[v.tool === 'carbide' ? 1 : 2], n = Math.min(C.spindleRpm(vc, v.dia), v.max > 0 ? v.max : Infinity), fz = v.fz > 0 ? v.fz : c[3] * v.dia, N = Math.max(1, Math.min(12, Math.round(v.flutes)));
      var wide = W > 500, p = new Pic(W, wide ? 230 : 188), R = wide ? 66 : 50, cx = wide ? 230 : 122, cy = p.H / 2, e = wide ? 20 : 15, i, right = wide ? 400 : 218;
      p.rect(8, 10, right - 8, p.H - 20, 'p-a').rect(8, cy - R, cx - 8, 2 * R, 'p-void').circ(cx + e, cy, R, 'p-gap').circ(cx, cy, R, 'p-void');
      for (i = 0; i < N; i++) { var a = i * 2 * P / N - 0.5, q = function (t, l) { return [cx + l * Math.cos(t), cy + l * Math.sin(t)]; }; p.path('M' + q(a, R).join(' ') + 'Q' + q(a + 0.55, R * 0.75).join(' ') + ' ' + q(a + 0.9, R * 0.32).join(' ') + 'L' + q(a - 0.75, R * 0.36).join(' ') + 'Q' + q(a - 0.35, R * 0.7).join(' ') + ' ' + q(a, R).join(' ') + 'Z', 'p-b'); }
      p.circ(cx, cy, R * 0.4, 'p-b'); p.path('M' + (cx - R * 0.62) + ' ' + (cy - R - 14) + 'A' + (R + 16) + ' ' + (R + 16) + ' 0 0 1 ' + (cx + R * 0.62) + ' ' + (cy - R - 14), 'none ink', 'fill="none" stroke-width="2"').head(cx + R * 0.68, cy - R - 10, 0.75, 'f-ink');
      p.arrow(cx + 4, cy, cx + R + e + 34, cy, 'acc', 3);
      var tx = right + 12, y = cy - 56; p.text(tx, y, 'Turns at', '').text(tx, y + 18, fx(Math.round(n / 10) * 10, 0) + ' rpm', 't-ink').text(tx, y + 48, 'Moves at', '').text(tx, y + 66, sig(n * v.flutes * fz, 3) + ' mm/min', 't-acc').text(tx, y + 96, 'Each tooth cuts', '').text(tx, y + 114, sig(fz, 3) + ' mm', 't-acc');
      return { svg: p.svg('Cutter seen from above moving through the material'), caption: 'Seen from above. The orange crescent is the bite each tooth takes, drawn much thicker than it is. Too thin and the tooth rubs, too thick and it breaks.' };
    }
  };

  /* ------------------------------------------------------------------ bolt circle */
  PICS.circle = {
    draw: function (v, r, D, W) {
      var n = Math.round(v.n), a0 = isFinite(v.start) ? v.start : 0, wide = W > 500, p = new Pic(W, wide ? 310 : 254), cx = wide ? 200 : W / 2, cy = p.H / 2, R = wide ? 118 : 94, i, q = function (i, l) { var a = (a0 + 360 * i / n) * P / 180; return [cx + l * Math.cos(a), cy - l * Math.sin(a)]; }, rh = clamp(R * Math.sin(P / n) * 0.55, 3, 11);
      p.circ(cx, cy, R + 26 > cy - 2 ? cy - 2 : R + 26, 'p-a').line(cx - R - 20, cy, cx + R + 20, cy, 'line').line(cx, cy - R - 20, cx, cy + R + 20, 'line').circ(cx, cy, R, 'none dimline', 'stroke-dasharray="4 4"');
      if (n > 2) { var a = q(0, R), b = q(1, R); p.line(a[0], a[1], b[0], b[1], 'acc', 'stroke-width="2"'); }
      for (i = 0; i < n; i++) { var c = q(i, R), t = q(i, R - rh - 12); p.circ(c[0], c[1], rh, i ? 'p-void' : 'f-acc'); if (n <= 16) p.text(t[0], t[1] + 5, i + 1, i ? 't-ink halo2' : 't-acc halo2', 'm'); }
      var ch = v.pcd * Math.sin(P / n), g = q(0.5, n > 2 ? Math.max(0, R * Math.cos(P / n) - 34) : 20);
      if (wide) p.text(360, cy - 30, 'Hole to hole', '').text(360, cy - 12, fx(ch, 3) + ' mm', 't-acc').text(360, cy + 18, 'Hole 1 at', '').text(360, cy + 36, 'X ' + fx((v.cx || 0) + v.pcd / 2 * Math.cos(a0 * P / 180), 3) + ', Y ' + fx((v.cy || 0) + v.pcd / 2 * Math.sin(a0 * P / 180), 3), 't-ink');
      else p.text(4, 16, fx(ch, 2) + ' mm', 't-acc').text(4, 34, 'hole to hole', '');
      return { svg: p.svg(n + ' holes evenly spaced on a circle'), caption: 'Hole 1 is the orange one. The orange line is the distance between two neighbours, good for checking with calipers. Angles go anticlockwise from the right.' };
    }
  };

  /* ------------------------------------------------------------------ sheet metal bend */
  function bendPic(W, t, r, A, k, l1, l2, flat, line, note) {
    var wide = W > 500, p = new Pic(W, 300), a = A * P / 180, sb = (r + t) * Math.tan(a / 2), f1 = Math.max(0, l1 - sb), f2 = Math.max(0, l2 - sb), path = function (o) { var q = [[0, t + r - o]], i; for (i = 0; i <= 16; i++) { var h = a * i / 16; q.push([f1 + o * Math.sin(h), t + r - o * Math.cos(h)]); } q.push([f1 + o * Math.sin(a) + f2 * Math.cos(a), t + r - o * Math.cos(a) + f2 * Math.sin(a)]); return q; };
    var out = path(r + t), inn = path(r), all = out.concat(inn), x0 = Math.min.apply(null, all.map(function (q) { return q[0]; })), x1 = Math.max.apply(null, all.map(function (q) { return q[0]; })), y1 = Math.max.apply(null, all.map(function (q) { return q[1]; })), z = Math.min((W - 90) / (x1 - x0), (wide ? 150 : 112) / y1), T = 22, X = function (x) { return 20 + (x - x0) * z; }, Y = function (y) { return T + (y1 - y) * z; }, m = function (q) { return [X(q[0]), Y(q[1])]; };
    p.poly(out.map(m).concat(inn.map(m).reverse()), 'p-b').curve(path(r + k * t).map(m), 'acc', 'stroke-width="2" stroke-dasharray="6 3"');
    var base = Y(0), e = m(path(r + t)[18] || path(r + t)[17]);
    p.dim(X(0), base + 16, X(f1 + sb), base + 16, 'dimline').text(X(0) + 4, base + 34, 'leg 1, ' + sig(l1, 5), '').text(X((inn[17] || inn[18])[0]) + (A > 90 ? 0 : -8), T - 6, 'leg 2, ' + sig(l2, 5), '', A > 90 ? 's' : 'e');
    var fy = base + 62, fz = (W - 40) / flat, fh = Math.max(8, Math.min(22, t * z)); p.rect(20, fy, flat * fz, fh, 'p-b'); if (isFinite(line)) p.line(20 + line * fz, fy - 8, 20 + line * fz, fy + fh + 8, 'acc', 'stroke-width="2.5"').text(20 + line * fz, fy - 13, 'bend line at ' + fx(line, 2), 't-acc', 'm');
    p.dim(20, fy + fh + 18, 20 + flat * fz, fy + fh + 18, 'acc').text(W / 2, fy + fh + 36, note, 't-acc', 'm'); p.H = fy + fh + 46; return p;
  }
  PICS.bend = { draw: function (v, r, D, W) { var b = C.bend(v.t, v.r, v.ang, v.k), l1 = isFinite(v.l1) ? v.l1 : 30, l2 = isFinite(v.l2) ? v.l2 : 30, flat = l1 + l2 - b.deduction; if (!(flat > 0)) { var q = new Pic(W, 80); q.text(W / 2, 44, 'The legs are too short to bend', 't-bad', 'm'); return { svg: q.svg('Legs too short') }; } var p = bendPic(W, v.t, v.r, v.ang, v.k, l1, l2, flat, l1 - b.deduction / 2, 'cut the flat ' + fx(flat, 2) + ' mm long'); return { svg: p.svg('Bent part above, flat strip with its bend line below'), caption: 'Top: the bent part. The dashed line inside it keeps its length when it bends, and the K-factor says how deep it sits. Bottom: the strip to cut.' }; } };
  PICS.ktest = { draw: function (v, r, D, W) { var q = C.kFromTest(v.t, v.r, v.ang, v.flat, v.l1, v.l2), k = clamp(q.k, 0, 1), p = bendPic(W, v.t, v.r, v.ang, k, v.l1, v.l2, v.flat, NaN, 'strip before bending, ' + sig(v.flat, 5) + ' mm'); return { svg: p.svg('Bent test strip and its flat length'), caption: 'Measure both legs on the outside, corner to end. Your strip puts the dashed line, the one that keeps its length, ' + fx(q.k * 100, 0) + ' % of the way through from the inside.' }; } };

  /* ------------------------------------------------------------------ wood movement */
  PICS.wood = {
    draw: function (v, r, D, W) {
      var w = C.WOODS[v.sp], c = v.cut === 't' ? w[2] : v.cut === 'r' ? w[1] : (w[1] + w[2]) / 2, T = isFinite(v.temp) ? v.temp : 21, m = C.woodMove(v.w, c, C.emc(v.lo, T), C.emc(v.hi, T)), ex = m > 0 ? Math.max(1, Math.min(40, Math.floor(0.13 * v.w / m) || 1)) : 1, full = W - 24, grow = m * ex / (v.w + m * ex) * full, p = new Pic(W, 202), h = 44, u = v.u === 'in' ? ' in' : ' mm';
      var board = function (y, len) { p.rect(12, y, len, h, 'p-wood'); var n = Math.max(3, Math.round(len / 34)), i; for (i = 0; i < n; i++) { var x = 12 + (i + 0.5) * len / n, b = len / n; if (v.cut === 'r') for (var j = -1; j < 2; j++) p.line(x + j * b / 3, y + 2, x + j * b / 3, y + h - 2, 'grain'); else p.path('M' + (x - b * 0.48) + ' ' + (y + h - 3) + 'Q' + x + ' ' + (y - h * (v.cut === 'm' ? 0.2 : 0.55)) + ' ' + (x + b * 0.48) + ' ' + (y + h - 3) + 'M' + (x - b * 0.26) + ' ' + (y + h - 3) + 'Q' + x + ' ' + (y + h * 0.1) + ' ' + (x + b * 0.26) + ' ' + (y + h - 3), 'none grain', 'fill="none"'); } };
      p.text(12, 18, 'Driest, ' + sig(v.lo, 3) + ' % humidity', '').text(12, 104, 'Dampest, ' + sig(v.hi, 3) + ' % humidity', ''); board(26, full - grow); board(112, full);
      if (grow > 0.5) p.rect(12 + full - grow, 26, grow, h, 'none dimline', 'stroke-dasharray="4 4"').rect(12 + full - grow, 112, grow, h, 'p-gap').line(12 + full - grow, 22, 12 + full - grow, 164, 'dimline', 'stroke-dasharray="3 4"').dim(12 + full - grow, 170, 12 + full, 170, 'acc');
      p.text(W - 12, 192, 'moves ' + (v.u === 'in' ? fx(m, 3) : fx(m, 2)) + u, 't-acc', 'e');
      return { svg: p.svg('End grain of the panel when driest and dampest'), caption: 'The same panel from its end, in the driest and dampest air. ' + (ex > 1 ? 'The change is drawn ' + ex + ' times bigger than it is.' : '') + ' Flat, curved rings move the most. Upright rings move least.' };
    }
  };

  /* ------------------------------------------------------------------ shelf sag */
  PICS.shelf = {
    draw: function (v, r, D, W) {
      var k = v.u === 'in' ? 25.4 : 1, L = v.span * k, w = C.WOODS[v.mat], E = (w ? w[3] : D.SHEET[v.mat][1]) * 1000, F = C.convert(v.load, v.lu, 'N'), s = C.beam('ss-udl', F, L, E, C.section('rect', v.depth * k, v.thick * k).I).deflection * (v.ends === 'fixed' ? 0.2 : 1), late = s * (w ? 1.5 : D.SHEET[v.mat][2]), lim = L / 384;
      var wide = W > 500, p = new Pic(W, wide ? 250 : 214), x0 = 26, x1 = W - 26, y0 = wide ? 126 : 104, z = (x1 - x0) / L, want = wide ? 44 : 34, ex = Math.max(1, want / (Math.max(late, lim, 1e-6) * z)), th = clamp(v.thick * k * z, 6, 20), sh = function (t) { return v.ends === 'fixed' ? 16 * t * t * (1 - t) * (1 - t) : 16 / 5 * t * (1 - 2 * t * t + t * t * t); }, X = function (t) { return x0 + t * (x1 - x0); }, S = s * z * ex, Lt = late * z * ex, bad = late > lim * 1.0001, i;
      p.rect(x0 - 18, y0 - 78, 18, p.H - y0 + 66, 'p-a').rect(x1, y0 - 78, 18, p.H - y0 + 66, 'p-a'); if (v.ends !== 'fixed') p.rect(x0, y0 + th, 10, 6, 'p-c').rect(x1 - 10, y0 + th, 10, 6, 'p-c');
      if (v.load > 0) { var hs = [50, 60, 44, 56, 64, 48, 58, 40], n = wide ? 26 : 15, bw = (x1 - x0 - 8) / n; for (i = 0; i < n; i++) { var t = (i + 0.5) / n; p.rect(x0 + 4 + i * bw + 1, y0 + S * sh(t) - hs[(i * 5) % 8], bw - 2, hs[(i * 5) % 8], i % 3 ? 'p-book' : 'p-book2'); } }
      var a = [], b = [], c = []; for (i = 0; i <= 30; i++) { a.push([X(i / 30), y0 + S * sh(i / 30)]); b.unshift([X(i / 30), y0 + th + S * sh(i / 30)]); c.push([X(i / 30), y0 + th + Lt * sh(i / 30)]); }
      p.poly(a.concat(b), 'p-wood').curve(c, bad ? 's-bad' : 'acc', 'stroke-width="2" stroke-dasharray="6 4"');
      var ly = y0 + th + lim * z * ex; p.line(x0, ly, x1, ly, 'dimline', 'stroke-dasharray="2 4"').text(x0 + 6, ly + 16, 'limit', ''); var sw = function (q) { return v.u === 'in' ? fx(q / 25.4, 3) + ' in' : fx(q, 2) + ' mm'; };
      p.text(W / 2, Math.max(ly, y0 + th + Lt) + 20, 'after years, ' + sw(late), bad ? 't-bad halo' : 't-acc halo', 'm'); p.H = Math.max(ly, y0 + th + Lt) + 32;
      return { svg: p.svg('Loaded shelf, sagging ' + sw(s) + ' at first and ' + sw(late) + ' after years'), caption: 'The board is the sag on day one, the dashed curve is after years of the same load' + (ex > 1.5 ? ', both drawn ' + sig(ex, 2) + ' times deeper than they are.' : '.') };
    }
  };

  /* ------------------------------------------------------------------ miter */
  PICS.miter = {
    draw: function (v, r, D, W) {
      var n = Math.round(v.n), corner = v.mode === 'sides' ? 180 - 360 / n : v.corner, q = C.compoundMiter(v.tilt, corner), wide = W > 500, p = new Pic(W, wide ? 220 : 172), cw = W / 3, h = wide ? 130 : 92, y = 30, m = q.miter * P / 180, b = q.bevel * P / 180, i;
      p.text(cw * 0.5, 16, 'from above', '', 'm').text(cw * 1.5, 16, 'blade from front', '', 'm').text(cw * 2.5, 16, 'put together', '', 'm');
      /* table seen from above: board, square line, cut line */
      var cx = cw * 0.5, w = cw * 0.8, bh = h * 0.42, cy = y + h / 2, dx = Math.tan(m) * bh / 2; dx = clamp(dx, -w * 0.4, w * 0.4);
      p.poly([[cx - w / 2, cy - bh / 2], [cx + dx, cy - bh / 2], [cx - dx, cy + bh / 2], [cx - w / 2, cy + bh / 2]], 'p-wood').line(cx, y, cx, y + h, 'dimline', 'stroke-dasharray="3 4"');
      var ll = h / 2; p.line(cx + Math.sin(m) * ll, cy - Math.cos(m) * ll, cx - Math.sin(m) * ll, cy + Math.cos(m) * ll, 'acc', 'stroke-width="2.5"');
      /* blade seen from the front */
      cx = cw * 1.5; cy = y + h * 0.72; var t = h * 0.24, bx = Math.tan(b) * t; p.poly([[cx - w / 2, cy - t], [cx + Math.min(bx, w * 0.45), cy - t], [cx, cy], [cx - w / 2, cy]], 'p-wood').line(cx - w / 2, cy + 1, cx + w / 2, cy + 1, 'ink', 'stroke-width="2"').line(cx, y, cx, cy, 'dimline', 'stroke-dasharray="3 4"').line(cx - Math.sin(b) * 14, cy + Math.cos(b) * 14, cx + Math.sin(b) * h * 0.72, cy - Math.cos(b) * h * 0.72, 'acc', 'stroke-width="2.5"');
      /* the finished ring, or the corner */
      cx = cw * 2.5; cy = y + h / 2; var R = h / 2;
      if (v.mode === 'sides') { var lean = Math.sin(v.tilt * P / 180), r2 = R * (1 - 0.16 - 0.34 * lean), pt = function (i, l) { var a = (i + 0.5) * 2 * P / n - P / 2; return [cx + l * Math.cos(a), cy + l * Math.sin(a)]; }; for (i = 0; i < n; i++) p.poly([pt(i - 1, R), pt(i, R), pt(i, r2), pt(i - 1, r2)], 'p-wood'); p.line(pt(0, R)[0], pt(0, R)[1], pt(0, r2)[0], pt(0, r2)[1], 'acc', 'stroke-width="3"'); }
      else { var a2 = corner * P / 360, L = h * 0.8, tk = 16, V = [cx, y + 6], e1 = [Math.sin(a2), Math.cos(a2)], e2 = [-e1[0], e1[1]], in1 = [cx, V[1] + tk / Math.sin(a2)]; L = Math.min(L, (cw * 0.46) / Math.max(0.2, e1[0]), h / Math.max(0.2, e1[1])); [e1, e2].forEach(function (e) { p.poly([V, [V[0] + e[0] * L, V[1] + e[1] * L], [V[0] + e[0] * L - (e[0] > 0 ? 1 : -1) * tk * e1[1], V[1] + e[1] * L + tk * e1[0]], in1], 'p-wood'); }); p.line(V[0], V[1], in1[0], Math.min(in1[1], y + h), 'acc', 'stroke-width="3"'); }
      p.text(cw * 0.5, p.H - 28, 'turn the table', '', 'm').text(cw * 0.5, p.H - 9, fx(q.miter, 1) + '°', 't-acc', 'm').text(cw * 1.5, p.H - 28, 'tilt the blade', '', 'm').text(cw * 1.5, p.H - 9, fx(q.bevel, 1) + '°', 't-acc', 'm').text(cw * 2.5, p.H - 28, 'corner', '', 'm').text(cw * 2.5, p.H - 9, sig(corner, 4) + '°', 't-ink', 'm');
      return { svg: p.svg('Saw table turned ' + fx(q.miter, 1) + ' degrees and blade tilted ' + fx(q.bevel, 1) + ' degrees'), caption: 'The dashed lines are the saw at zero. The angles are the real ones for your corner. Check which way each piece leans before you cut.' };
    }
  };

  /* ------------------------------------------------------------------ cut list and sheet layout */
  PICS.cutlist = {
    draw: function (v, r, D, W) {
      var g = r.geo, bh = 30, p = new Pic(W, g.boards.length * (bh + 8) + 6), w = W - 34, seen = []; g.boards.forEach(function (b) { b.cuts.forEach(function (c) { if (seen.indexOf(c) < 0) seen.push(c); }); }); seen.sort(function (a, b) { return b - a; });
      g.boards.forEach(function (b, i) { var x = 26, y = 4 + i * (bh + 8); p.text(6, y + 20, i + 1).rect(26, y, w, bh, 'none dimline', 'stroke-dasharray="3 4"'); b.cuts.forEach(function (c) { var q = c / g.stock * w, k = seen.indexOf(c) % 4, s = sig(c, 5); p.rect(x, y, Math.max(1, q - 0.5), bh, ['p-wood', 'p-c', 'p-woodb', 'p-a'][k]); if (q > s.length * 7 + 6) p.text(x + q / 2, y + 20, s, 't-ink', 'm'); x += (c + g.kerf) / g.stock * w; }); if (w + 26 - x > 46) p.text((x + w + 26) / 2, y + 20, sig(b.left, 4), 't-acc', 'm'); });
      return { svg: p.svg('Cutting plan for ' + g.boards.length + ' boards'), caption: 'One bar per board, cut from the left. Same colour, same length. The orange number is what is left over.' };
    }
  };
  PICS.sheet = {
    draw: function (v, r, D, W) {
      var g = r.geo, N = Math.min(g.sheets.length, 6), wide = W > 500, cols = wide && N > 1 ? 2 : 1, w = (W - 16 - (cols - 1) * 14) / cols, z = Math.min(w / g.w, 330 / g.h), h = g.h * z, p = new Pic(W, Math.ceil(N / cols) * (h + 28) + 4), tones = ['p-wood', 'p-c', 'p-woodb', 'p-a', 'p-book', 'p-book2'];
      g.sheets.slice(0, N).forEach(function (s, i) { var ox = 8 + (i % cols) * (w + 14), oy = 22 + Math.floor(i / cols) * (h + 28); p.text(ox, oy - 6, 'Sheet ' + (i + 1)).rect(ox, oy, g.w * z, h, 'none dimline', 'stroke-dasharray="3 4"'); s.forEach(function (q) { p.rect(ox + q.x * z, oy + q.y * z, q.w * z, q.h * z, tones[q.name.charCodeAt(0) % 6]); if (q.w * z > 14 && q.h * z > 18) p.text(ox + (q.x + q.w / 2) * z, oy + (q.y + q.h / 2) * z + 5, q.name, 't-ink', 'm'); }); });
      return { svg: p.svg('Parts laid out on ' + g.sheets.length + ' sheets'), caption: r.caption };
    }
  };

  /* ------------------------------------------------------------------ fractions: a piece of tape measure */
  PICS.fraction = {
    draw: function (v, r, D, W) {
      var x = Math.abs(r.geo.inches), wide = W > 500, p = new Pic(W, 150), half = wide ? 1.7 : 0.95, z = (W / 2 - 4) / half, X = function (i) { return W / 2 + (i - x) * z; }, i, a = Math.ceil((x - half) * 32), b = Math.floor((x + half) * 32);
      p.rect(0, 22, W, 100, 'p-tape');
      for (i = Math.max(0, a); i <= b; i++) { var big = i % 32 === 0, l = big ? 52 : i % 16 === 0 ? 38 : i % 8 === 0 ? 29 : i % 4 === 0 ? 21 : i % 2 === 0 ? 14 : 8; p.line(X(i / 32), 22, X(i / 32), 22 + l, 'tick', big ? 'stroke-width="2"' : ''); if (big) p.text(X(i / 32) + 4, 72, i / 32, 't-dark'); }
      for (i = Math.max(0, Math.ceil((x - half) * 25.4)); i <= (x + half) * 25.4; i++) { p.line(X(i / 25.4), 122, X(i / 25.4), 122 - (i % 10 === 0 ? 22 : i % 5 === 0 ? 15 : 8), 'tick'); if (i % 10 === 0) p.text(X(i / 25.4) + 3, 112, i, 't-dark'); }
      p.line(W / 2, 10, W / 2, 132, 'acc', 'stroke-width="2.5"').poly([[W / 2 - 7, 4], [W / 2 + 7, 4], [W / 2, 18]], 'f-acc').text(W / 2, 146, r.tiles[0].s.replace('nearest 1/32: ', '') + '  or  ' + r.tiles[1].v + ' mm', 't-acc', 'm');
      return { svg: p.svg('A tape measure with the mark at ' + fx(x, 4) + ' inches'), caption: 'Your measurement on a tape: inches in 1/32 along the top, millimetres along the bottom.' };
    }
  };

  /* ------------------------------------------------------------------ dovetails and box joints */
  PICS.joint = {
    draw: function (v, r, D, W) {
      var z = Math.min((W - 24) / v.w, 200 / v.t), w = v.w * z, x0 = (W - w) / 2, d = Math.max(18, Math.min(v.t * z, 170)), y0 = 26, base = y0 + d, H = base + (W > 500 ? 90 : 62), p = new Pic(W, H + 26), X = function (x) { return x0 + x * z; }, i;
      p.rect(x0, y0, w, d, 'p-a').rect(x0, base, w, H - base, 'p-wood');
      if (v.kind === 'box') { for (i = 0; i * v.cut < v.w - 1e-6; i += 2) { var a = i * v.cut, b = Math.min(v.w, a + v.cut); p.rect(X(a), y0, X(b) - X(a), d, 'p-wood'); } p.dim(X(v.cut), y0 - 9, X(2 * v.cut), y0 - 9, 'acc'); }
      else C.dovetail(v.w, Math.round(v.n), v.half, v.gap, v.t, +v.ratio).marks.forEach(function (m, i) { p.poly([[X(m[0]), y0], [X(m[1]), y0], [X(m[3]), base], [X(m[2]), base]], 'p-wood'); if (X(m[1]) - X(m[0]) > 34) p.text((X(m[0]) + X(m[1])) / 2, y0 + d / 2 + 5, 'tail', 't-ink', 'm'); });
      p.line(x0, base, x0 + w, base, 'acc', 'stroke-width="1.5" stroke-dasharray="6 4"').text(x0 + 4, y0 - 9, 'end of the board', '').text(x0 + w / 2, H - 14, 'this board', 't-ink', 'm').text(x0, H + 18, 'Orange: the baseline, ' + sig(v.t, 4) + ' ' + v.u + ' from the end', 't-acc');
      return { svg: p.svg('The joint put together, seen from the face of the first board'), caption: 'The joint closed, looking at the face of the first board. The dark pieces are the ends of the other board showing through. Mark every distance from the left edge.' };
    }
  };

  /* ------------------------------------------------------------------ laser kerf */
  PICS.kerf = {
    views: [['square', 'The test square'], ['slot', 'Slot and tab']], look: { t: 'slot', fit: 'slot', drawn: 'square', part: 'square', hole: 'square' },
    draw: function (v, r, D, W, view) {
      var k = isFinite(v.hole) ? (v.hole - v.part) / 2 : v.drawn - v.part, wide = W > 500, p = new Pic(W, wide ? 240 : 200), q = 14;
      if (view === 'slot' && v.t > 0) {
        var slot = v.t - k - +v.fit, cut = slot + k, u = clamp(q / k, 1, 160), S = wide ? 120 : 84, cx = wide ? 190 : 122, c = cut * 0 + S, y = 26, h = p.H - 52, over = (v.t - cut) * u;
        /* widths drawn as differences from the slot, magnified the same as the kerf */
        p.rect(8, y, cx - c / 2 - 8, h, 'p-wood').rect(cx + c / 2, y, 2 * cx - 16 - (cx + c / 2 - 8), h, 'p-wood').rect(cx - c / 2 - over / 2, y - 14, c + over, h * 0.62, 'p-woodb');
        if (over > 0) p.rect(cx - c / 2 - over / 2, y, over / 2, h * 0.62 - 14, 'p-bad').rect(cx + c / 2, y, over / 2, h * 0.62 - 14, 'p-bad');
        [-1, 1].forEach(function (s) { p.line(cx + s * (c / 2 - q / 2), y, cx + s * (c / 2 - q / 2), y + h, 'acc', 'stroke-width="2" stroke-dasharray="5 4"'); });
        var tx = wide ? 400 : 240; p.text(tx, y + 14, 'Draw it', '').text(tx, y + 32, fx(slot, 2) + ' mm', 't-acc').text(tx, y + 62, 'It cuts to', '').text(tx, y + 80, fx(cut, 2) + ' mm', 't-ink').text(tx, y + 110, 'Sheet is', '').text(tx, y + 128, fx(v.t, 2) + ' mm', 't-ink');
        return { svg: p.svg('A tab pushed into a slot'), caption: 'Dashed orange is the line you draw, and the laser widens it to the slot. ' + (over > 0 ? 'Red is where the tab is squeezed.' : over < 0 ? 'The tab has room to slide.' : 'The tab just fills it.') + ' The differences are drawn ' + sig(u * 1 / (S / v.t) , 2) + ' times too big so you can see them.' };
      }
      var s = wide ? 150 : 112, cx2 = wide ? 180 : 104, cy = p.H / 2, e = s / v.drawn, m = q / 2;
      p.rect(8, 12, 2 * cx2 - 16, p.H - 24, 'p-wood').rect(cx2 - s / 2 - m, cy - s / 2 - m, s + q, s + q, 'p-burn').rect(cx2 - s / 2 + m, cy - s / 2 + m, s - q, s - q, 'p-wood').rect(cx2 - s / 2, cy - s / 2, s, s, 'none acc', 'stroke-width="2" stroke-dasharray="5 4"');
      p.text(cx2, cy - 4, 'piece', 't-ink', 'm').text(cx2, cy + 14, sig(v.part, 5), 't-ink', 'm'); var x = wide ? 370 : 214; p.text(x, cy - 56, 'You drew', '').text(x, cy - 38, sig(v.drawn, 5) + ' mm', 't-acc').text(x, cy - 8, 'The hole is', '').text(x, cy + 10, isFinite(v.hole) ? sig(v.hole, 5) + ' mm' : 'not measured', 't-ink').text(x, cy + 40, 'The beam burnt', '').text(x, cy + 58, fx(k, 3) + ' mm', 't-acc');
      return { svg: p.svg('A test square cut by the laser, with the burnt strip around it'), caption: 'The dark strip is what the beam burnt away, half on each side of the line you drew. It is drawn ' + sig(q / k / e, 2) + ' times too wide so you can see it.' };
    }
  };
  /* A laser file shown on the page is in millimetres, so its text is resized to about 14 px. */
  function bigText(svg, W) { var w = +(/viewBox="\S+ \S+ (\S+)/.exec(svg) || [0, W])[1], n = (14 * w / W).toFixed(1) + 'px'; return svg.replace(/font-size:[\d.]+px/g, 'font-size:' + n); }
  PICS.coupon = {
    draw: function (v, r, D, W) {
      var n = Math.round(v.n), w = [], i; for (i = 0; i < n; i++) w.push(v.t - (isFinite(v.start) ? v.start : 0.3) + i * v.step);
      var p = new Pic(W, 170), c = (W - 24) / n, y0 = 14, h = 74, x0 = 12, pts = [[x0, y0]], sw = clamp(c * 0.36, 5, 26), last = Math.max.apply(null, w.map(function (x) { return Math.abs(x - v.t); })) || 1;
      w.forEach(function (x, i) { var cx = x0 + (i + 0.5) * c, s = sw * (1 + 0.35 * (x - v.t) / last) / 2; pts.push([cx - s, y0], [cx - s, y0 + h], [cx + s, y0 + h], [cx + s, y0]); }); pts.push([x0 + n * c, y0], [x0 + n * c, 146], [x0, 146]); p.poly(pts, 'p-wood');
      w.forEach(function (x, i) { var ex = Math.abs(x - v.t) < 1e-6; if (c > 34 || i % Math.ceil(34 / c) === 0) p.text(x0 + (i + 0.5) * c, y0 + h + 22, fx(x, 2), ex ? 't-acc' : 't-ink', 'm'); if (ex) p.rect(x0 + (i + 0.5) * c - sw / 2, y0, sw, h, 'p-gap'); });
      p.text(W / 2, 136, 'push an offcut into each slot', '', 'm').text(W / 2, 164, 'orange: drawn at your sheet thickness', 't-acc', 'm');
      return { svg: p.svg('Test comb with ' + n + ' slots'), caption: 'The comb you will cut. Slot widths are exaggerated here. The one that grips the way you like tells you the width to draw from then on.', more: { svg: bigText(r.figure, W), caption: 'The file itself: orange lines cut, grey numbers engrave. The square at the right is the 20 mm piece for measuring kerf.' } };
    }
  };

  /* ------------------------------------------------------------------ finger joint box, put together */
  PICS.box = {
    views: [['made', 'Put together'], ['flat', 'Flat panels']],
    draw: function (v, r, D, W, view) {
      if (view === 'flat') return { svg: bigText(r.figure, W), caption: 'Orange lines are the cuts, grey names are engraved. In the file they are red and blue. Outlines are already grown by half the kerf.' };
      var b = C.boxPanels(v.w, v.d, v.h, v.t, v.finger, v.lid === 'lid').fingers, wide = W > 500, H = wide ? 320 : 250, c = Math.cos(P / 6), s = 0.5, z = Math.min((W - 40) / ((v.w + v.d) * c), (H - 40) / ((v.w + v.d) * s + v.h)), p = new Pic(W, H), ox = W / 2 + (v.d - v.w) * c * z / 2 * 1, oy = (H + ((v.w + v.d) * s + v.h) * z) / 2 - 0;
      ox = (W - (v.w + v.d) * c * z) / 2 + v.w * c * z; /* front bottom corner */
      var Q = function (x, y, h) { return [ox + (-x + y) * c * z, oy - (x + y) * s * z - h * z]; }; /* x runs along the front, y along the side, both away from the near corner */
      var t = v.t, face = function (a, k) { p.poly(a.map(function (q) { return Q(q[0], q[1], q[2]); }), k); };
      if (v.lid !== 'lid') { face([[t, t, v.h], [v.w - t, t, v.h], [v.w - t, v.d - t, v.h], [t, v.d - t, v.h]], 'p-void'); face([[v.w - t, t, v.h], [v.w - t, v.d - t, v.h], [v.w - t, v.d - t, t], [v.w - t, t, t]], 'p-in'); face([[t, v.d - t, v.h], [v.w - t, v.d - t, v.h], [v.w - t, v.d - t, t], [t, v.d - t, t]], 'p-in2'); }
      face([[0, 0, 0], [v.w, 0, 0], [v.w, 0, v.h], [0, 0, v.h]], 'p-woodb'); face([[0, 0, 0], [0, v.d, 0], [0, v.d, v.h], [0, 0, v.h]], 'p-wood');
      if (v.lid === 'lid') face([[0, 0, v.h], [v.w, 0, v.h], [v.w, v.d, v.h], [0, v.d, v.h]], 'p-c');
      else [[[0, 0], [v.w, 0], [v.w - t, t], [t, t]], [[0, 0], [0, v.d], [t, v.d - t], [t, t]], [[v.w, 0], [v.w, v.d], [v.w - t, v.d - t], [v.w - t, t]], [[0, v.d], [v.w, v.d], [v.w - t, v.d - t], [t, v.d - t]]].forEach(function (a) { face(a.map(function (q) { return [q[0], q[1], v.h]; }), 'p-c'); });
      /* fingers down the near edge: front and side take turns at the corner, starting with the front */
      var n = Math.round(v.h / b.h), i; for (i = 0; i < n; i++) { var a = i * v.h / n, e = (i + 1) * v.h / n; if (i % 2 === 0) face([[0, 0, a], [0, t, a], [0, t, e], [0, 0, e]], 'p-end'); else face([[0, 0, a], [t, 0, a], [t, 0, e], [0, 0, e]], 'p-end'); }
      /* and along the bottom, where the base pokes through both walls */
      n = Math.round(v.w / b.w); for (i = 1; i < n; i += 2) face([[i * v.w / n, 0, 0], [(i + 1) * v.w / n, 0, 0], [(i + 1) * v.w / n, 0, t], [i * v.w / n, 0, t]], 'p-end'); n = Math.round(v.d / b.d); for (i = 1; i < n; i += 2) face([[0, i * v.d / n, 0], [0, (i + 1) * v.d / n, 0], [0, (i + 1) * v.d / n, t], [0, i * v.d / n, t]], 'p-end');
      var f = Q(v.w / 2, 0, 0), g = Q(0, v.d / 2, 0), k = Q(v.w, 0, v.h / 2); p.text(f[0] - 6, f[1] + 20, sig(v.w, 4), 't-acc', 'e').text(g[0] + 6, g[1] + 20, sig(v.d, 4), 't-acc').text(k[0] - 6, k[1], sig(v.h, 4), 't-acc', 'e');
      return { svg: p.svg('The box put together, ' + sig(v.w, 4) + ' by ' + sig(v.d, 4) + ' by ' + sig(v.h, 4) + ' mm outside'), caption: 'The finished box to scale, outside sizes in mm. The light patches are the ends of the fingers from the neighbouring panel.' };
    }
  };

  /* ------------------------------------------------------------------ living hinge, bent */
  PICS.hinge = {
    views: [['bent', 'Bent'], ['flat', 'Cut pattern']],
    draw: function (v, r, D, W, view) {
      if (view === 'flat') return { svg: r.figure, caption: r.caption };
      var n = C.hingeLinks(v.t, v.link, v.kerf, v.ang), a = v.ang * P / 180, w = n * v.link, R = w / a, leg = Math.max(R * 0.7, v.t * 6), o = R + v.t / 2, inn = R - v.t / 2, pts = [[-leg, 0], [0, 0]], wide = W > 500, p = new Pic(W, wide ? 270 : 214), i;
      var at = function (h, q) { return [q * Math.sin(h), R - q * Math.cos(h) + 0]; }, e = function (q, l) { var b = at(a, q); return [b[0] + l * Math.cos(a), b[1] + l * Math.sin(a)]; };
      var all = [[-leg, R - o], [0, R - o], e(o, leg), e(inn, leg), at(Math.min(a, P / 2), o), at(a, o)], xs = all.map(function (q) { return q[0]; }), ys = all.map(function (q) { return q[1]; }), x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys), z = Math.min((W - 130) / (x1 - x0), (p.H - 28) / (y1 - y0)), X = function (q) { return [14 + (q[0] - x0) * z, p.H - 14 - (q[1] - y0) * z]; };
      p.poly([[-leg, R - o], [0, R - o], [0, R - inn], [-leg, R - inn]].map(X), 'p-wood').poly([e(o, 0), e(o, leg), e(inn, leg), e(inn, 0)].map(X), 'p-wood');
      for (i = 0; i < n; i++) { var h0 = a * i / n, h1 = a * (i + 1) / n, g = (h1 - h0) * 0.5 * v.kerf / v.link; p.poly([at(h0 + g, o), at(h1 - g, o), at(h1 - g * 0.1, inn), at(h0 + g * 0.1, inn)].map(X), i % 2 ? 'p-wood' : 'p-woodb'); }
      var tx = W - 112; if (inn > 0) { var c0 = X([0, R]), mid = X(at(a / 2, inn)); p.line(c0[0], c0[1], mid[0], mid[1], 'acc', 'stroke-width="1.5" stroke-dasharray="4 3"').circ(c0[0], c0[1], 3, 'f-acc'); }
      p.text(tx, 20, 'Inside radius', '').text(tx, 38, fx(inn, 1) + ' mm', inn > 0 ? 't-acc' : 't-bad').text(tx, 68, n + ' strips', 't-ink').text(tx, 86, fx(w, 1) + ' mm flat', '');
      return { svg: p.svg('The hinge bent to ' + sig(v.ang, 3) + ' degrees, seen from the end'), caption: 'The bend seen from its end, to scale. The kerf between strips closes up on the inside as it bends. When the strips touch, that is as tight as it goes.' };
    }
  };

  /* ------------------------------------------------------------------ steppers and CoreXY */
  PICS.motion = {
    views: [['turn', 'One motor turn'], ['core', 'CoreXY move']], look: { dx: 'core', dy: 'core', teeth: 'turn', lead: 'turn', drive: 'turn', micro: 'turn' },
    draw: function (v, r, D, W, view) {
      var wide = W > 500, k = wide ? 1.45 : 1, p, i;
      if (view === 'core') {
        var dx = isFinite(v.dx) ? v.dx : 0, dy = isFinite(v.dy) ? v.dy : 0, m = C.coreXY(dx, dy); p = new Pic(W, wide ? 300 : 262);
        var L = wide ? 150 : 40, R = W - L, T = 20, B = p.H - 48, cx = W / 2, cy = (T + B) / 2, big = Math.max(Math.abs(dx), Math.abs(dy), 1e-9), z = 46 * (wide ? 1.2 : 1) / big, hx = cx + dx * z, hy = cy - dy * z, g = 5;
        p.rect(L - 16, T - 10, R - L + 32, B - T + 20, 'none line').rect(L - 14, hy - 9, R - L + 28, 18, 'p-a');
        /* belt B behind, belt A in front, each a real CoreXY loop */
        p.curve([[R, B], [R, hy - g], [hx, hy - g]], 's-blue', 'stroke-width="2"').curve([[hx, hy - g], [L, hy - g], [L, T + 6], [R + g + 2, T + 6], [R + g + 2, B]], 's-blue', 'stroke-width="2"');
        p.curve([[L, B], [L, hy + g], [hx, hy + g]], 'acc', 'stroke-width="2"').curve([[hx, hy + g], [R, hy + g], [R, T], [L - g - 2, T], [L - g - 2, B]], 'acc', 'stroke-width="2"');
        [[L, T + 6], [R, T], [L - g - 2, T], [R + g + 2, T + 6]].forEach(function (q) { p.circ(q[0], q[1], 4, 'p-b'); });
        p.rect(cx - 11, cy - 11, 22, 22, 'none dimline', 'stroke-dasharray="3 3"').rect(hx - 13, hy - 13, 26, 26, 'p-b'); if (dx || dy) p.arrow(cx, cy, hx, hy, 'ink', 2);
        [[L - 3, 'A', m.a, 'acc', 't-acc', 'f-acc'], [R + 3, 'B', m.b, 's-blue', 't-blue', 'f-blue']].forEach(function (q, i) {
          p.circ(q[0], B, 13, 'p-a').text(q[0], B + 5, q[1], 't-ink', 'm'); if (Math.abs(q[2]) > 1e-9) { var s = q[2] > 0 ? -1 : 1; p.path('M' + (q[0] - s * 14) + ' ' + (B - 12) + 'A19 19 0 0 ' + (s > 0 ? 1 : 0) + ' ' + (q[0] + s * 14) + ' ' + (B - 12), 'none ' + q[3], 'fill="none" stroke-width="2"').head(q[0] + s * 16, B - 9, s > 0 ? 0.9 : P - 0.9, q[5]); }
          p.text(q[0], B + 38, Math.abs(q[2]) < 1e-9 ? 'holds still' : (q[2] > 0 ? '+' : '') + sig(q[2], 4) + ' mm', q[4], i ? (wide ? 'm' : 'e') : wide ? 'm' : 's');
        });
        return { svg: p.svg('CoreXY frame with both belts and motors'), caption: 'Seen from above. Orange is the belt on motor A, blue is the belt on motor B, and the head goes from the dashed square to the solid one. ' + r.caption };
      }
      p = new Pic(W, wide ? 232 : 206); var rev = v.drive === 'belt' ? v.bp * v.teeth : v.lead, x0 = 14, y = wide ? 92 : 76, span;
      if (v.drive === 'belt') {
        var Rr = wide ? 48 : 38, cx2 = x0 + Rr + 6, n = Math.min(60, Math.max(6, Math.round(v.teeth))), pts = [], top; span = Math.min(2 * P * Rr, W - cx2 - 60); top = y - Rr - 5;
        for (i = 0; i < n; i++) { var a = 2 * P * i / n, b = P / n; [[Rr, 0], [Rr, b * 0.9], [Rr * 0.9, b * 1.1], [Rr * 0.9, b * 1.9]].forEach(function (q) { pts.push([cx2 + q[0] * Math.cos(a + q[1]), y + q[0] * Math.sin(a + q[1])]); }); }
        p.path('M' + (W - 6) + ' ' + top + 'H' + cx2 + 'A' + (Rr + 5) + ' ' + (Rr + 5) + ' 0 0 0 ' + cx2 + ' ' + (y + Rr + 5) + 'H' + (W - 6), 'none dimline', 'fill="none" stroke-width="5"');
        p.poly(pts, 'p-b').circ(cx2, y, Rr * 0.28, 'p-void').line(cx2, top, cx2 + span, top, 'acc', 'stroke-width="6"'); for (i = 0; i <= 5; i++) p.line(cx2 + span * i / 5, top - 5, cx2 + span * i / 5, top + 5, 'ink');
        p.path('M' + (cx2 - Rr * 0.55) + ' ' + (y - Rr * 0.3) + 'A' + Rr * 0.62 + ' ' + Rr * 0.62 + ' 0 1 1 ' + (cx2 - Rr * 0.5) + ' ' + (y + Rr * 0.38), 'none s-blue', 'fill="none" stroke-width="2.5"').head(cx2 - Rr * 0.55, y + Rr * 0.3, -2.5, 'f-blue');
        p.dim(cx2, top + 18, cx2 + span, top + 18, 'acc').text(cx2 + span / 2 + 16, top + 40, 'belt moves ' + sig(rev, 4) + ' mm', 't-acc', 'm').text(cx2 + Rr + 14, y + 26, 'one turn, ' + sig(v.teeth, 3) + ' teeth', 't-blue');
      } else {
        var th = wide ? 22 : 17, w = W - 28, pit = wide ? 26 : 20, nx = x0 + 60, s = wide ? 150 : 104; span = s; p.rect(x0, y - th, w, 2 * th, 'p-b'); for (i = 0; i * pit < w - pit / 2; i++) p.line(x0 + i * pit, y + th, x0 + i * pit + pit / 2, y - th, 'line', 'stroke-width="3"');
        p.rect(nx + s, y - th - 14, 54, 2 * th + 28, 'none dimline', 'stroke-dasharray="4 4"').rect(nx, y - th - 14, 54, 2 * th + 28, 'p-a').text(nx + 27, y + 5, 'nut', 't-ink', 'm').arrow(nx + 58, y, nx + s - 2, y, 'acc', 3).dim(nx, y - th - 26, nx + s, y - th - 26, 'acc').text(nx + s / 2, y - th - 34, 'one turn moves ' + sig(rev, 4) + ' mm', 't-acc', 'm');
      }
      var spm = +v.spr * +v.micro / rev, by = p.H - 38, bw = W - 28; p.text(14, by - 10, '1 mm of travel is ' + sig(spm, 5) + ' steps', 't-ink'); p.rect(14, by, bw, 16, 'p-a'); var N = Math.min(Math.round(spm), 200); for (i = 1; i < N; i++) p.line(14 + bw * i / N, by, 14 + bw * i / N, by + 16, 'acc');
      p.text(14, by + 33, 'one step ' + sig(1000 / spm, 3) + ' µm', 't-acc');
      return { svg: p.svg('One turn of the motor moves ' + sig(rev, 4) + ' mm'), caption: 'One turn of the motor pulls this much ' + (v.drive === 'belt' ? 'belt, one pitch for every tooth' : 'screw through the nut') + '. The bar is one millimetre cut into steps.' + (spm > 200 ? ' There are too many to draw, so it shows 200.' : '') };
    }
  };

  /* ------------------------------------------------------------------ move time */
  PICS.move = {
    draw: function (v, r, D, W) {
      var m = C.moveProfile(v.d, v.v, v.a), wide = W > 500, p = new Pic(W, wide ? 250 : 214), x0 = 14, x1 = W - 14, yb = wide ? 160 : 130, top = 32, mx = Math.max(v.v, m.peak), X = function (t) { return x0 + t / m.time * (x1 - x0); }, Y = function (s) { return yb - s / mx * (yb - top); };
      p.poly([[X(0), yb], [X(m.tAccel), Y(m.peak)], [X(m.time - m.tAccel), Y(m.peak)], [X(m.time), yb]], 'p-gap'); p.line(x0, Y(v.v), x1, Y(v.v), m.triangular ? 's-bad' : 'dimline', 'stroke-dasharray="5 4"').line(x0, yb, x1, yb, 'dimline');
      p.text(x1, Y(v.v) - 8, 'top speed ' + sig(v.v, 4) + ' mm/s', m.triangular ? 't-bad' : '', 'e'); if (m.triangular) p.text(X(m.time / 2), Y(m.peak) + (Y(m.peak) + 24 < yb ? 30 : -8), 'peaks at ' + sig(m.peak, 3), 't-ink halo', 'm'); else p.text(X(m.time / 2), (Y(m.peak) + yb) / 2 + 5, 'cruise ' + sig(m.cruise, 3) + ' s', 't-ink halo', 'm');
      p.text(x0, yb + 18, 'start').text(x1, yb + 18, sig(m.time, 3) + ' s', 't-acc', 'e');
      /* where the head is at ten equal ticks of the clock */
      var ry = p.H - 30, at = function (t) { if (t < m.tAccel) return v.a * t * t / 2; if (t > m.time - m.tAccel) { var q = m.time - t; return v.d - v.a * q * q / 2; } return v.a * m.tAccel * m.tAccel / 2 + m.peak * (t - m.tAccel); }; p.line(x0 + 6, ry, x1 - 6, ry, 'dimline', 'stroke-width="3"');
      for (var i = 0; i <= 12; i++) p.circ(x0 + 6 + at(m.time * i / 12) / v.d * (x1 - x0 - 12), ry, 5, i % 12 ? 'p-b' : 'f-acc'); p.text(x0, ry + 24, '0').text(x1, ry + 24, sig(v.d, 5) + ' mm', '', 'e');
      return { svg: p.svg('Speed over the ' + sig(m.time, 3) + ' second move'), caption: (m.triangular ? 'It has to start braking before it gets to top speed, so raising top speed will not help. More acceleration will.' : 'Speed over time. The shaded area is the distance.') + ' Below, the dots show where the head is at equal moments: spread out is fast, bunched up is slow.' };
    }
  };

  /* ------------------------------------------------------------------ torque to thrust */
  PICS.drive = {
    draw: function (v, r, D, W) {
      var ratio = v.ratio > 0 ? v.ratio : 1, T = v.t * ratio, eff = v.eff > 0 ? Math.min(100, v.eff) / 100 : 1, F = v.lead > 0 ? 2 * P * T * eff / (v.lead / 1000) : NaN, Fb = v.teeth > 0 && v.bp > 0 ? T / (v.teeth * v.bp / (2 * P) / 1000) : NaN, wide = W > 500, k = wide ? 1.3 : 1, rows = [[F, 'Through the screw', 'screw'], [Fb, 'Through the belt', 'belt']].filter(function (q) { return isFinite(q[0]); }), rh = 92 * k, p = new Pic(W, Math.max(1, rows.length) * rh + 10), mx = Math.max.apply(null, rows.map(function (q) { return Math.abs(q[0]); }).concat(1e-9)), i;
      if (!rows.length) { p.rect(14, 24, 50, 50, 'p-a').text(80, 54, sig(T, 3) + ' N·m at the shaft', 't-acc'); return { svg: p.svg('Motor'), caption: 'Give a screw lead or a belt pulley to see the push.' }; }
      rows.forEach(function (q, j) {
        var y = 58 * k + j * rh, mw = 42 * k, x = 10 + mw, L = 96 * k; p.text(10, y - 30 * k, q[1], 't-ink').text(W - 8, y - 30 * k, sig(q[0], 3) + ' N, ' + sig(q[0] / 9.80665, 3) + ' kg', 't-acc', 'e'); p.rect(10, y - mw / 2, mw, mw, 'p-a').text(10 + mw / 2, y + 5, 'motor', 't-ink', 'm');
        if (q[2] === 'screw') { p.rect(x, y - 7, L + 34 * k, 14, 'p-b'); for (i = 0; i < 14 * k; i++) p.line(x + 6 + i * 9, y + 7, x + 10 + i * 9, y - 7, 'line', 'stroke-width="2"'); p.rect(x + L * 0.62, y - 17 * k, 30 * k, 34 * k, 'p-c'); }
        else { p.circ(x + 20, y, 15 * k, 'p-b').circ(x + L + 14, y, 9 * k, 'p-c'); p.line(x + 20, y - 15 * k - 2, x + L + 14, y - 9 * k - 2, 'ink', 'stroke-width="3"').line(x + 20, y + 15 * k + 2, x + L + 14, y + 9 * k + 2, 'ink', 'stroke-width="3"'); p.rect(x + L * 0.62, y - 17 * k - 4, 30 * k, 12 * k, 'p-c'); }
        var s = x + L + 44 * k, len = Math.max(10, (W - 12 - s) * Math.abs(q[0]) / mx); p.arrow(s, y, s + len, y, 'acc', 7 * k);
      });
      return { svg: p.svg('Push from the motor through a screw and a belt'), caption: 'The same motor at ' + sig(v.rpm, 4) + ' rpm, pushing through each drive. Arrow lengths compare the push. What you gain in push you lose in speed' + (isFinite(F) && isFinite(Fb) ? ': ' + sig(v.rpm / ratio * v.lead / 60, 3) + ' mm/s on the screw, ' + sig(v.rpm / ratio * v.teeth * v.bp / 60, 3) + ' mm/s on the belt.' : '.') };
    }
  };

  /* ------------------------------------------------------------------ belt and pulleys */
  PICS.belt = {
    draw: function (v, r, D, W) {
      var zs = Math.min(v.z1, v.z2), zl = Math.max(v.z1, v.z2), d1 = zs * v.pitch / P, d2 = zl * v.pitch / P, tb = v.zb > 0 ? Math.round(v.zb) : Math.round(C.beltLength(d1, d2, v.c) / v.pitch), c = C.beltCentre(d1, d2, tb * v.pitch), wide = W > 500, z = Math.min((W - 40) / (c + d1 / 2 + d2 / 2), (wide ? 180 : 132) / d2), R1 = d1 / 2 * z, R2 = d2 / 2 * z, x1 = (W - (c + d1 / 2 + d2 / 2) * z) / 2 + R1, x2 = x1 + c * z, p = new Pic(W, 2 * R2 + 74), y = 18 + R2, be = Math.asin(clamp((R2 - R1) / (x2 - x1), -1, 1)), mesh = zs * (0.5 - be / P);
      var pul = function (x, R, n, c) { var pts = [], N = Math.max(8, Math.round(n)); for (var i = 0; i < N; i++) for (var j = 0; j < 4; j++) { var a = 2 * P * (i + [0, 0.45, 0.55, 0.95][j]) / N, q = j < 2 ? R : R - Math.min(6, R * 0.12); pts.push([x + q * Math.cos(a), y + q * Math.sin(a)]); } p.poly(pts, c).circ(x, y, Math.max(2, R * 0.16), 'p-void'); };
      var t1 = [x1 - R1 * Math.sin(be), y - R1 * Math.cos(be)], t2 = [x2 - R2 * Math.sin(be), y - R2 * Math.cos(be)]; pul(x1, R1, zs, 'p-b'); pul(x2, R2, zl, 'p-c');
      p.path('M' + t1[0] + ' ' + t1[1] + 'L' + t2[0] + ' ' + t2[1] + 'A' + R2 + ' ' + R2 + ' 0 1 1 ' + t2[0] + ' ' + (2 * y - t2[1]) + 'L' + t1[0] + ' ' + (2 * y - t1[1]), 'none ink', 'fill="none" stroke-width="3.5"');
      p.path('M' + t1[0] + ' ' + t1[1] + 'A' + R1 + ' ' + R1 + ' 0 0 0 ' + t1[0] + ' ' + (2 * y - t1[1]), 'none ' + (mesh < 6 ? 's-bad' : 'acc'), 'fill="none" stroke-width="5"');
      var by = y + R2 + 20; p.line(x1, y, x1, by + 6, 'dimline').line(x2, y, x2, by + 6, 'dimline').dim(x1, by, x2, by, 'acc').text((x1 + x2) / 2, by + 20, 'centres ' + fx(c, 2) + ' mm apart', 't-acc', 'm').text(4, 14, fx(mesh, 1) + ' teeth gripping', mesh < 6 ? 't-bad' : 't-acc'); p.H = by + 30;
      return { svg: p.svg('Belt around ' + zs + ' and ' + zl + ' tooth pulleys'), caption: 'To scale, with a ' + tb + ' tooth belt. ' + (mesh < 6 ? 'Red' : 'Orange') + ' on the small pulley is where the belt grips. Move the pulleys apart to grip more teeth.' };
    }
  };

  /* ------------------------------------------------------------------ wire voltage drop */
  PICS.wire = {
    draw: function (v, r, D, W) {
      var ar = function (g) { var d = C.awgDiameter(g); return P * d * d / 4; }, drop = function (g) { return v.amps * C.copperResistance(ar(g), 2 * v.len); }, d = drop(+v.awg), pc = Math.min(1, d / v.volts), wide = W > 500, p = new Pic(W, wide ? 252 : 226), x0 = 14, x1 = W - 14, top = 30, yb = wide ? 122 : 106, end = v.volts - d, h = yb - top, bad = d / v.volts > 0.05, Y = function (f) { return top + h * (f / Math.max(0.1, pc * 1.25)); };
      /* the voltage the load sees along the run; the scale only shows the top slice of the supply */
      p.poly([[x0, yb], [x0, top], [x1, Y(pc)], [x1, yb]], 'p-gap').rect(x0, Y(0.03), x1 - x0, 0.1, 'none dimline', 'stroke-dasharray="4 4"').line(x0, top, x1, top, 'dimline').line(x0, top, x1, Y(pc), bad ? 's-bad' : 'acc', 'stroke-width="2.5"');
      p.text(x0, top - 10, sig(v.volts, 4) + ' V supply', 't-ink').text(x1, top - 10, end > 0 ? 'load gets ' + sig(end, 4) + ' V' : 'nothing left', bad ? 't-bad' : 't-acc', 'e').text(x0 + 6, Y(0.03) + 16, '3 % line', '');
      p.text(x0, yb + 18, '0').text(x1, yb + 18, sig(v.len, 4) + ' m', '', 'e');
      /* wire sizes, true relative diameter */
      var set = [10, 12, 14, 16, 18, 20, 22, 24, 26, 28].filter(function (g) { return Math.abs(g - v.awg) <= (wide ? 6 : 4) || g === +v.awg; }), big = C.awgDiameter(Math.min.apply(null, set)), step = (W - 20) / set.length, R = 17, cy = yb + 52; if (set.indexOf(+v.awg) < 0) set.push(+v.awg);
      set.sort(function (a, b) { return a - b; }).forEach(function (g, i) { var x = 10 + (i + 0.5) * (W - 20) / set.length, f = drop(g) / v.volts * 100, on = g === +v.awg; p.circ(x, cy, Math.max(2, R * C.awgDiameter(g) / big), on ? 'f-acc' : 'p-b').text(x, cy + 36, g, on ? 't-acc' : 't-ink', 'm').text(x, cy + 54, (f >= 99.5 ? '100+' : f < 9.95 ? fx(f, 1) : fx(f, 0)) + '%', f > 5 ? 't-bad' : f <= 3 ? 't-good' : '', 'm'); }); p.H = cy + 64;
      return { svg: p.svg('Voltage falling along the wire to ' + sig(end, 4) + ' volts'), caption: 'Top: the voltage left as you go along the wire. The scale is zoomed in on the top ' + fx(Math.min(100, Math.max(0.1, pc * 1.25) * 100), 0) + ' %. Bottom: wire gauges at their relative size, with how much each would lose.' };
    }
  };

  /* ------------------------------------------------------------------ saddle stitch */
  PICS.stitch = {
    draw: function (v, r, D, W) {
      var t = v.thick > 0 ? v.thick : 0, back = v.back > 0 ? Math.round(v.back) : 0, q = C.stitch(v.seam, v.pitch, t, back, v.tail > 0 ? v.tail : 0), wide = W > 500, k = wide ? 1.4 : 1, p = new Pic(W, 236 * k), n = Math.min(q.stitches, wide ? 15 : 9), x0 = 26, g = (W - 52) / n, cut = n < q.stitches, y = 22 * k, h = 62 * k, i, X = function (i) { return x0 + i * g; };
      p.rect(6, y, W - 12, h, 'p-leather').text(8, y - 7, 'from the front', '');
      for (i = 0; i < n; i++) p.line(X(i) + 4, y + h / 2 + 2.5, X(i + 1) - 4, y + h / 2 - 2.5, 'thread', 'stroke-width="' + 4 * k + '" stroke-linecap="round"'); for (i = 0; i <= n; i++) p.line(X(i) - 2, y + h / 2 + 5, X(i) + 2, y + h / 2 - 5, 'line', 'stroke-width="3"');
      p.dim(X(1), y + h - 10, X(2), y + h - 10, 'acc').text(X(2) + 10, y + h - 5, fx(q.even, 2) + ' mm apart', 't-ink halo');
      /* cut through the leather: two needles, one thread, crossing in every hole */
      var y2 = y + h + 34 * k, th = clamp(t / q.even * g, 12, 40 * k); p.text(8, y2 - 12, 'cut through the seam', '').rect(6, y2, W - 12, th / 2, 'p-leather').rect(6, y2 + th / 2, W - 12, th / 2, 'p-leather2');
      var a = [[X(0), y2 - 3]], b = [[X(0), y2 + th + 3]]; for (i = 0; i <= n; i++) { var up = i % 2 === 0; if (i) { a.push([X(i) - 2, up ? y2 + th + 3 : y2 - 3]); b.push([X(i) + 2, up ? y2 - 3 : y2 + th + 3]); } if (i < n) { a.push([X(i) + 2, up ? y2 + th + 3 : y2 - 3]); b.push([X(i) - 2, up ? y2 - 3 : y2 + th + 3]); } } a[0] = [X(0), y2 - 3]; p.curve(a, 'acc', 'stroke-width="2.5"').curve(b, 'thread', 'stroke-width="2.5"');
      /* how the length adds up */
      var y3 = y2 + th + 40 * k, tot = q.thread / 2, w = W - 20, s1 = q.stitches * (q.even + t) / tot, s2 = back * (q.even + t) / tot, x = 10; p.text(8, y3 - 8, 'each needle uses ' + sig(tot / 1000, 3) + ' m', 't-ink'); [[s1, 'p-c', 'seam'], [s2, 'f-acc', 'back'], [1 - s1 - s2, 'p-a', 'spare']].forEach(function (e) { p.rect(x, y3, e[0] * w, 24, e[1]); if (e[0] * w > 44) p.text(x + e[0] * w / 2, y3 + 17, e[2], e[1] === 'f-acc' ? 't-dark' : 't-ink', 'm'); x += e[0] * w; }); p.H = y3 + 34;
      return { svg: p.svg('Saddle stitch, ' + q.holes + ' holes'), caption: (cut ? 'The first ' + n + ' of ' + q.stitches + ' stitches. ' : '') + 'The orange and white threads go through every hole from opposite sides, so each needle travels the whole seam plus the leather at every hole.' };
    }
  };

  /* ------------------------------------------------------------------ split-flap drum */
  PICS.flap = {
    draw: function (v, r, D, W) {
      var n = Math.round(v.n), play = v.cl > 0 ? v.cl : 0, R = n * (v.ft + play) / (2 * P), wide = W > 500, H = wide ? 300 : 246, z = Math.min((H - 24) / (2 * v.fh), (wide ? 230 : 172) / (R + v.fh)), p = new Pic(W, H), cx = 12 + R * z + (R + v.fh > 0 ? Math.max(0, v.fh * z * 0.32) : 0), cy = H / 2, i, Rz = R * z, F = v.fh * z;
      cx = Math.min(cx + 6, W * 0.42);
      p.circ(cx, cy, Rz, 'p-a').circ(cx, cy, Math.max(2, Rz * 0.22), 'p-void');
      /* flaps hang from their hinges; the two on the front line show the character */
      for (i = 1; i < n; i++) { var a = 2 * P * i / n, hx = cx + Rz * Math.cos(a), hy = cy + Rz * Math.sin(a), up = a > P * 1.5, down = a < P / 2, lean; if (up) { var u = (2 * P - a) / (P / 2); lean = -P / 2 - u * 1.2; } else if (down) { lean = P / 2 + a / (P / 2) * 0.5; } else lean = P / 2 + (a < P ? 0.25 : 0.75 + (a - P) / (P / 2) * 0.7); p.line(hx, hy, hx + F * Math.cos(lean) * (up || down ? 1 : 0.55), hy + F * Math.sin(lean) * (up || down ? 1 : 0.55), 'flapline', 'stroke-width="' + clamp(v.ft * z, 0.8, 4) + '"'); }
      for (i = 0; i < n; i++) { var b = 2 * P * i / n; p.circ(cx + Rz * Math.cos(b), cy + Rz * Math.sin(b), clamp(v.ft * z * 0.7, 0.8, 4), i ? 'p-b' : 'f-acc'); }
      p.line(cx + Rz, cy, cx + Rz, cy - F, 'acc', 'stroke-width="3"').line(cx + Rz + 2, cy + 1, cx + Rz + 2, cy + F, 'acc', 'stroke-width="3"');
      p.dim(cx - Rz, cy + Rz + 14 > H - 24 ? H - 24 : cy + Rz + 14, cx + Rz, cy + Rz + 14 > H - 24 ? H - 24 : cy + Rz + 14, 'ink').text(cx, (cy + Rz + 14 > H - 24 ? H - 24 : cy + Rz + 14) + 18, 'Ø' + fx(2 * R, 1), 't-ink halo', 'm');
      /* the character from the front */
      var ch = Math.min(H - 60, 2 * F), cw = ch * v.fw / (2 * v.fh), mxw = W - (cx + Rz) - 34; if (cw > mxw) { ch *= mxw / cw; cw = mxw; } var fx0 = Math.min(W - cw - 12, cx + Rz + 26 + (wide ? 90 : 0)), fy = cy - ch / 2; p.rect(fx0, fy, cw, ch, 'p-flap').raw('<text x="' + n1(fx0 + cw / 2) + '" y="' + n1(cy + ch * 0.36) + '" text-anchor="middle" class="t-big" style="font-size:' + n1(ch * 0.98) + 'px">A</text>').line(fx0, cy, fx0 + cw, cy, 'line', 'stroke-width="3"');
      p.text(fx0 + cw / 2, fy + ch + 20, fx(v.fw, 0) + ' × ' + fx(2 * v.fh, 0) + ' mm', 't-acc', 'm');
      return { svg: p.svg('Split-flap drum from the end and its character from the front'), caption: 'Left: the drum from its end at true scale, with ' + n + ' flaps. The orange pair is what you read. Right: the same pair from the front. How the hidden flaps rest is only a sketch.' };
    }
  };

  /* ------------------------------------------------------------------ bookshelf */
  PICS.bookcase = {
    draw: function (v, r, D, W) {
      var q = function (x) { return x > 0 ? x : 0; }, n = Math.round(v.n), b = C.bookcase(v.w, v.h, v.d, v.t, n, q(v.dado), q(v.kick), q(v.back)), wide = W > 500, H = wide ? 340 : 290, side = wide ? 110 : 58, z = Math.min((H - 44) / v.h, (W - side - (wide ? 230 : 90)) / v.w, wide ? 9 : 9), p = new Pic(W, v.h * z + 40), f = function (x) { return v.u === 'in' ? fx(x, 2) : fx(x, 0); }, x0 = 10, y0 = 10, X = function (x) { return x0 + x * z; }, Y = function (y) { return y0 + (v.h - y) * z; }, i, j;
      p.rect(X(v.t), Y(v.h), b.span * z, (v.h - q(v.kick)) * z, 'p-in2').rect(X(v.t), Y(q(v.kick)), b.span * z, q(v.kick) * z, 'p-in');
      var hs = [0.72, 0.8, 0.62, 0.86, 0.7, 0.78, 0.9, 0.66], cols = ['p-book', 'p-book2', 'p-c'];
      for (i = 0; i < n + 2; i++) { var yy = q(v.kick) + i * (b.opening + v.t); if (i <= n) { var bw = 7, m = Math.floor(b.span * z * [0.7, 0.45, 0.85, 0.55, 0.75, 0.4][i % 6] / bw); for (j = 0; j < m; j++) { var bh = Math.min(b.opening * z * hs[(j * 3 + i) % 8], (v.u === 'in' ? 10 : 255) * z * (0.8 + hs[(j * 3 + i) % 8] * 0.25)); p.rect(X(v.t) + j * bw + 1, Y(yy + v.t) - bh, bw - 1, bh, cols[(j + i) % 3]); } } p.rect(X(v.t) - q(v.dado) * z, Y(yy + v.t), (b.span + 2 * q(v.dado)) * z, v.t * z, 'p-woodb'); }
      p.rect(X(0), Y(v.h), v.t * z, v.h * z, 'p-wood').rect(X(v.w - v.t), Y(v.h), v.t * z, v.h * z, 'p-wood');
      var tx = X(v.w) + 14, o0 = q(v.kick) + v.t, oy = Y(o0 + b.opening / 2 + Math.floor(n / 2) * (b.opening + v.t)); p.dim(X(v.w) + 6, oy - b.opening * z / 2, X(v.w) + 6, oy + b.opening * z / 2, 'acc').text(tx, oy + 5, f(b.opening) + ' clear', 't-acc');
      var by = Y(0) + 12; p.dim(X(v.t), by, X(v.t) + b.span * z, by, 'acc').text(X(v.w / 2), by + 18, f(b.span) + ' ' + v.u + ' between the sides', 't-acc', 'm');
      /* the same bookcase from its end */
      var ex = wide ? Math.min(W - v.d * z - 10, tx + 130) : W - v.d * z - 10; if (ex > tx + 74) { p.rect(ex, Y(v.h), v.d * z, v.h * z, 'p-wood'); if (v.back > 0) p.rect(ex + b.depth * z, Y(v.h), Math.max(2, v.back * z), (v.h - q(v.kick)) * z, 'p-end'); for (i = 0; i < n + 2; i++) { var y2 = q(v.kick) + i * (b.opening + v.t); p.rect(ex, Y(y2 + v.t), b.depth * z, v.t * z, 'none dimline', 'stroke-dasharray="3 3"'); } p.text(ex + v.d * z / 2, by + 18, f(v.d) + ' deep', '', 'm'); }
      return { svg: p.svg('Bookshelf with ' + (n + 1) + ' openings'), caption: 'To scale, with books up to about 10 in tall so you can judge the openings. The shelves run into grooves in both sides.' };
    }
  };

  /* ------------------------------------------------------------------ table */
  PICS.table = {
    draw: function (v, r, D, W) {
      var q = function (x) { return x > 0 ? x : 0; }, a = C.apronTable(v.l, v.w, v.t, v.h, v.leg, q(v.over), q(v.ten)), move = C.woodMove(v.w, C.WOODS[v.sp][2], C.emc(v.lo, 21), C.emc(v.hi, 21)), wide = W > 500, f = function (x) { return v.u === 'in' ? fx(x, 2) : fx(x, 0); }, un = ' ' + v.u, k = Math.min(20, Math.max(1, 0.06 * v.w / (move || 1e-9))), g = move * k, z = Math.min((W - (wide ? 90 : 50)) / (v.l + v.w + g), (wide ? 210 : 150) / v.h), p = new Pic(W, v.h * z + 72), y0 = 28, X, gap = wide ? 60 : 30, i;
      var side = function (x0, len, span, end) {
        var L = x0 + q(v.over) * z, R = x0 + (len - q(v.over) - v.leg) * z, ty = y0 + v.t * z; p.rect(L + v.leg * z - q(v.ten) * z, ty, (span + 2 * q(v.ten)) * z, v.ap * z, 'p-woodb').rect(L, ty, v.leg * z, a.leg * z, 'p-wood').rect(R, ty, v.leg * z, a.leg * z, 'p-wood');
        if (q(v.ten) > 0) [L + (v.leg - v.ten) * z, R].forEach(function (x) { p.rect(x, ty + 3, v.ten * z, Math.max(2, v.ap * z - 6), 'none line', 'stroke-dasharray="3 2"'); });
        if (end) { p.rect(x0 - g * z / 2, y0, (len + g) * z, v.t * z, 'p-gap'); } p.rect(x0, y0, len * z, v.t * z, 'p-c');
        p.dim(L + v.leg * z, ty + v.ap * z + 14, R, ty + v.ap * z + 14, 'dimline').text((L + R + v.leg * z) / 2, ty + v.ap * z + 33, f(span), 't-ink', 'm').line(x0 - 4, y0 + v.h * z, x0 + len * z + 4, y0 + v.h * z, 'dimline');
      };
      var tot = (v.l + v.w + g) * z + gap, s = (W - tot) / 2, s2 = s + v.l * z + gap + g * z / 2; side(s, v.l, a.longGap, false); side(s2, v.w, a.shortGap, true);
      p.text(s + v.l * z / 2, y0 + v.h * z + 20, 'long side, ' + f(v.l) + un, '', 'm').text(s2 + v.w * z / 2, y0 + v.h * z + 20, 'end, ' + f(v.w) + un, '', 'm').text(W - 6, 16, 'top moves ' + (v.u === 'in' ? fx(move, 3) : fx(move, 1)) + un + ' a year', 't-acc', 'e'); p.H = y0 + v.h * z + 32;
      return { svg: p.svg('Table from the long side and from the end'), caption: 'To scale. Dashed lines are the tenons inside the legs. Orange on the end view is how far the top swells across the grain' + (k > 1.05 ? ', drawn ' + sig(k, 2) + ' times bigger' : '') + '. Fasten it so it can slide.' };
    }
  };

  /* ------------------------------------------------------------------ journal cover */
  PICS.journal = {
    draw: function (v, r, D, W) {
      var ease = v.ease > 0 ? v.ease : 0, j = C.journal(v.w, v.h, v.th, v.lt, v.edge, ease, v.pocket), wide = W > 500, z = Math.min((W - 24) / j.w, (wide ? 260 : 210) / j.h), w = j.w * z, h = j.h * z, x0 = (W - w) / 2, y0 = 26, p = new Pic(W, h + 176), e = v.edge * z, pk = v.pocket * z, sp = j.spine * z, m = x0 + (w - sp) / 2;
      p.rect(x0, y0, w, h, 'p-leather').rect(m, y0, sp, h, 'p-leather2').rect(x0, y0, pk, h, 'p-leather3').rect(x0 + w - pk, y0, pk, h, 'p-leather3');
      /* the notebook, where its two covers land */
      var nx = x0 + (v.edge + ease) * z, ny = y0 + (v.edge + ease) * z; p.rect(nx, ny, v.w * z, v.h * z, 'none ink', 'stroke-dasharray="5 4"').rect(x0 + w - nx + x0 - v.w * z, ny, v.w * z, v.h * z, 'none ink', 'stroke-dasharray="5 4"');
      [[x0 + pk, x0 + e], [x0 + w - pk, x0 + w - e]].forEach(function (q) { p.curve([[q[0], y0 + e], [q[1], y0 + e], [q[1], y0 + h - e], [q[0], y0 + h - e]], 'acc', 'stroke-width="2" stroke-dasharray="6 3"'); });
      p.text(x0 + pk / 2, y0 + h / 2, 'pocket', 't-ink', 'm').text(x0 + w - pk / 2, y0 + h / 2, 'pocket', 't-ink', 'm').text(W / 2, 16, 'cut the leather ' + fx(j.w, 1) + ' × ' + fx(j.h, 1) + ' mm', 't-acc', 'm').text(W / 2, y0 + h + 18, 'spine ' + fx(j.spine, 1) + ' mm', 't-ink', 'm');
      /* closed, seen from the top edge */
      var z2 = Math.min((W - 60) / (v.w + 20), 60 / (v.th + 2 * v.lt)), t = Math.max(3, v.lt * z2), th = v.th * z2, yy = y0 + h + 58, bx = W / 2 - v.w * z2 / 2, R = th / 2 + t; bx = Math.max(bx, 24 + t);
      p.text(6, yy - 12, 'closed, from the top', '').rect(bx, yy + t, Math.min(v.w * z2, W - bx - 14), th, 'p-paper'); for (var i = 1; i < 6; i++) p.line(bx, yy + t + th * i / 6, Math.min(bx + v.w * z2, W - 14), yy + t + th * i / 6, 'line', 'stroke-width="0.6"');
      var xe = Math.min(bx + v.w * z2 + 6, W - 8); p.path('M' + xe + ' ' + (yy + t / 2) + 'H' + bx + 'Q' + (bx - t / 2) + ' ' + (yy + t / 2) + ' ' + (bx - t / 2) + ' ' + (yy + t) + 'V' + (yy + t + th) + 'Q' + (bx - t / 2) + ' ' + (yy + 1.5 * t + th) + ' ' + bx + ' ' + (yy + 1.5 * t + th) + 'H' + xe, 'none leatherline', 'fill="none" stroke-width="' + t.toFixed(1) + '"'); p.H = yy + th + 2 * t + 10;
      return { svg: p.svg('Cover laid flat, inside up, and closed around the notebook'), caption: 'The cover lying flat, inside up, to scale. White dashes are the notebook covers, orange dashes are the stitching, and the pockets hold it in.' };
    }
  };

  /* ------------------------------------------------------------------ battery life */
  PICS.battery = {
    draw: function (v, r, D, W) {
      var use = v.cap * v.use / 100, self = v.self > 0 ? v.self : 0, b = C.batteryLife(use, v.sleep, v.act, v.sec, v.every * 60, self), wide = W > 500, p = new Pic(W, wide ? 262 : 226), w = W - 28, x0 = 14, aw = b.avg - b.sleepPart, k = -Math.log(1 - self / 100) / (30.44 * 24), life = b.days * 24, run = b.avg * life, sl = b.sleepPart * life / use, wk = aw * life / use, lost = Math.max(0, 1 - run / use), i, span = function (d) { return d > 3650 ? 'over 10 years' : d >= 730 ? fx(d / 365.25, 1) + ' years' : d >= 60 ? fx(d / 30.44, 1) + ' months' : d >= 2 ? fx(d, 0) + ' days' : fx(d * 24, 1) + ' hours'; };
      /* where the charge goes */
      p.text(x0, 18, 'Where the charge goes', 't-ink').rect(x0 + w, 38, 6, 20, 'p-b').rect(x0, 28, w, 40, 'none ink', 'stroke-width="2"'); var x = x0 + 2, W2 = w - 4, parts = [[wk, 'f-acc', 'awake', 't-dark'], [sl, 'f-blue', 'asleep', 't-dark'], [lost, 'p-a', 'leaks', 't-ink']], low = [];
      parts.forEach(function (q) { var l = q[0] * W2, s = q[2] + ' ' + fx(q[0] * 100, 0) + '%'; p.rect(x, 30, l, 36, q[1]); if (l > s.length * 7 + 8) p.text(x + l / 2, 53, s, q[3], 'm'); else if (q[0] > 0.0005) low.push(q[2] + ' ' + (q[0] < 0.005 ? 'under 1' : fx(q[0] * 100, 0)) + '%'); x += l; }); if (low.length) p.text(W - 14, 18, low.join(', '), '', 'e');
      /* charge left over its life */
      var top = 100, yb = p.H - 30, X = function (t) { return x0 + t / life * w; }, Y = function (q) { return yb - q / use * (yb - top); }, pts = [[x0, yb]]; for (i = 0; i <= 50; i++) { var t = life * i / 50, q = k > 0 ? (use + b.avg / k) * Math.exp(-k * t) - b.avg / k : use - b.avg * t; pts.push([X(t), Y(Math.max(0, q))]); } p.poly(pts.concat([[x0 + w, yb]]), 'p-gap').line(x0, yb, x0 + w, yb, 'dimline');
      p.text(x0 + 8, top - 6, 'full').text(x0, yb + 20, 'today').text(x0 + w, yb + 20, span(b.days), 't-acc', 'e');
      return { svg: p.svg('Battery lasting ' + span(b.days)), caption: 'Top: what uses the battery up. ' + (sl > wk ? 'Sleep takes the most, so look for a board that sleeps on less current.' : 'Being awake takes the most, so wake less often or connect faster.') + ' Bottom: usable charge left over time.' };
    }
  };

  /* ------------------------------------------------------------------ smart mirror */
  PICS.mirror = {
    draw: function (v, r, D, W) {
      var a = v.asp.split(':'), s = C.screen(v.diag, +a[0], +a[1]), sw = v.way === 'p' ? s.h : s.w, sh = v.way === 'p' ? s.w : s.h, ow = v.gw - 2 * v.lip, oh = v.gh - 2 * v.lip, wide = W > 500, FW = ow + 2 * v.face, FH = oh + 2 * v.face, z = Math.min((wide ? 330 : 200) / FW, (wide ? 330 : 270) / FH), x0 = 12, y0 = 10, p = new Pic(W, Math.max(FH * z + 22, 190)), f = v.face * z, bad = sw > ow || sh > oh, bx = (ow - sw) / 2, by = (oh - sh) / 2, tx = x0 + FW * z + 14, i;
      p.poly([[x0, y0], [x0 + FW * z, y0], [x0 + FW * z - f, y0 + f], [x0 + f, y0 + f]], 'p-wood').poly([[x0 + FW * z, y0], [x0 + FW * z, y0 + FH * z], [x0 + FW * z - f, y0 + FH * z - f], [x0 + FW * z - f, y0 + f]], 'p-woodb').poly([[x0, y0 + FH * z], [x0 + FW * z, y0 + FH * z], [x0 + FW * z - f, y0 + FH * z - f], [x0 + f, y0 + FH * z - f]], 'p-wood').poly([[x0, y0], [x0, y0 + FH * z], [x0 + f, y0 + FH * z - f], [x0 + f, y0 + f]], 'p-woodb');
      p.rect(x0 + f, y0 + f, ow * z, oh * z, 'p-glass').rect(x0 + f + bx * z, y0 + f + by * z, sw * z, sh * z, 'none ' + (bad ? 's-bad' : 'acc'), 'stroke-width="2" stroke-dasharray="6 4"');
      /* a clock and a list, about where they would show */
      var ux = x0 + f + Math.max(4, bx * z + 8), u = Math.max(1, sw * z / 100); if (!bad) { p.raw('<text x="' + n1(ux) + '" y="' + n1(y0 + f + by * z + 34 * u * 0.8) + '" class="t-ink" style="font-size:' + n1(Math.max(14, 24 * u * 0.8)) + 'px">7:42</text>'); for (i = 0; i < 3; i++) p.rect(ux, y0 + f + by * z + sh * z - 16 - i * 12, sw * z * [0.5, 0.62, 0.4][i], 4, 'f-dim'); }
      /* cut through the edge: frame, lip, mirror, screen */
      var sy = y0 + 6, st = 60; if (W - tx > 90) { p.text(tx, sy + 8, 'Picture', '').text(tx, sy + 26, fx(sw, 0) + ' × ' + fx(sh, 0), bad ? 't-bad' : 't-acc').text(tx, sy + 54, bad ? 'too big by' : 'border', '').text(tx, sy + 72, fx(Math.abs(bad ? Math.min(bx, by) * 2 : bx), 0) + (bad ? ' mm' : ' side, ' + fx(by, 0) + ' top'), bad ? 't-bad' : 't-ink');
        var q = sy + 104, g = wide ? 1.4 : 1; p.text(tx, q, 'cut through edge', ''); q += 12; var fw = 46 * g, lip = clamp(v.lip / v.face, 0, 1) * fw; p.path('M' + tx + ' ' + q + 'h' + fw + 'v' + 12 * g + 'h' + -lip + 'v' + 30 * g + 'h' + -(fw - lip) + 'Z', 'p-wood').rect(tx + fw - lip + 1, q + 12 * g, W - tx - fw + lip - 8, 7 * g, 'p-glassb').rect(tx + fw + 6, q + 19 * g + 1, W - tx - fw - 13, 16 * g, 'p-a').text(tx, q + 42 * g + 18, 'grey is the screen', ''); }
      return { svg: p.svg('Mirror from the front with the picture area inside it'), caption: 'From the front, to scale. The orange dashes are the lit picture. Everything else in the opening is plain mirror. The screen\'s own black edge is not counted, so measure it.' };
    }
  };

  /* ------------------------------------------------------------------ coat rail and bowls */
  PICS.rail = {
    views: [['front', 'Layout'], ['side', 'Pull on the screws']], look: { kg: 'side', reach: 'side', up: 'side', sc: 'side', dia: 'side', len: 'side', w: 'front', edge: 'front', bn: 'front', bd: 'front' },
    draw: function (v, r, D, W, view) {
      var n = Math.round(v.n), bn = v.bn > 0 ? Math.round(v.bn) : 0, sc = Math.round(v.sc), wide = W > 500, p, i, ok = v.kg > 0 && v.reach > 0 && v.up > 0 && sc >= 1 && v.dia > 0 && v.len > 0;
      if (view === 'side') {
        p = new Pic(W, wide ? 290 : 240); if (!ok) { p.H = 70; p.text(W / 2, 40, 'Fill in the load and screws to see this', '', 'm'); return { svg: p.svg('No load yet') }; }
        var pull = n * v.kg * v.reach / v.up / sc, hold = C.screwHold(0.42, v.dia, v.len), bad = pull > hold, z = Math.min((wide ? 170 : 130) / (v.up * 1.35), 110 / v.reach), wx = wide ? 220 : 128, bot = p.H - 58, h = v.up * 1.35 * z, sy = bot - v.up * z, hy = bot - h * 0.42;
        p.rect(8, 12, wx - 8, p.H - 44, 'p-stud').text(18, p.H - 42, 'stud', 't-ink').rect(wx, bot - h, 16, h, 'p-wood').rect(wx - v.len * z, sy - Math.max(2, v.dia * z / 2), v.len * z + 16, Math.max(4, v.dia * z), 'p-b'); for (i = 0; i < 8; i++) p.line(wx - v.len * z * (i + 0.5) / 8, sy - v.dia * z / 2 - 2, wx - v.len * z * (i + 0.5) / 8 - 3, sy + v.dia * z / 2 + 2, 'line', 'stroke-width="1.5"');
        var hx = wx + 16 + v.reach * z; p.path('M' + (wx + 16) + ' ' + hy + 'H' + (hx + 4) + 'V' + (hy - 14), 'none ink', 'fill="none" stroke-width="6"').arrow(hx, hy + 6, hx, hy + 50, 'ink', 3).text(hx + 8, hy + 34, sig(v.kg * n, 4) + ' kg', 't-ink').text(hx + 8, hy + 52, 'all hooks', '');
        p.circ(wx, bot, 5, 'f-dim').text(wx + 4, bot + 20, 'tips about here', ''); p.arrow(wx + 20, sy, wx + 66, sy, bad ? 's-bad' : 'acc', 4).text(wx + 26, sy - 12, sig(pull, 3) + ' kg each', bad ? 't-bad' : 't-acc');
        p.dim(wx - 8 - 0, sy, wx - 8, bot, 'dimline'); p.text(wx - 14, (sy + bot) / 2 + 14, fx(v.up, 0) + ' mm', 't-ink halo', 'e');
        var bw = W - 28, f = clamp(pull / hold, 0, 1); p.H += 34; p.rect(14, p.H - 38, bw, 12, 'p-a').rect(14, p.H - 38, bw * f, 12, bad ? 'f-bad' : 'f-good').text(14, p.H - 10, 'using ' + fx(pull / hold * 100, 0) + ' % of the ' + sig(hold, 3) + ' kg each screw is allowed', bad ? 't-bad' : 't-good');
        return { svg: p.svg('Side view of the rail pulling on its screws'), caption: 'The load hangs away from the wall, so the rail tries to tip about its bottom edge and pulls the screws straight out. Screws higher up have an easier job.' };
      }
      var hk = C.spread(v.w, n, v.edge), gap = bn ? (v.w - bn * v.bd) / (bn + 1) : 0, z2 = (W - 24) / v.w, X = function (x) { return 12 + x * z2; }, Rb = v.bd / 2 * z2; p = new Pic(W, 210 + 2 * Rb);
      p.rect(12, 38, W - 24, 34, 'p-wood'); hk.forEach(function (x, i) { p.path('M' + X(x) + ' 48V70Q' + X(x) + ' 82 ' + (X(x) + 7) + ' 80', 'none ink', 'fill="none" stroke-width="3.5" stroke-linecap="round"').circ(X(x), 48, 4, 'f-acc'); });
      if (n > 1) p.dim(X(hk[0]), 26, X(hk[1]), 26, 'acc').text((X(hk[0]) + X(hk[1])) / 2, 16, fx(hk[1] - hk[0], 0) + ' mm', 't-acc', 'm'); p.dim(12, 98, W - 12, 98, 'dimline').text(W / 2, 116, fx(v.w, 0) + ' mm overall', '', 'm'); if (!bn) p.H = 126;
      if (bn) { var y = 136; p.rect(12, y, W - 24, 2 * Rb + 20, 'p-woodb'); for (i = 0; i < bn; i++) { var c = X(gap + v.bd / 2 + i * (gap + v.bd)); p.circ(c, y + 10 + Rb, Rb, 'p-void').circ(c, y + 10 + Rb, Rb * 0.86, 'p-a'); if (Rb > 26) p.text(c, y + 15 + Rb, 'Ø' + fx(v.bd, 0), 't-ink', 'm'); } p.dim(X(gap + v.bd), y + 10 + Rb, X(2 * gap + v.bd), y + 10 + Rb, 'acc').text(W / 2, y + 2 * Rb + 40, fx(gap, 0) + ' mm of wood ' + (bn > 1 ? 'between bowls' : 'each side'), 't-acc', 'm'); p.H = y + 2 * Rb + 50; }
      return { svg: p.svg('Rail with ' + n + ' hooks' + (bn ? ' and ' + bn + ' bowl openings' : '')), caption: bn ? 'The rail from the front, and the bowl board from above, both to scale. The table below has every mark from the left end.' : 'The rail from the front, to scale. The table below has every mark from the left end.' };
    }
  };

  /* Boxes that also get a slider: [lowest, highest, step]. A typed number can go past either end. */
  var SLIDES = {
    'fits.size': [3, 120, 1], 'torque.pct': [10, 100, 1], 'torque.eng': [2, 40, 0.5], 'holes.pct': [50, 90, 1],
    'motion.teeth': [10, 60, 1], 'motion.dx': [-100, 100, 5], 'motion.dy': [-100, 100, 5], 'move.d': [1, 400, 1], 'move.v': [10, 400, 5], 'move.a': [100, 6000, 100],
    'drive.t': [0.05, 3, 0.05], 'drive.ratio': [1, 10, 0.5], 'belt.z1': [12, 80, 1], 'belt.z2': [12, 120, 1], 'belt.c': [30, 300, 1],
    'beam.len': [50, 1200, 10], 'beam.b': [1, 30, 0.5], 'press.imax': [5, 120, 1], 'press.od': [28, 120, 1], 'spring.wire': [0.3, 4, 0.1], 'spring.defl': [0, 30, 0.5], 'thermal.t1': [-40, 200, 5],
    'oring.depth': [2.2, 3.4, 0.05], 'oring.width': [3, 8, 0.1], 'yield.cpk': [0.3, 2, 0.01], 'position.dx': [-0.15, 0.15, 0.005], 'position.dy': [-0.15, 0.15, 0.005], 'position.act': [6, 6.2, 0.005],
    'sample.rel': [80, 99, 1], 'sample.conf': [50, 99, 1], 'compare.conf': [80, 99, 1], 'circle.n': [2, 16, 1], 'circle.start': [0, 180, 5], 'feeds.dia': [1, 16, 0.5], 'feeds.flutes': [1, 6, 1],
    'bend.ang': [10, 150, 5], 'bend.r': [0.5, 10, 0.5], 'bend.k': [0.3, 0.5, 0.01], 'wood.lo': [5, 60, 1], 'wood.hi': [40, 95, 1], 'miter.tilt': [0, 80, 1], 'joint.n': [1, 8, 1],
    'box.w': [40, 380, 5], 'box.d': [40, 380, 5], 'box.h': [20, 250, 5], 'box.finger': [5, 30, 1], 'hinge.ang': [10, 180, 5], 'hinge.kerf': [0.05, 0.5, 0.01], 'wire.amps': [0.5, 20, 0.5], 'wire.len': [0.5, 15, 0.5],
    'stitch.pitch': [2.5, 6, 0.05], 'flap.n': [10, 64, 1], 'bookcase.n': [0, 8, 1], 'table.lo': [5, 60, 1], 'table.hi': [40, 95, 1], 'journal.th': [3, 40, 1], 'journal.pocket': [25, 85, 1],
    'battery.sec': [1, 60, 1], 'battery.every': [5, 1440, 5], 'mirror.diag': [10, 43, 1], 'rail.n': [1, 12, 1], 'rail.kg': [1, 25, 0.5], 'rail.up': [20, 160, 5]
  };

  var api = { SLIDES: SLIDES, PICS: PICS, Pic: Pic, sig: sig, fx: fx, cut: cut, clamp: clamp, esc: esc };
  if (node) module.exports = api; else root.Pics = api;
})(typeof window === 'undefined' ? globalThis : window);

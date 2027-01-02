/* A small 3D view: turn, zoom, move, and tell which face is under the pointer. */
(function (root) {
  'use strict';
  function View(canvas, on) {
    var gl = canvas.getContext('webgl2', { antialias: true, alpha: true }); if (!gl) return null;
    var make = function (t, s) { var h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); return h; };
    var prog = function (v, f) { var p = gl.createProgram(); gl.attachShader(p, make(gl.VERTEX_SHADER, '#version 300 es\n' + v)); gl.attachShader(p, make(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;' + f)); gl.linkProgram(p); var u = {}; for (var i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { var a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p: p, u: u }; };
    var solid = prog('layout(location=0) in vec3 p;layout(location=1) in vec3 n;uniform mat4 m;uniform mat3 r;out vec3 v;void main(){v=r*n;gl_Position=m*vec4(p,1.);}', 'in vec3 v;uniform vec3 c;out vec4 o;void main(){vec3 n=normalize(v);float d=.5+.38*max(0.,dot(n,normalize(vec3(.35,.6,.75))))+.16*max(0.,n.y);o=vec4(c*d,1.);}');
    var wire = prog('layout(location=0) in vec3 p;uniform mat4 m;void main(){gl_Position=m*vec4(p,1.);gl_Position.z-=.0004*gl_Position.w;}', 'uniform vec3 c;out vec4 o;void main(){o=vec4(c,1.);}');
    var meshes = [], mid = [0, 0, 0], R = 1, q = [0, 0, 0, 1], zoom = 1, pan = [0, 0], only = -1, hot = null, sel = null, queued = false, me = {};
    var css = function (n) { var s = getComputedStyle(document.documentElement).getPropertyValue(n).trim(), h = s.replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); return [0, 2, 4].map(function (i) { return parseInt(h.slice(i, i + 2), 16) / 255; }); };
    var mul = function (a, b) { return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]; };
    var norm = function (a) { var l = Math.hypot.apply(null, a); return a.map(function (x) { return x / l; }); };
    var about = function (x, y, z, t) { var s = Math.sin(t / 2); return [x * s, y * s, z * s, Math.cos(t / 2)]; };
    /* rows of the turning matrix */
    var rows = function () { var x = q[0], y = q[1], z = q[2], w = q[3]; return [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]; };
    var scale = function () { var w = canvas.clientWidth || 1, h = canvas.clientHeight || 1, k = zoom / (R * 1.08); return w > h ? [k * h / w, k, w, h] : [k, k * w / h, w, h]; };
    function draw() {
      queued = false; var s = scale(), d = Math.min(3, devicePixelRatio || 1), W = Math.round(s[2] * d), H = Math.round(s[3] * d); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
      var r = rows(), kz = -1 / (R * 4), m = new Float32Array([s[0] * r[0][0], s[1] * r[1][0], kz * r[2][0], 0, s[0] * r[0][1], s[1] * r[1][1], kz * r[2][1], 0, s[0] * r[0][2], s[1] * r[1][2], kz * r[2][2], 0, pan[0], pan[1], 0, 1]), r3 = new Float32Array([r[0][0], r[1][0], r[2][0], r[0][1], r[1][1], r[2][1], r[0][2], r[1][2], r[2][2]]);
      var ink = css('--dim'), acc = css('--accent'), bg = css('--bg'), mix = function (a, b, t) { return a.map(function (x, i) { return x * (1 - t) + b[i] * t; }); }, lum = bg[0] + bg[1] + bg[2], body = lum > 1.5 ? [0.93, 0.9, 0.84] : [0.62, 0.6, 0.56];
      gl.useProgram(solid.p); gl.uniformMatrix4fv(solid.u.m, false, m); gl.uniformMatrix3fv(solid.u.r, false, r3);
      var some = function (b, f, c) { var x = b.faces[f]; gl.uniform3fv(solid.u.c, c); gl.drawElements(gl.TRIANGLES, (x.last - x.first + 1) * 3, gl.UNSIGNED_INT, x.first * 12); };
      meshes.forEach(function (b, i) {
        if (only >= 0 && i !== only) return; gl.bindVertexArray(b.vao);
        gl.uniform3fv(solid.u.c, body); gl.drawElements(gl.TRIANGLES, b.n, gl.UNSIGNED_INT, 0); gl.depthFunc(gl.LEQUAL);
        if (hot && hot.m === i && !(sel && sel.m === i && sel.f === hot.f)) some(b, hot.f, mix(body, acc, 0.5));
        if (sel && sel.m === i) some(b, sel.f, acc.map(function (x) { return Math.min(1, x * 1.35); })); gl.depthFunc(gl.LESS);
      });
      /* A picked or pointed-at face that something else covers still shows through, faintly. */
      gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, 0.4); gl.blendFuncSeparate(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA, gl.ZERO, gl.ONE); gl.depthFunc(gl.GREATER); gl.depthMask(false);
      [sel, hot].forEach(function (x, k) { if (!x || (only >= 0 && x.m !== only) || (k && sel && sel.m === x.m && sel.f === x.f)) return; gl.bindVertexArray(meshes[x.m].vao); some(meshes[x.m], x.f, acc); });
      gl.disable(gl.BLEND); gl.depthFunc(gl.LESS); gl.depthMask(true);
      gl.useProgram(wire.p); gl.uniformMatrix4fv(wire.u.m, false, m); gl.uniform3fv(wire.u.c, lum > 1.5 ? mix(ink, [0, 0, 0], 0.3) : [0.07, 0.066, 0.062]);
      meshes.forEach(function (b, i) { if (only >= 0 && i !== only) return; gl.bindVertexArray(b.edge); gl.drawArrays(gl.LINES, 0, b.e); }); gl.bindVertexArray(null);
    }
    var ask = me.draw = function () { if (!queued) { queued = true; requestAnimationFrame(draw); } };
    var buffer = function (k, d, slot) { gl.bindBuffer(k, gl.createBuffer()); gl.bufferData(k, d, gl.STATIC_DRAW); if (slot != null) { gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, 3, gl.FLOAT, false, 0, 0); } };
    me.load = function (list) {
      meshes.forEach(function (b) { gl.deleteVertexArray(b.vao); gl.deleteVertexArray(b.edge); });
      var lo = [1e99, 1e99, 1e99], hi = [-1e99, -1e99, -1e99]; list.forEach(function (m) { for (var i = 0; i < m.position.length; i++) { var k = i % 3, v = m.position[i]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } });
      mid = lo.map(function (v, i) { return (v + hi[i]) / 2; });
      meshes = list.map(function (m) {
        var p = new Float32Array(m.position.length), b = { faces: m.faces, n: m.index.length, p: p, i: m.index }, e = [], i, k; for (i = 0; i < p.length; i++) p[i] = m.position[i] - mid[i % 3];
        m.faces.forEach(function (f) { var seen = new Map(), I = m.index, N = p.length / 3; for (i = f.first; i <= f.last; i++) for (k = 0; k < 3; k++) { var u = I[3 * i + k], v = I[3 * i + (k + 1) % 3], back = v * N + u; if (seen.has(back)) seen.delete(back); else seen.set(u * N + v, [u, v]); } seen.forEach(function (w) { e.push(p[3 * w[0]], p[3 * w[0] + 1], p[3 * w[0] + 2], p[3 * w[1]], p[3 * w[1] + 1], p[3 * w[1] + 2]); }); });
        b.vao = gl.createVertexArray(); gl.bindVertexArray(b.vao); buffer(gl.ARRAY_BUFFER, p, 0); buffer(gl.ARRAY_BUFFER, m.normal, 1); buffer(gl.ELEMENT_ARRAY_BUFFER, m.index);
        b.edge = gl.createVertexArray(); gl.bindVertexArray(b.edge); buffer(gl.ARRAY_BUFFER, new Float32Array(e), 0); gl.bindVertexArray(null); b.e = e.length / 3; return b;
      });
      hot = sel = null; only = -1; me.look('iso');
    };
    /* The furthest shown point from the centre of the turn sets how big things are drawn. */
    function fit() { R = 1e-6; meshes.forEach(function (b, i) { if (only >= 0 && i !== only) return; for (var k = 0; k < b.p.length; k += 3) R = Math.max(R, Math.hypot(b.p[k], b.p[k + 1], b.p[k + 2])); }); zoom = 1; pan = [0, 0]; if (only >= 0) centre(meshes[only]); }
    function centre(b) { var lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], i; for (i = 0; i < b.p.length; i++) { lo[i % 3] = Math.min(lo[i % 3], b.p[i]); hi[i % 3] = Math.max(hi[i % 3], b.p[i]); }
      var c = lo.map(function (v, k) { return (v + hi[k]) / 2; }), size = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2; zoom = R / Math.max(size, 1e-6); aim = c; recentre(); }
    var aim = null, recentre = function () { if (!aim) return; var r = rows(), s = scale(); pan = [-s[0] * (r[0][0] * aim[0] + r[0][1] * aim[1] + r[0][2] * aim[2]), -s[1] * (r[1][0] * aim[0] + r[1][1] * aim[1] + r[1][2] * aim[2])]; };
    me.show = function (i) { only = i; aim = null; hot = null; fit(); ask(); };
    me.select = function (m, f) { sel = m == null ? null : { m: m, f: f }; ask(); };
    me.hot = function () { return hot; };
    /* 'iso', or a direction to look at from outside, with the way that points right on the screen. */
    me.look = function (d, slow, right) {
      var q0 = q, z0 = zoom, p0 = pan;
      if (d === 'iso') q = norm(mul(about(1, 0, 0, -Math.PI / 2 + 0.55), about(0, 0, 1, -0.65)));
      else { var l = Math.hypot(d[0], d[1], d[2]), n = [d[0] / l, d[1] / l, d[2] / l]; if (n[2] < -0.99999) q = [1, 0, 0, 0]; else q = norm([n[1], -n[0], 0, 1 + n[2]]);
        /* Turned the same way round as the flat outline beside it. */
        var r = rows(), along = function (k) { return r[k][0] * right[0] + r[k][1] * right[1] + r[k][2] * right[2]; }; q = norm(mul(about(0, 0, 1, -Math.atan2(along(1), along(0))), q)); }
      fit(); glide(slow ? [q0, z0, p0] : null);
    };
    /* A change of view turns there, so it is clear which way the part went. */
    var ride = 0;
    function glide(from) {
      cancelAnimationFrame(ride); if (!from || matchMedia('(prefers-reduced-motion: reduce)').matches) return ask();
      var q1 = q, z1 = zoom, p1 = pan, t0 = performance.now(), sign = from[0].reduce(function (s, x, i) { return s + x * q1[i]; }, 0) < 0 ? -1 : 1;
      (function go(t) { var k = Math.min(1, Math.max(0, (t - t0) / 380)), e = 1 - Math.pow(1 - k, 3), mixed = function (a, b) { return a + (b - a) * e; }; q = norm(from[0].map(function (x, i) { return mixed(x, q1[i] * sign); })); zoom = mixed(from[1], z1); pan = [mixed(from[2][0], p1[0]), mixed(from[2][1], p1[1])]; draw(); if (k < 1) ride = requestAnimationFrame(go); })(t0);
    }
    me.zoom = function (k) { near([canvas.clientWidth / 2, canvas.clientHeight / 2], k); ask(); };
    me.point = function (m, f) { hot = m == null ? null : { m: m, f: f }; ask(); };
    function pick(x, y) {
      var s = scale(), r = rows(), px = ((x / s[2]) * 2 - 1 - pan[0]) / s[0], py = (1 - (y / s[3]) * 2 - pan[1]) / s[1], best = null, far = -1e99;
      var X = r[0], Y = r[1], Z = r[2];
      meshes.forEach(function (b, mi) {
        if (only >= 0 && mi !== only) return; var P = b.p, n = P.length / 3, sx = new Float32Array(n), sy = new Float32Array(n), i;
        for (i = 0; i < n; i++) { var a = P[3 * i], c = P[3 * i + 1], d = P[3 * i + 2]; sx[i] = X[0] * a + X[1] * c + X[2] * d - px; sy[i] = Y[0] * a + Y[1] * c + Y[2] * d - py; }
        for (var k = 0; k < b.i.length; k += 3) {
          var A = b.i[k], B = b.i[k + 1], C = b.i[k + 2], e0 = sx[A] * sy[B] - sx[B] * sy[A], e1 = sx[B] * sy[C] - sx[C] * sy[B], e2 = sx[C] * sy[A] - sx[A] * sy[C];
          if (e0 < 0 || e1 < 0 || e2 < 0) continue; var t = e0 + e1 + e2; if (t <= 0) continue;
          var z = function (v) { return Z[0] * P[3 * v] + Z[1] * P[3 * v + 1] + Z[2] * P[3 * v + 2]; }, h = (e1 * z(A) + e2 * z(B) + e0 * z(C)) / t; if (h > far) { far = h; best = { m: mi, t: k / 3 }; }
        }
      });
      if (!best) return null; var F = meshes[best.m].faces; for (var f = 0; f < F.length; f++) if (best.t >= F[f].first && best.t <= F[f].last) return { m: best.m, f: f }; return null;
    }
    me.pick = pick;
    var down = new Map(), moved = 0, at = function (e) { var b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }, last = null;
    var total = function () { return meshes.reduce(function (z, b) { return z + b.n; }, 0); }, wait = 0;
    canvas.addEventListener('pointerdown', function (e) { cancelAnimationFrame(ride); canvas.setPointerCapture(e.pointerId); down.set(e.pointerId, at(e)); if (down.size === 1) moved = 0; else moved = 99; last = null; });
    canvas.addEventListener('pointermove', function (e) {
      var p = at(e), o = down.get(e.pointerId), s = scale();
      if (!o) { if (e.pointerType === 'mouse' && total() < 900000 && !wait) { wait = requestAnimationFrame(function () { wait = 0; var h = pick(p[0], p[1]); if ((h && h.m + '.' + h.f) !== (hot && hot.m + '.' + hot.f)) { hot = h; canvas.classList.toggle('over-face', !!h); ask(); } }); } return; }
      var dx = p[0] - o[0], dy = p[1] - o[1]; moved += Math.hypot(dx, dy); down.set(e.pointerId, p); if (moved < 5) return; canvas.classList.add('turning');
      if (down.size === 1) { if (e.shiftKey || e.buttons & 6) { pan[0] += dx / s[2] * 2; pan[1] -= dy / s[3] * 2; } else { q = norm(mul(mul(about(1, 0, 0, dy * 0.009), about(0, 1, 0, dx * 0.009)), q)); if (only >= 0) recentre(); } }
      else { var a = Array.from(down.values()), c = [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2], g = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (last) { near(c, g / last.g); pan[0] += (c[0] - last.c[0]) / s[2] * 2; pan[1] -= (c[1] - last.c[1]) / s[3] * 2; } last = { c: c, g: g }; }
      ask();
    });
    function near(c, k) { var s = scale(), x = c[0] / s[2] * 2 - 1, y = 1 - c[1] / s[3] * 2, z = Math.min(200, Math.max(0.3, zoom * k)); k = z / zoom; zoom = z; pan = [x - (x - pan[0]) * k, y - (y - pan[1]) * k]; }
    var up = function (e) { if (!down.has(e.pointerId)) return; down.delete(e.pointerId); last = null; if (!down.size) { canvas.classList.remove('turning'); if (moved < 5 && e.type === 'pointerup') { var p = at(e); on(pick(p[0], p[1])); } } };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', function () { if (hot) { hot = null; ask(); } }); canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    canvas.addEventListener('wheel', function (e) { e.preventDefault(); near(at(e), Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0016))); ask(); }, { passive: false });
    canvas.addEventListener('keydown', function (e) { var k = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key]; if (k) { e.preventDefault(); q = norm(mul(mul(about(1, 0, 0, k[0] * 0.15), about(0, 1, 0, k[1] * 0.15)), q)); if (only >= 0) recentre(); ask(); } else if (e.key === '+' || e.key === '=' || e.key === '-') { near([canvas.clientWidth / 2, canvas.clientHeight / 2], e.key === '-' ? 0.85 : 1.18); ask(); } });
    new ResizeObserver(ask).observe(canvas);
    return me;
  }
  root.View = View;
})(globalThis);

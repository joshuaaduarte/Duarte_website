/* Open a STEP file, pick a flat face, get its outline for the laser. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); }, NS = 'http://www.w3.org/2000/svg', F = CutFiles;
  var sv = function (t, a) { var e = document.createElementNS(NS, t); for (var k in a) e.setAttribute(k, a[k]); return e; };
  var mm = function (x) { return String(Math.round(x * 100) / 100); };
  var meshes = [], names = [], file = '', sel = null, cur = null, trace = 'face', skip = {}, worker = null, token = 0, view = null, pool = {};
  var kerf = 0; try { kerf = +localStorage.getItem('jd-face-kerf') || 0; } catch (e) {}
  $('kerf').value = kerf;

  function say(t) { $('reading').textContent = t; $('reading').hidden = !t; $('reading').className = t ? 'busy' : ''; }
  function fail(t) { say(''); $('error').textContent = t; }
  function open(f) {
    if (!f) return; $('error').textContent = '';
    if (f.size > 150e6) return fail(f.name + ' is over 150 MB, which is too much to read in a browser.');
    say('Reading ' + f.name + '…' + (worker ? '' : ' The first time also loads the STEP reader, about 3 MB.'));
    f.arrayBuffer().then(function (d) {
      if (!worker) { worker = new Worker('../cut/worker.js'); worker.onmessage = got; worker.onerror = function () { worker.terminate(); worker = null; fail('The STEP reader stopped, most likely because the file is too complex for this device.'); }; }
      worker.postMessage({ type: 'read', raw: true, token: ++token, files: [{ name: f.name, data: d }] }, [d]);
    }, function () { fail('The file could not be opened.'); });
  }
  function got(e) {
    var m = e.data; if (m.token !== token) return;
    if (m.type === 'read') { if (m.error) fail(m.error); return; }
    if (m.error) return fail(m.name + ': ' + m.error);
    say(''); meshes = m.parts; file = m.name.replace(/\.(step|stp)$/i, ''); pool = {}; skip = {}; trace = 'face';
    var n = {}; names = meshes.map(function (q, i) { var s = (q.name || (meshes.length > 1 ? 'Part' : file)).trim(); n[s] = (n[s] || 0) + 1; return { s: s, k: n[s] }; }).map(function (q) { return n[q.s] > 1 ? q.s + ' ' + q.k : q.s; });
    $('bench').hidden = false; $('file-name').textContent = file;
    if (!view) { view = View($('gl'), clicked); if (!view) { $('hint').textContent = 'This browser cannot show 3D, so pick the face from the list below.'; view = { load: function () {}, show: function () {}, select: function () {}, look: function () {}, draw: function () {} }; } }
    view.load(meshes);
    $('solo').replaceChildren.apply($('solo'), [new Option('Everything', -1)].concat(names.map(function (s, i) { return new Option(s, i); }))); $('solo-box').hidden = meshes.length < 2;
    fillFaces(); var first = $('faces').options[0];
    /* One part has an obvious answer, so start with its biggest face already picked. */
    if (meshes.length === 1 && first) { pickFace(0, +first.value.split('.')[1]); view.look(cur.normal); $('hint').textContent = innerWidth > 900 ? 'The biggest face is picked. Click another to change it.' : 'Tap another face to change it'; }
    else { sel = cur = null; view.select(null); blank(); $('hint').textContent = first ? 'Click the face you want cut' : 'There are no flat faces in this file'; }
    if (innerWidth <= 900) $('bench').scrollIntoView({ block: 'start' });
  }
  var face = function (m, f) { var k = m + '.' + f; return pool[k] || (pool[k] = CutParts.face(meshes[m], f)); };
  /* The quick size of a flat face, without working out its holes. */
  function quick(m, f) { var q = meshes[m], F = q.faces[f], P = q.position, I = q.index, s = [0, 0, 0], A = 0; for (var k = F.first; k <= F.last; k++) { var a = 3 * I[3 * k], b = 3 * I[3 * k + 1], c = 3 * I[3 * k + 2], u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]], x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; A += Math.hypot(x[0], x[1], x[2]) / 2; s[0] += x[0] / 2; s[1] += x[1] / 2; s[2] += x[2] / 2; } return Math.hypot(s[0], s[1], s[2]) > A * 0.99999 && A > 0 ? A : 0; }
  function fillFaces() {
    var only = +$('solo').value, list = []; meshes.forEach(function (q, m) { if (only >= 0 && m !== only) return; q.faces.forEach(function (x, f) { var a = quick(m, f); if (a) list.push([a, m, f]); }); });
    list.sort(function (a, b) { return b[0] - a[0]; }); list = list.slice(0, 60);
    $('faces').replaceChildren.apply($('faces'), list.map(function (x) { return new Option((meshes.length > 1 ? names[x[1]] + ', ' : '') + (x[0] >= 100 ? Math.round(x[0] / 100) + ' cm²' : mm(x[0]) + ' mm²') + ' face', x[1] + '.' + x[2]); }));
    $('faces').selectedIndex = -1;
  }
  function clicked(h) {
    if (!h) return; var d = face(h.m, h.f);
    if (!d.flat) { $('hint').textContent = 'That face is curved. Pick a flat one.'; return; }
    pickFace(h.m, h.f);
    if (innerWidth <= 900) $('hint').textContent = names[h.m] + ', ' + mm(d.w) + ' × ' + mm(d.h) + ' mm. File is below ↓'; else $('hint').textContent = 'Drag to turn, scroll to zoom';
  }
  function pickFace(m, f) { var d = face(m, f); if (!d.flat) return; sel = { m: m, f: f }; cur = d; trace = 'face'; skip = {}; d.rings.forEach(function (r, i) { if (r.blind) skip[i] = true; }); view.select(m, f); $('faces').value = m + '.' + f; paint(); }
  function blank() { $('title').textContent = 'Pick a face'; $('facts').textContent = 'Its outline will show here, ready to download.'; $('controls').hidden = true; $('flat').textContent = ''; $('flat').setAttribute('viewBox', '0 0 100 60'); }

  var now = function () { return trace === 'all' && cur.all ? cur.all : cur; };
  function rings() { var d = now(); return d.rings.filter(function (r, i) { return trace === 'all' || !skip[i]; }).map(function (r) { return r.pts; }); }
  function paint() {
    var d = now(), svg = $('flat'), path = function (r) { return 'M' + r.pts.map(function (q) { return q[0].toFixed(3) + ' ' + (d.h - q[1]).toFixed(3); }).join('L') + 'Z'; }, holes = d.rings.length - 1, pockets = d.rings.filter(function (r) { return r.blind; }).length;
    $('title').replaceChildren(names[sel.m] + ', ', Object.assign(document.createElement('em'), { textContent: mm(d.w) + ' × ' + mm(d.h) + ' mm' }));
    $('facts').textContent = (holes ? holes + (holes === 1 ? ' hole' : ' holes') + ', ' : 'No holes, ') + 'part is ' + mm(cur.deep) + ' mm thick behind this face';
    $('controls').hidden = false; svg.textContent = ''; svg.setAttribute('viewBox', '0 0 ' + d.w + ' ' + d.h); svg.setAttribute('aria-label', 'Outline, ' + mm(d.w) + ' by ' + mm(d.h) + ' mm, with ' + holes + ' holes');
    svg.append(sv('path', { class: 'fill', 'fill-rule': 'evenodd', d: d.rings.filter(function (r, i) { return trace === 'all' || !skip[i]; }).map(path).join('') }));
    d.rings.forEach(function (r, i) {
      var can = i && trace === 'face', g = sv('g', can ? { class: 'hole', tabindex: 0, role: 'checkbox', 'aria-checked': String(!skip[i]), 'aria-label': (r.blind ? 'Pocket ' : 'Hole ') + i } : {});
      g.append(sv('path', { class: 'line' + (can && skip[i] ? ' out' : ''), d: path(r) }));
      if (can) { var flip = function () { skip[i] = !skip[i]; paint(); var b = $('flat').querySelectorAll('.hole')[i - 1]; if (b) b.focus({ preventScroll: true }); }; g.append(sv('path', { class: 'hit', d: path(r) })); var t = sv('title'); t.textContent = skip[i] ? 'Click to cut this line' : 'Click to leave this line out'; g.append(t); g.addEventListener('click', flip); g.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); } }); }
      svg.append(g);
    });
    var out = trace === 'face' ? d.rings.filter(function (r, i) { return skip[i]; }).length : 0, notes = [];
    if (pockets && trace === 'face') notes.push((pockets === 1 ? 'One hole does' : pockets + ' holes do') + ' not go straight through, such as a pocket or a countersink, so ' + (pockets === 1 ? 'its line is' : 'their lines are') + ' dashed and left out. Click a line to cut it anyway.');
    else if (cur.all && trace === 'face') notes.push('The part has a different shape further down, such as a bevel or a step.');
    if (out > (pockets || 0)) notes.push(out + ' lines are left out.');
    $('note').textContent = notes.join(' '); $('note').hidden = !notes.length;
    $('trace').hidden = !cur.all; $('trace').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === trace)); });
    size();
  }
  function size() { var d = now(); $('check').replaceChildren('The file measures ', Object.assign(document.createElement('b'), { textContent: mm(d.w + kerf) + ' × ' + mm(d.h + kerf) + ' mm' }), kerf ? ' with the kerf added, so the cut part comes out at the drawn size. Check' : '. Check', ' that xTool shows the same after you open it.'); }
  function give(text, ext, type) { var name = (meshes.length > 1 ? file + ' ' + names[sel.m] : file).replace(/[^\w.-]+/g, '-').replace(/^-|-$/g, '') + '.' + ext, u = URL.createObjectURL(new Blob([text], { type: type })), a = Object.assign(document.createElement('a'), { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 10000); }
  /* The kerf pushes the outline out past 0,0, so everything moves in by half of it. */
  function lines() { return F.inOrder(F.grown(rings(), kerf)).map(function (r) { return r.map(function (q) { return [q[0] + kerf / 2, q[1] + kerf / 2]; }); }); }
  $('svg').onclick = function () { var d = now(); give(F.svgOf(d.w + kerf, d.h + kerf, [lines()]), 'svg', 'image/svg+xml'); };
  $('dxf').onclick = function () { give(F.dxfOf([lines()]), 'dxf', 'application/dxf'); };
  $('kerf').onchange = function () { var v = Number(this.value.trim().replace(',', '.')), ok = isFinite(v) && v >= 0 && v <= 2; this.setAttribute('aria-invalid', String(!ok)); if (!ok) return; kerf = v; try { localStorage.setItem('jd-face-kerf', v); } catch (e) {} if (cur) size(); };
  $('trace').onclick = function (e) { var b = e.target.closest('button'); if (b) { trace = b.dataset.v; paint(); } };
  $('send').onclick = function () {
    var d = now(), r = rings(), s; try { s = JSON.parse(localStorage.getItem('jd-cut-v1')); } catch (e) {}
    s = s && Array.isArray(s.parts) ? s : { parts: [], next: 1, cut: 'laser', guessed: false, units: 'mm' };
    if (!s.parts.length) { s.cut = 'laser'; s.guessed = false; s.units = 'mm'; }
    var a = r.reduce(function (z, p, i) { return z + (i ? -1 : 1) * Math.abs(CutParts.area(p)); }, 0);
    s.parts.push({ id: 'p' + s.next++, name: names[sel.m].slice(0, 60), file: file, w: d.w, h: d.h, t: cur.deep, outer: r[0], holes: r.slice(1).map(function (p) { return CutParts.area(p) > 0 ? p.slice().reverse() : p; }), area: a, flat: true, why: '', pocket: false, on: true, qty: 1, grain: 'along' });
    try { localStorage.setItem('jd-cut-v1', JSON.stringify(s)); location.href = '../cut/'; } catch (e) { fail('This browser would not save the part. Open the STEP file in the cut layout instead.'); }
  };
  $('solo').onchange = function () { view.show(+this.value); if (sel && +this.value >= 0 && sel.m !== +this.value) { sel = cur = null; view.select(null); blank(); } fillFaces(); if (sel) $('faces').value = sel.m + '.' + sel.f; };
  $('faces').onchange = function () { var v = this.value.split('.'); pickFace(+v[0], +v[1]); view.look(cur.normal); };
  $('views').onclick = function (e) { var b = e.target.closest('button'); if (!b) return; if (b.dataset.view !== 'iso' && !cur) { $('hint').textContent = 'Click a face first'; return; } view.look(b.dataset.view === 'iso' ? 'iso' : b.dataset.view === 'face' ? cur.normal : cur.normal.map(function (x) { return -x; })); };
  $('pick').onclick = function () { $('file').click(); }; $('file').onchange = function () { open(this.files[0]); this.value = ''; };
  $('example').onclick = function () { var b = this; b.disabled = true; fetch('../cut/example-tray.step').then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (d) { open(new File([d], 'desk-tray.step')); }).catch(function () { fail('The example did not load. Check the connection and try again.'); }).finally(function () { b.disabled = false; }); };
  var depth = 0, has = function (e) { return e.dataTransfer && [].indexOf.call(e.dataTransfer.types, 'Files') >= 0; };
  addEventListener('dragenter', function (e) { if (has(e)) { depth++; $('over').hidden = false; } }); addEventListener('dragleave', function (e) { if (has(e) && --depth <= 0) { depth = 0; $('over').hidden = true; } });
  addEventListener('dragover', function (e) { if (has(e)) e.preventDefault(); }); addEventListener('drop', function (e) { if (!has(e)) return; e.preventDefault(); depth = 0; $('over').hidden = true; open(e.dataTransfer.files[0]); });
})();

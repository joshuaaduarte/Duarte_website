/* The page: parts in, settings, and one answer per thickness. The search itself runs in worker.js. */
(function () {
  'use strict';
  var F = CutFiles, KEY = 'jd-cut-v1', $ = function (id) { return document.getElementById(id); }, NS = 'http://www.w3.org/2000/svg';
  function el(tag, props, kids) {
    var e = document.createElement(tag), k;
    for (k in props || {}) { if (k === 'on') for (var ev in props.on) e.addEventListener(ev, props.on[ev]); else if (k in e && k !== 'list') e[k] = props[k]; else e.setAttribute(k, props[k]); }
    [].concat(kids == null ? [] : kids).forEach(function (c) { if (c != null) e.append(c); }); return e;
  }
  function sv(tag, a, kids) { var e = document.createElementNS(NS, tag), k; for (k in a || {}) e.setAttribute(k, a[k]); [].concat(kids == null ? [] : kids).forEach(function (c) { e.append(c); }); return e; }

  var WOOD = [['4x8', '4 × 8 ft', 2438.4, 1219.2], ['5x5', '5 × 5 ft', 1524, 1524], ['4x4', '4 × 4 ft', 1219.2, 1219.2], ['2x4', '2 × 4 ft', 1212.85, 603.25], ['2x2', '2 × 2 ft', 603.25, 603.25], ['b6', '1×6 board, 8 ft', 2438.4, 139.7], ['b8', '1×8 board, 8 ft', 2438.4, 184.15], ['b12', '1×12 board, 8 ft', 2438.4, 285.75]];
  var LASER = [['l300', '300 × 300 mm', 300, 300], ['l12', '12 × 12 in', 304.8, 304.8], ['l400', '400 × 300 mm', 400, 300], ['l600', '600 × 300 mm', 600, 300], ['l24', '24 × 12 in', 609.6, 304.8]];
  var shop = {}; try { shop = JSON.parse(localStorage.getItem('jd-toolbox-shop-v1')) || {}; } catch (e) {}
  var bench = shop.bench || {}, good = function (x, d) { return typeof x === 'number' && x > 0 ? x : d; };
  var sheetNow = (shop.sheets || []).filter(function (s) { return shop.active && s.id === shop.active.sheet; })[0] || {};
  var fresh = function () { return { parts: [], cut: 'saw', guessed: true, ask: 'need', units: 'in', gap: { saw: good(bench.sawMm, 3.2), laser: 2, router: 8 }, margin: { saw: 0, laser: 3, router: 6 }, kerf: 0, bedW: good(bench.bedW, 430), bedH: good(bench.bedH, 390), grain: true, fine: false,
    sizes: { wood: ['4x8', '4x4', '2x4'], laser: ['l300', 'l400'] }, own: { wood: [], laser: [] }, have: {}, next: 1 }; };
  var st = fresh(); try { var old = JSON.parse(localStorage.getItem(KEY)); if (old && Array.isArray(old.parts)) st = Object.assign(st, old); } catch (e) {}
  var save = function () { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  var len = function (x, bare) { return F.show(x, st.units, bare); }, size = function (w, h) { return len(w, true) + ' × ' + len(h); };
  var many = function (n, one, more) { return n + ' ' + (n === 1 ? one : more || one + 's'); };
  var kind = function () { return st.cut === 'laser' ? 'laser' : 'wood'; };
  var allSizes = function () {
    var base = (kind() === 'laser' ? LASER.concat([['bed', 'Full bed, ' + size(st.bedW, st.bedH), st.bedW, st.bedH]]).filter(function (s) { return tooBig(s[2], s[3]) ? 0 : 1; }) : WOOD).map(function (s) { return { id: s[0], name: s[1], w: s[2], h: s[3] }; });
    return base.concat(st.own[kind()].map(function (s) { return { id: s.id, name: size(s.w, s.h), w: s.w, h: s.h, own: true }; }));
  };
  function tooBig(w, h) { return Math.max(w, h) > Math.max(st.bedW, st.bedH) + 0.5 || Math.min(w, h) > Math.min(st.bedW, st.bedH) + 0.5; }
  var picked = function () { var on = st.sizes[kind()]; return allSizes().filter(function (s) { return on.indexOf(s.id) >= 0; }); };
  var used = function (p) { return p.on && p.qty > 0; };

  /* Parts that come from the same sheet stock: thickness within a quarter of a millimetre. */
  function groups() {
    var out = [];
    st.parts.filter(used).slice().sort(function (a, b) { return b.t - a.t; }).forEach(function (p) { var g = out[out.length - 1]; if (g && g.top - p.t < 0.25) g.parts.push(p); else out.push({ top: p.t, id: 't' + Math.round(p.t * 10), t: p.t, parts: [p] }); });
    return out;
  }

  /* ---- reading files ---- */
  var reader = null, reading = 0, token = 0;
  function errorLine(name, text) { $('errors').append(el('li', {}, [el('b', { textContent: name + ': ' }), text])); }
  function take(files) {
    files = [].slice.call(files); if (!files.length) return;
    $('errors').textContent = '';
    var big = files.filter(function (f) { return f.size > 150e6; }); big.forEach(function (f) { errorLine(f.name, 'This file is over 150 MB, which is too much to read in a browser.'); });
    files = files.filter(function (f) { return f.size <= 150e6; }); if (!files.length) return;
    say('Reading ' + (files.length === 1 ? files[0].name : files.length + ' files') + '…' + (reader ? '' : ' The first time also loads the STEP reader, about 3 MB.'));
    Promise.all(files.map(function (f) { return f.arrayBuffer().then(function (d) { return { name: f.name, data: d }; }, function () { errorLine(f.name, 'The file could not be opened.'); return null; }); })).then(function (list) {
      list = list.filter(Boolean); if (!list.length) return say('');
      if (!reader) {
        reader = new Worker('worker.js'); reader.onmessage = got;
        reader.onerror = function () { reader.terminate(); reader = null; reading = 0; say(''); errorLine('Problem', 'The STEP reader stopped, most likely because the file is too complex for this device. Try fewer parts at a time.'); };
      }
      reading++; reader.postMessage({ type: 'read', token: ++token, files: list }, list.map(function (f) { return f.data; }));
    });
  }
  function say(t) { $('reading').textContent = t; $('reading').hidden = !t; $('reading').className = t ? 'busy' : ''; }
  var added = 0;
  function got(e) {
    var m = e.data;
    if (m.type === 'file') {
      if (m.error) return errorLine(m.name, m.error);
      m.parts.forEach(function (p) {
        p.id = 'p' + st.next++; p.on = p.flat; p.grain = 'along';
        ['outer', 'holes'].forEach(function (k) { if (p[k]) p[k] = JSON.parse(JSON.stringify(p[k], function (q, v) { return typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v; })); });
        st.parts.push(p); added++;
      });
      return;
    }
    reading--; if (m.error) errorLine('Problem', m.error);
    if (reading) return;
    say('');
    if (st.guessed) { var on = st.parts.filter(used); if (on.length) { st.cut = on.every(function (p) { return p.t <= 10 && !tooBig(p.w, p.h); }) ? 'laser' : 'saw'; st.units = st.cut === 'laser' ? 'mm' : st.units; } }
    if (added) { added = 0; changed(); if (innerWidth > 900) return; $('cols').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
  }
  $('pick').onclick = function () { $('file').click(); };
  $('file').onchange = function () { take(this.files); this.value = ''; };
  document.querySelectorAll('[data-example]').forEach(function (b) { b.onclick = function () {
    b.disabled = true; $('errors').textContent = '';
    fetch(b.dataset.example).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (d) { st.parts = []; st.have = {}; st.guessed = true; take([new File([d], b.dataset.example)]); }).catch(function () { errorLine('Example', 'It did not load. Check the connection and try again.'); }).finally(function () { b.disabled = false; });
  }; });
  var depth = 0, hasFiles = function (e) { return e.dataTransfer && [].indexOf.call(e.dataTransfer.types, 'Files') >= 0; };
  addEventListener('dragenter', function (e) { if (hasFiles(e)) { depth++; $('over').hidden = false; } });
  addEventListener('dragleave', function (e) { if (hasFiles(e) && --depth <= 0) { depth = 0; $('over').hidden = true; } });
  addEventListener('dragover', function (e) { if (hasFiles(e)) e.preventDefault(); });
  addEventListener('drop', function (e) { if (!hasFiles(e)) return; e.preventDefault(); depth = 0; $('over').hidden = true; take(e.dataTransfer.files); });

  /* ---- parts ---- */
  var ring = function (p, flip) { return 'M' + p.map(function (q) { return q[0].toFixed(2) + ' ' + (flip - q[1]).toFixed(2); }).join('L') + 'Z'; };
  var shape = function (p) { return [p.outer].concat(p.holes).map(function (r) { return ring(r, p.h); }).join(''); };
  function light(id, on) { document.querySelectorAll('[data-part="' + id + '"]').forEach(function (e) { e.classList.toggle('on', on); }); }
  function partRow(p) {
    var number = st.parts.indexOf(p) + 1, pic = p.outer ? sv('svg', { viewBox: '0 0 ' + p.w + ' ' + p.h, 'aria-hidden': 'true' }, sv('path', { d: shape(p), 'fill-rule': 'evenodd' })) : sv('svg', {});
    var facts = p.outer ? size(p.w, p.h) + ', ' + len(p.t) + ' thick' : '', info = el('div', {}, [el('b', { textContent: p.name }), el('small', { textContent: facts })]);
    if (!p.flat && p.why) info.append(el('small', { className: 'warn', textContent: p.why }));
    else if (p.pocket && p.on) info.append(el('small', { textContent: 'Has pockets or bevels. Only its outline is laid out.' }));
    var li = el('li', { 'data-part': p.id, on: { mouseenter: function () { light(p.id, true); }, mouseleave: function () { light(p.id, false); } } }, [pic, info]);
    if (!p.on) { if (p.outer && p.w < 1e5) li.append(el('button', { type: 'button', textContent: 'Use it', 'aria-label': 'Use ' + p.name, on: { click: function () { p.on = true; if (!p.qty) p.qty = 1; changed(); } } })); return li; }
    var box = el('input', { value: p.qty, inputMode: 'numeric', 'aria-label': 'How many ' + p.name, on: { change: function () { var n = Math.round(+this.value); set(isFinite(n) && this.value.trim() ? n : p.qty); } } });
    var set = function (n) { p.qty = Math.max(0, Math.min(500, n)); if (!p.qty) { p.on = false; changed(); } else { box.value = p.qty; changed('qty'); } };
    li.append(el('div', { className: 'qty' }, [el('button', { type: 'button', textContent: '−', 'aria-label': 'One fewer ' + p.name, on: { click: function () { set(p.qty - 1); } } }), box, el('button', { type: 'button', textContent: '+', 'aria-label': 'One more ' + p.name, on: { click: function () { set(p.qty + 1); } } })]));
    if (grainOn()) li.append(el('select', { 'aria-label': 'Grain on ' + p.name, on: { change: function () { p.grain = this.value; changed('qty'); } } }, [['along', 'Grain along its length'], ['across', 'Grain across its width'], ['any', 'Grain either way']].map(function (o) { return el('option', { value: o[0], textContent: o[1], selected: o[0] === p.grain }); })));
    li.title = 'Part ' + number; return li;
  }
  var grainOn = function () { return st.grain && st.cut !== 'laser'; };
  function drawParts() {
    var on = st.parts.filter(used), off = st.parts.filter(function (p) { return !used(p); }), n = on.reduce(function (z, p) { return z + p.qty; }, 0);
    $('parts-title').textContent = many(n, 'part'); $('parts').replaceChildren.apply($('parts'), on.map(partRow));
    if (!on.length) $('parts').append(el('li', { style: 'display:block' }, [el('small', { textContent: 'None of these look like flat parts. Look under Left out, or add a part by hand.' })]));
    $('out-box').hidden = !off.length; $('out-title').textContent = 'Left out: ' + off.reduce(function (z, p) { return z + Math.max(1, p.qty); }, 0); $('out').replaceChildren.apply($('out'), off.map(partRow));
  }
  $('clear').onclick = function () { st.parts = []; st.have = {}; st.guessed = true; $('errors').textContent = ''; changed(); $('pick').focus(); };
  $('hand').onsubmit = function (e) {
    e.preventDefault(); var f = this, v = {}, bad = '';
    ['w', 'h', 't'].forEach(function (k) { v[k] = F.toMm(f[k].value, st.units); f[k].setAttribute('aria-invalid', String(!v[k])); if (!v[k] && !bad) bad = k; });
    if (bad) { $('hand-error').textContent = 'Enter a size such as 600, 23 3/4 or 4 ft.'; f[bad].focus(); return; }
    var q = Math.max(1, Math.min(500, Math.round(+f.qty.value) || 1)); $('hand-error').textContent = '';
    /* The length is the way the grain runs, even when it is the shorter side. */
    var flip = v.h > v.w, a = Math.max(v.w, v.h), b = Math.min(v.w, v.h);
    st.parts.push({ id: 'p' + st.next++, name: f.name.value.trim() || f.elements.name.value.trim() || 'Part ' + (st.parts.length + 1), file: '', w: a, h: b, t: v.t, outer: CutParts.rect(a, b), holes: [], area: a * b, flat: true, why: '', pocket: false, on: true, qty: q, grain: flip ? 'across' : 'along' });
    f.reset(); f.elements.name.focus(); changed();
  };

  /* ---- settings ---- */
  function press(box, v) { box.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === v)); }); }
  ['cut', 'ask'].forEach(function (k) { $(k).onclick = function (e) { var b = e.target.closest('button'); if (!b || st[k] === b.dataset.v) return; st[k] = b.dataset.v; if (k === 'cut') st.guessed = false; changed(); }; });
  function lengthBox(label, mm, put, more) {
    var i = el('input', { value: mm ? len(mm, true) : mm === 0 ? '0' : '', autocomplete: 'off', on: { change: function () { var v = i.value.trim() === '0' ? 0 : F.toMm(i.value, st.units); var ok = v != null && !isNaN(v) && (v || more && more.zero); i.setAttribute('aria-invalid', String(!ok)); if (ok) { i.value = v ? len(v, true) : '0'; put(v); } } } });
    return el('label', {}, [el('span', { textContent: label + ', ' + st.units }), i, more && more.note ? el('small', { textContent: more.note }) : null]);
  }
  function drawStock() {
    var box = $('stock'); box.textContent = '';
    if (st.ask === 'need') {
      var on = st.sizes[kind()];
      box.append(el('p', { className: 'dim', style: 'margin:0 0 10px', textContent: 'Pick the sizes you can buy. It tries each one and suggests the one that uses the least.' }));
      box.append(el('div', { className: 'chips' }, allSizes().map(function (s) { return el('button', { type: 'button', textContent: s.name, 'aria-pressed': String(on.indexOf(s.id) >= 0), on: { click: function () { var k = on.indexOf(s.id); if (k >= 0) { on.splice(k, 1); if (s.own) st.own[kind()] = st.own[kind()].filter(function (q) { return q.id !== s.id; }); } else on.push(s.id); changed(); } } }); })));
      var w = el('input', { autocomplete: 'off' }), h = el('input', { autocomplete: 'off' });
      box.append(el('form', { className: 'size own', on: { submit: function (e) { e.preventDefault(); var a = F.toMm(w.value, st.units), b = F.toMm(h.value, st.units); w.setAttribute('aria-invalid', String(!a)); h.setAttribute('aria-invalid', String(!b)); if (!a || !b) return; var id = 'o' + st.next++; st.own[kind()].push({ id: id, w: a, h: b }); on.push(id); changed(); } } }, [el('label', {}, [el('span', { textContent: 'Other length, ' + st.units }), w]), el('label', {}, [el('span', { textContent: 'Width' }), h]), el('button', { textContent: 'Add size' })]));
      return;
    }
    var gs = groups();
    box.append(el('p', { className: 'dim', style: 'margin:0', textContent: 'List your sheets and offcuts.' + (grainOn() ? ' Length is the way the grain runs.' : '') }));
    gs.forEach(function (g) {
      var rows = st.have[g.id] || (st.have[g.id] = [st.cut === 'laser' ? { w: 300, h: 300, qty: 1 } : { w: 2438.4, h: 1219.2, qty: 1 }]);
      box.append(el('h3', { textContent: 'In ' + thick(g.t) + ' thickness' }));
      rows.forEach(function (r, i) {
        var q = el('input', { value: r.qty, inputMode: 'numeric', on: { change: function () { r.qty = Math.max(0, Math.min(99, Math.round(+q.value) || 0)); q.value = r.qty; changed('qty'); } } });
        box.append(el('div', { className: 'size' }, [lengthBox('Length', r.w, function (v) { r.w = v; changed('qty'); }), lengthBox('Width', r.h, function (v) { r.h = v; changed('qty'); }), el('label', {}, [el('span', { textContent: 'Count' }), q]), el('button', { type: 'button', className: 'x', textContent: '×', 'aria-label': 'Remove this piece', on: { click: function () { rows.splice(i, 1); changed(); } } })]));
      });
      box.append(el('div', { className: 'chips small' }, [el('button', { type: 'button', textContent: 'Add a piece', on: { click: function () { rows.push(rows.length ? Object.assign({}, rows[rows.length - 1], { qty: 1 }) : { w: 600, h: 300, qty: 1 }); changed(); } } })].concat(picked().slice(0, 3).map(function (s) { return el('button', { type: 'button', textContent: '+ ' + s.name, on: { click: function () { rows.push({ w: s.w, h: s.h, qty: 1 }); changed(); } } }); }))));
    });
  }
  function tick(label, k, note) { return el('label', { className: 'tick wide' }, [el('input', { type: 'checkbox', checked: st[k], on: { change: function () { st[k] = this.checked; changed(); } } }), el('span', {}, [label, note ? el('small', { textContent: note }) : null])]); }
  function drawSettings() {
    var c = st.cut, re = function () { changed('qty'); };
    $('settings').replaceChildren.apply($('settings'), [
      el('label', {}, [el('span', { textContent: 'Units' }), el('select', { on: { change: function () { st.units = this.value; changed(); } } }, [['in', 'Inches'], ['mm', 'Millimetres']].map(function (o) { return el('option', { value: o[0], textContent: o[1], selected: o[0] === st.units }); }))]),
      lengthBox(c === 'saw' ? 'Blade width' : 'Space between parts', st.gap[c], function (v) { st.gap[c] = Math.min(v, 50); re(); }, { zero: c === 'saw' }),
      lengthBox('Unusable edge', st.margin[c], function (v) { st.margin[c] = Math.min(v, 200); re(); }, { zero: true, note: 'Kept clear all the way round.' }),
      c === 'laser' ? lengthBox('Kerf to allow for', st.kerf, function (v) { st.kerf = Math.min(v, 2); save(); }, { zero: true, note: 'Only changes the files. Leave 0 if your laser software does it.' + (sheetNow.kerf ? ' You measured ' + sheetNow.kerf + ' mm on ' + sheetNow.name + '.' : '') }) : null,
      c === 'laser' ? lengthBox('Bed length', st.bedW, function (v) { st.bedW = v; changed(); }) : null, c === 'laser' ? lengthBox('Bed width', st.bedH, function (v) { st.bedH = v; changed(); }) : null,
      c !== 'laser' ? tick('Keep the grain in line', 'grain', 'Sheet grain runs along the sheet’s length. Untick for MDF or painted parts.') : null,
      c !== 'saw' ? tick('Try odd angles too', 'fine', 'Slower. Worth it for triangles and slanted parts.') : null].filter(Boolean));
    $('more').querySelector('summary').textContent = c === 'saw' ? 'Blade, units and grain' : c === 'laser' ? 'Gaps, kerf, bed and units' : 'Gaps, units and grain';
    $('cut-note').textContent = (c === 'saw' ? 'Every cut runs straight from edge to edge.' : c === 'laser' ? 'Parts are nested by their real outline, on sheets that fit a ' + size(st.bedW, st.bedH) + ' bed.' : 'Parts are nested by their real outline, ' + len(st.gap.router) + ' apart for the bit.') + (st.guessed ? ' I picked this from the size of your parts.' : '');
  }

  /* ---- searching ---- */
  var pool = [], run = 0, left = 0, res = {}, phase = 0, timer = 0, secs = 0, choice = {}, more = false;
  var cmp = function (a, b) { for (var z = 0; z < a.length; z++) if (Math.abs(a[z] - b[z]) > 1) return a[z] - b[z]; return 0; };
  function problem(g, parts, grain) {
    return { mode: st.cut === 'saw' ? 'saw' : 'shape', gap: st.gap[st.cut], margin: st.margin[st.cut], fine: st.fine, parts: (parts || g.parts).map(function (p) { return { id: p.id, w: p.w, h: p.h, outer: p.outer, holes: p.holes, area: p.area, qty: p.qty, grain: grain || (grainOn() ? p.grain : 'any') }; }) };
  }
  var stock = function (s, q) { return { id: s.id, w: s.w, h: s.h, qty: q }; };
  function workers() {
    var n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
    while (pool.length < n) { var w = new Worker('worker.js'); w.onmessage = heard; w.onerror = function () { left = 0; status('The search stopped with an error. Change something or press Keep looking to start it again.'); }; pool.push(w); }
    return pool;
  }
  function start(tasks, ms) {
    left = pool.length; secs = ms / 1000;
    pool.forEach(function (w, i) { w.postMessage({ type: 'solve', token: run, groups: tasks, ms: ms, seed: i + 1 + run * 5 }); });
  }
  var plan = [];
  function solve(again) {
    run++; phase = 1; more = !!again; if (!again) res = {};
    plan = groups(); workers(); pool.forEach(function (w) { w.postMessage({ type: 'stop' }); });
    var tasks = plan.map(function (g) {
      res[g.id] = res[g.id] || { opts: {} };
      var o = st.ask === 'need' ? picked().map(function (s) { return { id: s.id, stock: [stock(s, null)] }; }).concat(picked().length > 1 ? [{ id: 'mix', stock: picked().map(function (s) { return stock(s, null); }) }] : []) : [{ id: 'have', stock: (st.have[g.id] || []).map(function (r, i) { return { id: 'h' + i, w: r.w, h: r.h, qty: r.qty }; }).filter(function (r) { return r.qty > 0; }) }].filter(function (q) { return q.stock.length; });
      if (again) { var c = chosen(g); o = o.filter(function (q) { return !c || q.id === c; }); }
      return { id: g.id, pb: problem(g), options: o };
    }).filter(function (t) { return t.options.length; });
    if (!tasks.length) { phase = 0; draw(); return; }
    var n = tasks.reduce(function (z, t) { return z + t.options.length; }, 0);
    start(tasks, (st.cut === 'saw' ? Math.min(6000, 1500 + 500 * n) : Math.min(30000, 6000 + 3000 * n)) * (again ? 2 : 1)); draw();
  }
  function heard(e) {
    var m = e.data; if (m.token !== run) return;
    if (m.type === 'better') {
      var k = m.g.split('|'), r = res[k[0]]; if (!r) return;
      var to = k[1] ? (r[k[1]] = r[k[1]] || {}) : r.opts, o = to[m.o];
      if (!o || cmp(m.score, o.score) < 0) { to[m.o] = { best: m.best, score: m.score, proven: m.proven || !!(o && o.proven) }; soon(); } else if (m.proven && !o.proven) { o.proven = true; soon(); }
    } else if (m.type === 'bad') console.error('A layout failed its own check and was not shown.', m);
    else if (m.type === 'smaller') { var mx = res[m.g].opts.mix; if (m.best && (!mx || m.best.area < mx.best.area - 1)) res[m.g].opts.mix = { best: m.best, score: [0, m.best.area, m.best.sheets.length, 0, 0] }; if (!--left) finish(); }
    else if (m.type === 'solved' && !--left) { if (phase === 1) second(); else finish(); }
  }
  /* Once the main search is over: would a smaller last sheet do, does the grain cost a sheet, and what is missing? */
  function second() {
    phase = 2; var tasks = [], jobs = [];
    plan.forEach(function (g) {
      var r = res[g.id], c = top(g), b = c && r.opts[c] && r.opts[c].best; if (!b) return;
      var miss = Object.keys(b.missing);
      if (st.ask === 'need' && !miss.length) {
        if (picked().length > 1) jobs.push({ type: 'smaller', token: run, g: g.id, best: (r.opts.mix && !r.opts.mix.score[0] ? r.opts.mix : r.opts[c]).best, pb: problem(g), sizes: picked().map(function (s) { return stock(s, 1); }) });
        if (grainOn() && b.sheets.length > 1 && c !== 'mix') tasks.push({ id: g.id + '|hint', pb: problem(g, null, 'any'), options: [{ id: c, stock: [stock(picked().filter(function (s) { return s.id === c; })[0], null)] }] });
      } else if (st.ask === 'have' && miss.length) tasks.push({ id: g.id + '|extra', pb: problem(g, g.parts.filter(function (p) { return b.missing[p.id]; }).map(function (p) { return Object.assign({}, p, { qty: b.missing[p.id] }); })), options: picked().map(function (s) { return { id: s.id, stock: [stock(s, null)] }; }) });
    });
    tasks = tasks.filter(function (t) { return t.options.length; });
    if (!tasks.length && !jobs.length) return finish();
    if (tasks.length) start(tasks, st.cut === 'saw' ? 1500 : 5000); else left = 0;
    jobs.forEach(function (j, i) { left++; pool[i % pool.length].postMessage(j); });
  }
  function finish() { phase = 0; draw(); save(); }
  /* The size that uses the least. One with parts left over never beats one without. */
  function rank(a, b) { var x = a.score, y = b.score; if (Math.abs(x[0] - y[0]) > 1) return x[0] - y[0]; /* Near enough the same material: take fewer sheets. */ return Math.abs(x[1] - y[1]) > 0.025 * Math.max(x[1], y[1]) ? x[1] - y[1] : x[2] - y[2] || x[1] - y[1]; }
  function top(g) { var o = res[g.id].opts, b = null; Object.keys(o).forEach(function (k) { if (k === 'mix' && !mixed(o[k].best)) return; if (!b || rank(o[k], o[b]) < 0 || (b === 'mix' && !rank(o[k], o[b]))) b = k; }); return b; }
  function mixed(b) { return b.sheets.some(function (s) { return s.stock !== b.sheets[0].stock; }); }
  function chosen(g) { var r = res[g.id], c = choice[g.id]; return c && r.opts[c] ? c : top(g); }

  /* ---- answers ---- */
  var drawSoon = 0;
  function soon() { if (!drawSoon) drawSoon = setTimeout(function () { drawSoon = 0; draw(); }, 120); }
  var nameOf = function (id) { var s = allSizes().filter(function (q) { return q.id === id; })[0]; return s ? s.name : ''; };
  function tally(best) { var n = {}; best.sheets.forEach(function (s) { n[s.stock] = (n[s.stock] || 0) + 1; }); return Object.keys(n).sort(function (a, b) { return n[b] - n[a]; }).map(function (k) { return n[k] + (/board/.test(nameOf(k)) ? ' × ' : n[k] === 1 ? ' sheet of ' : ' sheets of ') + nameOf(k); }).join(' and '); }
  function status(t) { var s = document.querySelector('#acts [role=status]'); if (s) s.textContent = t; }
  function partById(id) { return st.parts.filter(function (p) { return p.id === id; })[0]; }
  function missingText(b) { return Object.keys(b.missing).map(function (id) { var p = partById(id); return (b.missing[id] > 1 ? b.missing[id] + ' × ' : '') + p.name + ' (' + size(p.w, p.h) + ')'; }).join(', '); }
  function label(g) { var n = g.parts.reduce(function (z, p) { return z + p.qty; }, 0); return thick(g.t) + ' thick, ' + many(n, 'part'); }
  function thick(t) { return F.show(t, 'mm') + (st.units === 'in' ? ' (' + len(t) + ')' : ''); }
  function answer(g) {
    var r = res[g.id], c = chosen(g), o = c && r.opts[c], b = o && o.best, out = { c: c, b: b, title: [], bad: false, say: [], flags: [] };
    if (!b) {
      var none = st.ask === 'need' ? !picked().length : !(st.have[g.id] || []).some(function (q) { return q.qty > 0; });
      out.title = [none ? (st.ask === 'need' ? 'Pick a size to buy' : 'Add a piece you have') : phase ? 'Working it out…' : 'No layout yet']; return out;
    }
    var total = g.parts.reduce(function (z, p) { return z + p.qty; }, 0), miss = Object.keys(b.missing).reduce(function (z, k) { return z + b.missing[k]; }, 0), nb = b.sheets.length, w = b.area ? b.used / b.area : 0, big = null;
    b.sheets.forEach(function (s) { if (s.left && (!big || s.left.w * s.left.h > big.w * big.h)) big = s.left; });
    if (st.ask === 'need') {
      if (miss) { out.bad = true; out.title = ['No size here is big enough']; out.say = ['These do not fit: ' + missingText(b) + '. Add a bigger size' + (grainOn() ? ', or let the grain run either way on those parts.' : '.')]; }
      else out.title = ['Get ', el('em', { textContent: tally(b) })];
    } else if (!miss) out.title = ['It all fits', el('em', { textContent: nb === 1 ? ' on one piece' : ' on ' + nb + ' pieces' })];
    else { out.bad = true; out.title = [el('em', { textContent: miss + ' of ' + total }), (miss === 1 ? ' does' : ' do') + ' not fit']; out.say = ['Still without a place: ' + missingText(b) + '.'];
      var x = r.extra, k = x && Object.keys(x).filter(function (i) { return !x[i].score[0]; }).sort(function (p, q) { return rank(x[p], x[q]); })[0]; if (k) out.say.push(el('b', { textContent: ' Getting ' + tally(x[k].best) + ' would cover the rest.' })); }
    if (!miss) {
      out.say = [Math.round(w * 100) + '% of it becomes parts.' + (big && big.w * big.h > 0.02 * b.area && Math.min(big.w, big.h) > 20 ? ' The biggest piece left over is ' + size(Math.max(big.w, big.h), Math.min(big.w, big.h)) + '.' : '')];
      if (o.proven && st.ask === 'need') out.say.push(el('b', { textContent: nb === 1 ? ' One sheet is the fewest possible.' : ' ' + nb + ' is the fewest possible in this size.' }));
      var h = r.hint && r.hint[c]; if (h && !h.score[0] && h.best.sheets.length < nb) out.say.push(' Letting the grain run either way would bring it down to ' + h.best.sheets.length + '.');
    }
    if (st.cut === 'laser') {
      var wide = b.sheets.filter(function (s) { return tooBig(s.w, s.h); })[0]; if (wide) out.flags.push('A ' + size(wide.w, wide.h) + ' sheet is bigger than your ' + size(st.bedW, st.bedH) + ' bed. Cut it down first, or enter the size that goes in.');
      var deep = g.parts.filter(function (p) { return p.pocket; }); if (deep.length) out.flags.push(deep.map(function (p) { return p.name; }).join(', ') + (deep.length === 1 ? ' has' : ' have') + ' pockets or bevels that a cut straight through cannot make.');
    }
    return out;
  }
  var cards = {};
  function draw() {
    var box = $('answers'), gs = plan.filter(function (g) { return res[g.id]; }), keep = {};
    if (!$('acts')) box.append(el('div', { id: 'acts', className: 'acts' }, [el('button', { type: 'button', textContent: 'Keep looking', on: { click: function () { solve(true); } } }), el('button', { type: 'button', textContent: 'Copy the list', on: { click: copy } }), el('button', { type: 'button', textContent: 'Print', on: { click: function () { document.querySelectorAll('details.cuts').forEach(function (d) { d.open = true; }); print(); } } }), el('span', { role: 'status' })]));
    $('acts').hidden = !gs.length; $('acts').firstChild.disabled = !!phase;
    var s = $('acts').lastChild, t = phase ? 'Looking for a tighter layout…' : more ? 'Looked again. This is the best so far.' : ''; if (s.textContent !== t) s.textContent = t; s.className = phase ? 'busy' : '';
    gs.forEach(function (g) {
      keep[g.id] = 1; var c = cards[g.id], a = answer(g), r = res[g.id];
      if (!c) { c = cards[g.id] = { root: el('section', { className: 'card' }), head: el('header'), opts: el('div', { className: 'options' }), sheets: el('div', { className: 'sheets' }), figs: [] }; c.root.append(c.head, c.opts, c.sheets); }
      box.append(c.root);
      c.head.replaceChildren(el('span', { className: 'of', textContent: label(g) }), el('h2', { className: a.bad ? 'bad' : '' }, a.title));
      if (a.say.length) c.head.append(el('p', { className: 'say' }, a.say));
      a.flags.forEach(function (f) { c.head.append(el('p', { className: 'flag', textContent: f })); });
      var t1 = top(g), ids = st.ask === 'need' ? Object.keys(r.opts).filter(function (k) { return k !== 'mix' || k === t1 || k === a.c; }) : [];
      c.opts.hidden = ids.length < 2; var hold = c.opts.contains(document.activeElement) && document.activeElement.dataset.o;
      c.opts.replaceChildren.apply(c.opts, ids.sort(function (p, q) { return rank(r.opts[p], r.opts[q]); }).map(function (id) {
        var b = r.opts[id].best, m = Object.keys(b.missing).length;
        return el('button', { type: 'button', 'data-o': id, 'aria-pressed': String(id === a.c), on: { click: function () { choice[g.id] = id; draw(); } } }, [id === 'mix' ? 'A mix of sizes' : nameOf(id), el('span', { textContent: m ? 'Too small for some parts' : many(b.sheets.length, /board/.test(nameOf(id)) ? 'board' : 'sheet') + ', ' + Math.round(100 * b.used / b.area) + '% used' })]);
      })); if (hold) { var back = c.opts.querySelector('[data-o="' + hold + '"]'); if (back) back.focus(); }
      var list = a.b ? a.b.sheets : []; c.sheets.className = 'sheets' + (list.length > 1 ? ' many' : '');
      while (c.figs.length > list.length) c.figs.pop().root.remove();
      list.forEach(function (sh, i) { if (!c.figs[i]) { c.figs[i] = figure(); c.sheets.append(c.figs[i].root); } paint(c.figs[i], sh, i, list.length, g); });
    });
    Object.keys(cards).forEach(function (k) { if (!keep[k]) { cards[k].root.remove(); delete cards[k]; } });
    bar(gs);
  }
  function figure() {
    var f = { svg: sv('svg', { role: 'img' }), cap: el('figcaption'), steps: el('details', { className: 'cuts' }), items: {} };
    f.root = el('figure', {}, [f.svg, f.cap, f.steps]); f.steps.addEventListener('toggle', function () { f.lines.style.display = f.steps.open ? '' : 'none'; }); return f;
  }
  function paint(f, sh, i, n, g) {
    var key = [sh.w, sh.h, grainOn(), st.cut].join(), W = sh.w, H = sh.h;
    f.sheet = sh;
    if (f.key !== key) {
      f.key = key; f.svg.textContent = ''; f.items = {}; f.svg.classList.remove('move'); f.svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      f.svg.append(sv('rect', { class: 'board', width: W, height: H }));
      if (grainOn()) for (var y = 1; y < 9; y++) f.svg.append(sv('line', { class: 'grain', x1: 0, x2: W, y1: H * y / 9, y2: H * y / 9 }));
      f.spare = sv('g', { class: 'spare' }); f.pieces = sv('g'); f.tags = sv('g'); f.lines = sv('g', { class: 'cutline' }); f.lines.style.display = f.steps.open ? '' : 'none'; f.svg.append(f.spare, f.pieces, f.tags, f.lines);
    } else f.svg.classList.add('move');
    var width = f.svg.clientWidth || 600, u = Math.max(W / width, H / (innerHeight * 0.76)), count = {}, seen = {}, names = {};
    f.svg.setAttribute('aria-label', 'Sheet ' + (i + 1) + ', ' + size(W, H) + ', holding ' + many(sh.items.length, 'part'));
    sh.items.forEach(function (it) {
      var p = partById(it.part), k, e, b, no = st.parts.indexOf(p) + 1; if (!p) return;
      count[it.part] = (count[it.part] || 0) + 1; k = it.part + '#' + count[it.part]; seen[k] = 1; names[p.name] = (names[p.name] || 0) + 1;
      e = f.items[k];
      if (!e) {
        e = f.items[k] = { g: sv('g', { class: 'piece', 'data-part': it.part }, [sv('path', { d: [p.outer].concat(p.holes).map(function (r) { return ring(r, 0); }).join(''), 'fill-rule': 'evenodd' })]), t: sv('g', { class: 'tag', 'data-part': it.part }) };
        if (st.cut === 'saw' && p.area < p.w * p.h * 0.995) e.g.append(sv('path', { class: 'blank', d: ring(CutParts.rect(p.w, p.h), 0) }));
        e.g.append(sv('title', {}, p.name + ', ' + size(p.w, p.h)));
        e.g.addEventListener('mouseenter', function () { light(it.part, true); }); e.g.addEventListener('mouseleave', function () { light(it.part, false); });
        f.pieces.append(e.g); f.tags.append(e.t);
      }
      b = CutParts.box(Nest.turn(p.outer, it.a));
      e.g.style.transform = 'translate(' + (it.x - b[0]) + 'px,' + (H - it.y + b[1]) + 'px) rotate(' + -it.a + 'deg)';
      e.t.style.transform = 'translate(' + (it.x + it.w / 2) + 'px,' + (H - it.y - it.h / 2) + 'px)';
      /* A name if there is room, turned on end if that helps, otherwise the part's number. */
      var fs = 14 * u, tall = it.h > it.w * 1.3, L = (tall ? it.h : it.w) * 0.92, D = tall ? it.w : it.h, wide = p.name.length * fs * 0.53, dims = size(p.w, p.h);
      var solid = p.area > p.w * p.h * 0.8, rows = solid && wide < L && D > fs * 1.3 ? [p.name] : D > fs * 1.1 && L > fs * 1.2 && solid ? [String(no)] : [];
      if (rows[0] === p.name && D > fs * 2.8 && dims.length * fs * 0.5 < L) rows.push(dims);
      e.t.replaceChildren.apply(e.t, rows.map(function (s, j) { return sv('text', { class: j ? 's' : '', 'font-size': j ? fs * 0.93 : fs, y: (j - (rows.length - 1) / 2) * fs * 1.25, transform: tall ? 'rotate(-90)' : '' }, s); }));
    });
    Object.keys(f.items).forEach(function (k) { if (!seen[k]) { f.items[k].g.remove(); f.items[k].t.remove(); delete f.items[k]; } });
    f.spare.textContent = ''; var q = sh.left;
    if (q && q.w * q.h > 0.03 * W * H && Math.min(q.w, q.h) > 30 * u) {
      var txt = 'Left over ' + size(q.w, q.h), up = q.h > q.w * 1.3, room = (up ? q.h : q.w) * 0.94; if (txt.length * 7 * u > room) txt = size(q.w, q.h);
      f.spare.append(sv('rect', { x: q.x, y: H - q.y - q.h, width: q.w, height: q.h })); if (txt.length * 7 * u < room) f.spare.append(sv('text', { 'font-size': 14 * u, transform: 'translate(' + (q.x + q.w / 2) + ' ' + (H - q.y - q.h / 2) + ')' + (up ? ' rotate(-90)' : '') }, txt));
    }
    var cap = (n > 1 ? 'Sheet ' + (i + 1) + ' of ' + n + ', ' : '') + size(W, H) + ', ' + Math.round(100 * sh.used / (W * H)) + '% used', file = F.show(g.t, 'mm', true) + 'mm' + '-sheet-' + (i + 1);
    f.cap.replaceChildren(el('span', { textContent: cap }));
    if (st.cut !== 'saw') f.cap.append(el('span', { className: 'btns' }, [['svg', 'image/svg+xml'], ['dxf', 'application/dxf']].map(function (t) { return el('button', { type: 'button', textContent: 'Download ' + t[0].toUpperCase(), on: { click: function () { give(F[t[0]](f.sheet, byId(), st.cut === 'laser' ? st.kerf : 0), file + '.' + t[0], t[1]); } } }); })));
    f.steps.hidden = st.cut !== 'saw' || !sh.cuts || !sh.cuts.length; f.lines.textContent = '';
    if (!f.steps.hidden) {
      f.steps.replaceChildren(el('summary', { textContent: 'Cut order, ' + many(sh.cuts.length, 'cut') }), el('ol', { className: 'steps' }, sh.cuts.map(function (c) {
        var p = partById(sh.items[c.item].part); return el('li', {}, [el('b', { textContent: (c.dir === 'x' ? 'Crosscut' : 'Rip') + ' at ' + len(c.off) }), ' on the ' + size(c.piece[0], c.piece[1]) + ' piece, for ' + p.name]);
      })), el('p', { className: 'dim', textContent: 'Every size is the part you keep, so put the blade on the waste side. Crosscut means across the sheet’s length.' + (st.margin.saw ? ' Trim ' + len(st.margin.saw) + ' off every edge first.' : '') }));
      sh.cuts.forEach(function (c, j) {
        var x = c.dir === 'x', k = st.gap.saw / 2, r = 9 * u, a = x ? [c.at + k, H - c.from, c.at + k, H - c.to] : [c.from, H - c.at - k, c.to, H - c.at - k], m = [x ? a[0] : a[0] + (a[2] - a[0]) * 0.5, x ? a[1] + (a[3] - a[1]) * 0.5 : a[1]];
        f.lines.append(sv('line', { x1: a[0], y1: a[1], x2: a[2], y2: a[3] }), sv('circle', { cx: m[0], cy: m[1], r: r }), sv('text', { x: m[0], y: m[1], 'font-size': 11.5 * u }, String(j + 1)));
      });
    }
  }
  function byId() { var o = {}; st.parts.forEach(function (p) { o[p.id] = p; }); return o; }
  function give(text, name, type) { var u = URL.createObjectURL(new Blob([text], { type: type })), a = el('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 10000); }
  function copy() {
    var t = plan.map(function (g) {
      var a = answer(g), b = a.b; if (!b) return '';
      return [label(g), st.ask === 'need' ? (a.bad ? a.say[0] : 'Get ' + tally(b)) : a.title.map(function (x) { return x.textContent || x; }).join('')].concat(g.parts.map(function (p) { return '  ' + p.qty + ' × ' + p.name + ', ' + size(p.w, p.h); })).join('\n');
    }).join('\n\n');
    var b = $('acts').children[1], done = function (w) { b.textContent = w; setTimeout(function () { b.textContent = 'Copy the list'; }, 1800); };
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { done('Copied'); }, function () { give(t, 'cut-list.txt', 'text/plain'); done('Saved as a file'); });
  }
  /* On a phone the answer is a long way below the settings, so a short form of it stays at the bottom edge. */
  function bar(gs) {
    var b = $('bar'); if (!b) { b = el('a', { id: 'bar', href: '#answers', on: { click: function (e) { e.preventDefault(); $('answers').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } } }); document.body.append(b); new IntersectionObserver(function (es) { b.classList.toggle('away', es[0].isIntersecting); }, { rootMargin: '0px 0px -25% 0px' }).observe($('answers')); }
    b.hidden = !gs.length; b.textContent = ''; gs.slice(0, 3).forEach(function (g) { var a = answer(g); b.append(el('span', {}, [F.show(g.t, 'mm') + ': ', el('b', {}, a.title.map(function (x) { return x.textContent || x; }).join('').replace(/^Get /, ''))])); }); b.append(el('i', { textContent: gs.length > 3 ? 'and ' + (gs.length - 3) + ' more ↓' : '↓', 'aria-hidden': 'true' }));
  }

  /* what === 'qty' leaves the forms alone, so the box being typed in keeps its place. */
  function changed(what) {
    var any = st.parts.length > 0; $('cols').hidden = !any;
    if (!any) { run++; pool.forEach(function (w) { w.postMessage({ type: 'stop' }); }); plan = []; res = {}; phase = 0; draw(); save(); return; }
    if (what !== 'qty') {
      var a = document.activeElement, where = a && a.closest && a.closest('#stock, #settings'), nth = where ? [].indexOf.call(where.querySelectorAll('button, input, select'), a) : -1;
      press($('cut'), st.cut); press($('ask'), st.ask); drawParts(); drawStock(); drawSettings(); choice = {};
      if (nth >= 0) { var again = where.querySelectorAll('button, input, select')[nth]; if (again) again.focus(); }
    } else { var n = st.parts.filter(used).reduce(function (z, p) { return z + p.qty; }, 0); $('parts-title').textContent = many(n, 'part'); }
    save(); clearTimeout(timer); timer = setTimeout(solve, 200);
  }
  var width = innerWidth, rt; addEventListener('resize', function () { if (innerWidth === width) return; width = innerWidth; clearTimeout(rt); rt = setTimeout(draw, 150); });
  changed();
})();

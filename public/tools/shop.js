/* My shop: the values Josh measured himself, and which tool fields they fill in.
   This file is only the data rules, with no page code, so `node checks.js` can test it.

   data = { sheets: [{id, name, t, kerf, p, v, passes, note}], bends: [{id, name, t, r, k}],
            bench: {key: number}, active: {sheet: id, bend: id} } */
(function (root) {
  'use strict';
  /* key: [label, unit, smallest allowed, largest allowed] */
  var SHEET = { t: ['Thickness, measured', 'mm', 0.1, 50], kerf: ['Kerf, measured', 'mm', 0.005, 2], p: ['Cut power', '%', 1, 100], v: ['Cut speed', 'mm/s', 0.1, 1000], passes: ['Passes', '', 1, 50] };
  var BEND = { t: ['Thickness', 'mm', 0.1, 50], r: ['Inside radius', 'mm', 0, 500], k: ['K-factor', '', 0.01, 0.5] };
  var BENCH = [
    ['Saw', [['sawMm', 'Saw kerf', 'mm', 0.1, 20], ['sawIn', 'Same kerf in inches', 'in', 0.005, 1]]],
    ['Laser', [['bedW', 'Bed width', 'mm', 50, 3000], ['bedH', 'Bed height', 'mm', 50, 3000], ['laserMax', 'Top speed', 'mm/s', 1, 5000]]],
    ['Workshop air', [['rhLo', 'Driest humidity', '% RH', 1, 99], ['rhHi', 'Dampest humidity', '% RH', 1, 99], ['temp', 'Temperature', '°C', -20, 60]]],
    ['3D printer', [['spool', 'Spool price', '', 0.01, 10000], ['spoolG', 'Spool weight', 'g', 1, 50000], ['watts', 'Average draw', 'W', 1, 5000], ['kwh', 'Electricity price', 'per kWh', 0.001, 100]]],
    ['Machining', [['spindle', 'Spindle top speed', 'rpm', 1, 200000]]],
    ['Gambit', [['sq', 'Square size', 'mm', 5, 200], ['gv', 'Top speed', 'mm/s', 1, 5000], ['ga', 'Acceleration', 'mm/s²', 1, 100000], ['spm', 'Steps per mm', '', 0.1, 10000]]]
  ];
  /* Which tool fields each stored value fills in. */
  var FILLS = {
    sheet: { t: ['kerf.t', 'coupon.t', 'box.t', 'hinge.t'], kerf: ['box.kerf', 'hinge.kerf'], p: ['engrave.p1'], v: ['engrave.v1'] },
    bend: { t: ['bend.t'], r: ['bend.r'], k: ['bend.k'] },
    bench: { sawMm: ['sheet.kerf'], sawIn: ['cutlist.kerf'], rhLo: ['wood.lo', 'table.lo'], rhHi: ['wood.hi', 'table.hi'], temp: ['wood.temp'], spool: ['print.spool'], spoolG: ['print.kg'], watts: ['print.watts'], kwh: ['print.rate'], spindle: ['feeds.max'], sq: ['gambit.sq'], gv: ['gambit.v'], ga: ['gambit.a'], spm: ['gambit.spm'] }
  };
  /* Fields whose built-in example is a guess until it is measured. */
  var GUESSES = ['box.kerf', 'hinge.kerf', 'bend.k', 'gambit.sq', 'gambit.v', 'gambit.a', 'gambit.spm', 'flap.ma', 'battery.sleep', 'battery.act', 'battery.sec'];

  var number = function (x, lo, hi) {
    if (typeof x === 'string') x = x.trim() === '' ? NaN : Number(x);
    return typeof x === 'number' && isFinite(x) && x >= lo && x <= hi ? x : null;
  };
  var text = function (x, max) { return typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, max) : ''; };
  function row(input, spec) {
    var out = { id: text(input.id, 24).replace(/[^\w-]/g, ''), name: text(input.name, 60) }, k, n;
    for (k in spec) { n = number(input[k], spec[k][2], spec[k][3]); if (n !== null) out[k] = n; }
    if (spec === SHEET && text(input.note, 200)) out.note = text(input.note, 200);
    return out;
  }
  /* What is wrong with a row the user typed, or '' if it can be saved. */
  function problem(input, kind) {
    var spec = kind === 'bend' ? BEND : SHEET, k;
    if (!text(input.name, 60)) return 'Give it a name you will recognise, such as Baltic birch 3 mm.';
    for (k in spec) {
      if (String(input[k] == null ? '' : input[k]).trim() === '') continue;
      if (number(input[k], spec[k][2], spec[k][3]) === null) return spec[k][0] + ' should be between ' + spec[k][2] + ' and ' + spec[k][3] + (spec[k][1] ? ' ' + spec[k][1] : '') + '.';
    }
    if (kind === 'bend' && number(input.k, 0.01, 0.5) === null) return 'Enter the K-factor. The Bend test tool works it out.';
    if (kind === 'sheet' && number(input.t, 0.1, 50) === null) return 'Enter the measured thickness.';
    return '';
  }
  /* Accepts anything and returns only what is valid, so a damaged or edited backup cannot break the page. */
  function clean(d) {
    d = d && typeof d === 'object' ? d : {};
    var out = { sheets: [], bends: [], bench: {}, active: { sheet: '', bend: '' } }, seen = {};
    var rows = function (list, spec, into, need) {
      (Array.isArray(list) ? list : []).slice(0, 200).forEach(function (r) {
        if (!r || typeof r !== 'object') return;
        var c = row(r, spec);
        if (!c.id || !c.name || seen[c.id] || c[need] == null) return;
        seen[c.id] = 1; into.push(c);
      });
    };
    rows(d.sheets, SHEET, out.sheets, 't'); rows(d.bends, BEND, out.bends, 'k');
    BENCH.forEach(function (g) { g[1].forEach(function (f) { var n = d.bench && number(d.bench[f[0]], f[3], f[4]); if (n != null && n !== false) out.bench[f[0]] = n; }); });
    var act = d.active || {};
    if (out.sheets.some(function (r) { return r.id === act.sheet; })) out.active.sheet = act.sheet;
    if (out.bends.some(function (r) { return r.id === act.bend; })) out.active.bend = act.bend;
    return out;
  }
  /* The tool fields that the stored values fill in, as {'box.kerf': 0.12, ...}. */
  function fills(d) {
    var out = {}, put = function (values, map) { for (var k in map) if (values && values[k] != null) map[k].forEach(function (f) { out[f] = values[k]; }); };
    var pick = function (list, id) { return list.filter(function (r) { return r.id === id; })[0]; };
    put(pick(d.sheets, d.active.sheet), FILLS.sheet); put(pick(d.bends, d.active.bend), FILLS.bend); put(d.bench, FILLS.bench);
    return out;
  }
  /* A backup is plain text, so it can be pasted into a note or a message. Returns null if it is not one. */
  var toBackup = function (d) { return JSON.stringify({ toolbox: 1, shop: d }); };
  function fromBackup(s) {
    try { var o = JSON.parse(String(s).trim()); return o && o.toolbox === 1 && o.shop ? clean(o.shop) : null; } catch (e) { return null; }
  }
  var api = { SHEET: SHEET, BEND: BEND, BENCH: BENCH, FILLS: FILLS, GUESSES: GUESSES, clean: clean, row: row, problem: problem, fills: fills, toBackup: toBackup, fromBackup: fromBackup };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Shop = api;
})(typeof window !== 'undefined' ? window : this);

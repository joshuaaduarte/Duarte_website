/* Runs the slow work away from the page: reading STEP files and searching for layouts. */
var occt = null;
function need(list) { importScripts.apply(null, list); }

function read(m) {
  if (!self.CutParts) need(['lib/clipper.js', 'parts.js']);
  if (!self.occtimportjs) need(['lib/occt-import-js.js']);
  occt = occt || occtimportjs({ locateFile: function (f) { return 'lib/' + f; }, print: function () {}, printErr: function () {} });
  return occt.then(function (o) {
    m.files.forEach(function (f) {
      var out = { type: 'file', token: m.token, name: f.name, parts: [], error: '' };
      try {
        var bytes = new Uint8Array(f.data), head = String.fromCharCode.apply(null, bytes.subarray(0, 400));
        if (head.indexOf('ISO-10303-21') < 0) out.error = /solid|facet/.test(head) || /\.(stl|3mf|obj)$/i.test(f.name) ? 'This is a mesh file, not a STEP file. Export it from CAD as STEP.' : 'This is not a STEP file. Export it from CAD as STEP (.step or .stp).';
        else {
          var r = o.ReadStepFile(bytes, { linearUnit: 'millimeter', linearDeflectionType: 'absolute_value', linearDeflection: m.raw ? 0.01 : 0.03, angularDeflection: m.raw ? 0.12 : 0.2 });
          if (!r.success) out.error = 'The file could not be read. Try exporting it again as STEP AP214 or AP242.';
          else if (m.raw) out.parts = r.meshes.filter(function (q) { return q.index.array.length; }).map(function (q) { return { name: CutParts.DULL.test(q.name || '') ? '' : q.name, position: new Float64Array(q.attributes.position.array), normal: new Float32Array(q.attributes.normal.array), index: new Uint32Array(q.index.array), faces: q.brep_faces.map(function (b) { return { first: b.first, last: b.last }; }) }; });
          else out.parts = CutParts.fromFile(r, f.name);
          if (!out.error && !out.parts.length) out.error = 'There are no solid parts in this file.';
        }
      } catch (e) { out.error = 'The file could not be read (' + (e && e.message || e) + ').'; }
      postMessage(out);
    });
    postMessage({ type: 'read', token: m.token });
  }).catch(function (e) { occt = null; postMessage({ type: 'read', token: m.token, error: 'The STEP reader did not load. Check the connection and try again.' }); });
}

/* groups: [{id, pb, options: [{id, stock}]}]. Every option gets its own search, and they take turns. */
var live = 0;
function solve(m) {
  if (!self.Nest) need(self.CutParts ? ['nest.js'] : ['lib/clipper.js', 'parts.js', 'nest.js']);
  var token = live = m.token, jobs = [], t0 = Date.now(), at = 0;
  m.groups.forEach(function (g) { g.options.forEach(function (o) {
    var pb = Object.assign({}, g.pb, { stock: o.stock });
    jobs.push({ g: g.id, o: o.id, job: new Nest.Job(pb, m.seed * 977 + jobs.length * 31 + 5), pb: pb, ms: 0, since: 0, sent: false });
  }); });
  var turn = function () {
    if (live !== token) return;
    var open = jobs.filter(function (j) { return !j.stop; }), share = m.ms / jobs.length;
    if (!open.length || Date.now() - t0 > m.ms) { postMessage({ type: 'solved', token: token }); return; }
    var until = Date.now() + 40;
    do {
      open = jobs.filter(function (j) { return !j.stop; }); if (!open.length) break;
      var j = open[at++ % open.length], a = Date.now(), better = false, k = 0;
      do { better = j.job.step() || better; k++; } while (Date.now() - a < 8 && k < 200);
      var d = Date.now() - a; j.ms += d; j.since = better ? 0 : j.since + d;
      if (better) {
        var bad = Nest.inspect(j.job.best, j.pb);
        /* Never show a layout that fails its own check. */
        if (!bad) { j.sent = true; postMessage({ type: 'better', token: token, g: j.g, o: j.o, best: j.job.best, score: j.job.score, proven: j.job.proven() }); }
        else postMessage({ type: 'bad', token: token, g: j.g, o: j.o, n: bad });
      }
      var one = j.job.score[2] <= 1 && !j.job.score[0], calm = j.pb.mode === 'saw' ? 700 : 2500;
      /* A single sheet or a proven count only needs a little longer, to gather the scrap in one place. */
      if (j.since > ((j.job.proven() || one) ? calm : Math.max(calm * 2, share * 0.7))) j.stop = true;
    } while (Date.now() < until);
    setTimeout(turn, 0);
  };
  turn();
}
function smaller(m) {
  var r = Nest.downsize(m.best, m.pb, m.sizes, m.pb.mode === 'saw' ? 400 : 320);
  if (r) { r.sheets.forEach(function (s) { s.left = Nest.leftover(s, m.pb); s.used = s.used || 0; }); if (Nest.inspect(r, m.pb)) r = null; }
  postMessage({ type: 'smaller', token: m.token, g: m.g, best: r });
}
onmessage = function (e) { var m = e.data; if (m.type === 'read') read(m); else if (m.type === 'solve') solve(m); else if (m.type === 'smaller') { if (!self.Nest) need(self.CutParts ? ['nest.js'] : ['lib/clipper.js', 'parts.js', 'nest.js']); smaller(m); } else if (m.type === 'stop') live = -1; };

/* Small pieces both STEP pages share: the message with Undo, buttons that answer, and the file drop area. */
(function (root) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); }, timer = 0;
  var calm = matchMedia('(prefers-reduced-motion: reduce)');
  /* One short message at a time. With an undo it stays longer, and it waits while it is pointed at or focused. */
  function toast(text, undo) {
    var t = $('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.append(Object.assign(document.createElement('span'), {}), Object.assign(document.createElement('button'), { type: 'button', className: 'k-btn', textContent: 'Undo' })); t.firstChild.setAttribute('role', 'status'); document.body.append(t);
      ['mouseenter', 'focusin'].forEach(function (e) { t.addEventListener(e, function () { clearTimeout(timer); }); }); ['mouseleave', 'focusout'].forEach(function (e) { t.addEventListener(e, function () { later(4000); }); }); }
    t.firstChild.textContent = text; t.lastChild.hidden = !undo; t.lastChild.onclick = function () { hush(); undo(); }; t.classList.add('on'); t.inert = false; later(undo ? 9000 : 3500);
  }
  function later(ms) { clearTimeout(timer); timer = setTimeout(hush, ms); }
  function hush() { clearTimeout(timer); var t = $('toast'); if (t) { t.classList.remove('on'); t.inert = true; } }
  /* A button says what it just did, in the same width, then goes back. */
  function flash(b, text) { if (!b.dataset.says) { b.dataset.says = b.textContent; b.style.minWidth = b.offsetWidth + 'px'; } b.textContent = text; b.classList.add('did'); clearTimeout(b.back); b.back = setTimeout(function () { b.textContent = b.dataset.says; delete b.dataset.says; b.style.minWidth = ''; b.classList.remove('did'); }, 1800); }
  /* Press for one step, keep pressing for many. */
  function hold(b, step) {
    var t = 0, ran = false, stop = function () { clearTimeout(t); t = 0; };
    b.addEventListener('pointerdown', function (e) { if (e.button) return; ran = false; stop(); var go = function () { ran = true; if (step(true) === false) return stop(); t = setTimeout(go, 70); }; t = setTimeout(go, 450); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (k) { b.addEventListener(k, stop); }); b.addEventListener('contextmenu', function (e) { if (t || ran) e.preventDefault(); });
    b.addEventListener('click', function (e) { if (ran && e.detail) { ran = false; return; } step(false); });
  }
  /* The whole area opens the file picker, and the whole page takes a drop. */
  function drop(zone, input, take) {
    var depth = 0, over = $('over'), has = function (e) { return e.dataTransfer && [].indexOf.call(e.dataTransfer.types, 'Files') >= 0; };
    zone.addEventListener('click', function (e) { if (!e.target.closest('button, a, .errors, .error') && !String(getSelection())) input.click(); });
    $('pick').addEventListener('click', function () { input.click(); });
    input.addEventListener('change', function () { var f = [].slice.call(input.files); input.value = ''; if (f.length) take(f); });
    var end = function () { depth = 0; over.hidden = true; };
    addEventListener('dragenter', function (e) { if (has(e)) { depth++; over.hidden = false; } }); addEventListener('dragleave', function (e) { if (has(e) && --depth <= 0) end(); });
    addEventListener('dragover', function (e) { if (has(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } }); addEventListener('drop', function (e) { if (!has(e)) return; e.preventDefault(); end(); take([].slice.call(e.dataTransfer.files)); });
  }
  function save(text, name, type, b) { var u = URL.createObjectURL(new Blob([text], { type: type })), a = Object.assign(document.createElement('a'), { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 10000); if (b) flash(b, 'Downloaded'); toast('Downloaded ' + name); }
  function go(e, block) { e.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: block || 'start' }); }
  /* Typing into a number box replaces what is there. */
  addEventListener('focusin', function (e) { if (e.target.matches && e.target.matches('input[data-num]')) requestAnimationFrame(function () { if (document.activeElement === e.target) e.target.select(); }); });
  addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.matches && e.target.matches('input[data-num]') && !e.target.form) e.target.blur(); if (e.key === 'Escape') hush(); });
  root.Ui = { toast: toast, hush: hush, flash: flash, hold: hold, drop: drop, save: save, go: go, calm: calm };
})(globalThis);

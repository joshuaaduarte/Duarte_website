// Inspect mode: the page dimensions its own parts and checks them against the
// limits it was designed to. Everything is measured from the live page.
// Opened from the command menu ("inspect") or with ?inspect in the address.

const LIMITS = { body: 16, line: 80, contrast: 4.5, large: 3, tap: 44 };
let box = null;

const parse = (s) => {
  const m = (s.match(/[\d.]+/g) || []).map(Number);
  return m.length < 3 ? null : { c: m.slice(0, 3), a: m.length > 3 ? m[3] : 1 };
};
const over = (top, a, under) => top.map((v, i) => v * a + under[i] * (1 - a));
const lum = (c) => {
  const v = c.map((x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};
export const ratio = (a, b) => {
  const x = lum(a), y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

// Color behind an element, or null when a picture or pattern is behind it.
function behind(el) {
  const stack = [];
  for (let e = el; e; e = e.parentElement) {
    const cs = getComputedStyle(e);
    if (cs.backgroundImage !== 'none') return null;
    const b = parse(cs.backgroundColor);
    if (b && b.a > 0) stack.push(b);
    if (b && b.a === 1) break;
  }
  return stack.reverse().reduce((under, b) => over(b.c, b.a, under), [18, 17, 16]);
}

const shown = (el) => {
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return false;
  return el.checkVisibility ? el.checkVisibility({ visibilityProperty: true }) : true;
};
const hasText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
const label = (el) => {
  const t = (el.getAttribute('aria-label') || el.innerText || el.alt || el.localName).trim().replace(/\s+/g, ' ');
  return t.length > 44 ? t.slice(0, 42) + '…' : t;
};

// Characters per line, averaged over the full lines. The last line is left out.
function perLine(el) {
  const range = document.createRange(), walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let base = null, n = 0, lines = 0, total = 0;
  for (let t = walk.nextNode(); t; t = walk.nextNode()) {
    for (let i = 0; i < t.length; i++) {
      range.setStart(t, i);
      range.setEnd(t, i + 1);
      const r = range.getClientRects()[0];
      if (!r || !r.width) continue;
      if (base !== null && r.bottom - base > r.height * 0.6) { lines++; total += n; n = 0; }
      if (base === null || !n) base = r.bottom;
      n++;
    }
  }
  return lines ? Math.round(total / lines) : 0;
}

export function survey() {
  const page = document.querySelector('.sheet') || document.body;
  const skip = (el) => el.closest('.insp, .palov, [aria-hidden="true"], svg, .sr-only, .skip');
  const all = [...page.querySelectorAll('*')].filter((el) => !skip(el) && shown(el));
  const text = all.filter(hasText);
  const make = (what, limit) => ({ what, limit, n: 0, bad: [], worst: null });
  const add = (row, el, v, ok, say, worse) => {
    row.n++;
    if (!ok) row.bad.push(el);
    if (!row.worst || worse(v, row.worst.v)) row.worst = { v, el, say };
  };
  const less = (a, b) => a < b, more = (a, b) => a > b;
  const small = make('Reading text, contrast', '≥ 4.5 : 1');
  const large = make('Large type, contrast', '≥ 3 : 1');
  const size = make('Paragraphs, type size', '≥ 16 px');
  const line = make('Paragraphs, line length', '≤ 80 characters');
  const tap = make('Buttons, tap height', '≥ 44 px');
  const alt = make('Pictures with a description', 'all');
  const wide = make('Sideways scroll', '0 px');
  let unread = 0;

  for (const el of text) {
    if (el.matches(':disabled')) continue;
    const cs = getComputedStyle(el);
    const fg = parse(cs.color), bg = behind(el);
    if (!fg || !bg) { unread++; continue; }
    const r = Math.floor(ratio(over(fg.c, fg.a, bg), bg) * 10) / 10;
    const px = parseFloat(cs.fontSize);
    const big = px >= 24 || (px >= 18.66 && Number(cs.fontWeight) >= 700);
    add(big ? large : small, el, r, r >= (big ? LIMITS.large : LIMITS.contrast), r + ' : 1', less);
  }
  for (const el of text.filter((e) => e.localName === 'p' && !e.classList.contains('mono'))) {
    const px = parseFloat(getComputedStyle(el).fontSize);
    add(size, el, px, px >= LIMITS.body, px + ' px', less);
    const ch = perLine(el);
    if (ch) add(line, el, ch, ch <= LIMITS.line, ch, more);
  }
  for (const el of all.filter((e) => e.matches('button, select, .cta, .btn'))) {
    const h = Math.round(el.getBoundingClientRect().height);
    add(tap, el, h, h >= LIMITS.tap, h + ' px', less);
  }
  for (const el of all.filter((e) => e.localName === 'img')) add(alt, el, el.alt ? 1 : 0, el.hasAttribute('alt'), '', less);
  const spill = Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth);
  add(wide, page, spill, spill === 0, spill + ' px', more);
  return { rows: [small, large, size, line, tap, alt, wide].filter((r) => r.n), unread };
}

const CSS = `
.insp-layer{position:fixed;inset:0;pointer-events:none;z-index:90;overflow:hidden}
.insp-b{position:absolute;border:1px dashed #E8763A}
.insp-b.bad{border:2px solid #FF5A4A}
.insp-b span{position:absolute;white-space:nowrap;background:#121110;color:#F0894A;font:500 11px/1 'JetBrains Mono',ui-monospace,monospace;padding:3px 5px}
.insp-b .s{left:-1px;top:-17px}
.insp-b .f{left:-1px;bottom:-17px;color:#F2EFE8;background:#2B1C12}
.insp{position:fixed;right:32px;bottom:16px;width:min(500px,calc(100vw - 16px));max-height:min(620px,72vh);overflow-y:auto;z-index:100;border:1.5px solid #8F8A81;background:#121110;color:#D8D3CA;font-size:16px;line-height:1.35}
.insp header{position:sticky;top:0;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 8px 8px 16px!important;border-bottom:1px solid #5A564F;background:#121110}
.insp h2{margin:0;font:600 26px/1 'Barlow Condensed','Arial Narrow',sans-serif;text-transform:uppercase;letter-spacing:.02em;color:#F2EFE8}
.insp .x{min-height:44px;padding:0 14px;border:1px solid #5A564F;background:transparent;color:#F2EFE8;font:500 12px/1 'JetBrains Mono',ui-monospace,monospace;letter-spacing:.06em;text-transform:uppercase;cursor:pointer}
.insp .x:hover{border-color:#F0894A;color:#F0894A}
.insp .sum{margin:0;padding:12px 16px;border-bottom:1px solid #2C2A27}
.insp .r{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;width:100%;min-height:44px;padding:10px 16px;border:0;border-bottom:1px solid #2C2A27;background:transparent;color:#F2EFE8;font:inherit;text-align:left;cursor:pointer}
.insp .r:hover{background:#2B1C12}
.insp .r .m{font:500 11px/1.4 'JetBrains Mono',ui-monospace,monospace;letter-spacing:.04em;color:#A49F96;overflow:hidden;text-overflow:ellipsis}
.insp .r .res{font:500 12px/1.6 'JetBrains Mono',ui-monospace,monospace;letter-spacing:.06em;text-transform:uppercase;text-align:right}
.insp .r .res.ng{color:#F0894A}
.insp .note{margin:0;padding:12px 16px;font-size:14px;color:#A49F96}
@media (max-width:760px){.insp{left:8px;right:8px;bottom:8px;width:auto;max-height:50vh}}
@media print{.insp,.insp-layer{display:none}}`;

const mk = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

export function stop() {
  if (!box) return;
  box.off.abort();
  box.style.remove(); box.layer.remove(); box.panel.remove();
  const back = box.back;
  box = null;
  if (back && back.focus) back.focus({ preventScroll: true });
}

export function start() {
  if (box) return;
  const style = mk('style', '', CSS), layer = mk('div', 'insp-layer'), panel = mk('div', 'insp');
  layer.setAttribute('aria-hidden', 'true');
  panel.setAttribute('role', 'region');
  panel.setAttribute('aria-label', 'Inspection report');
  box = { style, layer, panel, off: new AbortController(), back: document.activeElement };
  document.head.append(style);
  document.body.append(layer, panel);
  const on = { signal: box.off.signal, passive: true };
  let bad = new Set();

  const draw = () => {
    if (!box) return;
    const els = [...document.querySelectorAll('.sheet h1, .sheet h2, .sheet h3, .sheet p, .sheet .cta, .sheet button, .sheet img')];
    const out = document.createDocumentFragment();
    const taken = [];
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight || r.width < 40 || r.height < 14 || !shown(el)) continue;
      const b = mk('div', 'insp-b' + (bad.has(el) ? ' bad' : ''));
      b.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
      const near = taken.some((t) => Math.abs(t.x - r.left) < 90 && Math.abs(t.y - r.top) < 40);
      if (!near && r.width > 90) {
        taken.push({ x: r.left, y: r.top });
        b.append(mk('span', 's', Math.round(r.width) + ' × ' + Math.round(r.height)));
        if (el.localName !== 'img' && r.width > 240) {
          const cs = getComputedStyle(el);
          b.append(mk('span', 'f', cs.fontFamily.split(',')[0].replace(/['"]/g, '') + ' ' + cs.fontWeight + ' · ' + Math.round(parseFloat(cs.fontSize) * 10) / 10 + ' px'));
        }
      }
      out.append(b);
    }
    layer.replaceChildren(out);
  };

  const report = () => {
    if (!box) return;
    const { rows, unread } = survey();
    bad = new Set(rows.flatMap((r) => r.bad));
    const pass = rows.filter((r) => !r.bad.length).length;
    const head = mk('header'), x = mk('button', 'x', 'Close');
    x.type = 'button';
    x.onclick = stop;
    head.append(mk('h2', '', 'Inspection report'), x);
    const sum = mk('p', 'sum', `${pass} of ${rows.length} characteristics accepted. ${pass === rows.length ? 'Disposition: accept.' : 'Disposition: rework.'} Measured from this page at ${innerWidth} px wide.`);
    sum.setAttribute('role', 'status');
    const list = rows.map((r) => {
      const b = mk('button', 'r');
      b.type = 'button';
      const target = r.bad[0] || r.worst.el;
      const worst = r.what === 'Sideways scroll' ? r.worst.say : r.worst.say ? `worst ${r.worst.say}, “${label(r.worst.el)}”` : `${r.n - r.bad.length} of ${r.n}`;
      b.append(mk('span', '', r.what), mk('span', 'res' + (r.bad.length ? ' ng' : ''), r.bad.length ? r.bad.length + ' reject' : 'Accept'), mk('span', 'm', `${r.limit} · ${r.n} checked · ${worst}`));
      b.onclick = () => target.scrollIntoView({ block: 'center' });
      return b;
    });
    const note = mk('p', 'note', `Press a line to go to its worst case. Contrast limits are WCAG 2 level AA. The 44 px and 80 character limits are stricter than AA asks.${unread ? ` ${unread} pieces of text sit over a picture or pattern and were not measured.` : ''}`);
    panel.replaceChildren(head, sum, ...list, note);
    draw();
  };

  let queued = false, timer = 0;
  const later = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; draw(); });
  };
  addEventListener('scroll', later, on);
  addEventListener('resize', () => { later(); clearTimeout(timer); timer = setTimeout(report, 250); }, on);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.querySelector('.pal-ov, .palov')) stop(); }, on);
  report();
  panel.querySelector('.x').focus({ preventScroll: true });
}

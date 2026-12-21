// Opens and closes the menu in Sheets.astro. The live page is not copied: the real
// .page element is laid back into the stack, so it is still exactly where you left it.
const root = document.documentElement;
const page = document.querySelector('.page');
const set = document.getElementById('set');
const openers = [...document.querySelectorAll('[data-open-set]')];
const plates = [...set.querySelectorAll('[data-plate]')];
const labels = [...set.querySelectorAll('[data-label]')];
const still = matchMedia('(prefers-reduced-motion: reduce)');

// A flat sheet and an isometric one, written as the same list of steps so the browser
// turns one into the other instead of guessing.
const FLAT = 'translate(0px, 0px) scale(1) scaleY(1) rotate(0deg) scale(1)';
const iso = (x, y, s) => `translate(${x}px, ${y}px) scale(${s}) scaleY(0.57735) rotate(45deg) scale(1.22474)`;
const COS = 0.8660254;

let open = false;
let timer = 0;
let back = null;
let g = null;

function measure() {
  const W = root.clientWidth, vh = innerHeight, phone = W <= 760, n = plates.length;
  const H = Math.min(vh, W * (phone ? 1 : 0.56));
  const s = Math.min(((phone ? 0.5 : 0.47) * W) / ((W + H) * COS), ((phone ? 0.42 : 0.34) * vh) / ((W + H) / 2));
  // The stack and its names sit in the middle together.
  const pad = phone ? 16 : Math.max(40, (W - (W + H) * s * COS - Math.min(88, W * 0.05) - 230) / 2);
  const tall = ((W + H) / 2) * s;
  const top = phone ? 76 : 72, foot = phone ? 104 : 88;
  const gap = Math.min((vh - top - foot - tall) / (n - 1), phone ? 92 : 140);
  const y0 = top + Math.max(0, (vh - top - foot - tall - gap * (n - 1)) / 2);
  return { W, H, s, gap, y0, x0: pad + H * s * COS, right: pad + (W + H) * s * COS, mid: (W / 2) * s, flat: gap < 48 };
}

const at = (i, lift = 0) => iso(g.x0 - lift * COS, g.y0 + i * g.gap + lift * 0.5, g.s);

function place(spread) {
  plates.forEach((p, i) => { p.style.transform = at(spread ? i : 0); });
}

function layout() {
  g = measure();
  set.classList.toggle('flat', g.flat);
  set.style.setProperty('--w', g.W + 'px');
  set.style.setProperty('--h', g.H + 'px');
  // Names never grow taller than the space between two layers.
  set.style.setProperty('--name', Math.max(24, Math.min(60, g.W * 0.042 + 8, g.gap - 40)) + 'px');
  // Line weights and plate thickness are given in screen pixels, then undone by the scale.
  root.style.setProperty('--px', String(1 / g.s));
  labels.forEach((l, i) => {
    l.style.left = g.flat ? '' : g.right + 'px';
    l.style.top = g.flat ? '' : g.y0 + i * g.gap + g.mid + 'px';
  });
}

function layPage(down) {
  const y = scrollY;
  page.style.transformOrigin = `0 ${y}px`;
  page.style.setProperty('--y', y + 'px');
  page.style.setProperty('--ph', (down ? g.H : innerHeight) + 'px');
  const cut = Math.max(0, page.offsetHeight - y - (down ? g.H : innerHeight));
  page.style.clipPath = `inset(${y}px 0px ${cut}px 0px)`;
  page.style.transform = down ? at(0) : FLAT;
}

const others = () => [...document.body.children].filter((e) => e !== set && e !== page && !/^(SCRIPT|TEMPLATE|STYLE)$/.test(e.tagName));

function show(from) {
  if (open) return;
  open = true;
  clearTimeout(timer);
  back = from || document.activeElement;
  set.hidden = false;
  set.classList.remove('going');
  layout();
  root.classList.add('set-on');
  root.classList.remove('set-spread');
  page.inert = true;
  others().forEach((e) => { e.inert = true; });
  openers.forEach((b) => b.setAttribute('aria-expanded', 'true'));
  if (still.matches || g.flat) {
    root.classList.add('set-still', 'set-spread');
    layPage(true);
    place(true);
  } else {
    root.classList.remove('set-still');
    layPage(false);
    place(false);
    void page.offsetWidth;
    root.classList.add('set-move');
    layPage(true);
    timer = setTimeout(() => { root.classList.add('set-spread'); place(true); }, 300);
  }
  labels[1].querySelector('a').focus({ preventScroll: true });
}

function reset() {
  clearTimeout(timer);
  open = false;
  root.classList.remove('set-on', 'set-move', 'set-spread', 'set-still');
  set.hidden = true;
  page.inert = false;
  others().forEach((e) => { e.inert = false; });
  page.removeAttribute('style');
  openers.forEach((b) => b.setAttribute('aria-expanded', 'false'));
}

function close(then) {
  if (!open) return;
  const done = () => {
    reset();
    if (typeof then === 'function') then();
    else back?.focus?.({ preventScroll: true });
  };
  if (root.classList.contains('set-still')) return done();
  open = false;
  clearTimeout(timer);
  root.classList.remove('set-spread');
  place(false);
  timer = setTimeout(() => { layPage(false); timer = setTimeout(done, 460); }, 160);
}

// The chosen layer comes up to the surface and becomes the next page.
function go(i, href) {
  if (root.classList.contains('set-still')) { location.href = href; return; }
  clearTimeout(timer);
  const p = plates[i];
  set.classList.add('going');
  p.classList.add('up');
  p.style.transform = FLAT;
  page.style.transform = iso(g.x0, g.y0 - innerHeight, g.s);
  plates.forEach((q, k) => { if (q !== p) q.style.transform = iso(g.x0, g.y0 + k * g.gap + (k < i ? -innerHeight : innerHeight), g.s); });
  timer = setTimeout(() => { location.href = href; }, 380);
}

openers.forEach((b) => {
  b.setAttribute('aria-expanded', 'false');
  b.setAttribute('aria-haspopup', 'dialog');
  b.addEventListener('click', (e) => { e.preventDefault(); show(b); });
  // It is a link to the footer index until this script runs, so Space has to be added.
  b.addEventListener('keydown', (e) => { if (e.key === ' ') { e.preventDefault(); show(b); } });
});
set.querySelectorAll('[data-set-close]').forEach((b) => b.addEventListener('click', () => close()));
set.querySelector('[data-set-search]').addEventListener('click', () => close(() => document.querySelector('[data-open-palette]')?.click()));

const which = (el) => {
  const p = el.closest?.('[data-plate],[data-label]');
  return p ? Number(p.dataset.plate ?? p.dataset.label) || 0 : -1;
};
set.addEventListener('click', (e) => {
  const a = e.target.closest('a');
  if (!a) { if (!e.target.closest('button')) close(); return; }
  // A place on this same page: put the page back first, then go there.
  if (a.getAttribute('href').startsWith('#')) {
    e.preventDefault();
    close(() => { location.hash = ''; location.hash = a.hash; });
    return;
  }
  const i = which(a);
  if (i < 1 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  go(i, a.href);
});

// Pointing at a layer, or its name, slides it out like a drawer.
let out = -1;
const drawer = (i) => {
  if (i === out || !root.classList.contains('set-spread') || set.classList.contains('going')) return;
  out = i;
  plates.forEach((p, k) => {
    const on = k === i && k > 0;
    p.classList.toggle('on', on);
    p.style.transform = at(k, on && !still.matches ? 26 : 0);
  });
  labels.forEach((l, k) => l.classList.toggle('on', k === i));
};
set.addEventListener('pointerover', (e) => { if (e.pointerType !== 'touch') drawer(which(e.target)); });
set.addEventListener('focusin', (e) => drawer(which(e.target)));

set.addEventListener('keydown', (e) => {
  const stops = [...set.querySelectorAll('button, a:not([tabindex="-1"])')];
  const i = stops.indexOf(document.activeElement);
  const to = (k) => { e.preventDefault(); stops[(k + stops.length) % stops.length].focus(); };
  if (e.key === 'Escape') { e.preventDefault(); close(); }
  else if (e.key === 'Tab') to(i + (e.shiftKey ? -1 : 1));
  else if (e.key === 'ArrowDown') to(i + 1);
  else if (e.key === 'ArrowUp') to(i - 1);
  else if (['PageUp', 'PageDown', 'Home', 'End'].includes(e.key) || (e.key === ' ' && e.target.tagName === 'A')) e.preventDefault();
});
// Clicking the bare floor drops focus, so Escape has to work from anywhere. ⌘K closes this first.
addEventListener('keydown', (e) => {
  if (!open) return;
  if (e.key === 'Escape' && !set.contains(e.target)) close();
  if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) reset();
}, true);
// The page keeps its place while the menu is open.
for (const t of ['wheel', 'touchmove']) set.addEventListener(t, (e) => { if (!g?.flat) e.preventDefault(); }, { passive: false });
addEventListener('resize', () => { if (open) { layout(); layPage(true); place(root.classList.contains('set-spread')); } });
// Coming back with the back button must not land on a half-open menu.
addEventListener('pageshow', (e) => { if (e.persisted) { plates.forEach((p) => p.classList.remove('up', 'on')); reset(); } });

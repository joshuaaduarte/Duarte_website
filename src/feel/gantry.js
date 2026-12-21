// The pointer has a gantry. Two marks on the edges of the window follow it, the way a
// ruler does in CAD, and four corners lock onto whatever it can pick up.
const off = matchMedia('(prefers-reduced-motion: reduce)');
const NOT = '[data-dc], .set, .si-rail, .si-dock, .insp, p, li p';
const box = document.createElement('div');
box.className = 'gantry';
box.setAttribute('aria-hidden', 'true');
box.innerHTML = '<i class="ax"></i><i class="ay"></i><b></b><b></b><b></b><b></b>';
document.body.append(box);
const [ax, ay, ...corners] = box.children;

let held = null;
let last = null;
let timer = 0;

const pick = (t) => {
  const el = t?.closest?.('a, button');
  return el && !el.closest(NOT) && !el.disabled ? el : null;
};
const marks = (x, y, w, h) => {
  ax.style.transform = `translateX(${x}px) scaleX(${w})`;
  ay.style.transform = `translateY(${y}px) scaleY(${h})`;
};
function frame(el, grow = 5) {
  const r = el.getBoundingClientRect();
  const x = r.left - grow, y = r.top - grow, X = r.right + grow, Y = r.bottom + grow;
  [[x, y, 1, 1], [X, y, -1, 1], [X, Y, -1, -1], [x, Y, 1, -1]].forEach(([a, b, i, j], k) => {
    corners[k].style.transform = `translate(${a}px, ${b}px) scale(${i}, ${j})`;
  });
  marks(r.left, r.top, r.width, r.height);
}
function jump(fn) {
  box.classList.add('now');
  fn();
  void box.offsetWidth;
  box.classList.remove('now');
}
function hold(el) {
  clearTimeout(timer);
  if (el === held) return;
  // From rest the corners close in from outside. From one part to the next they travel.
  if (!held && !box.classList.contains('on')) jump(() => frame(el, 22));
  held = el;
  box.classList.add('on');
  frame(el);
}
function drop() {
  held = null;
  clearTimeout(timer);
  timer = setTimeout(() => box.classList.remove('on', 'press'), 110);
}

addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || off.matches) return;
  last = e;
  box.classList.add('live');
  const el = pick(e.target);
  if (el) { hold(el); return; }
  if (held) drop();
  marks(e.clientX - 5, e.clientY - 5, 10, 10);
}, { passive: true });
document.documentElement.addEventListener('pointerleave', () => { box.classList.remove('live'); drop(); });
addEventListener('pointerdown', (e) => { if (held && e.pointerType === 'mouse') { box.classList.add('press'); frame(held, 0); } });
addEventListener('pointerup', () => { box.classList.remove('press'); if (held) frame(held); });
// A finger has no hover, so the corners close on the thing that was tapped.
addEventListener('click', (e) => {
  if (off.matches || e.pointerType === 'mouse' || !e.detail) return;
  const el = pick(e.target);
  if (!el) return;
  hold(el);
  clearTimeout(timer);
  timer = setTimeout(() => { held = null; box.classList.remove('on'); }, 420);
}, true);

let queued = false;
const follow = () => {
  if (queued || !held) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    if (!held) return;
    // Scrolling moves the page under a pointer that stays put.
    const under = last && box.classList.contains('live') ? pick(document.elementFromPoint(last.clientX, last.clientY)) : held;
    if (under !== held) { if (under) hold(under); else drop(); return; }
    jump(() => frame(held));
  });
};
addEventListener('scroll', follow, { passive: true });
addEventListener('resize', follow);
addEventListener('pageshow', () => { held = null; box.classList.remove('on', 'press', 'live'); });

// The header steps aside going down and comes back going up.
const head = document.querySelector('.site-header');
if (head) {
  let y = scrollY;
  addEventListener('scroll', () => {
    const now = scrollY;
    if (Math.abs(now - y) < 6) return;
    head.classList.toggle('away', now > y && now > 260 && !head.contains(document.activeElement?.matches(':focus-visible') ? document.activeElement : null));
    y = now;
  }, { passive: true });
  head.addEventListener('focusin', () => head.classList.remove('away'));
}

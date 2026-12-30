// The webcam gimbal page: the three real clips play while they are on screen, and the
// joystick steers a camera around a small room. The room is plain CSS 3D, so turning, tilting
// and sliding behave as they do on the real thing: sliding is the only way to see past me.
const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const clips = document.querySelectorAll('.gm-clip');
const watch = new IntersectionObserver((list) => list.forEach(({ target, isIntersecting }) => {
  const film = target.querySelector('video');
  if (!isIntersecting) film.pause();
  else if (!target.dataset.held && !calm.matches) film.play().catch(() => {});
}), { threshold: 0.4 });
clips.forEach((clip) => {
  const film = clip.querySelector('video');
  const mark = () => clip.classList.toggle('on', !film.paused);
  film.addEventListener('play', mark);
  film.addEventListener('pause', mark);
  clip.addEventListener('click', () => {
    if (film.paused) { delete clip.dataset.held; film.play().catch(() => {}); } else { clip.dataset.held = '1'; film.pause(); }
  });
  watch.observe(clip);
});

const view = $('gm-view');
const scene = view.querySelector('.gm-scene');
const world = $('gm-world');
const pad = $('gm-pad');
const knob = $('gm-knob');

const RAIL = 260;
const things = {
  board: [-690, -226, 1070],
  box: [-150, -180, 1070],
  chair: [640, -236, 1090],
  me: [0, -20, 520],
};
const bedding = [[505, 180], [560, 135], [640, 130], [800, 165], [900, 150], [1000, 180]].map(([x, y]) => [x, y, 900]);
const asks = [
  ['board', 'Show them the chessboard', 'It’s high on the left. Push the stick that way.'],
  ['box', 'Now the ring box', 'It’s on the same shelf, right behind me. Slide left to see past me.'],
  ['chair', 'The chair I built', 'Its picture hangs on the right. Tilt up so they don’t see the bed.'],
  ['me', 'Back to me', 'Center me again, and keep the bed out of the shot.'],
];

let s = 0; let pan = 0; let tilt = 0;
let jx = 0; let jy = 0; let push = 0;
let turn = 0; let held = 0; let bed = false; let raf = 0; let last = 0;

// The rig, seen from behind so left is left. Boxes of six faces, lit from above.
const block = (parent, [w, h, d], [x, y, z], tone) => {
  const el = document.createElement('div');
  el.style.transform = `translate3d(${x}px,${y}px,${z}px)`;
  [[w, h, `translateZ(${d / 2}px)`, 1], [w, h, `rotateY(180deg) translateZ(${d / 2}px)`, 0.7],
    [d, h, `rotateY(90deg) translateZ(${w / 2}px)`, 0.75], [d, h, `rotateY(-90deg) translateZ(${w / 2}px)`, 0.85],
    [w, d, `rotateX(90deg) translateZ(${h / 2}px)`, 1.7], [w, d, `rotateX(-90deg) translateZ(${h / 2}px)`, 0.5]].forEach(([a, b, t, light]) => {
    const face = document.createElement('div');
    const c = tone.map((v) => Math.min(255, Math.round(v * light)));
    face.style.cssText = `width:${a}px;height:${b}px;left:${-a / 2}px;top:${-b / 2}px;transform:${t};background:rgb(${c.join(' ')})`;
    el.append(face);
  });
  parent.append(el);
  return el;
};
const group = (parent) => { const el = document.createElement('div'); parent.append(el); return el; };
const BLACK = [40, 39, 38]; const STEEL = [150, 150, 152]; const BELT = [24, 23, 22]; const ORANGE = [232, 118, 58];
const rig = $('gm-rig');
block(rig, [30, 34, 62], [-190, 6, 0], BLACK);
block(rig, [30, 34, 62], [190, 6, 0], BLACK);
block(rig, [24, 18, 24], [190, -18, 0], STEEL);
block(rig, [360, 5, 5], [0, -6, -20], STEEL);
block(rig, [360, 5, 5], [0, -6, 20], STEEL);
block(rig, [360, 7, 3], [0, -14, -6], BELT);
block(rig, [360, 7, 3], [0, -14, 6], BELT);
const carriage = group(rig);
block(carriage, [56, 14, 60], [0, -10, 0], BLACK);
block(carriage, [40, 24, 40], [0, -30, 0], BLACK);
const neck = group(carriage);
block(neck, [54, 14, 48], [0, -52, 0], [52, 50, 48]);
block(neck, [8, 52, 22], [-32, -82, 0], BLACK);
const eye = group(neck);
eye.style.transformOrigin = '0 0';
block(eye, [42, 32, 34], [0, 0, 0], [66, 63, 60]);
block(eye, [24, 24, 12], [0, 0, -22], ORANGE);

const clamp = (v, m) => Math.max(-m, Math.min(m, v));
// Where a thing lands in the picture, in a frame 800 by 500 with the middle at 0, 0.
const seen = ([x, y, z]) => {
  const p = (pan * Math.PI) / 180; const t = (tilt * Math.PI) / 180;
  const dx = x - s;
  const right = dx * Math.cos(p) - z * Math.sin(p);
  const away = dx * Math.sin(p) + z * Math.cos(p);
  const down = y * Math.cos(t) + away * Math.sin(t);
  const deep = away * Math.cos(t) - y * Math.sin(t);
  return deep > 0 ? [(right / deep) * 640, (down / deep) * 640] : [9999, 9999];
};
const behindMe = ([x, , z]) => z > 520 && Math.abs(s + ((x - s) * 520) / z) < 170;
const framed = (key) => {
  const [a, b] = seen(things[key]);
  return Math.abs(a) < 120 && Math.abs(b) < 105 && !behindMe(things[key]);
};

function draw() {
  world.style.transform = `translateZ(640px) rotateX(${tilt.toFixed(2)}deg) rotateY(${pan.toFixed(2)}deg) translateX(${(-s).toFixed(1)}px)`;
  carriage.style.transform = `translateX(${((s / RAIL) * 145).toFixed(1)}px)`;
  neck.style.transform = `rotateY(${(-pan).toFixed(2)}deg)`;
  eye.style.transform = `translateY(-92px) rotateX(${(-tilt).toFixed(2)}deg)`;
  knob.style.transform = `translate(${(jx * 40).toFixed(1)}px,${(jy * 40).toFixed(1)}px)`;
}
function say() {
  const ask = asks[turn];
  $('gm-ask').textContent = ask ? ask[1] : bed ? 'Done. They saw the bed.' : 'Done. Nobody saw the bed.';
  $('gm-hint').textContent = ask ? ask[2] : bed ? 'Tilt up for the chair and keep me to the right, and it stays out of the shot.' : 'That is what I built it for.';
}
function judge(dt) {
  if (turn >= asks.length) { $('gm-aim').classList.remove('hit'); return; }
  const hit = framed(asks[turn][0]);
  $('gm-aim').classList.toggle('hit', hit);
  held = hit ? held + dt : 0;
  if (held > 0.7) {
    // The bed counts if any of it is in the shot they are being shown.
    if (turn > 1) bed ||= bedding.some((q) => { const [a, b] = seen(q); return Math.abs(a) < 400 && Math.abs(b) < 250 && !behindMe(q); });
    turn++;
    held = 0;
    $('gm-aim').classList.remove('hit');
    say();
  }
}
function loop(now) {
  raf = 0;
  const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
  last = now;
  pan = clamp(pan + jx * 46 * dt, 45);
  tilt = clamp(tilt - jy * 32 * dt, 24);
  s = clamp(s + push * 260 * dt, RAIL);
  draw();
  judge(dt);
  if (jx || jy || push || held) raf = requestAnimationFrame(loop);
}
const wake = () => { if (!raf) { last = 0; raf = requestAnimationFrame(loop); } };

let grip = null;
const lean = (e) => {
  const box = pad.getBoundingClientRect();
  let x = (e.clientX - box.left - box.width / 2) / 46;
  let y = (e.clientY - box.top - box.height / 2) / 46;
  const far = Math.hypot(x, y);
  if (far > 1) { x /= far; y /= far; }
  jx = Math.abs(x) < 0.12 ? 0 : x;
  jy = Math.abs(y) < 0.12 ? 0 : y;
  wake();
};
pad.addEventListener('pointerdown', (e) => { grip = e.pointerId; pad.setPointerCapture(grip); lean(e); });
pad.addEventListener('pointermove', (e) => { if (e.pointerId === grip) lean(e); });
['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => pad.addEventListener(n, () => { grip = null; jx = jy = 0; wake(); }));

const keys = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const down = new Set();
const lead = () => {
  jx = jy = 0;
  down.forEach((k) => { jx += keys[k][0]; jy += keys[k][1]; });
  wake();
};
pad.addEventListener('keydown', (e) => { if (keys[e.key]) { e.preventDefault(); down.add(e.key); lead(); } });
pad.addEventListener('keyup', (e) => { if (down.delete(e.key)) lead(); });
pad.addEventListener('blur', () => { down.clear(); lead(); });

[['gm-l', -1], ['gm-r', 1]].forEach(([id, way]) => {
  const b = $(id);
  const go = () => { push = way; wake(); };
  const stop = () => { push = 0; };
  b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); go(); });
  ['pointerup', 'pointercancel', 'lostpointercapture', 'blur', 'keyup'].forEach((n) => b.addEventListener(n, stop));
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
});

// Dragging the picture works too.
let from = null;
view.addEventListener('pointerdown', (e) => { from = [e.clientX, e.clientY, pan, tilt]; view.setPointerCapture(e.pointerId); });
view.addEventListener('pointermove', (e) => {
  if (!from) return;
  const k = 64 / view.offsetWidth;
  pan = clamp(from[2] - (e.clientX - from[0]) * k, 45);
  // A vertical swipe on a phone belongs to the page.
  if (e.pointerType !== 'touch') tilt = clamp(from[3] + (e.clientY - from[1]) * k, 24);
  wake();
});
['pointerup', 'pointercancel'].forEach((n) => view.addEventListener(n, () => { from = null; }));

$('gm-again').addEventListener('click', () => { s = pan = tilt = 0; turn = 0; held = 0; bed = false; $('gm-aim').classList.remove('hit'); say(); draw(); });

const fit = () => {
  scene.style.transform = `scale(${view.offsetWidth / 800})`;
  const wide = rig.parentElement.offsetWidth;
  const tall = rig.parentElement.offsetHeight;
  const k = Math.min(wide / 460, tall / 185).toFixed(3);
  rig.style.transform = `scale3d(${k},${k},${k}) rotateX(-24deg) rotateY(-14deg)`;
};
addEventListener('resize', fit);
fit();
draw();

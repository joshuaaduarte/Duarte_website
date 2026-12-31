// The treadmill you can walk on. The floor is a loop of beams (they roll across) and each
// beam wears a belt (it runs along the beam), the way the real one worked. The walker picks a
// direction, the loop measures the drift from the middle and drives the floor against it.
// Colors are written as rgb() on purpose: the build turns hex colors into variables, which a
// canvas can't read, and this panel stays dark on every page color.
const canvas = document.getElementById('tm-floor');
const $ = (id) => document.getElementById(id);
const pen = canvas.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const HALF = 0.95; // half the floor, m
const RIM = 0.17;
const DEEP = 0.24;
const BEAM = 0.19;
const PACE = 1;
const YAW = 0.62;
const C = Math.cos(YAW);
const S = Math.sin(YAW);
const FLAT = 0.5;
const TALL = Math.sqrt(1 - FLAT * FLAT);

let W = 0; let H = 0; let zoom = 1; let cx = 0; let cy = 0;
let pos = { x: 0, y: 0 };
let floor = { x: 0, y: 0 };
let sum = { x: 0, y: 0 };
let slid = { x: 0, y: 0 };
let head = 0.4; let aim = 0.4; let gait = 0; let pace = 0; let far = 0;
let walking = false; let motors = true; let edge = false; let touched = false;
let seen = false; let last = 0; let raf = 0;

const at = (x, y, z = 0) => [cx + zoom * (x * C - y * S), cy + zoom * ((x * S + y * C) * FLAT - z * TALL)];
const shape = (pts, fill) => {
  pen.beginPath();
  pts.forEach((p, i) => (i ? pen.lineTo(...at(...p)) : pen.moveTo(...at(...p))));
  pen.closePath();
  pen.fillStyle = fill;
  pen.fill();
};
const limb = (pts, wide, color) => {
  pen.beginPath();
  pts.forEach((p, i) => (i ? pen.lineTo(...at(...p)) : pen.moveTo(...at(...p))));
  pen.strokeStyle = color;
  pen.lineWidth = wide * zoom;
  pen.lineCap = pen.lineJoin = 'round';
  pen.stroke();
};

function fit() {
  const phone = canvas.parentElement.offsetWidth < 560;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  const w = canvas.parentElement.offsetWidth;
  W = Math.round(w * ratio);
  H = Math.round(W * (phone ? 1.08 : 0.73));
  canvas.width = W;
  canvas.height = H;
  zoom = Math.min(W / 3.3, H / (phone ? 3.2 : 3));
  cx = W / 2;
  cy = H * (phone ? 0.67 : 0.64);
}

function drawFloor() {
  const o = HALF + RIM;
  // Shadow, then the body: two visible sides and the rim.
  shape([[-o, -o, -DEEP], [o + 0.12, -o, -DEEP], [o + 0.12, o + 0.12, -DEEP], [-o, o + 0.12, -DEEP]], 'rgb(18 17 16)');
  shape([[-o, o], [o, o], [o, o, -DEEP], [-o, o, -DEEP]], 'rgb(164 159 150)');
  shape([[o, -o], [o, o], [o, o, -DEEP], [o, -o, -DEEP]], 'rgb(216 211 202)');
  shape([[-o, -o], [o, -o], [o, o], [-o, o]], 'rgb(242 239 232)');

  // The load cells under the corners: brighter means more weight.
  const fx = pos.x / HALF; const fy = pos.y / HALF; const m = HALF + RIM / 2;
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => {
    const share = 0.25 * (1 + a * fx) * (1 + b * fy);
    pen.beginPath();
    const [px, py] = at(a * m, b * m);
    pen.ellipse(px, py, zoom * 0.06, zoom * 0.06 * FLAT, 0, 0, 7);
    pen.fillStyle = 'rgb(164 159 150)';
    pen.fill();
    pen.globalAlpha = Math.min(1, share * 1.6);
    pen.fillStyle = 'rgb(232 118 58)';
    pen.fill();
    pen.globalAlpha = 1;
  });

  shape([[-HALF, -HALF], [HALF, -HALF], [HALF, HALF], [-HALF, HALF]], 'rgb(18 17 16)');
  pen.save();
  pen.beginPath();
  [[-HALF, -HALF], [HALF, -HALF], [HALF, HALF], [-HALF, HALF]].forEach((p, i) => (i ? pen.lineTo(...at(...p)) : pen.moveTo(...at(...p))));
  pen.clip();
  const roll = ((slid.y % BEAM) + BEAM) % BEAM;
  const lap = Math.round((slid.y - roll) / BEAM);
  const gap = 0.24;
  const run = ((slid.x % gap) + gap) % gap;
  for (let i = -1; i <= Math.ceil((HALF * 2) / BEAM); i++) {
    const y0 = -HALF + i * BEAM + roll;
    const odd = Math.abs(i - lap) % 2;
    shape([[-HALF, y0 + 0.012], [HALF, y0 + 0.012], [HALF, y0 + BEAM - 0.012], [-HALF, y0 + BEAM - 0.012]], odd ? 'rgb(74 70 63)' : 'rgb(64 60 54)');
    // Marks on the belt, so you can see it run along the beam.
    for (let x = -HALF - gap + run + (odd ? gap / 2 : 0); x < HALF + gap; x += gap) {
      shape([[x, y0 + 0.045], [x + 0.03, y0 + 0.045], [x + 0.03, y0 + BEAM - 0.045], [x, y0 + BEAM - 0.045]], 'rgb(122 116 106)');
    }
  }
  pen.restore();
}

// Which way the floor is going, drawn along the two front edges.
function drawArrows() {
  const o = HALF + RIM;
  const small = W / (canvas.offsetWidth || 1);
  pen.font = `500 ${16 * small}px Barlow, sans-serif`;
  const arrow = (mid, dir, speed, name, side) => {
    const [ax, ay] = at(...mid, -DEEP);
    const down = zoom * 0.17;
    const len = Math.max(-1, Math.min(1, speed / PACE)) * 0.55;
    const from = at(mid[0] - dir[0] * len * 0.5, mid[1] - dir[1] * len * 0.5, -DEEP);
    const to = at(mid[0] + dir[0] * len * 0.5, mid[1] + dir[1] * len * 0.5, -DEEP);
    pen.strokeStyle = pen.fillStyle = 'rgb(240 137 74)';
    pen.lineWidth = 3 * small;
    pen.lineCap = 'round';
    pen.beginPath();
    if (Math.abs(len) > 0.12) {
      pen.moveTo(from[0], from[1] + down);
      pen.lineTo(to[0], to[1] + down);
      const a = Math.atan2(to[1] - from[1], to[0] - from[0]);
      [2.5, -2.5].forEach((t) => {
        pen.moveTo(to[0], to[1] + down);
        pen.lineTo(to[0] + Math.cos(a + t) * 11 * small, to[1] + down + Math.sin(a + t) * 11 * small);
      });
    } else pen.arc(ax, ay + down, 2 * small, 0, 7);
    pen.stroke();
    pen.fillStyle = 'rgb(216 211 202)';
    pen.textAlign = side < 0 ? 'right' : 'left';
    pen.fillText(name, ax + side * zoom * 0.16, ay + down + zoom * 0.17);
  };
  arrow([0, o], [1, 0], floor.x, 'Belts', -1);
  arrow([o, 0], [0, 1], floor.y, 'Beams', 1);
}

function drawWalker() {
  const f = [Math.cos(head), Math.sin(head)];
  const r = [-f[1], f[0]];
  const go = Math.min(1, pace / PACE);
  const bob = Math.abs(Math.cos(gait)) * 0.025 * go;
  const put = (fwd, side, up) => [pos.x + f[0] * fwd + r[0] * side, pos.y + f[1] * fwd + r[1] * side, up];
  const near = (side) => (r[0] * side * S + r[1] * side * C);

  const [sx, sy] = at(pos.x, pos.y);
  pen.beginPath();
  pen.ellipse(sx, sy, zoom * 0.27, zoom * 0.27 * FLAT, 0, 0, 7);
  pen.fillStyle = 'rgb(0 0 0 / .4)';
  pen.fill();

  const hip = 0.9 - 0.02 * go + bob;
  const leg = (side) => {
    const t = gait + (side > 0 ? Math.PI : 0);
    const swing = 0.42 * Math.sin(t) * go;
    const bend = (0.12 + 0.95 * Math.max(0, Math.cos(t)) ** 1.5) * go;
    const kx = Math.sin(swing) * 0.44; const kz = hip - Math.cos(swing) * 0.44;
    const ax = kx + Math.sin(swing - bend) * 0.43; const az = Math.max(0.05, kz - Math.cos(swing - bend) * 0.43);
    const c = near(side) > 0 ? 'rgb(216 211 202)' : 'rgb(164 159 150)';
    limb([put(0, side * 0.09, hip), put(kx, side * 0.1, kz), put(ax, side * 0.1, az)], 0.125, c);
    limb([put(ax, side * 0.1, az - 0.01), put(ax + 0.15, side * 0.11, az - 0.015)], 0.085, c);
  };
  const arm = (side) => {
    const swing = -0.45 * Math.sin(gait + (side > 0 ? Math.PI : 0)) * go;
    const ex = Math.sin(swing) * 0.28; const ez = 1.4 + bob - Math.cos(swing) * 0.28;
    const c = near(side) > 0 ? 'rgb(242 239 232)' : 'rgb(164 159 150)';
    const hx = ex + Math.sin(swing + 0.35 + 0.7 * go) * 0.25; const hz = ez - Math.cos(swing + 0.35 + 0.7 * go) * 0.25;
    limb([put(0, side * 0.2, 1.4 + bob), put(ex, side * 0.23, ez), put(hx, side * 0.2, hz)], 0.085, c);
  };
  const sides = near(1) > 0 ? [-1, 1] : [1, -1];
  arm(sides[0]);
  leg(sides[0]);
  leg(sides[1]);
  limb([put(0, 0, hip + 0.05), put(0.01, 0, 1.12 + bob)], 0.27, 'rgb(216 211 202)');
  limb([put(0, -0.1, 1.36 + bob), put(0, 0.1, 1.36 + bob), put(0.01, 0, 1.12 + bob), put(0, -0.1, 1.36 + bob)], 0.2, 'rgb(216 211 202)');
  arm(sides[1]);
  // Head, with the headset on the front of it.
  const facing = f[0] * S + f[1] * C;
  const skull = () => {
    const [hx, hy] = at(...put(0.02, 0, 1.68 + bob));
    pen.beginPath();
    pen.ellipse(hx, hy, zoom * 0.105, zoom * 0.128, 0, 0, 7);
    pen.fillStyle = 'rgb(242 239 232)';
    pen.fill();
  };
  limb([put(0, 0, 1.45 + bob), put(0.01, 0, 1.6 + bob)], 0.1, 'rgb(216 211 202)');
  const goggles = () => limb([put(0.12, -0.065, 1.7 + bob), put(0.12, 0.065, 1.7 + bob)], 0.095, 'rgb(232 118 58)');
  if (facing < 0) { goggles(); skull(); } else { skull(); goggles(); }
}

function paint() {
  pen.fillStyle = 'rgb(27 26 24)';
  pen.fillRect(0, 0, W, H);
  drawFloor();
  drawArrows();
  drawWalker();
  $('tm-far').textContent = `${far.toFixed(1)} m walked`;
  $('tm-off').textContent = edge ? 'Out of floor' : `${Math.round(Math.hypot(pos.x, pos.y) * 100)} cm from the middle`;
}

function step(dt) {
  if (walking && !touched) aim += dt * 0.35;
  const turn = Math.atan2(Math.sin(aim - head), Math.cos(aim - head));
  head += turn * Math.min(1, dt * 7);
  pace += ((walking && !edge ? PACE : 0) - pace) * Math.min(1, dt * 5);
  const ux = Math.cos(head) * pace; const uy = Math.sin(head) * pace;
  for (const k of ['x', 'y']) {
    if (motors) sum[k] += pos[k] * dt;
    const want = motors ? -(3.2 * pos[k] + 3.4 * sum[k]) : 0;
    floor[k] += (want - floor[k]) * Math.min(1, dt / 0.12);
    slid[k] += floor[k] * dt;
  }
  pos.x += (ux + floor.x) * dt;
  pos.y += (uy + floor.y) * dt;
  far += pace * dt;
  gait += (Math.PI * pace * dt) / 0.72;
  const lim = HALF - 0.12;
  if (Math.abs(pos.x) > lim || Math.abs(pos.y) > lim) {
    pos.x = Math.max(-lim, Math.min(lim, pos.x));
    pos.y = Math.max(-lim, Math.min(lim, pos.y));
    if (!motors && !edge) { edge = true; say(); }
  }
}

function loop(now) {
  raf = 0;
  const dt = Math.min(0.04, last ? (now - last) / 1000 : 0.016);
  last = now;
  step(dt / 2);
  step(dt / 2);
  paint();
  const still = !walking && pace < 0.01 && Math.hypot(floor.x, floor.y) < 0.004;
  if (seen && !still && !(edge && pace < 0.01 && Math.hypot(floor.x, floor.y) < 0.004)) raf = requestAnimationFrame(loop);
}
const wake = () => { if (!raf && seen) { last = 0; raf = requestAnimationFrame(loop); } };

function say() {
  $('tm-walk').textContent = walking && !edge ? 'Stop' : 'Walk';
  $('tm-walk').setAttribute('aria-pressed', String(walking && !edge));
  $('tm-motor').textContent = motors ? 'Motors on' : 'Motors off';
  $('tm-motor').setAttribute('aria-pressed', String(motors));
  $('tm-note').textContent = edge ? 'That’s the edge. Without the motors it’s just a floor. Turn them back on.'
    : !motors ? 'The floor is still, so every step takes you closer to the edge.'
    : walking ? 'The floor moves the other way at the speed you walk.'
    : 'Standing still, so the floor stands still too.';
}
const walk = (on) => {
  walking = on;
  if (on && edge) { edge = false; if (!motors) { pos = { x: 0, y: 0 }; far = 0; } }
  say();
  wake();
};
const steer = (angle) => {
  touched = true;
  aim = angle;
  // At the edge with the motors off, turning back towards the middle is allowed.
  if (edge && (Math.cos(angle) * pos.x + Math.sin(angle) * pos.y) < 0) edge = false;
  walking = true;
  say();
  wake();
};
const toward = (e) => {
  const box = canvas.getBoundingClientRect();
  const sx = ((e.clientX - box.left) / box.width) * W;
  const sy = ((e.clientY - box.top) / box.height) * H;
  // Aim from the walker's feet, back through the slanted view onto the floor.
  const [px, py] = at(pos.x, pos.y);
  const a = (sx - px) / zoom; const b = (sy - py) / zoom / FLAT;
  if (Math.hypot(a, b) < 0.05) return;
  steer(Math.atan2(-a * S + b * C, a * C + b * S));
};

canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse' || e.button) return;
  canvas.setPointerCapture(e.pointerId);
  toward(e);
});
canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && canvas.hasPointerCapture(e.pointerId)) toward(e); });
// On a touch screen a tap steers and a swipe still scrolls the page.
canvas.addEventListener('click', toward);
canvas.addEventListener('keydown', (e) => {
  const to = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (to) steer(Math.atan2(-to[0] * S + to[1] * C, to[0] * C + to[1] * S));
  else if (e.key === ' ') walk(!walking);
  else return;
  e.preventDefault();
});
$('tm-walk').addEventListener('click', () => { touched = true; walk(!(walking && !edge)); });
$('tm-motor').addEventListener('click', () => {
  motors = !motors;
  touched = true;
  sum = { x: 0, y: 0 };
  edge = false;
  walking = true;
  say();
  wake();
});

addEventListener('resize', () => { fit(); paint(); });
let began = false;
new IntersectionObserver(([e]) => {
  seen = e.isIntersecting;
  if (seen && !began) { began = true; if (!calm.matches) walk(true); }
  if (seen) wake();
}, { threshold: 0.35 }).observe(canvas);
fit();
say();
paint();
document.fonts?.ready.then(paint);

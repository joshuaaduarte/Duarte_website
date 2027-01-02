// The Lucid section on the home page: a drive unit you can run, steer and take apart.
// The model (three.js, about 155 KB) loads only when the section comes near. Until then, and
// where WebGL is missing, the picture under it stands in.
const box = document.getElementById('lucid');
const stage = box?.querySelector('.du-stage');
const canvas = stage?.querySelector('canvas');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const narrow = matchMedia('(max-width: 760px)');
const TOP = 20000;
const IDLE = 1500;
const WHOLE = -2.55; // the side Lucid shows it from

const WORDS = {
  '': 'Hold the button and watch the middle. The copper lights up, the rotor chases it, and the gears slow it all down for the wheels.',
  steer: 'Now look at the gold gears inside the rotor. They only turn when one wheel has to go faster than the other.',
  open: 'Everything sits on one line, so it slides apart from both ends. Tap a part to see what it does.',
  inverter: 'Turns the battery’s steady current into the waves that drive the motor. Lucid’s runs at more than 900 volts, on silicon carbide switches.',
  stator: 'The copper never moves. Current runs around it, and the magnetic field it makes pulls the rotor along.',
  cooling: 'Sends jets of oil onto the ends of the copper, where the heat is.',
  rotor: 'A hollow drum full of magnets. Lucid says it can reach 20,000 turns a minute.',
  differential: 'Lets the outside wheel go faster than the inside one in a corner. Lucid put it inside the rotor, before the gears, so it carries less torque and can stay small.',
  gears: 'One set for each wheel. They trade speed for torque: the motor turns seven times for every turn of the wheel.',
  housing: 'Cast aluminum that holds every part on one line, with a flat deck on top for the inverter. The whole unit weighs about 74 kg (163 lb) and makes up to 670 horsepower.',
};

if (box && canvas) {
  const say = box.querySelector('.du-say');
  const pedal = box.querySelector('.du-pedal');
  const steer = box.querySelector('.du-steer input');
  const apart = box.querySelector('.du-apart');
  const inside = box.querySelector('.du-inside');
  const names = [...box.querySelectorAll('[data-part]')];
  const nums = [...box.querySelectorAll('[data-num]')];
  let model; let asked = false; let seen = false; let raf = 0; let last = 0; let still = 0;
  let foot = false; let steered = false; let shown = false;

  const speak = () => {
    const s = model?.state;
    const text = WORDS[s?.chosen || (steered && s?.bend ? 'steer' : s?.open ? 'open' : '')];
    if (say.textContent !== text) say.textContent = text;
  };
  const show = () => {
    const { rpm, left, right } = model.state;
    [left, rpm, right].forEach((v, i) => {
      const text = (Math.round(v / 10) * 10).toLocaleString('en-US');
      if (nums[i].textContent !== text) nums[i].textContent = text;
    });
  };
  const loop = (now) => {
    raf = 0;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    const s = model.state;
    const rest = calm.matches ? 0 : IDLE;
    // It gathers speed like a car does, and coasts down when the pedal is let go.
    if (foot) s.rpm = Math.min(TOP, s.rpm + (TOP * 1.08 - s.rpm) * dt * 0.95);
    else s.rpm = rest + (s.rpm - rest) * Math.exp(-dt * 1.1);
    if (!foot && s.rpm < 5) s.rpm = 0;
    model.tick(calm.matches && !foot ? Math.max(dt, 0.05) : dt);
    show();
    still = s.rpm ? 0 : still + dt;
    if (seen && still < 1.6) raf = requestAnimationFrame(loop);
  };
  const wake = () => {
    still = 0;
    if (model && seen && !raf) { last = 0; raf = requestAnimationFrame(loop); }
  };

  // It arrives whole, as it looks on the bench, then opens up to show what is inside.
  const cut = (on) => {
    if (!model) return;
    shown = true;
    model.state.cut = on ? 1 : 0;
    inside.textContent = on ? 'See the outside' : 'See inside';
    if (!model.state.open) model.state.yaw = on ? -0.62 : WHOLE;
    wake();
  };
  const reveal = () => { if (model && !shown && seen) { shown = true; setTimeout(() => { if (model && !model.state.cut && !model.state.open) cut(true); }, 2400); } };

  const choose = (name) => {
    if (!model) return;
    model.state.chosen = model.state.chosen === name ? '' : name;
    names.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.part === model.state.chosen)));
    speak(); wake();
  };

  const load = async () => {
    if (asked) return;
    asked = true;
    try {
      const { build } = await import('./drive-model.js');
      model = build(canvas);
      model.state.rpm = calm.matches ? 0 : IDLE;
      Object.assign(model.state, { cut: calm.matches ? 1 : 0, yaw: calm.matches ? -0.62 : WHOLE });
      if (!calm.matches) inside.textContent = 'See inside';
      model.tick(0.016);
      canvas.addEventListener('webglcontextlost', () => { model = null; box.classList.remove('live'); box.classList.add('still'); });
      box.classList.add('live');
      new ResizeObserver(() => { if (model) { model.fit(); model.tick(0); wake(); } }).observe(canvas);
      wake(); reveal();
    } catch { box.classList.add('still'); /* no WebGL here: the picture stays, without its controls */ }
  };
  new IntersectionObserver(([e]) => { if (e.isIntersecting) load(); }, { rootMargin: '700px' }).observe(stage);
  new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    if (seen) { wake(); reveal(); } else { foot = false; pedal.classList.remove('down'); }
  }).observe(stage);

  const press = (on) => { if (on && model && !model.state.cut && !model.state.open && !shown) cut(true); foot = on; pedal.classList.toggle('down', on); wake(); };
  pedal.addEventListener('pointerdown', (e) => { if (e.button) return; pedal.setPointerCapture(e.pointerId); press(true); });
  ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'].forEach((n) => pedal.addEventListener(n, () => press(false)));
  pedal.addEventListener('contextmenu', (e) => e.preventDefault());
  pedal.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); press(true); } });
  pedal.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); press(false); } });
  // A screen reader or voice control sends a click with nothing held down: drive for a moment.
  pedal.addEventListener('click', (e) => { if (e.detail === 0) { press(true); setTimeout(() => press(false), 3000); } });

  steer.addEventListener('input', () => {
    if (!model) return;
    if (Math.abs(steer.value) < 8) steer.value = 0;
    model.state.bend = (steer.value / 100) * 0.2;
    steer.setAttribute('aria-valuetext', +steer.value ? `${Math.abs(steer.value)}% ${steer.value < 0 ? 'left' : 'right'}` : 'Straight');
    steered = true;
    if (model.state.chosen) choose(model.state.chosen);
    speak(); wake();
  });
  apart.addEventListener('click', () => {
    if (!model) return;
    const open = !model.state.open;
    shown = true;
    model.state.open = open ? 1 : 0; model.state.pitch = open ? 0.12 : 0.2;
    inside.hidden = open;
    model.state.yaw = open ? (narrow.matches ? -1 : -0.88) : model.state.cut ? -0.62 : WHOLE;
    steered = false;
    apart.textContent = open ? 'Put it together' : 'Take it apart';
    speak(); wake();
  });
  inside.addEventListener('click', () => cut(!model?.state.cut));
  names.forEach((b) => b.addEventListener('click', () => choose(b.dataset.part)));

  // Drag to look around, tap a part to pick it.
  let grab = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (!model || e.button) return;
    model.state.held = true;
    grab = { x: e.clientX, y: e.clientY, yaw: model.state.yaw, pitch: model.state.pitch, moved: false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!grab || !model) return;
    const dx = e.clientX - grab.x; const dy = e.clientY - grab.y;
    if (Math.hypot(dx, dy) > 6) grab.moved = true;
    if (!grab.moved) return;
    model.state.yaw = grab.yaw - dx * 0.006;
    model.state.pitch = Math.max(-0.25, Math.min(1, grab.pitch + dy * 0.005));
    wake();
  });
  canvas.addEventListener('pointerup', (e) => {
    if (grab && !grab.moved) { const name = model?.pick(e.clientX, e.clientY); if (name) choose(name); else if (model?.state.chosen) choose(model.state.chosen); }
    grab = null; if (model) model.state.held = false;
  });
  canvas.addEventListener('pointercancel', () => { grab = null; if (model) model.state.held = false; });
}

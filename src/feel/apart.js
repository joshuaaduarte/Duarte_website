// The Gambit board on the home page comes apart as the page scrolls past it. The drawing
// stays pinned while each layer lifts in turn, and the matching row in the list lights up.
// Without JavaScript, or with reduced motion, the drawing simply shows the parts apart.
// Driven here rather than with CSS scroll timelines, which older Safari and Firefox lack.
const asm = document.getElementById('asm');
const run = asm?.querySelector('.scrolly');
const phoneRun = asm?.querySelector('.ex-run');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const narrow = matchMedia('(max-width: 1040px)');

if (asm && run && phoneRun) {
  const part = (p, from, to) => {
    const t = Math.min(1, Math.max(0, (p - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };
  let shown = -1;
  let frame = 0;

  const paint = (p) => {
    const set = (name, value) => asm.style.setProperty(name, value.toFixed(4));
    set('--e1', 1 - part(p, 0.04, 0.42));
    set('--e2', 1 - part(p, 0.26, 0.6));
    set('--e3', 1 - part(p, 0.46, 0.76));
    set('--whole', 1 - part(p, 0.04, 0.46));
    set('--car', 1 - part(p, 0.7, 0.94));
    set('--notes', part(p, 0.78, 0.9));
    asm.dataset.lift = p < 0.06 ? '0' : p < 0.32 ? '1' : p < 0.54 ? '2' : p < 0.74 ? '3' : p < 0.92 ? '4' : 'all';
  };

  const target = () => {
    const box = (narrow.matches ? phoneRun : run).getBoundingClientRect();
    // The last tenth of the pinned stretch holds still, so the finished view can be read.
    const length = (box.height - innerHeight) * 0.9;
    return Math.min(1, Math.max(0, -box.top / length));
  };

  // Follow the scroll closely, with just enough lag to smooth out a mouse wheel's steps.
  const step = () => {
    const want = target();
    shown = shown < 0 || Math.abs(want - shown) < 0.002 ? want : shown + (want - shown) * 0.28;
    paint(shown);
    frame = shown === want ? 0 : requestAnimationFrame(step);
  };
  const render = asm.querySelector('#view-photo img');
  const wake = () => {
    // The hidden render loads once the drawing is close, so the switch never shows a blank.
    if (render?.loading === 'lazy' && run.getBoundingClientRect().top < innerHeight) render.loading = 'eager';
    if (!frame && !calm.matches) frame = requestAnimationFrame(step);
  };

  const setup = () => {
    asm.classList.toggle('moves', !calm.matches);
    if (calm.matches) {
      cancelAnimationFrame(frame);
      frame = 0;
      asm.removeAttribute('style');
      delete asm.dataset.lift;
    } else {
      shown = target();
      paint(shown);
    }
  };
  setup();
  calm.addEventListener('change', setup);
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', wake);
}

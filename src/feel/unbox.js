// Vision Pro packaging: scrolling past the steps plays the unboxing animation, forwards or
// backwards. The picture stays pinned and rests on each step while its text is in the middle.
// Without JavaScript, or with reduced motion, every step shows its own still instead.
const film = document.querySelector('.vp-film');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const short = matchMedia('(max-width: 1000px) and (max-height: 480px)');

if (film && !calm.matches && !short.matches) {
  const LAST = 145;
  const root = film.closest('.vp');
  const canvas = film.querySelector('canvas');
  const stage = film.querySelector('.vp-stage');
  const steps = [...film.querySelectorAll('li')];
  const rests = steps.map((s) => Number(s.dataset.at));
  const pen = canvas.getContext('2d');
  root.classList.add('moves');
  document.getElementById('unbox-h').textContent = 'Scroll to unbox it';
  const center = () => stage.style.setProperty('--mid', `${Math.max(0, (innerHeight - stage.offsetHeight) / 2)}px`);
  center();

  const size = innerWidth * Math.min(devicePixelRatio, 2) > 900 ? 'l' : 's';
  if (size === 's') { canvas.width = 640; canvas.height = 512; }

  // Pictures arrive the rests first, then every eighth, then the gaps, so an early scroll
  // still has something close to show.
  const pics = new Array(LAST + 1);
  const ready = new Set();
  const order = [...new Set([...rests, ...[8, 4, 2, 1].flatMap((gap) => {
    const list = [];
    for (let n = 1; n <= LAST; n += gap) list.push(n);
    return list;
  })])];
  const load = () => {
    let next = 0;
    const pull = () => {
      const n = order[next++];
      if (!n) return;
      const img = new Image();
      img.src = `/img/vision-pro/unbox/${size}/${String(n).padStart(3, '0')}.webp`;
      img.decode().then(() => { pics[n] = img; ready.add(n); draw(); }, () => {}).then(pull);
    };
    for (let i = 0; i < 6; i++) pull();
  };

  let want = 1;
  let shown = 1;
  let drawn = 0;
  let frame = 0;
  const draw = () => {
    const n = Math.round(shown);
    let best = 0;
    for (let d = 0; d < LAST && !best; d++) best = ready.has(n - d) ? n - d : ready.has(n + d) ? n + d : 0;
    if (!best || best === drawn) return;
    drawn = best;
    pen.drawImage(pics[best], 0, 0, canvas.width, canvas.height);
  };

  const read = () => {
    // Beside the picture the reading line is mid-window; under it, the middle of what is left.
    const beside = stage.offsetWidth < film.offsetWidth - 40;
    const line = beside ? innerHeight / 2 : (stage.offsetHeight + innerHeight) / 2;
    const mids = steps.map((s) => { const r = s.getBoundingClientRect(); return r.top + r.height / 2; });
    let near = 0;
    mids.forEach((m, i) => { if (Math.abs(m - line) < Math.abs(mids[near] - line)) near = i; });
    steps.forEach((s, i) => s.classList.toggle('now', i === near));
    if (line <= mids[0]) {
      const lead = Math.min(1, Math.max(0, 1 - (mids[0] - line) / (innerHeight * 0.6)));
      want = 1 + (rests[0] - 1) * lead;
      return;
    }
    const i = mids.findLastIndex((m) => m <= line);
    if (i === steps.length - 1) { want = rests[i]; return; }
    // Rest for a fifth of the way on either side of each step, and move in between.
    const t = Math.min(1, Math.max(0, ((line - mids[i]) / (mids[i + 1] - mids[i]) - 0.2) / 0.6));
    want = rests[i] + (rests[i + 1] - rests[i]) * t;
  };
  const tick = () => {
    read();
    shown = Math.abs(want - shown) < 0.4 ? want : shown + (want - shown) * 0.3;
    draw();
    frame = shown === want ? 0 : requestAnimationFrame(tick);
  };
  const wake = () => { if (!frame) frame = requestAnimationFrame(tick); };

  new IntersectionObserver((seen, watch) => {
    if (!seen.some((s) => s.isIntersecting)) return;
    watch.disconnect();
    load();
  }, { rootMargin: '1200px 0px' }).observe(film);
  read();
  shown = want;
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', () => { center(); wake(); });
}

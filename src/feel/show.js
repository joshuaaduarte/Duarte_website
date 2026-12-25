// On a phone the answer to a tap is often further down the page. Buttons inside
// [data-shows] bring the [data-result] of the same section into view when it is off screen.
addEventListener('click', (e) => {
  const group = e.target.closest?.('button') && e.target.closest('[data-shows]');
  if (!group) return;
  // The piece redraws on the next frame, and the result may only exist after that.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const result = group.closest('section')?.querySelector('[data-result]');
    if (!result) return;
    const r = result.getBoundingClientRect();
    const seen = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
    if (seen > Math.min(r.height, innerHeight) * 0.35) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    result.style.scrollMarginTop = '84px';
    result.scrollIntoView({ behavior: still ? 'instant' : 'smooth', block: 'start' });
  }));
});

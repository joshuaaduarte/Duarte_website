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

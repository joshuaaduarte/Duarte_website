// Links that leave the site open in a new tab, so the visitor keeps their place here.
// scripts/visits.mjs adds this to every page, so new links need nothing special.
import { isOffsite } from './lib/offsite.js';

const mark = (a) => {
  if (a.target === '_blank' || a.hasAttribute('download') || !isOffsite(a.href)) return;
  a.target = '_blank';
  a.relList.add('noopener');
  a.setAttribute('aria-description', 'Opens in a new tab');
};
document.querySelectorAll('a[href]').forEach(mark);

// Links drawn after the page loaded are caught as they are reached or pressed.
for (const type of ['focusin', 'click', 'auxclick']) {
  addEventListener(type, (e) => {
    const a = e.target.closest?.('a[href]');
    if (a) mark(a);
  }, true);
}

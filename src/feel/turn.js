// Turning to another sheet. Runs in <head>, before the new page is first drawn.
// A project picture that is on both pages is carried across.
// Otherwise the pages cross-fade. Browsers without view transitions simply load the page.
(() => {
  const KEY = 'jd-turn';
  const seen = (el) => {
    const r = el.getBoundingClientRect();
    return r.width > 60 && r.height > 60 && r.bottom > 40 && r.top < innerHeight - 40;
  };
  const first = () => [...document.querySelectorAll('main img')].find(seen);
  const linked = (path) => {
    for (const a of document.querySelectorAll('main a[href]')) {
      if (new URL(a.href).pathname !== path) continue;
      const img = a.querySelector('img') || a.closest('.item')?.querySelector('img');
      if (img && seen(img)) return img;
    }
  };
  // A turn is cut short when the next page has not opted in, like the toolbox. That is fine.
  const settle = (vt, fn) => {
    vt.ready.catch(() => {});
    vt.finished.then(fn, fn);
  };
  const name = (img) => { if (img) img.style.viewTransitionName = 'part'; return !!img; };

  addEventListener('pageswap', (e) => {
    if (!e.viewTransition || !e.activation?.entry?.url) return;
    const to = new URL(e.activation.entry.url).pathname;
    let past = null;
    try { past = JSON.parse(sessionStorage.getItem(KEY)); } catch { /* storage is blocked */ }
    // Going back to the page this picture came from, or on to a page it leads to.
    const home = past?.part && past.from === to && past.to === location.pathname;
    const img = home ? first() : linked(to);
    const part = name(img);
    try { sessionStorage.setItem(KEY, JSON.stringify({ from: location.pathname, to, part, home })); } catch { /* storage is blocked */ }
    settle(e.viewTransition, () => { if (img) img.style.viewTransitionName = ''; });
  });

  addEventListener('pagereveal', (e) => {
    if (!e.viewTransition) return;
    let past = null;
    try { past = JSON.parse(sessionStorage.getItem(KEY)); } catch { /* storage is blocked */ }
    if (past?.to !== location.pathname) past = null;
    const img = past?.part ? (past.home ? linked(past.from) : first()) : null;
    name(img);
    settle(e.viewTransition, () => {
      if (img) img.style.viewTransitionName = '';
    });
  });
})();

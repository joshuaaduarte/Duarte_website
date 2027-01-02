// The parts of the controls that CSS cannot do yet. Plain script, no setup: it works on
// anything that is on the page now or added later. The look is in controls.css.
(() => {
  // Sliders: how much of the bar is filled. Values are also set by the page itself (presets,
  // reset, a linked number box), so every slider is read again after anything happens.
  const fill = () => {
    for (const s of document.querySelectorAll('input[type=range]')) {
      const min = +s.min || 0, max = s.max === '' ? 100 : +s.max;
      const p = max > min ? (s.value - min) / (max - min) : 0;
      // The handle's middle travels the width of the bar less one handle.
      const at = `calc(12px + ${p.toFixed(4)} * (100% - 24px))`;
      if (s.style.getPropertyValue('--at') !== at) s.style.setProperty('--at', at);
    }
  };
  let due = 0;
  const soon = () => { if (!due) due = requestAnimationFrame(() => { due = 0; fill(); }); };
  // Twice, because the interactive pieces redraw one frame after the event.
  const after = () => { soon(); setTimeout(soon, 60); };
  for (const e of ['input', 'change', 'click', 'keyup', 'reset']) addEventListener(e, after, true);
  // A piece that redraws also wipes the style it does not know about. Put it back before the next paint.
  new MutationObserver((list) => { if (list.some((m) => m.addedNodes.length || m.target.type === 'range')) fill(); })
    .observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
  fill();

  // Number with a button on each side: the first lowers, the last raises. Holding repeats.
  let hold = 0;
  const step = (b) => {
    const box = b.parentElement.querySelector('input');
    if (!box || box.disabled) return;
    const was = box.value;
    if (b === b.parentElement.firstElementChild) box.stepDown(); else box.stepUp();
    if (box.value === was) return;
    box.dispatchEvent(new Event('input', { bubbles: true }));
    box.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const stop = () => { clearTimeout(hold); hold = 0; };
  const of = (e) => e.target.closest?.('.k-step>button:not([data-own])');
  let held = false;
  addEventListener('pointerdown', (e) => {
    const b = of(e);
    if (!b || e.button) return;
    held = false;
    const again = () => { held = true; step(b); hold = setTimeout(again, 90); };
    hold = setTimeout(again, 420);
  });
  for (const e of ['pointerup', 'pointercancel', 'blur']) addEventListener(e, stop);
  addEventListener('pointerout', (e) => { if (hold && of(e)) stop(); });
  addEventListener('contextmenu', (e) => { if (hold) { e.preventDefault(); } });
  addEventListener('click', (e) => { const b = of(e); if (b && !held) step(b); held = false; });
})();

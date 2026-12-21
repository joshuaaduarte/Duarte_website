import { DCLogic, mount } from './runtime.js';

// times in minutes after midnight; fixed blocks never move
const DAY = [
  { n: 'Workout', s: 360, d: 60 },
  { n: 'Commute', s: 435, d: 25 },
  { n: 'Deep work', s: 465, d: 225, long: true },
  { n: 'Lunch', s: 720, d: 45, flex: true },
  { n: 'Meetings', s: 780, d: 120, fixed: true },
  { n: 'Errands', s: 915, d: 45, flex: true },
  { n: 'Reading', s: 975, d: 45, flex: true },
  { n: 'Dog walk', s: 1050, d: 30, flex: true }
];
const DS = 330, DE = 1110;
const hm = t => { const h = Math.floor(t / 60), m = Math.round(t % 60); return ((h + 11) % 12 + 1) + ':' + (m < 10 ? '0' : '') + m; };
function plan(over, shift) {
  const fixed = DAY.filter(b => b.fixed);
  let t = 0;
  const out = DAY.map(b => {
    const len = b.d + (b.long ? over : 0);
    let s = b.s;
    if (shift && b.flex) {
      s = Math.max(b.s, t);
      fixed.forEach(f => { if (s < f.s + f.d && s + len > f.s) s = f.s + f.d; });
    }
    if (!b.fixed) t = Math.max(t, s + len);
    return { n: b.n, fixed: !!b.fixed, flex: !!b.flex, long: !!b.long, ps: b.s, pd: b.d, s, d: len };
  });
  out.forEach(a => { a.clash = out.some(b => b !== a && a.s < b.s + b.d && b.s < a.s + a.d); });
  return out;
}
class Component extends DCLogic {
  constructor(p) {
    super(p); this.state = { over: 45, shift: true };
    this.viewRef = el => { if (el) { this.view = el; this.paint(); } };
  }
  paint() {
    const el = this.view; if (!el) return;
    const nw = el.clientWidth > 0 && el.clientWidth < 620;
    const W = nw ? 400 : 1300, L = nw ? 12 : 110, R = 14, H = nw ? 270 : 230, fs = nw ? 12 : 12;
    const x = t => L + (t - DS) / (DE - DS) * (W - L - R);
    const out = plan(this.state.over, this.state.shift);
    const y1 = nw ? 44 : 40, y2 = nw ? 158 : 130, bh = nw ? 56 : 54;
    let g = '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" font-family="JetBrains Mono, monospace" font-size="' + fs + '">';
    for (let t = 360; t <= 1080; t += nw ? 180 : 60) g += '<line x1="' + x(t).toFixed(1) + '" x2="' + x(t).toFixed(1) + '" y1="24" y2="' + (H - 24) + '" stroke="#2C2A27"/><text x="' + x(t).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" fill="#A49F96" font-size="11">' + hm(t).replace(':00', '') + (t < 720 ? 'a' : 'p') + '</text>';
    const lab = (y, s, c) => nw ? '<text x="' + L + '" y="' + (y - 8) + '" fill="' + c + '">' + s + '</text>' : '<text x="16" y="' + (y + bh / 2 + 4) + '" fill="' + c + '">' + s + '</text>';
    g += lab(y1, 'PLANNED', '#A49F96') + lab(y2, 'ACTUAL', '#F0894A');
    const box = (s, d, y, fill, st, tc, n, dash) => {
      const w = x(s + d) - x(s), need = n.length * 7.6 + 8;
      let r = '<rect x="' + x(s).toFixed(1) + '" y="' + y + '" width="' + w.toFixed(1) + '" height="' + bh + '" fill="' + fill + '" stroke="' + st + '" stroke-width="1.5"' + (dash ? ' stroke-dasharray="4 3"' : '') + '/>';
      const cx = (x(s) + w / 2).toFixed(1), cy = y + bh / 2;
      if (w >= need) r += '<text x="' + cx + '" y="' + (cy + 4) + '" text-anchor="middle" fill="' + tc + '">' + n + '</text>';
      else if (bh >= need || !nw) r += '<text transform="translate(' + cx + ' ' + cy + ') rotate(-90)" text-anchor="middle" dy="4" font-size="' + Math.min(11, 11 * (bh - 4) / (n.length * 6.8)).toFixed(1) + '" fill="' + tc + '">' + n + '</text>';
      return r;
    };
    out.forEach(b => { g += box(b.ps, b.pd, y1, '#1B1A18', '#5A564F', '#D8D3CA', b.n, b.flex); });
    out.forEach(b => {
      const moved = b.s !== b.ps;
      if (moved) g += '<line x1="' + x(b.ps + b.pd / 2).toFixed(1) + '" y1="' + (y1 + bh) + '" x2="' + x(b.s + b.d / 2).toFixed(1) + '" y2="' + y2 + '" stroke="#F0894A" stroke-dasharray="3 3"/>';
      g += box(b.s, b.long ? b.pd : b.d, y2, b.clash ? '#5A2A12' : moved ? '#2B1C12' : '#1B1A18', b.clash || moved ? '#F0894A' : '#D8D3CA', '#F2EFE8', b.n, b.flex);
      if (b.long && b.d > b.pd) g += '<rect x="' + x(b.s + b.pd).toFixed(1) + '" y="' + y2 + '" width="' + (x(b.s + b.d) - x(b.s + b.pd)).toFixed(1) + '" height="' + bh + '" fill="#F0894A" fill-opacity="' + (b.clash ? 0.6 : 0.9) + '"/>';
    });
    el.innerHTML = g + '</svg>';
  }
  renderVals() {
    const { over, shift } = this.state;
    setTimeout(() => this.paint(), 0);
    const out = plan(over, shift);
    const clash = out.filter(b => b.clash), moved = out.filter(b => b.s !== b.ps);
    const list = a => { const n = a.map(b => b.n.toLowerCase()); return n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1]; };
    let verdict;
    if (!over) verdict = 'On plan. Nothing to decide.';
    else if (clash.length) verdict = 'Left alone, deep work and lunch claim the same time. You would find out at noon.';
    else if (!moved.length) verdict = 'Deep work ran ' + over + ' min long, and the gap before lunch absorbed it. Slack in a day works like clearance in a stack.';
    else verdict = 'Deep work ran ' + over + ' min long. ' + list(moved).replace(/^./, c => c.toUpperCase()) + (moved.length > 1 ? ' slide' : ' slides') + '; meetings stay put.';
    return {
      rootCls: 'hz' + (this.props.embed ? ' emb' : ''),
      viewRef: this.viewRef, aria: 'Planned blocks above, actual blocks below. ' + verdict,
      over, overLabel: over + ' min', onOver: e => this.setState({ over: +e.target.value }),
      shiftCls: 'ubtn' + (shift ? ' on' : ''), leaveCls: 'ubtn' + (shift ? '' : ' on'), shiftOn: shift ? 'true' : 'false', leaveOn: shift ? 'false' : 'true',
      doShift: () => this.setState({ shift: true }), doLeave: () => this.setState({ shift: false }),
      verdict,
      rows: out.map(b => {
        const dv = b.long ? b.d - b.pd : b.s - b.ps;
        return { n: b.n, p: hm(b.ps), a: hm(b.s), d: dv ? '+' + dv + ' min' : '0', cls: dv || b.clash ? 'bad' : 'dim',
          v: b.clash ? 'Overlap, not resolved' : b.long && dv ? 'Ran long' : dv ? 'Moved' : b.fixed ? 'Fixed' : 'As planned' };
      })
    };
  }
}

mount('H-Aucosto', Component, { embed: true });

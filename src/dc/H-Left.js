import { DCLogic, mount } from './runtime.js';

// ft and mph. Made-up rounds: equal distances appear with different speeds on purpose.
const R = [[300, 30], [180, 30], [300, 50], [350, 40], [440, 60], [220, 25], [350, 55], [180, 21]];
const FPS = 1.46667, PATH = 46, ACC = 6.6, CLEAR = Math.sqrt(2 * PATH / ACC), NEED = CLEAR + 1.5;
const gap = r => r[0] / (r[1] * FPS);
class Component extends DCLogic {
  constructor(p) {
    super(p); this.state = { i: 0, act: null, log: [], end: false }; this.t0 = 0; this.raf = 0;
    this.viewRef = el => { if (el) { this.view = el; this.start(); } };
  }
  start() { this.t0 = performance.now(); if (!this.raf) this.raf = requestAnimationFrame(t => this.tick(t)); }
  tick(now) {
    this.raf = 0; if (!this.view || !this.view.isConnected) return;
    const T = Math.max(0, (now - this.t0) / 1000); this.draw(T);
    const r = R[this.state.i], stop = this.state.end || (this.state.act && T > Math.max(gap(r), CLEAR) + 0.8);
    if (!stop) this.raf = requestAnimationFrame(t => this.tick(t));
  }
  draw(T) {
    const nw = this.view.clientWidth < 520, W = 760, H = 260, X0 = 120, S = 1.25;
    const r = R[this.state.i], act = this.state.act, v = r[1] * FPS;
    // before deciding: 1.6 s approach up to the line, then hold 0.9 s, repeat
    let d;
    if (act) d = r[0] - v * T; else { const c = T % 2.5; d = r[0] + v * Math.max(0, 1.6 - c); }
    const x = X0 + d * S, fs = nw ? 22 : 12;
    let k = act === 'go' ? Math.min(1, 0.5 * ACC * T * T / PATH) : 0;
    const a = k * Math.PI / 2, px = 88 + 34 * Math.sin(a) , py = 172 - 118 * k;
    let g = '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" font-family="JetBrains Mono, monospace" font-size="' + fs + '">';
    g += '<rect x="0" y="80" width="' + W + '" height="116" fill="#1B1A18"/><rect x="' + (X0 - 34) + '" y="0" width="68" height="80" fill="#1B1A18"/>';
    g += '<line x1="0" y1="138" x2="' + W + '" y2="138" stroke="#F0894A" stroke-opacity=".5" stroke-dasharray="14 10"/><line x1="0" y1="196" x2="' + W + '" y2="196" stroke="#5A564F"/><path d="M0 80H' + (X0 - 34) + 'V0M' + (X0 + 34) + ' 0V80H' + W + '" fill="none" stroke="#5A564F"/>';
    const lx = X0 + r[0] * S;
    g += '<line x1="' + lx + '" y1="70" x2="' + lx + '" y2="150" stroke="#A49F96" stroke-dasharray="4 4"/><path d="M' + X0 + ' 218H' + lx + 'M' + X0 + ' 212v12M' + lx + ' 212v12" stroke="#A49F96" fill="none"/><text x="' + ((X0 + lx) / 2) + '" y="' + (nw ? 246 : 238) + '" text-anchor="middle" fill="#D8D3CA">' + r[0] + ' FT</text>';
    if (act) g += '<text x="' + (W - 14) + '" y="' + (nw ? 40 : 34) + '" text-anchor="end" fill="#F0894A">' + r[1] + ' MPH · ' + gap(r).toFixed(1) + ' S</text>';
    if (x > -40 && x < W + 40) g += '<g transform="translate(' + x.toFixed(1) + ' 109)"><rect x="0" y="-12" width="44" height="24" rx="5" fill="#D8D3CA"/><rect x="10" y="-9" width="10" height="18" fill="#5A564F"/></g>';
    g += '<g transform="translate(' + (k ? px.toFixed(1) : 88) + ' ' + (k ? py.toFixed(1) : 168) + ') rotate(' + (-90 * Math.min(1, k * 1.6)).toFixed(1) + ')"><rect x="-22" y="-12" width="44" height="24" rx="5" fill="#F0894A"/><rect x="2" y="-9" width="10" height="18" fill="#5A2A12"/></g>';
    this.view.innerHTML = g + '</svg>';
  }
  decide(act) {
    const r = R[this.state.i], t = gap(r), safe = t >= NEED; let res, ok = false;
    if (act === 'go') { if (safe) { res = 'Good call'; ok = true; } else if (t > CLEAR) res = 'Clear by only ' + (t - CLEAR).toFixed(1) + ' s'; else res = 'It got there first'; }
    else { if (safe) res = 'Safe, but you had time'; else { res = 'Good call'; ok = true; } }
    this.setState({ act, log: this.state.log.concat([{ i: this.state.i + 1, d: r[0] + ' ft', v: r[1] + ' mph', t: t.toFixed(1) + ' s', a: act === 'go' ? 'Go' : 'Wait', r: res, cls: ok || act === 'wait' ? '' : 'bad', ok }]) });
    this.start();
  }
  renderVals() {
    const { i, act, log, end } = this.state, r = R[i], last = log[log.length - 1], n = log.filter(l => l.ok).length;
    let msg = 'Car coming. Go, or wait for it to pass?';
    if (act && last) msg = last.r + '. The gap was ' + last.t + ', and you needed ' + NEED.toFixed(1) + '.';
    if (end) msg = 'You matched the sensor on ' + n + ' of ' + R.length + ' rounds.';
    return {
      rootCls: 'hz' + (this.props.embed ? ' emb' : ''), viewRef: this.viewRef,
      aria: 'Road seen from above. Oncoming car is ' + r[0] + ' feet away.' , asking: !act && !end, told: !!act || end,
      go: () => this.decide('go'), wait: () => this.decide('wait'),
      nextLabel: end ? 'Play again' : i === R.length - 1 ? 'See the score' : 'Next car',
      next: () => { if (end) this.setState({ i: 0, act: null, log: [], end: false }); else if (i === R.length - 1) this.setState({ end: true, act: null }); else this.setState({ i: i + 1, act: null }); this.start(); },
      msg, prog: end ? n + ' / ' + R.length : 'Round ' + (i + 1) + ' of ' + R.length, log, hasLog: log.length > 0
    };
  }
}

mount('H-Left', Component, { embed: true });

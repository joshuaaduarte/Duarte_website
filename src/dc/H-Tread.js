import { DCLogic, mount } from './runtime.js';

const A = 1.2, TAU = 0.3, WALK = 0.9;
class Component extends DCLogic {
constructor(props) {
super(props);
this.p = { x: 0.22, y: -0.12, vx: 0, vy: 0 };
this.hist = [];
this.k = 2.5; this.walk = false; this.last = 0; this.acc = 0;
this.state = { tick: 0, k: 25, walk: false };
this.padRef = (el) => { if (!el) return; this.pel = el; if (!el._hz) { el._hz = 1;
const hit = (e) => { const r = el.getBoundingClientRect(); const u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height; const x = (u * 400 - 200) / 150 * (A / 2), y = (v * 400 - 200) / 150 * (A / 2); const m = A / 2 * 0.92; this.p.x = Math.max(-m, Math.min(m, x)); this.p.y = Math.max(-m, Math.min(m, y)); this.run(); };
el.addEventListener('pointerdown', hit); }
this.paint(); this.run(); };
this.traceRef = (el) => { this.tel = el; this.paint(); };
}
run() { if (this.raf) return; this.last = 0; const loop = (ts) => { if (!this.pel || !this.pel.isConnected) { this.raf = 0; return; }
const dt = this.last ? Math.min(0.05, (ts - this.last) / 1000) : 0.016; this.last = ts; this.step(dt); this.paint();
this.acc += dt; if (this.acc > 0.12) { this.acc = 0; this.setState({ tick: this.state.tick + 1 }); }
const p = this.p, quiet = !this.walk && Math.hypot(p.x, p.y) < 0.002 && Math.hypot(p.vx, p.vy) < 0.002;
if (quiet) { this.raf = 0; this.setState({ tick: this.state.tick + 1 }); return; }
this.raf = requestAnimationFrame(loop); };
this.raf = requestAnimationFrame(loop); }
step(dt) { const p = this.p, n = 4, h = dt / n; for (let i = 0; i < n; i++) { const ux = 0, uy = this.walk ? -WALK : 0;
p.vx += (-this.k * p.x - p.vx) / TAU * h; p.vy += (-this.k * p.y - p.vy) / TAU * h; p.x += (ux + p.vx) * h; p.y += (uy + p.vy) * h; }
const m = A / 2; p.x = Math.max(-m, Math.min(m, p.x)); p.y = Math.max(-m, Math.min(m, p.y));
this.hist.push(Math.hypot(p.x, p.y)); if (this.hist.length > 480) this.hist.shift(); }
cells() { const p = this.p, fx = 2 * p.x / A, fy = 2 * p.y / A; return [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(c => 25 * (1 + c[0] * fx) * (1 + c[1] * fy)); }
paint() {
const p = this.p, s = 150 / (A / 2), X = 200 + p.x * s, Y = 200 + p.y * s, c = this.cells();
if (this.pel) { let o = '<svg viewBox="0 0 400 400" style="display:block;width:100%;height:auto;border:1px solid #5A564F;background:#161514" fill="none" font-family="JetBrains Mono, monospace" font-size="11">';
o += '<rect x="50" y="50" width="300" height="300" stroke="#D8D3CA" stroke-width="1.5" fill="#1B1A18"/>';
o += '<path d="M200 40v320M40 200h320" stroke="#5A564F" stroke-dasharray="10 4 2 4"/><circle cx="200" cy="200" r="30" stroke="#5A564F" stroke-dasharray="3 4"/>';
[[50, 50], [350, 50], [50, 350], [350, 350]].forEach((q, i) => { const r = 6 + c[i] * 0.28; o += '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="' + r.toFixed(1) + '" fill="#161514" stroke="#F2EFE8" stroke-width="1.5"/><text x="' + q[0] + '" y="' + (q[1] < 200 ? q[1] - r - 6 : q[1] + r + 15) + '" fill="#A49F96" text-anchor="middle">' + c[i].toFixed(0) + '%</text>'; });
const sp = Math.hypot(p.vx, p.vy); if (sp > 0.02) { const ax = X + p.vx / sp * Math.min(60, sp * 70), ay = Y + p.vy / sp * Math.min(60, sp * 70); o += '<path d="M' + X.toFixed(1) + ' ' + Y.toFixed(1) + 'L' + ax.toFixed(1) + ' ' + ay.toFixed(1) + '" stroke="#A49F96" stroke-width="2"/>'; }
o += '<circle cx="' + X.toFixed(1) + '" cy="' + Y.toFixed(1) + '" r="13" fill="#2B1C12" stroke="#F0894A" stroke-width="2"/><circle cx="' + X.toFixed(1) + '" cy="' + Y.toFixed(1) + '" r="2.5" fill="#F0894A"/>';
o += '<text x="200" y="392" fill="#A49F96" text-anchor="middle">TOP VIEW \u00B7 CORNERS SHOW SHARE OF WEIGHT</text></svg>'; this.pel.innerHTML = o; }
if (this.tel) { const h = this.hist, W = 480, H = 90; let d = ''; h.forEach((v, i) => { d += (i ? 'L' : 'M') + (i / 479 * W).toFixed(1) + ' ' + (H - 8 - Math.min(1, v / 0.6) * (H - 16)).toFixed(1); });
this.tel.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" style="display:block;width:100%;height:auto;border:1px solid #5A564F;background:#161514" fill="none" font-family="JetBrains Mono, monospace" font-size="9"><path d="M0 ' + (H - 8) + 'H' + W + '" stroke="#5A564F"/>' + (d ? '<path d="' + d + '" stroke="#F0894A" stroke-width="1.6"/>' : '') + '<text x="6" y="13" fill="#A49F96">DISTANCE FROM CENTER \u00B7 LAST 8 S</text></svg>'; }
}
renderVals() {
const s = this.state, p = this.p, z = 1 / (2 * Math.sqrt(this.k * TAU));
let note = z >= 1 ? 'Gentle. It brings you back without overshooting, but slowly, and a steady walker rides well ahead of center.' : z > 0.5 ? 'A good middle. Quick to recover with barely any overshoot.' : 'Twitchy. It snaps you back, shoots past center and rings. On a real patient that is the setting you tune away from.';
if (s.walk) note += ' Walking steadily at ' + WALK + ' m/s, this gain leaves you about ' + (WALK / this.k * 100).toFixed(0) + ' cm ahead of center.';
return {
rootCls: this.props.embed ? 'hz emb' : 'hz', padRef: this.padRef, traceRef: this.traceRef,
btns: [
{ label: s.walk ? 'Stop walking' : 'Walk forward', on: s.walk, cls: 'zbtn' + (s.walk ? ' on' : ''), go: () => { this.walk = !this.walk; this.setState({ walk: this.walk }); this.run(); } },
{ label: 'Step left', on: false, cls: 'zbtn', go: () => { this.p.x = Math.max(-0.55, this.p.x - 0.3); this.run(); } },
{ label: 'Step right', on: false, cls: 'zbtn', go: () => { this.p.x = Math.min(0.55, this.p.x + 0.3); this.run(); } }
],
kRaw: String(s.k), kTxt: (s.k / 10).toFixed(1), setK: (e) => { const v = Math.max(5, Math.min(120, +e.target.value || 25)); this.k = v / 10; this.setState({ k: v }); },
off: (Math.hypot(p.x, p.y) * 100).toFixed(0), spd: Math.hypot(p.vx, p.vy).toFixed(2), note
};
}
}

mount('H-Tread', Component, { embed: true });

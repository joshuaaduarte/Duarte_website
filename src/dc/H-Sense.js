import { DCLogic, mount } from './runtime.js';

const P = 2.25, H0 = 0.35, TH = 0.08, FILES = 'abcdefgh';
const field = (d, z) => Math.pow(H0, 3) / Math.pow(d * d + (H0 + z) * (H0 + z), 1.5);
class Component extends DCLogic {
constructor(props) {
super(props);
this.m = { x: 4.5 * P, y: 3.5 * P };
this.state = { tick: 0, z: 22, hall: true, chain: true, e: 15 };
this.padRef = (el) => { if (!el) return; this.pel = el; if (!el._hz) { el._hz = 1; let down = false;
const mv = (e) => { const r = el.getBoundingClientRect(); const u = (e.clientX - r.left) / r.width * 400, v = (e.clientY - r.top) / r.height * 400; this.m.x = Math.max(0, Math.min(18, (u - 20) / 20)); this.m.y = Math.max(0, Math.min(18, (v - 20) / 20)); this.paint(); this.setState({ tick: this.state.tick + 1 }); };
el.addEventListener('pointerdown', (e) => { down = true; try { el.setPointerCapture(e.pointerId); } catch (x) {} mv(e); });
el.addEventListener('pointermove', (e) => { if (down) mv(e); });
const up = () => { down = false; }; el.addEventListener('keydown', (e) => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!k) return; e.preventDefault(); this.m.x = Math.max(0, Math.min(18, this.m.x + k[0] * 0.25)); this.m.y = Math.max(0, Math.min(18, this.m.y + k[1] * 0.25)); this.paint(); this.setState({ tick: this.state.tick + 1 }); }); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); }
this.paint(); };
this.stackRef = (el) => { this.sel = el; this.paint(); };
}
read() { const z = this.state.z / 100; let best = { v: 0, c: 0, r: 0 }, second = 0; const all = [];
for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const sx = (c + 0.5) * P, sy = (r + 0.5) * P; const v = field(Math.hypot(sx - this.m.x, sy - this.m.y), z); all.push({ c, r, v }); if (v > best.v) { second = best.v; best = { v, c, r }; } else if (v > second) second = v; }
return { all, best, second, z }; }
offsets() { const e = this.state.e / 100; return [0, 1, 2, 3, 4, 5, 6, 7].map(c => this.state.chain ? Math.floor(c / 2) * e : (c % 2 ? e / 2 : -e / 2) * (c < 2 ? 0 : 1)); }
paint() {
const s = this.state;
if (this.pel) { const R = this.read(); let o = '<svg viewBox="0 0 400 400" style="display:block;width:100%;height:auto;border:1px solid #5A564F;background:#161514" fill="none" font-family="JetBrains Mono, monospace" font-size="10">';
for (let i = 0; i <= 8; i++) { const q = 20 + i * 45; o += '<path d="M' + q + ' 20V380M20 ' + q + 'H380" stroke="#2C2A27"/>'; }
o += '<rect x="20" y="20" width="360" height="360" stroke="#5A564F" stroke-width="1.5"/>';
R.all.forEach(a => { const cx = 20 + (a.c + 0.5) * 45, cy = 20 + (a.r + 0.5) * 45; const on = a.v > TH; const rad = s.hall ? 2.5 + Math.min(1, a.v / 0.5) * 16 : (on ? 12 : 2.5); o += '<circle cx="' + cx + '" cy="' + cy + '" r="' + rad.toFixed(1) + '" fill="' + (on ? '#F0894A' : '#5A564F') + '"' + (on ? '' : ' opacity="0.9"') + '/>'; });
for (let i = 0; i < 8; i++) { o += '<text x="' + (20 + (i + 0.5) * 45) + '" y="394" fill="#A49F96" text-anchor="middle">' + FILES[i] + '</text><text x="9" y="' + (24 + (i + 0.5) * 45) + '" fill="#A49F96" text-anchor="middle">' + (8 - i) + '</text>'; }
const mx = 20 + this.m.x * 20, my = 20 + this.m.y * 20;
o += '<circle cx="' + mx.toFixed(1) + '" cy="' + my.toFixed(1) + '" r="17" stroke="#F2EFE8" stroke-width="2" fill="rgba(18,17,16,.35)"/><path d="M' + (mx - 6).toFixed(1) + ' ' + my.toFixed(1) + 'h12M' + mx.toFixed(1) + ' ' + (my - 6).toFixed(1) + 'v12" stroke="#F2EFE8" stroke-width="1.5"/>';
this.pel.innerHTML = o + '</svg>'; }
if (this.sel) { const off = this.offsets(), k = 90, W = 520, x0 = 40, pitch = 60; let o = '<svg viewBox="0 0 ' + W + ' 178" style="display:block;width:100%;height:auto;border:1px solid #5A564F;background:#161514" fill="none" font-family="JetBrains Mono, monospace" font-size="13">';
off.forEach((d, c) => { const xi = x0 + c * pitch, xa = xi + d * k, bad = Math.abs(d) > 0.1; o += '<path d="M' + xi + ' 30V150" stroke="#5A564F" stroke-dasharray="4 4"/><path d="M' + xa.toFixed(1) + ' 44V136" stroke="' + (bad ? '#F0894A' : '#F2EFE8') + '" stroke-width="2"/>';
[60, 90, 120].forEach(y => { o += '<circle cx="' + xa.toFixed(1) + '" cy="' + y + '" r="4" fill="#161514" stroke="' + (bad ? '#F0894A' : '#F2EFE8') + '" stroke-width="1.5"/>'; });
o += '<text x="' + xi + '" y="22" fill="#A49F96" text-anchor="middle">' + (c + 1) + '</text><text x="' + xi + '" y="166" fill="' + (bad ? '#F0894A' : '#A49F96') + '" text-anchor="middle">' + (d >= 0 ? '+' : '\u2212') + Math.abs(d).toFixed(2) + '</text>'; });
o += '</svg>'; this.sel.innerHTML = o; }
}
renderVals() {
const s = this.state, R = this.read(), b = R.best, name = FILES[b.c] + (8 - b.r), seen = b.v > TH, off = this.offsets();
if (this.pel) setTimeout(() => this.paint(), 0);
const amb = seen && R.second > TH;
let note = !seen ? 'No sensor is over the threshold. A piece left between squares, or under too thick a top, simply is not there as far as the board knows.' : amb ? 'Two sensors are over the threshold at once. A Hall grid can still pick the stronger one. On-off switches could not tell you which.' : s.hall ? 'One clear winner. Because the reading is a number and not just on or off, the board can also tell how well centered the piece is.' : 'On or off is all a reed switch gives. It works, but you learn nothing about how close the piece is to the edge of working.';
if (Math.abs(s.z - 22) < 1) note += ' This is the 0.22 in sheet from day 43.';
return {
rootCls: this.props.embed ? 'hz emb' : 'hz', padRef: this.padRef, stackRef: this.stackRef,
modes: [{ label: 'Hall effect sensors', on: s.hall, cls: 'zbtn' + (s.hall ? ' on' : ''), go: () => this.setState({ hall: true }) }, { label: 'Reed switches', on: !s.hall, cls: 'zbtn' + (!s.hall ? ' on' : ''), go: () => this.setState({ hall: false }) }],
zRaw: String(s.z), zTxt: (s.z / 100).toFixed(2), setZ: (e) => this.setState({ z: Math.max(5, Math.min(45, +e.target.value || 22)) }),
sq: name, sqNote: 'file ' + FILES[b.c] + ', rank ' + (8 - b.r),
rd: s.hall ? (b.v * 100).toFixed(0) + '%' : (seen ? '1' : '0'), rdNote: s.hall ? 'of a bare magnet touching the sensor' : 'on or off',
says: seen ? 'Piece on ' + name : 'Empty', saysNote: seen ? (amb ? 'two sensors triggered' : 'one sensor triggered') : 'nothing over the threshold',
note,
ways: [{ label: 'Chain a 2 × 2 template', on: s.chain, cls: 'zbtn' + (s.chain ? ' on' : ''), go: () => this.setState({ chain: true }) }, { label: 'Place every section from one edge', on: !s.chain, cls: 'zbtn' + (!s.chain ? ' on' : ''), go: () => this.setState({ chain: false }) }],
eRaw: String(s.e), eTxt: (s.e / 100).toFixed(2), setE: (e) => this.setState({ e: Math.max(0, Math.min(20, +e.target.value || 0)) }),
far: Math.abs(off[7]).toFixed(2), redo: String(off.filter(d => Math.abs(d) > 0.1).length)
};
}
}

mount('H-Sense', Component, { embed: true });

import { DCLogic, mount } from './runtime.js';

const L = 257.3, H0 = 15, PITCH = 25.4 / 20, W = 9 * 9.81;
function geo(t) { const h = H0 + t, x = Math.sqrt(L * L - h * h), x0 = Math.sqrt(L * L - H0 * H0); return { h, x, th: Math.asin(h / L), turns: (x0 - x) / PITCH, f: W / Math.tan(Math.asin(h / L)) }; }
function fig(t) {
const g = geo(t), k = 1.25, bx = 70, by = 330, x = g.x * k, h = g.h * k, full = L * k;
const top = by - h;
let o = '<svg viewBox="0 0 480 400" style="display:block;width:100%;height:auto;border:1px solid #5A564F;background:#161514" fill="none" font-family="JetBrains Mono, monospace" font-size="10">';
o += '<rect x="' + (bx - 22) + '" y="' + by + '" width="' + (full + 44) + '" height="16" stroke="#D8D3CA" stroke-width="1.5" fill="#1B1A18"/>';
o += '<rect x="' + (bx - 22) + '" y="' + (top - 10) + '" width="' + (full + 44) + '" height="10" stroke="#D8D3CA" stroke-width="1.5" fill="#1B1A18"/>';
o += '<path d="M' + (bx + full * 0.35) + ' ' + (by + 8) + 'H' + (bx + full + 60) + '" stroke="#A49F96" stroke-dasharray="3 3"/>';
o += '<path d="M' + bx + ' ' + by + 'L' + (bx + x) + ' ' + top + 'M' + bx + ' ' + top + 'L' + (bx + x) + ' ' + by + '" stroke="#F2EFE8" stroke-width="5" stroke-linecap="round"/>';
o += '<rect x="' + (bx + x - 12) + '" y="' + (by - 6) + '" width="24" height="20" fill="#2B1C12" stroke="#F0894A" stroke-width="1.5"/>';
[[bx, by], [bx, top], [bx + x, top], [bx + x, by], [bx + x / 2, by - h / 2]].forEach(p => { o += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4" fill="#161514" stroke="#F2EFE8" stroke-width="1.5"/>'; });
o += '<path d="M' + (bx + full + 40) + ' ' + by + 'V' + top + 'M' + (bx + full + 35) + ' ' + by + 'h10M' + (bx + full + 35) + ' ' + top + 'h10" stroke="#A49F96"/>';
o += '<text x="' + (bx + full + 34) + '" y="' + ((by + top) / 2 + 3) + '" fill="#A49F96" text-anchor="end">' + t + '</text>';
o += '<text x="' + (bx + x) + '" y="' + (by + 34) + '" fill="#F0894A" text-anchor="middle">BLOCK</text>';
o += '<text x="240" y="388" fill="#A49F96" text-anchor="middle">SIDE VIEW \u00B7 ARMS 257.3 MM BETWEEN PINS</text></svg>';
return o;
}
class Component extends DCLogic {
constructor(props) { super(props); this.state = { t: 60 }; this.figRef = (el) => { this.fel = el; this.paint(); }; }
paint() { if (this.fel) this.fel.innerHTML = fig(this.state.t); }
renderVals() {
const t = this.state.t, g = geo(t), all = geo(208);
if (this.fel) setTimeout(() => this.paint(), 0);
return {
rootCls: this.props.embed ? 'hz emb' : 'hz', figRef: this.figRef,
tRaw: String(t), setT: (e) => this.setState({ t: Math.max(0, Math.min(208, +e.target.value || 0)) }),
travel: String(t), ang: (g.th * 180 / Math.PI).toFixed(0), turns: g.turns.toFixed(0), force: g.f.toFixed(0),
liftNote: t < 20 ? 'Nearly flat, the arms have almost no leverage, so the screw has to push many times the weight. This is the hard part of the stroke.' : t > 190 ? 'Near the top the push is small, but each turn of the rod now raises the platform the most. About ' + all.turns.toFixed(0) + ' turns in all, which is why the report says it was slow by hand.' : 'The higher it goes, the less the screw has to push and the more each turn lifts.'
};
}
}

mount('H-Lift', Component, { embed: true });

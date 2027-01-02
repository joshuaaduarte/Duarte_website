import { DCLogic, mount } from './runtime.js';

class Component extends DCLogic {
constructor(props) {
super(props);
this.base = { pocket: 0.06, bearing: 0.03, spacer: 0.10, gear: 0.05 };
this.state = { tol: Object.assign({}, this.base), shift: 0, seed: 7, preset: 'drawn' };
this.cache = null;
}
simulate() {
const s = this.state;
const key = JSON.stringify([s.tol, s.shift, s.seed]);
if (this.cache && this.cache.key === key) return this.cache;
let a = (s.seed * 2654435761) >>> 0;
const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.283185307 * rnd());
const draw = (tol, bias) => { for (let i = 0; i < 60; i++) { const v = bias + gauss() * tol / 3; if (Math.abs(v) <= tol) return v; } return Math.max(-tol, Math.min(tol, bias)); };
const N = 2000, lo = 0.05, hi = 0.35, bins = new Array(36).fill(0);
let tight = 0, loose = 0, sum = 0;
for (let i = 0; i < N; i++) {
const g = 0.2 + draw(s.tol.pocket, 0) - draw(s.tol.bearing, 0) - draw(s.tol.spacer, s.shift * s.tol.spacer) - draw(s.tol.gear, 0);
sum += g;
if (g < lo) tight++; else if (g > hi) loose++;
const b = Math.floor((g + 0.1) / 0.6 * 36);
bins[Math.max(0, Math.min(35, b))]++;
}
this.cache = { key, bins, tight, loose, mean: sum / N, N };
return this.cache;
}
renderVals() {
const s = this.state, t = s.tol;
const f2 = (v) => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2).replace('-', '\u2212');
const sim = this.simulate();
const lo = 0.05, hi = 0.35;
const meanCalc = 0.2 - s.shift * t.spacer;
const wc = t.pocket + t.bearing + t.spacer + t.gear;
const rss = Math.sqrt(t.pocket * t.pocket + t.bearing * t.bearing + t.spacer * t.spacer + t.gear * t.gear);
const wcMin = 0.2 - wc, wcMax = 0.2 + wc;
const rsMin = meanCalc - rss, rsMax = meanCalc + rss;
const wcOk = wcMin >= lo - 1e-9 && wcMax <= hi + 1e-9;
const rsOk = rsMin >= lo - 1e-9 && rsMax <= hi + 1e-9;
const bad = sim.tight + sim.loose;
const yieldPct = (1 - bad / sim.N) * 100;
const cost = (0.06 / t.pocket + 0.03 / t.bearing + 0.10 / t.spacer + 0.05 / t.gear) / 4;
const X = (g) => 40 + (g + 0.1) / 0.6 * 640;
const maxBin = Math.max.apply(null, sim.bins.concat([1]));
const bw = 640 / 36;
const bars = sim.bins.map((n, i) => {
const mid = -0.1 + (i + 0.5) * 0.6 / 36;
const h = n === 0 ? 0 : Math.max(2, n / maxBin * 150);
return { x: (40 + i * bw + 1).toFixed(1), w: (bw - 2).toFixed(1), y: (180 - h).toFixed(1), h: h.toFixed(1), cls: mid < lo || mid > hi ? 'bar-bad' : 'bar-ok' };
});
const defs = [['pocket', 'Pocket', '50.20'], ['bearing', 'Bearing', '15.00'], ['spacer', 'Spacer', '20.00'], ['gear', 'Gear', '15.00']];
const dims = defs.map(([k, label, nom]) => ({
id: 'hs-' + k, label, nom, tol: t[k], tolTxt: t[k].toFixed(2),
set: (e) => { const v = parseFloat(e.target.value); this.setState((st) => ({ tol: Object.assign({}, st.tol, { [k]: v }), preset: '' })); }
}));
const px = 10;
const widths = [['Bearing', 15, t.bearing], ['Spacer', 20, t.spacer], ['Gear', 15, t.gear]];
let x = 100;
const parts = widths.map(([label, w, tol]) => { const o = { label, x, w: w * px, x2: x + w * px, cx: x + w * px / 2, dim: w.toFixed(2) + ' ±' + tol.toFixed(2) }; x += w * px; return o; });
const gapPx = Math.max(-40, Math.min(70, sim.mean * 120));
const wallX = 600 + gapPx;
const clash = gapPx < 0;
const housingD = 'M60 80 H100 V180 H' + wallX + ' V80 H' + (wallX + 40) + ' V210 H60 Z';
const presetDefs = [
['drawn', 'As drawn', { tol: Object.assign({}, this.base), shift: 0 }],
['drift', 'Supplier drifts', { tol: Object.assign({}, this.base), shift: 0.9 }],
['tight', 'Tighten everything', { tol: { pocket: 0.03, bearing: 0.02, spacer: 0.05, gear: 0.03 }, shift: 0.9 }]
];
const builtOk = bad === 0;
return {
rootCls: this.props.embed ? 'hs emb' : 'hs',
presets: presetDefs.map(([k, label, v]) => ({ label, cls: 'k-seg' + (s.preset === k ? ' on' : ''), on: s.preset === k ? 'true' : 'false', go: () => this.setState(Object.assign({ preset: k }, v)) })),
dims,
shift: s.shift,
shiftTxt: Math.round(s.shift * 100) + '%',
setShift: (e) => this.setState({ shift: parseFloat(e.target.value), preset: '' }),
rerollBtn: [{ go: () => this.setState((st) => ({ seed: st.seed + 1 })) }],
costTxt: cost.toFixed(1),
parts, housingD, wallX, clash,
clashX: wallX, clashW: clash ? -gapPx : 0,
gapMid: clash ? wallX - gapPx / 2 : 600 + gapPx / 2,
gapTxt: 'Gap ' + f2(sim.mean) + ' mm avg · needs 0.05 to 0.35',
pocketDim: '50.20 ±' + t.pocket.toFixed(2),
drawAria: 'Cross section of a bearing, spacer and gear in a pocket. Average gap ' + f2(sim.mean) + ' millimeters.',
verdictA: 'All 8,000 parts passed inspection.',
verdictB: builtOk ? 'So did all 2,000 assemblies.' : bad.toLocaleString('en-US') + ' of 2,000 assemblies did not fit.',
verdictCls: builtOk ? 'pass' : 'fail',
bars,
specX: X(lo), specX2: X(hi), specW: X(hi) - X(lo), specMid: (X(lo) + X(hi)) / 2, specXl: X(lo) - 8, specXr: X(hi) + 8,
ticks: [-0.1, 0, 0.1, 0.2, 0.3, 0.4, 0.5].map((v) => ({ x: X(v), label: v.toFixed(1) })),
histAria: 'Histogram of the gap in 2,000 assemblies. ' + sim.tight + ' too tight, ' + sim.loose + ' too loose.',
wcRange: f2(wcMin) + ' to ' + f2(wcMax),
wcVerdict: wcOk ? 'Passes on paper' : 'Fails on paper',
wcCls: wcOk ? 'pass' : 'fail',
rssRange: f2(rsMin) + ' to ' + f2(rsMax),
rssVerdict: rsOk ? 'Predicts a fit' : 'Predicts failures',
rssCls: rsOk ? 'pass' : 'fail',
yieldTxt: (yieldPct >= 99.95 && bad > 0 ? '99.9' : yieldPct.toFixed(1)) + '%',
builtVerdict: builtOk ? 'All fit' : bad + ' rejected',
builtCls: builtOk ? 'pass' : 'fail',
builtNote: builtOk ? 'None bind and none rattle in this run.' : sim.tight + ' bind (too tight) and ' + sim.loose + ' rattle (too loose).'
};
}
}

mount('H-Stack', Component, { embed: true });

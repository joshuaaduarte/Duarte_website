import { DCLogic, mount } from './runtime.js';

const N = 150, SPEC = 5, SLOPE = 0.1, STOP = 10, TICK = 170, GROW = 0.025;
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function makeRun(seed) { const r = rng(seed); const z = []; for (let i = 0; i < N; i++) { const u = Math.max(r(), 1e-9), v = r(); z.push(Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)); } return { z, start: 20 + Math.floor(r() * 16) }; }
function fresh() { return { slot: 0, parts: [], stops: [], marks: [], fixed: false, comp: 0, down: 0, since: 0, touch: 0, lost: 0, firstSignal: 0, firstBad: 0, found: null }; }
function signalAt(st) {
const p = st.parts.slice(st.since); if (!p.length) return '';
const last = p[p.length - 1]; if (Math.abs(last.x) > 3) return 'a point outside the control limits';
if (p.length >= 8) { const t = p.slice(-8); if (t.every(q => q.x > 0)) return 'eight in a row above center'; if (t.every(q => q.x < 0)) return 'eight in a row below center'; }
return '';
}
function step(run, st, act) {
if (st.slot >= N) return;
if (act === 'tweak') { const t = st.parts.slice(-5); if (t.length) st.comp += t.reduce((a, q) => a + q.x, 0) / t.length; st.since = st.parts.length; st.touch++; st.marks.push({ slot: st.slot, k: 'T' }); }
if (act === 'fix' && !st.down) { st.down = STOP; st.touch++; st.found = st.slot >= run.start && !st.fixed; st.stops.push({ from: st.slot, found: st.found }); if (st.found) { st.fixed = true; st.comp = 0; } st.since = st.parts.length; }
if (st.down) { st.down--; st.lost++; st.slot++; return; }
const k = (!st.fixed && st.slot >= run.start) ? st.slot - run.start + 1 : 0;
const drift = SLOPE * k;
const x = drift - st.comp + run.z[st.slot] * (1 + GROW * k);
const part = { slot: st.slot, n: st.parts.length + 1, x, bad: Math.abs(x) > SPEC, sig: false };
st.parts.push(part);
const sg = signalAt(st); if (sg) { part.sig = true; if (!st.firstSignal) st.firstSignal = part.n; }
st.lastSig = sg;
if (part.bad && !st.firstBad) st.firstBad = part.n;
st.slot++;
}
function auto(run, policy) { const st = fresh(); while (st.slot < N) { let act = null; if (!st.down && st.lastSig) { if (policy === 'tweak') act = 'tweak'; if (policy === 'fix' && !st.fixed) act = 'fix'; } st.lastSig = ''; step(run, st, act); } return st; }
function tally(st) { const bad = st.parts.filter(p => p.bad).length; return { made: st.parts.length, good: st.parts.length - bad, bad, touch: st.touch, lost: st.lost }; }
function draw(st, nar) {
const W = nar ? 520 : 1000, H = nar ? 360 : 320, L = nar ? 80 : 58, R = 14, T = nar ? 24 : 16, B = nar ? 40 : 30, F = nar ? 16 : 10, K = nar ? 1.5 : 1, pw = W - L - R, ph = H - T - B, Y = 8;
const xs = s => L + (s + 0.5) * pw / N, ys = v => T + ph / 2 - Math.max(-Y, Math.min(Y, v)) * (ph / 2) / Y;
let o = '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" font-family="Barlow, sans-serif" font-size="' + F + '">';
st.stops.forEach(s => { const x0 = L + s.from * pw / N, w = Math.min(STOP, N - s.from) * pw / N; o += '<rect x="' + x0 + '" y="' + T + '" width="' + w + '" height="' + ph + '" fill="#2C2A27"/><text x="' + (x0 + w / 2) + '" y="' + (T + F + 4) + '" fill="#A49F96" text-anchor="middle">' + (nar ? (s.found ? 'FOUND' : 'NONE') : (s.found ? 'CAUSE FOUND' : 'NOTHING FOUND')) + '</text>'; });
const hl = (v, c, d, lab) => { o += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + ys(v) + '" y2="' + ys(v) + '" stroke="' + c + '" stroke-width="' + (d ? 1 : 1.5) + '"' + (d ? ' stroke-dasharray="' + d + '"' : '') + '/><text x="' + (L - 8) + '" y="' + (ys(v) + F * 0.35) + '" fill="#A49F96" text-anchor="end">' + lab + '</text>'; };
hl(SPEC, '#F2EFE8', '', '10.050'); hl(-SPEC, '#F2EFE8', '', '9.950'); hl(3, '#A49F96', '4 4', '10.030'); hl(-3, '#A49F96', '4 4', '9.970'); hl(0, '#5A564F', '', '10.000');
for (let k = 0; k <= N; k += (nar ? 50 : 25)) o += '<text x="' + (L + k * pw / N) + '" y="' + (H - 10) + '" fill="#A49F96" text-anchor="middle">' + k + '</text>';
st.marks.forEach(m => { const x = xs(m.slot); o += '<path d="M' + x + ' ' + (T + ph) + ' l-5 9 h10 z" fill="#A49F96"/>'; });
st.parts.forEach(p => { const x = xs(p.slot), y = ys(p.x); if (p.sig) o += '<circle cx="' + x + '" cy="' + y + '" r="' + 6 * K + '" fill="none" stroke="#F2EFE8" stroke-width="1.2"/>'; o += '<circle cx="' + x + '" cy="' + y + '" r="' + (p.bad ? 3.4 : 2.6) * K + '" fill="' + (p.bad ? '#F0894A' : '#D8D3CA') + '"/>'; });
if (st.slot < N) o += '<line x1="' + (L + st.slot * pw / N) + '" x2="' + (L + st.slot * pw / N) + '" y1="' + T + '" y2="' + (T + ph) + '" stroke="#5A564F"/>';
return o + '</svg>';
}
class Component extends DCLogic {
constructor(props) {
super(props);
this.seed = 20221;
this.run = makeRun(this.seed);
this.sim = fresh();
this.pending = null;
this.state = { tick: 0, on: false, done: false, reworked: 0 };
this.chartRef = (el) => { if (el) { this.el = el; this.paint(); } };
}
paint() { if (this.el) this.el.innerHTML = draw(this.sim, this.el.clientWidth > 0 && this.el.clientWidth < 560); }
stop() { if (this.timer) { clearInterval(this.timer); this.timer = null; } }
start() {
this.stop();
if (this.state.done || this.sim.slot > 0) { this.seed += 7919; this.run = makeRun(this.seed); }
this.sim = fresh(); this.pending = null;
this.setState({ on: true, done: false, reworked: 0, tick: 0 });
this.timer = setInterval(() => {
if (!this.el || !this.el.isConnected) return this.stop();
step(this.run, this.sim, this.pending); this.pending = null; this.paint();
if (this.sim.slot >= N) { this.stop(); this.setState({ on: false, done: true, tick: this.state.tick + 1 }); }
else this.setState({ tick: this.state.tick + 1 });
}, TICK);
}
finish() { this.stop(); while (this.sim.slot < N) { step(this.run, this.sim, this.pending); this.pending = null; } this.paint(); this.setState({ on: false, done: true, tick: this.state.tick + 1 }); }
renderVals() {
const s = this.state, st = this.sim, t = tally(st);
const bin = t.bad - s.reworked;
const busy = st.down > 0;
const btns = s.on ? [
{ label: 'Rework the bin (' + bin + ')', cls: 'k-btn big', disabled: bin < 1, go: () => this.setState({ reworked: t.bad }) },
{ label: 'Nudge the offset', cls: 'k-btn big', disabled: busy || st.parts.length < 1, go: () => { this.pending = 'tweak'; } },
{ label: 'Stop and find the cause', cls: 'k-btn big', disabled: busy || st.fixed, go: () => { this.pending = 'fix'; } },
{ label: 'Skip to the end', cls: 'k-btn big', disabled: false, go: () => this.finish() }
] : [{ label: s.done ? 'Run it again' : 'Start the line', cls: 'k-btn big hot', disabled: false, go: () => this.start() }];
let status = 'The line is stopped. Press start.';
if (s.on) {
if (busy) status = st.found ? 'Line stopped. You found it, and it will not come back.' : 'Line stopped. Nothing is wrong yet, so there is nothing to find.';
else if (st.lastSig) status = 'Chart signal at part ' + st.parts.length + ': ' + st.lastSig + '.';
else if (st.fixed) status = 'Running. The cause is gone, so the chart should stay quiet.';
else status = 'Running. Part ' + st.parts.length + ' of ' + N + ' slots.';
}
if (s.done) status = 'Run complete.';
let verdict = '', table = [];
if (s.done) {
const a = tally(auto(this.run, 'none')), b = tally(auto(this.run, 'tweak')), cst = auto(this.run, 'fix'), c = tally(cst);
const row = (name, x, me) => ({ name, cls: me ? 'rcrow me' : 'rcrow', good: x.good + ' of ' + x.made, bad: String(x.bad), touch: String(x.touch), lost: String(x.lost) });
table = [row('You, just now', t, true), row('Never touch it, sort the rejects after', a), row('Nudge the offset every time the chart signals', b), row('Stop at the first signal and find the cause', c)];
const lead = cst.firstSignal && a.bad ? 'On this run the chart first signaled at part ' + cst.firstSignal + '. Left alone, the first reject came at part ' + auto(this.run, 'none').firstBad + '.' : '';
if (st.fixed && t.bad === 0) verdict = 'No rejects, and you only had to fix it once. ' + lead;
else if (st.fixed) verdict = 'You found the cause, after ' + t.bad + ' rejects had already been made. ' + lead;
else if (t.touch > 0) verdict = 'You touched the line ' + (t.touch === 1 ? 'once' : t.touch + ' times') + ' and the drift was still running at the end. ' + lead;
else verdict = t.bad + ' rejects, ' + s.reworked + ' of them reworked, and the next run will do the same. ' + lead;
}
return {
rootCls: this.props.embed ? 'hp emb' : 'hp',
chartRef: this.chartRef, btns, status, done: s.done, verdict, table,
tiles: [
{ k: 'Parts made', v: String(t.made), cls: 'ptile' },
{ k: 'Good first time', v: String(t.good), cls: 'ptile' },
{ k: 'Rejects', v: String(t.bad), cls: t.bad ? 'ptile hot' : 'ptile' },
{ k: 'Reworked', v: String(s.reworked), cls: 'ptile' },
{ k: 'Parts lost to stops', v: String(t.lost), cls: 'ptile' }
]
};
}
}

mount('H-Process', Component, { embed: true });

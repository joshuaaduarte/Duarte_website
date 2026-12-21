import { DCLogic, mount } from './runtime.js';

class Component extends DCLogic {
constructor(props) {
super(props);
this.state = { q: '', cat: 'All', n: '6', pcd: '80', start: '0' };
}
renderVals() {
const T = [];
const s = this.state;
const all = T.map((t, i) => ({ code: 'T-' + String(i + 1).padStart(2, '0'), id: t[0], cat: t[1], name: t[2], blurb: t[3] }));
const q = s.q.trim().toLowerCase();
const shown = all.filter(t => (s.cat === 'All' || t.cat === s.cat) && (!q || (t.name + ' ' + t.blurb + ' ' + t.cat + ' ' + t.code).toLowerCase().indexOf(q) >= 0));
const cats = ['All', 'Design', 'Quality', 'Shop', 'Motion', 'Craft'];
const n = Math.max(2, Math.min(12, Math.round(Number(s.n) || 0)));
const pcd = Math.max(0, Number(s.pcd) || 0);
const st = Number(s.start) || 0;
const r = pcd / 2;
const f = (v) => { const x = Math.round(v * 1000) / 1000; return (Object.is(x, -0) ? 0 : x).toFixed(3); };
const pts = Array.from({ length: n }, (_, i) => { const a = (st + i * 360 / n) * Math.PI / 180; return { i, a, cx: Math.cos(a), cy: Math.sin(a), deg: ((st + i * 360 / n) % 360 + 360) % 360 }; });
return {
rootCls: this.props.embed ? 'ht emb' : 'ht',
q: s.q, setQ: (e) => this.setState({ q: e.target.value }),
chips: cats.map(c => ({ label: c + ' ' + (c === 'All' ? all.length : all.filter(t => t.cat === c).length), on: s.cat === c, cls: s.cat === c ? 'on' : '', go: () => this.setState({ cat: c }) })),
tools: shown, none: shown.length === 0,
showing: 'Showing ' + shown.length + ' of ' + all.length,
n: s.n, pcd: s.pcd, start: s.start,
setN: (e) => this.setState({ n: e.target.value }), setD: (e) => this.setState({ pcd: e.target.value }), setA: (e) => this.setState({ start: e.target.value }),
dots: pts.map(p => ({ n: String(p.i + 1), x: (84 * p.cx).toFixed(1), y: (-84 * p.cy).toFixed(1), tx: (106 * p.cx).toFixed(1), ty: (-106 * p.cy).toFixed(1), fill: p.i === 0 ? '#E8763A' : '#121110' })),
coords: pts.map(p => ({ n: String(p.i + 1), x: f(r * p.cx), y: f(r * p.cy), a: (Math.round(p.deg * 100) / 100) + '°' })),
chord: 'Hole to hole, straight line: ' + f(2 * r * Math.sin(Math.PI / n)) + ' mm · X right, Y up, center at 0, 0',
bcAria: n + ' holes on a ' + pcd + ' millimeter circle, first hole at ' + st + ' degrees'
};
}
}

mount('H-Tools', Component, { embed: true });

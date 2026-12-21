import { DCLogic, mount } from './runtime.js';

class Component extends DCLogic {
constructor(props) {
super(props);
this.state = { yaw: 35, el: 30, ex: 70, sel: 0, hidden: {} };
this.drag = null;
}
model() {
const B = (part, x0, x1, y0, y1, z0, z1, deco) => ({ part, x0, x1, y0, y1, z0, z1, deco });
const out = [];
out.push(B(4, -13.5, 13.5, -12.5, 12.5, 0, 0.25));
out.push(B(4, -13.5, 13.5, -12.5, -11.75, 0.25, 2.25));
out.push(B(4, -13.5, 13.5, 11.75, 12.5, 0.25, 2.25));
out.push(B(4, -13.5, -12.75, -11.75, 11.75, 0.25, 2.25));
out.push(B(4, 12.75, 13.5, -11.75, 11.75, 0.25, 2.25));
out.push(B(3, -11, -10.2, -10.5, 10.5, 0.25, 0.85));
out.push(B(3, 10.2, 11, -10.5, 10.5, 0.25, 0.85));
out.push(B(3, -10.2, 10.2, -1.6, -0.8, 0.85, 1.3));
out.push(B(3, 0.9, 2.5, -2.0, -0.4, 1.3, 1.7, 'mag'));
out.push(B(3, -12.5, -10.8, 9.2, 10.9, 0.25, 1.95));
out.push(B(3, 10.8, 12.5, 9.2, 10.9, 0.25, 1.95));
out.push(B(2, -9.5, 9.5, -9.5, 9.5, 1.95, 2.05, 'dots'));
out.push(B(1, -13.5, 13.5, -12.5, 12.5, 2.25, 2.5, 'checks'));
return out;
}
renderVals() {
const st = this.state;
const yaw = st.yaw * Math.PI / 180, el = st.el * Math.PI / 180;
const cy = Math.cos(yaw), sy = Math.sin(yaw), ce = Math.cos(el), se = Math.sin(el);
const S = 17, ex = st.ex / 100;
const lift = { 4: 0, 3: 3.5, 2: 9, 1: 15 };
const proj = (x, y, z) => { const xr = x * cy - y * sy, yr = x * sy + y * cy; return {
sx: xr * S, sy: -(yr * se + z * ce) * S + 30, d: yr * ce - z * se }; };
const fmt = (pts) => pts.map((p) => p.sx.toFixed(1) + ',' + p.sy.toFixed(1)).join(' ');
const f = [0, ce, -se];
const boxes = this.model().filter((b) => !st.hidden[b.part]).map((b) => {
const dz = lift[b.part] * ex;
const z0 = b.z0 + dz, z1 = b.z1 + dz;
const c = proj((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (z0 + z1) / 2);
return Object.assign({}, b, { z0, z1, depth: c.d });
});
const order = { 4: 0, 3: 1, 2: 2, 1: 3 };
boxes.sort((a, b) => (st.el > 8 ? order[a.part] - order[b.part] : 0) || b.depth - a.depth);
const polys = [];
boxes.forEach((b) => {
const sel = b.part === st.sel ? ' sel' : '';
const pick = () => this.setState({ sel: b.part });
const P = (x, y, z) => proj(x, y, z);
const faces = [
{ n: [0, 0, 1], cls: 't', pts: [[b.x0, b.y0, b.z1], [b.x1, b.y0, b.z1], [b.x1, b.y1, b.z1], [b.x0, b.y1, b.z1]] },
{ n: [0, 0, -1], cls: 'b', pts: [[b.x0, b.y0, b.z0], [b.x0, b.y1, b.z0], [b.x1, b.y1, b.z0], [b.x1, b.y0, b.z0]] },
{ n: [1, 0, 0], cls: 'sx', pts: [[b.x1, b.y0, b.z0], [b.x1, b.y1, b.z0], [b.x1, b.y1, b.z1], [b.x1, b.y0, b.z1]] },
{ n: [-1, 0, 0], cls: 'sx', pts: [[b.x0, b.y0, b.z0], [b.x0, b.y0, b.z1], [b.x0, b.y1, b.z1], [b.x0, b.y1, b.z0]] },
{ n: [0, 1, 0], cls: 'sy', pts: [[b.x0, b.y1, b.z0], [b.x0, b.y1, b.z1], [b.x1, b.y1, b.z1], [b.x1, b.y1, b.z0]] },
{ n: [0, -1, 0], cls: 'sy', pts: [[b.x0, b.y0, b.z0], [b.x1, b.y0, b.z0], [b.x1, b.y0, b.z1], [b.x0, b.y0, b.z1]] }
];
faces.forEach((fc) => {
const nx = fc.n[0] * cy - fc.n[1] * sy, ny = fc.n[0] * sy + fc.n[1] * cy, nz = fc.n[2];
const dot = ny * f[1] + nz * f[2];
if (dot >= -0.0001) return;
polys.push({ cls: 'f ' + fc.cls + sel, pts: fmt(fc.pts.map((p) => P(p[0], p[1], p[2]))), pick });
if (fc.cls !== 't' || !b.deco) return;
const z = b.z1 + 0.001;
if (b.deco === 'checks') {
for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
if ((i + j) % 2) continue;
const x0 = -9 + i * 2.25, y0 = -9 + j * 2.25;
polys.push({ cls: 'f lt' + sel, pts: fmt([P(x0, y0, z), P(x0 + 2.25, y0, z), P(x0 + 2.25, y0 + 2.25, z), P(x0, y0 + 2.25, z)]), pick });
}
} else if (b.deco === 'dots') {
for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
const cx = -7.875 + i * 2.25, cyy = -7.875 + j * 2.25, r = 0.32;
polys.push({ cls: 'f dot', pts: fmt([P(cx - r, cyy - r, z), P(cx + r, cyy - r, z), P(cx + r, cyy + r, z), P(cx - r, cyy + r, z)]), pick });
}
} else if (b.deco === 'mag') {
const cx = (b.x0 + b.x1) / 2, cyy = (b.y0 + b.y1) / 2, pts = [];
for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; pts.push(P(cx + Math.cos(a) * 0.5, cyy + Math.sin(a) * 0.5, z)); }
polys.push({ cls: 'f mag', pts: fmt(pts), pick });
}
});
});
const info = {
0: { n: '–', name: 'No part picked', what: 'Pick a part in the list or on the model to see what it does and where it leads on the site.', link: 'Parts list' },
1: { n: 1, name: 'Playing surface', matl: 'Wood, hand tools', qty: '1', what: 'The top the pieces slide on. Thin enough for the magnet to pull through, flat enough that pieces never catch.', link: 'Workshop' },
2: { n: 2, name: 'Sensor grid', matl: 'Hall-effect sensors, C++', qty: '64', what: 'One sensor under every square tells the engine where each piece is, so the board knows your move without a camera.', link: 'Software' },
3: { n: 3, name: 'CoreXY gantry', matl: 'Belts, rails, machined parts', qty: '1', what: 'Two motors and two belts move the carriage anywhere on the board. The orange disc is what drags the piece.', link: 'Hardware' },
4: { n: 4, name: 'Enclosure', matl: 'Three revisions', qty: '1', what: 'Holds everything square and serviceable. Each revision fixed something the last one got wrong.', link: 'Experience' }
};
const viewsDef = [['Iso', 35, 30], ['Top', 0, 90], ['Front', 0, 6], ['Side', 90, 6]];
return {
rootCls: this.props.embed ? 'emb' : '',
polys,
ex: st.ex,
exLabel: st.ex + '%',
setEx: (e) => this.setState({ ex: Number(e.target.value) }),
yawLabel: String(Math.round(((st.yaw % 360) + 360) % 360)).padStart(3, '0'),
elLabel: String(Math.round(st.el)).padStart(2, '0'),
aria: 'Gambit chessboard model, ' + (st.ex > 5 ? 'exploded ' + st.ex + ' percent' : 'assembled') + ', azimuth ' + Math.round(st.yaw) + ' degrees',
views: viewsDef.map(([label, y, e]) => { const on = Math.round(st.yaw) === y && Math.round(st.el) === e; return { label, cls: 'seg' + (on ? ' on' : ''), on: on ? 'true' : 'false', go: () => this.setState({ yaw: y, el: e }) }; }),
parts: [1, 2, 3, 4].map((n) => {
const p = info[n], shown = !st.hidden[n];
return Object.assign({}, p, {
cls: 'part' + (st.sel === n ? ' on' : ''), on: st.sel === n ? 'true' : 'false', shown,
showLabel: 'Show ' + p.name,
toggle: () => { const h = Object.assign({}, st.hidden); h[n] = shown; this.setState({ hidden: h }); },
pick: () => this.setState({ sel: n })
});
}),
info: info[st.sel] || info[1],
down: (e) => { this.drag = { x: e.clientX, y: e.clientY, yaw: st.yaw, el: st.el }; if (e.target.closest("svg").setPointerCapture) e.target.closest("svg").setPointerCapture(e.pointerId); },
move: (e) => { const d = this.drag; if (!d) return; const yaw = d.yaw - (e.clientX - d.x) * 0.5; const el = Math.max(4, Math.min(90, d.el + (e.clientY - d.y) * 0.3)); this.setState({ yaw, el }); },
up: () => { this.drag = null; }
};
}
}

mount('F-CAD', Component, { embed: true });

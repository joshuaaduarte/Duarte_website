import { DCLogic, mount } from './runtime.js';

const LAY = [
['Outer shell, top', 'fiberboard, embossed wrap', 'The first thing you see', 'The product on the top face, the name on the front and back, the logo on each side. I wanted the laminated glass to be the feature. It slides off with the slow friction every Apple box has.'],
['Documentation packet', 'cardstock', 'A layer that is also armor', 'I had two choices for the first reveal: the paperwork or the product. I put the packet on top because, with the headset facing up, something has to protect the glass.'],
['Headset in its tray', 'molded pulp', 'The reveal', 'The headset sits on a ledge that supports the aluminum, with a rim wide enough to get your fingers around. The tether is coiled in the space inside the light blocker, and that is also where you grab the tray to lift it.'],
['Accessory tray', 'molded pulp', 'Everything it needs to run', 'Battery, headband and bands on top, laid out so it is symmetrical and the logo on the battery reads upright. The bands get their own boxes, because I expect several styles and a box is easy to swap on the packing line. Adapter and cable sit underneath.'],
['Cardboard support', 'folded board', 'The part nobody sees', 'The accessory tray has places where it floats. This folded piece touches it at those points and carries the load down to the base.'],
['Outer shell, bottom', 'fiberboard', 'The base', 'Solid corners, same construction as the lid. Everything above was sized with a tolerance stack so each layer drops in and lifts out without a fight.']
];
const DAYS = [
['Research', 'I listed what a good answer needs: how the user handles it, dimensions, material and its cost and footprint, an engineering analysis, and how it gets made. Then I collected everything known about the headset, studied how Apple packages its other products, and looked at how the Meta Quest 2 unboxes.'],
['Concepts', 'Sketched the outer shell and the first two layers. Decided the documentation packet goes on top, and that the headset should sit in a tray like the one in an AirPods box.'],
['Accessories', 'Looked at how Apple lays out cables and adapters, then sketched layouts for the accessory layer and picked the most symmetrical one, with the battery logo upright.'],
['Refinement', 'A short day. I refined the sketches of each layer so I could see how to model them.'],
['CAD', 'Fusion 360. I converted the AR file from Apple’s site, scaled it 32 times to a front width of about 158 mm against my 160 mm estimate, split it into parts, and modeled the headset tray around it.'],
['Analysis', 'Modeled the accessory tray and the cardboard support, chose materials and processes, then ran a tolerance stack-up and a structural check. Both turned up issues that a few small dimension changes fixed.'],
['Assembly', 'Final assembly with the tolerances in, an exploded view, and my first animation in Fusion 360: about 30 seconds, built to loop like a commercial.']
];
function stackSvg(sel) {
const c = 0.866, s = 0.5, W = 150, D = 118, cx = 196;
const P = (x, y, z) => (cx + (x - y) * c).toFixed(1) + ',' + (520 + (x + y) * s - z).toFixed(1);
const H = [16, 6, 26, 26, 12, 16];
let z = 500, o = '<svg viewBox="0 0 420 640" style="display:block;width:100%;height:auto;border:1px solid #5A564F;background:#161514" font-family="JetBrains Mono, monospace" font-size="10">';
H.forEach((h, i) => {
const on = i === sel, st = on ? '#F0894A' : '#D8D3CA', top = on ? '#2B1C12' : '#1B1A18', side = on ? '#23170F' : '#141312';
const zt = z, zb = z - h;
o += '<g class="zslab" data-i="' + i + '" stroke="' + st + '" stroke-width="' + (on ? 2 : 1.2) + '" stroke-linejoin="round">';
o += '<polygon fill="' + side + '" points="' + [P(0, D, zb), P(W, D, zb), P(W, D, zt), P(0, D, zt)].join(' ') + '"/>';
o += '<polygon fill="' + side + '" points="' + [P(W, 0, zb), P(W, D, zb), P(W, D, zt), P(W, 0, zt)].join(' ') + '"/>';
o += '<polygon fill="' + top + '" points="' + [P(0, 0, zt), P(W, 0, zt), P(W, D, zt), P(0, D, zt)].join(' ') + '"/>';
const m = 'matrix(' + c + ',' + s + ',' + (-c) + ',' + s + ',' + cx + ',' + (520 - zt) + ')';
let d = '';
if (i === 0) d = '<ellipse cx="75" cy="59" rx="46" ry="24" fill="none"/>';
if (i === 1) d = '<rect x="38" y="30" width="74" height="58" fill="none"/>';
if (i === 2) d = '<rect x="22" y="24" width="106" height="70" rx="30" fill="none"/><rect x="48" y="44" width="54" height="30" rx="12" fill="none"/>';
if (i === 3) d = '<rect x="14" y="16" width="52" height="86" rx="8" fill="none"/><rect x="78" y="16" width="58" height="38" fill="none"/><rect x="78" y="64" width="58" height="38" fill="none"/>';
if (i === 4) d = '<path d="M20 20h110M20 98h110M50 20v78M100 20v78" fill="none"/>';
if (d) o += '<g transform="' + m + '" stroke-width="1">' + d + '</g>';
o += '</g>';
const ly = 520 + (W * s + D * s) / 2 - zt + 4;
o += '<text x="12" y="' + ly.toFixed(1) + '" fill="' + (on ? '#F0894A' : '#A49F96') + '">' + String(i + 1).padStart(2, '0') + '</text>';
z -= h + 62;
});
return o + '<text x="210" y="628" fill="#A49F96" text-anchor="middle">DIAGRAM \u00B7 NOT TO SCALE \u00B7 PRESS A LAYER</text></svg>';
}
class Component extends DCLogic {
constructor(props) {
super(props);
this.state = { lay: 2, day: 0, n: 10 };
this.stackRef = (el) => { if (!el) return; this.sel = el; if (!el._hz) { el._hz = 1; el.addEventListener('click', (e) => { const g = e.target.closest('[data-i]'); if (g) this.setState({ lay: +g.getAttribute('data-i') }); }); } this.paint(); };
}
paint() { if (this.sel) this.sel.innerHTML = stackSvg(this.state.lay); }
renderVals() {
const s = this.state;
if (this.sel) setTimeout(() => this.paint(), 0);
const above = s.n - 1, load = above * 2.346 * 9.81, dl = load * 1.5, kpa = dl / (0.308 * 0.248) / 1000;
const d = DAYS[s.day], l = LAY[s.lay];
return {
rootCls: this.props.embed ? 'hz emb' : 'hz',
stackRef: this.stackRef,
layers: LAY.map((x, i) => ({ no: String(i + 1).padStart(2, '0'), name: x[0], mat: x[1], on: i === s.lay, cls: 'zlay' + (i === s.lay ? ' on' : ''), go: () => this.setState({ lay: i }) })),
layHead: 'Layer ' + (s.lay + 1) + ' of 6 \u00B7 ' + l[2], layText: l[3],
days: DAYS.map((x, i) => ({ k: 'Day ' + (i + 1), name: x[0], on: i === s.day, cls: 'zday' + (i === s.day ? ' on' : ''), go: () => this.setState({ day: i }) })),
dayText: d[1], dayPhoto: '/img/vision-pro/day-' + (s.day + 1) + '.webp', dayAlt: 'Day ' + (s.day + 1) + ', ' + d[0],
nRaw: String(s.n), setN: (e) => this.setState({ n: Math.max(1, Math.min(12, +e.target.value || 1)) }),
colH: (s.n * 16.8).toFixed(1), load: load.toFixed(0), dload: dl.toFixed(0), kpa: kpa.toFixed(2),
stackNote: s.n === 10 ? 'Ten in the column is the case I designed for: nine above the bottom package.' : s.n * 16.8 > 180 ? s.n + ' packages stand taller than the 180 cm I assumed.' : s.n + ' in the column, ' + above + ' above the bottom package.'
};
}
}

mount('H-Pack', Component, { embed: true });

import { DCLogic, mount } from './runtime.js';

class Component extends DCLogic {
constructor(props) {
super(props);
this.state = { ran: [], wrong: [], solved: false, penalty: 0 };
this.T = [
{ id: 'run', label: 'Drive the gantry back and forth and watch it', h: 1, bone: 'rods', eff: 'sus', finding: 'The middle rod slants every time the gantry changes direction. (Day 33)' },
{ id: 'wiggle', label: 'Rock the slider on its rods by hand', h: 1, bone: 'rods', eff: 'proof', finding: 'Far too much wiggle room between the slider and its rods, and the rods themselves bend easily. Nothing holds the middle rod square, so it tilts. (Day 33)' },
{ id: 'align', label: 'Sight along the belts, corner to corner', h: 1, bone: 'belts', eff: 'out', finding: 'The belts line up through the whole system, so the motors are pulling in the right direction. (Day 33)' },
{ id: 'wrap', label: 'Watch the belt where it wraps the sliders', h: 1, bone: 'belts', eff: 'out', finding: 'The belt keeps slipping off because there is no groove to hold it. A real defect, patched with scrap prints and hot glue that day and fixed properly on day 35. It is not what tilts the rod.' },
{ id: 'holder', label: 'Slide the magnet holder end to end', h: 1, bone: 'holder', eff: 'out', finding: 'It slides well and only catches near the ends, where the rods are not straight. The holder is fine. (Day 33)' },
{ id: 'code', label: 'Check the motor script, one direction at a time', h: 1, bone: 'code', eff: 'out', finding: 'The motors do what the script asks. The one real bug here, absolute positions where I wanted relative ones, was found and fixed on day 4.' },
{ id: 'mounts', label: 'Measure the printed motor mounts', h: 2, bone: 'mounts', eff: 'out', finding: 'One side was slightly off on the first print, a quick fix back on day 24. Not what tilts the rod.' }
];
this.B = [
{ id: 'code', label: 'Motor code', call: 'Motor code' },
{ id: 'belts', label: 'Belt path', call: 'Belt path' },
{ id: 'holder', label: 'Magnet holder', call: 'Magnet holder' },
{ id: 'mounts', label: 'Motor mounts', call: 'Motor mounts' },
{ id: 'rods', label: 'Rods and rod mounts', call: 'Rods and rod mounts' }
];
}
renderVals() {
const s = this.state, BUDGET = 6;
const ranT = s.ran.map((id) => this.T.find((t) => t.id === id));
const used = ranT.reduce((a, t) => a + t.h, 0) + s.penalty;
const left = Math.max(0, BUDGET - used);
const proof = s.ran.indexOf('wiggle') >= 0;
const status = {};
this.B.forEach((b) => { status[b.id] = 'open'; });
ranT.forEach((t) => { if (t.eff === 'out') status[t.bone] = 'out'; else status[t.bone] = 'sus'; });
s.wrong.forEach((id) => { status[id] = 'out'; });
const pos = [[110, 60, true], [230, 60, true], [350, 60, true], [170, 260, false], [320, 260, false]];
const bones = this.B.map((b, i) => {
const [x1, y1, up] = pos[i], st = status[b.id];
return { x1, y1: up ? y1 + 22 : y1 - 30, x2: x1 + 70, ty: up ? y1 : y1 - 6, sy: up ? y1 + 14 : y1 + 8, label: b.label, cls: 'bone ' + st, lcls: 'bl ' + st, status: st === 'out' ? 'Ruled out' : st === 'sus' ? (b.id === 'rods' && proof ? 'Confirmed' : 'Suspect') : 'Not checked' };
});
let hour = 0;
const log = ranT.map((t) => { hour += t.h; return { hour: 'H' + hour, what: t.label + '.', finding: t.finding }; });
const over = s.solved || left === 0;
const tests = this.T.map((t) => {
const done = s.ran.indexOf(t.id) >= 0;
const dis = done || s.solved || t.h > left;
return { label: t.label, hrs: done ? 'Done' : t.h + ' h', cls: 'test' + (done ? ' done' : ''), disabled: dis, finding: done ? t.finding : '', run: () => this.setState((st) => ({ ran: st.ran.concat([t.id]) })) };
});
const calls = this.B.map((b) => {
const wrong = s.wrong.indexOf(b.id) >= 0, right = s.solved && b.id === 'rods';
return { label: b.call, cls: 'call' + (wrong ? ' wrong' : '') + (right ? ' right' : ''), disabled: wrong || s.solved, go: () => { if (b.id === 'rods') this.setState({ solved: true }); else this.setState((st) => ({ wrong: st.wrong.concat([b.id]), penalty: st.penalty + 2 })); } };
});
const out = !s.solved && left === 0;
let resultTag = '', resultHead = '', resultBody = '';
if (s.solved && proof) { resultTag = 'Case closed · ' + used + ' of 6 hours'; resultHead = used <= 3 ? 'Root cause confirmed, and fast.' : 'Root cause confirmed.'; resultBody = 'You had the evidence before you called it. The code, the belt alignment and the magnet holder were all fine. The rods were too flexible and too loosely held, so the middle rod tilted every time the gantry changed direction.'; }
else if (s.solved) { resultTag = 'Case closed · ' + used + ' of 6 hours'; resultHead = 'Right answer. But you guessed.'; resultBody = 'You never put a hand on the rods, so you could not have known. A lucky guess gets built, and the problem comes back looking like something else. The cause: rods that were too flexible and too loosely held.'; }
else if (out) { resultTag = 'Out of bench time'; resultHead = 'Six hours gone and the case is still open.'; resultBody = 'It was the rods and their mounts. They were too flexible and too loosely held, so the middle rod tilted on every change of direction. Two checks would have found it: watch the gantry run, then rock the slider by hand.'; }
return {
rootCls: this.props.embed ? 'hc emb' : 'hc',
tests, calls, bones, log,
logEmpty: log.length === 0,
pips: Array.from({ length: BUDGET }, (_, i) => ({ cls: 'pip' + (i < used ? ' used' : '') })),
hoursTxt: left + ' h left',
showResult: s.solved || out,
resultTag, resultHead, resultBody,
reset: () => this.setState({ ran: [], wrong: [], solved: false, penalty: 0 }),
fishAria: 'Fishbone diagram of five possible causes: ' + bones.map((b) => b.label + ' ' + b.status.toLowerCase()).join(', ') + '.'
};
}
}

mount('H-Case', Component, { embed: true });

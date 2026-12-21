import { DCLogic, mount } from './runtime.js';

const B = '/';
const D = [
['hw', 'Vision Pro packaging, seven days', 'Personal project', 'Jul 2023', 'A day-by-day design log: research, concepts, CAD in Fusion 360, a tolerance stack-up, a stacking check and a 30 second animation, for a product that had not shipped yet.', 'work/vision-pro/', 'Open the project page', 'Package size', '308 × 248 × 168 mm', 'Time box', '7 days', 'Solo'],
['ml', 'Ethnicity recognition with neural networks', 'ME292B, UC Berkeley', 'May 2023', 'Five image models compared on 100,000 face images in seven classes, with a section on the ethics of building such a model at all. The pretrained face model did clearly better than the rest.', 'media/documents/projectDocs/ethnicity.pdf', 'Read the report (PDF)', 'Best validation accuracy', '65%', 'Models compared', '5', 'Three teammates'],
['hw', 'Omni-directional treadmill brief', 'Blue Goji, UC Berkeley capstone', 'May 2023', 'One page on why walking rehabilitation needs something better, and how load cells and a real-time loop keep a patient centered while they walk in any direction.', 'media/documents/projectDocs/projectBrief.pdf', 'Read the brief (PDF)', 'Team', '10', 'Sensing', 'Load cells', 'Nine teammates'],
['ml', 'Solar thermal boiler and electronics cooling', 'MECENG 249, UC Berkeley', 'Dec 2022', 'A neural network that stands in for a boiler model, based on the PS10 solar tower near Seville with its 624 heliostats. Trained and checked against held-back data.', 'media/documents/projectDocs/boilerModel.pdf', 'Read the report (PDF)', 'Mean absolute error', '0.0236', 'Training', '1,734 epochs', 'One partner'],
['ml', 'Performance of a solar PV cell', 'MECENG 249, UC Berkeley', 'Nov 2022', 'A small Keras network, hidden layers of 8, 16 and 8, predicting the output of 72 cells in series, then tested on high-flux data it had not seen.', 'media/documents/projectDocs/Implementation-of-Machine-Learning-to-Evaluate-the-Performance-of-a-Solar-PV-Cell.pdf', 'Read the report (PDF)', 'Error on unseen high-flux data', '0.077 W', 'Cells in series', '72', 'One partner'],
['ml', 'Gravity and boiling', 'MECENG 249, UC Berkeley', 'Sep 2022', 'A genetic algorithm fits a heat-flux model to boiling data for a water and 2-propanol mixture, from Earth gravity down to a thousandth of it, where vapor tends to stay on the surface.', 'media/documents/projectDocs/Understanding-the-gravitational-effects-on-boiling-through-machine.pdf', 'Read the report (PDF)', 'Baseline fit, minimum error', '0.031', 'Gravity range', '0.0098 to 9.8 m/s²', 'One partner'],
['wr', 'The sixty-day log', 'Personal project', 'May to Jul 2022', 'One post a day for sixty days: the Gambit build, a sign language trainer, the students I mentored, and whatever else happened.', 'log/', 'Open the log', 'Words', '26,424', 'Entries', '60', 'Solo'],
['hw', 'Scissor lift design report', 'MEEN 361, Texas A&M', 'Apr 2021', 'A hand-cranked lift made from one rod, one bar and one plate. Requirements against results, drawings, and a weight estimate checked on the scale.', 'media/documents/projectDocs/Scissorlift%20Report.pdf', 'Read the report (PDF)', 'Vertical travel', '208.17 mm', 'Weight', '957 g', 'Three teammates']
];
const KIND = { all: 'All', hw: 'Hardware', ml: 'Machine learning', wr: 'Writing' };
class Component extends DCLogic {
constructor(props) { super(props); this.state = { f: 'all', open: 1 }; }
renderVals() {
const s = this.state;
const shown = D.map((d, i) => ({ d, i })).filter(x => s.f === 'all' || x.d[0] === s.f);
return {
rootCls: this.props.embed ? 'hd emb' : 'hd',
chips: Object.keys(KIND).map(k => ({ label: KIND[k] + ' ' + (k === 'all' ? D.length : D.filter(d => d[0] === k).length), on: s.f === k, cls: 'dchip' + (s.f === k ? ' on' : ''), go: () => this.setState({ f: k, open: -1 }) })),
count: shown.length + (shown.length === 1 ? ' document' : ' documents'),
rows: shown.map(x => { const d = x.d, on = s.open === x.i; return { no: 'F-' + String(x.i + 1).padStart(2, '0'), title: d[1], course: d[2], date: d[3], pm: on ? '\u2212' : '+', on, cls: 'drow' + (on ? ' on' : ''), go: () => this.setState({ open: on ? -1 : x.i }), sum: d[4], href: B + d[5], link: d[6] + ' \u2192', k1: d[7], v1: d[8], k2: d[9], v2: d[10], who: d[11] }; })
};
}
}

mount('H-Papers', Component, { embed: true });

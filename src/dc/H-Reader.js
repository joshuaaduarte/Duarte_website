import { DCLogic, mount } from './runtime.js';

const R = [
{ key: 'hire', label: 'I am hiring', kicker: 'For a recruiter or hiring manager',
head: 'Senior Mechanical Engineer on the Drive Unit team at Lucid Motors.',
body: 'I lead sustaining engineering across the Air, Gravity and Sapphire programs. When something goes wrong in production or in the field, I reproduce it on the bench, trace it to the root cause, and drive the fix through validation and into production. I fix processes, not just parts.',
total: 'about three minutes',
ops: [['Op 10', 'The résumé', 'One page, as a PDF.', '/media/documents/Duarte-Joshua.pdf', '60 seconds'], ['Op 20', 'Part or process', 'How I think about a problem, as a line you run yourself.', '/lab/#process', '30 seconds'], ['Op 30', 'One case file', 'A real failure on Gambit, from symptom to fix.', '/work/gambit/#case', '60 seconds'], ['Op 40', 'Write to me', 'Email and LinkedIn, at the foot of every page.', '#contact', '30 seconds']] },
{ key: 'eng', label: 'I am an engineer', kicker: 'For someone who wants the detail',
head: 'The cause is not always the part. Often it is the process around it.',
body: 'What a supplier can hold, how much an assembly varies, how a feature gets inspected, or how a technician services it. I fix whichever one is actually failing. The pages on this route show the work with the numbers left in.',
total: 'as long as you like',
ops: [['Op 10', 'Gambit, the full build', 'Revisions, parts list, the summer 2022 build log and the first full game on video.', '/work/gambit/', 'Read'], ['Op 20', 'How the board sees', 'Drag a piece over the sensor grid and watch the readings.', '/work/gambit/sensing/', 'Play'], ['Op 30', 'Will it fit', 'A tolerance stack you can drag.', '/lab/#stack', 'Play'], ['Op 40', 'Toolbox', 'The calculators I use, each with its checks.', '/tools/', 'Use']] },
{ key: 'friend', label: 'I just know Josh', kicker: 'For friends, family and the curious',
head: 'Outside work I build things end to end.',
body: 'A chessboard that moves its own pieces, a walnut chair cut by hand, and the software I run my days on. Start with the fun parts. The job titles will still be there afterward.',
total: 'no clock running',
ops: [['Op 10', 'Play Gambit', 'Move a piece and watch the board answer.', '/play/', 'Play'], ['Op 20', 'The logbook', 'Sixty days of one summer, one entry a day.', '/log/', 'Read'], ['Op 30', 'Made by hand', 'Seven pieces in wood, leather and canvas.', '/work/workshop/', 'Look'], ['Op 40', 'Would you go?', 'A left-turn game from a hackathon project.', '/work/right-left/', 'Play']] }
];
class Component extends DCLogic {
constructor(props) { super(props); this.state = { r: 'hire' }; }
componentDidMount() {
const read = () => { const k = location.hash.slice(1); if (R.some(x => x.key === k)) this.setState({ r: k }); };
read();
window.addEventListener('hashchange', read);
}
renderVals() {
const cur = R.find(x => x.key === this.state.r);
return {
rootCls: this.props.embed ? 'hq emb' : 'hq',
tabs: R.map(x => ({ label: x.label, on: String(x.key === cur.key), cls: 'qbtn' + (x.key === cur.key ? ' on' : ''), go: () => { this.setState({ r: x.key }); history.replaceState(null, '', '#' + x.key); } })),
view: [{ key: cur.key, kicker: cur.kicker, head: cur.head, body: cur.body, total: cur.total,
ops: cur.ops.map(o => ({ op: o[0], name: o[1], why: o[2], href: o[3], time: o[4] })) }]
};
}
}

mount('H-Reader', Component, { embed: true });

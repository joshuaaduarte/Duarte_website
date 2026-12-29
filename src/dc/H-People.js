import { DCLogic, mount } from './runtime.js';

const R = [
{ when: 'May 2021 to May 2022', title: 'President', org: 'SHPE at Texas A&M', kicker: 'A chapter of more than 400',
text: 'I led a board of eight. Our job was professional, academic, technical and social development for every member, and more than 400 people registered that year.',
bars: ['Registered members', 229, 400, 'about 229', '400+', 'Up 74.7 percent on the year before.'] },
{ when: 'May 2020 to May 2021', title: 'Director of Technical Affairs', org: 'SHPE at Texas A&M', kicker: 'A committee that built things',
text: 'I started a technical committee that ran the chapter website, automated its points system and built apps, and taught members web development and JavaScript along the way.',
bars: ['Committee members', 7, 47, 'about 7', '47', 'Up 571 percent on the years before.'] },
{ when: 'Summer 2022', title: 'The internship I made up', org: 'My students, no company behind it', kicker: 'When there was no internship to get',
text: 'I was mentoring a few students who could not get an internship that summer, so I ran one for them: design, problem-solving and prototyping, with me critiquing their designs.',
link: ['Read the day it started \u2192', '/log/day-1/'] },
{ when: 'From Sept 2022', title: 'M.Eng. Ambassador', org: 'UC Berkeley', kicker: 'Bringing people in',
text: 'I represented the Master of Engineering program to prospective students, and oversaw events that helped the 2022 to 2023 cohort feel like a community.' },
{ when: 'May 2025 to now', title: 'President, HOLA employee resource group', org: 'Lucid Motors', kicker: 'The same work, now at work',
text: 'I oversee the group\u2019s operations, its initiatives and stakeholder engagement, and keep it aligned with wider inclusion and business goals.' }
];
class Component extends DCLogic {
constructor(props) { super(props); this.state = { i: 0 }; }
renderVals() {
const s = this.state, r = R[s.i];
return {
rootCls: this.props.embed ? 'hz emb' : 'hz',
roles: R.map((x, i) => ({ when: x.when, title: x.title, org: x.org, on: i === s.i, pm: i === s.i ? '\u2022' : '', cls: 'zrole' + (i === s.i ? ' on' : ''), go: () => this.setState({ i }) })),
detail: [{ kicker: r.kicker, text: r.text, textCls: 'cond zink', hasBars: !!r.bars, barTitle: r.bars ? r.bars[0] : '', w0: 'width: ' + (r.bars ? Math.max(2, r.bars[1] / r.bars[2] * 100).toFixed(1) : 0) + '%', v0: r.bars ? r.bars[3] : '', v1: r.bars ? r.bars[4] : '', barNote: r.bars ? r.bars[5] : '', hasLink: !!r.link, link: r.link ? r.link[0] : '', href: r.link ? r.link[1] : '#' }]
};
}
}

mount('H-People', Component, { embed: true });

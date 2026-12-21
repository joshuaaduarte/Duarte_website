import { DCLogic, mount } from './runtime.js';

const ITEMS = [
  {"k": "chair", "n": "Walnut chair", "c": "Wood", "img": "/img/made/chair.webp", "t": "Hand made wooden walnut chair utilizing Japanese pull saw, chisels, hand planes, and bit of grit.", "mat": "Walnut", "tools": "Japanese pull saw, chisels, hand planes", "tb": "Wood movement", "tbn": "A seat and arms in solid walnut move with the seasons.", "no": "M-01", "alt": "Walnut lounge chair with a dark leather seat"},
  {"k": "key", "n": "Key and picture holder", "c": "Wood", "img": "/img/made/key.webp", "t": "Key holder made out of walnut with 3D printed hooks and customizable mounting system.", "mat": "Walnut, 3D printed hooks", "tools": "3D printer", "tb": "3D print cost", "tbn": "For the printed hooks.", "no": "M-02", "alt": "Walnut key and picture holder"},
  {"k": "plant", "n": "Patio planters", "c": "Wood", "img": "/img/made/plant.webp", "t": "Hand crafted patio planters made out of cedar to withstand the elements while minimizing cost with budget of $45.", "mat": "Cedar", "tools": "", "tb": "Cut list and Board feet", "tbn": "A $45 budget is a cut list problem.", "no": "M-03", "alt": "Cedar patio planters"},
  {"k": "box", "n": "Engagement box", "c": "Wood", "img": "/img/made/box.webp", "t": "Custom walnut engagement box made utilizing a mill and laser engraver (she said yes!)", "mat": "Walnut", "tools": "Mill, laser engraver", "tb": "Laser time and energy", "tbn": "For the engraving.", "no": "M-04", "alt": "Walnut engagement ring box holding a ring"},
  {"k": "apron", "n": "Apron", "c": "Sewing", "img": "/img/made/apron.webp", "t": "First sewing project, a maker kitchen apron made from durable canvas and leather.", "mat": "Canvas, leather", "tools": "", "tb": "", "tbn": "", "no": "M-05", "alt": "Brown canvas apron with leather pockets"},
  {"k": "bag", "n": "CW Morgan bag", "c": "Sewing", "img": "/img/made/bag.webp", "t": "Reverse engineered $1000+ CW Morgan bag to learn about leather crafting and sewing techniques.", "mat": "", "tools": "", "tb": "", "tbn": "", "no": "M-06", "alt": "Bag modeled on a CW Morgan design"},
  {"k": "journal", "n": "Leather journal cover", "c": "Leather", "img": "/img/made/journal.webp", "t": "Hand-cut, stitched, and finished leather journal cover for my daily carry journal.", "mat": "Leather", "tools": "Cut and stitched by hand", "tb": "", "tbn": "", "no": "M-07", "alt": "Leather journal cover on a wooden desk"},
];
const CATS = ['All', 'Wood', 'Sewing', 'Leather'];
class Component extends DCLogic {
  constructor(p) { super(p); this.state = { cat: 'All', sel: 'chair' }; }
  shown() { const c = this.state.cat; return ITEMS.filter(i => c === 'All' || i.c === c); }
  setCat(c) {
    const list = ITEMS.filter(i => c === 'All' || i.c === c);
    const keep = list.some(i => i.k === this.state.sel);
    this.setState({ cat: c, sel: keep ? this.state.sel : list[0].k });
  }
  move(d) {
    const list = this.shown();
    const i = list.findIndex(x => x.k === this.state.sel);
    this.setState({ sel: list[(i + d + list.length) % list.length].k });
  }
  renderVals() {
    const { cat, sel } = this.state;
    const list = this.shown();
    const cur = ITEMS.find(i => i.k === sel) || ITEMS[0];
    return {
      rootCls: 'hz' + (this.props.embed ? ' emb' : ''),
      chips: CATS.map(c => ({
        label: c + ' ' + ITEMS.filter(i => c === 'All' || i.c === c).length,
        cls: 'mchip' + (c === cat ? ' on' : ''), on: c === cat ? 'true' : 'false',
        pick: () => this.setCat(c)
      })),
      cards: list.map(i => ({
        n: i.n, img: i.img, alt: i.alt, meta: i.no + ' · ' + i.c,
        cls: 'mcard' + (i.k === sel ? ' on' : ''), on: i.k === sel ? 'true' : 'false',
        pick: () => this.setState({ sel: i.k })
      })),
      sel: {
        n: cur.n, img: cur.img, alt: cur.alt, meta: cur.no + ' · ' + cur.c,
        t: cur.t, mat: cur.mat, tools: cur.tools,
        tb: cur.tb, tbn: cur.tbn, hasTb: !!cur.tb
      },
      pos: (list.findIndex(x => x.k === sel) + 1) + ' of ' + list.length,
      prev: () => this.move(-1), next: () => this.move(1)
    };
  }
}

mount('H-Made', Component, { embed: true });

import { DCLogic, mount } from './runtime.js';

const W = 760, H = 440, RX0 = 90, RX1 = 670, RY = 360, FOV = 36;
const THINGS = [
  { k: 'a', sn: 'Shelf', n: 'A project on the shelf', x: 130, y: 70, tilt: 20 },
  { k: 'b', sn: 'Me', n: 'Me', x: 380, y: 110, tilt: 0 },
  { k: 'c', sn: 'Bed', n: 'The messy bed', x: 650, y: 60, tilt: -20 }
];
class Component extends DCLogic {
  constructor(p) {
    super(p);
    this.state = { track: false };
    this.s = 0.5; this.pan = 0; this.tilt = 0; this.jx = 0; this.jy = 0; this.sl = 0; this.t = 0; this.raf = 0; this.seen = {};
    this.viewRef = el => { if (el) { this.view = el; this.paint(); } };
    this.roRef = el => { if (el) { this.ro = el; this.paint(); } };
    this.knobRef = el => { if (el) this.knob = el; };
    this.padRef = el => { if (el && el !== this.pad) { this.pad = el; this.bindPad(el); } };
    this.leftRef = el => { if (el && el !== this.lb) { this.lb = el; this.bindHold(el, -1); } };
    this.rightRef = el => { if (el && el !== this.rb) { this.rb = el; this.bindHold(el, 1); } };
  }
  bindPad(el) {
    const set = e => {
      const r = el.getBoundingClientRect();
      let x = (e.clientX - r.left - r.width / 2) / (r.width / 2 - 28), y = (e.clientY - r.top - r.height / 2) / (r.height / 2 - 28);
      const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
      this.jx = x; this.jy = y; this.kick();
    };
    let down = false;
    el.addEventListener('pointerdown', e => { down = true; try { el.setPointerCapture(e.pointerId); } catch (_) {} set(e); });
    el.addEventListener('pointermove', e => { if (down) set(e); });
    const up = () => { down = false; this.jx = 0; this.jy = 0; this.paint(); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('keydown', e => {
      const k = e.key; let hit = true;
      if (k === 'ArrowLeft') this.pan -= 4; else if (k === 'ArrowRight') this.pan += 4;
      else if (k === 'ArrowUp') this.tilt += 4; else if (k === 'ArrowDown') this.tilt -= 4;
      else if (k === ',' || k === 'a') this.s -= 0.03; else if (k === '.' || k === 'd') this.s += 0.03; else hit = false;
      if (hit) { e.preventDefault(); this.clamp(); this.paint(); }
    });
  }
  bindHold(el, d) {
    const on = e => { e.preventDefault(); this.s += d * 0.03; this.clamp(); this.sl = d; this.kick(); };
    const off = () => { this.sl = 0; };
    el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointerleave', off); el.addEventListener('pointercancel', off);
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.s += d * 0.03; this.clamp(); this.paint(); } });
  }
  clamp() {
    this.s = Math.max(0, Math.min(1, this.s)); this.pan = Math.max(-80, Math.min(80, this.pan)); this.tilt = Math.max(-30, Math.min(30, this.tilt));
  }
  kick() { if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(t => this.tick(t)); } }
  me() { return this.state.track ? { x: 380 + 230 * Math.sin(this.t * 0.7), y: 110 } : THINGS[1]; }
  tick(now) {
    this.raf = 0;
    if (!this.view || !this.view.isConnected) return;
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.t += dt;
    this.pan += this.jx * 70 * dt; this.tilt -= this.jy * 40 * dt; this.s += this.sl * 0.35 * dt;
    if (this.state.track) {
      const cx = RX0 + this.s * (RX1 - RX0), m = this.me();
      const want = Math.atan2(m.x - cx, RY - m.y) * 180 / Math.PI;
      this.pan += (want - this.pan) * Math.min(1, 4 * dt);
      this.tilt += (0 - this.tilt) * Math.min(1, 4 * dt);
    }
    this.clamp(); this.paint();
    if (this.state.track || this.jx || this.jy || this.sl) this.raf = requestAnimationFrame(t => this.tick(t));
  }
  status() {
    const cx = RX0 + this.s * (RX1 - RX0);
    const list = THINGS.map(o => (o.k === 'b' ? Object.assign({}, o, this.me()) : o));
    let inFrame = null;
    list.forEach(o => {
      const a = Math.atan2(o.x - cx, RY - o.y) * 180 / Math.PI;
      o.hit = Math.abs(a - this.pan) < FOV / 2 && Math.abs(o.tilt - this.tilt) < 12;
      if (o.hit) { inFrame = o; this.seen[o.k] = true; }
    });
    return { cx, list, inFrame };
  }
  paint() {
    const { cx, list, inFrame } = this.status();
    if (this.knob) this.knob.style.transform = 'translate(' + (this.jx * 62).toFixed(1) + 'px,' + (this.jy * 62).toFixed(1) + 'px)';
    if (this.ro) {
      const cell = (a, b) => '<div><span>' + a + '</span><span>' + b + '</span></div>';
      this.ro.innerHTML = cell('Slide', Math.round(this.s * 100) + '%') + cell('Pan', Math.round(this.pan) + '°') + cell('Tilt', Math.round(this.tilt) + '°') + cell('Found', Object.keys(this.seen).length + ' of 3');
    }
    if (!this.view) return;
    const nw = this.view.clientWidth > 0 && this.view.clientWidth < 520;
    const rad = this.pan * Math.PI / 180, L = 420, h = FOV / 2 * Math.PI / 180;
    const p = a => (cx + Math.sin(a) * L).toFixed(1) + ',' + (RY - Math.cos(a) * L).toFixed(1);
    let g = '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" font-family="Barlow, sans-serif" font-size="' + (nw ? 24 : 11) + '">';
    g += '<defs><clipPath id="gcl"><rect x="0" y="0" width="' + W + '" height="' + H + '"/></clipPath></defs>';
    g += '<polygon clip-path="url(#gcl)" points="' + cx.toFixed(1) + ',' + RY + ' ' + p(rad - h) + ' ' + p(rad + h) + '" fill="#F0894A" fill-opacity="' + (inFrame ? 0.22 : 0.1) + '" stroke="#F0894A" stroke-opacity="0.6"/>';
    list.forEach(o => {
      const c = o.hit ? '#F0894A' : (this.seen[o.k] ? '#D8D3CA' : '#5A564F');
      g += '<circle cx="' + o.x.toFixed(1) + '" cy="' + o.y + '" r="13" fill="' + (o.hit ? '#F0894A' : 'none') + '" stroke="' + c + '" stroke-width="1.5"/>';
      g += '<text x="' + o.x.toFixed(1) + '" y="' + (o.y - 22) + '" text-anchor="middle" fill="' + (o.hit ? '#F2EFE8' : '#A49F96') + '" letter-spacing="0.6">' + (nw ? o.sn : o.n).toUpperCase() + '</text>';
      if (!nw) g += '<text x="' + o.x.toFixed(1) + '" y="' + (o.y + 30) + '" text-anchor="middle" fill="#5A564F" font-size="9">' + (o.tilt > 0 ? 'UP HIGH' : o.tilt < 0 ? 'DOWN LOW' : 'EYE LEVEL') + '</text>';
    });
    g += '<line x1="' + RX0 + '" y1="' + (RY - 7) + '" x2="' + RX1 + '" y2="' + (RY - 7) + '" stroke="#A49F96" stroke-width="2"/><line x1="' + RX0 + '" y1="' + (RY + 7) + '" x2="' + RX1 + '" y2="' + (RY + 7) + '" stroke="#A49F96" stroke-width="2"/>';
    g += '<line x1="' + RX0 + '" y1="' + RY + '" x2="' + RX1 + '" y2="' + RY + '" stroke="#5A564F" stroke-width="3" stroke-dasharray="3 3"/>';
    g += '<rect x="' + (RX0 - 26) + '" y="' + (RY - 14) + '" width="26" height="28" fill="#2C2A27" stroke="#5A564F"/><rect x="' + RX1 + '" y="' + (RY - 16) + '" width="34" height="32" fill="#2C2A27" stroke="#A49F96"/><text x="' + (RX1 + 17) + '" y="' + (RY + 34) + '" text-anchor="middle" fill="#5A564F" font-size="' + (nw ? 0 : 9) + '">MOTOR</text>';
    g += '<rect x="' + (cx - 24).toFixed(1) + '" y="' + (RY - 18) + '" width="48" height="36" fill="#1B1A18" stroke="#F2EFE8" stroke-width="1.5"/>';
    g += '<g transform="translate(' + cx.toFixed(1) + ' ' + RY + ') rotate(' + this.pan.toFixed(1) + ')"><rect x="-13" y="-22" width="26" height="30" rx="3" fill="#121110" stroke="#F0894A" stroke-width="1.5"/><circle cx="0" cy="-22" r="6" fill="#F0894A"/></g>';
    const ix = 44, iy = 414, tr = -this.tilt;
    g += '<text x="' + ix + '" y="' + (iy - 18) + '" text-anchor="middle" fill="#5A564F" font-size="' + (nw ? 0 : 9) + '">SIDE · TILT</text><line x1="' + (ix - 24) + '" y1="' + (iy + 14) + '" x2="' + (ix + 24) + '" y2="' + (iy + 14) + '" stroke="#5A564F"/>';
    g += '<g transform="translate(' + ix + ' ' + iy + ') rotate(' + tr.toFixed(1) + ')"><rect x="-12" y="-8" width="24" height="16" rx="2" fill="#121110" stroke="#F0894A" stroke-width="1.5"/><line x1="12" y1="0" x2="30" y2="0" stroke="#F0894A" stroke-dasharray="2 2"/></g>';
    g += '<text x="' + (W - 14) + '" y="' + (H - 14) + '" text-anchor="end" fill="' + (inFrame ? '#F0894A' : '#A49F96') + '" font-size="' + (nw ? 24 : 12) + '" letter-spacing="0.8">' + (inFrame ? 'IN FRAME: ' + (nw ? inFrame.sn : inFrame.n).toUpperCase() : 'NOTHING IN FRAME') + '</text>';
    g += '</svg>';
    this.view.innerHTML = g;
  }
  renderVals() {
    const { track } = this.state;
    setTimeout(() => { this.paint(); if (this.state.track) this.kick(); }, 0);
    return {
      rootCls: 'hz' + (this.props.embed ? ' emb' : ''),
      viewRef: this.viewRef, roRef: this.roRef, knobRef: this.knobRef, padRef: this.padRef, leftRef: this.leftRef, rightRef: this.rightRef,
      aria: 'Camera on a rail seen from above, with three things in the room to find',
      trackCls: 'gbtn' + (track ? ' on' : ''), trackOn: track ? 'true' : 'false', trackLabel: track ? 'Tracking “Me”: on' : 'Track “Me”',
      toggleTrack: () => this.setState({ track: !track }),
      reset: () => { this.s = 0.5; this.pan = 0; this.tilt = 0; this.seen = {}; this.setState({ track: false }); }
    };
  }
}

mount('H-Gimbal', Component, { embed: true });

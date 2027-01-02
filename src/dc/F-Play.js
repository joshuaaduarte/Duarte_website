import { DCLogic, mount } from './runtime.js';

export class Gambit extends DCLogic {
constructor(props) {
super(props);
this.state = Object.assign(this.fresh(), { xray: true });
this.timer = null; this.raf = null;
}
componentWillUnmount() { this.stop(); }
stop() { clearTimeout(this.timer); if (this.raf && typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(this.raf); this.raf = null; }
shapes() { return {"P":{"d":"M10.5 40h24a1 1 0 0 0 1-1v-1.5a1 1 0 0 0-1-1h-24a1 1 0 0 0-1 1V39a1 1 0 0 0 1 1zM22.5 8.5a4.5 4.5 0 0 0-3.3 7.6 6.2 6.2 0 0 0-2.7 5.1c0 1.9.9 3.6 2.3 4.7-3.6 1.7-6.3 5.3-6.8 10.6h21c-.5-5.3-3.2-8.9-6.8-10.6a6 6 0 0 0 2.3-4.7 6.2 6.2 0 0 0-2.7-5.1 4.5 4.5 0 0 0-3.3-7.6z","det":""},"R":{"d":"M10.5 40h24a1 1 0 0 0 1-1v-1.5a1 1 0 0 0-1-1h-24a1 1 0 0 0-1 1V39a1 1 0 0 0 1 1zM13.5 36.5l1.5-4h15l1.5 4zM15.5 32.5V17.5h14v15zM13 17.5l-1-1.5V9h4.5v3h3V9h6v3h3V9H33v7l-1 1.5z","det":"M15.5 17.5h14M15.5 32.5h14"},"B":{"d":"M10.5 40h24a1 1 0 0 0 1-1v-1.5a1 1 0 0 0-1-1h-24a1 1 0 0 0-1 1V39a1 1 0 0 0 1 1zM14 36.5c.5-2.5 2.5-4 4-5.5-3.5-2-5.5-5.2-5.5-9 0-4.6 4.2-8.8 10-12 5.8 3.2 10 7.4 10 12 0 3.8-2 7-5.5 9 1.5 1.5 3.5 3 4 5.5zM22.5 10a2.6 2.6 0 1 1 0-5.2 2.6 2.6 0 0 1 0 5.2z","det":"M25 14.5l-4.5 7M18.5 31h8"},"N":{"d":"M10.5 40h24a1 1 0 0 0 1-1v-1.5a1 1 0 0 0-1-1h-24a1 1 0 0 0-1 1V39a1 1 0 0 0 1 1zM13 36.5c.2-5.4 3.2-8.6 7.6-12.2-.4-1.9-2.3-2.5-4.3-2-2.2.6-4.3 2.6-6.1 1.3-1.5-1.1-1-3.1.6-4.9 3.2-3.4 4.9-6.6 6.4-9.4l-.4-3.6 3.2 2.8c7.9-.4 14.4 5.4 14.4 15.4 0 5.7-1 10-2.2 12.6z","det":"M27.5 13.5c2.3 3.2 3.3 7.6 2.9 12.6M15.7 16.3h.1"},"Q":{"d":"M10.5 40h24a1 1 0 0 0 1-1v-1.5a1 1 0 0 0-1-1h-24a1 1 0 0 0-1 1V39a1 1 0 0 0 1 1zM14 36.5c.3-1.8 1-3.2 2-4.2L11.5 15.8l5.6 8.4.8-11.6 4.6 10.6 4.6-10.6.8 11.6 5.6-8.4L29 32.3c1 1 1.7 2.4 2 4.2zM11.5 15.8a2.2 2.2 0 1 1 0-4.4 2.2 2.2 0 0 1 0 4.4zM17.9 12.6a2.2 2.2 0 1 1 0-4.4 2.2 2.2 0 0 1 0 4.4zM27.1 12.6a2.2 2.2 0 1 1 0-4.4 2.2 2.2 0 0 1 0 4.4zM33.5 15.8a2.2 2.2 0 1 1 0-4.4 2.2 2.2 0 0 1 0 4.4zM22.5 11a2.2 2.2 0 1 1 0-4.4 2.2 2.2 0 0 1 0 4.4z","det":"M16 32.3h13"},"K":{"d":"M10.5 40h24a1 1 0 0 0 1-1v-1.5a1 1 0 0 0-1-1h-24a1 1 0 0 0-1 1V39a1 1 0 0 0 1 1zM13 36.5c.3-2.5 1.4-4.3 2.5-5.5-3.4-2.8-5.5-6-5.5-9.8 0-3.8 3.1-6.4 6.7-6.4 2.6 0 4.6 1.4 5.8 3.4 1.2-2 3.2-3.4 5.8-3.4 3.6 0 6.7 2.6 6.7 6.4 0 3.8-2.1 7-5.5 9.8 1.1 1.2 2.2 3 2.5 5.5zM21.4 13.8V9.6h-3V7.4h3V4.2h2.2v3.2h3v2.2h-3v4.2z","det":"M15.5 31h14M22.5 18.6v11"}}; }
home() { return [-1.5, -0.5]; }
fresh() {
const b = new Array(64).fill(null), ids = new Array(64).fill(-1), pz = [];
const back = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
const put = (i, p) => { b[i] = p; ids[i] = pz.length; pz.push({ t: p[1], c: p[0], x: i & 7, y: i >> 3, sc: 1, z: 2, lift: false }); };
for (let c = 0; c < 8; c++) { put(c, 'b' + back[c]); put(8 + c, 'bP'); put(48 + c, 'wP'); put(56 + c, 'w' + back[c]); }
const h = this.home();
const start = { b, cr: 'KQkq', ep: -1, half: 0 };
return { board: b, cr: 'KQkq', ep: -1, half: 0, reps: [this.key(start, 'w')], promo: null, hideOver: false, ids, pz, trays: { w: 0, b: 0 }, car: { x: h[0], y: h[1] }, mag: false, trail: '', sel: -1, log: [], last: null, hist: [], plies: [], undos: 0, over: '', busy: false, mover: '', carriage: 'Homed, magnet off' };
}
name(i) { return 'abcdefgh'[i & 7] + (8 - (i >> 3)); }
// Position = { b: 64 squares, cr: castling rights 'KQkq', ep: en passant target or -1, half: moves since a capture or pawn move }.
pseudo(b, i, ep) {
const p = b[i]; if (!p) return [];
const col = p[0], t = p[1], r = i >> 3, c = i & 7, out = [];
const inb = (rr, cc) => rr >= 0 && rr < 8 && cc >= 0 && cc < 8;
const add = (rr, cc) => { if (!inb(rr, cc)) return false; const q = b[rr * 8 + cc]; if (!q) { out.push(rr * 8 + cc); return true; } if (q[0] !== col) out.push(rr * 8 + cc); return false; };
if (t === 'P') {
const d = col === 'w' ? -1 : 1, s = col === 'w' ? 6 : 1;
if (inb(r + d, c) && !b[(r + d) * 8 + c]) { out.push((r + d) * 8 + c); if (r === s && !b[(r + 2 * d) * 8 + c]) out.push((r + 2 * d) * 8 + c); }
[-1, 1].forEach((dc) => { if (inb(r + d, c + dc)) { const sq = (r + d) * 8 + c + dc, q = b[sq]; if ((q && q[0] !== col) || sq === ep) out.push(sq); } });
} else if (t === 'N') {
[[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]].forEach(([dr, dc]) => add(r + dr, c + dc));
} else if (t === 'K') {
for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (dr || dc) add(r + dr, c + dc);
} else {
const rook = [[1, 0], [-1, 0], [0, 1], [0, -1]], bish = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const dirs = t === 'R' ? rook : t === 'B' ? bish : rook.concat(bish);
dirs.forEach(([dr, dc]) => { let k = 1; while (add(r + dr * k, c + dc * k)) k++; });
}
return out;
}
// Is square sq attacked by side `by`? Works for empty squares too (needed for castling).
attacked(b, sq, by) {
if (sq < 0) return false;
const r = sq >> 3, c = sq & 7;
const at = (rr, cc) => (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 ? b[rr * 8 + cc] : undefined);
const pr = by === 'w' ? r + 1 : r - 1;
if (at(pr, c - 1) === by + 'P' || at(pr, c + 1) === by + 'P') return true;
const N = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
for (let k = 0; k < 8; k++) if (at(r + N[k][0], c + N[k][1]) === by + 'N') return true;
for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if ((dr || dc) && at(r + dr, c + dc) === by + 'K') return true;
const rays = [[1, 0, 'R'], [-1, 0, 'R'], [0, 1, 'R'], [0, -1, 'R'], [1, 1, 'B'], [1, -1, 'B'], [-1, 1, 'B'], [-1, -1, 'B']];
for (let k = 0; k < 8; k++) {
const [dr, dc, kind] = rays[k];
let rr = r + dr, cc = c + dc, q;
while ((q = at(rr, cc)) === null) { rr += dr; cc += dc; }
if (q && q[0] === by && (q[1] === kind || q[1] === 'Q')) return true;
}
return false;
}
castles(pos, i) {
const b = pos.b, col = b[i][0], opp = col === 'w' ? 'b' : 'w', out = [];
const k = col === 'w' ? 60 : 4;
if (i !== k || this.attacked(b, k, opp)) return out;
const K = col === 'w' ? 'K' : 'k', Q = col === 'w' ? 'Q' : 'q';
if (pos.cr.indexOf(K) >= 0 && !b[k + 1] && !b[k + 2] && b[k + 3] === col + 'R' && !this.attacked(b, k + 1, opp) && !this.attacked(b, k + 2, opp)) out.push(k + 2);
if (pos.cr.indexOf(Q) >= 0 && !b[k - 1] && !b[k - 2] && !b[k - 3] && b[k - 4] === col + 'R' && !this.attacked(b, k - 1, opp) && !this.attacked(b, k - 2, opp)) out.push(k - 2);
return out;
}
// Describe a move fully: what it captures (en passant captures off the target square), whether it castles, and what a pawn promotes to.
move(pos, f, t, promo) {
const b = pos.b, p = b[f], m = { f, t, p, cap: -1, castle: null, promo: '', ep: false };
if (b[t]) m.cap = t;
else if (p[1] === 'P' && t === pos.ep && (f & 7) !== (t & 7)) { m.cap = t + (p[0] === 'w' ? 8 : -8); m.ep = true; }
if (p[1] === 'K' && Math.abs(t - f) === 2) m.castle = t > f ? [f + 3, f + 1] : [f - 4, f - 1];
if (p[1] === 'P' && (t < 8 || t > 55)) m.promo = promo || 'Q';
return m;
}
apply(pos, m) {
const b = pos.b.slice(), pc = b[m.f];
if (m.cap >= 0) b[m.cap] = null;
b[m.f] = null; b[m.t] = m.promo ? pc[0] + m.promo : pc;
if (m.castle) { b[m.castle[1]] = b[m.castle[0]]; b[m.castle[0]] = null; }
let cr = pos.cr;
const lose = { 60: 'KQ', 63: 'K', 56: 'Q', 4: 'kq', 7: 'k', 0: 'q' };
[m.f, m.t].forEach((sq) => { (lose[sq] || '').split('').forEach((ch) => { cr = cr.replace(ch, ''); }); });
const ep = pc[1] === 'P' && Math.abs(m.t - m.f) === 16 ? (m.f + m.t) / 2 : -1;
const half = pc[1] === 'P' || m.cap >= 0 ? 0 : pos.half + 1;
return { b, cr, ep, half };
}
inCheck(pos, col) { return this.attacked(pos.b, pos.b.indexOf(col + 'K'), col === 'w' ? 'b' : 'w'); }
legal(pos, i) {
const b = pos.b; if (!b[i]) return [];
const col = b[i][0];
const ts = this.pseudo(b, i, pos.ep).concat(b[i][1] === 'K' ? this.castles(pos, i) : []);
return ts.filter((t) => !this.inCheck(this.apply(pos, this.move(pos, i, t)), col));
}
all(pos, col) {
const out = [];
for (let i = 0; i < 64; i++) if (pos.b[i] && pos.b[i][0] === col) this.legal(pos, i).forEach((t) => out.push(this.move(pos, i, t)));
return out;
}
key(pos, side) {
const epLive = pos.ep >= 0 && this.all(pos, side).some((m) => m.ep);
return pos.b.map((q) => q || '.').join('') + side + pos.cr + (epLive ? pos.ep : '');
}
note(pos, m) {
let s;
if (m.castle) s = m.t > m.f ? 'O-O' : 'O-O-O';
else s = (m.p[1] === 'P' ? '' : m.p[1]) + this.name(m.f) + (m.cap >= 0 ? '×' : '–') + this.name(m.t) + (m.promo ? '=' + m.promo : '') + (m.ep ? ' e.p.' : '');
const n = this.apply(pos, m), opp = m.p[0] === 'w' ? 'b' : 'w';
if (this.inCheck(n, opp)) s += this.all(n, opp).length ? '+' : '#';
return s;
}
noMaterial(b) {
const rest = [];
for (let i = 0; i < 64; i++) if (b[i] && b[i][1] !== 'K') rest.push([b[i][1], ((i >> 3) + (i & 7)) % 2]);
if (rest.length === 0) return true;
if (rest.length === 1 && (rest[0][0] === 'N' || rest[0][0] === 'B')) return true;
return rest.every((q) => q[0] === 'B') && rest.every((q) => q[1] === rest[0][1]);
}
// `side` is about to move in `pos`; reps holds the position keys seen so far, including this one.
ending(pos, side, reps) {
if (!this.all(pos, side).length) return this.inCheck(pos, side) ? (side === 'w' ? 'Checkmate. Gambit wins.' : 'Checkmate. You win.') : 'Stalemate. It’s a draw.';
if (this.noMaterial(pos.b)) return 'Draw. Nobody can checkmate.';
if (pos.half >= 100) return 'Draw by the fifty-move rule.';
const k = reps[reps.length - 1];
if (reps.filter((x) => x === k).length >= 3) return 'Draw by threefold repetition.';
return '';
}
// Gambit's brain: a two-ply alpha-beta search with a capture search at the leaves, material plus simple square tables.
score(pos) {
const val = { P: 100, N: 310, B: 325, R: 500, Q: 900, K: 0 };
let s = 0, minor = 0;
for (let i = 0; i < 64; i++) { const q = pos.b[i]; if (q && q[1] !== 'K' && q[1] !== 'P') minor += val[q[1]]; }
const late = minor < 2600;
for (let i = 0; i < 64; i++) {
const q = pos.b[i]; if (!q) continue;
const r = i >> 3, c = i & 7, rel = q[0] === 'w' ? 7 - r : r, centre = 3.5 - Math.max(Math.abs(3.5 - r), Math.abs(3.5 - c));
let v = val[q[1]];
if (q[1] === 'P') v += rel * rel * 2 + (c > 1 && c < 6 && rel >= 2 ? 8 : 0);
else if (q[1] === 'N' || q[1] === 'B') v += centre * 10 - (rel === 0 ? 12 : 0);
else if (q[1] === 'Q') v += centre * 3;
else if (q[1] === 'K') v += late ? centre * 12 : (rel === 0 && (c <= 2 || c >= 6) ? 25 : -centre * 6 - rel * 10);
s += q[0] === 'b' ? v : -v;
}
return s;
}
// Captures and promotions only, for the quiet-position search at the leaves.
noisy(pos, side) {
const out = [];
for (let i = 0; i < 64; i++) {
const q = pos.b[i]; if (!q || q[0] !== side) continue;
this.pseudo(pos.b, i, pos.ep).forEach((t) => {
if (!pos.b[t] && !(q[1] === 'P' && (t === pos.ep || t < 8 || t > 55))) return;
const m = this.move(pos, i, t);
if (!this.inCheck(this.apply(pos, m), side)) out.push(m);
});
}
return out;
}
search(pos, side, depth, alpha, beta, qd) {
const opp = side === 'w' ? 'b' : 'w', sign = side === 'b' ? 1 : -1;
const val = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 };
const gain = (m) => (m.cap >= 0 ? val[pos.b[m.cap][1]] * 10 - val[m.p[1]] : 0) + (m.promo ? 80 : 0);
let moves;
const checked = depth <= 0 && qd > 0 && this.inCheck(pos, side);
if (checked) {
moves = this.all(pos, side);
if (!moves.length) return -100000;
} else if (depth <= 0) {
const stand = sign * this.score(pos);
if (stand >= beta || qd <= 0) return stand;
if (stand > alpha) alpha = stand;
moves = this.noisy(pos, side);
} else {
moves = this.all(pos, side);
if (!moves.length) return this.inCheck(pos, side) ? -100000 - depth : 0;
if (pos.half >= 100 || this.noMaterial(pos.b)) return 0;
}
moves.sort((x, y) => gain(y) - gain(x));
for (let k = 0; k < moves.length; k++) {
const v = -this.search(this.apply(pos, moves[k]), opp, depth - 1, -beta, -alpha, depth <= 0 ? qd - 1 : qd);
if (v >= beta) return v;
if (v > alpha) alpha = v;
}
return alpha;
}
reply(pos, reps) {
const moves = this.all(pos, 'b');
let best = null, bestScore = -1e9;
moves.forEach((m) => {
const n = this.apply(pos, m);
let s = -this.search(n, 'w', 1, -1e9, 1e9, 3) + Math.random() * 14;
if (reps.indexOf(this.key(n, 'w')) >= 0 && s > 0) s -= 50;
if (s > bestScore) { bestScore = s; best = m; }
});
return best;
}

traySlot(col, k) {
return col === 'b' ? [8.15 + (k % 2) * 0.62, -0.1 + Math.floor(k / 2) * 0.62] : [-1.15 - (k % 2) * 0.62, 7.1 - Math.floor(k / 2) * 0.62];
}
// Your move: a hand picks the piece up and sets it down. A capture is lifted off first; when castling the rook follows the king.
handLegs(st, m, trays) {
const legs = [];
const cid = m.cap >= 0 ? st.ids[m.cap] : -1;
if (cid >= 0) { const cp = st.pz[cid]; legs.push({ id: cid, to: this.traySlot(cp.c, trays[cp.c]++), sc: 0.62, hand: true, ms: 380, text: 'You take ' + this.name(m.cap) + (m.ep ? ' en passant' : '') }); }
legs.push({ id: st.ids[m.f], to: [m.t & 7, m.t >> 3], hand: true, ms: 0, text: m.castle ? 'You castle: king to ' + this.name(m.t) : 'You move ' + this.name(m.f) + ' → ' + this.name(m.t) });
if (m.castle) legs.push({ id: st.ids[m.castle[0]], to: [m.castle[1] & 7, m.castle[1] >> 3], hand: true, ms: 0, text: 'Rook over to ' + this.name(m.castle[1]) });
return legs;
}
// Gambit's move: the gantry drives the magnet under the piece, switches it on, and drags along the gaps between squares.
gantryLegs(st, m, trays) {
const legs = [];
const pathStr = (pts) => pts.map((q) => (q[0] + 0.5).toFixed(2) + ',' + (q[1] + 0.5).toFixed(2)).join(' ');
const drag = (id, sq, pts, text, offText, lastSc) => {
const c = sq & 7, r = sq >> 3;
legs.push({ id: null, to: [c, r], text: 'Driving to ' + this.name(sq) });
legs.push({ wait: 220, mag: true, text: 'Magnet on under ' + this.name(sq) });
pts.forEach((p, i) => legs.push({ id, to: p, sc: i === pts.length - 1 ? lastSc : undefined, trail: i === 0 ? pathStr([[c, r]].concat(pts)) : undefined, text }));
legs.push({ wait: 160, mag: false, text: offText });
};
const cid = m.cap >= 0 ? st.ids[m.cap] : -1;
if (cid >= 0) {
const cp = st.pz[cid], cr = m.cap >> 3, cc = m.cap & 7;
const right = cp.c === 'b', s = right ? 1 : -1, v = cr < 7 ? 1 : -1;
const slot = this.traySlot(cp.c, trays[cp.c]++);
const laneY = cr + 0.5 * v;
drag(cid, m.cap, [[cc + 0.5 * s, laneY], [right ? 7.5 : -0.5, laneY], slot], 'Clearing the capture off the board', 'Magnet off, capture parked', 0.62);
}
const fr = m.f >> 3, fc = m.f & 7, tr = m.t >> 3, tc = m.t & 7;
const isN = m.p[1] === 'N';
const pts = [];
if (isN) {
const sr = Math.sign(tr - fr), sc = Math.sign(tc - fc);
pts.push([fc + 0.5 * sc, fr + 0.5 * sr]);
if (Math.abs(tr - fr) === 2) pts.push([fc + 0.5 * sc, tr - 0.5 * sr]); else pts.push([tc - 0.5 * sc, fr + 0.5 * sr]);
}
pts.push([tc, tr]);
const what = m.castle ? 'Castling: king ' : 'Sliding ';
drag(st.ids[m.f], m.f, pts, what + this.name(m.f) + ' → ' + this.name(m.t) + (isN ? ', along the grid lines' : ''), 'Magnet off at ' + this.name(m.t));
if (m.castle) {
// The rook has to pass the king, so it drops into the gap between ranks, runs along it, and pops back up.
const [rf, rt] = m.castle, rr = rf >> 3, a = rf & 7, z = rt & 7, s = Math.sign(z - a), v = rr === 0 ? 0.5 : -0.5;
drag(st.ids[rf], rf, [[a + 0.5 * s, rr + v], [z - 0.5 * s, rr + v], [z, rr]], 'Castling: rook ' + this.name(rf) + ' → ' + this.name(rt) + ', around the king', 'Magnet off at ' + this.name(rt));
}
if (m.promo) legs.push({ wait: 500, mag: false, text: 'Promotes on ' + this.name(m.t) + ': swap in a queen' });
legs.push({ id: null, to: this.home(), home: true, text: 'Parking out of the way' });
return legs;
}
animate(legs, done) {
const reduce = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const raf = typeof requestAnimationFrame !== 'undefined' ? requestAnimationFrame : (fn) => setTimeout(() => fn(Date.now() + 1e6), 16);
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const step = (i) => {
if (i >= legs.length) { done(); return; }
const L = legs[i], st = this.state;
if (L.wait !== undefined) {
this.setState({ mag: L.mag, carriage: L.text });
this.timer = setTimeout(() => step(i + 1), reduce ? 0 : L.wait);
return;
}
const piece = L.id === null ? null : st.pz[L.id];
const from = piece ? [piece.x, piece.y] : [st.car.x, st.car.y];
const sc0 = piece ? piece.sc : 1, sc1 = L.sc || sc0;
const dist = Math.hypot(L.to[0] - from[0], L.to[1] - from[1]);
let ms = L.hand ? (L.ms || Math.round(260 + dist * 70)) : Math.round(120 + dist * (L.id === null ? 170 : 300));
if (reduce) ms = 0;
const patch0 = { carriage: L.text };
if (L.trail) patch0.trail = L.trail;
this.setState(patch0);
const t0 = now();
const frame = () => {
const k = ms === 0 ? 1 : Math.min(1, (now() - t0) / ms);
const e = ease(k);
const x = from[0] + (L.to[0] - from[0]) * e, y = from[1] + (L.to[1] - from[1]) * e;
const s = this.state, patch = {};
if (piece) {
const pz = s.pz.slice();
const bump = L.hand ? 1 + 0.1 * Math.sin(Math.PI * k) : 1;
pz[L.id] = Object.assign({}, pz[L.id], { x, y, sc: (sc0 + (sc1 - sc0) * e) * bump, z: 20, lift: !!L.hand && k < 1 });
patch.pz = pz;
}
if (!L.hand) { const px = s.car.x, py = s.car.y, dx = x - px, dy = y - py, sg = (v) => (Math.abs(v) < 1e-6 ? 0 : v > 0 ? 1 : -1); patch.car = { x, y }; patch.spin = { a: sg(dx + dy), b: sg(dx - dy) }; if (k >= 1) patch.spin = { a: 0, b: 0 }; }
this.setState(patch);
if (k < 1) this.raf = raf(frame); else { this.raf = null; step(i + 1); }
};
this.raf = raf(frame);
};
step(0);
}
pos(st) { return { b: st.board, cr: st.cr, ep: st.ep, half: st.half }; }
play(m, who, after) {
const st = this.state;
const trays = Object.assign({}, st.trays);
const legs = who === 'w' ? this.handLegs(st, m, trays) : this.gantryLegs(st, m, trays);
const np = this.apply(this.pos(st), m);
const ids = st.ids.slice(), mid = ids[m.f];
if (m.cap >= 0) ids[m.cap] = -1;
ids[m.t] = mid; ids[m.f] = -1;
if (m.castle) { ids[m.castle[1]] = ids[m.castle[0]]; ids[m.castle[0]] = -1; }
const next = who === 'w' ? 'b' : 'w';
const reps = st.reps.concat([this.key(np, next)]);
this.setState({ busy: true, sel: -1, promo: null, mover: who, trays });
this.animate(legs, () => {
const pz = this.state.pz.map((q) => Object.assign({}, q, { z: 2, lift: false }));
if (m.promo) pz[mid] = Object.assign({}, pz[mid], { t: m.promo });
this.setState({ board: np.b, cr: np.cr, ep: np.ep, half: np.half, reps, ids, pz, trail: '', mag: false, carriage: who === 'w' ? 'Idle, waiting for Gambit' : 'Homed, magnet off' });
after(np, reps);
});
}
snapshot(st) { return { board: st.board, cr: st.cr, ep: st.ep, half: st.half, reps: st.reps, ids: st.ids, pz: st.pz.map((q) => Object.assign({}, q)), trays: st.trays, log: st.log, last: st.last, plies: st.plies }; }
click(i) {
const st = this.state;
if (st.over || st.busy) return;
const b = st.board;
if (st.sel >= 0 && this.legal(this.pos(st), st.sel).indexOf(i) >= 0) {
if (b[st.sel][1] === 'P' && (i < 8 || i > 55)) { this.setState({ promo: { f: st.sel, t: i } }); return; }
this.humanMove(st.sel, i, 'Q');
return;
}
if (b[i] && b[i][0] === 'w') { this.setState({ sel: st.sel === i ? -1 : i, promo: null }); return; }
this.setState({ sel: -1, promo: null });
}
humanMove(f, t, promo) {
const st = this.state, p = this.pos(st);
const m = this.move(p, f, t, promo);
const hist = st.hist.concat([this.snapshot(st)]);
this.setState({ hist, log: st.log.concat([{ n: st.log.length + 1, w: this.note(p, m), b: '…' }]), last: { f, t }, plies: st.plies.concat([this.name(f) + this.name(t) + m.promo]) });
this.play(m, 'w', (np, reps) => {
const over = this.ending(np, 'b', reps);
if (over) { const log = this.state.log.slice(); log[log.length - 1] = Object.assign({}, log[log.length - 1], { b: '' }); this.setState({ over, log, busy: false, mover: '', carriage: 'Homed, magnet off' }); if (/You win/.test(over)) window.dispatchEvent(new CustomEvent('gambit:won', { detail: { plies: this.state.plies, undos: this.state.undos } })); return; }
this.setState({ mover: 'think' });
this.timer = setTimeout(() => this.blackMove(), 450);
});
}
blackMove() {
const st = this.state, p = this.pos(st);
const m = this.reply(p, st.reps);
if (!m) { this.setState({ busy: false, mover: '' }); return; }
const log = st.log.slice(); log[log.length - 1] = Object.assign({}, log[log.length - 1], { b: this.note(p, m) });
this.setState({ log, last: { f: m.f, t: m.t }, plies: st.plies.concat([this.name(m.f) + this.name(m.t) + m.promo]) });
this.play(m, 'b', (np, reps) => this.setState({ busy: false, mover: '', over: this.ending(np, 'w', reps) }));
}
renderVals() {
const st = this.state, b = st.board, S = this.shapes();
const targets = st.sel >= 0 && !st.busy ? this.legal(this.pos(st), st.sel) : [];
const names = { K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight', P: 'pawn' };
const check = !st.busy && this.inCheck(this.pos(st), 'w'), bCheck = !st.busy && this.inCheck(this.pos(st), 'b');
const wk = b.indexOf('wK'), bk = b.indexOf('bK');
const squares = b.map((p, i) => {
const r = i >> 3, c = i & 7, dark = (r + c) % 2 === 1;
const isT = targets.indexOf(i) >= 0;
const isLast = st.last && (st.last.f === i || st.last.t === i);
return {
cls: 'sq' + (dark ? ' dk' : '') + (st.sel === i ? ' sel' : '') + (isLast ? ' last' : '') + ((check && i === wk) || (bCheck && i === bk) ? ' chk' : ''),
label: this.name(i) + (p ? ', ' + (p[0] === 'w' ? 'white ' : 'black ') + names[p[1]] : ', empty') + (isT ? ', legal move' : ''),
rk: c === 0 ? String(8 - r) : '', fl: r === 7 ? 'abcdefgh'[c] : '',
dot: isT && !p, ring: isT && !!p,
click: () => this.click(i)
};
});
const pieces = st.pz.map((q) => ({
cls: 'pz ' + q.c + (q.lift ? ' lift' : '') + (q.x < -1 || q.x > 8 ? ' off' : ''), d: S[q.t].d, det: S[q.t].det,
tx: (q.x * 100).toFixed(1) + '%', ty: (q.y * 100).toFixed(1) + '%',
sc: q.sc.toFixed(3), z: String(q.z)
}));
// CoreXY geometry, in board squares. Carriage centre = car + 0.5.
const cx = st.car.x + 0.5, cy = st.car.y + 0.5;
const xL = -1.85, xR = 9.85, yB = -0.75, yF = 9.0;
const lx = xL + 0.06, rx = xR - 0.06;
const P = (pts) => pts.map((q) => q[0].toFixed(3) + ',' + q[1].toFixed(3)).join(' ');
const o = 0.07;
const beltA = P([[cx + 0.35, cy - o], [xR + 0.1, cy - o], [xR + 0.1, yB - 0.25], [xL - 0.25, yB - 0.25], [xL - 0.25, yF], [xL + 0.12, yF], [xL + 0.12, cy - o], [cx - 0.35, cy - o]]);
const beltB = P([[cx - 0.35, cy + o], [xL - 0.1, cy + o], [xL - 0.1, yB - 0.33], [xR + 0.25, yB - 0.33], [xR + 0.25, yF], [xR - 0.12, yF], [xR - 0.12, cy + o], [cx + 0.35, cy + o]]);
const h = this.home();
const X = cx - (h[0] + 0.5), Y = cy - (h[1] + 0.5);
const A = X + Y, B = X - Y;
const MM = 57.15, DEG = MM / 40 * 360, STEPS = MM * 5;
const gear = (r0, r1) => { const out = []; for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2, w = Math.PI * 2 / 20; [[a, r0], [a + w * 0.18, r1], [a + w * 0.5, r1], [a + w * 0.68, r0]].forEach(([q, r]) => out.push((Math.cos(q) * r).toFixed(3) + ',' + (Math.sin(q) * r).toFixed(3))); } return out.join(' '); };
const spin = st.spin || { a: 0, b: 0 };
const dirTxt = (d) => (d > 0 ? 'Clockwise' : d < 0 ? 'Counter-clockwise' : 'Holding');
const fmt = (v) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2);
return {
rootCls: this.props.embed ? 'emb' : '',
squares, pieces,
trail: st.trail,
xray: st.xray,
xrayLabel: st.xray ? 'Bigger board' : 'Show the gantry', rigCls: 'rig' + (st.xray ? '' : ' bare'),
toggleXray: () => this.setState({ xray: !this.state.xray }),
gridCls: st.xray ? 'xr' : '',
carCls: 'car' + (st.mag ? ' on' : ''),
car: { tx: (st.car.x * 100).toFixed(1) + '%', ty: (st.car.y * 100).toFixed(1) + '%' },
g: {
beltA, beltB,
barY: (cy - 0.18).toFixed(3), cy: cy.toFixed(3), cx: cx.toFixed(3), lx: lx.toFixed(3), rx: rx.toFixed(3),
carX: (cx - 0.35).toFixed(3), carY: (cy - 0.35).toFixed(3),
magCls: 'g-mag' + (st.mag ? ' on' : ''),
rotA: (A * DEG).toFixed(1), rotB: (B * DEG).toFixed(1), gearS: gear(0.15, 0.18), gearL: gear(0.84, 1)
},
mA: { dir: dirTxt(spin.a), steps: Math.round(A * STEPS).toLocaleString('en-US'), on: spin.a !== 0 ? 'true' : '' }, mB: { dir: dirTxt(spin.b), steps: Math.round(B * STEPS).toLocaleString('en-US'), on: spin.b !== 0 ? 'true' : '' },
rd: { xy: X.toFixed(2) + ', ' + Y.toFixed(2), a: fmt(A) + ' sq of belt', b: fmt(B) + ' sq of belt', mag: st.mag ? 'On' : 'Off', magColor: st.mag ? '#F0894A' : '#A49F96' },
log: st.log.slice().reverse(), noMoves: st.log.length === 0,
status: st.over || (st.promo ? 'Pick a piece to promote to' : st.mover === 'w' ? 'You’re moving' : st.mover === 'think' ? 'Gambit is thinking…' : st.mover === 'b' ? 'Gambit is moving' : check ? 'Check. Your move.' : st.sel >= 0 ? 'Pick a square' : 'Your move'),
carriage: st.carriage,
locked: st.busy ? 'true' : 'false',
noUndo: st.hist.length === 0 || st.busy,
undo: () => {
const hh = this.state.hist; if (!hh.length || this.state.busy) return;
const prev = hh[hh.length - 1];
this.setState({ board: prev.board, cr: prev.cr, ep: prev.ep, half: prev.half, reps: prev.reps, promo: null, hideOver: false, ids: prev.ids, pz: prev.pz.map((q) => Object.assign({}, q, { z: 2, lift: false })), trays: prev.trays, log: prev.log, last: prev.last, plies: prev.plies, undos: this.state.undos + 1, hist: hh.slice(0, -1), sel: -1, over: '', trail: '', mag: false });
},
reset: () => { this.stop(); this.setState(this.fresh()); },
promoOpen: !!st.promo && !st.busy,
end: (() => {
const o = st.over, mv = st.log.length;
const kind = /You win/.test(o) ? 'win' : /Gambit wins/.test(o) ? 'loss' : 'draw';
const big = kind === 'win' ? 'You win' : kind === 'loss' ? 'Gambit wins' : 'Draw';
const line = kind === 'win' ? 'You checkmated Gambit in ' + mv + ' moves.' : kind === 'loss' ? 'Gambit checkmated you in ' + mv + ' moves. Take back a move or start over.' : o;
return { show: !!o && !st.hideOver, cls: 'over-card ' + kind, won: kind === 'win', again: kind === 'win' ? 'k-btn' : 'k-btn main', kicker: kind === 'draw' ? 'Game over' : 'Checkmate', big, line, hide: () => this.setState({ hideOver: true }) };
})(),
promoOpts: ['Q', 'R', 'B', 'N'].map((t) => ({ d: S[t].d, det: S[t].det, label: 'Promote to ' + names[t], pick: () => { const pr = this.state.promo; if (pr) this.humanMove(pr.f, pr.t, t); } }))
};
}
}

mount('F-Play', Gambit, { embed: true });

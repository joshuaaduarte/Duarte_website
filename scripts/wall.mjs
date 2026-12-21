// Plays back every game on the winners' wall with the rules the board itself uses,
// and stops the build if one does not end in White checkmating Gambit.
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const wall = JSON.parse(readFileSync('src/data/wall.json', 'utf8'));
globalThis.document = new JSDOM('').window.document;
const { Gambit } = await import('../src/dc/F-Play.js');
const g = new Gambit({});
for (const { name, date, moves, takebacks } of wall) {
  const fail = (why) => { throw new Error(`Winners' wall, ${name}: ${why}`); };
  if (!name || name.length > 24) fail('the name must be 1 to 24 characters');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) fail('the date must look like 2026-12-21');
  if (!Number.isInteger(takebacks)) fail('takebacks must be a whole number');
  const at = (s) => 'abcdefgh'.indexOf(s[0]) + (8 - Number(s[1])) * 8;
  let pos = { b: g.state.board, cr: 'KQkq', ep: -1, half: 0 };
  let side = 'w';
  const plies = moves.split('.');
  for (const m of plies) {
    const f = at(m), t = at(m.slice(2));
    if (pos.b[f]?.[0] !== side || !g.legal(pos, f).includes(t)) fail(`${m} is not a legal move`);
    pos = g.apply(pos, g.move(pos, f, t, m[4] || 'Q'));
    side = side === 'w' ? 'b' : 'w';
  }
  if (side !== 'b' || g.ending(pos, 'b', ['']) !== 'Checkmate. You win.') fail('the game does not end in checkmate');
}
console.log(`Winners' wall: ${wall.length} games checked.`);
process.exit(0);

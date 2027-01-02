// The last build step. The toolbox keeps a copy of itself for use with no signal, and
// sw.js holds a fingerprint of its files. Earlier steps change those files, so the
// fingerprint is taken here, and the fonts are added to what is kept.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const dir = 'dist/tools';
const hash = createHash('sha256');
for (const { name: f } of readdirSync(dir, { withFileTypes: true }).filter((e) => e.isFile()).sort((a, b) => (a.name < b.name ? -1 : 1))) if (f !== 'sw.js') hash.update(f).update(readFileSync(`${dir}/${f}`));
// The shared controls live at the site root.
const shared = ['controls.css', 'controls.js'];
for (const f of shared) hash.update(f).update(readFileSync(`dist/${f}`));
const version = hash.digest('hex').slice(0, 10);
const fonts = readdirSync('dist/fonts').map((f) => `/fonts/${f}`);
const extra = [...shared.map((f) => `/${f}`), ...fonts];
let sw = readFileSync(`${dir}/sw.js`, 'utf8');
const next = sw.replace(/var VERSION = '[^']*';/, `var VERSION = '${version}';`).replace("var FILES = ['./',", `var FILES = [${extra.map((f) => `'${f}', `).join('')}'./',`);
if (next === sw || !next.includes(version)) throw new Error('sw.js is not in the expected form');
writeFileSync(`${dir}/sw.js`, next);
console.log(`Toolbox offline copy: version ${version}, ${fonts.length} fonts.`);

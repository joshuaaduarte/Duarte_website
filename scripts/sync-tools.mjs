// Copies a new version of the toolbox into public/tools and adds what this site needs
// around it. Run by hand: node scripts/sync-tools.mjs <folder with the toolbox>
import { copyFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const from = process.argv[2];
if (!from) throw new Error('Give the folder that holds the toolbox');
// controls.css and controls.js belong to the whole site, so the copies in that folder are left behind.
const files = readdirSync(from).filter((f) => /\.(js|css|html|png|webmanifest)$/.test(f) && !f.startsWith('controls.'));
for (const f of files) copyFileSync(`${from}/${f}`, `public/tools/${f}`);

let html = readFileSync('public/tools/index.html', 'utf8');
const swap = (a, b) => {
  if (html.split(a).length !== 2) throw new Error(`Expected once in index.html: ${a}`);
  html = html.replace(a, () => b);
};
swap('<title>Maker toolbox</title>', '<title>Maker toolbox · Joshua Duarte</title>\n<link rel="icon" type="image/svg+xml" href="/favicon.svg">');
swap('name="claude:search"', 'name="description"');
swap('<div class="brand"><span class="mark">JD</span><span class="brand-name">Toolbox</span></div>', '<a class="brand" href="/" title="Back to joshuaduarte.com" style="text-decoration:none;color:inherit"><span class="mark" aria-label="Back to Joshua Duarte">← JD</span><span class="brand-name">Toolbox</span></a>');
swap('<p id="offline"></p>', '<p id="offline"></p>\n  <p><a href="/">← joshuaduarte.com</a></p>');
swap('href="controls.css"', 'href="/controls.css"');
swap('src="controls.js"', 'src="/controls.js"');
// Only for editing the toolbox as an artifact.
html = html.replace(/<script type="module">const h=self\.claude[\s\S]*?<\/script>\n?/, '');
if (html.includes('self.claude')) throw new Error('The editing script is still in index.html');
for (const [, src] of html.matchAll(/<script src="([^"]+)"/g)) if (src !== '/controls.js' && !files.includes(src)) throw new Error(`index.html needs ${src}, which was not copied`);
writeFileSync('public/tools/index.html', html);
// The build adds the site's own controls to what is kept offline.
writeFileSync('public/tools/sw.js', readFileSync('public/tools/sw.js', 'utf8').replace("'controls.css', 'controls.js', ", ''));
console.log(`Copied ${files.length} files. Now run npm run build.`);

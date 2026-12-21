// Writes the first view of each interactive piece into the built pages, so the
// words are there for search engines, for readers without JavaScript, and
// before the scripts load. In the browser, mount() replaces it with the live one.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const DIST = 'dist';
const SKIP = new Set(['Palette']); // closed until it is asked for
const LEGACY = new Set(['blog', 'media', 'archive', 'tools', '_astro', 'img', 'log-media']);

async function* pages(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (dir === DIST && LEGACY.has(e.name)) continue;
      yield* pages(path.join(dir, e.name));
    } else if (e.name.endsWith('.html')) yield path.join(dir, e.name);
  }
}

globalThis.__PRERENDER__ = true;
let run = 0;
let pieces = 0;
for await (const file of pages(DIST)) {
  let html = await readFile(file, 'utf8');
  const names = [...html.matchAll(/<div data-dc="([^"]+)"/g)].map((m) => m[1]).filter((n) => !SKIP.has(n));
  if (!names.length) continue;
  const { window } = new JSDOM(html);
  window.matchMedia = () => ({ matches: false, addEventListener() {} });
  Object.assign(globalThis, { window, document: window.document, Node: window.Node });
  for (const name of names) {
    const src = path.resolve('src/dc', `${name}.js`);
    if (!existsSync(src)) throw new Error(`${file}: no src/dc/${name}.js`);
    await import(`${pathToFileURL(src)}?run=${run++}`);
    const root = window.document.querySelector(`[data-dc="${name}"]`);
    const out = root.innerHTML;
    if (!out.trim() || out.includes('{{')) throw new Error(`${file}: ${name} did not render`);
    // Keep the <noscript> line: it says what is missing without JavaScript.
    const at = new RegExp(`(<div data-dc="${name}"[^>]*>)`);
    html = html.replace(at, (open) => open + out);
    pieces++;
  }
  await writeFile(file, html);
}
console.log(`Prerendered ${pieces} pieces.`);
process.exit(0);

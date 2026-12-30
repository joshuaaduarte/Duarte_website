// Fails the build if an address that exists on the old site is missing from
// the new one, or if a page links to something that is not in the build.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const problems = [];

// 1. Every file the old site served under /blog and /media must still exist.
const legacy = readFileSync(join(root, 'scripts/legacy-urls.txt'), 'utf8').split('\n').filter(Boolean);
for (const path of legacy) if (!existsSync(join(dist, path))) problems.push(`old address missing: /${path}`);

// 2. The old home page lives on at /archive/.
if (!existsSync(join(dist, 'archive/index.html'))) problems.push('old home page missing: /archive/');

// 3. Internal links on the new pages and the archived home page must resolve.
const redirects = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8')).redirects.map((r) => r.source);
const pages = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const rel = full.slice(dist.length + 1);
    if (statSync(full).isDirectory()) {
      if (!['media', 'blog', '_astro', 'tools'].includes(rel)) walk(full);
    } else if (name.endsWith('.html')) pages.push(full);
  }
};
walk(dist);
const resolves = (url) => {
  const path = decodeURIComponent(url.split('#')[0].split('?')[0]);
  if (path === '' || redirects.includes(path) || redirects.includes(path.replace(/\/$/, ''))) return true;
  const target = join(dist, path);
  return existsSync(target) && (statSync(target).isFile() || existsSync(join(target, 'index.html')));
};
// Links to one calculator have to name one the toolbox still has.
const toolIds = new Set([...readFileSync(join(dist, 'tools/tools.js'), 'utf8').matchAll(/\bid: '([a-z0-9-]+)', cat: '/g)].map((m) => m[1]).concat('checks', 'shop'));
let links = 0;
for (const page of pages) {
  const html = readFileSync(page, 'utf8');
  for (const m of html.matchAll(/(?:href|src)="(\/[^"/][^"]*|\/)"/g)) {
    links++;
    if (!resolves(m[1])) problems.push(`broken link on /${page.slice(dist.length + 1)}: ${m[1]}`);
    const tool = m[1].match(/^\/tools\/#([^?]+)/)?.[1];
    if (tool && !toolIds.has(tool)) problems.push(`no such tool, linked on /${page.slice(dist.length + 1)}: ${m[1]}`);
  }
}

if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n` + problems.slice(0, 50).join('\n'));
  process.exit(1);
}
console.log(`Old addresses kept: ${legacy.length} files under /blog and /media, plus /archive/. Internal links checked: ${links} on ${pages.length} pages.`);

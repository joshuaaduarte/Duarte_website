// Bundles src/visits.js (counts visits) and src/offsite.js (links that leave the site
// open in a new tab) and adds both to every built page,
// the original blog, the previous site and the toolbox included.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';

const env = (name) => JSON.stringify(process.env[name] || '');
await build({
  entryPoints: ['src/visits.js'],
  outfile: 'dist/visits.js',
  bundle: true,
  minify: true,
  define: {
    'process.env.NODE_ENV': '"production"',
    __BASE_PATH__: env('PUBLIC_VERCEL_OBSERVABILITY_BASEPATH'),
    __CLIENT_CONFIG__: env('PUBLIC_VERCEL_OBSERVABILITY_CLIENT_CONFIG'),
  },
});

await build({ entryPoints: ['src/offsite.js'], outfile: 'dist/offsite.js', bundle: true, minify: true });

const TAG = '<script defer src="/visits.js"></script><script defer src="/offsite.js"></script>';
let count = 0;
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const file = join(dir, name);
    if (statSync(file).isDirectory()) walk(file);
    else if (name.endsWith('.html')) {
      const html = readFileSync(file, 'latin1'); // keeps every byte of the old pages as it was
      const at = html.search(/<\/head>/i);
      if (at < 0) {
        console.warn(`No </head>, scripts not added: ${file}`);
        continue;
      }
      writeFileSync(file, html.slice(0, at) + TAG + html.slice(at), 'latin1');
      count++;
    }
  }
};
walk('dist');
console.log(`Visit counts and new-tab links added to ${count} pages.`);

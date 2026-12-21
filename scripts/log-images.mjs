// Makes web-sized copies of the blog photos for the /log/ entry pages.
// Originals in public/media are left alone. Output is not committed.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { allImages, webPath } from '../src/lib/log.mjs';

const manifest = {};
let made = 0;
for (const src of allImages()) {
  const from = path.join('public', decodeURI(src));
  const out = path.join('public', decodeURI(webPath(src)));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  if (!fs.existsSync(out) || fs.statSync(out).mtimeMs < fs.statSync(from).mtimeMs) {
    await sharp(from).rotate().resize({ width: 1400, withoutEnlargement: true }).webp({ quality: 72 }).toFile(out);
    made++;
  }
  const meta = await sharp(out).metadata();
  manifest[src] = { w: meta.width, h: meta.height };
}
fs.writeFileSync('public/log-media/manifest.json', JSON.stringify(manifest));
console.log(`Log photos: ${Object.keys(manifest).length} ready, ${made} made this run.`);

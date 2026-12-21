// Turns the photos in src/data/bench into posts for /bench/: a web-sized copy of
// each one, plus a list with its date, line and project. The copies carry no camera
// or location data. Output is not committed. See src/data/bench/README.md.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { readNote } from '../src/lib/jpeg-note.js';
import { fetchYear } from '../src/lib/github-year.mjs';

const FROM = 'src/data/bench';
const TO = 'public/bench-media';
const known = new Set(JSON.parse(fs.readFileSync(`${FROM}/projects.json`, 'utf8')).map((p) => p.id));
const DATE = /^\d{4}-\d{2}-\d{2}$/;

fs.rmSync(TO, { recursive: true, force: true });
fs.mkdirSync(TO, { recursive: true });
const posts = [];
for (const file of fs.readdirSync(FROM)) {
  if (/\.(json|md)$/.test(file) || file.startsWith('.')) continue;
  const bytes = fs.readFileSync(path.join(FROM, file));
  // GitHub and phones may add " (1)" or change the ending, so the name is only the fallback.
  const named = file.replace(/\.[^.]+$/, '').match(/^(\d{4}-\d{2}-\d{2})[-_ ]*(.*)$/);
  let note = {};
  try { note = readNote(bytes) || {}; } catch { /* not one of ours */ }
  const date = DATE.test(note.date) ? note.date : named?.[1];
  let line = String(note.line || (named?.[2] || '').replace(/[-_]+/g, ' ')).trim().slice(0, 200);
  line = line.charAt(0).toUpperCase() + line.slice(1);
  // One bad file should not stop the site from building.
  if (!date || !line) { console.warn(`Bench: skipped ${file}. Name it 2026-12-21-what-it-shows.jpg`); continue; }
  try {
    const out = `${path.parse(file).name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.webp`;
    const { width: w, height: h } = await sharp(bytes).rotate().resize({ width: 1400, height: 1400, fit: 'inside', withoutEnlargement: true }).webp({ quality: 76 }).toFile(path.join(TO, out));
    if ((await sharp(bytes).metadata()).exif) console.warn(`Bench: ${file} still has camera data in it, and may hold where it was taken. The copy on the site does not.`);
    posts.push({ src: `/bench-media/${out}`, w, h, date, line, project: known.has(note.project) ? note.project : '' });
  } catch (e) {
    console.warn(`Bench: skipped ${file}. ${e.message}`);
  }
}
posts.sort((a, b) => b.date.localeCompare(a.date) || b.src.localeCompare(a.src));
fs.writeFileSync(`${TO}/posts.json`, JSON.stringify(posts));
console.log(`Bench: ${posts.length} posts.`);

// A snapshot of the GitHub year, so the strip has something to show before the live
// numbers arrive. Without one the strip stays hidden until they do.
try {
  fs.writeFileSync(`${TO}/github.json`, JSON.stringify(await fetchYear()));
  console.log('GitHub year: saved.');
} catch (e) {
  console.warn(`GitHub year: not saved. ${e.message}`);
}

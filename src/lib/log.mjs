// Reads the 60 original blog pages in public/blog/pages and returns their
// content as data, so /log/day-N/ can show each entry in the new layout.
// The text is not edited. The original pages stay where they are.
import fs from 'node:fs';
import path from 'node:path';

const DIR = 'public/blog/pages';
const clean = (s) => s.replace(/\s+/g, ' ').trim();
// Keep outside links inside paragraphs, drop every other tag.
const inline = (s) => clean(s.replace(/<a\b[^>]*href="(https?:\/\/[^"]+)"[^>]*>/g, '\u0001$1\u0002').replace(/<\/a>/g, '\u0003').replace(/<[^>]+>/g, '')
  .replace(/\u0001([^\u0002]*)\u0002/g, '<a href="$1" rel="noopener">').replace(/\u0003/g, '</a>'));
const text = (s) => clean(s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, '’').replace(/&quot;/g, '"').replace(/&nbsp;/g, ' '));
const mediaPath = (src) => '/' + path.posix.normalize(path.posix.join('blog/pages', src));

export function readEntry(n) {
  const html = fs.readFileSync(path.join(DIR, `day${n}.html`), 'utf8');
  const title = text(html.match(/<h1>([\s\S]*?)<\/h1>/)[1]);
  const posted = text(html.match(/Posted on ([^<]+)</)[1]);
  const hero = (html.match(/class="masthead"\s+style="background-image:\s*url\('([^']+)'\)/) || [])[1];
  let body = html.slice(html.indexOf('<article'));
  body = body.slice(0, body.indexOf('<nav aria-label')).replace(/<!--[\s\S]*?-->/g, '');
  const blocks = [];
  const re = /<h2[^>]*>([\s\S]*?)<\/h2>|<p[^>]*>([\s\S]*?)<\/p>|<img[^>]*src="([^"]+)"[^>]*>|<span class="caption[^>]*>([\s\S]*?)<\/span>/g;
  let m;
  while ((m = re.exec(body))) {
    if (m[1] !== undefined) blocks.push({ type: 'h2', text: text(m[1]) });
    else if (m[2] !== undefined) { const h = inline(m[2]); if (h) blocks.push({ type: 'p', html: h }); }
    else if (m[3] !== undefined) blocks.push({ type: 'img', src: mediaPath(m[3]), caption: '' });
    else if (m[4] !== undefined) {
      const c = text(m[4]);
      const last = blocks[blocks.length - 1];
      if (c && last && last.type === 'img' && !last.caption) last.caption = c;
    }
  }
  const words = blocks.filter((b) => b.type === 'p').reduce((a, b) => a + b.html.replace(/<[^>]+>/g, '').split(/\s+/).filter(Boolean).length, 0);
  return { n, title, posted, hero: hero ? mediaPath(hero) : null, blocks, words, sections: blocks.filter((b) => b.type === 'h2').map((b) => b.text) };
}

export function readAll() {
  return Array.from({ length: 60 }, (_, i) => readEntry(i + 1));
}

// Every image the entries use, as site paths under /media.
export function allImages() {
  const set = new Set();
  for (const e of readAll()) { if (e.hero) set.add(e.hero); e.blocks.forEach((b) => b.type === 'img' && set.add(b.src)); }
  return [...set];
}

// /media/images/blog/7-7/a.JPG -> /log-media/7-7/a.webp
export const webPath = (src) => '/log-media/' + src.replace(/^\/media\/images\/blog\//, '').replace(/\.[A-Za-z]+$/, '.webp');

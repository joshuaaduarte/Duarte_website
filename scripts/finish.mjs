// Last touches to the pages Astro does not build: the original blog and the toolbox.
// Their <head> changes and four dead links are mended. The words stay exactly as they were.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const SITE = 'https://www.joshuaduarte.com';
const edit = (file, fn) => writeFileSync(file, fn(readFileSync(file, 'latin1')), 'latin1');
const swap = (s, from, to) => {
  if (!(from instanceof RegExp ? from.test(s) : s.includes(from))) throw new Error(`Not found: ${from}`);
  return s.replace(from, () => to);
};

// The blog index still carried the address of the Bootstrap template it was made from,
// which told search engines that the original lives on getbootstrap.com.
edit('dist/blog/blog.html', (s) => {
  s = swap(s, /<link rel="canonical" href="https:\/\/getbootstrap[^"]*">/, `<link rel="canonical" href="${SITE}/blog/blog.html">`);
  s = swap(s, '<meta name="description" content="">', '<meta name="description" content="Joshua Duarte\'s blog from the summer of 2022: 60 days, one entry a day, most of them about building a chessboard that moves its own pieces.">');
  return swap(s, /<meta name="author" content="Mark Otto[^"]*">/, '<meta name="author" content="Joshua Duarte">');
});
// Each entry exists twice, as posted and in the new logbook. Search engines get one.
for (let n = 1; n <= 60; n++) edit(`dist/blog/pages/day${n}.html`, (s) => swap(s, /<\/head>/i, `<link rel="canonical" href="${SITE}/log/day-${n}/">\n</head>`)
  // Three next-day links lost their dot, so they led nowhere.
  .replace(/href="day(\d+)html"/g, 'href="day$1.html"'));
// Its résumé link pointed one folder too high.
edit('dist/blog/visionPro.html', (s) => swap(s.replaceAll('../../media/documents/', '../media/documents/'), /<\/head>/i, `<link rel="canonical" href="${SITE}/blog/visionPro.html">\n</head>`));

// Toolbox: fonts from this site instead of Google, and a card when the link is shared.
mkdirSync('dist/fonts', { recursive: true });
const faces = [['barlow', 'Barlow', [400, 500, 600]], ['barlow-condensed', 'Barlow Condensed', [500, 600]], ['jetbrains-mono', 'JetBrains Mono', [400, 500]]]
  .flatMap(([dir, name, weights]) => weights.map((w) => {
    const file = `${dir}-latin-${w}-normal.woff2`;
    copyFileSync(`node_modules/@fontsource/${dir}/files/${file}`, `dist/fonts/${file}`);
    return `@font-face{font-family:'${name}';font-weight:${w};font-display:swap;src:url(${file}) format('woff2')}`;
  }));
writeFileSync('dist/fonts/fonts.css', faces.join('\n') + '\n' + readFileSync('src/styles/fallback-fonts.css', 'utf8'));
const count = (readFileSync('dist/tools/tools.js', 'utf8').match(/\bid: '[a-z0-9-]+', cat: '.*/g) || [])
  .filter((l) => !/ part: '/.test(l)).length; // a "part" is a tab inside another tool
if (count < 10) throw new Error('Could not count the tools');
const about = `${count} calculators for engineering and making: fits, bolts, tolerance stacks, process capability, speeds and feeds, steppers and a library of materials. Each one is tested.`;
edit('dist/tools/index.html', (s) => {
  s = s.replace(/<link rel="preconnect"[^>]*>\s*/g, '');
  s = swap(s, /<link rel="stylesheet" href="https:\/\/fonts\.googleapis[^>]*>/, '<link rel="preload" as="font" type="font/woff2" href="/fonts/barlow-condensed-latin-600-normal.woff2" crossorigin>\n<link rel="stylesheet" href="/fonts/fonts.css">');
  return swap(s, /<meta name="description" content="[^"]*">/, [
    `<meta name="description" content="${about}">`,
    `<link rel="canonical" href="${SITE}/tools/">`,
    '<meta property="og:type" content="website">',
    '<meta property="og:title" content="Maker toolbox">',
    `<meta property="og:description" content="${about}">`,
    `<meta property="og:url" content="${SITE}/tools/">`,
    `<meta property="og:image" content="${SITE}/og.png">`,
    '<meta name="twitter:card" content="summary_large_image">',
  ].join('\n'));
});
console.log('Finished the head of the original blog (62 pages) and the toolbox.');

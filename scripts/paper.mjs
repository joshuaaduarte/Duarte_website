// Paper: the site is drawn on black-line paper. This step turns every color in the
// built pages into a variable, so the same drawing can also be shown on vellum or
// as a blueprint (html[data-paper]), and prints on white. The source keeps plain
// colors. Runs after prerender.mjs.
//
// The original blog and the previous site are left exactly as they were.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const KEYS = ['vellum', 'blueprint', 'print'];
//          black line   vellum     blueprint  print
const MAP = `
  paper     121110       EDE6D6     123A66     FFFFFF
  paper     0C0B0A       E6DECB     0F3259     FFFFFF
  plate     1B1A18       E3DBC8     184676     F5F3EE
  plate     1D1C1A       E0D8C4     1A4A7C     F1EEE8
  plate     1D1B19       E3DBC8     184676     F5F3EE
  plate     1B1917       E3DBC8     184676     F5F3EE
  plate     161514       E8E0CE     153F6E     F8F6F2
  plate     161513       E8E0CE     153F6E     F8F6F2
  plate     141312       EAE2D2     143C6A     FAF8F5
  plate     221F1C       DED5C0     1C4D80     EFEBE4
  side      2A2824       D3C9B3     28578A     E2DDD3
  plate     24221F       DED5C0     1E4C7E     EDE9E1
  side      34312C       C6BBA3     346AA0     D6D0C4
  side      3A3732       B9AD94     4577AA     CBC4B7
  side      2A2825       D3C9B3     28578A     E2DDD3
  hair      2C2A27       CFC6B2     2A5586     D9D5CC
  line      4A4640       B5AB97     3F6C9D     B8B3A9
  line      5A564F       8E877B     6F93B8     8E8A82
  line      6E6961       857D70     7C9EC2     85817A
  line      6F6B66       857D70     7C9EC2     85817A
  mute      8F8A81       625B51     A9C0D8     625D56
  mute      8A857C       625B51     A9C0D8     625D56
  mute      A49F96       5C554B     B3C8DE     5A564F
  mute      B9B5AC       544E45     BFD1E4     524E48
  body      CFC9BE       3D3933     D0DEED     3D3933
  body      D6D2C8       37332E     D5E2F0     37332E
  body      D8D3CA       33302B     D5E2F0     33302B
  body      DCD7CD       33302B     DCE7F3     33302B
  ink       E4E0D7       2A2622     E6EEF7     2A2622
  ink       EDEBE4       1F1C19     EEF4FA     1F1C19
  ink       F2EFE8       1B1917     F4F8FC     1B1917
  ink       FAFAF8       14120F     FFFFFF     121110
  accent    F0894A       973F0F     FFC08A     973F0F
  accent    E58A52       973F0F     FFC08A     973F0F
  accent    FFB27F       6E2C09     FFD9B5     6E2C09
  fill      E8763A       A34612     FFB277     A34612
  fill      DE6B2A       A34612     FFB277     A34612
  tint      2B1C12       EBD3BC     2A4F74     F8E9DD
  tint      1B1612       E8DCC8     1D4872     FAF1EA
  tint      23170F       EAD8C4     244A70     F9EDE3
  tint      5A2A12       DFA98A     7A5A55     EFC0A4
  tint      6B3418       DDA583     80604F     EFC0A4
  tint      8C4621       C98055     9A7358     DE9C76
  reject    FF5A4A       B3261E     FF9C8F     B3261E
`.trim().split('\n').map((l) => l.trim().split(/\s+/)).map(([role, base, ...rest]) => ({ role, base, to: Object.fromEntries(KEYS.map((k, i) => [k, rest[i]])) }));

// Every text color has to stay readable on every paper, and on text-sized buttons.
const lum = (h) => {
  const v = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};
const contrast = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
const by = (roles) => MAP.filter((m) => roles.includes(m.role));
for (const k of KEYS) {
  const paper = MAP[0].to[k];
  for (const t of by(['mute', 'body', 'ink', 'accent'])) for (const b of by(['paper', 'plate', 'tint']).filter((m) => !/^(5A|6B|8C)/.test(m.base))) {
    const c = contrast(t.to[k], b.to[k]);
    if (c < 4.5) throw new Error(`${k}: ${t.base} on ${b.base} is only ${c.toFixed(2)} : 1`);
  }
  for (const f of by(['fill', 'accent'])) if (contrast(paper, f.to[k]) < 4.5) throw new Error(`${k}: paper on ${f.base} is below 4.5 : 1`);
}

const vars = (k) => MAP.map((m) => `--c${m.base}:#${k ? m.to[k] : m.base}`).join(';');
const TOOLS = {
  vellum: '--bg:#EDE6D6;--panel:#E3DBC8;--line:#CFC6B2;--edge:#857D70;--ink:#1B1917;--dim:#5C554B;--accent:#973F0F;--good:#2F6B3A;--warn:#7A5300;--bad:#A3271B',
  blueprint: '--bg:#123A66;--panel:#184676;--line:#2A5586;--edge:#7C9EC2;--ink:#F4F8FC;--dim:#B3C8DE;--accent:#FFC08A;--good:#A9E0B2;--warn:#FFD98A;--bad:#FFB0A4',
};
// The chessboard keeps its own colors on any paper: white pieces have to stay white.
const KEEP = '.gfig,.over,.promo';
const css = `:root{color-scheme:dark;${vars()}}`
  + `:root[data-paper=vellum]{color-scheme:light;${vars('vellum')}}`
  + `:root[data-paper=blueprint]{${vars('blueprint')}}`
  + `:root[data-paper] :is(${KEEP}){${vars()}}:root[data-paper] .gfig{background:#121110;box-shadow:0 0 0 44px #121110}@media (max-width:760px){:root[data-paper] .gfig{box-shadow:0 0 0 12px #121110}}`
  + `@media print{.sheet *{print-color-adjust:exact;-webkit-print-color-adjust:exact}:root,:root[data-paper]{color-scheme:light;${vars('print')}}.site-header nav,.insp,.palov,[data-paper-pick]{display:none!important}.rise,.reveal{animation:none!important}figure,.item,tr{break-inside:avoid-page}h1,h2,h3{break-after:avoid-page}.scrolly{height:auto!important}.stick{position:static!important}.hint{display:none}.ex1,.ex2,.ex3,.carriage,.callout{animation:none!important}}`;
// Set before the first paint, so the page never flashes the wrong paper.
const SET = "try{var p=localStorage.getItem('jd-paper');if(p==='vellum'||p==='blueprint')document.documentElement.dataset.paper=p}catch(e){}";
const HEAD = `<style>${css}</style><script>${SET}</script>`;

const known = new Set(MAP.map((m) => m.base));
const missed = new Map();
const swap = (s) => s.replace(/(content="|&)?#([0-9a-fA-F]{6})\b/g, (all, before, hex) => {
  const h = hex.toUpperCase();
  if (before) return all;
  if (!known.has(h)) { missed.set(h, (missed.get(h) || 0) + 1); return all; }
  return `var(--c${h})`;
});

let pages = 0;
const walk = (dir, fn) => {
  for (const name of readdirSync(dir)) {
    const f = join(dir, name);
    if (statSync(f).isDirectory()) walk(f, fn); else fn(f);
  }
};
walk('dist/_astro', (f) => { if (/\.(css|js)$/.test(f)) writeFileSync(f, swap(readFileSync(f, 'utf8'))); });
walk('dist', (f) => {
  if (!f.endsWith('.html') || /^dist\/(blog|media|archive|tools)\//.test(f)) return;
  const html = readFileSync(f, 'utf8');
  if (!html.includes('class="sheet"')) return;
  writeFileSync(f, swap(html).replace('</head>', () => HEAD + '</head>'));
  pages++;
});
// The toolbox already draws with variables, so it only needs the two extra papers.
const tcss = 'dist/tools/tools.css', thtml = 'dist/tools/index.html';
writeFileSync(tcss, readFileSync(tcss, 'utf8') + Object.entries(TOOLS).map(([k, v]) => `\n:root[data-paper=${k}]{${v}}`).join('') + '\n');
writeFileSync(thtml, readFileSync(thtml, 'utf8').replace('</head>', () => `<script>${SET}</script></head>`));

console.log(`Three papers on ${pages} pages.${missed.size ? ' Fixed colors: ' + [...missed].map(([h, n]) => `${h} ×${n}`).join(', ') : ''}`);

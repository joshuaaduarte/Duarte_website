// Sitemap: the new pages, the 60 log entries, and the original blog index. The original
// entries are left out: scripts/finish.mjs points search engines to their /log/ twins.
import type { APIRoute } from 'astro';

const SITE = 'https://www.joshuaduarte.com';
const paths = [
  '/', '/start/', '/work/', '/work/gambit/', '/play/', '/lab/', '/reports/', '/work/gambit/sensing/', '/work/treadmill/', '/work/vision-pro/', '/work/scissor-lift/', '/work/gimbal/', '/work/right-left/', '/work/aucosto/', '/work/workshop/', '/bench/', '/people/', '/revisions/', '/colophon/', '/log/', '/tools/', '/tools/face/', '/tools/cut/', '/archive/', '/blog/blog.html', '/blog/visionPro.html',
  ...Array.from({ length: 60 }, (_, i) => `/log/day-${i + 1}/`),
];

export const GET: APIRoute = () =>
  new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((p) => `  <url><loc>${SITE}${p}</loc></url>`).join('\n')}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml' } },
  );

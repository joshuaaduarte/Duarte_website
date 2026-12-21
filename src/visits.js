// Counts page views with Vercel Web Analytics. No cookies, and nothing is sent
// that names a visitor. scripts/visits.mjs bundles this and adds it to every page.
//
// To leave your own visits out, open the site once with ?count=off on each
// browser you use (?count=on turns counting back on).
import { inject, pageview } from '@vercel/analytics';

const asked = new URLSearchParams(location.search).get('count');
let off = false;
try {
  if (asked === 'off') localStorage.setItem('visits-off', '1');
  if (asked === 'on') localStorage.removeItem('visits-off');
  off = localStorage.getItem('visits-off') === '1';
} catch {
  // Storage is blocked: count the visit as usual.
}
const local = /^(localhost|127\.|\[::1\])/.test(location.hostname);

if (!off && !local) {
  inject({ mode: 'production', basePath: __BASE_PATH__ }, __CLIENT_CONFIG__);

  // Each calculator in the toolbox is its own view, held in the part after #.
  if (location.pathname.startsWith('/tools/')) {
    const tool = () => {
      const id = location.hash.replace(/^#\/?/, '');
      if (/^[a-z0-9-]+$/.test(id)) pageview({ route: '/tools/[tool]', path: `/tools/${id}` });
    };
    addEventListener('hashchange', tool);
    tool();
  }
}

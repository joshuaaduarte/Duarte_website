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
  // Each calculator in the toolbox is its own view, held in the part after #.
  // Those views are sent by hand so the first one is not counted twice.
  const toolbox = location.pathname.startsWith('/tools/');
  inject({ mode: 'production', basePath: __BASE_PATH__, disableAutoTrack: toolbox }, __CLIENT_CONFIG__);
  if (toolbox) {
    let last;
    const view = () => {
      // An address can carry a tool's numbers after a question mark. Only the tool is counted.
      const id = location.hash.slice(1).split('?')[0];
      if (id === last) return;
      last = id;
      if (/^[a-z0-9-]+$/.test(id)) pageview({ route: '/tools/[tool]', path: `/tools/${id}` });
      else pageview({ route: '/tools/', path: '/tools/' });
    };
    addEventListener('hashchange', view);
    view();
  }
}

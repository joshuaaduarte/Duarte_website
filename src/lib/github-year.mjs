// My GitHub year. Read by the build (a snapshot, so the page is never empty), by
// api/github.js (the live numbers) and by the bench page (drawing them).
const PAGE = 'https://github.com/users/joshuaaduarte/contributions';

/** Returns [['2026-01-01', 3], ...], one entry a day. Needs no key: the page is public. */
export async function fetchYear() {
  const res = await fetch(PAGE, { headers: { 'Accept-Language': 'en-US' }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
  return parseYear(await res.text());
}

export function parseYear(html) {
  const counts = new Map();
  for (const [, attrs, text] of html.matchAll(/<tool-tip\b([^>]*)>([^<]*)</g)) {
    const id = attrs.match(/\bfor="([^"]+)"/)?.[1];
    const n = text.trim().match(/^(No|[\d,]+) contribution/)?.[1];
    if (id && n) counts.set(id, n === 'No' ? 0 : Number(n.replace(/,/g, '')));
  }
  const days = [];
  for (const [cell] of html.matchAll(/<td\b[^>]*data-date="[^>]*>/g)) {
    const date = cell.match(/data-date="(\d{4}-\d{2}-\d{2})"/)?.[1];
    const id = cell.match(/\bid="([^"]+)"/)?.[1];
    if (date && counts.has(id)) days.push([date, counts.get(id)]);
  }
  // Fewer days than this means GitHub changed the page, so say so and keep the snapshot.
  if (days.length < 300) throw new Error('GitHub’s page was not in the expected form');
  return days.sort((a, b) => a[0].localeCompare(b[0]));
}

const say = (date, opts) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', ...opts });
const count = (n) => `${n.toLocaleString('en-US')} contribution${n === 1 ? '' : 's'}`;

/** One bar a week, oldest on the left. */
export function drawYear(days) {
  const weeks = [];
  for (const [date, n] of days) {
    if (!weeks.length || new Date(`${date}T12:00:00Z`).getUTCDay() === 0) weeks.push({ from: date, n: 0 });
    weeks[weeks.length - 1].n += n;
  }
  const total = days.reduce((s, d) => s + d[1], 0);
  const active = days.filter((d) => d[1]).length;
  const top = Math.max(...weeks.map((w) => w.n));
  const W = 1060, H = 150, step = W / weeks.length;
  let out = '', month = '', lastX = -99;
  weeks.forEach((w, i) => {
    const x = i * step, h = w.n ? Math.max(3, (w.n / top) * H) : 0;
    out += `<g><title>Week of ${say(w.from, { month: 'short', day: 'numeric' })}: ${count(w.n)}</title><rect class="hit" x="${x.toFixed(1)}" y="0" width="${step.toFixed(1)}" height="${H}"/><rect class="bar" x="${(x + 2).toFixed(1)}" y="${(H - h).toFixed(1)}" width="${(step - 4).toFixed(1)}" height="${h.toFixed(1)}"/></g>`;
    const m = w.from.slice(0, 7);
    if (m !== month && x - lastX > 60) {
      out += `<path class="tick" d="M${(x + 2).toFixed(1)} ${H}v8"/><text x="${(x + 2).toFixed(1)}" y="${H + 26}">${say(w.from, { month: 'short' })}</text>`;
      lastX = x;
    }
    month = m;
  });
  const label = `${count(total)} on GitHub in the last year, on ${active} days. The busiest week had ${top}.`;
  return {
    svg: `<svg viewBox="0 0 ${W} ${H + 32}" role="img" aria-label="${label}"><path class="base" d="M0 ${H}H${W}"/>${out}</svg>`,
    total: total.toLocaleString('en-US'),
    active: String(active),
    top: String(top),
  };
}

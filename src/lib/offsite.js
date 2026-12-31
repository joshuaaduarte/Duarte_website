// Whether an address takes the visitor off the site: another domain, or a bare file
// such as the résumé PDF, which has no menu to come back by.
export function isOffsite(href) {
  let url;
  try { url = new URL(href, location.href); } catch { return false; }
  if (!/^https?:$/.test(url.protocol)) return false; // email links and the like
  const bare = (host) => host.replace(/^www\./, '');
  if (bare(url.host) !== bare(location.host)) return true;
  return /\.(?!html?$)[a-z0-9]{2,5}$/i.test(url.pathname);
}

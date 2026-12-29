// The live numbers behind the GitHub strip on /bench/. Kept for an hour at Vercel's
// edge, so GitHub is not asked again for every visitor.
import { fetchYear } from '../src/lib/github-year.mjs';

export default async function handler(req, res) {
  try {
    const days = await fetchYear();
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400');
    res.status(200).json(days);
  } catch (e) {
    console.error(e);
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300');
    res.status(502).json({ error: 'GitHub could not be read just now.' });
  }
}

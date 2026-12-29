import { defineConfig } from 'astro/config';

// Pages are pre-built. When a feature needs server code (contact form,
// bench feed), add @astrojs/vercel and mark that route `prerender = false`.
export default defineConfig({
  site: 'https://www.joshuaduarte.com',
  trailingSlash: 'ignore',
  // The default minifier folds animation-timeline into the animation shorthand, which
  // browsers throw away, and every scroll animation silently stops working.
  vite: { build: { cssMinify: 'esbuild' } },
  build: { format: 'directory' },
});

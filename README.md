# joshuaduarte.com

Joshua Duarte's personal site. Built with [Astro](https://astro.build) and deployed on Vercel.

## Run it

```sh
npm install
npm run dev      # local preview at http://localhost:4321
npm run build    # builds to dist/ and runs the link check
```

## Layout

| Path | What it is |
| --- | --- |
| `src/pages/index.astro` | Home page |
| `src/pages/work/` | Full project list, driven by `src/data/projects.json` |
| `src/pages/404.astro` | "Part not found" page |
| `src/layouts`, `src/components`, `src/styles` | Shared frame, header, footer and styles |
| `public/blog/` | The 60-day blog and the Vision Pro case study, unchanged from the old site |
| `public/media/` | All images, PDFs and video, at their original addresses |
| `public/archive/` | The previous home page, kept as an archive |
| `public/tools/` | Maker toolbox (plain HTML and JS, no build step) |
| `scripts/check-legacy-urls.mjs` | Fails the build if an address from the old site is missing or an internal link is broken |

## Old addresses

`scripts/legacy-urls.txt` lists every file the old GitHub Pages site served under `/blog` and `/media`.
The build fails if any of them is missing from `dist/`. Do not remove entries from that list without
adding a redirect in `vercel.json`.

# amegh.me profile (`apps/profile`)

Personal portfolio of Amegh T S, full-stack developer. Built with [Vite](https://vite.dev), React and TypeScript, and served by Cloudflare Workers.

Pages are React components rendered to plain HTML at build time, so every page reaches search engines as complete HTML. The JavaScript that ships is small and only adds to the finished page: home page motion (GSAP), the footer portal to spidy.amegh.me (`src/lib/portal.ts`, loaded when the footer is near) and the tag manager loader. There is no client-side React.

## Structure

```
index.html            HTML template (head tags and page body are filled in at build time)
public/               copied as-is: fonts, images, icons, _headers, _redirects, robots.txt, llms.txt, site.webmanifest, og-image.png
src/
  main.ts             browser entry: stylesheet + hover effect
  entry-server.tsx    build-time entry: route -> head tags and body HTML
  pages/              one component per page (Home, About, Work, NotFound, work/*)
  components/         shared pieces: Nav, Crumbs, Footer, SkipLink
  data/               site.ts (URL), person.ts (JSON-LD Person), pages.ts (title, description, breadcrumbs, dates per page)
  lib/                head.ts (meta, Open Graph, Twitter, icons), jsonld.ts (structured data), hover.ts (browser)
  styles/site.css     all styles, inlined into every page at build time
  types.ts
worker/index.ts       Cloudflare Worker: 301s every http:// or www. request to https://amegh.me/...
scripts/              prerender.mjs (build step), check-site.mjs, check-live.mjs
vite.config.ts        dev server that renders pages on request, preview clean URLs
dist/, dist-ssr/      build output (ignored by git); dist/ is deployed
```

## Run locally

```bash
pnpm install        # from the repo root
pnpm dev:profile       # or: cd apps/profile && pnpm dev
```

Opens http://localhost:8765/ with live reload. Clean URLs (`/about`, `/work/oppam`) work as in production. `pnpm run build` type-checks, builds and prerenders into `dist/`; `pnpm run preview` serves the built site on the same port. `pnpm run typecheck` runs TypeScript alone.

## Release and deploy

Worker `amegh-profile`, custom domains `amegh.me` and `www.amegh.me` (`wrangler.jsonc`). To release, bump `version` in `apps/profile/package.json` and merge `develop` into `main`: `.github/workflows/release.yml` builds, checks, deploys and tags `profile-v<version>`, then runs the live check. See [docs/releasing.md](../../docs/releasing.md).

## Checks (CI)

- **Before merge** (`.github/workflows/ci.yml`, every pull request into develop or main, and pushes to develop): installs, type-checks, builds, runs `pnpm run check` and confirms the build is reproducible. Pull requests also check that only `develop` merges into `main` and that every commit is by the amegh-ts account with no co-author lines.
- `pnpm run check` (`scripts/check-site.mjs`) fails on: missing or wrong canonical / `og:url` / robots, titles over 60 or descriptions outside 70–160 characters, duplicate titles or descriptions, missing Open Graph, Twitter or article tags, invalid JSON-LD or dates, Person data that differs from `src/data/person.ts`, more or fewer than one `h1`, images without alt or size, broken links, anchors or assets, `.html` links, pages not reachable from home, case studies not linking to each other, the same sentence on two pages, sitemap not matching the pages, missing `_redirects` 301s, third-party scripts or stylesheets.
- **After a site release** (`.github/workflows/deploy-check.yml`, called by `release.yml`, or run by hand): waits until amegh.me serves this commit's build, then `pnpm run check:live` checks every page's status and HTML, the 404, http/www/`.html`/slash 301s, HSTS, sitemap, robots, `llms.txt` noindex and asset caching. It warns when Cloudflare injects scripts into the pages.

Run both locally: `pnpm run build && pnpm run check`, and `pnpm run check:live` after a deploy.

## Adding or changing a page

1. Add or edit the component in `src/pages/` (copy an existing page) and register it in `src/entry-server.tsx`.
2. Add or update its entry in `src/data/pages.ts`, and bump `modified` when the content changes. The sitemap, `dateModified` and `article:modified_time` follow.
3. Update `public/llms.txt` if pages, role or stack change.

## SEO rules for new pages

- Canonical tag: absolute `https://amegh.me/<path>`, no trailing slash, no `.html`, no query string. It must match the sitemap `<loc>` and `og:url`.
- Link internally with clean paths (`/about`, `/work/oppam`), never `.html`.
- Add the page to `src/data/pages.ts` (the sitemap is generated from it) and add its `.html`/slash variants to `public/_redirects`.
- Write each page's text for that page only. The home page carries short teasers; full details live on /about and the case studies.

## Performance rules

- No third-party requests on page load: fonts and images are served from amegh.me. The one exception is Google Tag Manager (`src/lib/analytics.ts`, which carries the GA4 tag), which is loaded from the browser on first interaction or 6 s after load, never from the HTML, so Lighthouse and `pnpm run check` stay clean.
- Every page has a Speculation Rules block, so Chrome prerenders internal pages on hover and clicks open instantly.
- Keep the profile photo small where it's displayed small (`amegh-ts-144.webp` with `srcset`).

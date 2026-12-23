# Spidy (`apps/spidy`)

A comic-book version of the portfolio: a masked hero swings through a 3D city, one stop per project. Vite, React, TypeScript, Three.js and GSAP. It is its own site, next to the main site in `apps/profile`.

## Run locally

```bash
pnpm install        # from the repo root
pnpm dev:spidy      # or: cd apps/spidy && pnpm dev
```

Opens http://localhost:8766/, also on the same Wi-Fi at http://<mac-ip>:8766/. `pnpm run build` type-checks and builds into `dist/`.

## Structure

```
index.html            head tags; the address comes from VITE_SITE_URL in .env
src/content.ts        all text: projects, skills, experience, links
src/scroll.ts         one gesture, one stop
src/components/       cards, menu, timeline, comic cover maker (CoverDesk loads when it is opened)
src/cover/            the comic cover: looks (poses, backdrops, prints), studio (3D hero), print (page layout)
src/scene/            the 3D city: index (flights, camera, frame loop), swing, poses, motion,
                      runner and suit (the hero), sets (props per stop), day (light per stop),
                      weather, city, world (sky and water), house, play (web shots), sound
worker/index.ts       Cloudflare Worker: http to https redirect
public/               copied as-is: _headers, link preview picture, icon
hero-source/          files the hero was made from; ignored by git
```

The hero's body is "Superhero Male" from the Universal Base Characters by Quaternius (CC0), repainted.

## Release and deploy

Worker `amegh-spidy`, custom domain `spidy.amegh.me` (`wrangler.jsonc`); the address in the head tags is `VITE_SITE_URL` in `.env`. Bump `version` in `package.json` and merge `develop` into `main`; see [docs/releasing.md](../../docs/releasing.md).

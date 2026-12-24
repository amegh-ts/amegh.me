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
src/content/          all text: one file per project, plus skills, experience, contact
src/stops/<id>/       one folder per stop: Card.tsx (text), scene.ts (3D), light.ts, its props,
                      and the scene that plays there (doc-ock, electro, ferry, goblin, symbiote, train)
src/features/         things that stand on their own: arrival (through the portal on amegh.me), cover-maker, captions, city-life, kozhikode
src/pages/            pages next to the city: bugle (the résumé at /bugle), lost (404)
src/engine/           the 3D city; knows no stop by name. `villains/` holds the models a stop or the cover may use
  core/               contracts (types.ts), assembly and frame order (city.ts), picture, quality
  hero/               body, suit, poses, springs, resting, landing
  hero/idle/          what he does while somebody reads: phone, push-ups, Kalaripayattu ...
  flight/  webs/      path and clock of a flight; threads, shots, marks on walls
  camera/  input/     framing and following; pointer
  city/  sky/         buildings, bridge, cranes; sky, sea, rain, light
  effects/  audio/    dust, words, shade, spider-sense; sound
  lib/                small helpers everybody may use
src/ui/  src/styles/  menu, rail, card; css by part
src/app/              start-up, store, one gesture one stop
worker/index.ts       Cloudflare Worker: http to https redirect
public/               copied as-is: _headers, link preview picture, icon
hero-source/          files the hero was made from; ignored by git
```

Adding or changing something? Read [CONTRIBUTING.md](CONTRIBUTING.md) first.

The hero's body is "Superhero Male" from the Universal Base Characters by Quaternius (CC0), repainted.

## Release and deploy

Worker `amegh-spidy`, custom domain `spidy.amegh.me` (`wrangler.jsonc`); the address in the head tags is `VITE_SITE_URL` in `.env`. Bump `version` in `package.json` and merge `develop` into `main`; see [docs/releasing.md](../../docs/releasing.md).

# Spidy (`apps/spidy`)

A comic-book version of the portfolio: a masked hero swings through a realistic, cinematic 3D city, one stop per project. The pages, cards and issues are drawn as a comic; the city is lit physically, with rain and wet streets. Vite, React, TypeScript, Three.js (`WebGPURenderer`, with its WebGL 2 fallback where there is no WebGPU) and GSAP. It is its own site, next to the main site in `apps/profile`.

## Run locally

```bash
pnpm install        # from the repo root
pnpm dev:spidy      # or: cd apps/spidy && pnpm dev
```

Opens http://localhost:8766/, also on the same Wi-Fi at http://<mac-ip>:8766/. `pnpm run build` type-checks and builds into `dist/`.

## Structure

```
index.html            head tags; the address comes from VITE_SITE_URL in .env
src/content/          all text: one file per project, plus skills, experience, contact, and for the extras
                      issues/, quips.ts, frontpage.ts, credits.ts, weather.ts, festivals.ts, github.ts,
                      usage.ts (where each skill was used), stories.ts (a short story for each job)
src/stops/<id>/       one folder per stop: Card.tsx (text), scene.ts (3D), light.ts, its props,
                      and the scene that plays there (doc-ock, electro, ferry, goblin, train)
src/features/         things that stand on their own: arrival (the portal that loads the page), cover-maker, captions, city-life, kozhikode,
                      issues (case studies as comics), balloons (what he says), photo (a picture for a front page),
                      credits (end credits), weather (live Kozhikode weather), festivals (dressings by date),
                      pokes (small things that answer a touch), options (the Options window)
src/pages/            pages next to the city: bugle (the résumé at /bugle), lost (404.html, shown for any wrong address)
src/engine/           the 3D city; knows no stop by name. `villains/` holds the models a stop or the cover may use
  core/               contracts (types.ts), assembly and frame order (city.ts), picture, quality
  hero/               body, suit, poses, springs, resting, landing
  hero/idle/          what he does while somebody reads: phone, push-ups, Kalaripayattu ...
  flight/  webs/      path and clock of a flight; threads, shots, marks on walls
  camera/  input/     framing and following; pointer
  city/  sky/         buildings, bridge, cranes; sky, sea, rain, light
  effects/  audio/    dust, words, shade, spider-sense; sound
  lib/                small helpers everybody may use
src/realistic/        rain and wet surfaces (rain/), roof pieces (roof.ts), noise, shared types (world.ts)
src/ui/  src/styles/  menu, rail, card; css by part
src/app/              start-up, store, one gesture one stop, the visitor's choices (prefs.ts)
worker/index.ts       Cloudflare Worker: http to https redirect
public/               copied as-is: _headers, link preview picture, icon
hero-build/           makes the hero's model, cloth and pictures
hero-source/          files the first hero was made from; ignored by git
```

A comic issue opens at `#issue-<id>` and the end credits at `#credits`. The city rests while either is open, and while the cover desk or photo desk is.

## What the visitor can choose

Options (bottom left on a desktop, under the menu on a phone) holds the plain version (no 3D, just the pages), less motion, tilt to look on a phone, sound, live weather and the graphics level. `src/app/prefs.ts` keeps the choices. The address changes none of them. To check a made-up weather and hour, a season, a festival, GitHub headlines or a graphics level, use the developer panel in `pnpm dev` (see [CONTRIBUTING.md](CONTRIBUTING.md#developer-panel)).

## Seasons

The city follows Kozhikode's year, by the date in India: dry season (December to February), summer (March to May), the southwest monsoon (June to September) and Thulavarsham (October and November). A season sets the light, sky, leaves, walls, sea and what is put out on roofs and pavements; the live weather still decides whether it is raining. Two seasons blend over the five days either side of a boundary. Dates are in `src/content/seasons.ts`; The developer panel forces one.

## Day and night

Each stop's own light is its look by day. Dawn, golden hour, dusk and night are laid over it by the clock in Kozhikode, with today's sunrise and sunset from the weather reading, or typical ones for the season. The developer panel forces an hour.

## Outside services

The visitor's browser asks two services, and the page works without either:

- [Open-Meteo](https://open-meteo.com/) (CC BY 4.0) for the weather in Kozhikode. The city follows it, and the news screens and the résumé show it.
- The GitHub API (`api.github.com`) for recent public activity on the account's own repositories, shown on the news screens and the résumé. Only the repository name, what was done and when are read.

## Once a year

Update the festival dates in `src/content/festivals.ts` from the Kerala government holiday list. Dates that follow the moon may move by a day.

Adding or changing something? Read [CONTRIBUTING.md](CONTRIBUTING.md) first.

The hero's body is made from the MakeHuman base mesh (CC0), with the bone weights of "Superhero Male" by Quaternius (CC0). His costume and hair are made by the scripts in [hero-build](hero-build/README.md).

## Release and deploy

Worker `amegh-spidy`, custom domain `spidy.amegh.me` (`wrangler.jsonc`); the address in the head tags is `VITE_SITE_URL` in `.env`. Bump `version` in `package.json` and merge `develop` into `main`; see [docs/releasing.md](../../docs/releasing.md).

**Preview:** every push to `develop` that changes Spidy also deploys Worker `amegh-spidy-preview` (`wrangler.preview.jsonc`, `.github/workflows/preview-spidy.yml`) on its own `workers.dev` address, hidden from search engines. Anyone with the link can open it. Merging Spidy into `main` removes it; the next push to `develop` makes it again.

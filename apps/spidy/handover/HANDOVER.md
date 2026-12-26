# Handover: the realistic Spidy takes the place of the old one

Written 2026-12-27, about 01:30, for the next Claude (or person). Work from `apps/spidy` in the `amegh.me` repo,
branch `develop`. The overlay and this folder are committed there, but not pushed. The replacement itself is not done.

## What this is

The owner wants the 3D city of spidy.amegh.me realistic and cinematic instead of cel-shaded, and wants that version to
**replace** the old one. It is built: the same site, stops, flights, cards and developer menu, drawn by three's
`WebGPURenderer` (automatic WebGL 2 fallback) with physically based materials, rain, wet surfaces and new webs.

It lives beside the old site as an overlay, so no old file has been changed:

- `src/realistic/swap/<path>` stands in for `src/<path>`.
- `vite.realistic.config.ts` serves the site with those files put in. `pnpm dev` still serves the old look.
- `src/realistic/{rain,roof.ts,world.ts,noise.ts}` are used by the swaps. The rest of `src/realistic`, `realistic.html`
  and `rain-lab.html` are the first one-stop sample and go away.
- `src/realistic/README.md` explains the overlay, surfaces, loading and levels. Its "Known gaps" is partly out of date:
  the sea is finished, and ambient occlusion runs on the full level.

See both versions before changing anything:

```bash
pnpm exec vite --config vite.realistic.config.ts   # new, http://localhost:8794
pnpm dev                                           # old, http://localhost:8766
```

The developer menu is the DEV button or the backquote key; it is there in development only.

## Your job, in this order

### 1. Check the starting point

`git branch --show-current` says `develop` and `git status --short` is empty. `pnpm typecheck` and `pnpm test` pass (413 tests
when this was written).

The commit "feat(spidy): realistic city on WebGPURenderer beside the old one" is the safety copy. It is on this Mac only
until the owner has it pushed.

### 2. Run the migration

```bash
node handover/migrate.mjs
pnpm format
```

The script moves files and commits nothing. It

- puts 50 swaps in the place of the old files and adds 30 new ones;
- keeps 24 old files as `X.base.ts`, because their swap builds on them (geometry, layout, helpers);
- moves `swap/shared.ts` to `src/engine/core/shared.ts` and `swap/points.ts` to `src/engine/lib/points.ts`, and rewrites
  imports the way the lint rules want them;
- removes the sample and the second config, and points `three` at `three/webgpu` in `vite.config.ts`.

It was tried on a copy: type-check clean, builds, opens, and Cover's entrance, Travalet and Contact draw with no error of
our own. To undo it before the next commit, go back to the safety commit; the script also creates new files, which have to
be removed as well.

### 3. Repair what the script leaves

Known from the trial, nothing else failed:

| What | Why | What to do |
|---|---|---|
| Lint: `src/engine/city/detail.ts` and `src/engine/city/roof.ts` import `@/stops/scenes` | The engine may not know the stops | Hand the stop places in: `createCity` and `build()` already have `places`. `detail.ts` needs `wallRun` and `position`; `roof.ts` needs the position of Experience |
| 4 tests in `src/engine/core/quality.test.ts`: `innerWidth is not defined` | The new `quality.ts` reads the window size | Read it through a guard, or pass it in. Then look at whether the tests should also cover the four levels |
| 1 test in `src/engine/villains/weld.test.ts` expects an ink mesh | There is no ink in the city any more | Change the test to the new behaviour |

In the trial two tests in `src/content` failed as well, only because the copy lay outside the monorepo and they read
`apps/profile`. They should pass in place.

Then clean up by hand, without changing how anything looks:

- Old code nobody uses now, for example `src/engine/sky/splashes.ts`, `src/engine/shaders/*.glsl` and the cel and ink
  parts inside the `.base.ts` files. Search for users before deleting.
- Fold each `X.base.ts` into `X.ts` where it is short. This can wait.
- Give `src/realistic/{rain,roof,world,noise}` a proper home, such as `src/engine/rain`. This can wait.
- Update the app's `README.md` and `CONTRIBUTING.md`, which describe the cel-shaded look, WebGL shaders and ink. Move the
  useful parts of `src/realistic/README.md` there.

### 4. Prove that it is the same

Run `pnpm format && pnpm typecheck && pnpm test && pnpm build`. Then compare all 8 stops, at noon, dusk, night and heavy
rain, with `handover/pictures/sheet-*.jpg` (taken a little before the last changes to trees, webs and villains, so expect
those to be better, not worse). Go through every flight, the cover maker, the photo desk, the comic reader, the Options
window, a festival switch and the developer menu. No console errors except a 403 from GitHub's public events feed, which
is its rate limit.

### 5. Show the owner, then ship only on their word

Commit nothing of the replacement before the owner has seen it. When they say "ship": bump `version` in `package.json`,
commit on `develop`, open the pull request from `develop` to `main`. Deploys come from the release workflow only.

## Still open

Not proven or not done. The first three matter most.

1. **No real phone has ever been tested.** All phone numbers come from a phone-sized window on this Mac. Ask the owner to
   try theirs. WebGPU needs https, so plain Wi-Fi addresses show only the WebGL 2 fallback.
2. **Webs, just changed and not looked at since:**
   - At Trace (and Skills) he could hang from no visible line. Probable cause: the rule that lets go of an overstretched
     line also ran while he hangs still. Changed in `engine/webs/held.ts` and `threads.ts`; look at arrival and three
     seconds of rest, noon and night.
   - Cranes were added above the hanging stops as anchors. Check that they cover no ledger, web, card or sign, on desktop
     and phone.
   - In flight, after he shoots a second line, his arm still aims at the old anchor. Fix it in a new version of
     `engine/flight/airborne.ts` (only the hand's direction, never path or timing), or switch the second line off by
     passing `false` as `swing` in `threads.ts`.
   - Far lines are faint before white facades on a phone.
3. **First visit is slow:** 4.7 to 4.9 s cold until the live city (goal 3 s), longest freeze about 360 ms. A still picture
   covers the wait from 0.1 s. Ideas: build the city in slices, wait only for the programs of the first stop, share more
   programs (143 pipelines on desktop).
4. **Weight.** Phone, heavy rain: Oppam 495k triangles (goal 480k). Desktop, heavy rain: up to about 930k (goal 850k). One
   50 ms frame on the phone flight from Trace to Travalet, cause unknown.
5. **Never checked:** saving a picture from the cover maker and the photo desk; most festivals by eye (all switch without
   an error); marigold garlands close up; hover glow of tiffin, chai and autorickshaws; villains at night; which roofs
   get wet; less motion; the still level; his new simple shadow close up; the edge of his eyes close up; sound of rain
   and thunder has never been heard by anyone.
6. **Stills** in `engine/core/stills/*.jpg` (the picture before the live Cover) are older than the last light and tree
   changes. Take them again at the end (`tools/stills.mjs`).
7. **Look:** villains still have cartoon shapes; better materials cannot change that, new models are a job of their own.
   Facades repeat at a distance. Wet ground mirrors lamps and sky, not him.
8. **Ask the owner:** the caption "It rains. It always rains at this part." (`src/content/captions.ts`) also shows on dry
   days. They decided that live weather, not the stop, decides the rain, and have not chosen a line for dry days.

## Rules of this repo and this owner

- Read `CLAUDE.md`, `CLAUDE.local.md` and `CONTRIBUTING.md`. Only the `amegh-ts` account commits here; branches are
  `develop` and `main` only; never bypass the hooks; no Claude co-author or attribution anywhere.
- pnpm, never npm. Never deploy from the laptop.
- Live weather decides the rain, at every stop. Never force it.
- Keep: the hero's model and suit, places, flight paths, timing, texts, click areas, and the seeded row of random numbers
  in the city layout (a new draw in the middle moves every later building). The cover maker and photo desk keep their
  comic look.
- No new downloads, packages or URL parameters without asking. Tests drive the developer menu.
- **The Mac lags easily** (16 GB): two agents at most while the owner uses it, one 3D test browser in total, headless,
  under a minute per run, `nice -n 15`. Four agents made it unusable.

## Things learned about three 0.188 that cost time

- `WebGPURenderer` runs no `ShaderMaterial` and no `onBeforeCompile`; everything is a node material.
- Keep node graphs functional: `.toVar()` and `.addAssign()` only inside `Fn()`.
- Do not name an attribute with a reserved WGSL word such as `from`.
- Never write to `renderer.info.render.calls`: three uses it to decide whether a buffer was uploaded. Overwriting it made
  festival switches fail with `setIndexBuffer ... not of type 'GPUBuffer'`.
- Two renders in one frame reuse once-per-frame nodes: start a new node frame before each (see `read()` in `post.ts`).
- Scene fog also applies to depth and height passes. That once kept every roof dry in the rain.
- Points are always one pixel wide; `points.ts` draws them as squares.
- Layer 1 is the site's `FINE` layer; the hero's shadow copy uses layer 29.
- Pipelines compile on first use and freeze the page: compile ahead, off the frame (`warm.ts`).

## In this folder

- `migrate.mjs`: the migration.
- `pictures/`: `target-*.png` is the look the owner approved; `sheet-*.jpg` is each stop at noon, dusk, night and rain.
- `tools/`: headless test scripts. Start the server they expect with `npx vite --config handover/tools/vite.mjs` (port
  8801), then for example `node handover/tools/run.mjs desktop <absolute path of a script>`; a script exports a default
  function that gets `{page, press, go, world, wait, shot}`. Pictures land in `tools/out`. They were moved here from a
  temporary folder and only their syntax was checked, so expect to adjust paths, ports and, after the migration, the
  config that `vite.mjs` imports.

Delete the whole `handover` folder once the replacement has shipped.

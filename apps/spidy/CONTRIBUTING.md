# Working on Spidy

The code is cut so that two people rarely touch the same file. One stop is one folder; one extra is one folder.

## Where things go

| You want to                                      | Go to                                                                                     |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| change words                                     | `src/content/`                                                                            |
| change what stands at a stop                     | `src/stops/<id>/`                                                                         |
| change how he moves                              | `src/engine/hero/`, `src/engine/flight/`                                                  |
| add something he does while he waits             | `src/engine/hero/idle/`, then name it in `place.acts` of one stop                         |
| add a scene that plays at a stop                 | a new folder in `src/stops/<id>/`, joined with `withExtra` in `scene.ts` so it loads late |
| add something that lives in the whole city       | a new folder in `src/features/`, listed in `src/features/extras.ts`                       |
| add a separate page                              | an HTML file in the app root, its code in `src/pages/`, listed in `vite.config.ts`        |
| add something else that is not tied to one stop  | a new folder in `src/features/`                                                           |
| add a villain to the cover maker                 | `src/features/cover-maker/rivals/`, listed in its `index.ts`                              |
| add a ready cover to the cover maker             | `src/features/cover-maker/stories.ts`                                                     |
| change where hero and villain stand on a cover   | `src/features/cover-maker/arrange.ts`                                                     |
| add a sticker or a sound word to the cover maker | `src/features/cover-maker/stickers/`                                                      |
| change colours or spacing of the page            | `src/styles/` (`tokens.css` holds the shared values)                                      |

`src/engine/core/types.ts` holds the contracts between the engine and the stops. Read it first.

## Rules the linter checks

- A stop never imports another stop. Shared parts go to `src/engine/lib/`, shared models to `src/engine/villains/`.
- The engine never imports a stop, a feature or the page. It gets the stops handed in.
- No `any`, no import cycles.

## Adding a stop

1. Add its id to `STOP_IDS` in `src/content/types.ts`, its text in `src/content/`, its label in `rail.ts`.
2. Make `src/stops/<id>/` with `Card.tsx`, `light.ts` and `scene.ts` (a `StopDef`).
3. List it in `src/stops/Cards.tsx` and `src/stops/scenes.ts`. TypeScript complains until both know it.

Inside a stop, +z points to the camera, +x to the right of the screen, and the origin is at his feet.
A scene returns only the parts it needs: `update`, `performer` (he does something by himself), `solids` (webs stick to it), `pick` and `hover`.

## Things to know

- `rnd()` is one seeded row of numbers for the whole city. A new call in the middle moves every building after it. Extras use `makeRandom(seed)` for a row of their own.
- Every extra respects `calm` (visitor prefers no motion: draw a still) and is lighter on phones.
- Heavy extras load when he comes near, never at start-up.
- All art is drawn by us in code. No film stills, logos, ripped models or audio.
- Open the page with `#test` to get `window.__test`: jump to a stop or into a flight and step frame by frame.

## Before you push

```bash
pnpm format && pnpm typecheck && pnpm test && pnpm build
```

Bump `version` in `package.json`; CI asks for it on the way to `main`.

# The whole site on the new engine

The real site on three's WebGPURenderer (WebGL 2 where there is no WebGPU), with no original file changed.

    pnpm exec vite --config vite.realistic.config.ts          # http://localhost:8794
    pnpm exec vite build --config vite.realistic.config.ts --outDir <a folder outside the repo>

`realistic.html` beside it is the older one-stop sample. Its modules are used here for rain and wet surfaces.

## How the overlay works

When an import lands on `src/X` and `src/realistic/swap/X` exists, the swap is used instead. The swap itself still gets
the original, so it can import from it and export it on. `three` means `three/webgpu` everywhere.

## Adding a swap

1. Make `swap/<same path as the original>`.
2. Export every name the original exports, with the same types.
3. Import site modules as `@/...`. A relative import would look inside `swap/`.
4. `swap/shared.ts` holds the renderer, scene, camera, `live.before` (run before each picture), `live.ready` (run once
   the engine has started), `mirror()` (a site colour as the engine wants it) and a noise texture.

## Surfaces

`toon(colour, {surface})` takes `metal`, `wood`, `fabric`, `glass`, `stone`, `paint` or `skin`. Without a hint it
guesses from the colour. Wet surfaces cost a lot: only the ground, box walls and roofs, built fronts and his suit are wetted.

`window.__renderer` and `window.__GPUTimer` are there in development, for measuring.

## Loading and levels

`engine/core/quality.ts` gives the level: full, medium, low or still (phones at most medium, saveData low, low can fall
to still). Each sets the pixel budget, the built fronts, shadows and how often a picture is drawn. After 40 pictures no
frame waits for a shader program: what is still being made is left out until it is ready. `engine/core/still.ts` shows a
picture of the cover while the city loads, except on the day's first visit (his entrance) and on links to other places.

`engine/core/stills/*.jpg` are taken from the live site. Take them again after the look changes.

In development `__quality.force('full' | 'medium' | 'low' | 'still' | null)` holds a level. Modules follow a change
with `onLevel()` from `swap/shared.ts`.

For test runs while others edit, start the dev server with `STILL_SERVER=1` (no reloading).

## Known gaps

- No screen-space reflections or ambient occlusion on the whole site: both need the scene drawn without MSAA or with
  extra outputs, so every program would be made a second time.
- The sea is plain water: no mirrored things, foam or wake yet.
- Rain: live weather only, as before. Drips fall from the box roofs nearest him, not from the dressed roofs of the stops.
- Ink outlines, halftone and print looks are gone from the city. The cover maker keeps them in part (it draws with its
  own renderer on WebGL 2).
- Far copies are one paint each: sprites and thin lines are left out of them.
- Clouds of points are redrawn as small squares by `swap/points.ts`.
- One harmless warning at start: `Vertex attribute "uv" not found`, from a cloud of points that is never drawn.

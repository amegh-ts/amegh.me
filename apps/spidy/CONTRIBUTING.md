# Working on Spidy

The code is cut so that two people rarely touch the same file. One stop is one folder; one extra is one folder.

## Where things go

| You want to                                      | Go to                                                                                      |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| change words                                     | `src/content/`                                                                             |
| add or change a comic issue                      | words in `src/content/issues/`, drawings in `src/features/issues/art/`                     |
| change what he says in his balloons              | `src/content/quips.ts`; when and where in `src/features/balloons/`                         |
| change the photo and its front page              | `src/content/frontpage.ts`, `src/features/photo/`                                          |
| change or add a sound                            | `src/engine/audio/`                                                                        |
| change the end credits                           | `src/content/credits.ts`, `src/features/credits/`                                          |
| change the live weather tint and its chip        | `src/features/weather/`, the sky in `src/engine/sky/weather.ts`                            |
| change how walls and streets look                | `src/engine/city/surfaces.ts`, `walls.ts`; built pieces near the camera in `detail.ts`     |
| change what a thing is made of                   | `src/engine/lib/materials.ts`                                                              |
| change light, haze or the finished picture       | `src/engine/core/shared.ts`, `stage.ts`, `post.ts`                                         |
| change rain and wet surfaces                     | `src/realistic/rain/`, driven by `src/engine/sky/rain.ts`                                  |
| change a season's dates                          | `src/content/seasons.ts`                                                                   |
| change how a season looks                        | `src/engine/sky/looks.ts`                                                                  |
| change what a season puts out                    | `src/features/seasons/`                                                                    |
| change dawn, dusk and night                      | `src/engine/sky/day.ts` (when), `night.ts` (how it looks)                                  |
| change a festival dressing or its dates          | `src/features/festivals/`, dates and lines in `src/content/festivals.ts`                   |
| add something that answers a touch               | a new file in `src/features/`, registered with `engine.pokes.add` (`engine/core/pokes.ts`) |
| change the Options window                        | `src/features/options/`, what it keeps in `src/app/prefs.ts`                               |
| change where a skill was used                    | `src/content/usage.ts`                                                                     |
| change the story of a job                        | `src/content/stories.ts`                                                                   |
| change what shows of recent GitHub work          | `src/content/github.ts`, the wording in `src/content/headlines.ts`                         |
| move the corner controls                         | `src/features/options/dock.css`                                                            |
| change what stands at a stop                     | `src/stops/<id>/`                                                                          |
| change how he moves                              | `src/engine/hero/`, `src/engine/flight/`                                                   |
| add something he does while he waits             | `src/engine/hero/idle/`, then name it in `place.acts` of one stop                          |
| add a scene that plays at a stop                 | a new folder in `src/stops/<id>/`, joined with `withExtra` in `scene.ts` so it loads late  |
| add something that lives in the whole city       | a new folder in `src/features/`, listed in `src/features/extras.ts`                        |
| add a separate page                              | an HTML file in the app root, its code in `src/pages/`, listed in `vite.config.ts`         |
| add something else that is not tied to one stop  | a new folder in `src/features/`                                                            |
| add a villain to the cover maker                 | `src/features/cover-maker/rivals/`, listed in its `index.ts`                               |
| add a ready cover to the cover maker             | `src/features/cover-maker/stories.ts`                                                      |
| change where hero and villain stand on a cover   | `src/features/cover-maker/arrange.ts`                                                      |
| add a sticker or a sound word to the cover maker | `src/features/cover-maker/stickers/`                                                       |
| change colours or spacing of the page            | `src/styles/` (`tokens.css` holds the shared values)                                       |

`src/engine/core/types.ts` holds the contracts between the engine and the stops. Read it first.

## Drawing

The city is drawn by three's `WebGPURenderer`, which falls back to WebGL 2 by itself. `three` means `three/webgpu` everywhere (`vite.config.ts`). The renderer runs no `ShaderMaterial` and no `onBeforeCompile`: write node materials with `three/tsl`, and use `.toVar()` and `.addAssign()` only inside `Fn()`.

- `engine/core/shared.ts` holds the renderer, scene and camera (`live`), `live.before` (run before each picture), `live.ready` (run once the engine has started), `mirror()` (a site colour as the engine wants it), a noise texture and the light of the hour.
- `toon(colour, {surface})` in `engine/lib/materials.ts` makes a physical material, despite its old name. `surface` is `metal`, `wood`, `fabric`, `glass`, `stone`, `paint` or `skin`; without it the colour decides.
- Wet surfaces (`wetten`) cost a lot: only the ground, box walls and roofs, built fronts, cars and his suit are wetted.
- Clouds of points are redrawn as small squares (`engine/lib/points.ts`), because a point is always one pixel.
- A file named `X.base.ts` is the older file that the new `X.ts` beside it builds on (geometry, layout, helpers). Import `X`, not `X.base`. Some still carry old GLSL that `X.ts` replaces.
- `src/realistic/{rain,roof.ts,world.ts,noise.ts}` still await a home in the engine.

### Levels

The site has four graphics levels, and there is no Auto: `app/begin.ts` picks one for the device before the city is made, Options shows it as chosen, and it stays the same until the page is left. Choosing another in Options loads the same stop again, and picking the device's own level forgets the choice. `grade()` gives the level; in the engine read it from `engine/core/grade.ts` (`PLAIN` is low, `DEEP` is high or cinematic, `CINE`).

| Level | What it looks like | What it is for |
| --- | --- | --- |
| Low | flat colours, simple shadows, no season or city-life things, small things left out | weak devices |
| Medium | textures, wet streets, shadows, outlines | most phones, office computers |
| High | deeper corners, shafts of light, built windows, finer shadows, reflections | strong phones and computers |
| Cinematic | High with a film look: soft distance (`lens.ts`), more glow, warm and cool print, 4K shadows | strong computers, or by choice |

Low is simpler, never blurred: every level has its own sharpness in `SHARP` (`quality.ts`), and Low on a phone is drawn at 1.5 pixels to one of the page. If Low must cost less, take things away; don't take pixels.

`firstLevel` in `begin.ts` picks by the graphics chip's name, memory and cores; a phone goes to High at most, and saving data or a visit that failed means Low. What a phone says of itself is not to be trusted, so `createCity` also times its own building (`TOIL` in `city.ts`). `learn()` in `prefs.ts` keeps what the frames said for the next visit (`spidy-grade` in local storage), and a device that fell is not raised again for a week (`spidy-fell`).

Within a visit `engine/core/quality.ts` only sheds cost where frames are slow, step by step, and goes back up, while he rests, no further than the level the page was made at. A level chosen by hand is never changed. A machine too slow even for low falls to still: the last picture stays and the cards go on working. After a change to the look, compare all four levels side by side, on a phone and a computer: each must differ clearly from the next.

On a weak device the processor is what runs out, not the graphics chip, and each thing drawn costs it about the same however small it is. So the low level (`weak()` in `city.ts`):

- draws at most 30 pictures a second, evenly, and works nothing out in between, also on a 120 Hz screen (`EVEN`);
- leaves out what is smaller than one hundredth of the picture's height (`speck` in `ahead.ts`);
- moves his cloth once for each picture (`thrift` in `drape.ts`).

Below the full level a drawing of many copies is left out while none of them is in view (`engine/core/outside.ts`). What a shader puts in its place is always drawn; if its paint only stirs it a little, say so with `userData.stirs`.

`bare` below it draws fewer pixels and is only for a level the site picked itself.

Paint made for the villains and stops (`villains/kit.ts`, `villains/stuff.ts`) shares one node graph for each kind, and what differs is read off the material with `materialReference`. A new graph for each material means a new program for each, built while he flies: put a new number or colour in `userData.look`.

In development `__quality.force('full' | 'medium' | 'low' | 'still' | null)` holds a level, and `window.__renderer` and `window.__GPUTimer` are there for measuring.

### Known gaps

- No screen-space reflections: they need extra outputs from the scene, so every program would be made a second time.
- Rain: drips fall from the box roofs nearest him, not from the dressed roofs of the stops.
- Far copies are one paint each: sprites and thin lines are left out of them.
- Ink outlines, halftone and print looks are gone from the city. The cover maker keeps them in part (it draws with its own renderer, forced to WebGL 2).
- One harmless warning at start: `Vertex attribute "uv" not found`, from a cloud of points that is never drawn.

## Loading

- There is one loader, the tunnel (`features/arrival`), from the first moment. The script in `index.html` puts up a still of it and starts the worker that draws it, before any of the site's code; the still is the picture the tunnel begins with, so it only starts to move. Where the tunnel cannot be drawn, is late or too slow, the browser alone goes nearer into the still. After a change to the shader or to `ENTRY` in `portal.ts` take the stills again: `node loader-build/still.mjs`. One who comes from amegh.me sees its rings go on, and the tunnel grow out of them.
- `app/begin.ts` judges the device: `full`, `light` (every phone, and modest desktops) or `pictures`. A light start makes only the stop he starts at before the first picture and the rest while he rests; the look is the same. The festival's things are the exception: they are put out beside the compiling of the city (`dress` in `city.ts`), unless the page has been open for 4.5 seconds by then, so that they are there when the loader opens. That may cost it a few tenths of a second and no more: the street's things, and the season's while a festival is on, come later. What comes later comes in together at his first rest, under the picture as it was, which melts away (`ease`): nothing may pop up in view. What can be told from the browser is only a guess, so a visit that never got to the city makes the next one begin one step lower.
- After a light start the city comes as he gets near it (`raiseRest` in `city.ts`): the stops within three of him, which is as far as the haze lets anyone see, and the others once he has rested for 20 seconds. One sent far off has his landing place put up while he crouches. A full start, and a device that has climbed to the full level, gets all of it at once. What needs every stop to be there waits for `live.whole`.
- `app/patience.ts` holds the limits: pictures go up after 8 seconds (13 if the city is nearly there), and a device that would need more than 14 seconds of building is given up on. `createCity` is made in pieces with a `pause` after each: keep new work before the first picture short, or in a piece of its own, or it can neither be stopped nor let the page breathe. `SHARE` in `city.ts` says how far along each piece is; time it again after moving work about.
- `features/pictures/shots/` has a photograph of each stop, wide and tall, by day and by night. They are drawn by the site itself, at medium level, in clear weather, with the season set to off and the festival to none; take them again after the look changes.
- The hero's files are asked for once, in `engine/lib/heroFiles.ts`, and `main.tsx` starts them before the city's code has arrived. The build ships `hero.bin` gzipped (`?gz`, in `vite.config.ts`), and once more for phones in an order that packs better (`?packed`, `engine/lib/heroPack.ts`): the same body to the last number, 0.85 MB for 1.47.
- Phones get half-size pictures (`app/smallHero.ts`); the photo desk and cover maker use the full ones. `hero-build/` makes them all, the small ones too; after a change update the sums in `heroFiles.test.ts`.
- `createCity` starts as soon as the fonts are there and lays the ground while the hero's files are on their way; waiting for them is not counted as the device's own time.
- What the first picture shows must be compiled before it. `prime` therefore puts him and the camera in their places first (`settle`): the compiling takes only what the camera sees. On WebGL the programs are asked about once all are linked (`linkTogether` in `warm.ts`); asked one by one, the page stood waiting for the next. During his entrance the second stop is not there yet: it is made when he rests.
- The loader breaks open in 0.6 seconds (`OPENING` in `portal.ts`), and his entrance takes about 3.5 (`engine/core/intro.ts`).
- Programs compile off the frame. Code that adds things to the city after start goes through `warmed()` (`engine/core/warm.ts`); `withExtra` and the extras list already do. On WebGPU a frame does not wait for a program still being made: that part is left out until it is ready.
- Nothing heavy is put together during his entrance or a flight. `live.resting` (`engine/core/shared.ts`) says when he rests; the copies for far off (`engine/core/far.ts`) are taken a few milliseconds at a time then, and a thing without its copy stays in the picture whole until it has one.
- Rain is made ready while he rests near a stop that has rain, one piece at a time (`engine/sky/rain.ts`). Building it in the flight there held up a dozen frames.
- `engine/city/clearance.test.ts` checks every flight, both ways and at both screen sizes, against the buildings, signs, trees, fire escapes and roof tanks. Fire escapes that a flight would touch are left out (`engine/city/escapes.ts`). Something new that stands where he flies: name its instanced mesh and add it to the list there.
- The level a device turned out to manage is kept (`spidy-grade` in local storage), so a slow phone starts there next time.
- `engine/core/still.ts` shows a picture of the cover while the city loads, except where his entrance plays (every opening on the first stop) and on links to other places. The pictures in `engine/core/stills/` are taken from the live site; take them again after the look changes.

## The page for wrong addresses

`404.html` and `src/pages/lost/`. It must read and link out with scripts off, shows the failed address with `textContent` only, stays under three flashes a second and holds still for reduced motion. In `pnpm dev` any unknown address shows it with status 404 (`lostPage` in `vite.config.ts`), as Cloudflare does in production.

## Seasons

A season's light, sky, leaves and walls are numbers in `src/engine/sky/looks.ts`, laid on by `engine/sky/season.ts` from the first picture. `src/features/seasons/` only puts things out, and they fade in when they arrive. The order each frame is: `setLight` (the stop's colour mood of daytime), season, live weather, then the clock (`night.ts`). Only the clock says where the sun stands and how late it is, and the sky holds the sun or the moon, never both. `darkness()` from `engine/sky/day.ts` (0 day, 1 night) is what anything that lights a lamp should read. Green parts of a material turn with the season when it is wrapped in `foliage()`. Things on roofs and pavements are placed from the stop cameras, so they are seen; they are instanced, one drawing call for each kind. Look at a change in each season from the developer panel, at several hours and weathers, before and after.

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
- All art is drawn by us in code. No film stills, logos, ripped models or ripped audio.
- The sounds are the exception: ready-made recordings, free to use and to keep in a public repository (`src/engine/audio/files/`). Each has a line in `SOURCES.md` there, and one that needs a credit is also named in `thanksTo` in `src/content/credits.ts`. Nothing is fetched before the visitor turns sound on, and the rain only with the first rain. No music: Amegh turned it down.
- `src/engine/core/watch.ts` tells a feature where he is after every frame (`watchHero`) and what the visitor did (`watchDeeds`). `snapshot.ts` takes one picture of the present frame without moving the clock.
- The corner controls (camera, Options, weather chip) stand at fixed places set in `src/features/options/dock.css` and never move. Cards are kept clear of them; balloons and captions yield to them.
- A balloon never lies on his face or body. When there is no room beside his head it gets narrower, and only then stays silent (`src/features/balloons/place.ts`).
- His limbs keep out of his own body: `engine/hero/collide.ts` moves an elbow, wrist, knee or ankle the pose would put inside him, with thicknesses from `shapes.ts` (measured on `hero.bin`, checked by `shapes.test.ts`). A hand that holds a line keeps its place; set `free` on a `Hold` when he only points or shoots along it.
- No limb may jump between two pictures. When what drives his feet changes (a take-off, a landing), `handover` in `engine/hero/motion.ts` carries them over from where they are; whatever still jumps is caught by `engine/hero/steady.ts`. Let a new grip or obstacle grow in, as `carries` does in `skeleton.ts`.
- What joins the city later comes in at once only where it cannot be seen. In view it waits until he rests and melts in, just where it stands (`Gentle` in `engine/core/unseen.ts`, `ease` in `city.ts`). Whether a joined drawing is in view is tested by `outside.ts` itself: the engine's own count is that of the last time it drew it.
- Smoke is `engine/lib/smoke.ts`: soft clouds, one drawing for each source, lit by the hour.
- A window that can close uses `ui/useLinger.ts`, so that it fades (`styles/windows.css`) instead of vanishing. A card glides to its new height by itself (`ui/useGlide.ts`).
- His skin does more than follow his bones: `engine/hero/flesh.ts` bunches the shoulder, stretches the armpit and side and brings out biceps and elbow as an arm goes up or folds. A new material on him must keep morph targets working, outlines too. In a new pose point a raised hand's elbow down or back, or the forearm dangles.
- His hair is thin strips with strands painted on them (`locks()` in `engine/hero/suit.ts`), cut out by an alpha test, so nothing has to be sorted. Every strip starts on his scalp and grows away from the parting (`grow()` in `hero-build/head.py`): roots that float or overhang look like a wig. The strips carry the normals of his head, and the length of a normal says how open the hair lies there.
- His dhoti is real cloth (`engine/hero/drape.ts`), worked out on the processor each frame: it follows his bones, may stray as far as `hero.bin` allows each point, and is kept out of his legs. A pose put on him with `dt` 0 lets it hang at once.
- Things that answer a touch are balls in the world, not meshes: give `engine.pokes.add` a place, a size, a light and one or more moves. Lines for them go in `pokes` in `src/content/quips.ts`, by the same id.
- Festival things: `models.ts` has the objects (lamp, uruli, fruit, sweets) and `setpiece.ts` puts them at the door. Nothing is set down on the lid of the water tank, and no cloth is wound round it: only what hangs from its rim. Bright yellows and creams go pale in the finished picture, so paint them darker than they should look. Nothing may hang within 2 units of a flight.
- Festival dates are written by hand. Once a year, update them from the Kerala government holiday list.
- A window over the page is a field in `src/app/store.ts`. Add it to the city's rest check in `engine/core/city.ts` and to `behind()` in `features/balloons/run.ts`.
- Weather comes from Open-Meteo through `src/content/weather.ts`, for the city, the news screens and the résumé. Without an answer, or with the visitor's switch off, they show none.
- The city's live look: `src/features/weather/mood.ts` turns a reading into plain numbers, `src/engine/sky/weather.ts` lays them over each stop's light. Pick a weather and an hour in the developer panel to see any of them.
- In `pnpm dev`, open the page with `#test` to get `window.__test`: jump to a stop or into a flight and step frame by frame.

## Before you push

```bash
pnpm format && pnpm typecheck && pnpm test && pnpm build
```

Bump `version` in `package.json`; CI asks for it on the way to `main`.

## Developer panel

In `pnpm dev` there is a round `</>` button tagged DEV, dressed like the camera and Options buttons: bottom right on a wide window, under the camera button on a phone held upright, above the Options button on a phone on its side. The backquote key opens and closes it, Escape closes it.

At the top, always in sight, a status strip: stop, hour, weather, season, festival, graphics level and frame time. A forced value is red; pressing it releases that one. **Reset all** releases everything, the clock and the overlays too.

Under it, five tabs (keys 1 to 5 while the panel has focus, arrows on the tab bar):

- **Go**: stops, replaying the last flight, case studies, windows and pages, the plain version.
- **World**: preset scenes, hour, weather, season, festival, GitHub headlines, and the animation clock (pause, step, speed).
- **Graphics**: the device's own level, Low, Medium, High, Cinematic (each loads the page again), or one step 0 to 4 held; less motion; debug overlays.
- **Actions**: web shots, flip, lines, props, and the villain scenes (each plays once per load, so these load the page again).
- **Inspect**: copy a plain link to the stop, read-out, console errors, events, forget saved preferences.

The filter box searches every tab. **Compact** leaves only the status strip. On a wide window it can dock on either side; on a phone held upright it is a sheet over the lower half. The tab, compact and the side are kept for the browser tab.

Closing the panel puts the clock and the overlays back. Make it compact to keep them.

Tests set the state through this panel, never through the address: the site reads no switches from it, built or not. Controls carry `data-dev="..."` names for scripts to press.

It lives in `src/features/dev/` and never ships: `main.tsx` imports it only when `import.meta.env.DEV` is true, and the few hooks it needs in the engine (`engine/core/devPort.ts`) are behind the same test.

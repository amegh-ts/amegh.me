# lobby3d contract

The 3D client renders the same game as the 2D one. All game state, rules and the server stay as they are: `src/lobby/room-core.js`
is the single source of truth for positions, zones, events and schedules. The 3D modules only DRAW from that data.

## Units and axes
- `import { K, U, mat, box, cyl, sph, cone, mesh, textTexture, signPlane } from './util.js'`
- World pixel (x, y) maps to three position (x*K, height, y*K): world x -> three x, world y -> three z, three y is up. K = 0.1.
- Sizes in the 2D painters are in pixels: multiply by K (e.g. a 300 x 200 px temple footprint is 30 x 20 units).
- Character is ~5.6 units tall (56 px). Road lanes are ±3.6 units. The map is 600 x 400 units.
- Heights come from `ctx.terrain.heightAt(xPx, yPx)` (returns a three y). Water surface is at y = 0, land is ~0.4+.
- The sun is a `DirectionalLight` that casts shadows over a window that follows the player; set `castShadow` (the `mesh()`
  helpers do by default) on anything solid. Keep triangle counts modest: use InstancedMesh for repeated things.

## A module
```js
export function build(ctx) { ... return { group, update(f) {} }; }
```
- `ctx`: `{ THREE, scene, terrain: { heightAt(xPx, yPx) }, data }` where `data` is `import * as data from '../lobby/room-core.js'`.
- `group`: a `THREE.Group` that the renderer adds to the scene.
- `update(f)`, once per frame: `f = { t (seconds, wall clock), dt, nowMs (shared game clock in ms, use for schedules), S (client state: S.me,
  S.players (Map), S.coins (Map), S.weather, S.fx), dark (0 day .. 1 night), weather ({kind, rain, cloud, temp}), pooram ({active, into}),
  camera (the THREE camera), forced: { chase, ghost, work } }`.
- Everything must be deterministic from `f.nowMs` where the 2D game is (buses, pooram, chase, road works, ghosts) so every browser sees the
  same thing. Use the schedule functions in room-core (`busState`, `pooramAt`, `chaseActors`, `activeRoadworks`, `ghostsAt`).
- Never import from `lobby-client.js`. Never touch the DOM except to make canvas textures. No network, no assets to download:
  everything is built from three.js primitives and procedural textures.
- Do not change files outside your own module. Do not edit `room-core.js` (server logic).

## Look
Warm, soft, slightly stylised low-poly: matte colours, light top-left sun, rounded shapes, small details (windows, trims, awnings)
rather than realism. The 2D painters in `src/lobby/world-paint.js` and the drawing code in `src/lobby/lobby-client.js` show every
design (colours, proportions, what each thing looks like): reproduce them in 3D.

## Shared factories (so modules can use each other)
All factories return a `THREE.Group` whose origin is on the ground, FACING +x (forward), unless noted.
- `characters.js` exports `makeHuman({ skin, hair, hc, color, gear = 0, scale = 1 })` -> `{ group, pose(moving, t, phase, extra) }`.
  `skin/hair/hc/color` are the indices/colours used by the 2D game (`SKINS[skin]`, `HAIR_STYLES[hair]`, `HAIR_COLORS[hc]`, `COLORS[color]` in
  room-core). `gear`: 0 none, 1 umbrella, 2 raincoat. `pose` animates walking (arms and legs swing when `moving`, idle sway otherwise).
  `extra` may carry `{ drum: true, flag: true, sit: true, wet: true }` for poses (drumming, holding a flag, seated in a vehicle).
- `vehicles.js` exports `makeBus()`, `makeAuto(color)`, `makeJeep()`, `makeBike()` -> `{ group, tick(moving, t) }` (spins wheels, bounces).
- Orientation: a thing heading `ang` (radians, atan2(dy, dx) in WORLD pixel coordinates) is placed with `group.rotation.y = -ang`.
- `events.js` (pooram, ATM chase, ghosts, road works, fireworks) is built from those factories and the schedule functions in room-core.

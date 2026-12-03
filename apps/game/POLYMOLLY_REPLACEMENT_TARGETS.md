# Poly Molly replacement targets

Saved for follow-up AI/dev work. Scope: `apps/game` lobby 3D visuals only; keep gameplay/data/physics behavior.

## Source
- Poly Molly: https://polymolly.dev
- Product note: free low-poly 3D models, commercial use included, no credit needed; Pro adds HD/Weathering. Verify license/terms per downloaded asset before commit.
- Current renderer stack: `three@0.172.0`, procedural primitives in `apps/game/src/game/world/*`.

## Constraints
- Preserve existing module/factory APIs and game hooks (`tick`, `pose`, `seat`, `setRiders`, `update`, etc.).
- Keep Rapier colliders/dimensions aligned with visuals (`physics.js`).
- Keep terrain/roads/heightmap/water/shaders/data-driven placement; models are visual swaps.
- Preserve perf paths: instancing for repeated nature/props, building bake/merge where used.
- Add assets only after user confirms specific models/files.

## Replacement candidates

### High impact
| Current | File(s) | Poly Molly fit | Notes |
|---|---|---|---|
| Procedural humans (players, NPCs, riders, worker, ghost fallback) | `src/game/world/characters.js` (`makeHuman`, `build`), `src/game/world/events.js` (`simpleHuman`) | Rigged characters / character creator | Biggest visual lift. Map to existing pose/seat/ride API; keep ~5.6u height/origin/facing conventions. |
| Trees: palm, mango, banana | `src/game/world/nature.js` | Nature/tree packs | Keep `D.TREES` placement/count/instancing; swap geometry/materials. |
| Pooram elephants + parasols | `src/game/world/events.js` (`makeElephant`, `makeParasol`) | Animal/prop pack if matching | Very custom; replace only if style/scale/animation fit. |
| Landmark buildings (temple, mosque, church, lighthouse, shops, stalls, bus shelter) | `src/game/world/buildings.js` | Building/prop kits | Hard: site-fit, baked, signs/lights/spots integrated. Consider decorative shell/kitbash, not blind drop-in. |

### Medium impact, lower risk
| Current | File(s) | Poly Molly fit | Notes |
|---|---|---|---|
| Bus | `src/game/world/vehicles.js` (`makeBus`) | Bus vehicle | Keep `tick`, `setRiders`, facing +x, footprint. |
| Auto-rickshaw | `src/game/world/vehicles.js` (`makeAuto`) | Tuk-tuk/auto | Keep `seat`, `tick`; recolor for Kerala style. |
| Bicycle | `src/game/world/vehicles.js` (`makeBike`) | Bicycle | Used by player ride and ATM thief chase. |
| Police jeep | `src/game/world/vehicles.js` (`makeJeep`) | Jeep/car | Keep light-bar blink hook from events. |
| Football | `src/game/world/characters.js`, `src/game/world/physics.js` | Sports ball | Visual swap only; physics remains sphere collider. |
| Traffic cones/crates/coconuts | `src/game/world/physics.js` | Props | Keep collider sizes/behavior. |
| Benches | `src/game/world/buildings.js` | Park bench prop | Static decor. |
| Lamp posts / nilavilakku / street lights | `src/game/world/buildings.js` (`lamps`, plaza/temple) | Lamp props | Keep light points/`addSpot`/night emissive behavior. |
| Sign frames/posts | `src/game/world/buildings.js` (`sign`, `dirSign`) | Sign props optional | Keep dynamic text via `textTexture/signPlane`; only frame/post worth swapping. |

### Keep procedural / careful
| Current | Reason |
|---|---|
| Terrain, roads, rivers, water, sky/fog/rain/fireflies | Data/shader/heightmap tied; model swap risky or worse. |
| Dynamic text/canvases/sign labels | Need runtime text; current canvas texture approach fits. |
| Physics heightfield/colliders | Gameplay authority/feel; change visuals, not collision semantics. |
| Building bake/merge pipeline | Major perf feature; imported meshes must be compatible or isolated carefully. |

## Suggested rollout
1. **Props:** cone, crate, coconut, football, bench, lamp post. Validate colliders/scale/perf.
2. **Vehicles:** bike, auto, jeep, bus. Preserve factory APIs and event hooks.
3. **Nature:** palm/mango/banana with instancing.
4. **Characters:** rigged humans last; map animations/seated/riding/ghost cases.

## Validation checklist per batch
- `node --check` touched JS modules.
- `pnpm -C apps/game test` (core tests).
- Manual browser check: scale, facing, shadows, animation, night emissive, physics contact, mobile perf.
- Confirm asset license/attribution file updated if required.

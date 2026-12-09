# 3D model assets

Put runtime 3D models here, served by Vite/Worker static assets.

## Layout
- `characters/` - rigged humans/NPCs
- `vehicles/` - bus, auto, jeep, bike
- `nature/` - trees, rocks, plants
- `props/` - benches, lamps, cones, crates, balls, food props
- `buildings/` - landmark/building kits or shells
- `events/` - pooram/chase/event-specific props

## Rules
- Prefer `.glb` (GLB/glTF binary), Draco/KTX2 only with explicit loader support.
- Use semantic, stable names: `auto-rickshaw-kerala.glb`, not prompt/job names.
- Keep source files outside `public/` if large/editable; commit optimized runtime GLB only.
- Record license/source/author/changes in `public/assets/CREDITS.md` when adding third-party assets.
- Register runtime paths in `src/game/assets/catalog.js` (create when adding first model).

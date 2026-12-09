# Game asset pipeline

Code-side asset registry/loaders live here. Static runtime files live in `apps/game/public/assets/`.

## Intended files
- `catalog.js` - semantic asset keys -> public URLs + metadata (scale, orientation, license id).
- `loaders.js` - shared GLTF/texture/draco/ktx loader setup.
- `preload.js` - optional preload groups by scene/feature.

## Rules
- No remote/CDN model URLs at runtime; keep assets local to app.
- Use `import.meta.env.BASE_URL`/relative-safe URL helpers, not hardcoded absolute origins.
- Dispose Three.js geometries/materials/textures on teardown.

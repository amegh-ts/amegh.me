# Adding an app

1. Create `apps/<name>/` with a `package.json`:
   ```json
   {
     "name": "@amegh/<name>",
     "version": "0.1.0",
     "private": true,
     "type": "module",
     "scripts": {
       "dev": "vite",
       "build": "vite build",
       "deploy": "vite build && wrangler deploy"
     },
     "devDependencies": { "vite": "8.3.7", "wrangler": "^4.169.0" }
   }
   ```
   Add `typecheck`, `test` or `check` scripts if it has them; Turborepo, CI and the release workflow run them when present.
2. Add `apps/<name>/wrangler.jsonc` with a unique Worker `name`, `"$schema": "node_modules/wrangler/config-schema.json"`, and no `build` field (Actions builds first).
3. `pnpm install` from the root, then `pnpm --filter @amegh/<name> dev`.
4. Add a job for it in `.github/workflows/ci.yml` (copy the `profile` job).
5. Add it to the table in the root `README.md` and give it its own `README.md`.

Release and deploy need nothing else: `scripts/release-plan.mjs` finds every `apps/*/package.json`, so merging to `main` releases it as `<name>-v0.1.0`.

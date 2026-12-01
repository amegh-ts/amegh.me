# Releasing

Each app releases on its own. The version lives in `apps/<app>/package.json` and the release tag is `<app>-v<version>`, e.g. `profile-v1.2.0`, `game-v0.3.1`.

## How a release happens

1. On `develop`, change an app and bump its `version`:
   - **patch** (`1.2.0` -> `1.2.1`): fixes, copy edits, small tweaks
   - **minor** (`1.2.0` -> `1.3.0`): new pages, new features
   - **major** (`1.2.0` -> `2.0.0`): redesigns, anything that breaks links or behaviour
2. Open a pull request from `develop` into `main`. CI runs, including **Changed apps bump their version** (`scripts/check-versions.mjs`): any app with changed files (Markdown excepted) must have a higher version than on `main`.
3. Merge. `release.yml` runs on `main`:
   - **plan**: `scripts/release-plan.mjs` lists the apps whose version has no tag yet.
   - **release** (one job per app, in parallel): install, typecheck, test, build, check, `wrangler deploy`, then create the tag and a GitHub release whose notes list that app's commits since its previous tag.
   - **profile-live** (only when the profile was released): `deploy-check.yml` waits for amegh.me to serve the new build and checks every page, redirect and header.

Apps whose version didn't change are not built or deployed.

## If something fails

- **Deploy failed**: no tag is created. Fix the cause (often the Cloudflare token) and re-run the workflow (Actions -> Release -> Re-run jobs). It picks up the same untagged versions.
- **Deployed, but the release step failed**: re-running deploys again (harmless) and then tags.
- **Bad release live**: roll back the Worker in the Cloudflare dashboard (Workers -> the Worker -> Deployments -> Rollback), or `pnpm --filter @amegh/<app> exec wrangler rollback`. Then fix forward with a new patch version.
- **Release by hand**: Actions -> Release -> Run workflow on `main`. Only untagged versions are released.

## Preview what would release

```bash
git fetch --tags
node scripts/release-plan.mjs                 # apps with untagged versions
node scripts/check-versions.mjs origin/main   # same check CI runs on PRs into main
```

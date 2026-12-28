# amegh.me

Monorepo for amegh.me: pnpm workspaces + Turborepo. Every app in `apps/` is its own Cloudflare Worker with its own version, release and deploy.

| App | Package | Worker | URL | Docs |
| --- | --- | --- | --- | --- |
| `apps/profile` | `@amegh/profile` | `amegh-profile` | https://amegh.me | [apps/profile/README.md](apps/profile/README.md) |
| `apps/spidy` | `@amegh/spidy` | `amegh-spidy` | https://spidy.amegh.me | [apps/spidy/README.md](apps/spidy/README.md) |

```
apps/
  profile/         portfolio: Vite + React + TypeScript, prerendered to static HTML
  spidy/           3D comic version: Vite + React + Three.js
scripts/           repo scripts: release-plan.mjs, check-versions.mjs, check-env.mjs
docs/              releasing.md, cloudflare.md, adding-an-app.md
design/            LinkedIn banner sources and renders, the old "Coming soon" page
.github/workflows/ ci.yml (pull requests), release.yml (main), deploy-check.yml (live site)
turbo.json         task pipeline (build, typecheck, test, dev)
pnpm-workspace.yaml
```

## Getting started

Needs Node 24 (see `.nvmrc`) and pnpm. pnpm comes through Corepack, at the version pinned in `package.json` (`packageManager`).

```bash
nvm use               # or any Node 24
corepack enable       # once per machine: provides pnpm
pnpm install          # installs every app
pnpm dev              # runs every app (Turborepo TUI; switch panes with arrow keys)
```

Or one app at a time:

```bash
pnpm dev:profile      # http://localhost:8765
pnpm dev:spidy        # http://localhost:8766
```

## Commands

From the repo root:

| Command | What it does |
| --- | --- |
| `pnpm dev` | every app's dev server |
| `pnpm build` | builds every app (cached by Turborepo) |
| `pnpm typecheck` | TypeScript, in apps that have it |
| `pnpm test` | tests, in apps that have them |
| `pnpm env:check` | fails if an env file git would commit holds a readable secret |
| `pnpm check` | env check + typecheck + tests + profile build + SEO check + spidy build: run before opening a PR |

One app: `pnpm --filter @amegh/<app> <script>`, or `cd apps/<app>` and `pnpm <script>`.
Add a dependency to one app: `pnpm --filter @amegh/<app> add <package>` (`-D` for dev).

## Working on a change

1. Work on `develop`. Pull requests into `develop` or `main` run CI (`ci.yml`): one job per app plus the repository rules.
2. Bump the `version` in `apps/<app>/package.json` for every app you changed (patch for fixes, minor for features, major for big changes). CI fails a pull request into `main` if an app's files changed and its version didn't.
3. Open a pull request from `develop` into `main`. Merging it releases and deploys each bumped app, and nothing else.

Full details: [docs/releasing.md](docs/releasing.md).

## Env files and secrets (dotenvx)

Env files are committed, and this repo is public. So a secret in `apps/<app>/.env` is encrypted with [dotenvx](https://dotenvx.com). `pnpm env:check` (part of `pnpm check` and CI) fails on a readable one, also one left in a comment. It is not a secret scanner: a secret written as ordinary text in a comment, or given a `VITE_` name, gets through.

These commands run inside the app's folder, so the key stays next to its `.env`:

```bash
pnpm --filter @amegh/<app> exec dotenvx set NAME value        # add or change a secret (encrypted)
pnpm --filter @amegh/<app> exec dotenvx get NAME              # read one
pnpm --filter @amegh/<app> exec dotenvx run -- your-command   # run with them in the environment
```

If dotenvx asks where to keep a new private key, choose Local, then File.

- **Private key:** `apps/<app>/.env.keys`. It is gitignored and exists only on this machine: back it up in a password manager. Without it the secrets cannot be read.
- **CI:** no key is needed now. Once a build uses an encrypted value, add the key as a GitHub secret named `DOTENV_PRIVATE_KEY` and run that build with `dotenvx run`.
- **`VITE_` values are public:** Vite prints them into the site. They stay as plain text, and a secret must never get a `VITE_` name.

## Deploy and Cloudflare

Deploys run from GitHub Actions with Wrangler, never from a laptop and not from Cloudflare Workers Builds. One-time setup (API token, secrets, turning off Workers Builds) and the free plan limits: [docs/cloudflare.md](docs/cloudflare.md).

## Adding an app

See [docs/adding-an-app.md](docs/adding-an-app.md).

## Repository rules

- Branches: `develop` and `main` only; only `develop` merges into `main`.
- Commits only by the amegh-ts account, no co-author or "generated with" lines (checked by local git hooks and CI).

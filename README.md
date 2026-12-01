# amegh.me

Monorepo for amegh.me: pnpm workspaces + Turborepo. Every app in `apps/` is its own Cloudflare Worker with its own version, release and deploy.

| App | Package | Worker | URL | Docs |
| --- | --- | --- | --- | --- |
| `apps/profile` | `@amegh/profile` | `misty-union-683c` | https://amegh.me | [apps/profile/README.md](apps/profile/README.md) |
| `apps/game` | `@amegh/game` | `amegh-lobby` | `amegh-lobby.<account>.workers.dev` (no custom domain yet) | [apps/game/README.md](apps/game/README.md) |

```
apps/
  profile/         portfolio: Vite + React + TypeScript, prerendered to static HTML
  game/            live multiplayer lobby: canvas game + Worker + Durable Object
scripts/           repo scripts: release-plan.mjs, check-versions.mjs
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
pnpm dev:game         # http://localhost:5174, demo mode with simulated visitors
pnpm --filter @amegh/game dev:worker   # real multiplayer on http://localhost:8787
```

## Commands

From the repo root:

| Command | What it does |
| --- | --- |
| `pnpm dev` | every app's dev server |
| `pnpm build` | builds every app (cached by Turborepo) |
| `pnpm typecheck` | TypeScript, in apps that have it |
| `pnpm test` | tests, in apps that have them |
| `pnpm check` | typecheck + tests + profile build + SEO check: run before opening a PR |

One app: `pnpm --filter @amegh/<app> <script>`, or `cd apps/<app>` and `pnpm <script>`.
Add a dependency to one app: `pnpm --filter @amegh/<app> add <package>` (`-D` for dev).

## Working on a change

1. Work on `develop`. Pull requests into `develop` or `main` run CI (`ci.yml`): one job per app plus the repository rules.
2. Bump the `version` in `apps/<app>/package.json` for every app you changed (patch for fixes, minor for features, major for big changes). CI fails a pull request into `main` if an app's files changed and its version didn't.
3. Open a pull request from `develop` into `main`. Merging it releases and deploys each bumped app, and nothing else.

Full details: [docs/releasing.md](docs/releasing.md).

## Deploy and Cloudflare

Deploys run from GitHub Actions with Wrangler, never from a laptop and not from Cloudflare Workers Builds. One-time setup (API token, secrets, turning off Workers Builds) and the free plan limits: [docs/cloudflare.md](docs/cloudflare.md).

## Adding an app

See [docs/adding-an-app.md](docs/adding-an-app.md).

## Repository rules

- Branches: `develop` and `main` only; only `develop` merges into `main`.
- Commits only by the amegh-ts account, no co-author or "generated with" lines (checked by local git hooks and CI).

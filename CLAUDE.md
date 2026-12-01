# amegh.me monorepo

pnpm workspaces + Turborepo. Apps in `apps/*`, each its own Cloudflare Worker with its own version and release. Read `README.md` and `docs/` first.

- Run commands with pnpm, never npm: `pnpm install`, `pnpm check` (before any PR), `pnpm --filter @amegh/<app> <script>`.
- Changing an app means bumping `version` in `apps/<app>/package.json` (CI enforces it on PRs into main). Releases are `<app>-v<version>` tags made by `.github/workflows/release.yml`.
- Never deploy from a laptop; deploys come from the release workflow.
- Profile (portfolio site) rules (SEO, performance, page checklist): `apps/profile/README.md`. Game (live lobby): `apps/game/README.md`.
- The game has no custom domain yet and is not linked from the profile. Don't add either unless asked.
- Branches `develop` and `main` only. Commits only by the amegh-ts account, no co-author or attribution lines (see `CLAUDE.local.md`).

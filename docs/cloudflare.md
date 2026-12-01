# Cloudflare

Both apps are Cloudflare Workers on one account. GitHub Actions deploys them with Wrangler (`.github/workflows/release.yml`).

## One-time setup

1. **API token**. Cloudflare dashboard -> My Profile -> API Tokens -> Create Token -> template **Edit Cloudflare Workers**. Scope it to your account and the `amegh.me` zone (the site's custom domains need zone access). Copy the token.
2. **GitHub**. Repo -> Settings -> Environments -> `production` (create it; restrict deployments to the `main` branch):
   - secret `CLOUDFLARE_API_TOKEN`: the token
   - variable `CLOUDFLARE_ACCOUNT_ID`: from the dashboard (Workers & Pages -> right sidebar)
3. **Turn off Workers Builds for the site**. Workers & Pages -> `misty-union-683c` -> Settings -> Build -> disconnect the Git repository. Otherwise every push to `main` deploys twice, from two places.
4. **Lobby secret**, once, after the lobby's first deploy:
   ```bash
   cd apps/game
   pnpm wrangler login
   pnpm wrangler secret put ADMIN_TOKEN   # any long random string; deletes guestbook notes
   ```

## Domains

| Worker | Domains |
| --- | --- |
| `misty-union-683c` (profile) | `amegh.me`, `www.amegh.me` (custom domains in `apps/profile/wrangler.jsonc`) |
| `amegh-lobby` (game) | `amegh-lobby.<account>.workers.dev` only, for now |

To give the lobby its own subdomain later, add `"routes": [{ "pattern": "lobby.amegh.me", "custom_domain": true }]` to `apps/game/wrangler.jsonc` and bump the game version. Deploying creates the DNS record and certificate.

## Free plan

Everything here runs on the Workers Free plan, with no card needed. The limits that matter (from [Cloudflare's pricing](https://developers.cloudflare.com/workers/platform/pricing/), check there for current numbers):

| Limit (per day, resets 00:00 UTC) | Free | What uses it |
| --- | --- | --- |
| Worker requests | 100,000 | site HTML pages that pass through `worker/index.ts`, lobby `/lobby/*` |
| Static asset requests | unlimited, free | lobby page, site CSS, fonts, images |
| Durable Object requests | 100,000 | lobby WebSocket connects and stats calls; each incoming WebSocket message counts as 1/20 of a request |
| Durable Object duration | 13,000 GB-s | the lobby room while anyone is connected (128 MB = 0.125 GB, so about 29 hours of uptime per day: more than 24) |
| SQLite storage | 5 GB | guestbook and leaderboard (a few KB) |

What that means for the lobby: a moving player sends up to 15 messages a second, so one hour of nonstop walking is about 2,700 requests. The daily allowance covers roughly 35 hours of constant movement across all players, far beyond what a portfolio lobby sees. The room only stays awake while someone is connected.

When a free limit runs out, Cloudflare returns errors until the daily reset. It never bills you. If the lobby ever gets busy, the Workers Paid plan ($5/month) raises every limit.

Other free features used: custom domains, `workers.dev` subdomain, Workers Logs (`observability`), and Wrangler deploys from GitHub Actions.

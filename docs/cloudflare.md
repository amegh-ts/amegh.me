# Cloudflare

The site is a Cloudflare Worker. GitHub Actions deploys them with Wrangler (`.github/workflows/release.yml`).

## One-time setup

1. **API token**. Cloudflare dashboard -> My Profile -> API Tokens -> Create Token -> template **Edit Cloudflare Workers**. Scope it to your account and the `amegh.me` zone (the site's custom domains need zone access). Copy the token.
2. **GitHub**. Repo -> Settings -> Environments -> `production` (create it; restrict deployments to the `main` and `develop` branches; `develop` deploys the Spidy preview):
   - secret `CLOUDFLARE_API_TOKEN`: the token
   - variable `CLOUDFLARE_ACCOUNT_ID`: from the dashboard (Workers & Pages -> right sidebar)
3. **Turn off Workers Builds for the site**. Workers & Pages -> `amegh-profile` -> Settings -> Build -> disconnect the Git repository. Otherwise every push to `main` deploys twice, from two places.

## Domains

| Worker | Domains |
| --- | --- |
| `amegh-profile` (profile) | `amegh.me`, `www.amegh.me` (custom domains in `apps/profile/wrangler.jsonc`) |
| `amegh-spidy` (spidy) | `spidy.amegh.me` (custom domain in `apps/spidy/wrangler.jsonc`) |
| `amegh-spidy-preview` (spidy on `develop`) | none, only its `workers.dev` address (`apps/spidy/wrangler.preview.jsonc`) |

## Free plan

Everything runs on the Workers Free plan, with no card needed. The site's HTML pages count against the 100,000 Worker requests per day; static assets are unlimited and free. Cloudflare returns errors until the daily reset when a limit runs out; it never bills you.

Other free features used: custom domains, `workers.dev` subdomain, Workers Logs (`observability`), and Wrangler deploys from GitHub Actions.

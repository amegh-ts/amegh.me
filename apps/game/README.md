# amegh.me game: Live Lobby (`apps/game`)

A real-time multiplayer lobby, deployed as its own Worker (`amegh-lobby`). No custom domain yet: it runs on `amegh-lobby.<account>.workers.dev` and is not linked from the site. Visitors pick a name and a look (outfit colour, skin, hair style and colour), walk around a large map of Kozhikode, Amegh's home city (6000 x 4000, eight districts), see everyone else who is there right now, chat, emote, race for coins and sign a guestbook. Each building is one of the projects and opens its case study on amegh.me.

One Worker does everything: it serves the game page (static assets from `dist/`) and runs the multiplayer server on `/lobby/*` (one Durable Object holds the whole room).

```
index.html               page shell
src/main.js              mounts the game; same-origin wss://<host>/lobby/ws in production
src/lobby/room-core.js   world layout + authoritative room logic (shared by client and Worker)
src/lobby/world-paint.js  paints the world in 512px tiles on demand (buildings, trees, water)
src/lobby/lobby-client.js canvas game client (no dependencies)
worker/index.js          Worker + Durable Object (the multiplayer server)
public/                  favicon, robots.txt, 404.html
test/core.test.mjs       room logic tests
scripts/build-demo.mjs   writes demo/lobby-demo.html, a standalone demo with simulated visitors
wrangler.jsonc           Worker config: Durable Object, vars, workers.dev only
```

## Run locally

```bash
pnpm dev           # http://localhost:5174, page only, demo mode with simulated visitors
pnpm dev:worker    # build + wrangler dev, real multiplayer on http://localhost:8787
pnpm test          # room logic tests
```

To run the Vite dev server against the local Worker: `VITE_LOBBY_WS_URL=ws://localhost:8787/lobby/ws pnpm dev` while `pnpm dev:worker` runs.

## Routes

```
GET    /                      the game page
GET    /lobby/ws              WebSocket upgrade (the game)
GET    /lobby/stats           { online } for a "N people in the lobby" badge
DELETE /lobby/guestbook/:id   remove a guestbook note (Authorization: Bearer ADMIN_TOKEN)
```

Same-origin requests are always allowed; other origins must be in `ALLOWED_ORIGINS` (`wrangler.jsonc`), so amegh.me can read `/lobby/stats`.

## Release and deploy

Bump `version` in `apps/game/package.json` and merge `develop` into `main`: `.github/workflows/release.yml` tests, builds, deploys and tags `game-v<version>`. See [docs/releasing.md](../../docs/releasing.md).

Once, after the first deploy, set the admin secret (any long random string, used to delete guestbook notes):

```bash
pnpm wrangler login
pnpm wrangler secret put ADMIN_TOKEN
```

To give it a subdomain later, add `"routes": [{ "pattern": "lobby.amegh.me", "custom_domain": true }]` to `wrangler.jsonc`. Durable Objects with SQLite storage work on the Workers free plan; limits in [docs/cloudflare.md](../../docs/cloudflare.md).

## Controls

WASD / arrows to move, or click / tap to walk there · **E** or **Enter** uses whatever you stand near · **Enter** (when nothing is near) or **T** to chat · **1–6** emotes · **+ / −** or the mouse wheel to zoom · **Esc** closes panels. The minimap is clickable and starts under fog: areas you walk near are revealed and remembered in your browser.

## The map

Eight districts: Mananchira Square (spawn), Work street, Eastern hills, Project lane, Paddy fields, SM Street, Beypore and Kozhikode Beach. Landmarks (Mananchira Tank, SM Street gateway, Thali Temple, Mishkal Mosque, the lighthouse, Kappad and the Beypore uru yard) open short fact panels; the facts are in `LANDMARK_INFO` in `src/lobby/lobby-client.js` and must stay limited to what sources state. Signposts mark the junctions. Each district has an auto-rickshaw stand: press **E** at one to ride to any other. The rickshaw drives you along the roads (the camera follows) and other players see you pass. The server checks that you are at a stand and enforces a cooldown while the ride lasts; routing is `routeBetween` in `src/lobby/room-core.js`.

## Editing content

- Project text, links and chips: `DEFAULT_INFO` and `DEFAULT_ABOUT` at the top of `src/lobby/lobby-client.js`.
- Map layout (buildings, roads, water, bridges, paddy, stalls, districts): `ZONES`, `PATHS`, `WATER`, `BRIDGES`, `PADDY`, `STALLS` and `DISTRICTS` in `src/lobby/room-core.js`. Collision is derived from these (through a spatial grid), so the server stays in sync. Trees are generated from a fixed seed and thinned per district by `TREE_DENSITY`.
- Avatar looks: `SKINS`, `HAIR_STYLES` and `HAIR_COLORS` in `src/lobby/room-core.js`; the character is drawn by `drawCharacter` in `src/lobby/lobby-client.js` (shared by the world and the join-screen preview).
- Scenery props (bushes, rocks, flower patches, reeds, lily pads, lamp posts, parasols) are scattered from a fixed seed in `getDecor()` in `src/lobby/world-paint.js`. They are decoration only, never solid. Light comes from the top left, so shadows fall to the bottom right.
- Building art: one drawing function per project in `src/lobby/world-paint.js` (`BUILDERS`).
- Adding a landmark: add a zone with `kind: 'landmark'` in `src/lobby/room-core.js` (`small: true` for a plain info plaque), a drawing function in `LANDMARKS` in `src/lobby/world-paint.js` and an entry in `LANDMARK_INFO`.
- Adding a project: add a zone with `kind: 'project'`, a builder in `BUILDERS` and a matching `DEFAULT_INFO` entry.

## Safety built in

- Position updates use an area of interest: you receive every move of players within about one screen and a once-a-second update for the rest (the minimap).
- Server checks every move (speed budget + collision), so teleport/speed hacks get snapped back.
- Coin pickups are verified by distance on the server.
- Rate limits: chat (0.7 s), emotes, guestbook (1 per minute), and a 60 messages/second flood kick.
- Names capped at 16 chars, chat at 140, notes at 80; control characters stripped; all text is HTML-escaped on render.
- Origin allow-list (`ALLOWED_ORIGINS`), max players (`MAX_PLAYERS`), 1 KB message cap.
- Delete a guestbook note:
  `curl -X DELETE https://<lobby host>/lobby/guestbook/<id> -H "Authorization: Bearer $ADMIN_TOKEN"`

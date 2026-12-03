# amegh.me game: Live Lobby (`apps/game`)

A real-time multiplayer lobby, deployed as its own Worker (`amegh-lobby`). No custom domain yet: it runs on `amegh-lobby.<account>.workers.dev` and is not linked from the site. Visitors pick a name and a look (outfit colour, skin, hair style and colour), walk around a large map of Kozhikode, Amegh's home city (6000 x 4000, nine districts), see everyone else who is there right now, chat, emote, race for coins and sign a guestbook. Each building is one of the projects and opens its case study on amegh.me.

One Worker does everything: it serves the game page (static assets from `dist/`) and runs the multiplayer server on `/lobby/*` (one Durable Object holds the whole room).

```
index.html
public/
  assets/
    audio/               sound files + attribution
    models/              3D models (.glb/.gltf) by domain (future)
    textures/            textures/images for 3D (future)
src/
  main.js                app entry; mounts lobby client
  game/
    core/                shared authoritative/domain logic (no DOM/Three)
      room-core.js
      blueprint.js
      lamps.js
      sky.js geo-world.js road-graph.js reach.js world.js (geo.json, layout.json)
    client/              browser client/HUD/input/network
      lobby-client.js
      admin-ui.js
    world/               Three.js renderer/modules only
      index.js           renderer bootstrap + frame loop
      terrain.js geo-stream.js water.js nature.js buildings.js characters.js vehicles.js events.js
      physics.js audio.js plan.js util.js CONTRACT.md
    assets/              asset manifest/loaders/catalog (future)
worker/                  Cloudflare Worker + Durable Object
scripts/                 dev/check scripts
test/                    node tests
migrations/              D1 migrations
```

## The 3D view

The game is drawn with three.js: a heightfield for the land, a wave shader for the sea, code-built buildings, people, vehicles and trees, and a Rapier physics layer for the football, cones and crates you can push. Everything is made in code, so there is nothing to download but the scripts; a loading screen shows while the world builds. Click or use WASD to move (keys follow the camera). Turn the camera with right-drag or shift-drag, the `[` and `]` keys, or the two arrow buttons on a touch screen; the wheel zooms. A lower-quality mode (smaller shadows, fewer leaves, no antialiasing) is used on phones and weaker machines, or with `?quality=low`. Browsers without WebGL see a message instead of the game. Test flags: `?time=21`, `?weather=rain`, `?event=pooram`, `?event=chase`, `?ghost`, `?work=dig|patch|leak`, `?collide`, `?debug`.

## Run locally

```bash
pnpm dev           # http://localhost:5174, page only, simulated visitors (no server)
pnpm dev:worker    # build + wrangler dev, real multiplayer on http://localhost:8787
pnpm test          # room logic, the map blueprint and the layered 3D plan
node scripts/plan3d.mjs   # the plan: landscape, roads, bridges, structures, vegetation, props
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

WASD / arrows to move, or click / tap to walk there · **E** or **Enter** uses whatever you stand near · **Enter** (when nothing is near) or **T** to chat · **1–6** emotes (or the smile button) · **+ / −** or the mouse wheel to zoom · **Esc** closes panels. The minimap is clickable and starts under fog: areas you walk near are revealed and remembered in your browser.

## The map

Oriented like the real city: the Arabian Sea is to the west, Beypore is south, and the Western Ghats rise to the east. Distances are compressed, but the order of places is right: Kozhikode Beach and the lighthouse are west of Mananchira Square, Kuttichira and the Mishkal Mosque are south of it, Thali Temple is south-east, and the Korapuzha, the Kallai and the Chaliyar (at Beypore) run west into the sea under bridges.

Nine districts: Project lane, Korapuzha paddy fields, Kozhikode Beach, Mananchira Square (spawn), SM Street, Work street, Kuttichira, Beypore and the Western Ghats. Landmarks open short fact panels; the facts are in `LANDMARK_INFO` in `src/game/client/lobby-client.js` and must stay limited to what sources state.

Elevation: `elevation(x, y)` in `src/game/core/room-core.js` is 0 at the coast, rises gently inland (about 1 m at the coast to 15 m in the city in real life) and climbs into the Ghats in the east. The painter draws contours and hillshade from it, you walk slower uphill, and peaks above `PEAK` are not walkable. The minimap is coloured by elevation.

There are six auto-rickshaw stands, one in each of Elathur, Beypore, Kozhikode Beach, Mananchira, SM Street and Cyberpark, at least 1 km apart (`standSpots` in `scripts/build-layout.mjs`). Press **E** at one to ride to any other. The rickshaw drives you along the roads (the camera follows) and other players see you pass. The server checks that you are at a stand and enforces a cooldown while the ride lasts; routing is `routeBetween` in `src/game/core/room-core.js`.

## Time of day and weather

Light follows Kerala time (IST). Mornings are warm, noon is bright, evenings turn orange and nights are dark with lamps, doors and the lighthouse lit. The server asks Open-Meteo (free, no key) for the current weather in Kozhikode at most every 10 minutes while someone is in the lobby, sends only the city's coordinates, and shares the result with everyone: clear, cloudy, rain (three intensities), thunderstorm or fog. If the service is down the last weather is kept. Add `?time=21.5` and `?weather=rain&intensity=3` to the page URL to force a look while testing.

## Roads, rivers and the map

- **The map is real.** Coast, rivers and roads come from OpenStreetMap (© OpenStreetMap contributors, ODbL), projected at 1.5 m per game px, so the world is about 23,000 x 23,600 px (35 km). `scripts/build-geo.mjs` fetches and simplifies the data into `src/game/core/geo.json` (anchor places in `scripts/anchors.json`); `scripts/build-layout.mjs` then places every building, stand and stall at its real latitude and longitude, moved to the nearest free spot, into `src/game/core/layout.json` so the Worker does no placement search. Re-run both only when the places change.
- **Streaming:** the ground is cut into 600 px chunks (`src/game/world/geo-stream.js`). Chunks near the camera are built one per frame, far ones are dropped, and the sea beyond is one plane. Trees are a pure function of the map square (`treesNear` in `src/game/core/world.js`), used by both collision and drawing, so server and client agree.
- **Roads** are the real OSM roads. Only motorway, trunk, primary and secondary roads block building placement. A road over water rides a walkable deck. The bus route, chase and auto rides follow a road graph (`src/game/core/road-graph.js`).
- **Full map:** press **M** or click the minimap. It shows the terrain, roads, rivers, labelled places, bus stops, auto stands, the buses and people. Click a place to walk there.

## Saved progress (no password)

Your coins and look are remembered next time. The browser keeps a random device ID (`amegh-lobby-device` in local storage); the Worker stores only a salted SHA-256 of it, with your name, look, gear and coins, in the same Durable Object storage as the guestbook (`p:<hash>`). There is no account and nothing that identifies a person. Opening the lobby in a second tab replaces the first. "Forget this device" (in the scoreboard) deletes the record. Clearing the browser's site data, or using another browser, starts a new player. A true browser fingerprint was deliberately not used: it is unreliable (it changes with updates), collides between identical devices, can be spoofed and is a privacy problem.

## Town life

- **Pooram at Thali Temple:** every 15 minutes, for 5 minutes, two teams of caparisoned elephants with gold nettipattam headdresses face each other across the temple ground, with a melam of horns and chenda drummers between them and flag bearers at the corners, under bunting. Every 20 seconds the riders raise their umbrellas together and swap colours (kudamattam); in between they wave fans. The elephants walk in a four-beat gait and, standing, flap their ears, sway and raise the trunk. It is our own Thali-style take, inspired by the Thrissur Pooram.
- **Weather and the pooram:** the pooram is only held in fair weather and daylight. If it rains or gets dark the elephants walk out and it is called off until the next one.
- **PWD road works:** every few minutes a crew turns up at a random spot on the bus route and digs, patches potholes or fixes a burst water pipe (a Kerala Water Authority job with a spraying leak) for 30-70 seconds, with barricades, cones, a board and sometimes a JCB. Buses wait short of the barricade until the crew has gone; the delay comes out of the long layover at the end of the line, so the timetable is back on the next trip. Auto-rickshaws take their own way and are not held up.
- **Church and churchyard:** a church with a bell tower and a walled churchyard east of the highway at the south end. The churchyard has drifting mist and candles, and now and then, mostly at night and in fog or rain, a ghost rises from a grave. It is game folklore, not history. `?ghost` forces night-time odds.
- **ATM robbery chase:** every 5 minutes an alarm sounds at the Finance App ATM and a thief on a bicycle pedals down the roads with two police jeeps behind him, lights flashing. Get close and press **E** to catch him for 10 coins; the server checks the distance and pays only the first catcher. If nobody does, the police catch him at the plaza. `?event=chase` shows it on a loop.
- **Kids' football** on the beach sand (no sign, just the game: two teams and a ball), and **T nd T**, a red-fronted shawaya restaurant on Mavoor Road (our own drawing, not a copy of any logo).
- Info boards (Kozhikode food) only state facts from sources.

## Player data (Cloudflare D1)

Profiles (name, look, coins, wallet, boosts) are stored per device, under a salted hash of the browser's random device id. With a D1 database bound as `DB` they go to D1; without it they stay in the Durable Object's own storage, so nothing breaks before it exists. To turn it on:

```bash
pnpm wrangler d1 create amegh-lobby
# add the "d1_databases" block shown in wrangler.jsonc, with the database_id the command prints
pnpm wrangler d1 migrations apply amegh-lobby --remote
```

Profiles saved before D1 was bound are read from the old storage and copied across the first time each device returns. If D1 is unreachable the Worker falls back to the Durable Object storage rather than failing the join.

## Environment and secrets (dotenvx)

Secrets live in `apps/game/.env`, encrypted with [dotenvx](https://dotenvx.com), so the file is safe to commit. The private key is in `apps/game/.env.keys`, which is gitignored: keep a copy in your password manager, and give CI the same value as a `DOTENV_PRIVATE_KEY` secret if it ever needs to decrypt.

```bash
pnpm --filter @amegh/game env:get          # print the admin token
pnpm --filter @amegh/game secrets:push     # send it to the deployed Worker as GAME_ADMIN_TOKEN
pnpm --filter @amegh/game dev:worker       # local Worker with the token set
pnpm --filter @amegh/game exec dotenvx set NAME value   # add or change a value (re-encrypts)
```

## Shops and boosts

Coins are for spending. Each coin you pick up goes into your wallet (the number in the corner) and into your all-time score (what the scoreboard ranks), and shops only take from the wallet. Walk up to Sulaimani Kada, T nd T, the food street or any market stall and press **E** for a menu. Everything is something to eat or wear and gives a short boost:

- **Quick feet:** walk 35% faster
- **Coin magnet:** grab coins from further away
- **Double coins:** every coin counts twice

The Worker checks every purchase (you must be at the shop, and you must be able to pay), and the wallet and running boosts are saved with your device. Bus stops can now be used from a few steps away while a bus is standing there.

## Night, rain gear and the bus

- **Night:** the sky, sun and moon follow Kerala time; after dark the world gets moonlight, glowing windows, lamp posts that light the ground near you, stars and fireflies; rain and storms switch the fireflies off (`src/game/world/nature.js`, `buildings.js`).
- **Rain gear:** press **U** for an umbrella or **R** for a raincoat (or use the buttons above the emotes); press again to put it away. In rain without gear a character looks soaked and hunched. Your choice is saved and everyone sees it. The server only stores and shares the number (0 none, 1 umbrella, 2 raincoat).
- **Vehicles follow the road:** buses, autos and the chase jeep turn with the road they are on (`src/game/world/vehicles.js`, `events.js`).
- **Bus:** two city buses run back and forth along Beach Road, Mananchira Square, SM Street, the highway and Work street, pausing at each of the six stops. Their position is a pure function of the clock (`busState` in `src/game/core/room-core.js`), so the server and every browser agree without sending positions. At a stop, press **E** to see arrival times; when a bus is waiting you can board and ride to any stop ahead of it. The server checks that a bus is really at your stop and works out the arrival time.

## The blueprint

`src/game/core/blueprint.js` lists every placed object as a box that matches what is drawn (a building with its sign and garden, a direction board with its post, a bus stop with its sign, trees with their tall crowns, lamps) and finds anything that overlaps or sits on a road. `pnpm test` fails if anything overlaps. To see it:

```bash
node scripts/blueprint.mjs     # lists every overlap
```

or add `?collide` to the page URL to draw the game's collision boxes in red over the 3D world, to find walls that have no picture. When you move or add something, update its entry in `ZONE_REACH` or `signBox` in `src/game/core/room-core.js` if its size changes, then run `pnpm test` and `node scripts/plan3d.mjs`.

## Editing content

- Project text, links and chips: `DEFAULT_INFO` and `DEFAULT_ABOUT` at the top of `src/game/client/lobby-client.js`.
- Map layout: real geography in `src/game/core/geo.json` (`createGeoWorld` in `geo-world.js`), places in `layout.json`; `ZONES`, `STALLS`, `DISTRICTS` and the rest are assembled in `src/game/core/world.js` and re-exported by `room-core.js`. Collision is derived from these, so the server stays in sync.
- Avatar looks: `SKINS`, `HAIR_STYLES` and `HAIR_COLORS` in `src/game/core/room-core.js`; the 3D character is `makeHuman` in `src/game/world/characters.js`; `drawCharacter` in `src/game/client/lobby-client.js` draws the join-screen preview.
- Trees and the sky: `src/game/world/nature.js` (palms, mangoes and bananas are built from code and instanced). Trees are drawn for a window around the camera. Ground, sea and roads: `src/game/world/terrain.js` and `geo-stream.js`.
- 3D/audio assets: runtime files in `public/assets/{models,textures,audio}`; credits in `public/assets/CREDITS.md`; loader/catalog code in `src/game/assets/`.
- Building art: one function per place in `src/game/world/buildings.js`; vehicles in `vehicles.js`; the pooram, chase, ghosts and road works in `events.js`.
- Adding a landmark: add a zone with `kind: 'landmark'` in `src/game/core/room-core.js`, a builder for it in `src/game/world/buildings.js` and an entry in `LANDMARK_INFO` in `lobby-client.js`.
- Adding a project: add a zone with `kind: 'project'`, a builder in `buildings.js` and a matching `DEFAULT_INFO` entry.

## Safety built in

- Position updates use an area of interest: you receive every move of players within about one screen and a once-a-second update for the rest (the minimap).
- Server checks every move (speed budget + collision), so teleport/speed hacks get snapped back.
- Coin pickups are verified by distance on the server.
- Rate limits: chat (0.7 s), emotes, guestbook (1 per minute), and a 60 messages/second flood kick.
- Names capped at 16 chars, chat at 140, notes at 80; control characters stripped; all text is HTML-escaped on render.
- Origin allow-list (`ALLOWED_ORIGINS`), max players (`MAX_PLAYERS`), 1 KB message cap.
- Delete a guestbook note:
  `curl -X DELETE https://<lobby host>/lobby/guestbook/<id> -H "Authorization: Bearer $ADMIN_TOKEN"`

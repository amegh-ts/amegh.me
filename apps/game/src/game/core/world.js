// world.js: the real Kozhikode as the game's world: the ground, the sea, the rivers and roads (from OpenStreetMap, see geo.json), every
// place the game has (from layout.json, placed beside the real roads by scripts/build-layout.mjs), the trees, and what you can walk on.
// Shared by the browser and the Worker, so the two always agree about where things are.
import geoRaw from './geo.json' with { type: 'json' };
import layout from './layout.json' with { type: 'json' };
import { createGeoWorld } from './geo-world.js';
import { createRoadGraph } from './road-graph.js';
import { ZONE_REACH, zoneBox, solidsOf } from './reach.js';
import { carveRects } from './clear-land.js';

const geo = carveRects(geoRaw, layout.carve); // places stand on cleared land: small lanes through them are cut (see clear-land.js)
export const GEO = createGeoWorld(geo);
export const ROAD_GRAPH = createRoadGraph(geo);
const G = GEO;

export const WORLD = { w: G.W, h: G.H };
export const SPAWN = layout.spawn;
export const PLAZA_R = layout.plazaR;
export const VIEWPOINT = layout.viewpoint;
export const PLAYER_R = 16;
export const PEAK = 0.82;
export const elevation = G.elevation, coastX = G.coastX, sandWidth = G.sandWidth, onSand = G.onSand;

export const hash01 = (n, k) => { let h = (Math.imul(n | 0, 0x9e3779b1) ^ Math.imul(k | 0, 0x85ebca6b)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297a2d39) >>> 0; h ^= h >>> 15; return (h >>> 0) / 4294967296; };

// ---- named areas: the real localities, each point belonging to the nearest one ----
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const DISTRICTS = geo.places.map((p) => ({ id: slug(p.name), name: p.name, blurb: 'A locality of Kozhikode', x: p.pos[0], y: p.pos[1] }));
export function districtAt(x, y) {
  let best = null, bd = 6000 * 6000;
  for (const d of DISTRICTS) { const q = (d.x - x) ** 2 + (d.y - y) ** 2; if (q < bd) { bd = q; best = d; } }
  return best;
}

// ---- roads ----
export const ROADS = geo.roads.map((r, i) => ({ id: 'r' + i, name: r.name, cls: r.cls, pts: r.pts }));
export const PATHS = geo.roads.flatMap((r) => r.pts.slice(1).map((p, i) => [r.pts[i][0], r.pts[i][1], p[0], p[1]]));
export const BUS_ROUTE = layout.busRoute;
export const BUS_STOPS_DEF = layout.busStops;
export const roadAt = G.roadAt;

// ---- the places ----
export const ZONES = [...layout.zones, ...layout.stands];
export const STANDS = layout.stands;
export const ZONE_RADIUS = 70;
export const TRAVEL_COOLDOWN = 2500;
export const WATER = layout.water;
export const TEMPLE_GROUND = layout.templeGround;
export const PITCH = layout.pitch;
export const GRAVEYARD = layout.graveyard;
export const STALLS = layout.stalls;
export const ATM = layout.atm;
export const CHASE_ROAD = layout.chaseRoad;
export const ARCHES = [], SIGNS = [], BOATS = [], PADDY = [], BRIDGES = [];
export const GRAVES = (() => {
  const out = [], gx = GRAVEYARD.x + GRAVEYARD.w / 2;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) {
    const x = GRAVEYARD.x + 34 + c * 41 + (hash01(r * 8 + c, 1) - 0.5) * 8, y = GRAVEYARD.y + 44 + r * 33 + (hash01(r * 8 + c, 2) - 0.5) * 6;
    if (Math.abs(x - gx) < 26) continue;
    out.push({ x: Math.round(x), y: Math.round(y), kind: Math.floor(hash01(r * 8 + c, 3) * 3), lean: (hash01(r * 8 + c, 4) - 0.5) * 0.14 });
  }
  return out;
})();

export { ZONE_REACH, zoneBox };
export const signBox = () => ({ x: 0, y: 0, w: 0, h: 0 });

// ---- solids: the places, the stalls and the stone edges of the tanks, in a grid for fast lookups ----
const nearRect = (x, y, r, m) => x > r.x - m && x < r.x + r.w + m && y > r.y - m && y < r.y + r.h + m;
// every solid belongs to the object it came from (owner), so collision is never a separate map that can drift from the thing it stands for
export const SOLIDS = [...ZONES.flatMap((z) => solidsOf(z).map((r) => ({ ...r, big: true, owner: z.id }))), ...STALLS.flatMap((st) => solidsOf(st).map((r) => ({ ...r, big: true, owner: 'stall-' + st.i })))];
const WATER_SOLID = WATER.map((w) => ({ x: w.x + 12, y: w.y + 12, w: w.w - 24, h: w.h - 24 }));
const CELL = 300, GRID = new Map();
for (const s of SOLIDS) for (let cx = Math.floor(s.x / CELL); cx <= Math.floor((s.x + s.w) / CELL); cx++) for (let cy = Math.floor(s.y / CELL); cy <= Math.floor((s.y + s.h) / CELL); cy++) { const k = cx + cy * 100000; (GRID.get(k) || GRID.set(k, []).get(k)).push(s); }
const overlaps = (x, y, r, s) => x + r > s.x && x - r < s.x + s.w && y + r > s.y && y - r < s.y + s.h;

// ---- trees: a fixed pattern over the whole map, worked out the same everywhere, one square at a time ----
const TC = 110; // a tree square is 110 px wide; each holds at most one tree
const TREE_FOOT = { palm: [18, 14], banana: [16, 12], mango: [22, 16] };
const KEEP_CLEAR = [...ZONES.map(zoneBox), TEMPLE_GROUND, PITCH, GRAVEYARD, ...STALLS, ...WATER];
const plazaDist = (x, y) => Math.hypot(x - SPAWN.x, y - SPAWN.y);
const treeCache = new Map();
export function treeIn(cx, cy) {
  const key = cx + cy * 100003; if (treeCache.has(key)) return treeCache.get(key);
  let t = null;
  const x = (cx + 0.15 + hash01(cx, cy * 7 + 1) * 0.7) * TC, y = (cy + 0.15 + hash01(cx, cy * 7 + 2) * 0.7) * TC;
  if (x > 40 && y > 40 && x < G.W - 40 && y < G.H - 40) {
    const e = G.landH(x, y), dens = e > 8 ? 0.55 : G.seaDist(x, y) < 900 ? 0.2 : 0.3;
    if (hash01(cx, cy * 7 + 3) < dens && G.waterDist(x, y) > 50 && e < 26 && plazaDist(x, y) > PLAZA_R + 70) {
      const rd = G.roadIndex.nearest(x, y, 80);
      if ((!rd || rd.d > rd.data.w / 2 + 36) && !KEEP_CLEAR.some((b) => nearRect(x, y, b, 70)) && !(G.seaDist(x, y) < 0)) {
        const r = hash01(cx, cy * 7 + 4), near = G.seaDist(x, y) < 900;
        t = { x: Math.round(x), y: Math.round(y), kind: near ? (r < 0.85 ? 'palm' : 'banana') : e > 8 ? (r < 0.7 ? 'mango' : 'banana') : r < 0.4 ? 'mango' : r < 0.65 ? 'banana' : 'palm', v: Math.floor(hash01(cx, cy * 7 + 5) * 4) };
      }
    }
  }
  if (treeCache.size > 40000) treeCache.clear();
  treeCache.set(key, t); return t;
}
// the trees in the squares touching a box
export function treesNear(x0, y0, x1, y1) {
  const out = []; for (let cx = Math.floor(x0 / TC); cx <= Math.floor(x1 / TC); cx++) for (let cy = Math.floor(y0 / TC); cy <= Math.floor(y1 / TC); cy++) { const t = treeIn(cx, cy); if (t) out.push(t); }
  return out;
}
export const TREES = []; // kept so older code that lists every tree still loads: the map is too big to list; use treesNear

// ---- what you can walk on ----
export function blocked(x, y, r = PLAYER_R) {
  if (x < r + 10 || y < r + 10 || x > G.W - r - 10 || y > G.H - r - 10) return true;
  if (G.elevation(x, y) > PEAK) return true;
  for (const w of WATER_SOLID) if (overlaps(x, y, r, w)) return true;
  // the sea and the rivers: you may stand on a bridge (a road over water)
  if (G.seaDist(x, y) < r - 12) return true;
  if (G.riverDist(x, y) < r - 12 && !G.roadAt(x, y)) return true;
  const g = GRID.get(Math.floor(x / CELL) + Math.floor(y / CELL) * 100000); if (g) for (const s of g) if (overlaps(x, y, r, s)) return true;
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
    const gg = GRID.get(Math.floor(x / CELL) + dx + (Math.floor(y / CELL) + dy) * 100000); if (gg && (dx || dy)) for (const s of gg) if (overlaps(x, y, r, s)) return true;
  }
  for (const t of treesNear(x - 40, y - 40, x + 40, y + 40)) { const [w, h] = TREE_FOOT[t.kind]; if (overlaps(x, y, r, { x: t.x - w / 2, y: t.y - h / 2, w, h })) return true; }
  return false;
}
export function moveWithCollision(x, y, dx, dy, r = PLAYER_R) {
  let nx = x + dx; if (blocked(nx, y, r)) nx = x;
  let ny = y + dy; if (blocked(nx, ny, r)) ny = y;
  return [nx, ny];
}
// A free spot near the plaza, or within `around.r` of `around.x/y` when given.
export function randomWalkable(rng = Math.random, margin = 30, around = null) {
  for (let i = 0; i < 80; i++) {
    const x = around ? around.x + (rng() * 2 - 1) * around.r : SPAWN.x + (rng() * 2 - 1) * 4000;
    const y = around ? around.y + (rng() * 2 - 1) * around.r : SPAWN.y + (rng() * 2 - 1) * 4000;
    if (!blocked(x, y, margin)) return [x, y];
  }
  return around ? randomWalkable(rng, margin) : [SPAWN.x, SPAWN.y];
}
// signed distance to the nearest water (negative inside): sea, rivers and the stone pools
export function waterDist(x, y) {
  let d = G.waterDist(x, y);
  for (const w of WATER) { const dx = Math.max(w.x - x, 0, x - (w.x + w.w)), dy = Math.max(w.y - y, 0, y - (w.y + w.h)); d = Math.min(d, Math.hypot(dx, dy) - (dx === 0 && dy === 0 ? 1 : 0)); }
  return d;
}
// polyline along real roads from a to b: straight onto the nearest road, along the roads, straight off again
export function roadRoute(a, b) {
  const r = ROAD_GRAPH.route(a[0], a[1], b[0], b[1]) || [];
  const out = [[a[0], a[1]]]; for (const p of r) { const q = out.at(-1); if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 1) out.push(p); } out.push([b[0], b[1]]); return out;
}

// ---- level ground under everything built, so buildings sit flat on hills (see setPads in geo-world.js) ----
G.setBasins(WATER);
G.setPads([...ZONES.map(zoneBox), ...STALLS, TEMPLE_GROUND, PITCH, GRAVEYARD, ...WATER.map((w) => ({ x: w.x - 22, y: w.y - 22, w: w.w + 44, h: w.h + 44 })), { x: SPAWN.x - PLAZA_R, y: SPAWN.y - PLAZA_R, w: PLAZA_R * 2, h: PLAZA_R * 2 }]);

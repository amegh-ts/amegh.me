// room-core.js
// Shared between the browser client and the Cloudflare Durable Object.
// Holds the world layout (so client prediction and server checks agree)
// and the authoritative room logic (players, chat, coins, guestbook, scores).

export const WORLD = { w: 6000, h: 4000 };
export const SPAWN = { x: 3000, y: 1900 };
export const PLAYER_R = 16;
export const COIN_R = 11;
export const SPEED = 230; // px per second
export const MAX_COINS = 40;
export const COLORS = ['#f97316', '#22c55e', '#3b82f6', '#e11d48', '#a855f7', '#eab308', '#14b8a6', '#f1f5f9'];
// Avatar looks: skin tone, hair style and hair colour are picked by index.
export const SKINS = ['#f2d1b3', '#e0ac85', '#c68642', '#a16a3f', '#7a4a2a', '#5a3720'];
export const HAIR_STYLES = ['short', 'long', 'bun', 'curly', 'cap'];
export const HAIR_COLORS = ['#1b1512', '#3b2416', '#6b3f1f', '#a8571f', '#8a8a8a', '#c9a227'];
export const EMOTES = ['👋', '😂', '🔥', '❤️', '👏', '🤯'];
// Area of interest: players further than this (half width / half height) get position updates once a second.
export const AOI = { x: 2000, y: 1300 };

// Named areas. The first one that contains a point wins.
export const DISTRICTS = [
  { id: 'square', name: 'Mananchira Square', blurb: 'The tank, the temple and the mosque', x: 2300, y: 1400, w: 1400, h: 1300 },
  { id: 'work', name: 'Work street', blurb: 'Where Amegh works and has worked', x: 0, y: 0, w: 2300, h: 1400 },
  { id: 'tea', name: 'Eastern hills', blurb: 'Quiet rows and a view over the city', x: 2300, y: 0, w: 1400, h: 1400 },
  { id: 'projects', name: 'Project lane', blurb: 'Things built after hours', x: 3700, y: 0, w: 2300, h: 1400 },
  { id: 'paddy', name: 'Paddy fields', blurb: 'Green plots on both sides of the road', x: 0, y: 1400, w: 2300, h: 1300 },
  { id: 'market', name: 'SM Street', blurb: 'Halwa, bakeries and cloth shops', x: 3700, y: 1400, w: 2300, h: 1300 },
  { id: 'backwaters', name: 'Beypore', blurb: 'The port, the uru yard and a long bridge', x: 0, y: 2700, w: 3000, h: 1300 },
  { id: 'beach', name: 'Kozhikode Beach', blurb: 'Lighthouse, old piers and sunsets', x: 3000, y: 2700, w: 3000, h: 1300 },
];

const project = (id, label, accent, x, y) => ({ id, kind: 'project', label, accent, x, y, w: 340, h: 220, door: [x + 170, y + 250] });
// Auto-rickshaw stand: x/y is the centre of the rickshaw, the door is just below it.
const stand = (district, x, y) => ({
  id: 'stand-' + district, kind: 'stand', district, label: DISTRICTS.find((d) => d.id === district).name,
  accent: '#facc15', x: x - 36, y: y - 22, w: 72, h: 44, door: [x, y + 58],
});

// Interactive places. x/y/w/h is the solid footprint, door is where you stand to interact.
export const ZONES = [
  project('oppam', 'Oppam', '#8b5cf6', 700, 500),
  project('club-travalet', 'Club Travalet', '#0ea5e9', 1600, 500),
  project('finance-app', 'Finance App', '#22c55e', 4000, 500),
  project('unitide', 'UniTide', '#f59e0b', 4900, 500),
  { id: 'guestbook', kind: 'guestbook', label: 'Guestbook', accent: '#e11d48', x: 2400, y: 1560, w: 480, h: 74, door: [2640, 1680] },
  { id: 'chai', kind: 'about', label: 'Sulaimani Kada', accent: '#f97316', x: 3420, y: 1720, w: 140, h: 80, door: [3490, 1840] },
  { id: 'scores', kind: 'leaderboard', label: 'Scoreboard', accent: '#eab308', x: 2480, y: 2040, w: 120, h: 80, door: [2540, 2160] },
  // Kozhikode landmarks. Small boards are info plaques; the others are buildings you can read about.
  { id: 'mananchira', kind: 'landmark', small: true, label: 'Mananchira Tank', accent: '#0ea5e9', x: 3170, y: 1672, w: 70, h: 34, door: [3205, 1734] },
  { id: 'smstreet', kind: 'landmark', small: true, label: 'SM Street', accent: '#f59e0b', x: 3770, y: 1952, w: 70, h: 34, door: [3805, 2014] },
  { id: 'thali', kind: 'landmark', label: 'Thali Temple', accent: '#d97706', x: 3360, y: 2200, w: 300, h: 200, door: [3510, 2440] },
  { id: 'mishkal', kind: 'landmark', label: 'Mishkal Mosque', accent: '#0f766e', x: 2330, y: 2300, w: 300, h: 150, door: [2480, 2486] },
  { id: 'lighthouse', kind: 'landmark', label: 'Lighthouse', accent: '#ef4444', x: 5520, y: 3080, w: 110, h: 110, door: [5575, 3232] },
  { id: 'kappad', kind: 'landmark', label: 'Kappad', accent: '#a8a29e', x: 3320, y: 3290, w: 100, h: 80, door: [3370, 3404] },
  { id: 'beypore', kind: 'landmark', label: 'Beypore Uru Yard', accent: '#b45309', x: 200, y: 3200, w: 240, h: 160, door: [320, 3424] },
  stand('square', 3260, 2010),
  stand('work', 1320, 960),
  stand('tea', 3140, 960),
  stand('projects', 4600, 960),
  stand('paddy', 1100, 2010),
  stand('market', 5500, 2010),
  stand('backwaters', 1760, 2830),
  stand('beach', 4700, 3330),
];
export const STANDS = ZONES.filter((z) => z.kind === 'stand');
export const ZONE_RADIUS = 70;
export const TRAVEL_COOLDOWN = 2500;

export const PLAZA_R = 170;
export const VIEWPOINT = { x: 3000, y: 300, r: 110 };

// Water is solid except where a bridge or pier crosses it.
export const WATER = [
  { id: 'lake', x: 500, y: 2950, w: 2200, h: 750, r: 110 },
  { id: 'sea', x: 3100, y: 3650, w: 3000, h: 500, r: 200 },
  { id: 'tank', x: 3150, y: 1420, w: 400, h: 220, r: 60 }, // Mananchira Tank
  { id: 'mishkal', x: 2400, y: 2520, w: 160, h: 100, r: 14 }, // the square tank at Mishkal Mosque
];
export const NATURAL_WATER = ['lake', 'sea'];
// SM Street gateway: two pillars either side of the east-west road.
export const ARCHES = [{ x: 3740, y: 1900 }];
export const BRIDGES = [
  { x: 1570, y: 2900, w: 60, h: 860 },
  { x: 4470, y: 3600, w: 60, h: 300 },
];
export const SAND = { x: 2950, y: 3230, w: 3150, h: 900, r: 220 };

// Road segments [x1, y1, x2, y2]
export const PATHS = [
  [870, 850, 5070, 850], // north road
  [870, 740, 870, 850], [1770, 740, 1770, 850], [4170, 740, 4170, 850], [5070, 740, 5070, 850],
  [3000, 300, 3000, 2750], // main north-south road
  [400, 1900, 5700, 1900], // east-west road
  [130, 2750, 5400, 2750], // south road
  [130, 2750, 130, 3424], [130, 3424, 320, 3424], // road to the Beypore uru yard
  [1600, 2750, 1600, 3880], // bridge over the lake
  [4500, 2750, 4500, 3900], // pier
];

// Paddy plots (walkable, no trees).
export const PADDY = (() => {
  const out = [];
  for (const y of [1460, 1660, 2090, 2290, 2490]) {
    for (let i = 0; i < 7; i++) out.push({ x: 160 + i * 300, y, w: 250, h: 170 });
  }
  return out;
})();

// Market stalls (solid), two rows along the east road.
export const STALLS = (() => {
  const out = [];
  for (let i = 0; i < 8; i++) {
    out.push({ x: 3900 + i * 180, y: 1740, w: 110, h: 60, i });
    out.push({ x: 3900 + i * 180, y: 2000, w: 110, h: 60, i: i + 8 });
  }
  return out;
})();

// Decoration only (not solid).
export const BOATS = [{ x: 3560, y: 3470, a: -0.25 }, { x: 5160, y: 3520, a: 0.18 }, { x: 5700, y: 3430, a: -0.1 }];
export const SIGNS = [
  { x: 3080, y: 780, lines: ['↑ Viewpoint', '← Work street', '→ Project lane'] },
  { x: 3110, y: 1800, lines: ['↑ Tea hills', '← Paddy fields', '→ Market'] },
  { x: 3080, y: 2690, lines: ['← Backwaters', '→ Beach', '↑ Town square'] },
];

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function distToSeg(px, py, [x1, y1, x2, y2]) {
  const dx = x2 - x1, dy = y2 - y1;
  const l = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function nearRect(x, y, r, m) {
  return x > r.x - m && x < r.x + r.w + m && y > r.y - m && y < r.y + r.h + m;
}

export function districtAt(x, y) {
  return DISTRICTS.find((d) => x >= d.x && x < d.x + d.w && y >= d.y && y < d.y + d.h) || null;
}

// Trees, generated the same way on client and server. Kind depends on the district.
const TREE_DENSITY = { square: 0.2, work: 0.6, tea: 0.05, projects: 0.6, paddy: 0.22, market: 0.45, backwaters: 1, beach: 0.18 };
const TREE_FOOT = { palm: [18, 14], banana: [16, 12], mango: [22, 16] };
export const TREES = (() => {
  const rng = mulberry32(20261201);
  const out = [];
  const cells = new Map();
  const C = 100;
  const tooClose = (x, y) => {
    const cx = Math.floor(x / C), cy = Math.floor(y / C);
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cy - 1; j <= cy + 1; j++) {
      for (const t of cells.get(i + ',' + j) || []) if (Math.hypot(t.x - x, t.y - y) < 95) return true;
    }
    return false;
  };
  for (let i = 0; i < 30000 && out.length < 480; i++) {
    const x = 50 + rng() * (WORLD.w - 100);
    const y = 90 + rng() * (WORLD.h - 130);
    const roll = rng(), kindRoll = rng(), v = Math.floor(rng() * 4);
    const d = districtAt(x, y)?.id;
    if (roll > (TREE_DENSITY[d] ?? 0.4)) continue;
    if (PATHS.some((s) => distToSeg(x, y, s) < 70)) continue;
    if (ZONES.some((z) => nearRect(x, y, z, 70))) continue;
    if (WATER.some((w) => nearRect(x, y, w, 30))) continue;
    if (BRIDGES.some((b) => nearRect(x, y, b, 40))) continue;
    if (STALLS.some((s) => nearRect(x, y, s, 50))) continue;
    if (PADDY.some((p) => nearRect(x, y, p, 12))) continue;
    if (SIGNS.some((s) => Math.hypot(s.x - x, s.y - y) < 80)) continue;
    if (ARCHES.some((r) => Math.hypot(r.x - x, r.y - y) < 120)) continue;
    if (Math.hypot(x - SPAWN.x, y - SPAWN.y) < PLAZA_R + 70) continue;
    if (Math.hypot(x - VIEWPOINT.x, y - VIEWPOINT.y) < VIEWPOINT.r + 50) continue;
    if (tooClose(x, y)) continue;
    let kind;
    if (d === 'backwaters' || d === 'beach' || d === 'paddy') kind = kindRoll < 0.85 ? 'palm' : 'banana';
    else if (d === 'tea') kind = 'mango';
    else kind = kindRoll < 0.4 ? 'mango' : kindRoll < 0.65 ? 'banana' : 'palm';
    const t = { x: Math.round(x), y: Math.round(y), kind, v };
    out.push(t);
    const k = Math.floor(x / C) + ',' + Math.floor(y / C);
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(t);
  }
  return out;
})();

export const SOLIDS = [
  ...ZONES.map(({ x, y, w, h }) => ({ x, y, w, h })),
  ...STALLS.map(({ x, y, w, h }) => ({ x, y, w, h })),
  ...ARCHES.flatMap((a) => [{ x: a.x - 11, y: a.y - 81, w: 22, h: 22 }, { x: a.x - 11, y: a.y + 59, w: 22, h: 22 }]),
  ...TREES.map((t) => {
    const [w, h] = TREE_FOOT[t.kind];
    return { x: t.x - w / 2, y: t.y - h / 2, w, h };
  }),
];
const WATER_SOLID = WATER.map((w) => ({ x: w.x + 12, y: w.y + 12, w: w.w - 24, h: w.h - 24 }));

// Spatial grid so collision checks stay cheap on a big map.
const CELL = 200;
const GRID = new Map();
for (const s of SOLIDS) {
  for (let cx = Math.floor(s.x / CELL); cx <= Math.floor((s.x + s.w) / CELL); cx++) {
    for (let cy = Math.floor(s.y / CELL); cy <= Math.floor((s.y + s.h) / CELL); cy++) {
      const k = cx + cy * 1000;
      if (!GRID.has(k)) GRID.set(k, []);
      GRID.get(k).push(s);
    }
  }
}

const overlaps = (x, y, r, s) => x + r > s.x && x - r < s.x + s.w && y + r > s.y && y - r < s.y + s.h;
const onBridge = (x, y) => BRIDGES.some((b) => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h);

export function blocked(x, y, r = PLAYER_R) {
  if (x < r + 10 || y < r + 10 || x > WORLD.w - r - 10 || y > WORLD.h - r - 10) return true;
  for (const w of WATER_SOLID) if (overlaps(x, y, r, w) && !onBridge(x, y)) return true;
  for (let cx = Math.floor((x - r) / CELL); cx <= Math.floor((x + r) / CELL); cx++) {
    for (let cy = Math.floor((y - r) / CELL); cy <= Math.floor((y + r) / CELL); cy++) {
      const list = GRID.get(cx + cy * 1000);
      if (list) for (const s of list) if (overlaps(x, y, r, s)) return true;
    }
  }
  return false;
}

export function moveWithCollision(x, y, dx, dy, r = PLAYER_R) {
  let nx = x + dx;
  if (blocked(nx, y, r)) nx = x;
  let ny = y + dy;
  if (blocked(nx, ny, r)) ny = y;
  return [nx, ny];
}

// A free spot anywhere, or within `around.r` of `around.x/y` when given.
export function randomWalkable(rng = Math.random, margin = 30, around = null) {
  for (let i = 0; i < 80; i++) {
    const x = around ? around.x + (rng() * 2 - 1) * around.r : 60 + rng() * (WORLD.w - 120);
    const y = around ? around.y + (rng() * 2 - 1) * around.r : 60 + rng() * (WORLD.h - 120);
    if (!blocked(x, y, margin)) return [x, y];
  }
  return around ? randomWalkable(rng, margin) : [SPAWN.x, SPAWN.y];
}

// ---- road routing (auto-rickshaw rides follow the roads) -------------------
function segCross(a, b) {
  const aH = a[1] === a[3], bH = b[1] === b[3];
  if (aH === bH) return null;
  const [h, v] = aH ? [a, b] : [b, a];
  const x = v[0], y = h[1];
  if (x < Math.min(h[0], h[2]) || x > Math.max(h[0], h[2])) return null;
  if (y < Math.min(v[1], v[3]) || y > Math.max(v[1], v[3])) return null;
  return [x, y];
}

function nearestOnRoad(x, y) {
  let best = null;
  PATHS.forEach(([x1, y1, x2, y2], i) => {
    const px = Math.max(Math.min(x1, x2), Math.min(Math.max(x1, x2), x));
    const py = Math.max(Math.min(y1, y2), Math.min(Math.max(y1, y2), y));
    const d = Math.hypot(px - x, py - y);
    if (!best || d < best.d) best = { d, x: px, y: py, i };
  });
  return best;
}

// Polyline from a to b: straight onto the nearest road, along the roads, straight off again.
export function routeBetween(a, b) {
  const A = nearestOnRoad(a[0], a[1]), B = nearestOnRoad(b[0], b[1]);
  const lists = PATHS.map((sg) => [[sg[0], sg[1]], [sg[2], sg[3]]]);
  for (let i = 0; i < PATHS.length; i++) for (let j = i + 1; j < PATHS.length; j++) {
    const c = segCross(PATHS[i], PATHS[j]);
    if (c) { lists[i].push(c); lists[j].push(c); }
  }
  lists[A.i].push([A.x, A.y]); lists[B.i].push([B.x, B.y]);
  const key = (p) => p[0] + ',' + p[1];
  const pos = new Map(), adj = new Map();
  const link = (p, q) => {
    const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
    for (const [u, w] of [[p, q], [q, p]]) {
      pos.set(key(u), u);
      if (!adj.has(key(u))) adj.set(key(u), []);
      adj.get(key(u)).push([key(w), d]);
    }
  };
  for (const list of lists) {
    list.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    for (let k = 1; k < list.length; k++) if (key(list[k - 1]) !== key(list[k])) link(list[k - 1], list[k]);
  }
  const start = key([A.x, A.y]), goal = key([B.x, B.y]);
  const dist = new Map([[start, 0]]), prev = new Map(), done = new Set();
  while (true) {
    let u = null;
    for (const [k, d] of dist) if (!done.has(k) && (u === null || d < dist.get(u))) u = k;
    if (u === null || u === goal) break;
    done.add(u);
    for (const [w, d] of adj.get(u) || []) {
      if (!dist.has(w) || dist.get(u) + d < dist.get(w)) { dist.set(w, dist.get(u) + d); prev.set(w, u); }
    }
  }
  if (!dist.has(goal)) return [a, b];
  const road = [];
  for (let k = goal; k !== undefined; k = prev.get(k)) road.unshift(pos.get(k));
  const out = [];
  for (const q of [a, ...road, b]) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(last[0] - q[0], last[1] - q[1]) > 1) out.push([Math.round(q[0]), Math.round(q[1])]);
  }
  return out;
}

export const RIDE_SPEED = 900; // px per second, average over the ride
export function rideSeconds(path) {
  let len = 0;
  for (let i = 1; i < path.length; i++) len += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  return Math.max(1.8, Math.min(6, len / RIDE_SPEED));
}

// Distance from a point to the edge of a zone's footprint (0 when inside).
function rectDist(x, y, z) {
  const dx = Math.max(z.x - x, 0, x - (z.x + z.w)), dy = Math.max(z.y - y, 0, y - (z.y + z.h));
  return Math.hypot(dx, dy);
}

// Anything you stand close to can be used: near the building itself or near its door.
export function zoneAt(x, y) {
  let best = null, bd = ZONE_RADIUS;
  for (const z of ZONES) {
    const d = Math.min(rectDist(x, y, z), Math.hypot(x - z.door[0], y - z.door[1]));
    if (d < bd) { bd = d; best = z; }
  }
  return best;
}

function near(p, x, y) {
  return Math.abs(p.x - x) < AOI.x && Math.abs(p.y - y) < AOI.y;
}

export function cleanText(s, max) {
  return String(s ?? '')
    .replace(/[\u0000-\u001f\u007f​-‏‪-‮]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

export function memoryStorage() {
  const m = new Map();
  return { get: async (k) => m.get(k), put: async (k, v) => { m.set(k, v); } };
}

// ---------------------------------------------------------------------------
// Authoritative room. Transport-agnostic: each connection is { send(obj), close() }.
// ---------------------------------------------------------------------------
export class RoomCore {
  constructor(storage, opts = {}) {
    this.storage = storage || memoryStorage();
    this.now = opts.now || (() => Date.now());
    this.filterText = opts.filterText || ((t) => t);
    this.players = new Map();
    this.coins = new Map();
    this.guestbook = [];
    this.leaderboard = [];
    this.seq = 0;
    this.coinSeq = 0;
    this.lastCoinAt = 0;
    this.lbDirty = false;
    this.lbSavedAt = 0;
    this.tickN = 0;
  }

  async load() {
    this.guestbook = (await this.storage.get('guestbook')) || [];
    this.leaderboard = (await this.storage.get('leaderboard')) || [];
  }

  online() {
    let n = 0;
    for (const p of this.players.values()) if (p.joined) n++;
    return n;
  }

  connect(conn) {
    const id = 'p' + (++this.seq).toString(36) + Math.random().toString(36).slice(2, 6);
    this.players.set(id, {
      id, conn, joined: false, x: SPAWN.x, y: SPAWN.y, d: Math.PI / 2, name: '', color: 0, skin: 1, hair: 0, hc: 0, score: 0,
      budget: 120, lastMoveAt: 0, lastChat: -Infinity, lastEmote: -Infinity, lastSign: -Infinity, travelUntil: 0,
      bucket: 0, bucketAt: 0, dirty: false, farDirty: false,
    });
    return id;
  }

  disconnect(id) {
    const p = this.players.get(id);
    if (!p) return;
    this.players.delete(id);
    if (p.joined) {
      this.broadcast({ t: 'leave', id });
      this.broadcast({ t: 'sys', text: `${p.name} left` });
    }
  }

  pub(p) {
    return { id: p.id, name: p.name, color: p.color, k: [p.skin, p.hair, p.hc], x: Math.round(p.x), y: Math.round(p.y), d: +p.d.toFixed(2), score: p.score };
  }

  broadcast(msg, exceptId) {
    for (const p of this.players.values()) {
      if (p.joined && p.id !== exceptId) p.conn.send(msg);
    }
  }

  // Send only to players whose view could include (x, y).
  broadcastNear(msg, x, y) {
    for (const p of this.players.values()) {
      if (p.joined && near(p, x, y)) p.conn.send(msg);
    }
  }

  handle(id, msg) {
    const p = this.players.get(id);
    if (!p || !msg || typeof msg.t !== 'string') return;
    const now = this.now();
    if (now - p.bucketAt > 1000) { p.bucketAt = now; p.bucket = 0; }
    if (++p.bucket > 60) { try { p.conn.close(); } catch {} this.disconnect(id); return; }

    if (!p.joined) {
      if (msg.t === 'hello') this.join(p, msg, now);
      return;
    }
    switch (msg.t) {
      case 'm': return this.move(p, msg, now);
      case 'chat': return this.chat(p, msg, now);
      case 'emote': return this.emote(p, msg, now);
      case 'grab': return this.grab(p, msg);
      case 'sign': return this.sign(p, msg, now);
      case 'travel': return this.travel(p, msg, now);
      case 'ping': return p.conn.send({ t: 'pong', ts: msg.ts });
    }
  }

  join(p, msg, now) {
    p.name = this.filterText(cleanText(msg.name, 16)) || 'Visitor';
    const c = Number(msg.color);
    p.color = Number.isInteger(c) && c >= 0 && c < COLORS.length ? c : 0;
    const pick = (v, n, d) => (Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) < n ? Number(v) : d);
    p.skin = pick(msg.skin, SKINS.length, 1);
    p.hair = pick(msg.hair, HAIR_STYLES.length, 0);
    p.hc = pick(msg.hc, HAIR_COLORS.length, 0);
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * Math.PI * 2, r = 20 + Math.random() * 90;
      const x = SPAWN.x + Math.cos(a) * r, y = SPAWN.y + Math.sin(a) * r;
      if (!blocked(x, y)) { p.x = x; p.y = y; break; }
    }
    p.joined = true;
    p.lastMoveAt = now;
    const others = [...this.players.values()].filter((o) => o.joined && o.id !== p.id).map((o) => this.pub(o));
    p.conn.send({
      t: 'welcome', id: p.id, you: this.pub(p), players: others,
      coins: [...this.coins.values()], guestbook: this.guestbook.slice(-40), leaderboard: this.leaderboard,
    });
    this.broadcast({ t: 'join', p: this.pub(p) }, p.id);
    this.broadcast({ t: 'sys', text: `${p.name} joined the lobby` }, p.id);
  }

  move(p, msg, now) {
    const x = Number(msg.x), y = Number(msg.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const dt = Math.min(1, Math.max(0, (now - p.lastMoveAt) / 1000));
    p.lastMoveAt = now;
    p.budget = Math.min(160, p.budget + SPEED * 1.5 * dt);
    const dist = Math.hypot(x - p.x, y - p.y);
    if (dist > p.budget || blocked(x, y, PLAYER_R - 3)) {
      p.conn.send({ t: 'correct', x: Math.round(p.x), y: Math.round(p.y) });
      return;
    }
    p.budget -= dist;
    p.x = x; p.y = y;
    const d = Number(msg.d);
    if (Number.isFinite(d)) p.d = d;
    p.dirty = true;
  }

  chat(p, msg, now) {
    if (now - p.lastChat < 700) return p.conn.send({ t: 'err', text: 'Slow down a little' });
    const text = this.filterText(cleanText(msg.text, 140));
    if (!text) return;
    p.lastChat = now;
    this.broadcast({ t: 'chat', id: p.id, text });
  }

  emote(p, msg, now) {
    if (now - p.lastEmote < 350) return;
    const e = Number(msg.e);
    if (!Number.isInteger(e) || e < 0 || e >= EMOTES.length) return;
    p.lastEmote = now;
    this.broadcastNear({ t: 'emote', id: p.id, e }, p.x, p.y);
  }

  // Auto-rickshaw: from the stand you are standing at to any other stand.
  // The server moves you at once; the ride is only shown (to you and to nearby players).
  travel(p, msg, now) {
    if (now < p.travelUntil) return p.conn.send({ t: 'err', text: 'The driver needs a moment' });
    const from = zoneAt(p.x, p.y);
    if (!from || from.kind !== 'stand') return;
    const to = STANDS.find((z) => z.id === msg.to);
    if (!to || to === from) return;
    let [x, y] = to.door;
    for (let i = 0; i < 20 && blocked(x, y); i++) { x = to.door[0] + (Math.random() - 0.5) * 60; y = to.door[1] + Math.random() * 30; }
    const path = routeBetween([p.x, p.y], [x, y]);
    const dur = rideSeconds(path);
    p.travelUntil = now + dur * 1000 + 500;
    p.x = x; p.y = y; p.d = Math.PI / 2;
    p.budget = 120; p.lastMoveAt = now; p.dirty = true;
    p.conn.send({ t: 'tp', x: Math.round(x), y: Math.round(y), to: to.id, path, dur });
    this.broadcast({ t: 'ride', id: p.id, path, dur }, p.id);
  }

  grab(p, msg) {
    const c = this.coins.get(msg.id);
    if (!c) return;
    if (Math.hypot(c.x - p.x, c.y - p.y) > PLAYER_R + COIN_R + 40) return;
    this.coins.delete(c.id);
    p.score += c.v;
    this.broadcast({ t: 'coin-', id: c.id, by: p.id, v: c.v, score: p.score });
    this.updateLeaderboard(p);
  }

  updateLeaderboard(p) {
    const key = p.name.toLowerCase();
    const lb = this.leaderboard;
    const i = lb.findIndex((e) => e.name.toLowerCase() === key);
    if (i >= 0) {
      if (lb[i].score >= p.score) return;
      lb.splice(i, 1);
    }
    lb.push({ name: p.name, color: p.color, score: p.score, at: this.now() });
    lb.sort((a, b) => b.score - a.score || a.at - b.at);
    const inTop = lb.slice(0, 10).some((e) => e.name.toLowerCase() === key);
    this.leaderboard = lb.slice(0, 10);
    if (inTop) {
      this.lbDirty = true;
      this.broadcast({ t: 'lb', leaderboard: this.leaderboard });
    }
  }

  sign(p, msg, now) {
    if (now - p.lastSign < 60_000) return p.conn.send({ t: 'err', text: 'You can sign again in a minute' });
    const text = this.filterText(cleanText(msg.text, 80));
    if (text.length < 2) return;
    p.lastSign = now;
    const entry = { id: 'g' + now.toString(36) + Math.random().toString(36).slice(2, 5), name: p.name, color: p.color, text, at: now };
    this.guestbook.push(entry);
    if (this.guestbook.length > 60) this.guestbook = this.guestbook.slice(-60);
    this.storage.put('guestbook', this.guestbook);
    this.broadcast({ t: 'sign', entry });
    this.broadcast({ t: 'sys', text: `${p.name} signed the guestbook` });
  }

  removeGuestbookEntry(id) {
    const before = this.guestbook.length;
    this.guestbook = this.guestbook.filter((e) => e.id !== id);
    if (this.guestbook.length === before) return false;
    this.storage.put('guestbook', this.guestbook);
    this.broadcast({ t: 'unsign', id });
    return true;
  }

  // Call every ~100 ms while anyone is connected.
  // Nearby players get every move; far ones get a catch-up once a second (enough for the minimap).
  tick() {
    const now = this.now();
    const full = ++this.tickN % 10 === 0;
    const moved = [];
    for (const p of this.players.values()) {
      if (p.joined && p.dirty) { moved.push(p); p.dirty = false; p.farDirty = true; }
    }
    const far = full ? [...this.players.values()].filter((p) => p.joined && p.farDirty) : [];
    if (moved.length || far.length) {
      const row = (p) => [p.id, Math.round(p.x), Math.round(p.y), +p.d.toFixed(2)];
      for (const r of this.players.values()) {
        if (!r.joined) continue;
        const list = [];
        for (const p of moved) if (p !== r && near(r, p.x, p.y)) list.push(row(p));
        for (const p of far) if (p !== r && !near(r, p.x, p.y)) list.push(row(p));
        if (list.length) r.conn.send({ t: 's', p: list });
      }
      for (const p of far) p.farDirty = false;
    }

    if (this.online() > 0 && this.coins.size < MAX_COINS && now - this.lastCoinAt > 1200) {
      this.lastCoinAt = now;
      // Most coins land near someone, so a big map still has coins where people are.
      const joined = [...this.players.values()].filter((p) => p.joined);
      const p = joined[Math.floor(Math.random() * joined.length)];
      const [x, y] = Math.random() < 0.75 ? randomWalkable(Math.random, 26, { x: p.x, y: p.y, r: 900 }) : randomWalkable(Math.random, 26);
      const golden = Math.random() < 0.08;
      const c = { id: 'c' + (++this.coinSeq).toString(36), x: Math.round(x), y: Math.round(y), v: golden ? 5 : 1 };
      this.coins.set(c.id, c);
      this.broadcast({ t: 'coin+', c });
    }

    if (this.lbDirty && now - this.lbSavedAt > 5000) {
      this.lbDirty = false;
      this.lbSavedAt = now;
      this.storage.put('leaderboard', this.leaderboard);
    }
  }
}

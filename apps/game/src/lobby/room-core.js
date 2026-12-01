// room-core.js
// Shared between the browser client and the Cloudflare Durable Object.
// Holds the world layout (so client prediction and server checks agree)
// and the authoritative room logic (players, chat, coins, guestbook, scores).

export const WORLD = { w: 6000, h: 4000 };
export const SPAWN = { x: 2150, y: 1950 };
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

// Real orientation: the Arabian Sea is to the west (left), Beypore is south, the Western Ghats rise to the east.
// Distances are compressed but the order of places is right.

// Named areas. The first one that contains a point wins.
export const DISTRICTS = [
  { id: 'projects', name: 'Project lane', blurb: 'Things built after hours', x: 3200, y: 0, w: 1700, h: 1500 },
  { id: 'paddy', name: 'Korapuzha paddy fields', blurb: 'Green plots along the river', x: 0, y: 0, w: 3200, h: 1500 },
  { id: 'beach', name: 'Kozhikode Beach', blurb: 'Lighthouse, old piers and sunsets', x: 0, y: 1500, w: 1800, h: 1200 },
  { id: 'square', name: 'Mananchira Square', blurb: 'The tank, the temple and the guestbook', x: 1800, y: 1500, w: 1400, h: 1250 },
  { id: 'market', name: 'SM Street', blurb: 'Halwa, bakeries and cloth shops', x: 3200, y: 1500, w: 1500, h: 800 },
  { id: 'work', name: 'Work street', blurb: 'Where Amegh works and has worked', x: 3200, y: 2300, w: 1500, h: 1000 },
  { id: 'kuttichira', name: 'Kuttichira', blurb: 'The Mishkal Mosque and its tank', x: 1800, y: 2750, w: 1400, h: 550 },
  { id: 'beypore', name: 'Beypore', blurb: 'The Chaliyar river and the uru yard', x: 0, y: 3300, w: 4700, h: 700 },
  { id: 'hills', name: 'Western Ghats', blurb: 'Forested hills rising to the east', x: 4700, y: 0, w: 1300, h: 4000 },
];

const project = (id, label, accent, x, y) => ({ id, kind: 'project', label, accent, x, y, w: 340, h: 220, door: [x + 170, y + 250] });
// Auto-rickshaw stand: x/y is the centre of the rickshaw, the door is just below it. Keep stands beside a road (about 72 px from its centre line).
const stand = (district, x, y) => ({
  id: 'stand-' + district, kind: 'stand', district, label: DISTRICTS.find((d) => d.id === district).name,
  accent: '#facc15', x: x - 36, y: y - 22, w: 72, h: 44, door: [x, y + 58],
});

// Bus stops sit on the route; the shelter is beside the road. side: w = west, n = north, e = east of the road.
const BUS_STOPS_DEF = [
  { id: 'bus-beypore', name: 'Beypore', x: 1450, y: 3440, side: 'w' },
  { id: 'bus-beach', name: 'Kozhikode Beach', x: 1450, y: 2400, side: 'w' },
  { id: 'bus-square', name: 'Mananchira Square', x: 1900, y: 1950, side: 'n' },
  { id: 'bus-sm', name: 'SM Street', x: 3100, y: 1950, side: 'n' },
  { id: 'bus-highway', name: 'Highway', x: 3600, y: 2400, side: 'e' },
  { id: 'bus-work', name: 'Work street', x: 4300, y: 2900, side: 'n' },
];
function busShelter(b) {
  const w = 54, h = 34;
  const base = { id: b.id, kind: 'busstop', side: b.side, label: b.name + ' bus stop', accent: '#38bdf8', w, h };
  if (b.side === 'w') return { ...base, x: b.x - 100, y: b.y - 34, door: [b.x - 50, b.y + 30] };
  if (b.side === 'e') return { ...base, x: b.x + 46, y: b.y - 34, door: [b.x + 50, b.y + 30] };
  return { ...base, x: b.x - 27, y: b.y - 100, door: [b.x, b.y - 44] };
}

// Interactive places. x/y/w/h is the solid footprint, door is where you stand to interact.
export const ZONES = [
  project('oppam', 'Oppam', '#8b5cf6', 3750, 2480),
  project('club-travalet', 'Club Travalet', '#0ea5e9', 4350, 2480),
  project('finance-app', 'Finance App', '#22c55e', 3700, 400),
  project('unitide', 'UniTide', '#f59e0b', 4280, 400),
  { id: 'guestbook', kind: 'guestbook', label: 'Guestbook', accent: '#e11d48', x: 2450, y: 1480, w: 480, h: 74, door: [2690, 1600] },
  { id: 'chai', kind: 'about', label: 'Sulaimani Kada', accent: '#f97316', x: 2340, y: 1820, w: 140, h: 80, door: [2410, 1940] },
  { id: 'scores', kind: 'leaderboard', label: 'Scoreboard', accent: '#eab308', x: 1980, y: 2150, w: 120, h: 80, door: [2040, 2270] },
  // Kozhikode landmarks. Small boards are info plaques; the others are buildings you can read about.
  { id: 'mananchira', kind: 'landmark', small: true, label: 'Mananchira Tank', accent: '#0ea5e9', x: 1800, y: 1560, w: 70, h: 34, door: [1835, 1622] },
  { id: 'smstreet', kind: 'landmark', small: true, label: 'SM Street', accent: '#f59e0b', x: 2480, y: 2062, w: 70, h: 34, door: [2515, 2124] },
  { id: 'thali', kind: 'landmark', label: 'Thali Temple', accent: '#d97706', x: 2580, y: 2440, w: 300, h: 200, door: [2730, 2680] },
  { id: 'mishkal', kind: 'landmark', label: 'Mishkal Mosque', accent: '#0f766e', x: 1890, y: 2860, w: 300, h: 150, door: [2040, 3046] },
  { id: 'lighthouse', kind: 'landmark', label: 'Lighthouse', accent: '#ef4444', x: 1240, y: 1700, w: 110, h: 110, door: [1295, 1852] },
  { id: 'beypore', kind: 'landmark', label: 'Beypore Uru Yard', accent: '#b45309', x: 1920, y: 3380, w: 240, h: 160, door: [2040, 3600] },
  ...BUS_STOPS_DEF.map((b) => busShelter(b)),
  stand('projects', 4780, 628),
  stand('paddy', 2300, 1180),
  stand('beach', 1366, 2200),
  stand('square', 2270, 1878),
  stand('market', 3780, 1878),
  stand('kuttichira', 1834, 2730),
  stand('beypore', 1834, 3440),
  stand('work', 4050, 2828),
  stand('hills', 4950, 1878),
];
export const STANDS = ZONES.filter((z) => z.kind === 'stand');
export const ZONE_RADIUS = 70;
export const TRAVEL_COOLDOWN = 2500;

export const PLAZA_R = 170;
export const VIEWPOINT = { x: 4950, y: 380, r: 110 };

// ---- terrain ------------------------------------------------------------------
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerpTable = (tbl, y) => {
  if (y <= tbl[0][0]) return tbl[0][1];
  for (let i = 1; i < tbl.length; i++) if (y <= tbl[i][0]) { const f = (y - tbl[i - 1][0]) / (tbl[i][0] - tbl[i - 1][0] || 1); return tbl[i - 1][1] + (tbl[i][1] - tbl[i - 1][1]) * f; }
  return tbl[tbl.length - 1][1];
};

// 0 at the coast, about 15 m inland, then the Western Ghats climb in the east. Peaks are not walkable.
const HILLS = [[5450, 650, 420, 0.5], [5700, 1250, 360, 0.46], [5400, 1900, 400, 0.44], [5750, 2450, 380, 0.46], [5450, 3000, 420, 0.5], [5700, 3550, 380, 0.42], [4750, 520, 320, 0.16]];
export const PEAK = 0.82;
export function elevation(x, y) {
  const base = smooth(3800, 5700, x);
  let e = base * 0.46 + Math.max(0, Math.min(1, (x - 1000) / 5000)) * 0.05;
  for (const [hx, hy, r, a] of HILLS) { const d = Math.hypot(x - hx, y - hy) / r; if (d < 2.2) e += a * Math.exp(-d * d); }
  e += base * (0.07 * Math.sin(y / 330 + x / 800) + 0.05 * Math.sin(y / 140 + 1.7 + x / 500));
  return Math.max(0, Math.min(1, e));
}

// Coastline as [y, x] pairs: everything left of it is the Arabian Sea.
export const COAST = [[0, 1060], [300, 1020], [600, 1050], [900, 1000], [1100, 980], [1400, 1040], [1700, 1000], [2000, 970], [2300, 1000], [2600, 960], [2900, 990], [3200, 950], [3500, 1000], [3800, 980], [4000, 1010]];
export const coastX = (y) => lerpTable(COAST, y);
// How wide the beach is at each latitude: broad at Kozhikode Beach, a thin strip elsewhere.
const SAND_W = [[0, 70], [800, 80], [1000, 80], [1500, 100], [1650, 300], [2000, 340], [2450, 320], [2650, 110], [3000, 90], [3500, 90], [4000, 70]];
export const sandWidth = (y) => lerpTable(SAND_W, y);
export const onSand = (x, y) => x > coastX(y) - 4 && x < coastX(y) + sandWidth(y);

// Rivers flow west into the sea. pts are [x, y], w is the water width.
export const RIVERS = [
  { id: 'korapuzha', w: 90, pts: [[5000, 830], [4600, 900], [4200, 880], [3800, 1000], [3400, 1060], [3000, 960], [2600, 1060], [2200, 1120], [1800, 1020], [1400, 1090], [960, 1040]] },
  { id: 'kallai', w: 80, pts: [[4800, 3000], [4300, 3150], [3800, 3100], [3300, 3250], [2800, 3180], [2300, 3280], [1900, 3230], [1450, 3270], [960, 3240]] },
  { id: 'chaliyar', w: 170, pts: [[5300, 3490], [4800, 3690], [4200, 3640], [3600, 3800], [3000, 3740], [2400, 3830], [1800, 3760], [1300, 3820], [960, 3780]] },
];

// Pools with stone edges (solid): Mananchira Tank and the square tank at Mishkal Mosque.
export const WATER = [
  { id: 'tank', x: 1950, y: 1480, w: 400, h: 220, r: 60 },
  { id: 'mishkal', x: 1960, y: 3080, w: 160, h: 100, r: 14 },
];
// SM Street gateway: two pillars either side of the east-west road.
export const ARCHES = [{ x: 2540, y: 1950 }];

// Road segments [x1, y1, x2, y2]
export const PATHS = [
  [1450, 600, 1450, 3900], // Beach Road, north to south along the coast
  [1450, 1950, 5200, 1950], // Mananchira, SM Street and on east into the hills
  [1750, 1950, 1750, 3600], // Kuttichira and Beypore road
  [1750, 3600, 2040, 3600], // to the uru yard
  [3600, 300, 3600, 3500], // highway
  [1450, 1250, 3600, 1250], // paddy road beside the Korapuzha
  [3600, 700, 4800, 700], // Project lane
  [3870, 650, 3870, 700], [4450, 650, 4450, 700], // connectors to the project doors
  [3600, 2900, 4800, 2900], // Work street
  [3920, 2730, 3920, 2900], [4520, 2730, 4520, 2900], // connectors to the work doors
];

function segInter(a, b, c, d) {
  const dx1 = b[0] - a[0], dy1 = b[1] - a[1], dx2 = d[0] - c[0], dy2 = d[1] - c[1];
  const den = dx1 * dy2 - dy1 * dx2;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * dy2 - (c[1] - a[1]) * dx2) / den, u = ((c[0] - a[0]) * dy1 - (c[1] - a[1]) * dx1) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + dx1 * t, a[1] + dy1 * t] : null;
}
// A bridge wherever a road crosses a river.
export const BRIDGES = (() => {
  const out = [];
  for (const [x1, y1, x2, y2] of PATHS) {
    for (const rv of RIVERS) {
      for (let i = 1; i < rv.pts.length; i++) {
        const p = segInter([x1, y1], [x2, y2], rv.pts[i - 1], rv.pts[i]);
        if (!p) continue;
        const half = rv.w / 2 + 40;
        if (x1 === x2) out.push({ x: Math.round(p[0] - 34), y: Math.round(p[1] - half), w: 68, h: Math.round(half * 2) });
        else out.push({ x: Math.round(p[0] - half), y: Math.round(p[1] - 34), w: Math.round(half * 2), h: 68 });
      }
    }
  }
  return out;
})();

// Paddy plots (walkable, no trees), either side of the Korapuzha.
export const PADDY = (() => {
  const out = [];
  for (let i = 0; i < 6; i++) { out.push({ x: 1620 + i * 290, y: 1330, w: 250, h: 150 }); out.push({ x: 1700 + i * 290, y: 690, w: 250, h: 150 }); }
  return out;
})();

// Market stalls (solid), two rows along SM Street.
export const STALLS = (() => {
  const out = [];
  for (let i = 0; i < 6; i++) {
    out.push({ x: 2620 + i * 160, y: 1740, w: 110, h: 60, i });
    out.push({ x: 2620 + i * 160, y: 2000, w: 110, h: 60, i: i + 6 });
  }
  return out;
})();

// Decoration only (not solid): fishing boats at sea and a uru on the Chaliyar.
export const BOATS = [{ x: 640, y: 900, a: 0.15 }, { x: 560, y: 1800, a: -0.1 }, { x: 700, y: 2500, a: 0.2 }, { x: 600, y: 3100, a: -0.15 }, { x: 3250, y: 3745, a: 0.06 }];
export const SIGNS = [
  // Direction boards stand in a quadrant of each junction, clear of the road lanes (about 36 px either side of a road centre line).
  { x: 1546, y: 1900, lines: ['↑ North', '→ Mananchira', '↓ Beypore'] },
  { x: 1654, y: 1900, lines: ['→ SM Street', '↓ Kuttichira', '← Beach'] },
  { x: 3504, y: 1900, lines: ['↑ Project lane', '↓ Work street', '→ Western Ghats'] },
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

// Signed distance to the nearest water (negative inside): sea, rivers and the stone pools.
export function waterDist(x, y) {
  let d = x - coastX(y);
  for (const rv of RIVERS) for (let i = 1; i < rv.pts.length; i++) d = Math.min(d, distToSeg(x, y, [rv.pts[i - 1][0], rv.pts[i - 1][1], rv.pts[i][0], rv.pts[i][1]]) - rv.w / 2);
  for (const w of WATER) { const dx = Math.max(w.x - x, 0, x - (w.x + w.w)), dy = Math.max(w.y - y, 0, y - (w.y + w.h)); d = Math.min(d, Math.hypot(dx, dy) - (dx === 0 && dy === 0 ? 1 : 0)); }
  return d;
}

// What each placed thing really looks like (not just its solid footprint), so trees keep clear of signs and labels.
// [left, up, right, down] margins around the footprint. blueprint.js checks these against the drawing code.
export const ZONE_REACH = {
  oppam: [40, 20, 40, 22], 'club-travalet': [95, 10, 180, 10], 'finance-app': [62, 50, 75, 16], unitide: [95, 30, 110, 16],
  guestbook: [3, 26, 3, 6], chai: [12, 4, 12, 14], scores: [0, 0, 0, 14],
  thali: [10, 70, 10, 20], mishkal: [5, 58, 5, 8], lighthouse: [10, 236, 10, 12], beypore: [12, 40, 12, 20],
};
export function zoneBox(z) {
  if (z.kind === 'stand') { const cx = z.x + z.w / 2, cy = z.y + z.h / 2; return { x: cx - 46, y: cy - 40, w: 92, h: 62 }; }
  // the sign post of a shelter west of its road stands on the far side from the road
  if (z.kind === 'busstop') return z.side === 'w' ? { x: z.x - 24, y: z.y - 30, w: z.w + 28, h: z.h + 36 } : { x: z.x - 4, y: z.y - 30, w: z.w + 38, h: z.h + 36 };
  if (z.kind === 'landmark' && z.small) return { x: z.x, y: z.y, w: z.w, h: z.h + 12 };
  const r = ZONE_REACH[z.id] || [0, 0, 0, 0];
  return { x: z.x - r[0], y: z.y - r[1], w: z.w + r[0] + r[2], h: z.h + r[1] + r[3] };
}
// A direction board: the plank is wider than its longest line, and the post runs down from it to the ground.
export function signBox(s) {
  const w = Math.max(...s.lines.map((l) => l.length)) * 6 + 18;
  return { x: s.x - w / 2, y: s.y - 78, w, h: 82 };
}
const boxHit = (a, b, m = 0) => a.x < b.x + b.w + m && a.x + a.w > b.x - m && a.y < b.y + b.h + m && a.y + a.h > b.y - m;
const TREE_AVOID = [
  ...ZONES.map(zoneBox), ...SIGNS.map(signBox),
  ...STALLS.map((s) => ({ x: s.x - 5, y: s.y - 2, w: s.w + 10, h: s.h + 12 })),
  ...ARCHES.flatMap((a) => [{ x: a.x - 12, y: a.y - 70 - 100, w: 24, h: 106 }, { x: a.x - 12, y: a.y + 70 - 100, w: 24, h: 106 }]),
];

// Trees, generated the same way on client and server. Kind depends on the district.
const TREE_DENSITY = { projects: 0.55, paddy: 0.35, beach: 0.22, square: 0.22, market: 0.3, work: 0.5, kuttichira: 0.45, beypore: 0.55, hills: 0.8 };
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
  for (let i = 0; i < 40000 && out.length < 520; i++) {
    const x = 50 + rng() * (WORLD.w - 100);
    const y = 90 + rng() * (WORLD.h - 130);
    const roll = rng(), kindRoll = rng(), v = Math.floor(rng() * 4);
    const d = districtAt(x, y)?.id;
    if (roll > (TREE_DENSITY[d] ?? 0.35)) continue;
    if (waterDist(x, y) < 50 || elevation(x, y) > 0.7) continue;
    if (PATHS.some((s) => distToSeg(x, y, s) < 70)) continue;
    if (ZONES.some((z) => nearRect(x, y, z, 70))) continue;
    // the whole tree (trunk and tall crown) must clear every building, sign and label
    const crown = { x: x - 48, y: y - 112, w: 96, h: 122 };
    if (TREE_AVOID.some((b) => boxHit(crown, b, 6))) continue;
    if (WATER.some((w) => nearRect(x, y, w, 90))) continue;
    if (BRIDGES.some((b) => nearRect(x, y, b, 40))) continue;
    if (STALLS.some((s) => nearRect(x, y, s, 50))) continue;
    if (PADDY.some((p) => nearRect(x, y, p, 12))) continue;
    if (SIGNS.some((s) => Math.hypot(s.x - x, s.y - y) < 80)) continue;
    if (ARCHES.some((r) => Math.hypot(r.x - x, r.y - y) < 120)) continue;
    if (Math.hypot(x - SPAWN.x, y - SPAWN.y) < PLAZA_R + 70) continue;
    if (Math.hypot(x - VIEWPOINT.x, y - VIEWPOINT.y) < VIEWPOINT.r + 50) continue;
    if (tooClose(x, y)) continue;
    let kind;
    if (d === 'beach' || d === 'beypore' || onSand(x, y)) kind = kindRoll < 0.85 ? 'palm' : 'banana';
    else if (d === 'hills' || d === 'projects') kind = kindRoll < 0.7 ? 'mango' : 'banana';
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
  ...ZONES.map(({ x, y, w, h }) => ({ x, y, w, h, big: true })),
  ...STALLS.map(({ x, y, w, h }) => ({ x, y, w, h, big: true })),
  ...ARCHES.flatMap((a) => [{ x: a.x - 11, y: a.y - 81, w: 22, h: 22, big: true }, { x: a.x - 11, y: a.y + 59, w: 22, h: 22, big: true }]),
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
  if (elevation(x, y) > PEAK) return true;
  for (const w of WATER_SOLID) if (overlaps(x, y, r, w)) return true;
  if (!onBridge(x, y)) {
    if (x < coastX(y) - 12 + r) return true;
    for (const rv of RIVERS) for (let i = 1; i < rv.pts.length; i++) {
      if (distToSeg(x, y, [rv.pts[i - 1][0], rv.pts[i - 1][1], rv.pts[i][0], rv.pts[i][1]]) < rv.w / 2 - 12 + r) return true;
    }
  }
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

// ---- public bus ---------------------------------------------------------------------
// Two buses run a line along the roads, back and forth, pausing at every stop. Their position is a pure function
// of the clock, so the server and every client agree without sending positions.
export const BUS_STOPS = BUS_STOPS_DEF.map((b) => ({ ...b }));
export const BUS_ROUTE = [[1450, 3440], [1450, 1950], [3600, 1950], [3600, 2900], [4300, 2900]];
export const BUS = { count: 2, speed: 240, dwell: 12 }; // px per second, seconds at each stop

const ROUTE_SEGS = BUS_ROUTE.slice(1).map((p, i) => Math.hypot(p[0] - BUS_ROUTE[i][0], p[1] - BUS_ROUTE[i][1]));
const ROUTE_LEN = ROUTE_SEGS.reduce((a, b) => a + b, 0);
// distance of each stop along the route
const STOP_S = BUS_STOPS.map((st) => {
  let best = 0, bd = 1e9, acc = 0;
  BUS_ROUTE.slice(1).forEach((p, i) => {
    const q = BUS_ROUTE[i], seg = ROUTE_SEGS[i], t = Math.max(0, Math.min(1, ((st.x - q[0]) * (p[0] - q[0]) + (st.y - q[1]) * (p[1] - q[1])) / (seg * seg)));
    const d = Math.hypot(st.x - (q[0] + (p[0] - q[0]) * t), st.y - (q[1] + (p[1] - q[1]) * t));
    if (d < bd) { bd = d; best = acc + t * seg; }
    acc += seg;
  });
  return best;
});
export function routePoint(dist) {
  let d = Math.max(0, Math.min(ROUTE_LEN, dist));
  for (let i = 0; i < ROUTE_SEGS.length; i++) {
    if (d <= ROUTE_SEGS[i] || i === ROUTE_SEGS.length - 1) {
      const a = BUS_ROUTE[i], b = BUS_ROUTE[i + 1], f = d / ROUTE_SEGS[i];
      return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    }
    d -= ROUTE_SEGS[i];
  }
}
const ONE_WAY = BUS_STOPS.length * BUS.dwell + (STOP_S[STOP_S.length - 1] - STOP_S[0]) / BUS.speed;
export const BUS_CYCLE = ONE_WAY * 2;

// Where bus i is at a time (ms): { x, y, ang, state: 'dwell' | 'move', stop (index, while dwelling), fwd, next }.
export function busState(nowMs, i) {
  const n = BUS_STOPS.length, t0 = ((nowMs / 1000 + (i * BUS_CYCLE) / BUS.count) % BUS_CYCLE + BUS_CYCLE) % BUS_CYCLE;
  const fwd = t0 < ONE_WAY;
  let t = fwd ? t0 : t0 - ONE_WAY;
  const order = fwd ? [...BUS_STOPS.keys()] : [...BUS_STOPS.keys()].reverse();
  for (let k = 0; k < n; k++) {
    const idx = order[k];
    if (t < BUS.dwell) { const p = routePoint(STOP_S[idx]); return { x: p.x, y: p.y, ang: fwd ? p.ang : p.ang + Math.PI, state: 'dwell', stop: idx, fwd, next: order[k + 1] ?? idx }; }
    t -= BUS.dwell;
    if (k < n - 1) {
      const nx = order[k + 1], dist = Math.abs(STOP_S[nx] - STOP_S[idx]), time = dist / BUS.speed;
      if (t < time) { const s = STOP_S[idx] + Math.sign(STOP_S[nx] - STOP_S[idx]) * t * BUS.speed, p = routePoint(s); return { x: p.x, y: p.y, ang: fwd ? p.ang : p.ang + Math.PI, state: 'move', stop: -1, fwd, next: nx }; }
      t -= time;
    }
  }
  const p = routePoint(STOP_S[order[n - 1]]);
  return { x: p.x, y: p.y, ang: p.ang, state: 'dwell', stop: order[n - 1], fwd, next: order[n - 1] };
}

// Upcoming buses at a stop, soonest first: [{ bus, inMs, dwelling, towards }].
export function busSchedule(nowMs, stopIdx) {
  const out = [];
  for (let b = 0; b < BUS.count; b++) {
    for (let dt = 0; dt <= BUS_CYCLE * 1000; dt += 500) {
      const st = busState(nowMs + dt, b);
      if (st.state === 'dwell' && st.stop === stopIdx) {
        const end = st.fwd ? BUS_STOPS.length - 1 : 0;
        out.push({ bus: b, inMs: dt, dwelling: dt === 0, towards: stopIdx === end ? BUS_STOPS[st.fwd ? 0 : BUS_STOPS.length - 1].name : BUS_STOPS[end].name, fwd: st.fwd });
        break;
      }
    }
  }
  return out.sort((a, b) => a.inMs - b.inMs);
}

// When bus b, boarded at nowMs, next stands at stop dest (ms), or null if it is not ahead of it.
export function busArrival(nowMs, b, dest) {
  const here = busState(nowMs, b);
  if (here.state !== 'dwell') return null;
  if (here.fwd ? dest <= here.stop : dest >= here.stop) return null;
  for (let dt = 500; dt <= ONE_WAY * 1000; dt += 250) {
    const st = busState(nowMs + dt, b);
    if (st.state === 'dwell' && st.stop === dest && st.fwd === here.fwd) return nowMs + dt;
  }
  return null;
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

// ---- weather -------------------------------------------------------------------
export const WEATHER_KINDS = ['clear', 'cloudy', 'rain', 'storm', 'fog'];
export const DEFAULT_WEATHER = { kind: 'clear', rain: 0, cloud: 0, temp: null };

// Maps an Open-Meteo "current" block (WMO weather_code, precipitation in mm, cloud_cover %) to our small set.
export function weatherFromOpenMeteo(cur) {
  const code = Number(cur?.weather_code), mm = Number(cur?.precipitation) || 0, cloud = Number(cur?.cloud_cover) || 0;
  const temp = Number.isFinite(Number(cur?.temperature_2m)) ? Math.round(Number(cur.temperature_2m)) : null;
  const level = mm >= 2 ? 3 : mm >= 0.5 ? 2 : 1;
  let kind = 'clear', rain = 0;
  if ([95, 96, 99].includes(code)) { kind = 'storm'; rain = 3; }
  else if ([45, 48].includes(code)) kind = 'fog';
  else if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || mm > 0.1) { kind = 'rain'; rain = level; }
  else if (code === 3 || cloud >= 70) kind = 'cloudy';
  return { kind, rain, cloud: Math.max(0, Math.min(100, Math.round(cloud))), temp };
}

function cleanWeather(w) {
  const kind = WEATHER_KINDS.includes(w?.kind) ? w.kind : 'clear';
  const rain = kind === 'rain' ? Math.max(1, Math.min(3, Math.round(Number(w.rain) || 1))) : kind === 'storm' ? 3 : 0;
  const cloud = Math.max(0, Math.min(100, Math.round(Number(w?.cloud) || 0)));
  const temp = Number.isFinite(Number(w?.temp)) && w?.temp !== null ? Math.round(Number(w.temp)) : null;
  return { kind, rain, cloud, temp };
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
    this.weather = { ...DEFAULT_WEATHER };
  }

  setWeather(w) {
    const n = cleanWeather(w);
    if (JSON.stringify(n) === JSON.stringify(this.weather)) return;
    this.weather = n;
    this.broadcast({ t: 'weather', w: n });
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
      id, conn, joined: false, x: SPAWN.x, y: SPAWN.y, d: Math.PI / 2, name: '', color: 0, skin: 1, hair: 0, hc: 0, gear: 0, score: 0,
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
    return { id: p.id, name: p.name, color: p.color, k: [p.skin, p.hair, p.hc], g: p.gear, x: Math.round(p.x), y: Math.round(p.y), d: +p.d.toFixed(2), score: p.score };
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
      case 'gear': return this.setGear(p, msg);
      case 'board': return this.board(p, msg, now);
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
    p.gear = pick(msg.gear, 3, 0); // 0 none, 1 umbrella, 2 raincoat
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
      weather: this.weather, now, coins: [...this.coins.values()], guestbook: this.guestbook.slice(-40), leaderboard: this.leaderboard,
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

  setGear(p, msg) {
    const g = Number(msg.g);
    if (!Number.isInteger(g) || g < 0 || g > 2 || g === p.gear) return;
    p.gear = g;
    this.broadcast({ t: 'gear', id: p.id, g });
  }

  // Public bus: board the bus waiting at the stop you are at, ride to a stop ahead of it.
  board(p, msg, now) {
    if (now < p.travelUntil) return p.conn.send({ t: 'err', text: 'You are already on your way' });
    const zone = zoneAt(p.x, p.y);
    const from = zone && zone.kind === 'busstop' ? BUS_STOPS.findIndex((b) => b.id === zone.id) : -1;
    if (from < 0) return;
    const to = BUS_STOPS.findIndex((b) => b.id === msg.to);
    if (to < 0 || to === from) return;
    let bus = -1;
    for (let b = 0; b < BUS.count; b++) { const st = busState(now, b); if (st.state === 'dwell' && st.stop === from) { bus = b; break; } }
    if (bus < 0) return p.conn.send({ t: 'err', text: 'No bus at the stop right now' });
    const arriveAt = busArrival(now, bus, to);
    if (!arriveAt) return p.conn.send({ t: 'err', text: 'This bus does not go that way' });
    const dz = ZONES.find((z) => z.id === BUS_STOPS[to].id);
    p.travelUntil = arriveAt + 500;
    p.x = dz.door[0]; p.y = dz.door[1]; p.d = Math.PI / 2;
    p.budget = 120; p.lastMoveAt = now; p.dirty = true;
    p.conn.send({ t: 'bus', bus, to: BUS_STOPS[to].id, boardAt: now, arriveAt, x: Math.round(p.x), y: Math.round(p.y) });
    this.broadcast({ t: 'busboard', id: p.id, bus, arriveAt }, p.id);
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

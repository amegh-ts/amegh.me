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
  { id: 'kuttichira', name: 'Kuttichira', blurb: 'The Mishkal Mosque and its tank', x: 1300, y: 2750, w: 1900, h: 550 },
  { id: 'beypore', name: 'Beypore', blurb: 'The Chaliyar river and the uru yard', x: 0, y: 3300, w: 4700, h: 700 },
  { id: 'hills', name: 'Western Ghats', blurb: 'Forested hills rising to the east', x: 4700, y: 0, w: 1300, h: 4000 },
];

const project = (id, label, accent, x, y) => ({ id, kind: 'project', label, accent, x, y, w: 340, h: 220, door: [x + 170, y + 250] });
// Auto-rickshaw stand: x/y is the centre of the rickshaw, the door is just below it. Keep stands beside a road (about 72 px from its centre line).
const stand = (district, x, y) => ({
  id: 'stand-' + district, kind: 'stand', district, label: DISTRICTS.find((d) => d.id === district).name,
  accent: '#facc15', x: x - 36, y: y - 22, w: 72, h: 44, door: [x, y + 58],
});

// ---- roads ------------------------------------------------------------------------------------
// Roads are polylines that bend and branch like real ones, not a grid. Beach Road follows the coast, Mavoor Road runs east
// from the Beach Road junction through Mananchira and SM Street into the hills, the highway is the inland bypass, and the
// rest are short spurs off those (Elathur, the temple road, Project lane, Work street, Kuttichira, Beypore).
const BEACH_ROAD = [[1280, 640], [1330, 1000], [1370, 1300], [1400, 1500], [1430, 1800], [1450, 1950], [1450, 2100], [1430, 2500], [1390, 2800], [1380, 2950], [1400, 3250], [1450, 3560], [1500, 3750], [1560, 3900]];
export const ROADS = [
  { id: 'beach', pts: BEACH_ROAD },
  { id: 'mavoor', pts: [[1450, 1950], [3600, 1950], [3950, 1920], [4400, 1990], [4800, 1940], [5200, 1950]] },
  { id: 'highway', pts: [[3600, 300], [3600, 3500]] },
  { id: 'elathur', pts: [[1370, 1300], [1900, 1290], [2500, 1250], [3000, 1210], [3600, 1140]] },
  { id: 'temple', pts: [[2470, 1950], [2450, 2250], [2480, 2500], [2520, 2700], [2730, 2745], [3600, 2745]] },
  { id: 'project', pts: [[3600, 700], [3870, 693], [4000, 690], [4450, 705], [4800, 740]] },
  { id: 'project-doors', pts: [[3870, 650], [3870, 693]] }, { id: 'project-doors-2', pts: [[4450, 650], [4450, 705]] },
  { id: 'work', pts: [[3600, 2900], [3920, 2925], [4000, 2930], [4400, 2915], [4520, 2915], [4650, 2935]] },
  { id: 'work-doors', pts: [[3920, 2730], [3920, 2925]] }, { id: 'work-doors-2', pts: [[4520, 2730], [4520, 2915]] },
  { id: 'kuttichira', pts: [[1380, 2950], [1650, 3000], [1800, 3040]] },
  { id: 'beypore', pts: [[1450, 3560], [1700, 3585], [2040, 3600]] },
  { id: 'church', pts: [[3600, 3440], [3800, 3440], [4150, 3440]] },
];
// Road segments [x1, y1, x2, y2]
export const PATHS = ROADS.flatMap((r) => r.pts.slice(1).map((p, i) => [r.pts[i][0], r.pts[i][1], p[0], p[1]]));

// The nearest point on a polyline to (hx, hy).
function projectOnPolyline(pts, hx, hy) {
  let best = null;
  for (let i = 1; i < pts.length; i++) {
    const [x1, y1] = pts[i - 1], [x2, y2] = pts[i], dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((hx - x1) * dx + (hy - y1) * dy) / l)), px = x1 + dx * t, py = y1 + dy * t, d = Math.hypot(px - hx, py - hy);
    if (!best || d < best.d) best = { d, x: px, y: py };
  }
  return best;
}

// The bus line: Beypore up Beach Road to the junction, along Mavoor Road to the highway, down the highway, out along Work street.
export const BUS_ROUTE = [[1450, 3560], [1400, 3250], [1380, 2950], [1390, 2800], [1430, 2500], [1450, 2100], [1450, 1950], [3600, 1950], [3600, 2900], [3920, 2925], [4000, 2930], [4400, 2915]];
// Bus stops sit on the route; the shelter is beside the road. side: w = west, n = north, e = east of the road.
const BUS_STOPS_DEF = [
  { id: 'bus-beypore', name: 'Beypore', hx: 1440, hy: 3500, side: 'w' },
  { id: 'bus-beach', name: 'Kozhikode Beach', hx: 1430, hy: 2400, side: 'w' },
  { id: 'bus-square', name: 'Mananchira Square', hx: 1900, hy: 1950, side: 'n' },
  { id: 'bus-sm', name: 'SM Street', hx: 3100, hy: 1950, side: 'n' },
  { id: 'bus-highway', name: 'Highway', hx: 3600, hy: 2400, side: 'e' },
  { id: 'bus-work', name: 'Work street', hx: 4300, hy: 2920, side: 'n' },
].map((h) => { const p = projectOnPolyline(BUS_ROUTE, h.hx, h.hy); return { id: h.id, name: h.name, x: Math.round(p.x), y: Math.round(p.y), side: h.side }; });
function busShelter(b) {
  const w = 54, h = 34;
  const base = { id: b.id, kind: 'busstop', side: b.side, label: b.name + ' bus stop', accent: '#38bdf8', w, h };
  if (b.side === 'w') return { ...base, x: b.x - 112, y: b.y - 34, door: [b.x - 54, b.y + 30] };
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
  { id: 'smstreet', kind: 'landmark', small: true, label: 'SM Street', accent: '#f59e0b', x: 2540, y: 2112, w: 70, h: 34, door: [2575, 2174] },
  { id: 'thali', kind: 'landmark', label: 'Thali Temple', accent: '#d97706', x: 2810, y: 2380, w: 300, h: 200, door: [2960, 2620] },
  { id: 'mishkal', kind: 'landmark', label: 'Mishkal Mosque', accent: '#0f766e', x: 1890, y: 2860, w: 300, h: 150, door: [2040, 3046] },
  { id: 'lighthouse', kind: 'landmark', label: 'Lighthouse', accent: '#ef4444', x: 1240, y: 1700, w: 110, h: 110, door: [1295, 1852] },
  { id: 'church', kind: 'landmark', label: 'Church', accent: '#94a3b8', x: 3700, y: 3230, w: 200, h: 160, door: [3800, 3440] },
  { id: 'tnt', kind: 'landmark', label: 'T nd T', accent: '#dc2626', x: 4100, y: 1700, w: 280, h: 140, door: [4240, 1882] },
  { id: 'foodstreet', kind: 'landmark', small: true, label: 'Kozhikode food', accent: '#f97316', x: 3250, y: 2110, w: 70, h: 34, door: [3285, 2172] },
  { id: 'beypore', kind: 'landmark', label: 'Beypore Uru Yard', accent: '#b45309', x: 1920, y: 3380, w: 240, h: 160, door: [2040, 3600] },
  ...BUS_STOPS_DEF.map((b) => busShelter(b)),
  stand('projects', 4780, 650),
  stand('paddy', 2000, 1215),
  stand('beach', 1354, 2200),
  stand('square', 2270, 1878),
  stand('market', 3780, 1870),
  stand('kuttichira', 1560, 2915),
  stand('beypore', 1520, 3440),
  stand('work', 4050, 2860),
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

// How wide a river is at x: broad where it opens into the sea (an estuary), and a little irregular along its length.
export function riverWidth(rv, x) {
  const flare = Math.max(0, 1 - (x - 960) / 700);
  return rv.w * (1 + 0.55 * flare * flare + 0.1 * Math.sin(x / 230 + rv.pts[0][0]));
}

// Pools with stone edges (solid): Mananchira Tank and the square tank at Mishkal Mosque.
export const WATER = [
  { id: 'tank', x: 1950, y: 1480, w: 400, h: 220, r: 60 },
  { id: 'mishkal', x: 1960, y: 3080, w: 160, h: 100, r: 14 },
];
// The paved temple ground (maidanam) in front of Thali Temple, where the pooram gathers. Walkable.
export const TEMPLE_GROUND = { x: 2570, y: 2664, w: 780, h: 186 };

// Kids' football on the beach sand (decoration, not solid).
export const PITCH = { x: 1040, y: 1940, w: 280, h: 170 };

// A small hash that gives the same number for the same (n, k) everywhere, so clients agree on random-looking events.
export const hash01 = (n, k) => { let h = (Math.imul(n | 0, 0x9e3779b1) ^ Math.imul(k | 0, 0x85ebca6b)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297a2d39) >>> 0; h ^= h >>> 15; return (h >>> 0) / 4294967296; };

// The churchyard beside the church: a walled patch of grass you can walk through, with a gate on the road side.
export const GRAVEYARD = { x: 3940, y: 3205, w: 360, h: 185 };
export const GRAVES = (() => {
  const out = [], gx = GRAVEYARD.x + GRAVEYARD.w / 2;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) {
    const x = GRAVEYARD.x + 34 + c * 41 + (hash01(r * 8 + c, 1) - 0.5) * 8, y = GRAVEYARD.y + 44 + r * 33 + (hash01(r * 8 + c, 2) - 0.5) * 6;
    if (Math.abs(x - gx) < 26) continue; // the path from the gate
    out.push({ x: Math.round(x), y: Math.round(y), kind: Math.floor(hash01(r * 8 + c, 3) * 3), lean: (hash01(r * 8 + c, 4) - 0.5) * 0.14 });
  }
  return out;
})();
// Ghosts in the churchyard: a few seconds to half a minute of one, every so often, more likely at night and in fog or rain.
// A pure function of the clock, so everyone who is looking sees the same one. bias is 0 (day) to 1 (deep night).
export const GHOST = { slot: 36 };
export function ghostsAt(nowMs, bias = 0) {
  const t = nowMs / 1000, n0 = Math.floor(t / GHOST.slot), out = [];
  for (let n = n0 - 1; n <= n0; n++) {
    if (hash01(n, 11) > 0.12 + 0.8 * Math.max(0, Math.min(1, bias))) continue;
    const born = n * GHOST.slot + hash01(n, 12) * (GHOST.slot - 4), life = 16 + hash01(n, 13) * 10, age = t - born;
    if (age < 0 || age > life) continue;
    const g = GRAVES[Math.floor(hash01(n, 14) * GRAVES.length)];
    out.push({ id: n, x: g.x, y: g.y, p: age / life, kind: Math.floor(hash01(n, 15) * 3), seed: hash01(n, 16) });
  }
  return out;
}

// SM Street gateway: two pillars either side of the east-west road.
export const ARCHES = [{ x: 2540, y: 1950 }];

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
        const half = riverWidth(rv, p[0]) / 2 + 40;
        if (Math.abs(x2 - x1) <= Math.abs(y2 - y1)) out.push({ x: Math.round(p[0] - 34), y: Math.round(p[1] - half), w: 68, h: Math.round(half * 2) });
        else out.push({ x: Math.round(p[0] - half), y: Math.round(p[1] - 34), w: Math.round(half * 2), h: 68 });
      }
    }
  }
  return out;
})();

// Paddy plots (walkable, no trees), either side of the Korapuzha.
export const PADDY = (() => {
  const out = [];
  // north of the river only: the Elathur road and the tank lawn take the south bank
  for (let i = 0; i < 6; i++) out.push({ x: 1700 + i * 290, y: 690, w: 250, h: 150 });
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
  for (const rv of RIVERS) for (let i = 1; i < rv.pts.length; i++) d = Math.min(d, distToSeg(x, y, [rv.pts[i - 1][0], rv.pts[i - 1][1], rv.pts[i][0], rv.pts[i][1]]) - riverWidth(rv, (rv.pts[i - 1][0] + rv.pts[i][0]) / 2) / 2);
  for (const w of WATER) { const dx = Math.max(w.x - x, 0, x - (w.x + w.w)), dy = Math.max(w.y - y, 0, y - (w.y + w.h)); d = Math.min(d, Math.hypot(dx, dy) - (dx === 0 && dy === 0 ? 1 : 0)); }
  return d;
}

// What each placed thing really looks like (not just its solid footprint), so trees keep clear of signs and labels.
// [left, up, right, down] margins around the footprint. blueprint.js checks these against the drawing code.
export const ZONE_REACH = {
  oppam: [40, 20, 40, 22], 'club-travalet': [95, 10, 180, 10], 'finance-app': [62, 50, 75, 16], unitide: [95, 30, 110, 16],
  guestbook: [3, 26, 3, 6], chai: [12, 4, 12, 14], scores: [0, 0, 0, 14],
  church: [10, 100, 10, 10], tnt: [20, 64, 20, 22], thali: [10, 70, 10, 20], mishkal: [5, 58, 5, 8], lighthouse: [10, 236, 10, 12], beypore: [12, 40, 12, 20],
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
  ...ZONES.map(zoneBox), ...SIGNS.map(signBox), PITCH, { x: GRAVEYARD.x - 20, y: GRAVEYARD.y - 20, w: GRAVEYARD.w + 40, h: GRAVEYARD.h + 40 },
  { x: 2550, y: 2540, w: 820, h: 330 }, // the temple ground and the forecourt, where the pooram gathers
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
  ...ZONES.filter((z) => !z.small).map(({ x, y, w, h }) => ({ x, y, w, h, big: true })), // the small info boards are not drawn in 3D, so they are not walls either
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
      if (distToSeg(x, y, [rv.pts[i - 1][0], rv.pts[i - 1][1], rv.pts[i][0], rv.pts[i][1]]) < riverWidth(rv, (rv.pts[i - 1][0] + rv.pts[i][0]) / 2) / 2 - 12 + r) return true;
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
export const BUS = { count: 2, speed: 240, dwell: 12, layover: 80 }; // px per second, seconds at each stop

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
const ONE_WAY = BUS_STOPS.length * BUS.dwell + BUS.layover + (STOP_S[STOP_S.length - 1] - STOP_S[0]) / BUS.speed;
export const BUS_CYCLE = ONE_WAY * 2;
const ORDER_F = [...BUS_STOPS.keys()], ORDER_R = [...BUS_STOPS.keys()].reverse();
const U_ARRIVE = ONE_WAY - BUS.dwell - BUS.layover; // trip time at which the bus reaches the last stop

// ---- Road works on the bus route (PWD) ----------------------------------------------------------
// Every few minutes a work crew turns up at a random spot on the bus route between two stops, digs or patches potholes for
// 30-70 seconds and leaves. A bus that comes to it waits short of the barricade until the crew has gone, then carries on; the
// late arrival is absorbed by the long layover at the end of the line, so the timetable is back to normal on the next trip.
// Auto-rickshaws take their own way through and are not held up. Works are a pure function of the clock, like everything else.
export const ROADWORK = { slot: 300, chance: 0.7, minDur: 30, maxDur: 70, gap: 150 };
const WORK_SEGS = [];
for (let i = 0; i < BUS_STOPS.length - 1; i++) if (Math.abs(STOP_S[i + 1] - STOP_S[i]) >= 520) WORK_SEGS.push(i);
export function roadworkSlot(n) {
  if (!WORK_SEGS.length || hash01(n, 1) > ROADWORK.chance) return null;
  const i = WORK_SEGS[Math.floor(hash01(n, 2) * WORK_SEGS.length)], f = 0.3 + 0.4 * hash01(n, 3);
  const s = STOP_S[i] + (STOP_S[i + 1] - STOP_S[i]) * f, dur = ROADWORK.minDur + (ROADWORK.maxDur - ROADWORK.minDur) * hash01(n, 4);
  const w0 = n * ROADWORK.slot + 5 + hash01(n, 5) * (ROADWORK.slot - dur - 10), p = routePoint(s);
  return { n, seg: i, s, dir: Math.sign(STOP_S[i + 1] - STOP_S[i]), w0, w1: w0 + dur, x: p.x, y: p.y, ang: p.ang, kind: ['dig', 'patch', 'leak'][Math.floor(hash01(n, 6) * 3)] };
}
// Works to draw at a time (ms), including a few seconds either side for the crew to arrive and pack up.
export function activeRoadworks(nowMs, lead = 8) {
  const t = nowMs / 1000, n = Math.floor(t / ROADWORK.slot), out = [];
  for (let m = n - 1; m <= n + 1; m++) { const w = roadworkSlot(m); if (w && t >= w.w0 - lead && t <= w.w1 + lead) out.push(w); }
  return out;
}
// How far into a trip (s) a bus travelling fwd (or back) is when it reaches route distance sB, between stops seg and seg + 1.
function tripTimeAt(fwd, seg, sB) {
  const n = BUS_STOPS.length, order = fwd ? ORDER_F : ORDER_R;
  let t = 0;
  for (let k = 0; k < n - 1; k++) {
    t += BUS.dwell;
    const a = STOP_S[order[k]], b = STOP_S[order[k + 1]];
    if (Math.min(order[k], order[k + 1]) === seg) return t + Math.abs(sB - a) / BUS.speed;
    t += Math.abs(b - a) / BUS.speed;
  }
  return null;
}
// The bus as the timetable has it at trip time u (seconds into a one-way trip).
function tripState(fwd, u) {
  const n = BUS_STOPS.length, order = fwd ? ORDER_F : ORDER_R;
  let t = u;
  for (let k = 0; k < n; k++) {
    const idx = order[k], dw = BUS.dwell + (k === n - 1 ? BUS.layover : 0);
    if (t < dw) { const p = routePoint(STOP_S[idx]); return { x: p.x, y: p.y, ang: fwd ? p.ang : p.ang + Math.PI, state: 'dwell', stop: idx, fwd, next: order[k + 1] ?? idx }; }
    t -= dw;
    if (k < n - 1) {
      const nx = order[k + 1], dist = Math.abs(STOP_S[nx] - STOP_S[idx]), time = dist / BUS.speed;
      if (t < time) { const s = STOP_S[idx] + Math.sign(STOP_S[nx] - STOP_S[idx]) * t * BUS.speed, p = routePoint(s); return { x: p.x, y: p.y, ang: fwd ? p.ang : p.ang + Math.PI, state: 'move', stop: -1, fwd, next: nx }; }
      t -= time;
    }
  }
  const p = routePoint(STOP_S[order[n - 1]]);
  return { x: p.x, y: p.y, ang: fwd ? p.ang : p.ang + Math.PI, state: 'dwell', stop: order[n - 1], fwd, next: order[n - 1] };
}

// Where bus i is at a time (ms): { x, y, ang, state: 'dwell' | 'move' | 'hold', stop (index, while dwelling), fwd, next }.
// 'hold' means it is standing in the road, held up by works.
export function busState(nowMs, i) {
  const real = nowMs / 1000, shift = (i * BUS_CYCLE) / BUS.count, m = Math.floor((real + shift) / ONE_WAY);
  const R0 = m * ONE_WAY - shift, fwd = ((m % 2) + 2) % 2 === 0, el = real - R0; // el: seconds since this trip began on the clock
  // the works this trip meets, in the order the bus reaches them
  const hits = [];
  for (let k = Math.floor(R0 / ROADWORK.slot) - 1, k1 = Math.floor((R0 + ONE_WAY + BUS.layover) / ROADWORK.slot) + 1; k <= k1; k++) {
    const w = roadworkSlot(k); if (!w) continue;
    const u = tripTimeAt(fwd, w.seg, fwd ? w.s - w.dir * ROADWORK.gap : w.s + w.dir * ROADWORK.gap);
    if (u != null) hits.push({ w, u });
  }
  hits.sort((a, b) => a.u - b.u);
  let late = 0;
  for (const { w, u } of hits) {
    const at = R0 + u + late; // when the bus gets there, running late by what it has waited so far
    if (at < w.w0 || at >= w.w1) continue;
    const wait = Math.min(w.w1 - at, BUS.layover - late);
    if (wait <= 0) continue;
    if (real < at) break;
    if (real < at + wait) return { ...tripState(fwd, u), state: 'hold' };
    late += wait;
  }
  let u = el - late;
  if (u >= U_ARRIVE) u = el; // it has arrived: the lateness is taken out of the layover
  return tripState(fwd, Math.min(u, ONE_WAY - 1e-6));
}

// The stop whose bus is standing within reach of a point (so walking up to the bus itself works, not only to the shelter).
export const BUS_REACH = 120;
export function busStopNear(x, y, nowMs) {
  for (let b = 0; b < BUS.count; b++) {
    const st = busState(nowMs, b);
    if (st.state === 'dwell' && Math.hypot(st.x - x, st.y - y) < BUS_REACH) return ZONES.find((z) => z.id === BUS_STOPS[st.stop].id) || null;
  }
  return null;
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

// ---- Pooram at Thali Temple --------------------------------------------------------------------
// Every 15 minutes, for 5 minutes, the temple road in front of Thali Temple becomes a pooram: three caparisoned elephants and a
// melam of drummers walk in, take their places facing each other (the umbrella exchange, kudamattam, happens between them) and
// walk out again at the end. Like the buses, positions are a pure function of the clock, so every browser agrees.
export const POORAM = { period: 900, duration: 300, enter: 28, from: 2600, to: 3330, y: 2735 };
// Timed events run on the clock; an admin can shift the clock for one of them to start it now or stop it. Everyone gets the shifts.
export const SIM = { pooramShift: 0, chaseShift: 0, pooramHold: 0 };
export function pooramState(nowMs, force = false) {
  const t = (nowMs - SIM.pooramShift) / 1000, phase = ((t % POORAM.period) + POORAM.period) % POORAM.period;
  const active = force || phase < POORAM.duration;
  const into = force ? ((t % POORAM.duration) + POORAM.duration) % POORAM.duration : phase;
  return { active, into, nextInMs: active ? 0 : (POORAM.period - phase) * 1000 };
}
// Everyone in the pooram: where they stand (x, row = sideways offset on the road), which way they face, and where they come in from.
// where the melam stands (the middle of its arcs) and the three arcs: radius from that point, half-width in degrees, how many, what they play
export const MELAM_C = { x: 2960, y: 2835 };
export const MELAM_ARCS = [{ r: 140, span: 30, n: 4, inst: 'kombu' }, { r: 100, span: 46, n: 4, inst: 'chenda' }, { r: 64, span: 56, n: 4, inst: 'chenda' }];
export const POORAM_CAST = [
  { kind: 'flag', x: 2604, row: -44, dir: 1, k: 0, start: -50 },
  { kind: 'flag', x: 3316, row: 44, dir: -1, k: 1, start: 3760 },
  // two teams face each other across the ground, as at the big Kerala poorams: two elephants a side, tightly lined
  { kind: 'elephant', x: 2690, row: -6, dir: 1, k: 0, start: 2060 },
  { kind: 'elephant', x: 2792, row: 4, dir: 1, k: 1, start: 2160 },
  { kind: 'elephant', x: 3230, row: -6, dir: -1, k: 2, start: 3760 },
  { kind: 'elephant', x: 3128, row: 4, dir: -1, k: 0, start: 3660 },
  // the melam stands between the two teams in three arcs round one centre, everyone facing in towards it: the kombu horns at the back,
  // then two ranks of chenda players, the front rank (nearest the centre) being the lead players
  ...MELAM_ARCS.flatMap((arc, ai) => Array.from({ length: arc.n }, (_, j) => {
    const th = arc.n === 1 ? 0 : (-arc.span + (2 * arc.span * j) / (arc.n - 1)) * (Math.PI / 180);
    const x = MELAM_C.x + arc.r * Math.sin(th), y = MELAM_C.y - arc.r * Math.cos(th);
    return { kind: 'drummer', inst: arc.inst, x: Math.round(x), row: Math.round(y - POORAM.y), dir: 1, face: Math.atan2(MELAM_C.y - y, MELAM_C.x - x), k: ai * 4 + j, start: 2100 + ai * 40 + j * 12 };
  })),
];
// Where one of them is at `into` seconds: walking in, standing in place, or walking out.
// The teams come in along the temple road: the west team from the north-west bend, the east team from the highway end.
const ROUTE_W = [[2470, 1000], [2470, 1950], [2450, 2250], [2480, 2500], [2520, 2700], [2730, 2745]], ROUTE_E = [[3600, 1400], [3600, 2745]];
const polyLen = (pts) => { let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return l; };
// Members of a team walk in single file: whoever has furthest to go leads, and each one behind waits LAG px of road longer,
// so they spread out along the road instead of arriving as one bunch.
const LAG = { elephant: 230, drummer: 60, flag: 90 };
const memberRoute = (m) => { const west = m.start < m.x, base = (west ? ROUTE_W : ROUTE_E).filter((p) => (west ? p[0] < m.x : p[0] > m.x)); return [...base, [m.x, POORAM.y + m.row]]; }; // only the road up to my place, so nobody overshoots and doubles back
function queueLag(m) {
  const west = m.start < m.x, mine = polyLen(memberRoute(m)); let lag = 0;
  for (const o of POORAM_CAST) {
    if ((o.start < o.x) !== west || o === m) continue;
    const theirs = polyLen(memberRoute(o));
    if (theirs > mine || (theirs === mine && POORAM_CAST.indexOf(o) < POORAM_CAST.indexOf(m))) lag += LAG[o.kind] || 60; // everyone ahead of me adds to my wait
  }
  return lag;
}
export function pooramAt(into, m) {
  const f0 = into < POORAM.enter ? into / POORAM.enter : into > POORAM.duration - POORAM.enter ? (POORAM.duration - into) / POORAM.enter : 1;
  const f = Math.max(0, Math.min(1, f0)), e = f * f * (3 - 2 * f), walking = f > 0.001 && f < 0.999, entering = into < POORAM.enter;
  const pts = memberRoute(m), segs = [];
  let total = 0; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(l); total += l; }
  const lag = queueLag(m);
  let d = Math.max(0, Math.min(total, e * (total + lag) - lag)), i = 0; while (i < segs.length - 1 && d > segs[i]) { d -= segs[i]; i++; }
  const a = pts[i], b = pts[i + 1], q = segs[i] ? Math.min(1, d / segs[i]) : 1;
  let ang = Math.atan2(b[1] - a[1], b[0] - a[0]); if (!entering && walking) ang += Math.PI;
  const moving = walking && (e * (total + lag) - lag) > 0 && (e * (total + lag) - lag) < total;
  return {
    x: a[0] + (b[0] - a[0]) * q, y: a[1] + (b[1] - a[1]) * q, moving, ang,
    dir: moving ? (Math.cos(ang) >= 0 ? 1 : -1) : m.dir,
    face: moving || m.face === undefined ? undefined : m.face, // standing members turn to face their centre
  };
}

// ---- ATM robbery chase (a cartoon event) -------------------------------------------------------------
// Every 5 minutes a thief grabs the cash at the Finance App ATM and runs down the roads. Police chase him; if a
// player gets to him first and catches him they earn coins. Positions are a pure function of the clock, so the only thing the
// server remembers is whether (and when) the thief was caught.
export const CHASE = { period: 300, offset: 120, alarm: 6, thiefSpeed: 185, policeSpeed: 170, hold: 14, reward: 10, catchRange: 90 };
const FIN = ZONES.find((z) => z.id === 'finance-app');
export const ATM = { x: FIN.x + FIN.w + 47, y: FIN.y + FIN.h + 34 };
export const CHASE_ROAD = [[4650, 722], [4450, 705], [4000, 690], [3870, 693], [3600, 700], [3600, 1950], [2300, 1950]];
const CHASE_SEGS = CHASE_ROAD.slice(1).map((p, i) => Math.hypot(p[0] - CHASE_ROAD[i][0], p[1] - CHASE_ROAD[i][1]));
const CHASE_LEN = CHASE_SEGS.reduce((a, b) => a + b, 0);
const ATM_S = CHASE_SEGS[0] + Math.hypot(ATM.x - 4450, 693 - 705) * 0 + Math.hypot(4450 - ATM.x, (705 - 692.9)); // distance along the road to the point below the ATM
const ATM_LEG = Math.hypot(ATM.x - ATM.x, 692.9 - ATM.y);
export function walkRoad(dist) {
  let d = Math.max(0, Math.min(CHASE_LEN, dist));
  for (let i = 0; i < CHASE_SEGS.length; i++) {
    if (d <= CHASE_SEGS[i] || i === CHASE_SEGS.length - 1) {
      const a = CHASE_ROAD[i], b = CHASE_ROAD[i + 1], f = d / CHASE_SEGS[i];
      return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, dir: b[0] >= a[0] ? 1 : -1, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    }
    d -= CHASE_SEGS[i];
  }
}
export function chaseState(nowMs) {
  const per = CHASE.period * 1000, rel = nowMs - CHASE.offset * 1000 - SIM.chaseShift, id = Math.floor(rel / per), t = (rel - id * per) / 1000;
  return { id, t };
}
// Where everyone is. caughtT is the time (seconds into the event) a player caught him, or null.
export function chaseActors(t, caughtT) {
  const arrive = CHASE.alarm + (CHASE_LEN - ATM_S + ATM_LEG) / CHASE.thiefSpeed;
  const end = caughtT != null ? caughtT : arrive;
  const phase = t < CHASE.alarm ? 'alarm' : t < end ? 'run' : t < end + CHASE.hold ? 'held' : 'idle';
  const tt = Math.min(t, end);
  const run = Math.max(0, (tt - CHASE.alarm) * CHASE.thiefSpeed);
  const sThief = run < ATM_LEG ? ATM_S : ATM_S + (run - ATM_LEG);
  const thief = run < ATM_LEG ? { x: ATM.x, y: ATM.y + (692.9 - ATM.y) * (run / (ATM_LEG || 1)), dir: -1, ang: Math.atan2(692.9 - ATM.y, 0) } : { ...walkRoad(sThief), };
  if (phase === 'alarm') { thief.x = ATM.x; thief.y = ATM.y; thief.ang = Math.atan2(692.9 - ATM.y, 0); }
  const police = [0].map((k) => { // one jeep, kept well back from the bicycle
    const s = Math.max(0, Math.min((t - (CHASE.alarm - 5)) * CHASE.policeSpeed - k * 110, sThief - 260 - k * 110));
    return { ...walkRoad(s), dir: walkRoad(s).dir };
  });
  return { phase, thief, police, arrive, state: caughtT != null ? 'caught' : phase === 'held' ? 'arrested' : phase };
}

// ---- road routing (auto-rickshaw rides follow the roads) -------------------
// Roads that rickshaw rides may use (autos go where they like: road works never close a road to them).
const DRIVEABLE = PATHS;

function nearestOnRoad(x, y) {
  let best = null;
  DRIVEABLE.forEach(([x1, y1, x2, y2], i) => {
    const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / l));
    const px = x1 + dx * t, py = y1 + dy * t, d = Math.hypot(px - x, py - y);
    if (!best || d < best.d) best = { d, x: px, y: py, i, t };
  });
  return best;
}

// Polyline from a to b: straight onto the nearest road, along the roads, straight off again.
export function routeBetween(a, b) {
  const A = nearestOnRoad(a[0], a[1]), B = nearestOnRoad(b[0], b[1]);
  // every segment gets its two ends, every crossing or junction with another segment, and the start and end points
  const lists = DRIVEABLE.map((sg) => [[0, sg[0], sg[1]], [1, sg[2], sg[3]]]);
  const along = (sg, x, y) => { const dx = sg[2] - sg[0], dy = sg[3] - sg[1]; return ((x - sg[0]) * dx + (y - sg[1]) * dy) / (dx * dx + dy * dy || 1); };
  for (let i = 0; i < DRIVEABLE.length; i++) for (let j = i + 1; j < DRIVEABLE.length; j++) {
    const c = segInter([DRIVEABLE[i][0], DRIVEABLE[i][1]], [DRIVEABLE[i][2], DRIVEABLE[i][3]], [DRIVEABLE[j][0], DRIVEABLE[j][1]], [DRIVEABLE[j][2], DRIVEABLE[j][3]]);
    if (c) { lists[i].push([along(DRIVEABLE[i], c[0], c[1]), c[0], c[1]]); lists[j].push([along(DRIVEABLE[j], c[0], c[1]), c[0], c[1]]); }
  }
  lists[A.i].push([A.t, A.x, A.y]); lists[B.i].push([B.t, B.x, B.y]);
  const key = (p) => p[1].toFixed(1) + ',' + p[2].toFixed(1);
  const pos = new Map(), adj = new Map();
  const link = (p, q) => {
    const d = Math.hypot(p[1] - q[1], p[2] - q[2]);
    for (const [u, w] of [[p, q], [q, p]]) {
      pos.set(key(u), [u[1], u[2]]);
      if (!adj.has(key(u))) adj.set(key(u), []);
      adj.get(key(u)).push([key(w), d]);
    }
  };
  for (const list of lists) {
    list.sort((p, q) => p[0] - q[0]);
    for (let k = 1; k < list.length; k++) if (key(list[k - 1]) !== key(list[k])) link(list[k - 1], list[k]);
  }
  const start = key([0, A.x, A.y]), goal = key([0, B.x, B.y]);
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
  return { get: async (k) => m.get(k), put: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } };
}

// A returning player is recognised by a random device ID the browser keeps (no password). The Worker stores only a hash of it.
export const DEVICE_RE = /^[0-9a-f]{32,64}$/;

// ---------------------------------------------------------------------------
// Authoritative room. Transport-agnostic: each connection is { send(obj), close() }.
// ---------------------------------------------------------------------------
// ---- Shops and boosts --------------------------------------------------------------------------
// Coins are spent here. Every shop sells a few things to eat or wear, and each gives a short boost.
export const BUFFS = {
  speed: { label: 'Quick feet', hint: 'Walk 35% faster', mul: 1.35 },
  magnet: { label: 'Coin magnet', hint: 'Grab coins from further away', reach: 130 },
  double: { label: 'Double coins', hint: 'Every coin counts twice' },
};
export const STALL_NAMES = ['Halwa', 'Bakery', 'Cloth', 'Spices', 'Halwa', 'Banana chips', 'Pathiri', 'Fruit', 'Biryani', 'Halwa', 'Sulaimani', 'Cloth', 'Sweets', 'Bakery', 'Halwa', 'Chips'];
const it = (id, name, price, buff, secs, text) => ({ id, name, price, buff, secs, text });
export const SHOPS = {
  chai: { label: 'Sulaimani Kada', items: [it('sulaimani', 'Sulaimani chai', 3, 'speed', 90, 'Lemon, mint and a pinch of salt'), it('pazham', 'Pazhampori', 4, 'magnet', 90, 'Banana fritter, hot from the pan'), it('unnak', 'Unnakkaya', 5, 'double', 45, 'Sweet plantain with coconut')] },
  tnt: { label: 'T nd T', items: [it('shawaya', 'Shawaya plate', 8, 'speed', 120, 'Charcoal grilled, with khubz'), it('alfaham', 'Alfaham', 12, 'magnet', 150, 'Whole grilled chicken, mayo and all'), it('mojito', 'Mint mojito', 5, 'double', 60, 'Cold, with plenty of ice')] },
  foodstreet: { label: 'Kozhikode food street', items: [it('biryani', 'Kozhikode biryani', 10, 'double', 120, 'Short-grain rice, slow dum'), it('pathiri', 'Pathiri and chicken', 6, 'speed', 75, 'Rice flatbread, spicy curry'), it('mutta', 'Muttamala', 4, 'magnet', 60, 'Sweet egg threads')] },
  Halwa: { label: 'Halwa stall', items: [it('halwa', 'Kozhikode halwa', 6, 'double', 60, 'Chewy, sweet, nearly black')] },
  Bakery: { label: 'Bakery', items: [it('puff', 'Egg puff', 4, 'magnet', 60, 'Flaky and hot')] },
  Cloth: { label: 'Cloth stall', items: [it('mundu', 'Kasavu mundu', 15, 'double', 180, 'Cream cotton with a gold border')] },
  Spices: { label: 'Spice stall', items: [it('pepper', 'Black pepper pouch', 6, 'double', 60, 'Malabar pepper, freshly sorted')] },
  'Banana chips': { label: 'Banana chips', items: [it('chips', 'Banana chips', 3, 'magnet', 60, 'Fried in coconut oil')] },
  Chips: { label: 'Banana chips', items: [it('chips', 'Banana chips', 3, 'magnet', 60, 'Fried in coconut oil')] },
  Pathiri: { label: 'Pathiri stall', items: [it('pathiri2', 'Pathiri', 5, 'speed', 75, 'Soft rice flatbread')] },
  Fruit: { label: 'Fruit stall', items: [it('juice', 'Sugarcane juice', 3, 'speed', 45, 'Pressed while you wait')] },
  Biryani: { label: 'Biryani stall', items: [it('biryani2', 'Biryani', 10, 'double', 120, 'Short-grain rice, slow dum')] },
  Sweets: { label: 'Sweet stall', items: [it('sweet', 'Kozhikode sweets', 5, 'double', 45, 'A box of mixed mithai')] },
  Sulaimani: { label: 'Sulaimani stall', items: [it('sulaimani2', 'Sulaimani chai', 3, 'speed', 90, 'Lemon, mint and a pinch of salt')] },
};
const SHOP_ZONES = ['chai', 'tnt', 'foodstreet'];
// Which shop is the point (x, y) standing at? A building's zone, or the front of a market stall.
export function shopAt(x, y) {
  const z = zoneAt(x, y);
  if (z && SHOP_ZONES.includes(z.id)) return { id: z.id, label: SHOPS[z.id].label, items: SHOPS[z.id].items };
  for (const s of STALLS) {
    if (x > s.x - 30 && x < s.x + s.w + 30 && y > s.y - 40 && y < s.y + s.h + 70) {
      const name = STALL_NAMES[s.i % STALL_NAMES.length];
      return { id: 'stall' + s.i, label: SHOPS[name].label, items: SHOPS[name].items };
    }
  }
  return null;
}
export function buffActive(p, k, now) { return (p.buffs?.[k] || 0) > now; }

// The address a rate limit is kept for: an IPv4 address as it is, an IPv6 address by its /64 (one household or one host can hold
// billions of them), and one shared bucket when the Worker gave none, never a value the client chose.
export function rateKey(ip) {
  const a = String(ip || '').trim().toLowerCase();
  if (!a) return 'noip';
  if (!a.includes(':')) return a;
  const [head, tail = ''] = a.split('::'), h = head ? head.split(':') : [], t = tail ? tail.split(':') : [];
  const full = a.includes('::') ? [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t] : h;
  return full.slice(0, 4).map((g) => g.padStart(4, '0')).join(':') + '::/64';
}

// What an admin may change for the whole room, with the limits the server enforces.
export const SETTING_DEFAULTS = { pooram: false, double: false, ghosts: false, work: null, hour: null, priceMul: 1, coinEvery: 1200, maxCoins: 40, goldChance: 0.08, pooramShift: 0, chaseShift: 0 };
const SETTING_RULES = {
  pooram: (v) => !!v, double: (v) => !!v, ghosts: (v) => !!v,
  work: (v) => (['dig', 'patch', 'leak'].includes(v) ? v : null),
  hour: (v) => (v === null || v === '' ? null : Math.max(0, Math.min(23.99, Number(v)) || 0)),
  priceMul: (v) => Math.max(0.1, Math.min(10, Number(v) || 1)),
  coinEvery: (v) => Math.max(250, Math.min(30000, Math.round(Number(v)) || 1200)),
  maxCoins: (v) => Math.max(0, Math.min(150, Math.round(Number(v)) || 40)),
  goldChance: (v) => Math.max(0, Math.min(1, Number(v) || 0)),
};
export function applySim(st) { SIM.pooramShift = Number(st?.pooramShift) || 0; SIM.chaseShift = Number(st?.chaseShift) || 0; }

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
    this.chase = { id: -1, tc: null, by: null };
    this.adminToken = String(opts.adminToken || '');
    this.adminOpen = !!opts.adminOpen; // demo mode only: there is nothing to protect
    this.settings = { ...SETTING_DEFAULTS };
    this.audit = [];
    this.adminTries = new Map();
    this.mutes = new Map(); // device or address -> until (ms)
    this.weatherLock = 0;
  }

  setWeather(w, force = false) {
    if (!force && this.weatherLock > this.now()) return;
    const n = cleanWeather(w);
    if (JSON.stringify(n) === JSON.stringify(this.weather)) return;
    this.weather = n;
    this.broadcast({ t: 'weather', w: n });
  }

  async load() {
    this.guestbook = (await this.storage.get('guestbook')) || [];
    this.leaderboard = (await this.storage.get('leaderboard')) || [];
    this.settings = { ...SETTING_DEFAULTS, ...((await this.storage.get('settings')) || {}) };
    applySim(this.settings);
    this.audit = (await this.storage.get('audit')) || [];
  }

  online() {
    let n = 0;
    for (const p of this.players.values()) if (p.joined) n++;
    return n;
  }

  connect(conn, meta = {}) {
    const id = 'p' + (++this.seq).toString(36) + Math.random().toString(36).slice(2, 6);
    this.players.set(id, {
      id, conn, ip: String(meta.ip || '').slice(0, 64), joined: false, x: SPAWN.x, y: SPAWN.y, d: Math.PI / 2, name: '', color: 0, skin: 1, hair: 0, hc: 0, gear: 0, score: 0, wallet: 0, buffs: {},
      budget: 120, lastMoveAt: 0, lastChat: -Infinity, lastEmote: -Infinity, lastSign: -Infinity, travelUntil: 0, joining: false, device: null, visits: 1, firstAt: 0, profDirty: false, profSavedAt: 0,
      bucket: 0, bucketAt: 0, dirty: false, farDirty: false,
    });
    return id;
  }

  disconnect(id) {
    const p = this.players.get(id);
    if (!p) return;
    if (p.device && p.joined) this.saveProfile(p, this.now());
    this.players.delete(id);
    if (p.joined) {
      this.broadcast({ t: 'leave', id });
      this.broadcast({ t: 'sys', text: `${p.name} left` });
    }
  }

  pub(p) {
    return { id: p.id, name: p.name, color: p.color, k: [p.skin, p.hair, p.hc], g: p.gear, bf: Object.keys(p.buffs || {}).filter((k) => p.buffs[k] > this.now()), x: Math.round(p.x), y: Math.round(p.y), d: +p.d.toFixed(2), score: p.score };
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
      if (msg.t === 'hello' && !p.joining) { p.joining = true; this.join(p, msg, now); }
      return;
    }
    switch (msg.t) {
      case 'm': return this.move(p, msg, now);
      case 'chat': return this.chat(p, msg, now);
      case 'emote': return this.emote(p, msg, now);
      case 'grab': return this.grab(p, msg);
      case 'forget': return this.forget(p);
      case 'catch': return this.catchThief(p, now);
      case 'sign': return this.sign(p, msg, now);
      case 'travel': return this.travel(p, msg, now);
      case 'gear': return this.setGear(p, msg);
      case 'board': return this.board(p, msg, now);
      case 'buy': return this.buy(p, msg, now);
      case 'admin': return this.admin(p, msg, now);
      case 'ping': return p.conn.send({ t: 'pong', ts: msg.ts });
    }
  }

  join(p, msg, now) {
    const device = typeof msg.device === 'string' && DEVICE_RE.test(msg.device) ? msg.device : null;
    if (!device) return this.finishJoin(p, msg, now, null, null);
    // load what this device saved last time, then finish joining (the player may have left while we waited)
    return Promise.resolve(this.storage.get('p:' + device)).then(
      (saved) => { if (this.players.get(p.id) === p) this.finishJoin(p, msg, now, saved || null, device); },
      () => { if (this.players.get(p.id) === p) this.finishJoin(p, msg, now, null, null); },
    );
  }

  finishJoin(p, msg, now, saved, device) {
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
    // demo mode only: ?at=<place id> starts you at that place (for looking at things)
    if (this.adminOpen && typeof msg.at === 'string') { const z = ZONES.find((q) => q.id === msg.at), xy = msg.at.match(/^(\d+),(\d+)$/); if (z?.door) { p.x = z.door[0]; p.y = z.door[1] + 20; } else if (xy) { p.x = +xy[1]; p.y = +xy[2]; } }
    // a muted player stays muted if they reconnect, whatever name they use
    p.muted = [device && 'd:' + device, p.ip && 'a:' + rateKey(p.ip)].some((k) => k && (this.mutes.get(k) || 0) > now);
    // one live connection per device: a second tab replaces the first
    p.device = device;
    if (device) for (const o of [...this.players.values()]) {
      if (o !== p && o.device === device) {
        // the old tab may hold coins that were never saved yet: they are the truth, not the stale stored copy
        saved = { ...(saved || {}), score: o.score, wallet: o.wallet, buffs: o.buffs, joins: (saved?.joins ?? o.visits - 1), firstAt: saved?.firstAt ?? o.firstAt };
        try { o.conn.send({ t: 'err', text: 'You opened the lobby in another tab' }); o.conn.close(); } catch {} this.disconnect(o.id); }
    }
    p.visits = 1; p.firstAt = now;
    if (saved) {
      p.score = Math.max(0, Math.min(10_000_000, Math.floor(Number(saved.score)) || 0));
      p.wallet = Math.max(0, Math.min(10_000_000, Math.floor(Number(saved.wallet ?? saved.score)) || 0));
      for (const k of Object.keys(BUFFS)) { const u = Number(saved.buffs?.[k]); if (u > now && u < now + 3600_000) p.buffs[k] = u; }
      p.visits = (Math.floor(Number(saved.joins)) || 0) + 1;
      p.firstAt = Number(saved.firstAt) || now;
    }
    p.joined = true;
    p.lastMoveAt = now;
    const others = [...this.players.values()].filter((o) => o.joined && o.id !== p.id).map((o) => this.pub(o));
    p.conn.send({
      t: 'welcome', id: p.id, you: this.pub(p), players: others,
      wallet: p.wallet, buffs: p.buffs, st: this.settings, weather: this.weather, now, chase: this.chase.id === chaseState(now).id ? { id: this.chase.id, tc: this.chase.tc } : null, returning: !!saved, visits: p.visits, coins: [...this.coins.values()], guestbook: this.guestbook.slice(-40), leaderboard: this.leaderboard,
    });
    this.broadcast({ t: 'join', p: this.pub(p) }, p.id);
    this.broadcast({ t: 'sys', text: `${p.name} joined the lobby` }, p.id);
    if (p.score > 0) this.updateLeaderboard(p);
    this.saveProfile(p, now);
  }

  // What is remembered about a device: look, name and coins. Nothing about who the person is.
  saveProfile(p, now = this.now()) {
    if (!p.device) return;
    this.storage.put('p:' + p.device, { v: 1, name: p.name, color: p.color, skin: p.skin, hair: p.hair, hc: p.hc, gear: p.gear, score: p.score, wallet: p.wallet, buffs: p.buffs, joins: p.visits, firstAt: p.firstAt, lastAt: now });
    p.profDirty = false; p.profSavedAt = now;
  }

  // "Forget this device": delete what was saved and start again from nothing.
  forget(p) {
    if (p.device) { this.storage.delete?.('p:' + p.device); p.device = null; }
    p.score = 0; p.wallet = 0; p.buffs = {}; p.visits = 1;
    p.conn.send({ t: 'forgot' });
  }

  move(p, msg, now) {
    const x = Number(msg.x), y = Number(msg.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const dt = Math.min(1, Math.max(0, (now - p.lastMoveAt) / 1000));
    p.lastMoveAt = now;
    const sm = buffActive(p, 'speed', now) ? BUFFS.speed.mul : 1;
    p.budget = Math.min(160 * sm, p.budget + SPEED * sm * 1.5 * dt);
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
    if (p.muted) return p.conn.send({ t: 'err', text: 'You have been muted' });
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
    p.gear = g; p.profDirty = true;
    this.broadcast({ t: 'gear', id: p.id, g });
  }

  // Catch the thief of the ATM chase. Only the first catcher counts.
  catchThief(p, now) {
    const { id, t } = chaseState(now);
    const known = this.chase.id === id ? this.chase.tc : null;
    const a = chaseActors(t, known);
    if (a.phase !== 'run' || known != null) return p.conn.send({ t: 'err', text: known != null ? 'He has already been caught' : 'There is nobody to catch' });
    if (Math.hypot(a.thief.x - p.x, a.thief.y - p.y) > CHASE.catchRange + 30) return p.conn.send({ t: 'err', text: 'Too far, get closer' });
    this.chase = { id, tc: t, by: p.id };
    this.earn(p, CHASE.reward);
    this.updateLeaderboard(p);
    this.broadcast({ t: 'caught', id, tc: t, by: p.id, name: p.name, v: CHASE.reward, score: p.score, wallet: p.wallet });
  }

  // Public bus: board the bus waiting at the stop you are at, ride to a stop ahead of it.
  board(p, msg, now) {
    if (now < p.travelUntil) return p.conn.send({ t: 'err', text: 'You are already on your way' });
    const zone = busStopNear(p.x, p.y, now) || zoneAt(p.x, p.y);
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

  // ---- Hidden admin ----
  // Asked for by typing a command in the chat. The first time on a device needs the secret token; after that the device is
  // remembered. Every action is checked here on the server, and written to an audit log.
  async admin(p, msg, now) {
    const send = (o) => p.conn.send({ t: 'admin', ...o });
    if (msg.a === 'auth') {
      if (p.admin) return send({ ok: true, st: this.settings });
      // The limit is kept per connecting address (the Worker passes it in; a client cannot choose it), falling back to the device or
      // connection when there is none. One address cannot slow anyone else down, and the wrong-try list is capped in size.
      const key = rateKey(p.ip);
      if (this.adminOpen) p.admin = true;
      else if (p.device && (await this.storage.get('admin:' + p.device))) p.admin = true;
      else if (typeof msg.token === 'string' && msg.token && this.adminToken.length >= 12) { // a short secret is too guessable: use 12+ characters
        // Entries expire by age, never by being pushed out: when the table is full of recent offenders, new addresses wait.
        if (this.adminTries.size >= 2000) for (const [k, r] of this.adminTries) if (!r.fails.some((t) => now - t < 3_600_000)) this.adminTries.delete(k);
        let rec = this.adminTries.get(key);
        const shared = !rec && this.adminTries.size >= 2000; // a full table shares one strict bucket, so nobody is turned away outright
        if (!rec) { const k2 = shared ? 'overflow' : key; rec = this.adminTries.get(k2) || { fails: [], last: 0 }; this.adminTries.set(k2, rec); }
        rec.fails = rec.fails.filter((t) => now - t < 3_600_000);
        // Per address: 5 wrong tries in an hour, then one try per 10 s, doubling for every 2 more wrong tries, up to 10 minutes.
        const n = rec.fails.length, delay = Math.max(shared || key === 'overflow' ? 10_000 : 0, n < 5 ? 0 : Math.min(600_000, 10_000 * 2 ** Math.floor((n - 5) / 2)));
        // Room-wide, as a backstop against an attack spread over many addresses: past 200 wrong tries in an hour, one try per 10 s.
        this.adminFailLog = (this.adminFailLog || []).filter((t) => now - t < 3_600_000);
        const crowd = this.adminFailLog.length >= 200 && now - (this.adminLastTry || 0) < 10_000;
        if ((delay > 0 && now - rec.last < delay) || crowd) { if (rec.fails.length < 60) rec.fails.push(now); return send({ ok: false, need: 'token', wait: true }); }
        rec.last = now; this.adminLastTry = now;
        const want = this.adminToken, got = msg.token.slice(0, 256);
        let diff = want.length ^ got.length; // compare over the longer of the two so the length is not leaked by timing
        for (let i = 0; i < Math.max(want.length, got.length); i++) diff |= (want.charCodeAt(i) || 0) ^ (got.charCodeAt(i) || 0);
        if (diff !== 0) { if (rec.fails.length < 60) rec.fails.push(now); if (this.adminFailLog.length < 1000) this.adminFailLog.push(now); }
        if (diff === 0) {
          p.admin = true; if (!shared && key !== 'overflow') rec.fails = []; // a success only clears that address's own record
          if (p.device) this.storage.put('admin:' + p.device, 1);
        }
      }
      if (!p.admin) return send({ ok: false, need: 'token' });
      this.log(p, 'auth', '', now);
      return send({ ok: true, st: this.settings });
    }
    if (!p.admin) return; // anyone else gets silence: the menu is not supposed to exist
    const by = (id) => [...this.players.values()].find((q) => q.joined && q.id === id);
    const a = String(msg.a);
    switch (a) {
      case 'weather': {
        if (msg.kind === 'live') { this.weatherLock = 0; this.log(p, a, 'live', now); return send({ note: 'Live weather returns at the next update' }); }
        if (!WEATHER_KINDS.includes(msg.kind)) return;
        this.weatherLock = now + 30 * 60_000;
        this.setWeather({ kind: msg.kind, rain: msg.rain || 2, cloud: msg.kind === 'clear' ? 5 : 80, temp: this.weather.temp }, true);
        break;
      }
      case 'announce': {
        const text = this.filterText(cleanText(msg.text, 140));
        if (text) this.broadcast({ t: 'sys', text: 'Announcement: ' + text });
        break;
      }
      case 'give': {
        const q = msg.to === 'me' ? p : by(msg.to);
        const n = Math.max(-100000, Math.min(100000, Math.round(Number(msg.n)) || 0));
        if (!q || !n) return;
        q.wallet = Math.max(0, q.wallet + n); q.profDirty = true;
        q.conn.send({ t: 'wallet', wallet: q.wallet });
        break;
      }
      case 'coins': {
        const n = Math.max(1, Math.min(30, Math.round(Number(msg.n)) || 10));
        for (let i = 0; i < n; i++) {
          const [x, y] = randomWalkable(Math.random, 26, { x: p.x, y: p.y, r: 500 });
          const c = { id: 'c' + (++this.coinSeq).toString(36), x: Math.round(x), y: Math.round(y), v: msg.gold ? 5 : 1 };
          this.coins.set(c.id, c); this.broadcast({ t: 'coin+', c });
        }
        break;
      }
      case 'clearcoins': for (const c of [...this.coins.values()]) { this.coins.delete(c.id); this.broadcast({ t: 'coin-', id: c.id, by: null, v: 0, score: 0, wallet: 0 }); } break;
      case 'go': {
        const z = ZONES.find((q) => q.id === msg.to);
        if (!z?.door) return;
        p.x = z.door[0]; p.y = z.door[1] + 30; p.budget = 120; p.lastMoveAt = now; p.dirty = true;
        p.conn.send({ t: 'correct', x: p.x, y: p.y });
        break;
      }
      case 'bring': { const q = by(msg.id); if (!q || q === p) return; q.x = p.x + 40; q.y = p.y; q.budget = 120; q.lastMoveAt = now; q.dirty = true; q.conn.send({ t: 'correct', x: q.x, y: q.y }); break; }
      case 'kick': { const q = by(msg.id); if (!q || q === p || q.admin) return; q.conn.send({ t: 'err', text: 'You were removed from the lobby' }); try { q.conn.close(); } catch {} this.disconnect(q.id); break; }
      case 'pooram': case 'double': {
        this.settings[a] = !!msg.on;
        this.saveSettings();
        break;
      }
      case 'set': { // any one of the room-wide settings
        const rule = SETTING_RULES[msg.key]; if (!rule) return;
        this.settings[msg.key] = rule(msg.value);
        this.saveSettings(); break;
      }
      case 'pooramNow': this.settings.pooramShift = now % (POORAM.period * 1000); this.settings.pooram = false; this.settings.pooramHold = now + POORAM.duration * 1000; /* an admin start is not called off by rain or night */ applySim(this.settings); this.saveSettings(); break;
      case 'pooramStop': this.settings.pooramShift = now - (POORAM.duration + 5) * 1000; this.settings.pooram = false; applySim(this.settings); this.saveSettings(); break;
      case 'chaseNow': this.settings.chaseShift = (now - CHASE.offset * 1000) % (CHASE.period * 1000); this.chase = { id: -1, tc: null, by: null }; applySim(this.settings); this.saveSettings(); break;
      case 'wallet': { const q = msg.to === 'me' ? p : by(msg.to); if (!q) return; q.wallet = Math.max(0, Math.min(10_000_000, Math.round(Number(msg.n)) || 0)); q.profDirty = true; q.conn.send({ t: 'wallet', wallet: q.wallet }); break; }
      case 'buff': {
        const q = msg.to === 'me' ? p : by(msg.to), k = String(msg.buff), secs = Math.max(5, Math.min(3600, Math.round(Number(msg.secs)) || 120));
        if (!q || !BUFFS[k]) return;
        q.buffs[k] = Math.max(now, q.buffs[k] || 0) + secs * 1000; q.profDirty = true;
        q.conn.send({ t: 'bought', item: 'admin', name: 'Boost', buff: k, wallet: q.wallet, buffs: q.buffs });
        break;
      }
      case 'mute': {
        const q = by(msg.id); if (!q || q === p || q.admin) return;
        q.muted = !!msg.on;
        const keys = [q.device && 'd:' + q.device, q.ip && 'a:' + rateKey(q.ip)].filter(Boolean);
        for (const k of keys) { if (q.muted) this.mutes.set(k, now + 24 * 3600_000); else this.mutes.delete(k); }
        if (this.mutes.size > 500) for (const [k, u] of this.mutes) if (u < now) this.mutes.delete(k);
        q.conn.send({ t: 'err', text: q.muted ? 'You have been muted' : 'You can chat again' }); break;
      }
      case 'goto': { const q = by(msg.id); if (!q || q === p) return; p.x = q.x + 40; p.y = q.y; p.budget = 120; p.lastMoveAt = now; p.dirty = true; p.conn.send({ t: 'correct', x: p.x, y: p.y }); break; }
      case 'tpxy': { const x = Number(msg.x), y = Number(msg.y); if (!Number.isFinite(x) || !Number.isFinite(y) || blocked(x, y, 14)) return send({ note: 'That spot is blocked' }); p.x = x; p.y = y; p.budget = 120; p.lastMoveAt = now; p.dirty = true; p.conn.send({ t: 'correct', x, y }); break; }
      case 'clearguestbook': this.guestbook = []; this.storage.put('guestbook', this.guestbook); this.broadcast({ t: 'sys', text: 'The guestbook was cleared' }); break;
      case 'resetboard': this.leaderboard = []; this.storage.put('leaderboard', this.leaderboard); this.broadcast({ t: 'lb', leaderboard: this.leaderboard }); break;
      case 'list': return send({ players: [...this.players.values()].filter((q) => q.joined).map((q) => ({ id: q.id, name: q.name, score: q.score, wallet: q.wallet, admin: !!q.admin, muted: !!q.muted, me: q === p })), audit: this.audit.slice(-25) });
      case 'revoke': p.admin = false; if (p.device) this.storage.delete('admin:' + p.device); return send({ ok: false, note: 'Admin removed from this device' });
      default: return;
    }
    this.log(p, a, JSON.stringify({ ...msg, t: undefined, a: undefined }).slice(0, 120), now);
    send({ done: a, st: this.settings });
  }

  saveSettings() {
    this.storage.put('settings', this.settings);
    this.broadcast({ t: 'admin-state', st: this.settings });
  }

  log(p, action, detail, now) {
    this.audit.push({ at: now, who: p.name || p.id, action, detail });
    if (this.audit.length > 200) this.audit.splice(0, this.audit.length - 200);
    this.storage.put('audit', this.audit);
  }

  // Coins you pick up add to your wallet (what you can spend) and to your all-time score (what the board ranks).
  earn(p, v) {
    const n = (buffActive(p, 'double', this.now()) ? 2 : 1) * (this.settings.double ? 2 : 1) * v;
    p.score += n; p.wallet += n; p.profDirty = true;
    return n;
  }

  buy(p, msg, now) {
    const shop = shopAt(p.x, p.y);
    if (!shop || shop.id !== msg.shop) return p.conn.send({ t: 'err', text: 'Walk up to the shop first' });
    const item = shop.items.find((i) => i.id === msg.item);
    if (!item) return;
    const price = Math.max(1, Math.ceil(item.price * this.settings.priceMul));
    if (p.wallet < price) return p.conn.send({ t: 'err', text: `You need ${price - p.wallet} more coin${price - p.wallet > 1 ? 's' : ''}` });
    p.wallet -= price;
    p.buffs[item.buff] = Math.max(now, p.buffs[item.buff] || 0) + item.secs * 1000;
    p.profDirty = true;
    p.conn.send({ t: 'bought', item: item.id, name: item.name, buff: item.buff, wallet: p.wallet, buffs: p.buffs });
    this.broadcast({ t: 'buffs', id: p.id, bf: Object.keys(p.buffs).filter((k) => p.buffs[k] > now) }, p.id);
  }

  grab(p, msg) {
    const c = this.coins.get(msg.id);
    if (!c) return;
    if (Math.hypot(c.x - p.x, c.y - p.y) > PLAYER_R + COIN_R + 40 + (buffActive(p, 'magnet', this.now()) ? BUFFS.magnet.reach : 0)) return;
    this.coins.delete(c.id);
    this.earn(p, c.v);
    p.profDirty = true;
    this.broadcast({ t: 'coin-', id: c.id, by: p.id, v: c.v, score: p.score, wallet: p.wallet });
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
    for (const q of this.players.values()) if (q.profDirty && q.device && now - q.profSavedAt > 5000) this.saveProfile(q, now);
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

    if (this.online() > 0 && this.coins.size < this.settings.maxCoins && now - this.lastCoinAt > this.settings.coinEvery) {
      this.lastCoinAt = now;
      // Most coins land near someone, so a big map still has coins where people are.
      const joined = [...this.players.values()].filter((p) => p.joined);
      const p = joined[Math.floor(Math.random() * joined.length)];
      const [x, y] = Math.random() < 0.75 ? randomWalkable(Math.random, 26, { x: p.x, y: p.y, r: 900 }) : randomWalkable(Math.random, 26);
      const golden = Math.random() < this.settings.goldChance;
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

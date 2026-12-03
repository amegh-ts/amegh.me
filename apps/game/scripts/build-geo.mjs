// build-geo.mjs: fetches Kozhikode's real coast, rivers, main roads and a few landmark positions from OpenStreetMap (through an Overpass
// server) and writes src/game/core/geo.json: simplified polylines in game pixels. Data © OpenStreetMap contributors, ODbL.
//   node scripts/build-geo.mjs            (uses scripts/.cache if present; delete it to fetch again)
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';

const SERVERS = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const BBOX = [11.10, 75.66, 11.42, 75.98]; // south, west, north, east
const ORIGIN = { lat: 11.2588, lon: 75.7804 }; // Kozhikode Beach: the game's weather point, and the middle of the map's west edge
export const METRES_PER_PX = 1.5;
mkdirSync('scripts/.cache', { recursive: true });

async function overpass(name, query) {
  const file = `scripts/.cache/${name}.json`;
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  for (let attempt = 0; attempt < 8; attempt++) {
    const url = SERVERS[attempt % SERVERS.length];
    try {
      const res = await fetch(url, { method: 'POST', headers: { 'User-Agent': 'kozhikode-game-map/1.0', 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body: 'data=' + encodeURIComponent(query), signal: AbortSignal.timeout(150000) });
      const text = await res.text();
      if (text.trim().startsWith('{')) { writeFileSync(file, text); return JSON.parse(text); }
    } catch {}
    await new Promise((r) => setTimeout(r, 2500 * (attempt + 1)));
  }
  throw new Error('could not fetch ' + name);
}

const mx = (lon, lat) => (lon - ORIGIN.lon) * 111320 * Math.cos((ORIGIN.lat * Math.PI) / 180);
const my = (lat) => -(lat - ORIGIN.lat) * 110574;
const south = BBOX[0], west = BBOX[1], north = BBOX[2], east = BBOX[3];
const X0 = mx(west), Y0 = my(north); // top-left in metres
const px = (lat, lon) => [Math.round((mx(lon) - X0) / METRES_PER_PX), Math.round((my(lat) - Y0) / METRES_PER_PX)];

function simplify(pts, tol) { // Douglas-Peucker
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); let md = 0, mi = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1;
    for (let i = a + 1; i < b; i++) {
      const t = Math.max(0, Math.min(1, ((pts[i][0] - ax) * dx + (pts[i][1] - ay) * dy) / l)), d = Math.hypot(pts[i][0] - (ax + t * dx), pts[i][1] - (ay + t * dy));
      if (d > md) { md = d; mi = i; }
    }
    if (md > tol && mi > 0) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

const bb = BBOX.join(',');
const main = await overpass('main', `[out:json][timeout:120];(way["natural"="coastline"](${bb});way["waterway"~"^(river|canal)$"](${bb});way["highway"~"^(motorway|trunk|primary|secondary|tertiary)$"](${bb}););out geom;`);
const roads = [], rivers = [], coast = [];
for (const e of main.elements) {
  const t = e.tags || {}, pts = simplify((e.geometry || []).map((p) => px(p.lat, p.lon)), 6);
  if (pts.length < 2) continue;
  if (t.natural === 'coastline') coast.push(pts);
  else if (t.waterway) rivers.push({ name: t.name || null, kind: t.waterway, pts });
  else roads.push({ name: t.name || null, ref: t.ref || null, cls: t.highway, bridge: !!t.bridge, pts });
}
// landmarks: exact positions of what the game already has, looked up by name inside the city
const wanted = [
  ['beach', 'Kozhikode Beach', null, [ORIGIN.lat, ORIGIN.lon]],
  ['station', 'Kozhikode railway station', null, [11.24591, 75.78039]],
  ['smstreet', 'S M Street', null, [11.25086, 75.78156]],
  ['thali', 'Thali temple', null, [11.24771, 75.78722]],
  ['elathur', 'Elathur', null, [11.34361, 75.73854]],
];
const out = { origin: ORIGIN, metresPerPx: METRES_PER_PX, bbox: BBOX, size: { w: px(south, east)[0], h: px(south, east)[1] }, coast, rivers, roads, landmarks: Object.fromEntries(wanted.map(([id, name, , ll]) => [id, { name, lat: ll[0], lon: ll[1], pos: px(ll[0], ll[1]) }])), attribution: '© OpenStreetMap contributors, ODbL' };
writeFileSync('src/game/core/geo.json', JSON.stringify(out));
console.log('map', out.size.w, 'x', out.size.h, 'px at', METRES_PER_PX, 'm/px;', coast.length, 'coast ways,', rivers.length, 'rivers,', roads.length, 'roads,', roads.reduce((a, r) => a + r.pts.length, 0), 'road points');

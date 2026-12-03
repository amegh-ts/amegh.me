// build-layout.mjs: places every place of the game on the real map and writes src/game/core/layout.json. Each place is anchored at its real
// position (from geo.json) and moved to the nearest free spot: on dry land, clear of the roads and of the other places. Done offline, so the
// game itself does no searching.   node scripts/build-layout.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createGeoWorld, SegIndex, ROAD_W } from '../src/game/core/geo-world.js';
import { carveRects } from '../src/game/core/clear-land.js';
import { createRoadGraph } from '../src/game/core/road-graph.js';
import { zoneBox } from '../src/game/core/reach.js';

const geo = JSON.parse(readFileSync('src/game/core/geo.json', 'utf8')), G = createGeoWorld(geo), L = geo.landmarks;
let RG = null; // the road graph, made once the pooram ground is placed (its lanes are cut away)
const P = (k) => L[k].pos, placed = [];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---- free-spot search ----
// only the main roads keep places off them: a place may cover a minor lane
const MAJOR = new SegIndex(300); for (const r of geo.roads) if (['motorway', 'trunk', 'primary', 'secondary'].includes(r.cls)) for (let i = 1; i < r.pts.length; i++) MAJOR.add(r.pts[i - 1][0], r.pts[i - 1][1], r.pts[i][0], r.pts[i][1], { w: ROAD_W[r.cls] || 26 });
// every road, however small: for ground that must be clear of all of them (the pooram ground)
const ANY = new SegIndex(300); for (const r of geo.roads) for (let i = 1; i < r.pts.length; i++) ANY.add(r.pts[i - 1][0], r.pts[i - 1][1], r.pts[i][0], r.pts[i][1], { w: ROAD_W[r.cls] || 26 });
function anyRoadNear(x, y, margin) { const n = ANY.nearest(x, y, 90); return n && n.d < n.data.w / 2 + margin; }
function roadNear(x, y, margin) { const n = MAJOR.nearest(x, y, 90); return n && n.d < n.data.w / 2 + margin; }
const GAP = 52;
function boxFree(b, { allowRoad = false, margin = 12, wet = false, steep = 0.55, gap: gapOpt = 0, noRoad = false, endsNearRoad = 0 } = {}) {
  const xs = [], ys = []; for (let x = b.x - margin; x <= b.x + b.w + margin; x += 24) xs.push(x); xs.push(b.x + b.w + margin); for (let y = b.y - margin; y <= b.y + b.h + margin; y += 24) ys.push(y); ys.push(b.y + b.h + margin);
  for (const x of xs) for (const y of ys) {
    if (G.waterDist(x, y) < (wet ? -9999 : 30)) return false;
    if (!allowRoad && roadNear(x, y, 4)) return false;
    if (noRoad && anyRoadNear(x, y, 10)) return false;
  }
  if (G.elevation(b.x + b.w / 2, b.y + b.h / 2) > steep) return false;
  if (endsNearRoad) for (const ex of [b.x - 40, b.x + b.w + 40]) { const n = ANY.nearest(ex, b.y + b.h / 2, endsNearRoad + 40); if (!n || n.d > endsNearRoad) return false; } // both ends meet a road, so the teams walk in along it
  const gap = Math.max(margin, gapOpt); // small places keep a walkable gap between them (a player is 32 px wide)
  for (const o of placed) if (b.x < o.x + o.w + gap && b.x + b.w + gap > o.x && b.y < o.y + o.h + gap && b.y + b.h + gap > o.y) return false;
  return true;
}
// opts.zone = { id, kind, side } makes the search use the place's full footprint (sign, garden, pole) instead of just its walls
function place(id, ax, ay, w, h, opts = {}) {
  for (let r = 0; r <= 1400; r += 28) for (let k = 0; k < (r ? Math.max(8, Math.round(r / 20)) : 1); k++) {
    const a = (k / Math.max(1, Math.round(r / 20))) * Math.PI * 2 + (opts.turn || 0), cx = ax + Math.cos(a) * r, cy = ay + Math.sin(a) * r;
    const b = { x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), w, h }, fb = opts.zone ? zoneBox({ ...opts.zone, ...b }) : b;
    if (boxFree(fb, opts)) { if (!opts.keepFree) placed.push({ ...fb, id }); return b; }
  }
  throw new Error('no free spot for ' + id + ' near ' + ax + ',' + ay);
}
const door = (b, d = 36) => [Math.round(b.x + b.w / 2), b.y + b.h + d];

// ---- the plaza, the tank and the places round Mananchira ----
const M = P('mananchira');
const tankFoot = place('tank', M[0], M[1], 420, 280, { margin: 10 }), tank = { x: tankFoot.x + 60, y: tankFoot.y + 50, w: 300, h: 170 }; // the footprint includes its lawn
const plazaBox = place('plaza', M[0] + 60, M[1] + 380, 340, 340, { allowRoad: true });
const SPAWN = { x: plazaBox.x + 170, y: plazaBox.y + 170 }, PLAZA_R = 170;
const Z = [];
const zone = (id, kind, label, accent, b, extra = {}) => { Z.push({ id, kind, label, accent, x: b.x, y: b.y, w: b.w, h: b.h, door: extra.door || door(b), ...extra.rest }); return b; };
const near = (k, w, h, o = {}) => place(k, P(k)[0], P(k)[1], w, h, { ...o, zone: { id: k, kind: 'landmark' } });

// ---- landmarks ----
const thali = near('thali', 300, 200); zone('thali', 'landmark', 'Thali Temple', '#d97706', thali, { door: [thali.x + 150, thali.y + 240] });
const ground0 = place('temple-ground', thali.x + 150, thali.y + 200 + 84 + 93, 780, 186, { margin: 20, gap: GAP });
const mishkal = near('mishkal', 300, 150); zone('mishkal', 'landmark', 'Mishkal Mosque', '#0f766e', mishkal);
const mtankFoot = place('mishkal-tank', mishkal.x + 150, mishkal.y + 150 + 110, 184, 120), mtank = { x: mtankFoot.x + 12, y: mtankFoot.y + 10, w: 160, h: 100 };
const guest = place('guestbook', SPAWN.x, SPAWN.y - 330, 480, 74, { zone: { id: 'guestbook' }, gap: GAP }); zone('guestbook', 'guestbook', 'Guestbook', '#e11d48', guest);
zone('chai', 'about', 'Sulaimani Kada', '#f97316', place('chai', SPAWN.x + 330, SPAWN.y - 40, 140, 80, { zone: { id: 'chai' }, gap: GAP }));
zone('scores', 'leaderboard', 'Scoreboard', '#eab308', place('scores', SPAWN.x - 330, SPAWN.y + 60, 120, 80, { zone: { id: 'scores' }, gap: GAP }));
// how far each landmark moved from its real position
const moved = {};
// the lighthouse and the beach: on land, close to the shore
const lh = P('lighthouse'); let lhPos = null;
for (let r = 0; r < 600 && !lhPos; r += 20) for (let a = 0; a < 6.28 && !lhPos; a += 0.4) { const x = lh[0] + Math.cos(a) * r, y = lh[1] + Math.sin(a) * r, sd = G.seaDist(x, y); if (sd > 60 && sd < 400) { try { lhPos = place('lighthouse', x, y, 110, 110, { margin: 30, zone: { id: 'lighthouse' } }); } catch {} } }
zone('lighthouse', 'landmark', 'Lighthouse', '#ef4444', lhPos);
const BEACH = { x: lhPos.x + 55, y: lhPos.y + 55 };
const pitch = (() => { for (let r = 60; r < 900; r += 30) for (let a = 0; a < 6.28; a += 0.35) { const x = BEACH.x + Math.cos(a) * r, y = BEACH.y + Math.sin(a) * r, sd = G.seaDist(x, y); if (sd > 25 && sd < 260) { try { return place('pitch', x, y, 280, 170, { allowRoad: false, margin: 20 }); } catch {} } } throw new Error('no pitch'); })();
const church = near('church', 200, 160); zone('church', 'landmark', 'Church', '#94a3b8', church);
const yard = place('graveyard', church.x + 100 + 330, church.y + 80, 360, 185, { margin: 20 }); // beside the church
const smA = P('smstreet'); zone('tnt', 'landmark', 'T nd T', '#dc2626', place('tnt', smA[0] + 420, smA[1] - 160, 280, 140, { zone: { id: 'tnt' } }));
const beyp = P('beypore'); zone('beypore', 'landmark', 'Beypore Uru Yard', '#b45309', place('beypore', beyp[0] - 200, beyp[1] + 40, 240, 160, { margin: 24, zone: { id: 'beypore' } }));
// the four project buildings round the Cyberpark
const cp = P('cyberpark'), pj = (id, label, acc, i) => zone(id, 'project', label, acc, place(id, cp[0] + (i % 2 ? 330 : -330), cp[1] + (i > 1 ? 380 : -60), 340, 220, { margin: 16, gap: GAP, zone: { id, kind: 'project' } }), { door: undefined });
pj('oppam', 'Oppam', '#8b5cf6', 0); pj('club-travalet', 'Club Travalet', '#0ea5e9', 1); const fin = pj('finance-app', 'Finance App', '#22c55e', 2); pj('unitide', 'UniTide', '#f59e0b', 3);
const finZ = Z.find((z) => z.id === 'finance-app'), ATM = { x: finZ.x + finZ.w + 47, y: finZ.y + finZ.h + 34 };

// ---- the market: twelve stalls along the road by S M Street, in two rows ----
const stallRoad = G.roadIndex.nearest(smA[0], smA[1], 600), stalls = [];
const [sax, say, sbx, sby] = stallRoad.seg, tl = Math.hypot(sbx - sax, sby - say), tx = (sbx - sax) / tl, ty = (sby - say) / tl, nx = -ty, ny = tx;
for (let i = 0; i < 6; i++) for (const side of [1, -1]) {
  const cx = stallRoad.x + tx * (i - 2.5) * 150 + nx * side * 110, cy = stallRoad.y + ty * (i - 2.5) * 150 + ny * side * 110;
  const b = place('stall', cx, cy, 110, 60, { margin: 14, allowRoad: false, gap: GAP }); stalls.push({ x: b.x, y: b.y, w: 110, h: 60, i: side === 1 ? i : i + 6 });
}

// ---- bus: a real route through the stops, shelters beside the road ----
const STOPS = [['bus-beypore', 'Beypore', beyp], ['bus-beach', 'Kozhikode Beach', [BEACH.x, BEACH.y]], ['bus-square', 'Mananchira Square', [SPAWN.x, SPAWN.y]], ['bus-sm', 'SM Street', smA], ['bus-highway', 'Mavoor Road', [(smA[0] + cp[0]) / 2, (smA[1] + cp[1]) / 2]], ['bus-work', 'Cyberpark', cp]];
// cut the small lanes that cross any place, then route on what is left
const carve = placed.filter((o) => !/^(bus-|stand|plaza)/.test(o.id)).map(({ x, y, w, h }) => ({ x, y, w, h }));
RG = createRoadGraph(carveRects(geo, carve));
const route = [];
for (let i = 1; i < STOPS.length; i++) { const seg = RG.route(...STOPS[i - 1][2], ...STOPS[i][2]); if (!seg) throw new Error('bus: not connected ' + STOPS[i][1]); for (const p of seg) { const q = route.at(-1); if (!q || q[0] !== p[0] || q[1] !== p[1]) route.push(p); } }
const busStops = STOPS.map(([id, name, pos]) => { const n = G.roadIndex.nearest(pos[0], pos[1], 800), s = { id, name, x: Math.round(n.x), y: Math.round(n.y) }; return s; });
for (const b of busStops) {
  const n = G.roadIndex.nearest(b.x, b.y, 50), vertical = Math.abs(n.seg[3] - n.seg[1]) > Math.abs(n.seg[2] - n.seg[0]);
  // the shelter goes in the nearest free spot beside the road, on the side the road's direction suggests
  const want = vertical ? [b.x - 90, b.y - 17] : [b.x, b.y - 80];
  const probe = place(b.id, want[0], want[1], 54, 34, { allowRoad: false, margin: 14, keepFree: true, gap: GAP });
  const side = vertical ? (probe.x + 27 < b.x ? 'w' : 'e') : 'n';
  const box = place(b.id, want[0], want[1], 54, 34, { allowRoad: false, margin: 14, zone: { id: b.id, kind: 'busstop', side }, gap: GAP });
  const d = side === 'w' ? [b.x - 54, b.y + 30] : side === 'e' ? [b.x + 50, b.y + 30] : [b.x, b.y - 44];
  const chosen = { side, box };
  Z.push({ id: b.id, kind: 'busstop', side: chosen.side, label: b.name + ' bus stop', accent: '#38bdf8', x: box.x, y: box.y, w: 54, h: 34, door: d });
}

// ---- auto-rickshaw stands, one in each of nine real localities ----
const places = geo.places, byName = (n) => places.find((p) => p.name === n);
const standSpots = [['Elathur', P('elathur')], ['Beypore', beyp], ['Kozhikode Beach', [BEACH.x, BEACH.y]], ['Mananchira', [SPAWN.x, SPAWN.y]], ['SM Street', smA], ['Cyberpark', cp]];
// Six stands, one per real locality and at least 650 px (1 km) apart. Kuttichira, the railway station and Thali are within 550 px of a stand
// above, so a ride from one to the next is a short walk: they share the nearest stand instead of crowding the city with autos.
const stands = standSpots.map(([name, [x, y]], i) => {
  const n = G.roadIndex.nearest(x, y, 900), vertical = Math.abs(n.seg[3] - n.seg[1]) > Math.abs(n.seg[2] - n.seg[0]); let box = null;
  for (const off of [72, -72, 120, -120, 160, -160]) { const cx = vertical ? n.x + off : n.x, cy = vertical ? n.y : n.y + off, b = { x: Math.round(cx - 36), y: Math.round(cy - 22), w: 72, h: 44 }; if (boxFree(zoneBox({ id: 'stand', kind: 'stand', ...b }), { allowRoad: false, margin: 18, gap: GAP })) { box = b; break; } }
  box ||= place('stand', n.x + 90, n.y, 72, 44, { margin: 18, zone: { id: 'stand', kind: 'stand' }, gap: GAP }); placed.push({ ...zoneBox({ id: 'stand', kind: 'stand', ...box }), id: 'stand-' + i });
  const cx = box.x + 36, cy = box.y + 22;
  return { id: 'stand-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), kind: 'stand', district: name, label: name, accent: '#facc15', x: box.x, y: box.y, w: 72, h: 44, door: [cx, cy + 58] };
});

// ---- the chase: from the ATM out to the road, then along real roads to the plaza ----
const chaseRoad = RG.route(ATM.x, ATM.y, SPAWN.x, SPAWN.y); const nearRoad = G.roadIndex.nearest(ATM.x, ATM.y, 900);
const CHASE_ROAD = [[ATM.x, ATM.y], [Math.round(nearRoad.x), Math.round(nearRoad.y)], ...chaseRoad.slice(1)];
const viewpoint = (() => { for (let x = 17800; x < 21000; x += 100) for (let y = cp[1] - 1500; y < cp[1] + 1500; y += 100) { const h = G.landH(x, y); if (h > 12 && h < 22 && G.waterDist(x, y) > 200) { try { const b = place('viewpoint', x, y, 240, 240, { margin: 40 }); return { x: b.x + 120, y: b.y + 120, r: 110 }; } catch {} } } return { x: 18200, y: cp[1], r: 110 }; })();

// door of a project is below it
for (const z of Z) if (z.kind === 'project') z.door = [z.x + 170, z.y + 250];
// every door must be on dry ground, outside every other place: try below, then the sides, then above, each a little further out
const insideAny = (x, y, self) => placed.some((o) => o.id !== self && x > o.x - 14 && x < o.x + o.w + 14 && y > o.y - 14 && y < o.y + o.h + 14) || [tank, plazaBox].some((o) => false);
for (const z of [...Z, ...stands]) {
  const ok = (x, y) => G.waterDist(x, y) > 30 && !placed.some((o) => !(o.x === z.x && o.y === z.y) && x > o.x - 10 && x < o.x + o.w + 10 && y > o.y - 10 && y < o.y + o.h + 10) && !(x > z.x - 6 && x < z.x + z.w + 6 && y > z.y - 6 && y < z.y + z.h + 6);
  if (ok(z.door[0], z.door[1])) continue;
  let found = null;
  for (const d of [36, 60, 90, 130]) for (const [dx, dy] of [[z.w / 2, z.h + d], [-d, z.h / 2], [z.w + d, z.h / 2], [z.w / 2, -d], [z.w * 0.25, z.h + d], [z.w * 0.75, z.h + d]]) if (!found && ok(z.x + dx, z.y + dy)) found = [Math.round(z.x + dx), Math.round(z.y + dy)];
  if (found) z.door = found;
}
const out = {
  spawn: SPAWN, plazaR: PLAZA_R, viewpoint, zones: Z, stands, stalls,
  water: [{ id: 'tank', ...tank, r: 60 }, { id: 'mishkal', ...mtank, r: 14 }],
  templeGround: ground0, carve, pitch, graveyard: yard, atm: ATM, chaseRoad: CHASE_ROAD, busRoute: route, busStops, beach: BEACH,
};
writeFileSync('src/game/core/layout.json', JSON.stringify(out));
const len = (r) => Math.round(r.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - r[i][0], p[1] - r[i][1]), 0));
console.log('zones', Z.length, 'stands', stands.length, 'stalls', stalls.length, '| bus route', route.length, 'pts', len(route), 'px | chase', CHASE_ROAD.length, 'pts', len(CHASE_ROAD), 'px | placed boxes', placed.length);
for (const [k, id] of [['thali','thali'],['mishkal','mishkal'],['church','church'],['lighthouse','lighthouse'],['beypore','beypore'],['mananchira','tank']]) { const z = Z.find((q) => q.id === id) || (id === 'tank' ? tank : null); if (z) console.log('  ' + k.padEnd(11), 'moved', Math.round(Math.hypot(z.x + z.w / 2 - L[k].pos[0], z.y + z.h / 2 - L[k].pos[1])), 'px from its real position'); }
console.log(Z.map((z) => `${z.id}@${z.x},${z.y}`).join(' '));

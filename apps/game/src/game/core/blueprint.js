// blueprint.js
// A plan of everything placed on the map, as boxes that match what is actually drawn (not just the solid footprint),
// so overlaps can be found by a test instead of by eye.
//
//   node scripts/blueprint.mjs            prints every overlap
//
// Keep the boxes in step with the 3D buildings in src/game/world/buildings.js. If you move or add something, run the test.

import { ZONES, SIGNS, STALLS, ARCHES, WATER, ROADS, SPAWN, PLAZA_R, VIEWPOINT, TREES, PITCH, TEMPLE_GROUND, GRAVEYARD, zoneBox, signBox } from '../core/room-core.js';
import { lampPositions } from '../core/lamps.js';

const ROAD_HALF = 30; // a main road's half width and a little room
// only the main roads keep places off them (a place may cover a minor lane)
const PATHS = ROADS.filter((r) => ['motorway', 'trunk', 'primary', 'secondary'].includes(r.cls)).flatMap((r) => r.pts.slice(1).map((p, i) => [r.pts[i][0], r.pts[i][1], p[0], p[1]]));

export function blueprint() {
  const items = [];
  const add = (id, kind, x, y, w, h, extra = {}) => items.push({ id, kind, x, y, w, h, ...extra });

  for (const z of ZONES) { const b = zoneBox(z); add(z.id, z.small ? 'board' : z.kind, b.x, b.y, b.w, b.h); }
  SIGNS.forEach((s, i) => { const b = signBox(s); add('sign-' + (i + 1) + ' ' + s.lines[0], 'sign', b.x, b.y, b.w, b.h); });
  add('pitch', 'pitch', PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  add('graveyard', 'ground', GRAVEYARD.x - 8, GRAVEYARD.y - 8, GRAVEYARD.w + 16, GRAVEYARD.h + 16);
  add('temple-ground', 'ground', TEMPLE_GROUND.x, TEMPLE_GROUND.y, TEMPLE_GROUND.w, TEMPLE_GROUND.h);
  STALLS.forEach((s, i) => add('stall-' + i, 'stall', s.x - 5, s.y - 2, s.w + 10, s.h + 12));
  ARCHES.forEach((a, i) => {
    add('arch-' + i + '-north', 'arch', a.x - 12, a.y - 70 - 100, 24, 106);
    add('arch-' + i + '-south', 'arch', a.x - 12, a.y + 70 - 100, 24, 106);
  });
  for (const w of WATER) {
    if (w.id === 'tank') add('tank', 'water', w.x - 60, w.y - 50, w.w + 120, w.h + 110);
    else add(w.id, 'water', w.x - 12, w.y - 10, w.w + 24, w.h + 20);
  }
  TREES.forEach((t, i) => add('tree-' + i, 'tree', t.x - 40, t.y - 105, 80, 115));
  lampPositions().forEach((l, i) => add('lamp-' + i, 'lamp', l.x - 10, l.y - 70, 20, 76));
  add('plaza', 'plaza', SPAWN.x - PLAZA_R - 8, SPAWN.y - PLAZA_R - 8, (PLAZA_R + 8) * 2, (PLAZA_R + 8) * 2, { circle: true });
  add('viewpoint', 'plaza', VIEWPOINT.x - VIEWPOINT.r - 8, VIEWPOINT.y - VIEWPOINT.r - 8, (VIEWPOINT.r + 8) * 2, (VIEWPOINT.r + 8) * 2, { circle: true });

  const roads = PATHS.map(([x1, y1, x2, y2], i) => ({ id: 'road-' + i, kind: 'road', x: Math.min(x1, x2) - ROAD_HALF, y: Math.min(y1, y2) - ROAD_HALF, w: Math.abs(x2 - x1) + ROAD_HALF * 2, h: Math.abs(y2 - y1) + ROAD_HALF * 2, seg: [x1, y1, x2, y2], short: Math.hypot(x2 - x1, y2 - y1) < 200 }));

  const overlap = (a, b) => {
    const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    if (ox <= 2 || oy <= 2) return 0;
    // circles (the plaza, the viewpoint) are tested against the rectangle's nearest point
    for (const [c, r] of [[a, b], [b, a]]) {
      if (!c.circle) continue;
      const cx = c.x + c.w / 2, cy = c.y + c.h / 2, rad = c.w / 2;
      const nx = Math.max(r.x, Math.min(cx, r.x + r.w)), ny = Math.max(r.y, Math.min(cy, r.y + r.h));
      if (Math.hypot(nx - cx, ny - cy) >= rad - 2) return 0;
    }
    return ox * oy;
  };
  // A road under a road, the plaza under the road and the rickshaw stand at the plaza's edge are all meant.
  const ALLOWED = new Set(['ground|road', 'ground|plaza', 'ground|tree', 'works|works', 'road|works', 'road|pitch', 'plaza|pitch', 'road|road', 'plaza|road', 'lamp|road', 'plaza|stand', 'plaza|lamp', 'plaza|sign', 'lamp|tree', 'road|tree', 'plaza|tree']);
  const overlaps = [];
  const pairKey = (a, b) => [a.kind, b.kind].sort().join('|');
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i], b = items[j];
      if (ALLOWED.has(pairKey(a, b)) || (a.kind === 'lamp' && b.kind === 'lamp') || (a.kind === 'tree' && b.kind === 'tree')) continue;
      const area = overlap(a, b);
      if (area) overlaps.push({ a, b, area });
    }
    // roads: everything solid should sit beside them, not on them (stalls, boards, buildings, shelters, stands, arches)
    for (const r of roads) {
      const a = items[i];
      if (['plaza', 'lamp', 'water', 'tree', 'works', 'ground', 'pitch'].includes(a.kind)) continue; // the works and the temple ground are on the road on purpose
      if (['arch'].includes(a.kind)) continue; // pillars are tall: only their footings sit beside the road
      if (r.short && ['project', 'landmark', 'guestbook', 'about', 'leaderboard'].includes(a.kind)) continue; // door connectors start at the door
      const area = overlap(a, r);
      if (area && roadLane(a, r.seg)) overlaps.push({ a, b: r, area });
    }
  }
  return { items, roads, overlaps };
}

// Does the box touch the lane of this road (the strip within ROAD_HALF of its centre line)? Roads can bend and slope.
function roadLane(a, [x1, y1, x2, y2]) {
  const len = Math.hypot(x2 - x1, y2 - y1), steps = Math.max(1, Math.ceil(len / 20));
  for (let k = 0; k <= steps; k++) {
    const px = x1 + ((x2 - x1) * k) / steps, py = y1 + ((y2 - y1) * k) / steps;
    const dx = Math.max(a.x - px, 0, px - (a.x + a.w)), dy = Math.max(a.y - py, 0, py - (a.y + a.h));
    if (Math.hypot(dx, dy) < ROAD_HALF - 2) return true;
  }
  return false;
}

export function describe(o) {
  const f = (i) => `${i.kind} "${i.id}" [${Math.round(i.x)},${Math.round(i.y)} ${Math.round(i.w)}x${Math.round(i.h)}]`;
  return `${f(o.a)} overlaps ${f(o.b)} by ${Math.round(o.area)} px²`;
}

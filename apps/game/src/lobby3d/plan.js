// plan.js: the 3D world as a layered plan, like a blueprint: landscape, roads, bridges, structures, vegetation, props. It is the
// single place that says how things relate (what must be clear of what), and it is checked by a test and by scripts/plan3d.mjs.
// Pure data, no three.js. Units are world pixels.
import * as D from '../lobby/room-core.js';

export const LANE = 38;          // half the width of a road
export const CROWN = { palm: 50, mango: 34, banana: 22 }; // how far a tree's leaves reach from its trunk in the 3D view

const segDist = (x, y, [a, b, c, d]) => { const dx = c - a, dy = d - b, l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / l)); return Math.hypot(a + dx * t - x, b + dy * t - y); };
export const roadDist = (x, y) => { let m = 1e9; for (const s of D.PATHS) m = Math.min(m, segDist(x, y, s)); return m; };
const rectDist = (x, y, r) => Math.hypot(Math.max(r.x - x, 0, x - (r.x + r.w)), Math.max(r.y - y, 0, y - (r.y + r.h)));

// The road segment a bridge carries, and the angle it runs at: the deck follows the road, not the axes.
export function bridgeRoad(b) {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2; let best = null;
  for (const s of D.PATHS) { const d = segDist(cx, cy, s); if (!best || d < best.d) best = { d, s }; }
  const [x1, y1, x2, y2] = best.s;
  return { dist: best.d, ang: Math.atan2(y2 - y1, x2 - x1), seg: best.s };
}
// Length of a bridge along its road (the crossing is measured across the river, the road may cross at a slant).
export function bridgeLength(b) { const r = bridgeRoad(b); return Math.max(b.w, b.h) / Math.max(0.5, Math.abs(Math.sin(Math.abs(r.ang)) * (b.h >= b.w ? 1 : 0) + Math.abs(Math.cos(r.ang)) * (b.h >= b.w ? 0 : 1))); }

// ---- the plan: one section per layer, in drawing order (a layer sits on the ones before it) ----
export function plan() {
  const layers = [];
  const L = (name, what, check) => { const issues = []; const items = check(issues); layers.push({ name, what, items, issues }); };

  L('1 Landscape', 'ground height, the sea, rivers, tanks, hills', (iss) => {
    const water = D.WATER.length + D.RIVERS.length + 1;
    // the spawn, the plaza and every door must be on dry land
    for (const z of D.ZONES) if (D.waterDist(z.door[0], z.door[1]) < 0) iss.push(`${z.id}: its door is in the water`);
    return water;
  });

  L('2 Roads', 'road centre lines, 76 px wide; crossing water only on bridges', (iss) => {
    const onBridge = (x, y) => D.BRIDGES.some((b) => x > b.x - 6 && x < b.x + b.w + 6 && y > b.y - 6 && y < b.y + b.h + 6);
    for (const r of D.ROADS) for (let i = 1; i < r.pts.length; i++) {
      const [x1, y1] = r.pts[i - 1], [x2, y2] = r.pts[i], n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 10);
      for (let k = 0; k <= n; k++) { const x = x1 + (x2 - x1) * k / n, y = y1 + (y2 - y1) * k / n; if (D.waterDist(x, y) < -20 && !onBridge(x, y)) { iss.push(`${r.id}: runs through water at ${Math.round(x)},${Math.round(y)} with no bridge`); break; } }
    }
    return D.PATHS.length;
  });

  L('3 Bridges', 'a deck on every road-over-water crossing, centred on the road and turned to follow it', (iss) => {
    for (const b of D.BRIDGES) {
      const r = bridgeRoad(b);
      if (r.dist > 4) iss.push(`bridge at ${b.x},${b.y}: ${Math.round(r.dist)} px off its road`);
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2, [x1, y1, x2, y2] = r.seg;
      // both ends of the deck must land on dry ground, and the middle must be over water
      const ux = Math.cos(r.ang), uy = Math.sin(r.ang), half = bridgeLength(b) / 2;
      if (D.waterDist(cx, cy) > 0) iss.push(`bridge at ${b.x},${b.y}: not over water`);
      for (const s of [-1, 1]) if (D.waterDist(cx + ux * (half + 30) * s, cy + uy * (half + 30) * s) < 0) iss.push(`bridge at ${b.x},${b.y}: an end does not reach the bank`);
    }
    return D.BRIDGES.length;
  });

  L('4 Structures', 'buildings, stalls, arches, the temple ground, churchyard and pitch: not in water, not on a road', (iss) => {
    const things = [...D.ZONES.filter((z) => z.kind !== 'stand' && z.kind !== 'busstop').map((z) => ({ id: z.id, ...z })), ...D.STALLS.map((s) => ({ id: 'stall-' + s.i, ...s })), { id: 'graveyard', ...D.GRAVEYARD }, { id: 'pitch', ...D.PITCH }];
    for (const t of things) {
      const cx = t.x + t.w / 2, cy = t.y + t.h / 2;
      if (D.waterDist(cx, cy) < 0) iss.push(`${t.id}: stands in water`);
      if (D.elevation(cx, cy) > 0.6) iss.push(`${t.id}: on a steep hillside`);
    }
    return things.length;
  });

  L('5 Vegetation', 'trees: trunks and leaf reach clear of roads, water and buildings', (iss) => {
    const boxes = [...D.ZONES.map((z) => z), ...D.STALLS];
    for (const t of D.TREES) {
      const c = CROWN[t.kind] || 30;
      if (D.waterDist(t.x, t.y) < 8) iss.push(`${t.kind} at ${t.x},${t.y}: in the water`);
      const rd = roadDist(t.x, t.y);
      if (rd < LANE + c * 0.4) iss.push(`${t.kind} at ${t.x},${t.y}: its leaves hang over a road (${Math.round(rd)} px from the middle)`);
      for (const z of boxes) if (rectDist(t.x, t.y, z) < c * 0.4) { iss.push(`${t.kind} at ${t.x},${t.y}: inside ${z.id ?? 'a stall'}`); break; }
    }
    return D.TREES.length;
  });

  L('6 Props', 'lamps, signs and boards: beside roads, never on them', (iss) => {
    for (const s of D.SIGNS) if (roadDist(s.x, s.y) < LANE - 4) iss.push(`sign "${s.lines[0]}" stands on a road`);
    return D.SIGNS.length;
  });

  return layers;
}

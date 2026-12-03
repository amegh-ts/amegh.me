// plan.js: the world as a layered plan (landscape, roads, structures, vegetation), like a blueprint, checked by a test and by
// scripts/plan3d.mjs. Pure data, no three.js. Units are world pixels.
import * as D from '../core/room-core.js';

const rectDist = (x, y, r) => Math.hypot(Math.max(r.x - x, 0, x - (r.x + r.w)), Math.max(r.y - y, 0, y - (r.y + r.h)));

export function plan() {
  const layers = [];
  const L = (name, what, check) => { const issues = []; const items = check(issues); layers.push({ name, what, items, issues }); };

  L('1 Landscape', 'the real coast, rivers and hills; every door on dry land', (iss) => {
    for (const z of D.ZONES) if (D.GEO.waterDist(z.door[0], z.door[1]) < 0) iss.push(`${z.id}: its door is in the water`);
    if (D.GEO.seaDist(D.SPAWN.x, D.SPAWN.y) < 0) iss.push('the plaza is in the sea');
    return D.GEO.geo.coast.length + D.GEO.geo.rivers.length;
  });

  L('2 Roads', 'the real roads; a road over water rides a deck you can walk on', (iss) => {
    let crossings = 0;
    for (const r of D.GEO.geo.roads.filter((q) => q.cls === 'trunk' || q.cls === 'primary')) for (let i = 1; i < r.pts.length; i++) {
      const x = (r.pts[i][0] + r.pts[i - 1][0]) / 2, y = (r.pts[i][1] + r.pts[i - 1][1]) / 2;
      if (D.GEO.riverDist(x, y) < -10 && D.GEO.seaDist(x, y) > 0) { crossings++; if (D.blocked(x, y, 10)) iss.push(`a road crosses water at ${Math.round(x)},${Math.round(y)} with no walkable deck`); }
    }
    return D.ROADS.length;
  });

  L('3 Structures', 'buildings, stalls, the temple ground, churchyard and pitch: on dry land, off the main roads', (iss) => {
    const things = [...D.ZONES.filter((z) => z.kind !== 'stand' && z.kind !== 'busstop').map((z) => ({ id: z.id, ...z })), ...D.STALLS.map((s) => ({ id: 'stall-' + s.i, ...s })), { id: 'graveyard', ...D.GRAVEYARD }, { id: 'pitch', ...D.PITCH }];
    for (const t of things) {
      const cx = t.x + t.w / 2, cy = t.y + t.h / 2;
      if (D.GEO.waterDist(cx, cy) < 0) iss.push(`${t.id}: stands in water`);
      if (D.elevation(cx, cy) > 0.6) iss.push(`${t.id}: on a steep hillside`);
    }
    return things.length;
  });

  L('4 Vegetation', 'trees around the places: clear of roads, water and buildings', (iss) => {
    let n = 0; const boxes = [...D.ZONES.map(D.zoneBox), ...D.STALLS];
    for (const z of D.ZONES) for (const t of D.treesNear(z.x - 500, z.y - 500, z.x + z.w + 500, z.y + z.h + 500)) {
      n++;
      if (D.GEO.waterDist(t.x, t.y) < 8) iss.push(`${t.kind} at ${t.x},${t.y}: in the water`);
      const rd = D.GEO.roadIndex.nearest(t.x, t.y, 80); if (rd && rd.d < rd.data.w / 2 + 14) iss.push(`${t.kind} at ${t.x},${t.y}: on a road`);
      for (const b of boxes) if (rectDist(t.x, t.y, b) < 12) { iss.push(`${t.kind} at ${t.x},${t.y}: inside a place`); break; }
    }
    return n;
  });
  return layers;
}

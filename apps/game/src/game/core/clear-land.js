// clear-land.js: every building, stall, the pooram ground, the pitch and the churchyard stand on cleared land: the small lanes (tertiary
// roads) that cross their footprints are cut away, so no lane runs through a building and there is room for proper buildings.
// The main roads (secondary and up) are never cut: places are placed clear of them instead. Used by the world (client and Worker) and by
// scripts/build-layout.mjs, so routes never go through a place.
export function carveRects(geo, rects, margin = 30) {
  const inAny = (x, y) => rects.some((g) => x > g.x - margin && x < g.x + g.w + margin && y > g.y - margin && y < g.y + g.h + margin);
  return { ...geo, roads: geo.roads.flatMap((r) => {
    if (r.cls !== 'tertiary') return [r];
    const out = []; let cur = [];
    for (let i = 0; i < r.pts.length; i++) {
      const p = r.pts[i], a = r.pts[i - 1], mid = a ? [(a[0] + p[0]) / 2, (a[1] + p[1]) / 2] : p;
      if (inAny(p[0], p[1]) || (a && inAny(mid[0], mid[1]))) { if (cur.length > 1) out.push({ ...r, pts: cur }); cur = inAny(p[0], p[1]) ? [] : [p]; } else cur.push(p);
    }
    if (cur.length > 1) out.push({ ...r, pts: cur });
    return out;
  }) };
}

// clear-ground.js: the pooram ground is cleared ground: the small lanes (tertiary roads) that cross it are cut away, so no road runs under
// the festival. Used by the world (client and Worker) and by scripts/build-layout.mjs, so routes never go through the ground.
export function carveGround(geo, g) {
  const inGround = (x, y, m = 30) => x > g.x - m && x < g.x + g.w + m && y > g.y - m && y < g.y + g.h + m;
  return { ...geo, roads: geo.roads.flatMap((r) => {
    if (r.cls !== 'tertiary') return [r];
    const out = []; let cur = [];
    for (let i = 0; i < r.pts.length; i++) {
      const p = r.pts[i], a = r.pts[i - 1], mid = a ? [(a[0] + p[0]) / 2, (a[1] + p[1]) / 2] : p;
      if (inGround(p[0], p[1]) || (a && inGround(mid[0], mid[1]))) { if (cur.length > 1) out.push({ ...r, pts: cur }); cur = inGround(p[0], p[1]) ? [] : [p]; } else cur.push(p);
    }
    if (cur.length > 1) out.push({ ...r, pts: cur });
    return out;
  }) };
}

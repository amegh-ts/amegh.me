// geo-world.js: the real Kozhikode as questions you can ask of a point: is it sea or land, how far to the water, what road is here, how high
// is the ground. Pure data and maths (no three.js), built from core/geo.json, so it runs in node too and can be tested.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// widths of the drawn roads and rivers, in game px (a road is wider than life so it reads from above)
export const ROAD_W = { motorway: 48, trunk: 44, primary: 38, secondary: 32, tertiary: 26 };
const RIVER_W = (r) => (r.kind === 'canal' ? 14 : r.name ? 64 : 34);

export class SegIndex { // a grid of segments for nearest-distance queries
  constructor(cell = 300) { this.cell = cell; this.segs = []; this.grid = new Map(); }
  add(ax, ay, bx, by, data) {
    const i = this.segs.length; this.segs.push([ax, ay, bx, by, data]);
    const c = this.cell, x0 = Math.floor(Math.min(ax, bx) / c), x1 = Math.floor(Math.max(ax, bx) / c), y0 = Math.floor(Math.min(ay, by) / c), y1 = Math.floor(Math.max(ay, by) / c);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const k = x + ',' + y; let l = this.grid.get(k); if (!l) this.grid.set(k, (l = [])); l.push(i); }
  }
  // nearest segment within r px: { d, seg, t, x, y } or null
  nearest(x, y, r) {
    const c = this.cell; let best = null, seen = null;
    for (let cx = Math.floor((x - r) / c); cx <= Math.floor((x + r) / c); cx++) for (let cy = Math.floor((y - r) / c); cy <= Math.floor((y + r) / c); cy++) {
      const l = this.grid.get(cx + ',' + cy); if (!l) continue;
      for (const i of l) {
        if (seen && seen.has(i)) continue; (seen ||= new Set()).add(i);
        const [ax, ay, bx, by, data] = this.segs[i], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1, t = clamp(((x - ax) * dx + (y - ay) * dy) / L, 0, 1), qx = ax + dx * t, qy = ay + dy * t, d = Math.hypot(x - qx, y - qy);
        if (d <= r && (!best || d < best.d)) best = { d, seg: this.segs[i], data, t, x: qx, y: qy };
      }
    }
    return best;
  }
}

export function createGeoWorld(geo) {
  const W = geo.size.w, H = geo.size.h;
  const coast = new SegIndex(600), rivers = new SegIndex(300), roads = new SegIndex(300);
  for (const pts of geo.coast) for (let i = 1; i < pts.length; i++) coast.add(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], null);
  for (const r of geo.rivers) { const w = RIVER_W(r); for (let i = 1; i < r.pts.length; i++) rivers.add(r.pts[i - 1][0], r.pts[i - 1][1], r.pts[i][0], r.pts[i][1], { w, name: r.name }); }
  for (const r of geo.roads) { const w = ROAD_W[r.cls] || 26; for (let i = 1; i < r.pts.length; i++) roads.add(r.pts[i - 1][0], r.pts[i - 1][1], r.pts[i][0], r.pts[i][1], { w, name: r.name, cls: r.cls, ref: r.ref }); }

  // The sea is to the right of a coastline way (OSM keeps the land on the left); far from any coast the nearest one still decides.
  // A coarse table of the coast's x for each y backs this up when no coastline is near.
  const rows = new Map(); for (const pts of geo.coast) for (const [x, y] of pts) { const k = Math.round(y / 200); rows.set(k, Math.max(rows.get(k) ?? -1e9, x)); }
  const coastXAt = (y) => { const k = Math.round(y / 200); for (let d = 0; d < 40; d++) { const a = rows.get(k - d) ?? rows.get(k + d); if (a !== undefined) return a; } return 0; };
  // signed distance to the sea's edge: positive on land, negative in the sea (px)
  function seaDist(x, y) {
    const n = coast.nearest(x, y, 1500);
    if (!n) return x > coastXAt(y) ? 1500 : -1500;
    const [ax, ay, bx, by] = n.seg, wx = x - ax, wy = y - ay, dx = bx - ax, dy = by - ay, cross = -dx * wy + dy * wx; // north-up: positive = left of the way = land
    return cross >= 0 ? n.d : -n.d;
  }
  const riverDist = (x, y) => { const n = rivers.nearest(x, y, 200); return n ? n.d - n.data.w / 2 : 1e9; };      // negative inside a river
  const roadAt = (x, y) => { const n = roads.nearest(x, y, 80); return n && n.d < n.data.w / 2 + 6 ? { d: n.d, ...n.data } : null; };
  // which way the nearest river runs (towards the sea, the order the river was traced in), as a unit vector, or null away from rivers
  const riverFlow = (x, y) => { const n = rivers.nearest(x, y, 200); if (!n) return null; const [ax, ay, bx, by] = n.seg, l = Math.hypot(bx - ax, by - ay) || 1; return [(bx - ax) / l, (by - ay) / l]; };
  // distance to the nearest water edge: negative in water
  const waterDist = (x, y) => Math.min(seaDist(x, y), riverDist(x, y));
  const DECK = 0.7;
  // ground height in three units (the same scale as the game: 1 unit = 10 px). Roads that cross water ride a raised deck.
  function landH(x, y) {
    const hills = smooth(15000, 23200, x), ridge = Math.sin(y / 700 + x / 1900) * 0.5 + 0.5, city = smooth(2500, 9000, x) * 0.35;
    return 0.45 + (hills * (0.55 + 0.35 * ridge) * 34 + city * 3 + Math.sin(x / 311) * Math.sin(y / 277) * 0.5 * smooth(0, 6000, x));
  }
  function baseHeight(x, y) {
    const wd = waterDist(x, y);
    if (wd < 0) { const r = roadAt(x, y); if (r && riverDist(x, y) < 0 && seaDist(x, y) > 0) return DECK; } // water: a bridge deck where a road crosses it
    // the bed deepens towards the middle; the bank is 28 px wide (not a step), so the water's edge is a smooth line, not a saw-tooth
    const bed = wd < 0 ? Math.max(-6, -0.2 + wd * 0.012) : -0.2, land = 0.05 + (landH(x, y) - 0.05) * smooth(0, 70, wd);
    return wd >= 14 ? land : wd <= -14 ? bed : bed + (land - bed) * smooth(-14, 14, wd);
  }
  // Level pads: every building, stall, stand and the plaza sit on flat ground (the height at their centre), blended back into the
  // hillside over PAD_BLEND px, so nothing floats or sinks on a slope. Set once by the world after placement.
  const PAD_BLEND = 80, PCELL = 400, padGrid = new Map();
  function setPads(rects) {
    padGrid.clear();
    for (const r of rects) {
      const h0 = Math.max(0.12, baseHeight(r.x + r.w / 2, r.y + r.h / 2)), pad = { x: r.x, y: r.y, w: r.w, h: r.h, h0 };
      for (let cx = Math.floor((r.x - PAD_BLEND) / PCELL); cx <= Math.floor((r.x + r.w + PAD_BLEND) / PCELL); cx++) for (let cy = Math.floor((r.y - PAD_BLEND) / PCELL); cy <= Math.floor((r.y + r.h + PAD_BLEND) / PCELL); cy++) {
        const k = cx + ',' + cy; (padGrid.get(k) || padGrid.set(k, []).get(k)).push(pad);
      }
    }
  }
  // Basins: the stone tanks are dug into the ground. Each has a level (the ground height at its centre) that its coping and water sit at,
  // and a bed 1 unit below it with a short sloping edge.
  const basins = [];
  const rrDist = (x, y, b) => { const hw = b.w / 2, hh = b.h / 2, r = Math.min(b.r || 14, hw, hh), qx = Math.abs(x - (b.x + hw)) - (hw - r), qy = Math.abs(y - (b.y + hh)) - (hh - r); return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; };
  function setBasins(list) { basins.length = 0; for (const b of list) basins.push({ ...b, level: Math.max(0.12, baseHeight(b.x + b.w / 2, b.y + b.h / 2)) }); }
  const basinLevel = (id) => basins.find((b) => b.id === id)?.level ?? 0.45;
  function heightAt(x, y) {
    for (const b of basins) { if (x < b.x - 20 || x > b.x + b.w + 20 || y < b.y - 20 || y > b.y + b.h + 20) continue; const d = rrDist(x, y, b); if (d < 14) return (b.level - 1.0) + 1.0 * smooth(-6, 14, d); }
    let h = baseHeight(x, y);
    const l = padGrid.get(Math.floor(x / PCELL) + ',' + Math.floor(y / PCELL));
    if (l && h > -0.01) for (const p of l) {
      const d = Math.hypot(Math.max(p.x - x, 0, x - (p.x + p.w)), Math.max(p.y - y, 0, y - (p.y + p.h)));
      if (d === 0) return p.h0; // inside a pad: exactly flat
      if (d < PAD_BLEND) { const t = 1 - smooth(0, PAD_BLEND, d); h = h * (1 - t) + p.h0 * t; }
    }
    return h;
  }
  // 0 at the shore to 1 on the highest hills (the old game's scale): used for walking speed and for what is too steep to walk
  const elevation = (x, y) => clamp((landH(x, y) - 0.45) / 36, 0, 1);
  const coastX = (y) => coastXAt(y);
  const onSand = (x, y) => { const d = seaDist(x, y); return d > -4 && d < 150; };
  const sandWidth = () => 150;
  return { W, H, geo, elevation, coastX, onSand, sandWidth, seaDist, riverDist, riverFlow, waterDist, roadAt, heightAt, landH, setPads, setBasins, basinLevel, basins, DECK, roadIndex: roads, riverIndex: rivers, coastIndex: coast };
}

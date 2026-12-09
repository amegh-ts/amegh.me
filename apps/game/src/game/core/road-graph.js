// road-graph.js: the real road network as a graph, so buses, auto rides and the chase can follow real roads from one place to another.
// Vertices are the points of the road lines; two ways that share an OpenStreetMap node are the same vertex, which is what joins them.
export function createRoadGraph(geo) {
  const pts = [], adj = [], byNode = new Map();
  const vertex = (x, y, node) => { if (node != null && byNode.has(node)) return byNode.get(node); const i = pts.length; pts.push([x, y]); adj.push([]); if (node != null) byNode.set(node, i); return i; };
  const link = (a, b, name) => { if (a === b) return; const d = Math.hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1]); adj[a].push([b, d, name]); adj[b].push([a, d, name]); };
  for (const r of geo.roads) { let prev = -1; for (let i = 0; i < r.pts.length; i++) { const v = vertex(r.pts[i][0], r.pts[i][1], r.nodes ? r.nodes[i] : null); if (prev >= 0) link(prev, v, r.name); prev = v; } }
  // roads that nearly touch are joined (junctions through small streets that are not in the data, bridges that end beside a road)
  { const C2 = 60, g2 = new Map(); pts.forEach(([x, y], i) => { const k = Math.floor(x / C2) + ',' + Math.floor(y / C2); (g2.get(k) || g2.set(k, []).get(k)).push(i); });
    pts.forEach(([x, y], i) => { for (let cx = Math.floor(x / C2) - 1; cx <= Math.floor(x / C2) + 1; cx++) for (let cy = Math.floor(y / C2) - 1; cy <= Math.floor(y / C2) + 1; cy++) for (const j of g2.get(cx + ',' + cy) || []) { if (j <= i) continue; const d = Math.hypot(x - pts[j][0], y - pts[j][1]); if (d < 40 && !adj[i].some((e) => e[0] === j)) link(i, j, null); } }); }
  // a coarse grid to find the nearest vertex fast
  const C = 400, grid = new Map(); pts.forEach(([x, y], i) => { const k = Math.floor(x / C) + ',' + Math.floor(y / C); (grid.get(k) || grid.set(k, []).get(k)).push(i); });
  function nearest(x, y) {
    let best = -1, bd = 1e18;
    for (let ring = 0; ring < 30 && best < 0; ring++) for (let cx = Math.floor(x / C) - ring; cx <= Math.floor(x / C) + ring; cx++) for (let cy = Math.floor(y / C) - ring; cy <= Math.floor(y / C) + ring; cy++) {
      if (ring && Math.abs(cx - Math.floor(x / C)) < ring && Math.abs(cy - Math.floor(y / C)) < ring) continue;
      for (const i of grid.get(cx + ',' + cy) || []) { const d = (pts[i][0] - x) ** 2 + (pts[i][1] - y) ** 2; if (d < bd) { bd = d; best = i; } }
    }
    return best;
  }
  // shortest path between two vertices (Dijkstra with a binary heap): the list of vertex indices, or null when they are not connected
  function path(a, b) {
    if (a < 0 || b < 0) return null; if (a === b) return [a];
    const dist = new Float64Array(pts.length).fill(Infinity), prev = new Int32Array(pts.length).fill(-1), heap = [[0, a]]; dist[a] = 0;
    const push = (it) => { heap.push(it); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    while (heap.length) {
      const [d, u] = pop(); if (d > dist[u]) continue; if (u === b) break;
      for (const [v, w] of adj[u]) { const nd = d + w; if (nd < dist[v]) { dist[v] = nd; prev[v] = u; push([nd, v]); } }
    }
    if (prev[b] < 0) return null;
    const out = []; for (let v = b; v >= 0; v = prev[v]) out.push(v); return out.reverse();
  }
  // a polyline of [x, y] from the road nearest to (ax, ay) to the road nearest to (bx, by)
  function route(ax, ay, bx, by) { const p = path(nearest(ax, ay), nearest(bx, by)); return p ? p.map((i) => pts[i]) : null; }
  return { pts, adj, nearest, path, route, size: pts.length };
}

// bridges.js: a real bridge wherever a road crosses a river: a thick concrete deck, kerbs and railings along both edges, posts, and
// piers standing in the water. Spans are found by walking every road and noting where the water under it is a river (the same rule the
// ground uses to raise a deck there, see baseHeight in core/geo-world.js), so the bridge always sits exactly where you can walk.
import * as THREE from 'three';
import { K } from './util.js';

const STEP = 12; // px between samples along a road

export function build(ctx) {
  const G = ctx.data.GEO, group = new THREE.Group(), deckY = G.DECK;
  const wet = (x, y) => G.riverDist(x, y) < 0 && G.seaDist(x, y) > 0;
  const widthOf = (r) => (({ motorway: 48, trunk: 44, primary: 38, secondary: 32, tertiary: 26 })[r.cls] || 26);

  // ---- find the spans ----
  const spans = [];
  for (const r of G.geo.roads) {
    const pts = r.pts, line = [[pts[0][0], pts[0][1]]];
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / STEP));
      for (let k = 1; k <= n; k++) line.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n]);
    }
    const w = line.map(([x, y]) => wet(x, y));
    for (let i = 0; i < line.length; i++) {
      if (!w[i]) continue; let j = i; while (j + 1 < line.length && w[j + 1]) j++;
      const a = Math.max(0, i - 2), b = Math.min(line.length - 1, j + 2); // run onto the banks a little
      if (b - a >= 3) spans.push({ pts: line.slice(a, b + 1), w: widthOf(r) });
      i = j;
    }
  }

  // ---- gather the pieces ----
  const decks = [], kerbs = [], posts = [], piers = [], caps = [];
  for (const s of spans) {
    const half = (s.w / 2 + 4) * K, total = s.pts.length; let run = 0;
    for (let i = 1; i < total; i++) {
      const [ax, ay] = s.pts[i - 1], [bx, by] = s.pts[i], L = Math.hypot(bx - ax, by - ay) * K; if (L < 0.01) continue;
      const mx = (ax + bx) / 2 * K, mz = (ay + by) / 2 * K, yaw = -Math.atan2(by - ay, bx - ax), c = Math.cos(yaw), sn = Math.sin(yaw);
      decks.push([mx, deckY + 0.12 - 0.35, mz, L * 1.04, 0.7, half * 2, yaw]);
      for (const side of [-1, 1]) {
        const ox = -sn * half * side * 0.97, oz = -c * half * side * 0.97; // across the road, in the plane
        kerbs.push([mx + ox, deckY + 0.12 + 0.55, mz + oz, L * 1.04, 0.14, 0.22, yaw]);
        if (i % 3 === 0) posts.push([mx + ox, deckY + 0.12 + 0.4, mz + oz, 0.26, 0.9, 0.26, yaw]);
      }
      run += L;
      if (i % 12 === 6 && i > 4 && i < total - 4) { // a pier every ~14 units, in mid-water
        const wx = mx, wz = mz;
        if (wet(wx / K, wz / K)) { piers.push([wx, deckY - 3.4, wz, 1.3, 7.6, 1.3, yaw]); caps.push([wx, deckY - 0.55, wz, 0.9, 0.5, half * 2 * 0.9, yaw]); }
      }
    }
  }

  // ---- one instanced mesh per kind of part ----
  const geo = new THREE.BoxGeometry(1, 1, 1), q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3();
  const make = (list, color, cast = true) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.9 }), list.length);
    list.forEach(([x, y, z, sx, sy, sz, yaw], i) => { q.setFromAxisAngle(up, yaw); m4.compose(P.set(x, y, z), q, S.set(sx, sy, sz)); im.setMatrixAt(i, m4); });
    im.castShadow = cast; im.receiveShadow = true; im.frustumCulled = false; group.add(im);
  };
  make(decks, '#a9a69c'); make(kerbs, '#e0dccf'); make(posts, '#cfcabd'); make(piers, '#948f85'); make(caps, '#85817a');
  ctx.bridgeSpans = spans.length;
  return { group };
}

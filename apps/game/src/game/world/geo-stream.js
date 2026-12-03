// geo-stream.js: the real map, loaded in chunks as you move, the way a big open-world game does it. The map is cut into square chunks; the
// ones near the camera are built (a few per frame, so there is no stutter), the ones far behind are thrown away. A chunk holds its piece
// of ground, its roads (painted into a texture), and its water (trees are drawn by nature.js from the same per-square tree function collision uses). The sea far out is one big plane that follows the camera.
import * as THREE from 'three';
import { K } from './util.js';
import { createWaterMaterial } from './water.js';

const CHUNK = 600;     // px per chunk side (600 px = 60 units = 900 m)
const STEP = 15;       // px between ground vertices
const ROAD_COL = { motorway: ['#a8956b', '#d9c79c'], trunk: ['#a8956b', '#d9c79c'], primary: ['#b09c70', '#dccb9f'], secondary: ['#b9a578', '#d5c196'], tertiary: ['#c2b088', '#d0bd96'] };
const C = (h) => new THREE.Color(h);
const cGrass = C('#6f9a4a'), cGrass2 = C('#5c8a3e'), cSand = C('#e6d3a3'), cWet = C('#bfae84'), cForest = C('#3f6b34'), cRock = C('#8a8478'), cMud = C('#6d8a8c');

export function createStreamer({ scene, world, radius = 4, perFrame = 1 }) {
  const G = world, geo = G.geo, loaded = new Map(), queue = [];
  const nx = Math.ceil(G.W / CHUNK), ny = Math.ceil(G.H / CHUNK);
  const group = new THREE.Group(); scene.add(group);
  const water = createWaterMaterial();
  const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });

  // the open sea: one static grid over the whole sea area with the water's depth worked out per vertex (from the real coast), so waves only
  // rise where the sea is deep and the sheet stays flat, below the ground, under the land
  const SEA = { x0: -36000, x1: G.W + 2000, y0: -9000, y1: G.H + 9000, step: 500 }; // px
  const sgx = Math.ceil((SEA.x1 - SEA.x0) / SEA.step), sgy = Math.ceil((SEA.y1 - SEA.y0) / SEA.step), sPos = new Float32Array((sgx + 1) * (sgy + 1) * 3), sDep = new Float32Array((sgx + 1) * (sgy + 1)), sIdx = [];
  for (let j = 0; j <= sgy; j++) for (let i = 0; i <= sgx; i++) {
    const x = SEA.x0 + i * SEA.step, y = SEA.y0 + j * SEA.step, v = j * (sgx + 1) + i, sd = G.seaDist(x, y);
    sPos[v * 3] = x * K; sPos[v * 3 + 1] = -0.05; sPos[v * 3 + 2] = y * K; sDep[v] = sd < 0 ? Math.min(6, -sd / 120) : 0;
  }
  for (let j = 0; j < sgy; j++) for (let i = 0; i < sgx; i++) { const a = j * (sgx + 1) + i, b = a + 1, c = a + sgx + 1, d = c + 1; if (sDep[a] + sDep[b] + sDep[c] + sDep[d] > 0) sIdx.push(a, c, b, b, c, d); }
  const seaGeo = new THREE.BufferGeometry(); seaGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3)); seaGeo.setAttribute('depth', new THREE.BufferAttribute(sDep, 1)); seaGeo.setAttribute('river', new THREE.BufferAttribute(new Float32Array(sDep.length), 1)); seaGeo.setAttribute('flow', new THREE.BufferAttribute(new Float32Array(sDep.length * 2), 2)); seaGeo.setIndex(sIdx);
  const sea = new THREE.Mesh(seaGeo, water); sea.frustumCulled = false; sea.renderOrder = 0; group.add(sea);

  function buildChunk(cx, cy) {
    const x0 = cx * CHUNK, y0 = cy * CHUNK, n = CHUNK / STEP, nv = n + 1, g = new THREE.Group();
    // ground
    const pos = new Float32Array(nv * nv * 3), col = new Float32Array(nv * nv * 3), dep = new Float32Array(nv * nv), riv = new Float32Array(nv * nv), flo = new Float32Array(nv * nv * 2), idx = [];
    let anyWater = false; const tmp = new THREE.Color();
    for (let j = 0; j < nv; j++) for (let i = 0; i < nv; i++) {
      const x = x0 + i * STEP, y = y0 + j * STEP, h = G.heightAt(x, y), v = j * nv + i, wd = G.waterDist(x, y), e = G.landH(x, y);
      pos[v * 3] = x * K; pos[v * 3 + 1] = h; pos[v * 3 + 2] = y * K; dep[v] = Math.max(0, -h); if (h < 0.1) anyWater = true;
      { const rd = G.riverDist(x, y); if (rd < 70) { riv[v] = Math.max(0, Math.min(1, G.seaDist(x, y) / 350)) * (1 - Math.max(0, rd) / 70); const f = G.riverFlow(x, y); if (f) { flo[v * 2] = f[0]; flo[v * 2 + 1] = f[1]; } } } // rivers are calm, murky and flow; the sea is not
      if (wd < 45 && G.seaDist(x, y) < 160) tmp.copy(cSand).lerp(cWet, Math.max(0, Math.min(0.5, 1 - wd / 20)));
      else if (e > 22) tmp.copy(cRock).lerp(cForest, Math.max(0, Math.min(1, (30 - e) / 8)));
      else if (e > 8) tmp.copy(cForest).lerp(cGrass2, Math.max(0, Math.min(1, (14 - e) / 6)));
      else tmp.copy(cGrass).lerp(cGrass2, 0.5 + Math.sin(x / 90) * Math.sin(y / 110) * 0.5);
      if (wd < 0) tmp.copy(cWet).lerp(cMud, Math.min(1, -h / 3)); else if (wd < 30) tmp.lerp(cWet, 0.75 * (1 - wd / 30)); // a damp bank that fades out smoothly, not a one-square rim
      col[v * 3] = tmp.r; col[v * 3 + 1] = tmp.g; col[v * 3 + 2] = tmp.b;
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * nv + i, b = a + 1, c = a + nv, d = c + 1; idx.push(a, c, b, b, c, d); }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); gg.setAttribute('color', new THREE.BufferAttribute(col, 3)); gg.setIndex(idx); gg.computeVertexNormals();
    const ground = new THREE.Mesh(gg, groundMat); ground.receiveShadow = true; g.add(ground);
    // water: only where this chunk has some
    if (anyWater) {
      const wp = pos.slice(); for (let v = 0; v < nv * nv; v++) wp[v * 3 + 1] = 0;
      // only the squares that touch water (a whole-chunk sheet an inch above low ground bleeds through it at a distance)
      const widx = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * nv + i, b = a + 1, c = a + nv, d = c + 1; if (Math.min(pos[a * 3 + 1], pos[b * 3 + 1], pos[c * 3 + 1], pos[d * 3 + 1]) < 0.12) widx.push(a, c, b, b, c, d); }
      const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(wp, 3)); wg.setAttribute('depth', new THREE.BufferAttribute(dep, 1)); wg.setAttribute('river', new THREE.BufferAttribute(riv, 1)); wg.setAttribute('flow', new THREE.BufferAttribute(flo, 2)); wg.setIndex(widx);
      const wm = new THREE.Mesh(wg, water); wm.renderOrder = 1; wm.frustumCulled = false; g.add(wm);
    }
    // roads: painted into a texture laid just above the ground
    const segs = []; const seen = new Set();
    for (let cxx = x0 - 100; cxx <= x0 + CHUNK + 100; cxx += 150) for (let cyy = y0 - 100; cyy <= y0 + CHUNK + 100; cyy += 150) { /* gather by sampling the road grid */
      const l = G.roadIndex.grid.get(Math.floor(cxx / G.roadIndex.cell) + ',' + Math.floor(cyy / G.roadIndex.cell)); if (!l) continue;
      for (const i of l) if (!seen.has(i)) { seen.add(i); segs.push(G.roadIndex.segs[i]); }
    }
    if (segs.length) {
      const T = 512, s = T / CHUNK, cv = document.createElement('canvas'); cv.width = cv.height = T; const c2 = cv.getContext('2d'); c2.lineCap = 'round';
      const draw = (key, wmul, ci) => { for (const [ax, ay, bx, by, d] of segs) { if (d.w * wmul <= 0) continue; c2.strokeStyle = (ROAD_COL[d.cls] || ROAD_COL.tertiary)[ci]; c2.lineWidth = d.w * wmul * s; c2.beginPath(); c2.moveTo((ax - x0) * s, (ay - y0) * s); c2.lineTo((bx - x0) * s, (by - y0) * s); c2.stroke(); } };
      draw('edge', 1.1, 0); draw('surface', 0.82, 1);
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.flipY = false;
      const rg = gg.clone(); const uv = new Float32Array(nv * nv * 2); const rp = rg.attributes.position.array.slice();
      for (let v = 0; v < nv * nv; v++) { uv[v * 2] = (rp[v * 3] / K - x0) / CHUNK; uv[v * 2 + 1] = (rp[v * 3 + 2] / K - y0) / CHUNK; rp[v * 3 + 1] += 0.06; }
      rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); rg.deleteAttribute('color');
      const rm = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); rm.userData.tex = tex; g.add(rm);
    }
    group.add(g);
    return g;
  }
  function disposeChunk(g) {
    g.traverse((o) => { if (o.isMesh) { if (o.material?.map) o.material.map.dispose(); if (o.geometry) o.geometry.dispose(); } });
    group.remove(g);
  }

  let focusX = 0, focusY = 0;
  return {
    group, water, loaded: () => loaded.size, queued: () => queue.length,
    // call once a frame with the camera's world position (px) and the wall clock
    update(x, y, t, limit = perFrame) {
      focusX = x; focusY = y; water.uniforms.uTime.value = t;
      const ccx = Math.floor(x / CHUNK), ccy = Math.floor(y / CHUNK);
      // wanted chunks, nearest first
      const want = [];
      for (let dx = -radius; dx <= radius; dx++) for (let dy = -radius; dy <= radius; dy++) {
        const cx = ccx + dx, cy = ccy + dy; if (cx < 0 || cy < 0 || cx >= nx || cy >= ny || dx * dx + dy * dy > radius * radius + 1) continue;
        want.push([cx, cy, dx * dx + dy * dy]);
      }
      want.sort((a, b) => a[2] - b[2]);
      let built = 0;
      for (const [cx, cy] of want) { const k = cx + ',' + cy; if (!loaded.has(k)) { if (built >= limit) break; loaded.set(k, buildChunk(cx, cy)); built++; } }
      // throw away chunks well behind
      for (const [k, g] of loaded) { const [cx, cy] = k.split(',').map(Number); if ((cx - ccx) ** 2 + (cy - ccy) ** 2 > (radius + 1.6) ** 2) { disposeChunk(g); loaded.delete(k); } }
    },
    destroy() { for (const g of loaded.values()) disposeChunk(g); loaded.clear(); scene.remove(group); },
  };
}

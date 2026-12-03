// geo-stream.js: the real map, loaded in chunks as you move, the way a big open-world game does it. The map is cut into square chunks; the
// ones near the camera are built (a few per frame, so there is no stutter), the ones far behind are thrown away. A chunk holds its piece
// of ground, its roads (painted into a texture), its water and its trees. The sea far out is one big plane that follows the camera.
import * as THREE from 'three';
import { K } from './util.js';
import { createWaterMaterial } from './water.js';

const CHUNK = 600;     // px per chunk side (600 px = 60 units = 900 m)
const STEP = 25;       // px between ground vertices
const ROAD_COL = { motorway: ['#a8956b', '#d9c79c'], trunk: ['#a8956b', '#d9c79c'], primary: ['#b09c70', '#dccb9f'], secondary: ['#b9a578', '#d5c196'], tertiary: ['#c2b088', '#d0bd96'] };
const hash2 = (x, y, k = 0) => { let h = (Math.imul(x | 0, 0x9e3779b1) ^ Math.imul(y | 0, 0x85ebca6b) ^ Math.imul(k | 0, 0xc2b2ae35)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297a2d39) >>> 0; h ^= h >>> 15; return (h >>> 0) / 4294967296; };
const C = (h) => new THREE.Color(h);
const cGrass = C('#6f9a4a'), cGrass2 = C('#5c8a3e'), cSand = C('#e6d3a3'), cWet = C('#bfae84'), cForest = C('#3f6b34'), cRock = C('#8a8478'), cMud = C('#6d8a8c');

export function createStreamer({ scene, world, radius = 4, perFrame = 1 }) {
  const G = world, geo = G.geo, loaded = new Map(), queue = [];
  const nx = Math.ceil(G.W / CHUNK), ny = Math.ceil(G.H / CHUNK);
  const group = new THREE.Group(); scene.add(group);
  const water = createWaterMaterial();
  const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  const treeGeo = { trunk: new THREE.CylinderGeometry(0.4, 0.6, 4, 6), crown: new THREE.IcosahedronGeometry(2.6, 1), palm: new THREE.ConeGeometry(2.4, 5, 5) };
  const treeMat = { trunk: new THREE.MeshStandardMaterial({ color: '#6a4a2a', roughness: 1 }), crown: new THREE.MeshStandardMaterial({ color: '#3d7a35', roughness: 1, flatShading: true }) };
  treeGeo.trunk.translate(0, 2, 0);

  // the far sea: one plane that follows the camera, with the same water
  const seaGeo = new THREE.PlaneGeometry(6000, 6000, 1, 1); seaGeo.rotateX(-Math.PI / 2);
  seaGeo.setAttribute('depth', new THREE.BufferAttribute(new Float32Array(4).fill(6), 1));
  const sea = new THREE.Mesh(seaGeo, water); sea.position.y = -0.05; sea.frustumCulled = false; sea.renderOrder = 0; group.add(sea);

  function buildChunk(cx, cy) {
    const x0 = cx * CHUNK, y0 = cy * CHUNK, n = CHUNK / STEP, nv = n + 1, g = new THREE.Group();
    // ground
    const pos = new Float32Array(nv * nv * 3), col = new Float32Array(nv * nv * 3), dep = new Float32Array(nv * nv), idx = [];
    let anyWater = false; const tmp = new THREE.Color();
    for (let j = 0; j < nv; j++) for (let i = 0; i < nv; i++) {
      const x = x0 + i * STEP, y = y0 + j * STEP, h = G.heightAt(x, y), v = j * nv + i, wd = G.waterDist(x, y), e = G.landH(x, y);
      pos[v * 3] = x * K; pos[v * 3 + 1] = h; pos[v * 3 + 2] = y * K; dep[v] = Math.max(0, -h); if (h < 0.1) anyWater = true;
      if (h < 0) tmp.copy(cWet).lerp(cMud, Math.min(1, -h / 3));
      else if (wd < 45 && G.seaDist(x, y) < 160) tmp.copy(cSand).lerp(cWet, Math.max(0, Math.min(0.5, 1 - wd / 20)));
      else if (e > 22) tmp.copy(cRock).lerp(cForest, Math.max(0, Math.min(1, (30 - e) / 8)));
      else if (e > 8) tmp.copy(cForest).lerp(cGrass2, Math.max(0, Math.min(1, (14 - e) / 6)));
      else tmp.copy(cGrass).lerp(cGrass2, 0.5 + Math.sin(x / 90) * Math.sin(y / 110) * 0.5);
      col[v * 3] = tmp.r; col[v * 3 + 1] = tmp.g; col[v * 3 + 2] = tmp.b;
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * nv + i, b = a + 1, c = a + nv, d = c + 1; idx.push(a, c, b, b, c, d); }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); gg.setAttribute('color', new THREE.BufferAttribute(col, 3)); gg.setIndex(idx); gg.computeVertexNormals();
    const ground = new THREE.Mesh(gg, groundMat); ground.receiveShadow = true; g.add(ground);
    // water: only where this chunk has some
    if (anyWater) {
      const wp = pos.slice(); for (let v = 0; v < nv * nv; v++) wp[v * 3 + 1] = 0;
      const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(wp, 3)); wg.setAttribute('depth', new THREE.BufferAttribute(dep, 1)); wg.setIndex(idx);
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
    // trees: scattered from a fixed seed on dry land clear of roads, water and steep ground
    const trees = [];
    for (let k = 0; k < 40; k++) {
      const x = x0 + hash2(cx, cy, k * 3) * CHUNK, y = y0 + hash2(cx, cy, k * 3 + 1) * CHUNK, roll = hash2(cx, cy, k * 3 + 2);
      if (G.waterDist(x, y) < 50) continue; const r = G.roadAt(x, y); if (r) continue; const rd = G.roadIndex.nearest(x, y, 70); if (rd && rd.d < rd.data.w / 2 + 28) continue;
      const e = G.landH(x, y); if (e > 28 || roll > (e > 8 ? 0.9 : 0.55)) continue;
      trees.push([x, y, 0.8 + hash2(cx, cy, k * 7) * 0.6, G.seaDist(x, y) < 700 ? 1 : 0]);
    }
    if (trees.length) {
      const tr = new THREE.InstancedMesh(treeGeo.trunk, treeMat.trunk, trees.length), cr = new THREE.InstancedMesh(treeGeo.crown, treeMat.crown, trees.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();
      trees.forEach(([x, y, s2], i) => { const h = G.heightAt(x, y); sc.set(s2, s2, s2); p.set(x * K, h, y * K); m4.compose(p, q, sc); tr.setMatrixAt(i, m4); p.set(x * K, h + 5.2 * s2, y * K); sc.set(s2 * 1.1, s2 * 0.85, s2 * 1.1); m4.compose(p, q, sc); cr.setMatrixAt(i, m4); });
      tr.castShadow = cr.castShadow = true; g.add(tr, cr);
    }
    group.add(g);
    return g;
  }
  function disposeChunk(g) {
    g.traverse((o) => { if (o.isMesh) { if (o.material?.map) o.material.map.dispose(); if (o.geometry && o.geometry !== treeGeo.trunk && o.geometry !== treeGeo.crown) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose?.(); } });
    group.remove(g);
  }

  let focusX = 0, focusY = 0;
  return {
    group, water, loaded: () => loaded.size, queued: () => queue.length,
    // call once a frame with the camera's world position (px) and the wall clock
    update(x, y, t) {
      focusX = x; focusY = y; water.uniforms.uTime.value = t; sea.position.x = x * K; sea.position.z = y * K;
      const ccx = Math.floor(x / CHUNK), ccy = Math.floor(y / CHUNK);
      // wanted chunks, nearest first
      const want = [];
      for (let dx = -radius; dx <= radius; dx++) for (let dy = -radius; dy <= radius; dy++) {
        const cx = ccx + dx, cy = ccy + dy; if (cx < 0 || cy < 0 || cx >= nx || cy >= ny || dx * dx + dy * dy > radius * radius + 1) continue;
        want.push([cx, cy, dx * dx + dy * dy]);
      }
      want.sort((a, b) => a[2] - b[2]);
      let built = 0;
      for (const [cx, cy] of want) { const k = cx + ',' + cy; if (!loaded.has(k)) { if (built >= perFrame) break; loaded.set(k, buildChunk(cx, cy)); built++; } }
      // throw away chunks well behind
      for (const [k, g] of loaded) { const [cx, cy] = k.split(',').map(Number); if ((cx - ccx) ** 2 + (cy - ccy) ** 2 > (radius + 1.6) ** 2) { disposeChunk(g); loaded.delete(k); } }
    },
    destroy() { for (const g of loaded.values()) disposeChunk(g); loaded.clear(); scene.remove(group); },
  };
}

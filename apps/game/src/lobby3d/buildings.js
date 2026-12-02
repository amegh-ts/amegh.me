// buildings.js: every static thing standing on the map, built in 3D from the same data as the 2D game (room-core ZONES, STALLS, ARCHES,
// SIGNS, WATER, GRAVEYARD, PITCH, TEMPLE_GROUND, VIEWPOINT, the plaza and the lamp posts). Each building is made in a local group
// (origin at the centre of its footprint, on a levelled plinth, front toward +z = south), then its static meshes are merged per
// material ("baked") so the whole town costs a few hundred draw calls. Moving things (water jets, flags, labels, lighthouse beam)
// stay separate. At night the windows, doors, lantern bulbs and lamps glow, and up to 6 point lights follow the player.
import * as THREE from 'three';
import { K, mat, box, cyl, mesh, textTexture, signPlane, clamp } from './util.js';
import { lampPositions } from '../lobby/world-paint.js';

// ---------------------------------------------------------------- palette
const WOOD = '#6a4422', WOOD_D = '#4b3219', WOOD_L = '#9a6a3a', STONE = '#c9b58a', STONE_L = '#d8d2c2', STONE_D = '#a9a291', CREAM = '#f7edd4', BRASS = '#d9a840', GOLD = '#f2c14e';

export function build(ctx) {
  const D = ctx.data || {}, T = ctx.terrain;
  const group = new THREE.Group();
  const dyn = new THREE.Group(); // moving things, world space
  const labelsG = new THREE.Group();
  group.add(dyn, labelsG);
  const H = (x, y) => { try { const v = T.heightAt(x, y); return Number.isFinite(v) ? v : 0.5; } catch { return 0.5; } };
  const anims = [], glows = [], spots = [], labels = [];
  let buntG = null;

  // ---------------------------------------------------------------- materials that glow at night
  const glowMat = (color, emissive, k, base = 0, extra = {}) => { const m = new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: base, roughness: 0.45, ...extra }); glows.push({ m, k, base }); return m; };
  const GLASS = glowMat('#9bd0ee', '#ffc766', 1.15, 0, { roughness: 0.2 });
  const GLASS_D = glowMat('#5fa4d0', '#ffd98a', 1.0, 0, { roughness: 0.2 });
  const BULB = glowMat('#fff2b8', '#ffc85a', 2.4, 0.25);
  const WARM = glowMat('#ffd9a0', '#ffb347', 1.7, 0);
  const SCREEN = glowMat('#a7f3c8', '#4fcf8a', 1.6, 0.35);
  const STAINED = [0, 1, 2, 3].map((i) => glowMat(['#7fb6e6', '#d95b6c', '#f2c14e', '#8fd19e'][i], ['#7fb6e6', '#d95b6c', '#f2c14e', '#8fd19e'][i], 0.9, 0));
  const DOORLIT = glowMat('#ffe0a6', '#ffb040', 1.4, 0);

  // ---------------------------------------------------------------- textures and geometry helpers
  const tileTexCache = new Map();
  function tileTex() {
    if (tileTexCache.has('t')) return tileTexCache.get('t');
    let t = null;
    try {
      const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64); g.strokeStyle = 'rgba(0,0,0,.30)'; g.lineWidth = 2;
      for (let r = 0; r < 4; r++) { g.beginPath(); g.moveTo(0, r * 16 + 1); g.lineTo(64, r * 16 + 1); g.stroke(); for (let x = (r % 2) * 8; x < 64; x += 16) { g.beginPath(); g.moveTo(x, r * 16); g.lineTo(x, r * 16 + 16); g.stroke(); } }
      t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
    } catch { t = null; }
    tileTexCache.set('t', t); return t;
  }
  const roofMats = new Map();
  const roofMat = (color) => { if (!roofMats.has(color)) roofMats.set(color, new THREE.MeshStandardMaterial({ color, map: tileTex(), roughness: 0.9, side: THREE.DoubleSide })); return roofMats.get(color); };

  // a roof: base w x d at y = 0, ridge of length r along x at height h (r = w for a gable, 0 for a pyramid). Double sided, so winding is moot.
  function roofGeo(w, d, h, r) {
    const hw = w / 2, hd = d / 2, hr = Math.min(r, w) / 2;
    const A = [-hw, 0, -hd], B = [hw, 0, -hd], C = [hw, 0, hd], Dd = [-hw, 0, hd], R1 = [-hr, h, 0], R2 = [hr, h, 0];
    const tris = [[Dd, C, R2], [Dd, R2, R1], [B, A, R1], [B, R1, R2], [A, Dd, R1], [C, B, R2]];
    const pos = [], uv = [];
    for (const t of tris) {
      const [p, q, s] = t, ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = s[0] - p[0], vy = s[1] - p[1], vz = s[2] - p[2];
      if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-6) continue;
      for (const v of t) { pos.push(v[0], v[1], v[2]); uv.push((v[0] + v[2]) * 0.8, v[1] * 1.1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    return g;
  }
  function roof(p, w, d, h, r, x, y, z, color, ry = 0) {
    const m = new THREE.Mesh(roofGeo(w, d, h, r), roofMat(color)); m.castShadow = m.receiveShadow = true; m.position.set(x, y, z); m.rotation.y = ry; p.add(m); return m;
  }
  function prismGeo(w, h, d) { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g; }
  function archGeo(w, h, d) { const s = new THREE.Shape(), r = w / 2; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, Math.PI, false); s.lineTo(-r, 0); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 8 }); g.translate(0, 0, -d / 2); return g; }
  function ringGeo(w, h, r, band, depth) { // rounded-rect ring (outer w x h, band wide), lying flat, y from 0 up to depth
    const rr = (s, ww, hh, rad) => { const x = -ww / 2, y = -hh / 2; s.moveTo(x + rad, y); s.lineTo(x + ww - rad, y); s.quadraticCurveTo(x + ww, y, x + ww, y + rad); s.lineTo(x + ww, y + hh - rad); s.quadraticCurveTo(x + ww, y + hh, x + ww - rad, y + hh); s.lineTo(x + rad, y + hh); s.quadraticCurveTo(x, y + hh, x, y + hh - rad); s.lineTo(x, y + rad); s.quadraticCurveTo(x, y, x + rad, y); };
    const s = new THREE.Shape(); rr(s, w, h, r); const hole = new THREE.Path(); rr(hole, w - band * 2, h - band * 2, Math.max(0.2, r - band)); s.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 6 }); g.rotateX(-Math.PI / 2); return g;
  }
  function canvasTex(w, h, draw) {
    try { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; } catch { return null; }
  }

  // small builders: y is the BOTTOM of the thing, x/z its centre
  const bx = (p, w, h, d, x, y, z, color, o) => { const m = box(w, h, d, color, o); m.position.set(x, y + h / 2, z); p.add(m); return m; };
  const cl = (p, rt, rb, h, x, y, z, color, seg = 12, o) => { const m = cyl(rt, rb, h, color, seg, o); m.position.set(x, y + h / 2, z); p.add(m); return m; };
  const ball = (p, r, x, y, z, color, sx = 1, sy = 1, sz = 1) => { const m = mesh(new THREE.SphereGeometry(r, 9, 6), color); m.position.set(x, y, z); m.scale.set(sx, sy, sz); p.add(m); return m; };
  const put = (p, geo, color, x, y, z, rx = 0, ry = 0, rz = 0, o) => { const m = mesh(geo, color, o); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); p.add(m); return m; };
  const _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1);
  function beam(p, a, b, t, color) { // a thin square beam between two points (parent has no rotation)
    _a.set(...a); _b.set(...b); const len = _a.distanceTo(_b); if (len < 1e-4) return null;
    const m = box(t, t, len, color); m.position.copy(_a).add(_b).multiplyScalar(0.5); m.quaternion.copy(_q.setFromUnitVectors(_z, _b.sub(_a).normalize())); p.add(m); return m;
  }
  function plane(p, w, h, color, x, y, z, rx = 0, o = {}) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), typeof color === 'string' ? mat(color, { side: THREE.DoubleSide, ...o }) : color); m.position.set(x, y, z); m.rotation.x = rx; m.receiveShadow = true; p.add(m); return m; }
  function sign(p, text, w, h, x, y, z, o = {}) { const m = signPlane(text, w, h, { bg: '#1b1b20', fg: '#fff', font: '700 40px ui-sans-serif,system-ui,sans-serif', radius: 10, pad: 2, ...o }); m.position.set(x, y, z); p.add(m); return m; }

  // a window / glass pane on the +z face
  function win(p, x, y, z, w, h, o = {}) {
    const frame = o.frame || WOOD_D;
    bx(p, w + 0.45, h + 0.45, 0.22, x, y - 0.225, z, frame);
    const gl = box(w, h, 0.26, o.dark ? GLASS_D : GLASS); gl.position.set(x, y + h / 2, z + 0.02); p.add(gl);
    if (o.cross !== false) { bx(p, 0.14, h, 0.34, x, y, z + 0.03, frame); bx(p, w, 0.14, 0.34, x, y + h / 2 - 0.07, z + 0.03, frame); }
    if (o.shutter) { bx(p, w * 0.45, h + 0.3, 0.2, x - w / 2 - w * 0.25, y - 0.15, z + 0.02, o.shutter); bx(p, w * 0.45, h + 0.3, 0.2, x + w / 2 + w * 0.25, y - 0.15, z + 0.02, o.shutter); }
    if (o.sill !== false) bx(p, w + 0.9, 0.22, 0.6, x, y - 0.4, z + 0.18, o.sill || STONE_D);
  }
  function archWindow(p, x, y, z, w, h, frame = WOOD, glass = GLASS_D) { // arched pane with a frame behind it
    put(p, archGeo(w + 0.5, h + 0.3, 0.25), frame, x, y - 0.1, z, 0, 0, 0);
    put(p, archGeo(w, h, 0.3), glass, x, y, z + 0.03, 0, 0, 0);
  }
  function archDoor(p, x, z, w, h, color, frame, lit = false) {
    put(p, archGeo(w + 0.7, h + 0.35, 0.3), frame, x, 0, z, 0, 0, 0);
    put(p, archGeo(w, h, 0.34), lit ? DOORLIT : color, x, 0, z + 0.04, 0, 0, 0);
    bx(p, 0.12, h * 0.85, 0.4, x, 0, z + 0.06, WOOD_D);
  }
  function stripes(p, x0, w, n, yTop, zBack, len, drop, colA, colB, thick = 0.14) { // an awning of coloured stripes sloping down toward the front
    const sw = w / n, ang = Math.atan2(drop, len), L = Math.hypot(len, drop);
    for (let i = 0; i < n; i++) {
      const m = box(sw * 0.999, thick, L, i % 2 ? colB : colA); m.position.set(x0 + (i + 0.5) * sw, yTop - drop / 2, zBack + len / 2); m.rotation.x = ang; p.add(m);
      bx(p, sw * 0.999, 0.55, 0.1, x0 + (i + 0.5) * sw, yTop - drop - 0.5, zBack + len, i % 2 ? colB : colA);
    }
  }
  function lean(p, w, len, drop, x, yTop, zBack, material) { // a plain sloping slab
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.26, Math.hypot(len, drop)), material); m.castShadow = m.receiveShadow = true;
    m.position.set(x, yTop - drop / 2, zBack + len / 2); m.rotation.x = Math.atan2(drop, len); p.add(m); return m;
  }
  function steps(p, w, n, x, z, color = STONE_L, rise = 0.3, run = 0.7) { for (let k = 0; k < n; k++) bx(p, w + (n - k - 1) * 0.5, rise * (n - k), run * (n - k) + 0.2, x, 0, z + run * (n - k) / 2 - 0.1 + (k * 0), color); }
  function lanternGlow(p, x, y, z) { bx(p, 0.7, 0.14, 0.7, x, y + 1.0, z, '#3a2a1a'); bx(p, 0.7, 0.14, 0.7, x, y, z, '#3a2a1a'); const b = box(0.5, 0.9, 0.5, BULB); b.position.set(x, y + 0.5, z); p.add(b); }
  function stringLights(p, x0, x1, y, z, sag, n) {
    for (let k = 0; k <= n; k++) { const q = k / n; ball(p, 0.2, x0 + (x1 - x0) * q, y - sag * 4 * q * (1 - q), z, BULB); }
    for (let k = 0; k < n; k++) { const q0 = k / n, q1 = (k + 1) / n; beam(p, [x0 + (x1 - x0) * q0, y - sag * 4 * q0 * (1 - q0), z], [x0 + (x1 - x0) * q1, y - sag * 4 * q1 * (1 - q1), z], 0.06, '#2a2118'); }
  }

  // ---------------------------------------------------------------- sites, baking, labels, light spots
  function siteRect(x0, y0, w, h, color = STONE, o = {}) {
    let mn = 1e9, mx = -1e9;
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { const v = H(x0 + w * i / 4, y0 + h * j / 4); mn = Math.min(mn, v); mx = Math.max(mx, v); }
    const top = Math.max(mx, 0.1) + (o.lift ?? 0.2), g = new THREE.Group(), m = o.margin ?? 0.45;
    g.position.set((x0 + w / 2) * K, top, (y0 + h / 2) * K);
    if (!o.noPlinth) { const ph = top - mn + 0.4, pl = box(w * K + m * 2, ph, h * K + m * 2, color); pl.position.y = -ph / 2; g.add(pl); }
    return { g, w: w * K, d: h * K, top, mn, mx, cx: g.position.x, cz: g.position.z, x0, y0, wpx: w, hpx: h };
  }
  const site = (z, color, o) => siteRect(z.x, z.y, z.w, z.h, color, o);
  const world = (S, x, y, z) => [S.cx + x, S.top + y, S.cz + z]; // a point in a site's local frame, in world units

  // merge the static meshes of src (by material) into a few big meshes under dest. Anything flagged userData.dyn stays where it is.
  function bake(src, dest) {
    src.updateMatrixWorld(true);
    const buckets = new Map(), rm = [];
    src.traverse((o) => {
      if (!o.isMesh || o.userData.dyn || !o.geometry?.attributes?.position) return;
      rm.push(o);
      const key = o.material.uuid + (o.castShadow ? 'c' : 'n') + (o.receiveShadow ? 'r' : 'n');
      let b = buckets.get(key); if (!b) { b = { m: o.material, geos: [], cast: o.castShadow, recv: o.receiveShadow }; buckets.set(key, b); }
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      if (!g.attributes.normal) g.computeVertexNormals();
      g.applyMatrix4(o.matrixWorld); b.geos.push(g);
    });
    for (const o of rm) { o.parent?.remove(o); o.geometry.dispose(); }
    for (const b of buckets.values()) {
      let n = 0; for (const g of b.geos) n += g.attributes.position.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let at = 0;
      for (const g of b.geos) {
        const c = g.attributes.position.count; pos.set(g.attributes.position.array, at * 3); nor.set(g.attributes.normal.array, at * 3);
        if (g.attributes.uv) uv.set(g.attributes.uv.array, at * 2); at += c; g.dispose();
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.computeBoundingSphere(); geo.computeBoundingBox();
      const m = new THREE.Mesh(geo, b.m); m.castShadow = b.cast; m.receiveShadow = b.recv; dest.add(m);
    }
  }
  function finish(g) { try { group.add(g); bake(g, group); } catch (e) { console.warn('[buildings] bake failed', e); } }

  function addSpot(x, y, z, int = 26, col = '#ffc766', dist = 30) { spots.push({ x, y, z, int, col, dist }); }
  function addLabel(text, x, y, z, accent = '#fff', range = 150) {
    if (!text) return;
    const cw = Math.min(512, Math.ceil((String(text).length * 17.5 + 52) / 8) * 8), u = 0.026;
    const g = new THREE.Group(); g.position.set(x, y, z);
    const chip = signPlane(text, cw * u, 56 * u, { w: cw, h: 56, bg: 'rgba(14,14,18,.9)', fg: '#ffffff', font: '600 28px ui-sans-serif,system-ui,sans-serif', radius: 14, pad: 2 });
    chip.material.depthTest = false; chip.renderOrder = 20; g.add(chip);
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(cw * u * 0.8, 0.1), new THREE.MeshBasicMaterial({ color: accent, depthTest: false, transparent: true })); strip.position.set(0, -56 * u * 0.36, 0.01); strip.renderOrder = 21; g.add(strip);
    labelsG.add(g); labels.push({ g, x, z, r2: range * range });
  }
  function flag(x, y, z, w, h, color) { // a fluttering flag, hoisted from its left edge
    const geo = new THREE.PlaneGeometry(w, h, 8, 2); geo.translate(w / 2, 0, 0);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.8 })); m.castShadow = true; m.position.set(x, y, z); m.userData.dyn = true; dyn.add(m);
    const p = geo.attributes.position, ox = Float32Array.from(p.array);
    anims.push((f) => { for (let i = 0; i < p.count; i++) { const px = ox[i * 3]; p.setZ(i, Math.sin(px * 1.4 - f.t * 5 + x) * 0.18 * (px / w) * (1 + w * 0.15)); p.setY(i, ox[i * 3 + 1] - (px / w) * 0.06 * Math.sin(f.t * 3)); } p.needsUpdate = true; });
    return m;
  }

  // ================================================================ the four projects
  function oppam(z) {
    const S = site(z, STONE), g = S.g, hd = S.d / 2, acc = z.accent;
    const bw = 30, bd = 15, zc = -hd + 1 + bd / 2 + 0.5, fz = zc + bd / 2;
    bx(g, bw, 7.4, bd, 0, 0, zc, CREAM); bx(g, bw + 0.3, 0.55, bd + 0.3, 0, 5.7, zc, acc); bx(g, bw + 0.5, 0.3, bd + 0.5, 0, 0, zc, '#c9b58a');
    roof(g, bw + 3.6, bd + 4, 5.6, 14, 0, 7.4, zc, '#b4472a');
    const dm = put(g, prismGeo(5.2, 3, 2.4), '#7a2c18', 0, 9.5, zc + 3.2, 0, 0, 0); dm.scale.set(1, 1, 1);
    for (let k = 0; k < 5; k++) bx(g, 0.1, 2.4, 0.15, -1.6 + k * 0.8, 9.7, zc + 4.45, '#e8b98a');
    // veranda
    bx(g, bw - 3, 0.4, 5, 0, 0, fz + 2.5, STONE_L); for (const sx of [-12, -6, 6, 12]) bx(g, 0.5, 4.6, 0.5, sx, 0.4, fz + 4.6, WOOD);
    lean(g, bw - 2, 5.2, 1.0, 0, 5.4, fz - 0.2, roofMat('#a43e24')); bx(g, bw - 2, 0.3, 0.3, 0, 4.2, fz + 4.7, WOOD_D);
    archDoor(g, 0, fz, 4.2, 5.6, '#6b3f1f', acc); steps(g, 5, 2, 0, fz + 4.8);
    win(g, -9, 2.4, fz, 4.4, 3.2, { shutter: acc }); win(g, 9, 2.4, fz, 4.4, 3.2, { shutter: acc });
    lanternGlow(g, -3.6, 3.7, fz + 3.9); lanternGlow(g, 3.6, 3.7, fz + 3.9);
    win(g, -9, 2.4, zc - bd / 2 - 0.0, 3, 3, { sill: false });
    for (const sx of [-1, 1]) { // flower planters beside the house
      bx(g, 2.6, 4, 2.4, sx * 17.5, 0, hd - 3, WOOD_D); bx(g, 2.2, 0.6, 2, sx * 17.5, 4, hd - 3, '#3f7a2c');
      for (let k = 0; k < 5; k++) ball(g, 0.34, sx * 17.5 - 0.8 + (k % 3) * 0.8, 4.8, hd - 3.5 + (k % 2) * 0.7, ['#f472b6', '#fde047', '#ffffff'][k % 3]);
    }
    for (const sx of [-1, 1]) { cl(g, 0.7, 0.55, 1.1, sx * 12.5, 0.4, fz + 5.7, '#b8542a', 10); ball(g, 0.75, sx * 12.5, 1.9, fz + 5.7, '#4aa04a'); }
    bx(g, 5.6, 0.4, 0.7, 6, 0.9, hd - 0.3, WOOD); bx(g, 0.4, 0.9, 0.5, 3.6, 0, hd - 0.3, WOOD_D); bx(g, 0.4, 0.9, 0.5, 8.4, 0, hd - 0.3, WOOD_D);
    addSpot(...world(S, 0, 4.2, fz + 4.2), 28); addLabel(z.label, ...world(S, 0, 17, zc + 1), acc);
    finish(g);
  }

  function travalet(z) {
    const S = site(z, '#b9c3d2'), g = S.g, hd = S.d / 2, acc = z.accent, fz = hd - 1.2, bw = 31, bd = 17, zc = fz - bd / 2;
    bx(g, bw, 11, bd, 0, 0, zc, '#f4f7fb'); bx(g, bw + 0.6, 4, bd + 0.6, 0, 7.2, zc, acc); bx(g, bw + 0.8, 0.4, bd + 0.8, 0, 11, zc, '#cfd8e3');
    bx(g, bw + 0.2, 0.3, bd + 0.2, 0, 11.4, zc, '#e5ebf3'); bx(g, bw, 0.9, 0.5, 0, 11.4, fz - 0.1, '#e5ebf3'); // parapet
    win(g, -9.5, 2.4, fz, 6.4, 4.2, { dark: false, frame: '#334155', sill: '#8a97ab', cross: false }); win(g, 9.5, 2.4, fz, 6.4, 4.2, { frame: '#334155', sill: '#8a97ab', cross: false });
    bx(g, 2.2, 3, 0.1, -10.8, 2.8, fz + 0.2, '#ffffff'); bx(g, 1.4, 0.3, 0.1, -10.8, 2.6, fz + 0.25, acc);
    bx(g, 5.6, 6.2, 0.3, 0, 0, fz + 0.02, '#1e3a5f'); const gd = box(4.8, 5.8, 0.34, GLASS); gd.position.set(0, 2.9, fz + 0.06); g.add(gd); bx(g, 0.2, 5.8, 0.4, 0, 0, fz + 0.08, '#1e3a5f');
    steps(g, 6, 1, 0, fz + 0.6, '#e2e8f0');
    stripes(g, -bw / 2 - 0.8, bw + 1.6, 9, 6.9, fz, 3.4, 1.4, acc, '#ffffff');
    // globe on a pole, west of the roof edge
    bx(g, 0.4, 3, 0.4, -bw / 2 + 2.6, 11.8, zc + 3, '#475569'); ball(g, 1.5, -bw / 2 + 2.6, 15.8, zc + 3, '#3b82f6'); ball(g, 0.6, -bw / 2 + 2.2, 16.0, zc + 4.2, '#4ade80', 1.6, 1, 0.5); ball(g, 0.5, -bw / 2 + 3.3, 15.2, zc + 4.4, '#4ade80', 1.2, 0.8, 0.5);
    const rg = put(g, new THREE.TorusGeometry(1.52, 0.04, 6, 24), '#ffffff', -bw / 2 + 2.6, 15.8, zc + 3, Math.PI / 2, 0, 0);
    // the tour bus beside it
    const bus = new THREE.Group(); bus.position.set(bw / 2 + 11, 0, hd - 5.5); g.add(bus);
    bx(bus, 15, 3.4, 4.6, 0, 0.9, 0, '#f4a21c'); bx(bus, 15.04, 0.5, 4.64, 0, 1.4, 0, '#1f2937'); bx(bus, 14.2, 0.5, 4.7, 0, 3.9, 0, '#ffd27a');
    for (let k = 0; k < 5; k++) { for (const sz of [-1, 1]) bx(bus, 1.9, 1.5, 0.12, -5.2 + k * 2.4, 2.4, sz * 2.33, '#cfeafe'); }
    bx(bus, 0.14, 1.9, 3.8, 7.55, 2.1, 0, '#cfeafe');
    for (const wx of [-4.8, 4.2]) for (const sz of [-1, 1]) { put(bus, new THREE.CylinderGeometry(0.9, 0.9, 0.7, 12), '#16161a', wx, 0.9, sz * 2.0, Math.PI / 2, 0, 0); put(bus, new THREE.CylinderGeometry(0.4, 0.4, 0.74, 8), '#9aa3af', wx, 0.9, sz * 2.0, Math.PI / 2, 0, 0); }
    ball(bus, 0.3, 7.6, 1.6, 1.4, BULB); ball(bus, 0.3, 7.6, 1.6, -1.4, BULB);
    // signpost and luggage
    bx(g, 0.5, 6.6, 0.5, -bw / 2 - 5, 0, hd - 1.5, WOOD_D); bx(g, 3.6, 1.6, 0.3, -bw / 2 - 7, 5.2, hd - 1.5, acc); bx(g, 2.6, 1.8, 1.8, -bw / 2 - 3.4, 0, hd + 0.2, '#a14a2a'); bx(g, 2.2, 1.4, 1.0, -bw / 2 - 1.2, 0, hd + 0.4, '#2f5bc0');
    addSpot(...world(S, 0, 4, fz + 3), 28, '#9fd8ff'); addLabel(z.label, ...world(S, 0, 17.5, zc), acc);
    finish(g);
  }

  function bank(z) {
    const S = site(z, '#bdb9aa'), g = S.g, hd = S.d / 2, acc = z.accent, fz = hd - 2.4, bw = 31, bd = 15, zc = fz - bd / 2;
    bx(g, bw + 0.8, 0.9, bd + 0.8, 0, 0, zc, '#ece9e0'); for (let k = 0; k < 3; k++) bx(g, 7 + (2 - k) * 1.4, 0.3 * (3 - k), 1.0 * (3 - k) + 1.0, 0, 0, fz + 1.4 + (1.0 * (3 - k) + 1.0) / 2 - 0.5, '#ece9e0');
    bx(g, bw, 9.6, bd, 0, 0.9, zc, '#f6f6f0'); bx(g, bw + 2.4, 1.0, bd + 2.4, 0, 10.5, zc, '#e2e0d4');
    const ped = put(g, prismGeo(bw + 2.8, 5.2, 1.6), '#f3f2ea', 0, 11.5, fz + 1.3); ped.castShadow = true;
    put(g, prismGeo(bw - 1.2, 4.2, 0.4), '#d8d6c8', 0, 11.6, fz + 2.2);
    put(g, new THREE.CylinderGeometry(1.5, 1.5, 0.3, 20), acc, 0, 12.6, fz + 2.45, Math.PI / 2, 0, 0);
    const rp = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: textTexture('₹', { w: 64, h: 64, fg: '#fff', font: '700 46px ui-sans-serif,system-ui,sans-serif' }), transparent: true })); rp.position.set(0, 12.6, fz + 2.62); g.add(rp);
    for (let i = 0; i < 5; i++) { const cx = -12.8 + i * 6.4; cl(g, 0.8, 0.9, 7.6, cx, 1.2, fz + 1.4, '#efeee6', 14); bx(g, 2.2, 0.5, 2.2, cx, 8.8, fz + 1.4, '#d6d4c6'); bx(g, 2.2, 0.5, 2.2, cx, 0.9, fz + 1.4, '#d6d4c6'); }
    bx(g, bw + 2, 0.4, 3.4, 0, 9.4, fz + 1.4, '#d6d4c6'); bx(g, bw, 0.3, 4.4, 0, 0.9, fz + 1.2, STONE_L);
    archDoor(g, 0, fz, 4.4, 6.2, '#6e4620', '#2a1a0a'); ball(g, 0.25, -0.6, 3.0, fz + 0.35, '#ffd36b'); ball(g, 0.25, 0.6, 3.0, fz + 0.35, '#ffd36b');
    for (const wx of [-10, 10]) win(g, wx, 4.2, fz, 3, 3.6, { sill: '#cfcbb8', frame: '#bdb9aa' });
    // ATM kiosk east
    const ax = bw / 2 + 4.7, atm = new THREE.Group(); atm.position.set(ax, 0, hd - 1); g.add(atm);
    bx(atm, 4.6, 7.8, 3, 0, 0, 0, '#2a3140'); const scr = box(3.2, 2.2, 0.2, SCREEN); scr.position.set(0, 5.0, 1.55); atm.add(scr); bx(atm, 2.6, 0.7, 0.3, 0, 3.0, 1.55, '#0f141c');
    for (let k = 0; k < 6; k++) bx(atm, 0.6, 0.5, 0.2, -0.9 + (k % 3) * 0.9, 1.4 + Math.floor(k / 3) * 0.8 * -1 + 0.8, 1.55, '#6b7488');
    // SMS tower west: a lattice mast with a beacon
    const tx = -bw / 2 - 4.6, tz = -hd + 8, hgt = 24, tw = 3;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) beam(g, [tx + sx * tw, 0, tz + sz * tw], [tx + sx * 0.25, hgt, tz + sz * 0.25], 0.32, '#64748b');
    for (let k = 1; k < 8; k++) { const y0 = hgt * k / 8, y1 = hgt * (k + 1) / 8, r0 = tw * (1 - k / 8) + 0.25, r1 = tw * (1 - (k + 1) / 8) + 0.25; for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) { beam(g, [tx + a[0] * r0, y0, tz + a[1] * r0], [tx + a[0] * r0 + (b[0] - a[0]) * r0, y0, tz + a[1] * r0 + (b[1] - a[1]) * r0], 0.14, '#64748b'); beam(g, [tx + a[0] * r0, y0, tz + a[1] * r0], [tx + b[0] * r1, y1, tz + b[1] * r1], 0.1, '#64748b'); } }
    ball(g, 0.6, tx, hgt + 0.4, tz, acc);
    const sg = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.06, 6, 16, Math.PI * 0.7), new THREE.MeshBasicMaterial({ color: '#4ade80', transparent: true, opacity: 0.8 })); sg.position.set(S.cx + tx, S.top + hgt + 0.4, S.cz + tz); sg.rotation.z = Math.PI * 0.15; sg.userData.dyn = true; dyn.add(sg);
    anims.push((f) => { sg.rotation.y = f.t * 0.8; sg.material.opacity = 0.4 + 0.4 * Math.sin(f.t * 3); });
    addSpot(...world(S, ax, 4, hd + 1.5), 18, '#9cf0c0', 22); addSpot(...world(S, 0, 4, fz + 3), 24); addLabel(z.label, ...world(S, 0, 17.5, zc), acc);
    finish(g);
  }

  function office(z) {
    const S = site(z, '#8895a8'), g = S.g, hd = S.d / 2, acc = z.accent, fz = hd - 1.2, bw = 33, bd = 17, zc = fz - bd / 2;
    bx(g, bw, 12.6, bd, 0, 0, zc, '#44546a'); bx(g, bw + 0.4, 0.8, bd + 0.4, 0, 12.6, zc, '#27323f'); bx(g, bw + 0.2, 0.8, bd + 0.2, 0, 2.0, zc, acc);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) { const gx = -13.5 + c * 5.4, gy = 3.6 + r * 4.4; const gl = box(4.4, 3.8, 0.24, r === 0 && c % 3 === 1 ? GLASS : GLASS_D); gl.position.set(gx, gy + 1.9, fz + 0.04); g.add(gl); bx(g, 4.8, 0.2, 0.3, gx, gy - 0.1, fz + 0.04, '#1f2a37'); }
    bx(g, 5.2, 0.4, 3.2, 0, 6.5 - 0.0, fz + 1.6, '#e8edf4'); bx(g, 0.3, 5.5, 0.3, -2.4, 0, fz + 2.9, '#c7d0dc'); bx(g, 0.3, 5.5, 0.3, 2.4, 0, fz + 2.9, '#c7d0dc');
    bx(g, 5.2, 6.2, 0.3, 0, 0, fz + 0.02, '#0f172a'); const dr = box(4.4, 5.8, 0.34, GLASS); dr.position.set(0, 2.9, fz + 0.06); g.add(dr); bx(g, 0.2, 5.8, 0.4, 0, 0, fz + 0.1, '#0f172a'); steps(g, 6.4, 1, 0, fz + 0.7, '#dfe5ee');
    // rooftop gear
    bx(g, 3.6, 1.8, 2.2, -10, 13.4, zc - 2, '#66758a'); bx(g, 3.6, 0.4, 2.2, -10, 15.2, zc - 2, '#4c5a6e'); bx(g, 7.4, 0.8, 2, 10, 13.4, zc + 1, WOOD_D);
    for (let k = 0; k < 6; k++) ball(g, 0.6, 7.2 + k * 1.2, 14.6, zc + 1, '#3f9a3a', 1, 1.1, 1);
    // planters
    for (const px of [-14.2, 14.2]) { bx(g, 3.2, 1.4, 1.6, px, 0, hd + 0.1, '#5b6678'); for (let k = 0; k < 4; k++) ball(g, 0.55, px - 1.2 + k * 0.8, 2.0, hd + 0.1, '#3f9a3a'); }
    // team board: two posts and a white board with coloured cards
    const bxw = -bw / 2 - 5.6; bx(g, 0.5, 4.4, 0.5, bxw - 2.4, 0, hd - 2.2, WOOD); bx(g, 0.5, 4.4, 0.5, bxw + 2.4, 0, hd - 2.2, WOOD); bx(g, 7.8, 6.4, 0.5, bxw, 3.5, hd - 2.2, '#3b2a18'); bx(g, 7.0, 5.7, 0.2, bxw, 3.85, hd - 1.9, '#f8fafc');
    const cols = [acc, '#38bdf8', '#34d399']; for (let c = 0; c < 3; c++) for (let k = 0; k < 2 + (c % 2); k++) bx(g, 1.7, 1.1, 0.12, bxw - 2.2 + c * 2.2, 8.0 - k * 1.5 - 0.0, hd - 1.75, cols[c]);
    // bike rack
    for (let i = 0; i < 3; i++) put(g, new THREE.TorusGeometry(1.0, 0.1, 6, 14), '#64748b', bw / 2 + 2.8 + i * 2.6, 1.1, hd - 0.2, 0, 0, 0);
    bx(g, 8.4, 0.2, 0.2, bw / 2 + 4.0, 0.0, hd - 0.2, '#64748b'); beam(g, [bw / 2 + 2.2, 0.6, hd + 0.6], [bw / 2 + 3.4, 2.0, hd + 0.6], 0.12, '#ef4444'); beam(g, [bw / 2 + 3.4, 2.0, hd + 0.6], [bw / 2 + 4.6, 0.6, hd + 0.6], 0.12, '#ef4444');
    addSpot(...world(S, 0, 4, fz + 3), 26, '#cfe8ff'); addLabel(z.label, ...world(S, 0, 17, zc), acc);
    finish(g);
  }

  // ================================================================ guestbook, chai stall, scoreboard
  function guestbook(z) {
    const S = site(z, WOOD_D, { margin: 0.2 }), g = S.g, w = S.w, hd = S.d / 2;
    bx(g, w, 5, 0.7, 0, 0.5, hd - 2.4, '#7c5530'); bx(g, w + 0.5, 0.45, 1.1, 0, 5.4, hd - 2.4, WOOD_D); bx(g, w + 0.5, 0.35, 1.1, 0, 0.3, hd - 2.4, WOOD_D);
    for (let k = 1; k < 12; k++) bx(g, 0.1, 4.6, 0.12, -w / 2 + k * w / 12, 0.7, hd - 2.0, '#5a3b1e');
    for (const px of [-w / 2 + 2, w / 2 - 2.8]) bx(g, 0.8, 1.2, 0.8, px, 0, hd - 2.4, WOOD_D);
    const notes = ['#fde68a', '#fecaca', '#bfdbfe', '#bbf7d0', '#fbcfe8', '#ffffff'];
    for (let k = 0; k < 46; k++) { const nx = -w / 2 + 1.3 + ((k * 37) % 100) / 100 * (w - 2.6), ny = 1.1 + ((k * 53) % 100) / 100 * 3.5; bx(g, 0.85, 0.7, 0.06, nx, ny, hd - 1.98, notes[k % 6]); }
    for (const sx of [-1, 1]) lanternGlow(g, sx * (w / 2 - 6), 5.9, hd - 2.4);
    addSpot(...world(S, 0, 3, hd - 0.5), 16); addLabel(z.label, ...world(S, 0, 8.4, hd - 2.4), z.accent);
    finish(g);
  }
  function chai(z) {
    const S = site(z, '#8a6a46', { margin: 0.2 }), g = S.g, hd = S.d / 2, w = S.w;
    bx(g, w - 1, 3, 3.2, 0, 0, hd - 4.4, '#8a5a2a'); bx(g, w - 0.8, 0.35, 3.6, 0, 3.0, hd - 4.4, '#5a3818'); bx(g, w - 1, 6, 0.4, 0, 0, -hd + 0.8, '#7a5030');
    for (const px of [-w / 2 + 0.6, w / 2 - 0.6]) { bx(g, 0.4, 6, 0.4, px, 0, -hd + 0.9, WOOD_D); bx(g, 0.4, 6, 0.4, px, 0, hd - 1.2, WOOD_D); }
    stripes(g, -w / 2 - 0.7, w + 1.4, 7, 6.6, -hd + 0.8, S.d - 0.4, 1.6, '#f97316', '#fff7ed');
    for (let i = 0; i < 4; i++) { bx(g, 0.5, 0.8, 0.5, -3.4 + i * 1.8, 3.35, hd - 3.4, '#f1f5f9'); bx(g, 0.42, 0.4, 0.42, -3.4 + i * 1.8, 3.35, hd - 3.4, '#c2803a'); }
    cl(g, 0.8, 0.9, 1.4, w / 2 - 2.0, 3.35, hd - 4.6, '#aab3bf', 12); cl(g, 0.3, 0.8, 0.5, w / 2 - 2.0, 4.75, hd - 4.6, '#8a93a0', 12);
    sign(g, 'Sulaimani', 5, 1.0, 0, 4.9, hd - 2.5, { bg: '#4a2f16', fg: '#fef3c7', font: '700 40px ui-sans-serif,system-ui,sans-serif' });
    for (const bxx of [-w / 2 + 2, w / 2 - 2]) lanternGlow(g, bxx, 5.0, hd - 2.4);
    cl(g, 0.7, 0.6, 0.9, -w / 2 - 1.6, 0, hd - 0.4, '#5a3818', 10); cl(g, 0.7, 0.6, 0.9, -w / 2 - 1.6, 0, hd - 2.4, '#5a3818', 10);
    addSpot(...world(S, 0, 4.8, hd - 2), 20, '#ffc15a', 24); addLabel(z.label, ...world(S, 0, 8.6, hd - 3), z.accent, 120);
    finish(g);
  }
  function scores(z) {
    const S = site(z, '#8a6a46', { margin: 0.2 }), g = S.g, hd = S.d / 2, w = S.w;
    bx(g, 0.8, 4.6, 0.8, -w / 2 + 1.6, 0, hd - 2.6, WOOD_D); bx(g, 0.8, 4.6, 0.8, w / 2 - 1.6, 0, hd - 2.6, WOOD_D);
    bx(g, w, 5.8, 0.7, 0, 2.6, hd - 2.6, '#233044'); bx(g, w - 0.8, 0.3, 0.2, 0, 2.9, hd - 2.2, '#eab308'); bx(g, w - 0.8, 0.3, 0.2, 0, 7.9, hd - 2.2, '#eab308'); bx(g, 0.3, 5.0, 0.2, -w / 2 + 0.5, 2.9, hd - 2.2, '#eab308'); bx(g, 0.3, 5.0, 0.2, w / 2 - 0.5, 2.9, hd - 2.2, '#eab308');
    cl(g, 0.9, 0.35, 1.5, 0, 5.8, hd - 2.2, '#facc15', 10); bx(g, 0.3, 0.7, 0.3, 0, 5.2, hd - 2.2, '#facc15'); bx(g, 1.5, 0.3, 0.5, 0, 4.9, hd - 2.2, '#facc15');
    sign(g, 'Scoreboard', 7.6, 1.1, 0, 3.0, hd - 2.2, { bg: null, fg: '#fde68a', font: '700 40px ui-sans-serif,system-ui,sans-serif' });
    addSpot(...world(S, 0, 4, hd), 16, '#ffe9a8'); addLabel(z.label, ...world(S, 0, 10.8, hd - 2.4), z.accent, 120);
    finish(g);
  }
  function infoBoard(z) {
    const S = site(z, '#8a6a46', { margin: 0.1, noPlinth: false }), g = S.g, hd = S.d / 2, w = S.w;
    bx(g, 0.5, 2.6, 0.5, -w / 2 + 1.2, 0, hd - 2.2, WOOD_D); bx(g, 0.5, 2.6, 0.5, w / 2 - 1.2, 0, hd - 2.2, WOOD_D);
    bx(g, w, 3.4, 0.5, 0, 1.6, hd - 2.2, WOOD_L); bx(g, w - 1.6, 0.2, 0.08, 0, 1.8, hd - 1.92, z.accent);
    sign(g, z.label, w - 0.8, 1.9, 0, 2.7, hd - 1.9, { bg: null, fg: '#fef3c7', font: '700 38px ui-sans-serif,system-ui,sans-serif' });
    addLabel(z.label, ...world(S, 0, 6.6, hd - 2.2), z.accent, 55);
    finish(g);
  }

  // ================================================================ landmarks
  function temple(z) {
    const S = site(z, STONE_D), g = S.g, w = S.w, d = S.d, hd = d / 2;
    bx(g, w + 0.6, 1.1, d + 0.6, 0, 0, 0, '#cdc6b4'); const Y = 1.1; // granite platform
    for (let k = 0; k < 3; k++) bx(g, 12 + (2 - k) * 1.6, 0.35 * (3 - k), 0.8 * (3 - k) + 0.6, 0, 0, hd + 0.3 + k * 0.0, '#ddd6c4');
    const sz = -2.4, sw = 12.4, sd = 10.4;
    bx(g, sw, 9, sd, 0, Y, sz, '#f8f1dc'); bx(g, sw + 0.1, 0.6, sd + 0.1, 0, Y + 4.4, sz, '#8a2f1b'); bx(g, sw + 0.7, 0.4, sd + 0.7, 0, Y + 9, sz, '#e2d6b2');
    // lower verandah roof (nalambalam), the sanctum rising through it
    roof(g, w + 1, d + 1.2, 2.6, 12, 0, Y + 6.2, 0, '#9a4e26');
    // two-tier copper roof
    roof(g, 17, 15.4, 3.6, 3, 0, Y + 9.4, sz, '#b0622c'); bx(g, 8.4, 1.4, 6.6, 0, Y + 12.8, sz, '#f1e6c8'); roof(g, 11.4, 9.6, 3.2, 1, 0, Y + 14.2, sz, '#b86e34');
    cl(g, 0.12, 0.12, 2, 0, Y + 17.3, sz, GOLD, 6); ball(g, 0.55, 0, Y + 17.6, sz, GOLD); ball(g, 0.35, 0, Y + 18.4, sz, GOLD); cl(g, 0.0, 0.3, 1.0, 0, Y + 18.5, sz, GOLD, 8);
    // front colonnade under the verandah
    const fz = hd - 1.4;
    for (let k = 0; k < 9; k++) { const px = -w / 2 + 1.8 + k * ((w - 3.6) / 8); cl(g, 0.38, 0.45, 6.0, px, Y, fz, '#8a5c2e', 8); bx(g, 1.1, 0.35, 1.1, px, Y, fz, WOOD_D); bx(g, 1.1, 0.35, 1.1, px, Y + 5.9, fz, WOOD_D); }
    bx(g, w - 1.6, 0.5, 0.7, 0, Y + 5.9, fz, '#6a4422');
    for (const sx of [-1, 1]) { bx(g, 0.7, 6.2, 0.7, sx * (w / 2 - 1.8), Y, -hd + 2.2, '#8a5c2e'); bx(g, 0.7, 6.2, 0.7, sx * (w / 2 - 1.8), Y, -hd / 2, '#8a5c2e'); }
    // sanctum doorway with warm lamplight
    put(g, archGeo(3.8, 4.4, 0.34), '#2a1a0a', 0, Y, sz + sd / 2 + 0.02); put(g, archGeo(3.0, 3.8, 0.4), DOORLIT, 0, Y, sz + sd / 2 + 0.05);
    ball(g, 0.35, -2.4, Y + 1.0, sz + sd / 2 + 0.6, BULB); ball(g, 0.35, 2.4, Y + 1.0, sz + sd / 2 + 0.6, BULB);
    // brass lamp pillar (deepastambham) at the front-left
    const lx = -w / 2 + 4.6, lz = hd + 1.6; bx(g, 2.2, 0.6, 2.2, lx, 0, lz, STONE_L); cl(g, 0.25, 0.3, 5.4, lx, 0.6, lz, '#c9993a', 8);
    for (let k = 0; k < 4; k++) { cl(g, 1.2 - k * 0.1, 1.2 - k * 0.1, 0.12, lx, 1.8 + k * 1.1, lz, BRASS, 14); for (const o of [-0.8 + k * 0.1, 0, 0.8 - k * 0.1]) ball(g, 0.16, lx + o, 2.0 + k * 1.1, lz, BULB); }
    addSpot(...world(S, 0, Y + 2.2, sz + sd / 2 + 1.4), 32, '#ffb347', 34); addSpot(...world(S, lx, 4, lz), 14, '#ffd36b', 20);
    addLabel(z.label, ...world(S, 0, Y + 22, sz), z.accent, 220);
    finish(g);
  }

  function mosque(z) {
    const S = site(z, '#bda97a'), g = S.g, w = S.w, d = S.d, hd = d / 2, hw = 13, fz = hd - 0.6, bd = d - 1.6, zc = fz - bd / 2;
    bx(g, hw * 2, 7.2, bd, 0, 0, zc, '#f6efdc'); bx(g, hw * 2 + 0.3, 1.0, bd + 0.3, 0, 0, zc, '#bda97a');
    roof(g, hw * 2 + 4.4, bd + 4.4, 3.4, hw * 2 - 4, 0, 7.2, zc, '#8e4a2a');
    bx(g, hw * 2 - 8, 3.4, bd - 4, 0, 7.2, zc, '#f1e8d0'); roof(g, hw * 2 - 4.4, bd - 1.2, 3.0, hw * 2 - 11, 0, 10.6, zc, '#98512e');
    bx(g, hw * 2 - 16, 2.6, bd - 8, 0, 10.6, zc, '#f1e8d0'); roof(g, hw * 2 - 11, bd - 5, 2.8, 4, 0, 13.2, zc, '#a25a34');
    cl(g, 0.12, 0.12, 2.2, 0, 15.8, zc, GOLD, 6); ball(g, 0.5, 0, 18.0, zc, GOLD);
    for (let k = 0; k < 5; k++) { const wx = -9.6 + k * 4.8; archWindow(g, wx, 2.6, fz + 0.01, 3.0, 3.4, WOOD, GLASS_D); for (let q = 1; q < 5; q++) bx(g, 0.07, 3.0, 0.1, wx - 1.5 + q * 0.6, 2.7, fz + 0.4, '#8a5a2e'); for (let q = 0; q < 3; q++) bx(g, 2.8, 0.07, 0.1, wx, 3.2 + q * 0.7, fz + 0.4, '#8a5a2e'); }
    archDoor(g, 0, fz, 4.4, 4.2, '#5a3a1a', BRASS); steps(g, 5.4, 2, 0, fz + 0.4);
    for (const sx of [-1, 1]) { lanternGlow(g, sx * 4, 3.6, fz + 0.5); }
    // a minaret-like pillar with a green crescent mast on the north-east corner (the 2D game's roof finial, tall)
    addSpot(...world(S, 0, 3, fz + 2), 24, '#ffc766'); addLabel(z.label, ...world(S, 0, 21, zc), z.accent, 200);
    finish(g);
  }

  function lighthouse(z) {
    const S = site(z, '#9a9484'), g = S.g, hd = S.d / 2;
    bx(g, 9.4, 4, 9.4, 0, 0, 0, '#cfc8b8'); bx(g, 9.8, 0.4, 9.8, 0, 4, 0, '#b3ad9d');
    put(g, archGeo(2.4, 3.2, 0.4), '#4a3a2a', 0, 0, 4.7);
    for (let k = 0; k < 8; k++) { const r0 = 3.4 - 1.5 * k / 8, r1 = 3.4 - 1.5 * (k + 1) / 8; cl(g, r1, r0, 2.45, 0, 4.2 + k * 2.45, 0, k % 2 ? '#e44d4d' : '#f6f4ee', 18); }
    for (let k = 0; k < 3; k++) bx(g, 0.5, 1.2, 0.3, 0, 7 + k * 5.5, 3.0 - k * 0.45, '#2a303c');
    const top = 4.2 + 8 * 2.45; cl(g, 3.6, 3.1, 0.5, 0, top, 0, '#2a303c', 18);
    for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; bx(g, 0.12, 1.1, 0.12, Math.cos(a) * 3.4, top + 0.5, Math.sin(a) * 3.4, '#2a303c'); }
    cl(g, 3.45, 3.45, 0.1, 0, top + 1.5, 0, '#2a303c', 18);
    const lan = cl(g, 1.5, 1.5, 3.0, 0, top + 0.5, 0, GLASS, 14); lan.material = WARM; bx(g, 0.18, 3.0, 0.18, 0, top + 0.5, 1.52, '#2a303c'); bx(g, 0.18, 3.0, 0.18, 1.52, top + 0.5, 0, '#2a303c');
    cl(g, 0.1, 2.2, 1.6, 0, top + 3.5, 0, '#2a303c', 14); ball(g, 0.3, 0, top + 5.3, 0, GOLD);
    addSpot(...world(S, 0, top + 2, 2.5), 60, '#fff0b0', 48); addLabel(z.label, ...world(S, 0, top + 8, 0), z.accent, 260);
    const beamG = new THREE.Group(); beamG.position.set(S.cx, S.top + top + 2, S.cz); beamG.userData.dyn = true; dyn.add(beamG);
    const bm = new THREE.MeshBasicMaterial({ color: '#fff4c4', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    const bg = new THREE.CylinderGeometry(4.5, 0.5, 70, 12, 1, true); bg.rotateZ(-Math.PI / 2); bg.translate(35, 0, 0);
    for (const ry of [0, Math.PI]) { const m = new THREE.Mesh(bg, bm); m.rotation.y = ry; m.userData.dyn = true; beamG.add(m); }
    anims.push((f, n) => { beamG.rotation.y = f.t * 0.7; bm.opacity = 0.22 * n; beamG.visible = n > 0.02; });
    finish(g);
  }

  function uruYard(z) {
    const S = site(z, '#a98c5c'), g = S.g, w = S.w, d = S.d, hd = d / 2;
    bx(g, w - 0.4, 0.18, d - 4, 0, 0, 2, '#c9ac78'); // sawdust floor
    bx(g, w - 2, 4.8, 3.4, 0, 0, -hd + 2.2, '#8a6234'); for (let k = 0; k < 14; k++) bx(g, 0.1, 4.7, 0.1, -w / 2 + 2 + k * 1.6, 0, -hd + 0.5, '#5a3c1c');
    roof(g, w + 0.4, 6.6, 2.6, w - 1, 0, 4.8, -hd + 2.2, '#a9542c');
    // the hull: planked on the right, bare ribs on the left
    const hx = -1, hy = 2.4, hz = 2.2;
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 8, 0, Math.PI, Math.PI / 2, Math.PI / 2), mat('#c28a4c', { side: THREE.DoubleSide })); shell.castShadow = shell.receiveShadow = true;
    shell.scale.set(3.4, 3.6, 11.6); shell.rotation.y = Math.PI / 2; shell.position.set(hx, hy + 3.6, hz); g.add(shell);
    for (let k = 0; k < 6; k++) { const px = hx - 11 + k * 1.8, f = Math.sqrt(Math.max(0, 1 - ((px - hx) / 11.6) ** 2)); put(g, new THREE.TorusGeometry(1, 0.1, 5, 12, Math.PI), '#d9b27a', px, hy + 3.6, hz, 0, Math.PI / 2, Math.PI).scale.set(3.4 * f + 0.01, 3.6 * f + 0.01, 1); }
    bx(g, 23, 0.4, 0.6, hx, hy + 0.2, hz, '#4b3219'); bx(g, 1.1, 1.8, 0.8, hx + 11.4, hy + 3.2, hz, '#6a3c18');
    for (const k of [-8, -2, 4, 9]) bx(g, 0.8, hy, 0.8, hx + k, 0, hz, WOOD_D);
    for (const k of [-6, 0, 6]) { beam(g, [hx + k, 0, hz + 4], [hx + k + 1, 8.6, hz + 3.3], 0.3, '#8a6234'); }
    beam(g, [hx - 6, 8.2, hz + 3.7], [hx + 7, 8.5, hz + 3.1], 0.12, '#d9c8a0');
    for (let k = 0; k < 3; k++) cl(g, 0.5, 0.5, 5.6, w / 2 - 4, 0.9 + k * 0.9, hd - 2.0 - k * 0.0, '#a8743c', 8).rotation.z = Math.PI / 2;
    for (let k = 0; k < 4; k++) bx(g, 1.4, 1.1, 1.4, -w / 2 + 2 + (k % 2) * 1.6, 0.18 + Math.floor(k / 2) * 1.1, hd - 2.4, '#c28a4c');
    addSpot(...world(S, 0, 3, hd), 14, '#ffc766', 20); addLabel(z.label, ...world(S, 0, 12.4, 0), z.accent, 200);
    finish(g);
  }

  function tnt(z) {
    const S = site(z, '#7d2020'), g = S.g, hd = S.d / 2, w = S.w, fz = hd - 0.8, bd = S.d - 1.6, zc = fz - bd / 2;
    bx(g, w, 10.6, bd, 0, 0, zc, '#c9302c'); bx(g, w + 0.5, 1.0, bd + 0.5, 0, 10.6, zc, '#6e1212'); bx(g, w, 1.4, bd, 0, 0, zc, '#7d2020');
    // big sign above the roof
    bx(g, 19.2, 5.8, 1.0, 0, 11.6, fz - 1.2, '#7a1212'); bx(g, 18.4, 5.0, 0.4, 0, 12.0, fz - 0.7, '#c62828'); bx(g, 17, 0.14, 0.12, 0, 12.3, fz - 0.45, '#fff'); bx(g, 17, 0.14, 0.12, 0, 16.5, fz - 0.45, '#fff');
    sign(g, 'T nd T', 12, 3.0, 0, 13.4, fz - 0.44, { bg: null, fg: '#ffffff', font: '800 54px ui-sans-serif,system-ui,sans-serif' }); sign(g, 'SHAWAYA', 6, 1.1, 0, 12.3, fz - 0.44, { bg: null, fg: '#fde68a', font: '700 40px ui-sans-serif,system-ui,sans-serif' });
    for (const wx of [-8.2, 8.2]) { bx(g, 9.8, 5.8, 0.3, wx, 3.0, fz, '#4a0d0d'); const gl = box(9, 5.0, 0.3, WARM); gl.position.set(wx, 5.5, fz + 0.06); g.add(gl); }
    cl(g, 0.15, 0.15, 4.4, -8.2, 3.3, fz + 0.4, '#3b3b44', 6); cl(g, 1.4, 0.9, 3.4, -8.2, 3.6, fz + 0.4, '#8a3d1a', 10); ball(g, 0.5, -6.3, 4.8, fz + 0.4, '#ffb347', 0.5, 1.5, 0.5);
    bx(g, 6.4, 6.4, 0.3, 0, 0, fz + 0.02, '#4a0d0d'); bx(g, 5.2, 5.8, 0.34, 0, 0, fz + 0.08, DOORLIT); bx(g, 0.2, 5.8, 0.4, 0, 0, fz + 0.1, '#4a0d0d'); steps(g, 6.8, 1, 0, fz + 0.6, '#f1e2c4');
    bx(g, 3.2, 1.2, 0.1, 2.0, 2.8, fz + 0.3, '#c62828'); sign(g, 'OPEN', 2.6, 0.9, 2.0, 2.95, fz + 0.38, { bg: '#c62828', fg: '#fff', font: '800 44px ui-sans-serif,system-ui,sans-serif' });
    stripes(g, -w / 2 - 0.8, w + 1.6, 14, 6.4, fz, 2.8, 1.3, '#c62828', '#ffffff');
    stringLights(g, -w / 2 + 0.6, w / 2 - 0.6, 6.0, fz + 3.0, 0.8, 14);
    // chalk menu board and two tables
    const mx = -8.8 - 0.0; beam(g, [mx - 1.5, 0, hd + 2.4], [mx - 0.7, 3.8, hd + 2.0], 0.14, '#6a4a2a'); beam(g, [mx + 1.5, 0, hd + 2.4], [mx + 0.7, 3.8, hd + 2.0], 0.14, '#6a4a2a'); bx(g, 3, 3.2, 0.2, mx, 0.6, hd + 2.1, '#26332b'); bx(g, 2.2, 0.1, 0.1, mx, 2.3, hd + 2.22, '#f5ecd0'); bx(g, 1.6, 0.1, 0.1, mx, 1.7, hd + 2.22, '#f5ecd0');
    for (const tx of [-w / 2 + 4, w / 2 - 4]) { cl(g, 1.4, 1.4, 0.15, tx, 1.4, hd + 2.4, '#f5f5f0', 14); cl(g, 0.15, 0.15, 1.4, tx, 0, hd + 2.4, '#b71c1c', 6); for (const sx of [-2.2, 2.2]) { cl(g, 0.7, 0.7, 0.15, tx + sx, 0.95, hd + 2.4, '#c62828', 10); cl(g, 0.1, 0.1, 0.95, tx + sx, 0, hd + 2.4, '#7a1818', 6); } }
    addSpot(...world(S, 0, 4, fz + 3), 30, '#ffb060'); addSpot(...world(S, 8, 5.5, fz + 2), 18, '#ffcf80'); addLabel(z.label, ...world(S, 0, 20, zc), z.accent);
    finish(g);
  }

  function church(z) {
    const S = site(z, '#a9a292'), g = S.g, hd = S.d / 2, w = S.w, d = S.d;
    bx(g, w + 0.8, 0.8, d - 0.6, 0, 0, -0.3, '#d9d4c6'); const Y = 0.8; steps(g, 6.8, 2, 0, hd - 0.2, '#e1dccd');
    const fz = hd - 1.2, bd = d - 2.6, zc = fz - bd / 2;
    bx(g, w, 7.2, bd, 0, Y, zc, '#f6f2e8'); roof(g, d - 0.6 + 1.4, w + 1.6, 4.4, d - 0.6 + 1.4, 0, Y + 7.2, zc, '#b3502f', Math.PI / 2);
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) { const wz = zc - 4.4 + k * 4.4; if (k === 2) continue; put(g, archGeo(1.8, 3.8, 0.3), '#6b6252', sx * (w / 2 + 0.02), Y + 1.6, wz, 0, sx * Math.PI / 2, 0); put(g, archGeo(1.4, 3.4, 0.34), STAINED[(k + (sx > 0 ? 1 : 0)) % 4], sx * (w / 2 + 0.06), Y + 1.8, wz, 0, sx * Math.PI / 2, 0); }
    for (const wx of [-6.8, 6.8]) { put(g, archGeo(2.2, 4.4, 0.3), '#6b6252', wx, Y + 1.8, fz + 0.02); put(g, archGeo(1.8, 4.0, 0.34), STAINED[wx < 0 ? 0 : 1], wx, Y + 2.0, fz + 0.06); bx(g, 0.1, 4.0, 0.4, wx, Y + 2.0, fz + 0.1, '#ffffff'); }
    // bell tower
    const tw = 6.8, tz = fz - 3.4, th = 16;
    bx(g, tw, th, 6.8, 0, Y, tz, '#faf6ec'); bx(g, tw + 0.6, 0.5, 7.4, 0, Y + 4.2, tz, '#e4dcc8'); bx(g, tw + 0.6, 0.5, 7.4, 0, Y + th - 0.5, tz, '#e4dcc8');
    put(g, archGeo(2.6, 2.8, 0.3), '#2b2620', 0, Y + th - 4, tz + 3.42); ball(g, 0.6, 0, Y + th - 3.2, tz + 3.5, '#c99a3a', 1, 1.2, 1);
    put(g, new THREE.ConeGeometry(5.1, 5.4, 4), '#c25a36', 0, Y + th + 2.7, tz, 0, Math.PI / 4, 0);
    bx(g, 0.28, 3.2, 0.28, 0, Y + th + 5.2, tz, '#f2efe6'); bx(g, 1.8, 0.28, 0.28, 0, Y + th + 6.7, tz, '#f2efe6');
    // door and the rose window
    archDoor(g, 0, tz + 3.4, 2.8, 5.2, '#8a5e30', '#4a3322'); const rw = put(g, new THREE.CylinderGeometry(1.2, 1.2, 0.3, 16), '#6b6252', 0, Y + 6.6, tz + 3.42, Math.PI / 2, 0, 0);
    for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.95, 8, k * Math.PI / 2, Math.PI / 2), STAINED[k]); m.position.set(0, Y + 6.6, tz + 3.6); g.add(m); }
    for (const sx of [-1, 1]) { bx(g, 0.2, 1, 0.2, sx * 3.0, Y + 3.7, tz + 3.55, '#3b3b44'); ball(g, 0.34, sx * 3.0, Y + 3.5, tz + 3.7, BULB); }
    addSpot(...world(S, 0, 3.5, hd + 1.4), 24, '#ffd36b'); addLabel(z.label, ...world(S, 0, Y + th + 10, tz), z.accent, 220);
    finish(g);
  }

  // ================================================================ bus shelters and auto stands
  function busShelter(z) {
    const S = siteRect(z.x, z.y, z.w, z.h, '#8c97a6', { margin: 0.3 }), face = z.side === 'w' ? Math.PI / 2 : z.side === 'e' ? -Math.PI / 2 : 0;
    const root = new THREE.Group(); root.position.copy(S.g.position);
    const ph = S.top - S.mn + 0.4, plinth = box(S.w + 0.6, ph, S.d + 0.6, '#8c97a6'); plinth.position.y = -ph / 2; root.add(plinth);
    const s = new THREE.Group(); s.rotation.y = face; root.add(s);
    const bw = 5.4, bd = 2.6;
    bx(s, bw, 0.25, bd, 0, 3.0, 0, '#2d7fd0'); bx(s, bw + 0.5, 0.45, bd + 0.5, 0, 3.25, 0, '#1a4f8f');
    const gl = box(bw - 0.4, 2.8, 0.1, mat('#7dc8eb', { transparent: true, opacity: 0.55 })); gl.position.set(0, 1.5, -bd / 2 + 0.1); s.add(gl);
    for (const sx of [-1, 1]) { bx(s, 0.25, 3.1, 0.25, sx * (bw / 2 - 0.15), 0, -bd / 2 + 0.2, '#2b3a4f'); bx(s, 0.25, 3.1, 0.25, sx * (bw / 2 - 0.15), 0, bd / 2 - 0.2, '#2b3a4f'); }
    bx(s, bw - 1, 0.28, 0.8, 0, 0.9, -bd / 2 + 0.7, WOOD); bx(s, 0.25, 0.9, 0.5, -1.8, 0, -bd / 2 + 0.7, WOOD_D); bx(s, 0.25, 0.9, 0.5, 1.8, 0, -bd / 2 + 0.7, WOOD_D);
    const sx = bw / 2 + 1.4; bx(s, 0.18, 5.2, 0.18, sx, 0, 0.5, '#3a4150'); bx(s, 2.4, 1.6, 0.14, sx, 3.9, 0.5, '#1f6fd0'); sign(s, 'BUS', 2.0, 1.0, sx, 4.7, 0.6, { bg: null, fg: '#fff', font: '800 48px ui-sans-serif,system-ui,sans-serif' });
    finish(root); addSpot(S.cx, S.top + 3, S.cz, 12, '#cfe8ff', 14); addLabel(z.label, S.cx, S.top + 7.6, S.cz, z.accent, 60);
  }

  function autoStand(z) {
    const cx = z.x + z.w / 2, cy = z.y + z.h / 2, S = siteRect(cx - 40, cy - 24, 80, 48, '#8a6a46', { margin: 0.2, lift: 0.12 }), g = S.g;
    bx(g, 7.4, 0.12, 4.0, 0, 0, 0, '#6b6f78'); const a = new THREE.Group(); a.position.set(0, 0.1, 0); g.add(a);
    bx(a, 6.6, 1.5, 3.0, 0, 0.9, 0, '#f2c20a'); bx(a, 6.7, 0.3, 3.04, 0, 1.5, 0, '#111827'); bx(a, 1.8, 2.4, 2.4, 2.3, 0.7, 0, '#f2c20a'); ball(a, 0.3, 3.4, 1.3, 0.9, '#fff7c2'); ball(a, 0.3, 3.4, 1.3, -0.9, '#fff7c2');
    for (const [sx, sz] of [[-1.8, -1], [-1.8, 1]]) { bx(a, 0.2, 2.0, 0.2, sx, 2.4, sz * 1.3, '#111827'); }
    bx(a, 0.2, 2.0, 0.2, 3.0, 2.4, 0.0, '#111827'); bx(a, 7.0, 0.32, 3.4, -0.2, 4.4, 0, '#1f2937'); bx(a, 5.6, 0.2, 3.0, -0.8, 4.65, 0, '#2c3748');
    for (const [wx, wz] of [[-2.2, 1.7], [-2.2, -1.7], [3.1, 0]]) put(a, new THREE.CylinderGeometry(0.7, 0.7, 0.5, 12), '#16161a', wx, 0.7, wz, Math.PI / 2, 0, 0);
    a.rotation.y = 0; bx(g, 0.2, 3.4, 0.2, -3.9, 0, 2.0, '#3a4150'); sign(g, 'Auto', 2.6, 1.0, -3.9, 3.6, 2.12, { bg: '#111', fg: '#fde68a', font: '700 44px ui-sans-serif,system-ui,sans-serif' }); bx(g, 2.8, 1.2, 0.14, -3.9, 3.1, 2.04, '#111');
    addLabel(z.label, ...world(S, 0, 7, 0), z.accent, 55); finish(g);
  }

  // ================================================================ market stalls
  const STALL_COL = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#14b8a6'];
  function stall(s) {
    const names = D.STALL_NAMES || [], S = siteRect(s.x, s.y, s.w, s.h, '#8a6a46', { margin: 0.2, lift: 0.14 }), g = S.g, hd = S.d / 2, c = STALL_COL[s.i % 6], kind = s.i % 4, w = S.w;
    bx(g, w - 0.6, 3.6, 0.4, 0, 0, -hd + 0.6, '#7a5030'); bx(g, w - 0.6, 1.3, 2.0, 0, 0, hd - 3.0, '#9a6a36'); bx(g, w - 0.4, 0.22, 2.2, 0, 1.3, hd - 3.0, '#6a4420');
    for (const px of [-w / 2 + 0.5, w / 2 - 0.5]) { bx(g, 0.3, 3.8, 0.3, px, 0, -hd + 0.7, WOOD_D); bx(g, 0.3, 3.6, 0.3, px, 0, hd - 1.5, WOOD_D); }
    stripes(g, -w / 2 - 0.5, w + 1, 5, 3.9, -hd + 0.4, S.d - 0.5, 0.9, c, '#ffffff', 0.12);
    sign(g, String(names[s.i % names.length] || 'Stall'), 5.8, 0.95, 0, 2.55, hd - 1.2, { bg: 'rgba(15,15,20,.88)', fg: '#fef3c7', font: '600 44px ui-sans-serif,system-ui,sans-serif' });
    for (let i = 0; i < 5; i++) {
      const gx = -w / 2 + 1.4 + i * 2.0, gy = 1.55;
      if (kind === 0) ball(g, 0.5, gx, gy + 0.5, hd - 3.0, ['#ef4444', '#f59e0b', '#84cc16'][i % 3]);
      else if (kind === 1) bx(g, 1.4, 1.0, 1.2, gx, gy, hd - 3.0, i % 2 ? '#c28a4c' : c);
      else if (kind === 2) cl(g, 0.7, 0.55, 0.8, gx, gy, hd - 3.0, '#d9895a', 10);
      else { for (let k = 0; k < 3; k++) ball(g, 0.3, gx - 0.4 + k * 0.4, gy + 0.9, hd - 3.0, ['#f472b6', '#fde047', '#fb923c'][k]); bx(g, 0.12, 0.8, 0.12, gx, gy, hd - 3.0, '#3f9a3a'); }
    }
    return { S, g };
  }

  // ================================================================ gateway arch, plaza, viewpoint
  function arch(a) {
    const g = new THREE.Group(), cols = ['#ef4444', '#facc15', '#22c55e', '#3b82f6', '#f97316'], pts = [];
    for (const sy of [-1, 1]) {
      const px = a.x * K, pz = (a.y + sy * 70) * K, h0 = H(a.x, a.y + sy * 70), p = new THREE.Group(); p.position.set(px, h0 - 0.1, pz); g.add(p);
      bx(p, 2.6, 0.9, 2.6, 0, 0, 0, STONE_D); bx(p, 2.0, 8.2, 2.0, 0, 0.9, 0, '#e8dcb8'); bx(p, 2.5, 0.5, 2.5, 0, 9.1, 0, '#b4472a'); bx(p, 2.5, 0.3, 2.5, 0, 8.6, 0, '#b4472a'); bx(p, 2.5, 0.26, 2.5, 0, 9.6, 0, GOLD); ball(p, 0.75, 0, 10.5, 0, BRASS);
      pts.push([px, h0 + 9.0, pz]);
    }
    const [p0, p1] = pts, sag = 2.0, n = 13;
    for (let k = 0; k < n; k++) { const q0 = k / n, q1 = (k + 1) / n, pt = (q) => [p0[0] + (p1[0] - p0[0]) * q, p0[1] + (p1[1] - p0[1]) * q - sag * 4 * q * (1 - q), p0[2] + (p1[2] - p0[2]) * q]; beam(g, pt(q0), pt(q1), 0.08, '#6a4422'); }
    for (let k = 1; k < n; k++) { const q = k / n, x = p0[0], y = p0[1] + (p1[1] - p0[1]) * q - sag * 4 * q * (1 - q), z = p0[2] + (p1[2] - p0[2]) * q; const t = put(g, prismGeo(1.2, 1.3, 0.05), cols[k % 5], x, y - 1.3, z, 0, Math.PI / 2, Math.PI); t.castShadow = false; }
    finish(g);
  }

  function plaza() {
    const c = D.SPAWN || { x: 2150, y: 1950 }, R = (D.PLAZA_R || 170) * K;
    let mn = 1e9, mx = -1e9;
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, v = H(c.x + Math.cos(a) * R / K, c.y + Math.sin(a) * R / K); mn = Math.min(mn, v); mx = Math.max(mx, v); }
    mx = Math.max(mx, H(c.x, c.y)); const top = mx + 0.2, g = new THREE.Group(); g.position.set(c.x * K, top, c.y * K);
    const ph = top - mn + 0.4; const rim = cyl(R + 0.8, R + 1.3, ph, '#b8995f', 40); rim.position.y = -ph / 2; g.add(rim);
    const tex = canvasTex(512, 512, (cx, w) => { cx.fillStyle = '#e6d6a8'; cx.fillRect(0, 0, w, w); cx.strokeStyle = 'rgba(150,120,70,.4)'; cx.lineWidth = 2; const m = w / 2, sc = m / 170; for (let r = 30; r < 170; r += 30) { cx.beginPath(); cx.arc(m, m, r * sc, 0, 7); cx.stroke(); } for (let a = 0; a < 16; a++) { const an = a / 16 * Math.PI * 2; cx.beginPath(); cx.moveTo(m + Math.cos(an) * 30 * sc, m + Math.sin(an) * 30 * sc); cx.lineTo(m + Math.cos(an) * 170 * sc, m + Math.sin(an) * 170 * sc); cx.stroke(); } });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(R, 40), new THREE.MeshStandardMaterial({ color: '#ffffff', map: tex, roughness: 0.95 })); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.02; disc.receiveShadow = true; g.add(disc);
    for (let k = 0; k < 24; k++) { const an = k / 24 * Math.PI * 2; ball(g, 0.5, Math.cos(an) * 4.6, 0.2, Math.sin(an) * 4.6, k % 2 ? '#f59e0b' : '#ef4444', 1, 0.5, 1); }
    for (let k = 0; k < 12; k++) { const an = k / 12 * Math.PI * 2 + 0.26; ball(g, 0.4, Math.cos(an) * 6.6, 0.18, Math.sin(an) * 6.6, '#ffffff', 1, 0.5, 1); }
    // the nilavilakku brass lamp
    cl(g, 1.8, 2.1, 0.5, 0, 0, 0, '#c9993a', 18); cl(g, 0.3, 0.45, 3.4, 0, 0.5, 0, '#d9a840', 10);
    for (let k = 0; k < 3; k++) { cl(g, 1.5 - k * 0.15, 1.5 - k * 0.15, 0.14, 0, 1.4 + k * 0.8, 0, BRASS, 16); for (const o of [-1.0 + k * 0.15, 0, 1.0 - k * 0.15]) ball(g, 0.15, o, 1.6 + k * 0.8, 0, BULB); }
    cl(g, 1.4, 1.2, 0.3, 0, 3.9, 0, '#d9a840', 14); const fl = ball(g, 0.35, 0, 4.5, 0, '#ffd36b', 0.7, 1.6, 0.7); fl.material = BULB; fl.userData.dyn = true; fl.position.set(c.x * K, top + 4.5, c.y * K); dyn.add(fl);
    anims.push((f) => { const s = 1 + 0.18 * Math.sin(f.t * 9) + 0.1 * Math.sin(f.t * 15); fl.scale.set(0.7, 1.6 * s, 0.7); });
    addSpot(c.x * K, top + 3.5, c.y * K, 26, '#ffcf80', 36);
    finish(g);
  }

  function viewpoint() {
    const v = D.VIEWPOINT; if (!v) return;
    const R = v.r * K; let mn = 1e9, mx = -1e9;
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, h = H(v.x + Math.cos(a) * v.r, v.y + Math.sin(a) * v.r); mn = Math.min(mn, h); mx = Math.max(mx, h); }
    const top = Math.max(mx, H(v.x, v.y)) + 0.25, g = new THREE.Group(); g.position.set(v.x * K, top, v.y * K);
    const ph = top - mn + 0.4; cl(g, R + 0.8, R + 1.2, ph, 0, -ph, 0, '#a89468', 32); cl(g, R, R, 0.01, 0, 0, 0, '#e0d09c', 32).position.y = 0.01;
    cl(g, R - 0.2, R - 0.2, 0.25, 0, 0, 0, '#e0d09c', 32);
    for (let k = 0; k <= 14; k++) { const a = Math.PI * (1.05 + 0.9 * k / 14), px = Math.cos(a) * (R - 0.5), pz = Math.sin(a) * (R - 0.5); bx(g, 0.35, 1.8, 0.35, px, 0.2, pz, '#6f5c36'); if (k) { const b = Math.PI * (1.05 + 0.9 * (k - 1) / 14); beam(g, [Math.cos(b) * (R - 0.5), 1.7, Math.sin(b) * (R - 0.5)], [px, 1.7, pz], 0.22, '#8a7648'); } }
    bx(g, 8, 0.8, 0.9, 0, 0.9, 2.2, '#6a4a28'); bx(g, 0.6, 0.9, 0.7, -3.4, 0.2, 2.2, WOOD_D); bx(g, 0.6, 0.9, 0.7, 3.4, 0.2, 2.2, WOOD_D); bx(g, 8, 0.3, 0.2, 0, 1.7, 2.7, '#6a4a28');
    cl(g, 0.12, 0.2, 2.4, 0, 0.2, -1, '#3b4252', 6); const tl = cl(g, 0.3, 0.4, 2.6, 0, 2.2, -1, '#2a3140', 10); tl.rotation.x = -0.9; tl.position.set(0, 2.9, -1.8); ball(g, 0.36, 0, 3.6, -2.7, '#9fb4c8');
    addLabel('Viewpoint', v.x * K, top + 6, v.y * K, '#e0d09c', 160);
    finish(g);
  }

  // ================================================================ water tanks: a stone coping, benches, fountain
  function tank(w) {
    const g = new THREE.Group(), cx = (w.x + w.w / 2) * K, cz = (w.y + w.h / 2) * K, mid = w.id === 'tank';
    const band = mid ? 1.5 : 1.2, ring = ringGeo(w.w * K + band * 2, w.h * K + band * 2, (w.r || 14) * K * (mid ? 1 : 1) + band, band, 0.9);
    const cp = mesh(ring, '#d4cfc0'); cp.position.set(cx, -0.4 + 0.0, cz); g.add(cp);
    const cp2 = mesh(ringGeo(w.w * K + band * 2 + 1.6, w.h * K + band * 2 + 1.6, (w.r || 14) * K + band + 0.8, 0.8, 0.45), '#bdb6a3'); cp2.position.set(cx, -0.4, cz); g.add(cp2);
    const wy = w.y * K, hy = w.h * K, wx = w.x * K, ww = w.w * K;
    if (mid) {
      for (const bxp of [wx + 7, wx + ww - 13]) for (const side of [-1, 1]) { const bz = side < 0 ? wy - band - 3.6 : wy + hy + band + 3.0; const hh = H(bxp / K, bz / K); const b = new THREE.Group(); b.position.set(bxp + 3, Math.max(hh, 0.3), bz); g.add(b); bx(b, 6, 0.4, 0.9, 0, 0.8, 0, WOOD); bx(b, 6, 0.9, 0.2, 0, 1.2, side * 0.45, WOOD_D); bx(b, 0.4, 0.8, 0.7, -2.5, 0, 0, WOOD_D); bx(b, 0.4, 0.8, 0.7, 2.5, 0, 0, WOOD_D); }
      // fountain in the middle of the tank
      const fx = cx, fz = cz, wh = 0.0;
      cl(g, 3.2, 3.4, 1.4, fx, -0.8, fz, '#d8d3c6', 24); const water = cl(g, 2.5, 2.5, 0.05, fx, 0.55, fz, mat('#7cd0d4', { roughness: 0.2 }), 24); cl(g, 0.45, 0.6, 2.6, fx, 0.6, fz, '#c8c3b4', 10); cl(g, 1.2, 0.5, 0.4, fx, 2.6, fz, '#c8c3b4', 14);
      const jm = new THREE.MeshBasicMaterial({ color: '#d9f6ff', transparent: true, opacity: 0.55, depthWrite: false }), jets = [];
      const jetsG = new THREE.Group(); jetsG.position.set(fx, 0.6, fz); jetsG.userData.dyn = true; dyn.add(jetsG);
      const jetGeo = new THREE.CylinderGeometry(0.06, 0.16, 1, 6); jetGeo.translate(0, 0.5, 0);
      for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2, rad = k ? 1.3 : 0, m = new THREE.Mesh(jetGeo, jm); m.position.set(Math.cos(a) * rad, 2.5, Math.sin(a) * rad); m.userData.dyn = true; jetsG.add(m); jets.push(m); }
      const dropGeo = new THREE.SphereGeometry(0.14, 6, 4), drops = [];
      for (let k = 0; k < 24; k++) { const m = new THREE.Mesh(dropGeo, jm); m.userData.dyn = true; jetsG.add(m); drops.push({ m, a: k / 24 * Math.PI * 2 + (k % 3) * 0.4, ph: (k * 0.137) % 1 }); }
      anims.push((f) => {
        jets.forEach((m, k) => { const h = (k ? 2.4 : 3.8) * (1 + 0.12 * Math.sin(f.t * 2.4 + k * 1.7)); m.scale.set(1, h, 1); });
        for (const d of drops) { const q = (f.t * 0.7 + d.ph) % 1, r = 0.6 + q * 3.0, y = 2.8 + 4 * q * (1 - q) * 3.4 - q * q * 2.6; d.m.position.set(Math.cos(d.a) * r, 2.6 + Math.max(-1.9, y - 2.6), Math.sin(d.a) * r); d.m.visible = y > 0.1; }
      });
      addSpot(fx, 4.5, fz, 14, '#9fe8ee', 22);
    } else {
      for (let k = 1; k < 5; k++) bx(g, 0.1, 0.05, band, wx + k * ww / 5, 0.5, wy - band / 2, '#a69f8a');
    }
    finish(g);
  }

  // ================================================================ temple ground, flagstaff, lamp towers, bunting
  function templeGround() {
    const TG = D.TEMPLE_GROUND; if (!TG) return;
    const S = siteRect(TG.x, TG.y, TG.w, TG.h, '#8c7556', { margin: 0.8, lift: 0.14 }), g = S.g, w = S.w, d = S.d;
    bx(g, w + 0.4, 0.3, d + 0.4, 0, -0.18, 0, '#9d8763');
    const tex = canvasTex(1024, 256, (c, cw, ch) => { c.fillStyle = '#dcc49a'; c.fillRect(0, 0, cw, ch); c.strokeStyle = 'rgba(110,80,45,.3)'; c.lineWidth = 2; const sx = cw / TG.w, sy = ch / TG.h; for (let r = 0, yy = 0; yy < TG.h; yy += 36, r++) { c.beginPath(); c.moveTo(0, yy * sy); c.lineTo(cw, yy * sy); c.stroke(); for (let xx = (r % 2) * 36; xx < TG.w; xx += 72) { c.beginPath(); c.moveTo(xx * sx, yy * sy); c.lineTo(xx * sx, (yy + 36) * sy); c.stroke(); } } c.fillStyle = 'rgba(255,248,225,.3)'; c.fillRect(20 * sx, 56 * sy, (TG.w - 40) * sx, 64 * sy); c.strokeStyle = 'rgba(150,40,30,.45)'; c.lineWidth = 3; c.setLineDash([14, 12]); c.strokeRect(20 * sx, 56 * sy, (TG.w - 40) * sx, 64 * sy); });
    const top = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color: '#ffffff', map: tex, roughness: 0.95 })); top.rotation.x = -Math.PI / 2; top.position.y = 0.03; top.receiveShadow = true; g.add(top);
    for (const [sx, sz] of [[0, 1], [0, -1]]) bx(g, w + 0.4, 0.5, 0.4, 0, 0, sz * (d / 2 + 0.1), '#b6a07a');
    // granite path from the temple door to the ground, and its steps
    const cxw = (TG.x + TG.w / 2) * K, pz0 = (TG.y - 100) * K, pz1 = TG.y * K;
    const P = siteRect(TG.x + TG.w / 2 - 50, TG.y - 100, 100, 100, '#8c7556', { margin: 0.2, lift: 0.14 }); const pt = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 10), mat('#d9c096')); pt.rotation.x = -Math.PI / 2; pt.position.y = 0.03; P.g.add(pt); finish(P.g);
    for (let k = 0; k < 3; k++) bx(g, 12 + k * 1.6, 0.3, 0.9, 0, 0, -d / 2 - 0.5 + k * 0.7 - 0.0, '#ddd6c4');
    // lamp towers along the temple side
    for (const lx of [TG.x + 50, TG.x + TG.w - 60]) {
      const x = (lx - TG.x - TG.w / 2) * K, z = (20 - TG.h / 2) * K;
      bx(g, 2.0, 0.5, 2.0, x, 0, z, '#a8a291'); bx(g, 1.0, 6.2, 1.0, x, 0.5, z, '#cfc9ba');
      for (let k = 0; k < 5; k++) { cl(g, 1.4 - k * 0.15, 1.4 - k * 0.15, 0.14, x, 1.0 + k * 1.1, z, BRASS, 14); for (const o of [-0.9 + k * 0.1, 0, 0.9 - k * 0.1]) ball(g, 0.15, x + o, 1.25 + k * 1.1, z, BULB); }
      addSpot(...world(S, x, 4, z), 22, '#ffcf70', 30);
    }
    finish(g);
    // flagstaff (kodimaram) beside the ground
    const f = new THREE.Group(), fx = (TG.x + TG.w + 36) * K, fz = (TG.y + 50) * K, h0 = H(fx / K, fz / K); f.position.set(fx, h0, fz);
    bx(f, 2.4, 0.5, 2.4, 0, -0.2, 0, '#a8a291'); cl(f, 0.4, 0.5, 21.5, 0, 0.3, 0, '#e3b94a', 10);
    for (let k = 0; k < 6; k++) cl(f, 0.6, 0.6, 0.3, 0, 7 + k * 2.6, 0, '#8a5a12', 10);
    ball(f, 0.7, 0, 22.0, 0, GOLD); bx(f, 0.2, 1.8, 0.2, 0, 22.4, 0, GOLD); finish(f);
    flag(fx + 0.2, h0 + 19.6, fz, 4.0, 2.6, '#d92d20');
    // bunting over the temple road while the pooram is on
    buntG = new THREE.Group(); const bg = new THREE.Group(), cols = ['#d92d20', '#f5c542', '#16a34a', '#2563eb', '#f97316'], gz = 2644 * K;
    for (let x = 2574; x <= 3344; x += 110) { const wx = x * K, wh = H(x, 2644); bx(bg, 0.4, 7.2, 0.4, wx, wh, gz, '#6a4a1a'); }
    for (let x = 2574; x < 3344; x += 110) {
      const x0 = x * K, x1 = (x + 110) * K, y0 = H(x, 2644) + 7.0, y1 = H(x + 110, 2644) + 7.0, sag = 1.6, n = 8, pt = (q) => [x0 + (x1 - x0) * q, y0 + (y1 - y0) * q - sag * 4 * q * (1 - q), gz];
      for (let k = 0; k < n; k++) beam(bg, pt(k / n), pt((k + 1) / n), 0.07, '#3c2814');
      for (let k = 1; k < n; k++) { const p = pt(k / n); const t = put(bg, prismGeo(0.9, 1.1, 0.04), cols[(k + (x / 110 | 0)) % 5], p[0], p[1] - 1.1, p[2], 0, 0, Math.PI); t.castShadow = false; }
    }
    buntG.add(bg); bake(bg, buntG); group.add(buntG); buntG.visible = false;
  }

  // ================================================================ graveyard and pitch
  function graveyard() {
    const GY = D.GRAVEYARD; if (!GY) return;
    const S = siteRect(GY.x, GY.y, GY.w, GY.h, '#e9e3d2', { margin: 0.5, lift: 0.1 }), g = S.g, w = S.w, d = S.d, gx = 0;
    const grass = box(w, 0.1, d, '#6f8553'); grass.position.y = 0.0; g.add(grass);
    bx(g, 4.0, 0.06, d - 3, gx, 0.1, 1.5, '#b8ab8c');
    const wall = (ww, dd, x, z) => bx(g, ww, 1.5, dd, x, 0, z, '#e9e3d2'), t = 0.7;
    wall(w + 0.8, t, 0, -d / 2); wall(t, d, -w / 2, 0); wall(t, d, w / 2, 0); wall(w / 2 - 3.0, t, -(w / 2 + 3.0) / 2, d / 2); wall(w / 2 - 3.0, t, (w / 2 + 3.0) / 2, d / 2);
    for (const sx of [-1, 1]) { bx(g, 1.2, 3.6, 1.2, sx * 3.4, 0, d / 2, '#f2eddd'); bx(g, 1.6, 0.4, 1.6, sx * 3.4, 3.6, d / 2, '#c0b9a3'); ball(g, 0.4, sx * 3.4, 4.2, d / 2, '#e9e3d2'); }
    for (const gr of D.GRAVES || []) {
      const lx = (gr.x - GY.x - GY.w / 2) * K, lz = (gr.y - GY.y - GY.h / 2) * K, p = new THREE.Group(); p.position.set(lx, 0.1, lz); p.rotation.y = gr.lean * 2; g.add(p);
      bx(p, 1.8, 0.5, 0.9, 0, 0, 0.4, '#7d8a5c');
      if (gr.kind === 0) { bx(p, 0.4, 2.6, 0.3, 0, 0, -0.2, '#efece2'); bx(p, 1.6, 0.4, 0.3, 0, 1.8, -0.2, '#efece2'); }
      else if (gr.kind === 1) { bx(p, 1.4, 1.6, 0.3, 0, 0, -0.2, '#d7d3c6'); cl(p, 0.7, 0.7, 0.3, 0, 1.6, -0.2, '#d7d3c6', 10).rotation.x = Math.PI / 2; }
      else { bx(p, 2.2, 0.8, 1.2, 0, 0, 0.3, '#cfcabb'); bx(p, 0.2, 0.7, 0.2, 0, 0.8, 0.3, '#efece2'); bx(p, 0.8, 0.2, 0.2, 0, 1.2, 0.3, '#efece2'); }
    }
    addSpot(...world(S, 0, 3, d / 2 + 1), 10, '#bcd0ff', 16);
    finish(g);
  }
  function pitch() {
    const P = D.PITCH; if (!P) return;
    const S = siteRect(P.x, P.y, P.w, P.h, '#d9c38a', { margin: 0.6, lift: 0.08 }), g = S.g, w = S.w, d = S.d;
    bx(g, w, 0.12, d, 0, -0.04, 0, '#f0e1b2');
    const line = (ww, dd, x, z) => bx(g, ww, 0.05, dd, x, 0.07, z, '#ffffff');
    line(w - 1.6, 0.25, 0, -d / 2 + 0.8); line(w - 1.6, 0.25, 0, d / 2 - 0.8); line(0.25, d - 1.6, -w / 2 + 0.8, 0); line(0.25, d - 1.6, w / 2 - 0.8, 0); line(0.25, d - 1.6, 0, 0);
    const circ = put(g, new THREE.RingGeometry(2.5, 2.7, 24), '#ffffff', 0, 0.1, 0, -Math.PI / 2, 0, 0, { cast: false });
    for (const s of [-1, 1]) {
      const gxp = s * (w / 2 - 0.8); line(3.8, 0.25, gxp - s * 1.9, -3.4); line(3.8, 0.25, gxp - s * 1.9, 3.4); line(0.25, 6.8, gxp - s * 3.8, 0);
      bx(g, 0.22, 2.2, 0.22, gxp, 0, -2.2, '#f4f4f0'); bx(g, 0.22, 2.2, 0.22, gxp, 0, 2.2, '#f4f4f0'); bx(g, 0.22, 0.22, 4.6, gxp, 2.2, 0, '#f4f4f0');
      const net = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.2), mat('#ffffff', { transparent: true, opacity: 0.25, side: THREE.DoubleSide })); net.rotation.y = Math.PI / 2; net.position.set(gxp + s * 1.4, 1.2, 0); net.castShadow = false; g.add(net);
      bx(g, 1.4, 0.06, 0.06, gxp + s * 0.7, 2.2, -2.2, '#e8e8e2'); bx(g, 1.4, 0.06, 0.06, gxp + s * 0.7, 2.2, 2.2, '#e8e8e2');
    }
    ball(g, 0.4, 1.5, 0.45, 0.5, '#ffffff');
    finish(g);
  }

  // ================================================================ direction signs and lamp posts
  function dirSign(s) {
    const g = new THREE.Group(), lines = s.lines || [], mx = Math.max(...lines.map((l) => l.length), 4), bw = mx * 0.62 + 1.8, bh = lines.length * 1.5 + 1.0, h0 = H(s.x, s.y);
    g.position.set(s.x * K, h0, s.y * K);
    bx(g, 0.6, 7.8, 0.6, 0, 0, 0, WOOD_D); bx(g, bw + 0.3, bh + 0.3, 0.45, 0, 7.8 - bh - 0.2, 0, '#5a3a1e'); bx(g, bw, bh, 0.4, 0, 7.8 - bh - 0.05, 0.1, WOOD_L);
    lines.forEach((l, i) => sign(g, l, bw - 0.6, 1.3, 0, 7.8 - 0.05 - 0.5 - 0.75 - i * 1.5 - 0.0, 0.34, { bg: null, fg: '#fef3c7', font: '700 46px ui-sans-serif,system-ui,sans-serif' }));
    cl(g, 0.7, 0.9, 0.35, 0, 0, 0, STONE_D, 8);
    finish(g);
  }
  function lamps() {
    let list = []; try { list = lampPositions() || []; } catch { list = []; }
    const g = new THREE.Group();
    for (const l of list) {
      const h0 = H(l.x, l.y), p = new THREE.Group(); p.position.set(l.x * K, h0, l.y * K); g.add(p);
      cl(p, 0.75, 0.9, 0.35, 0, 0, 0, '#3a4150', 8); cl(p, 0.12, 0.17, 5.4, 0, 0.3, 0, '#2a303c', 6); bx(p, 1.4, 0.3, 1.4, 0, 5.4, 0, '#2a303c');
      const b = box(1.0, 1.1, 1.0, BULB); b.position.y = 6.25; p.add(b); cl(p, 0.2, 0.9, 0.55, 0, 6.8, 0, '#2a303c', 4);
      addSpot(l.x * K, h0 + 6.2, l.y * K, 15, '#ffcf80', 18);
    }
    finish(g);
  }

  // ================================================================ build everything, each guarded so one failure never blocks the rest
  const guard = (name, fn) => { try { fn(); } catch (e) { console.warn('[buildings] ' + name + ' failed:', e); } };
  guard('zones', () => {
    for (const z of D.ZONES || []) guard('zone ' + z.id, () => {
      if (z.kind === 'project') ({ oppam, 'club-travalet': travalet, 'finance-app': bank, unitide: office })[z.id]?.(z);
      else if (z.kind === 'guestbook') guestbook(z);
      else if (z.kind === 'about') chai(z);
      else if (z.kind === 'leaderboard') scores(z);
      else if (z.kind === 'stand') autoStand(z);
      else if (z.kind === 'busstop') busShelter(z);
      else if (z.kind === 'landmark') { if (z.small) infoBoard(z); else ({ thali: temple, mishkal: mosque, lighthouse, beypore: uruYard, tnt, church })[z.id]?.(z); }
    });
  });
  guard('stalls', () => { for (const s of D.STALLS || []) guard('stall', () => { const r = stall(s); finish(r.g); }); });
  guard('arches', () => { for (const a of D.ARCHES || []) arch(a); });
  guard('plaza', plaza); guard('viewpoint', viewpoint);
  guard('water', () => { for (const w of D.WATER || []) tank(w); });
  guard('temple ground', templeGround); guard('graveyard', graveyard); guard('pitch', pitch);
  guard('signs', () => { for (const s of D.SIGNS || []) dirSign(s); });
  guard('lamps', lamps);

  // ================================================================ night lights: 6 point lights that follow the player
  const lights = [];
  for (let i = 0; i < 6; i++) { const l = new THREE.PointLight('#ffc766', 0, 30, 2); l.castShadow = false; l.userData.spot = -1; l.userData.cur = 0; group.add(l); lights.push(l); }
  const pick = new Array(6).fill(-1), best = new Array(6).fill(1e18);
  let lastN = -1, lastVis = -1;

  function update(f) {
    const n = clamp((f.dark || 0) / 0.3, 0, 1), dt = Math.min(f.dt || 0.016, 0.1), fx = f.focus?.x ?? 0, fz = f.focus?.z ?? 0;
    if (Math.abs(n - lastN) > 0.003) { for (const g of glows) g.m.emissiveIntensity = g.base + (g.k - g.base) * n; lastN = n; }
    for (const a of anims) a(f, n);
    if (buntG) buntG.visible = !!f.pooram?.active;
    // labels: billboard the ones near the player
    const q = f.camera?.quaternion;
    for (const l of labels) { const dx = l.x - fx, dz = l.z - fz, vis = dx * dx + dz * dz < l.r2; if (vis !== l.g.visible) l.g.visible = vis; if (vis && q) l.g.quaternion.copy(q); }
    // lights
    if (n < 0.02) { if (lastVis !== 0) { for (const l of lights) { l.intensity = 0; l.userData.cur = 0; } lastVis = 0; } return; }
    lastVis = 1;
    best.fill(1e18); pick.fill(-1);
    for (let i = 0; i < spots.length; i++) {
      const s = spots[i], dx = s.x - fx, dz = s.z - fz, d2 = dx * dx + dz * dz + (s.y - (f.focus?.y ?? 0)) ** 2;
      if (d2 > 9000) continue;
      let k = 5; if (d2 >= best[5]) continue;
      while (k > 0 && d2 < best[k - 1]) { best[k] = best[k - 1]; pick[k] = pick[k - 1]; k--; }
      best[k] = d2; pick[k] = i;
    }
    // keep lights on the spots they already hold, give the new ones to the free lights
    const held = new Set(pick);
    for (const l of lights) if (!held.has(l.userData.spot)) l.userData.spot = -1;
    const have = new Set(lights.map((l) => l.userData.spot));
    for (const i of pick) { if (i < 0 || have.has(i)) continue; const l = lights.find((x) => x.userData.spot === -1); if (!l) break; l.userData.spot = i; l.userData.cur = 0; have.add(i); }
    for (const l of lights) {
      const s = l.userData.spot >= 0 ? spots[l.userData.spot] : null;
      if (!s) { l.userData.cur = Math.max(0, l.userData.cur - dt * 4); l.intensity = l.userData.cur; continue; }
      l.position.set(s.x, s.y, s.z); l.color.set(s.col); l.distance = s.dist;
      l.userData.cur += (s.int * n - l.userData.cur) * Math.min(1, dt * 5); l.intensity = l.userData.cur;
    }
  }

  return { group, update };
}

// util.js: shared by every lobby3d module. World pixels (the 2D game's units, which room-core and the server use) become three.js
// units by K: 1 unit = 10 px. A character is about 5.6 units tall, the whole map 600 x 400 units. World x is three x, world y is
// three z, and three y is up.
import * as THREE from 'three';

export const K = 0.1;
export const U = (px) => px * K;

// A flat colour material with the soft, slightly glossy look the whole scene shares.
const matCache = new Map();
export function mat(color, opts = {}) {
  const { cast, receive, seg, ...m } = opts; // cast / receive / seg belong to the mesh and geometry helpers, not the material
  const key = color + JSON.stringify(m);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...m }));
  return matCache.get(key);
}
// A mesh from geometry + colour, with shadows on by default.
export function mesh(geo, color, opts = {}) {
  const m = new THREE.Mesh(geo, typeof color === 'object' && color?.isMaterial ? color : mat(color, opts));
  m.castShadow = opts.cast !== false; m.receiveShadow = opts.receive !== false;
  return m;
}
export const box = (w, h, d, color, opts) => mesh(new THREE.BoxGeometry(w, h, d), color, opts);
export const cyl = (rt, rb, h, color, seg = 12, opts) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), color, opts);
export const sph = (r, color, opts = {}) => mesh(new THREE.SphereGeometry(r, opts.seg || 14, Math.max(6, (opts.seg || 14) / 2)), color, opts);
export const cone = (r, h, color, seg = 12, opts) => mesh(new THREE.ConeGeometry(r, h, seg), color, opts);

// Text on a canvas, for signs and name boards. Returns a texture (cached by text + style).
const texCache = new Map();
export function textTexture(text, { w = 256, h = 64, bg = null, fg = '#fff', font = '700 34px ui-sans-serif,system-ui,sans-serif', pad = 0, radius = 0 } = {}) {
  const key = [text, w, h, bg, fg, font].join('|');
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; if (radius) { g.beginPath(); g.roundRect(pad, pad, w - pad * 2, h - pad * 2, radius); g.fill(); } else g.fillRect(0, 0, w, h); }
  g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  const lines = String(text).split('\\n');
  lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * (h / (lines.length + 0.6))));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}
// A flat sign plane facing +z (rotate it yourself), made from text.
export function signPlane(text, wUnits, hUnits, opts = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(wUnits, hUnits), new THREE.MeshBasicMaterial({ map: textTexture(text, { w: 512, h: Math.round(512 * hUnits / wUnits), ...opts }), transparent: true, side: THREE.DoubleSide }));
  return m;
}
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

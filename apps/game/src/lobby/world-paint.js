// world-paint.js
// Paints the static world in 512px tiles, on demand, and caches them.
// A 6000x4000 map as one canvas would be ~96 MB of pixels; tiles keep memory
// to what the camera has actually seen.
//
// Art direction: one light from the top left, so every shadow falls to the
// bottom right. Forms are shaded with soft gradients, not flat fills.

import {
  WORLD, SPAWN, ZONES, PATHS, TREES, WATER, RIVERS, ARCHES, BRIDGES, PADDY, STALLS, BOATS, SIGNS, VIEWPOINT, PLAZA_R,
  blocked, coastX, sandWidth, onSand, elevation, waterDist, riverWidth, PITCH, WORKS, POTHOLES, LEAK, TEMPLE_GROUND, STALL_NAMES, GRAVEYARD, GRAVES, hash01,
} from './room-core.js';

const T = 512;
const FONT = 'ui-sans-serif,system-ui,sans-serif';

function mulberry(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function rr(g, x, y, w, h, r) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r);
  else g.rect(x, y, w, h);
}

const hit = (x, y, w, h, t, m = 0) => x + w + m > t.x0 && x - m < t.x1 && y + h + m > t.y0 && y - m < t.y1;

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
  return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

// ---- shading helpers -----------------------------------------------------------

function vgrad(g, y0, y1, c0, c1) {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, c0); gr.addColorStop(1, c1);
  return gr;
}
function hgrad(g, x0, x1, c0, c1) {
  const gr = g.createLinearGradient(x0, 0, x1, 0);
  gr.addColorStop(0, c0); gr.addColorStop(1, c1);
  return gr;
}

// A ball of colour lit from the top left.
function blob(g, x, y, r, col, hi = 0.2, lo = -0.22) {
  const gr = g.createRadialGradient(x - r * 0.38, y - r * 0.42, r * 0.1, x, y, r * 1.05);
  gr.addColorStop(0, shade(col, hi)); gr.addColorStop(1, shade(col, lo));
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
}

// Soft contact shadow, cast to the bottom right.
function softShadow(g, x, y, rx, ry, a = 0.26) {
  g.save(); g.translate(x, y); g.scale(1, ry / rx);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  gr.addColorStop(0, `rgba(12,30,12,${a})`); gr.addColorStop(0.65, `rgba(12,30,12,${a * 0.6})`); gr.addColorStop(1, 'rgba(12,30,12,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, 7); g.fill(); g.restore();
}

function distSeg(px, py, [x1, y1, x2, y2]) {
  const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}
const inRect = (x, y, r, m = 0) => x > r.x - m && x < r.x + r.w + m && y > r.y - m && y < r.y + r.h + m;

// ---- shared building parts --------------------------------------------------

function wallFill(g, x, y, w, h, top, bot, r = 6) {
  g.fillStyle = vgrad(g, y, y + h, top, bot); rr(g, x, y, w, h, r); g.fill();
}

function plinth(g, x, y, w, h, col) {
  g.fillStyle = col; g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgba(0,0,0,.14)'; g.lineWidth = 1;
  for (let xx = x + 14; xx < x + w; xx += 28) { g.beginPath(); g.moveTo(xx, y); g.lineTo(xx, y + h / 2); g.stroke(); }
  for (let xx = x; xx < x + w; xx += 28) { g.beginPath(); g.moveTo(xx, y + h / 2); g.lineTo(xx, y + h); g.stroke(); }
  g.beginPath(); g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x, y, w, 2);
}

function eaveShadow(g, x, y, w, depth = 18) {
  g.fillStyle = vgrad(g, y, y + depth, 'rgba(0,0,0,.32)', 'rgba(0,0,0,0)'); g.fillRect(x, y, w, depth);
}

function windowPane(g, x, y, w, h, o = {}) {
  const { frame = '#5b3b1d', g0 = '#ffe9a8', g1 = '#f2c25f', shutter = null, sill = '#a98a5a', cross = true } = o;
  if (shutter) {
    g.fillStyle = shutter;
    rr(g, x - 11, y, 9, h, 2); g.fill(); rr(g, x + w + 2, y, 9, h, 2); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 1;
    for (let k = 4; k < h; k += 5) { g.beginPath(); g.moveTo(x - 11, y + k); g.lineTo(x - 2, y + k); g.moveTo(x + w + 2, y + k); g.lineTo(x + w + 11, y + k); g.stroke(); }
  }
  g.fillStyle = frame; rr(g, x - 3, y - 3, w + 6, h + 6, 4); g.fill();
  g.fillStyle = vgrad(g, y, y + h, g0, g1); rr(g, x, y, w, h, 2); g.fill();
  g.fillStyle = 'rgba(255,255,255,.28)';
  g.beginPath(); g.moveTo(x + 2, y + 2); g.lineTo(x + w * 0.5, y + 2); g.lineTo(x + 2, y + h * 0.6); g.closePath(); g.fill();
  if (cross) { g.strokeStyle = frame; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2); g.stroke(); }
  g.fillStyle = sill; rr(g, x - 6, y + h + 3, w + 12, 5, 2); g.fill();
  g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x - 6, y + h + 8, w + 12, 2);
}

function archedDoor(g, cx, baseY, dw, dh, color, accent) {
  const x = cx - dw / 2, y = baseY - dh;
  g.fillStyle = 'rgba(0,0,0,.3)'; rr(g, x - 3, y - 3, dw + 6, dh + 3, [dw / 2 + 3, dw / 2 + 3, 0, 0]); g.fill();
  g.fillStyle = hgrad(g, x, x + dw, shade(color, 0.08), shade(color, -0.12)); rr(g, x, y, dw, dh, [dw / 2, dw / 2, 0, 0]); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 1.5;
  rr(g, x + 6, y + 14, dw / 2 - 8, dh - 22, 3); g.stroke(); rr(g, x + dw / 2 + 2, y + 14, dw / 2 - 8, dh - 22, 3); g.stroke();
  g.fillStyle = accent; g.beginPath(); g.arc(cx + 8, baseY - dh / 2 + 4, 2.6, 0, 7); g.fill();
  // step
  g.fillStyle = vgrad(g, baseY, baseY + 8, '#e8dcc0', '#bba77c'); rr(g, x - 8, baseY, dw + 16, 8, 2); g.fill();
}

// Rows of scalloped tiles on a trapezoid roof.
function roofTiles(g, xb0, xb1, xt0, xt1, yb, yt, base, rowH = 12, tileW = 16) {
  g.save();
  g.beginPath(); g.moveTo(xb0, yb); g.lineTo(xb1, yb); g.lineTo(xt1, yt); g.lineTo(xt0, yt); g.closePath();
  g.fillStyle = vgrad(g, yt, yb, shade(base, 0.1), shade(base, -0.14)); g.fill();
  g.clip();
  for (let r = 0, yy = yt; yy < yb + rowH; yy += rowH, r++) {
    g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 1.6;
    for (let xx = xb0 - tileW + (r % 2) * (tileW / 2); xx < xb1 + tileW; xx += tileW) {
      g.beginPath(); g.arc(xx + tileW / 2, yy, tileW / 2, 0, Math.PI); g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(xb0, yy, xb1 - xb0, 2);
  }
  g.fillStyle = hgrad(g, xb0, xb1, 'rgba(255,255,255,.14)', 'rgba(0,0,0,.14)'); g.fillRect(xb0, yt, xb1 - xb0, yb - yt);
  g.restore();
  g.fillStyle = shade(base, -0.28); g.fillRect(xt0, yt - 6, xt1 - xt0, 8);
  g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(xt0, yt - 6, xt1 - xt0, 2);
  g.strokeStyle = shade(base, -0.3); g.lineWidth = 4; g.lineCap = 'round';
  g.beginPath(); g.moveTo(xb0, yb); g.lineTo(xb1, yb); g.stroke();
}

function pot(g, x, y, c = '#c2602f', leaf = '#3f9a3a') {
  g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(x + 3, y + 1, 9, 3, 0, 0, 7); g.fill();
  for (let k = 0; k < 5; k++) { blob(g, x - 6 + k * 3, y - 12 - (k % 2) * 4, 5, leaf, 0.2, -0.2); }
  g.fillStyle = hgrad(g, x - 7, x + 7, shade(c, 0.12), shade(c, -0.2));
  g.beginPath(); g.moveTo(x - 7, y - 9); g.lineTo(x + 7, y - 9); g.lineTo(x + 5, y); g.lineTo(x - 5, y); g.closePath(); g.fill();
}

function lantern(g, x, y, glow = '#ffd36b') {
  g.strokeStyle = '#3a2a1a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y - 8); g.lineTo(x, y); g.stroke();
  const gr = g.createRadialGradient(x, y + 6, 1, x, y + 6, 16);
  gr.addColorStop(0, 'rgba(255,211,107,.5)'); gr.addColorStop(1, 'rgba(255,211,107,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y + 6, 16, 0, 7); g.fill();
  g.fillStyle = '#3a2a1a'; rr(g, x - 4, y, 8, 3, 1); g.fill(); rr(g, x - 4, y + 11, 8, 3, 1); g.fill();
  g.fillStyle = glow; rr(g, x - 3, y + 3, 6, 8, 2); g.fill();
}

function signPlate(g, z, y) {
  const { x, w, accent, label } = z;
  g.font = `600 20px ${FONT}`;
  const tw = g.measureText(label).width + 32;
  g.fillStyle = 'rgba(0,0,0,.28)'; rr(g, x + w / 2 - tw / 2 + 3, y + 4, tw, 34, 8); g.fill();
  g.fillStyle = vgrad(g, y, y + 34, '#1d1d22', '#0e0e12'); rr(g, x + w / 2 - tw / 2, y, tw, 34, 8); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 1; rr(g, x + w / 2 - tw / 2 + 0.5, y + 0.5, tw - 1, 33, 8); g.stroke();
  g.fillStyle = accent; g.fillRect(x + w / 2 - tw / 2 + 12, y + 28, tw - 24, 3);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(label, x + w / 2, y + 15);
}

// ---- the four projects, one design each -------------------------------------

// Oppam: Kerala tiled-roof house with a veranda, shutters and a garden.
function drawOppam(g, z) {
  const { x, y, w, h, accent } = z;
  const roofH = h * 0.56, wy = y + roofH - 12, wh = h - roofH + 12;
  softShadow(g, x + w / 2 + 18, y + h + 4, w * 0.66, 28, 0.34);
  wallFill(g, x, wy, w, wh, '#f7edd4', '#e0cfa2');
  g.strokeStyle = 'rgba(120,90,40,.07)'; g.lineWidth = 1;
  for (let yy = wy + 10; yy < wy + wh - 16; yy += 10) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); }
  g.fillStyle = hgrad(g, x, x + w, 'rgba(255,255,255,.18)', 'rgba(0,0,0,.1)'); g.fillRect(x, wy, w, wh);
  plinth(g, x, y + h - 16, w, 16, '#c9b58a');
  g.fillStyle = accent; g.fillRect(x, wy + 8, w, 5); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x, wy + 13, w, 2);
  windowPane(g, x + 34, y + roofH + 18, 44, 32, { shutter: shade(accent, -0.15) });
  windowPane(g, x + w - 78, y + roofH + 18, 44, 32, { shutter: shade(accent, -0.15) });
  archedDoor(g, x + w / 2, y + h - 8, 46, 60, '#6b3f1f', accent);
  // roof
  g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.moveTo(x - 14, y + roofH + 4); g.lineTo(x + w + 22, y + roofH + 4); g.lineTo(x + w - 30, y); g.lineTo(x + 40, y); g.closePath(); g.fill();
  roofTiles(g, x - 18, x + w + 18, x + 34, x + w - 34, y + roofH, y - 6, '#b4472a');
  eaveShadow(g, x - 6, y + roofH + 2, w + 12, 16);
  // Kerala gable vent
  g.fillStyle = '#7a2c18'; g.beginPath(); g.moveTo(x + w / 2 - 26, y + roofH - 4); g.lineTo(x + w / 2, y + 12); g.lineTo(x + w / 2 + 26, y + roofH - 4); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(255,220,170,.35)'; g.lineWidth = 2;
  for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(x + w / 2 - 18 + k * 9, y + roofH - 8); g.lineTo(x + w / 2, y + 22); g.stroke(); }
  signPlate(g, z, y + roofH * 0.34);
  // garden
  lantern(g, x + w / 2 - 38, y + roofH + 12);
  pot(g, x + 18, y + h + 6); pot(g, x + w - 18, y + h + 6, '#b8542a', '#4aa04a');
  for (const bx of [x - 36, x + w + 10]) {
    g.fillStyle = '#6a4a28'; rr(g, bx, y + h - 38, 26, 40, 6); g.fill();
    g.fillStyle = '#3f7a2c'; rr(g, bx + 3, y + h - 35, 20, 34, 4); g.fill();
    for (let k = 0; k < 6; k++) { blob(g, bx + 7 + (k % 2) * 11, y + h - 28 + k * 5, 3.6, ['#f472b6', '#fde047', '#ffffff'][k % 3], 0.15, -0.15); }
  }
  g.fillStyle = '#6a4a28'; rr(g, x + w / 2 + 40, y + h + 2, 56, 7, 2); g.fill(); g.fillStyle = '#4b3219'; g.fillRect(x + w / 2 + 44, y + h + 9, 5, 9); g.fillRect(x + w / 2 + 87, y + h + 9, 5, 9);
}

// Club Travalet: travel agency with a striped awning, a globe and a tour bus.
function drawTravalet(g, z) {
  const { x, y, w, h, accent } = z;
  softShadow(g, x + w / 2 + 20, y + h + 4, w * 0.7, 28, 0.34);
  wallFill(g, x, y + 40, w, h - 40, '#f4f7fb', '#d5dde9', 8);
  g.fillStyle = hgrad(g, x, x + w, 'rgba(255,255,255,.2)', 'rgba(0,0,0,.1)'); g.fillRect(x, y + 40, w, h - 40);
  g.fillStyle = vgrad(g, y + 40, y + 78, shade(accent, 0.08), shade(accent, -0.18)); rr(g, x, y + 40, w, 38, [8, 8, 0, 0]); g.fill();
  g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(x, y + 41, w, 2);
  plinth(g, x, y + h - 14, w, 14, '#b9c3d2');
  // shop window + poster
  windowPane(g, x + 24, y + 116, 62, 44, { frame: '#334155', g0: '#d6f0ff', g1: '#8fd0f2', cross: false, sill: '#8a97ab' });
  g.fillStyle = '#fff'; rr(g, x + 32, y + 122, 22, 30, 2); g.fill(); g.fillStyle = accent; g.beginPath(); g.arc(x + 43, y + 134, 5, 0, 7); g.fill(); g.fillRect(x + 36, y + 144, 14, 3);
  windowPane(g, x + w - 86, y + 116, 62, 44, { frame: '#334155', g0: '#d6f0ff', g1: '#8fd0f2', cross: false, sill: '#8a97ab' });
  // glass door
  const dx = x + w / 2 - 24;
  g.fillStyle = '#1e3a5f'; rr(g, dx - 3, y + h - 62, 54, 62, [6, 6, 0, 0]); g.fill();
  g.fillStyle = vgrad(g, y + h - 58, y + h, '#bfe6ff', '#6fb4de'); rr(g, dx, y + h - 58, 48, 58, [4, 4, 0, 0]); g.fill();
  g.strokeStyle = '#1e3a5f'; g.lineWidth = 2; g.beginPath(); g.moveTo(dx + 24, y + h - 58); g.lineTo(dx + 24, y + h); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.moveTo(dx + 4, y + h - 56); g.lineTo(dx + 16, y + h - 56); g.lineTo(dx + 4, y + h - 30); g.fill();
  g.fillStyle = vgrad(g, y + h, y + h + 8, '#e2e8f0', '#a9b4c6'); rr(g, dx - 8, y + h, 64, 8, 2); g.fill();
  // awning
  const n = 9, aw = (w + 16) / n;
  for (let i = 0; i < n; i++) {
    const sx = x - 8 + i * aw;
    g.fillStyle = i % 2 ? '#ffffff' : accent;
    g.beginPath(); g.moveTo(sx, y + 78); g.lineTo(sx + aw, y + 78); g.lineTo(sx + aw, y + 98); g.quadraticCurveTo(sx + aw / 2, y + 112, sx, y + 98); g.closePath(); g.fill();
  }
  g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(x - 8, y + 78, w + 16, 6);
  signPlate(g, z, y + 2);
  // globe on a pole
  const gx = x + 26, gy = y + 14;
  g.fillStyle = '#475569'; g.fillRect(gx - 2, gy + 8, 4, 30);
  blob(g, gx, gy, 14, '#3b82f6', 0.2, -0.25);
  g.fillStyle = '#4ade80'; g.beginPath(); g.ellipse(gx - 4, gy - 3, 6, 4, 0.5, 0, 7); g.ellipse(gx + 6, gy + 5, 4, 3, -0.4, 0, 7); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.beginPath(); g.ellipse(gx, gy, 14, 5, 0, 0, 7); g.stroke();
  // tour bus
  const bx = x + w + 26, by = y + h - 50;
  softShadow(g, bx + 78, by + 56, 84, 10, 0.3);
  g.fillStyle = vgrad(g, by, by + 46, '#ffc247', '#e08a0c'); rr(g, bx, by, 150, 46, 11); g.fill();
  g.fillStyle = 'rgba(255,255,255,.22)'; rr(g, bx + 4, by + 3, 142, 6, 3); g.fill();
  g.fillStyle = '#1f2937'; rr(g, bx + 4, by + 34, 142, 6, 2); g.fill();
  for (let i = 0; i < 5; i++) { g.fillStyle = vgrad(g, by + 9, by + 25, '#d9f1ff', '#7cbfe6'); rr(g, bx + 10 + i * 24, by + 9, 19, 16, 3); g.fill(); }
  g.fillStyle = vgrad(g, by + 9, by + 28, '#d9f1ff', '#7cbfe6'); rr(g, bx + 130, by + 9, 14, 20, 3); g.fill();
  for (const wx of [bx + 32, bx + 118]) { g.fillStyle = '#16161a'; g.beginPath(); g.arc(wx, by + 46, 9, 0, 7); g.fill(); g.fillStyle = '#9aa3af'; g.beginPath(); g.arc(wx, by + 46, 4, 0, 7); g.fill(); }
  g.fillStyle = '#fff7c2'; g.beginPath(); g.arc(bx + 147, by + 36, 3, 0, 7); g.fill();
  // luggage and signpost
  g.fillStyle = '#5c3d20'; g.fillRect(x - 50, y + h - 62, 5, 66);
  g.fillStyle = vgrad(g, y + h - 72, y + h - 52, shade(accent, 0.1), shade(accent, -0.15)); g.beginPath(); g.moveTo(x - 90, y + h - 72); g.lineTo(x - 56, y + h - 72); g.lineTo(x - 46, y + h - 62); g.lineTo(x - 56, y + h - 52); g.lineTo(x - 90, y + h - 52); g.closePath(); g.fill();
  g.fillStyle = vgrad(g, y + h - 14, y + h + 4, '#a14a2a', '#7a3418'); rr(g, x - 46, y + h - 14, 26, 18, 3); g.fill(); g.fillStyle = '#e0b36a'; g.fillRect(x - 46, y + h - 8, 26, 2);
  g.fillStyle = vgrad(g, y + h - 8, y + h + 6, '#3b6fe0', '#1d3f9a'); rr(g, x - 20, y + h - 8, 22, 14, 3); g.fill();
}

// Finance App: stone bank with columns, a rupee medallion, an ATM and an SMS tower.
function drawBank(g, z) {
  const { x, y, w, h, accent } = z;
  softShadow(g, x + w / 2 + 18, y + h + 4, w * 0.66, 28, 0.34);
  // steps
  for (let k = 0; k < 3; k++) { g.fillStyle = vgrad(g, y + h - 6 + k * 6, y + h + k * 6 + 6, '#ece9e0', '#c8c3b4'); rr(g, x - 10 + k * -6, y + h - 6 + k * 6, w + 20 + k * 12, 8, 2); g.fill(); }
  wallFill(g, x, y + 60, w, h - 60, '#f6f6f0', '#dcdcd0', 3);
  // pediment
  g.fillStyle = vgrad(g, y + 6, y + 62, '#f3f2ea', '#cfcfc2');
  g.beginPath(); g.moveTo(x - 16, y + 64); g.lineTo(x + w / 2, y + 4); g.lineTo(x + w + 16, y + 64); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 2; g.stroke();
  g.fillStyle = 'rgba(0,0,0,.12)'; g.beginPath(); g.moveTo(x + 6, y + 60); g.lineTo(x + w / 2, y + 16); g.lineTo(x + w - 6, y + 60); g.closePath(); g.fill();
  blob(g, x + w / 2, y + 42, 15, accent, 0.2, -0.25);
  g.fillStyle = '#fff'; g.font = `700 17px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('₹', x + w / 2, y + 43);
  g.fillStyle = vgrad(g, y + 62, y + 72, '#e2e0d4', '#bdbaa9'); g.fillRect(x - 12, y + 62, w + 24, 10);
  // columns
  for (let i = 0; i < 5; i++) {
    const cx = x + 20 + i * 64;
    g.fillStyle = hgrad(g, cx, cx + 16, '#ffffff', '#c4c2b4'); g.fillRect(cx, y + 76, 16, h - 98);
    g.fillStyle = '#d6d4c6'; g.fillRect(cx - 3, y + 72, 22, 6); g.fillRect(cx - 3, y + h - 24, 22, 6);
    g.strokeStyle = 'rgba(0,0,0,.1)'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx + 5, y + 80); g.lineTo(cx + 5, y + h - 26); g.moveTo(cx + 11, y + 80); g.lineTo(cx + 11, y + h - 26); g.stroke();
  }
  eaveShadow(g, x, y + 72, w, 14);
  // bronze doors
  const dx = x + w / 2;
  g.fillStyle = '#2a1a0a'; rr(g, dx - 25, y + h - 62, 50, 62, [25, 25, 0, 0]); g.fill();
  g.fillStyle = hgrad(g, dx - 22, dx + 22, '#8a5a2a', '#5a3a18'); rr(g, dx - 22, y + h - 59, 44, 59, [22, 22, 0, 0]); g.fill();
  g.strokeStyle = 'rgba(255,220,150,.3)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(dx, y + h - 59); g.lineTo(dx, y + h); g.stroke();
  g.fillStyle = '#ffd36b'; g.beginPath(); g.arc(dx - 6, y + h - 28, 2.4, 0, 7); g.arc(dx + 6, y + h - 28, 2.4, 0, 7); g.fill();
  signPlate(g, z, y + 76);
  // ATM with glowing screen
  g.fillStyle = vgrad(g, y + h - 78, y + h, '#394150', '#1c2230'); rr(g, x + w + 24, y + h - 78, 46, 78, 6); g.fill();
  const sg = g.createRadialGradient(x + w + 47, y + h - 58, 2, x + w + 47, y + h - 58, 22); sg.addColorStop(0, 'rgba(134,239,172,.4)'); sg.addColorStop(1, 'rgba(134,239,172,0)');
  g.fillStyle = sg; g.beginPath(); g.arc(x + w + 47, y + h - 58, 22, 0, 7); g.fill();
  g.fillStyle = vgrad(g, y + h - 68, y + h - 46, '#a7f3c8', '#4fcf8a'); rr(g, x + w + 31, y + h - 68, 32, 22, 3); g.fill();
  g.fillStyle = '#0f141c'; rr(g, x + w + 34, y + h - 38, 26, 7, 2); g.fill();
  for (let k = 0; k < 6; k++) { g.fillStyle = '#6b7488'; g.fillRect(x + w + 33 + (k % 3) * 9, y + h - 26 + Math.floor(k / 3) * 8, 6, 5); }
  // SMS tower with signal arcs
  const tx = x - 46;
  g.strokeStyle = '#64748b'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(tx - 15, y + h); g.lineTo(tx, y - 24); g.lineTo(tx + 15, y + h); g.stroke();
  g.lineWidth = 1.5;
  for (let i = 1; i < 6; i++) { const yy = y + h - i * 48, hw = 15 - i * 2.4; g.beginPath(); g.moveTo(tx - hw, yy); g.lineTo(tx + hw, yy); g.moveTo(tx - hw, yy); g.lineTo(tx + hw - 5, yy - 24); g.stroke(); }
  g.fillStyle = accent; g.beginPath(); g.arc(tx, y - 26, 5, 0, 7); g.fill();
  g.strokeStyle = 'rgba(74,222,128,.55)'; g.lineWidth = 2;
  for (const r of [12, 20, 28]) { g.beginPath(); g.arc(tx, y - 26, r, -Math.PI * 0.85, -Math.PI * 0.15); g.stroke(); }
}

// UniTide: glass office with a team board, planters and a bike rack.
function drawOffice(g, z) {
  const { x, y, w, h, accent } = z;
  softShadow(g, x + w / 2 + 20, y + h + 4, w * 0.68, 28, 0.34);
  g.fillStyle = vgrad(g, y + 20, y + h, '#44546a', '#27323f'); rr(g, x, y + 20, w, h - 20, 8); g.fill();
  // rooftop gear
  g.fillStyle = '#66758a'; rr(g, x + 24, y + 6, 36, 18, 3); g.fill(); g.fillStyle = '#4c5a6e'; g.fillRect(x + 24, y + 6, 36, 4);
  g.fillStyle = '#4ade80'; for (let k = 0; k < 6; k++) { blob(g, x + w - 70 + k * 12, y + 12, 6, '#3f9a3a', 0.2, -0.2); }
  g.fillStyle = '#5c3d20'; g.fillRect(x + w - 76, y + 14, 74, 8);
  // glass facade
  for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) {
    const gx = x + 14 + c * 54, gy = y + 56 + r * 66;
    g.fillStyle = vgrad(g, gy, gy + 54, '#9fdcff', '#4a9fd0'); rr(g, gx, gy, 46, 54, 3); g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(gx + 2, gy + 2); g.lineTo(gx + 26, gy + 2); g.lineTo(gx + 2, gy + 34); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.moveTo(gx + 30, gy + 2); g.lineTo(gx + 40, gy + 2); g.lineTo(gx + 12, gy + 52); g.lineTo(gx + 4, gy + 52); g.closePath(); g.fill();
    if ((r + c) % 3 === 0) { g.fillStyle = 'rgba(255,224,150,.5)'; g.fillRect(gx + 6, gy + 34, 34, 14); }
  }
  g.fillStyle = vgrad(g, y + 20, y + 30, shade(accent, 0.1), shade(accent, -0.2)); g.fillRect(x, y + 20, w, 8);
  // entrance canopy and door
  g.fillStyle = 'rgba(0,0,0,.28)'; rr(g, x + w / 2 - 44, y + h - 72, 96, 12, 3); g.fill();
  g.fillStyle = '#e8edf4'; rr(g, x + w / 2 - 46, y + h - 76, 92, 10, 3); g.fill();
  g.fillStyle = '#0f172a'; rr(g, x + w / 2 - 25, y + h - 62, 50, 62, [5, 5, 0, 0]); g.fill();
  g.fillStyle = vgrad(g, y + h - 58, y + h, '#7fc4ee', '#3a82b4'); rr(g, x + w / 2 - 22, y + h - 58, 44, 58, [4, 4, 0, 0]); g.fill();
  g.strokeStyle = '#0f172a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + w / 2, y + h - 58); g.lineTo(x + w / 2, y + h); g.stroke();
  g.fillStyle = vgrad(g, y + h, y + h + 8, '#dfe5ee', '#a5b0c2'); rr(g, x + w / 2 - 34, y + h, 68, 8, 2); g.fill();
  signPlate(g, z, y - 10);
  // planters
  for (const px of [x + 14, x + w - 46]) { g.fillStyle = '#5b6678'; rr(g, px, y + h - 14, 32, 14, 3); g.fill(); for (let k = 0; k < 4; k++) blob(g, px + 6 + k * 7, y + h - 18, 6, '#3f9a3a', 0.2, -0.2); }
  // team board with cards
  g.fillStyle = '#5c3d20'; g.fillRect(x - 70, y + h - 40, 5, 44); g.fillRect(x - 28, y + h - 40, 5, 44);
  g.fillStyle = '#3b2a18'; rr(g, x - 84, y + h - 100, 74, 62, 4); g.fill();
  g.fillStyle = '#f8fafc'; rr(g, x - 81, y + h - 97, 68, 56, 3); g.fill();
  const cols = [accent, '#38bdf8', '#34d399'];
  for (let c = 0; c < 3; c++) { g.fillStyle = 'rgba(0,0,0,.1)'; g.fillRect(x - 77 + c * 22, y + h - 93, 1, 48); for (let k = 0; k < 2 + (c % 2); k++) { g.fillStyle = cols[c]; rr(g, x - 76 + c * 22, y + h - 91 + k * 15, 17, 11, 2); g.fill(); } }
  // bike rack
  g.strokeStyle = '#64748b'; g.lineWidth = 3;
  for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x + w + 28 + i * 26, y + h + 6, 10, 0, 7); g.stroke(); }
  g.strokeStyle = '#ef4444'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + w + 22, y + h + 6); g.lineTo(x + w + 34, y + h - 6); g.lineTo(x + w + 46, y + h + 6); g.stroke();
}

const LANDMARKS = { church: (g, z) => drawChurch(g, z), tnt: (g, z) => drawTnT(g, z), thali: (g, z) => drawTemple(g, z), mishkal: (g, z) => drawMosque(g, z), lighthouse: (g, z) => drawLighthouse(g, z), beypore: (g, z) => drawUruYard(g, z) };
const BUILDERS = { oppam: drawOppam, 'club-travalet': drawTravalet, 'finance-app': drawBank, unitide: drawOffice };

function drawWall(g, z) {
  const { x, y, w, h } = z;
  softShadow(g, x + w / 2 + 14, y + h + 8, w * 0.58, 14, 0.3);
  g.fillStyle = '#4b3219'; rr(g, x - 3, y - 3, w + 6, h + 6, 10); g.fill();
  g.fillStyle = vgrad(g, y, y + h, '#a8794a', '#7c5530'); rr(g, x, y, w, h, 8); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1;
  for (let xx = x + 40; xx < x + w; xx += 40) { g.beginPath(); g.moveTo(xx, y + 2); g.lineTo(xx, y + h - 2); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(x + 4, y + 4, w - 8, 3);
  g.fillStyle = '#4b3219'; for (const px of [x + 20, x + w - 28]) g.fillRect(px, y + h - 4, 8, 20);
  g.fillStyle = '#111'; rr(g, x + w / 2 - 60, y - 24, 120, 26, 7); g.fill();
  g.fillStyle = '#fff'; g.font = `600 14px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('Guestbook', x + w / 2, y - 11);
}

function drawStall(g, z) {
  const { x, y, w, h } = z;
  softShadow(g, x + w / 2 + 12, y + h + 6, w * 0.62, 14, 0.3);
  g.fillStyle = vgrad(g, y + 24, y + h, '#9a6a36', '#6f4722'); rr(g, x, y + 24, w, h - 24, 4); g.fill();
  g.fillStyle = '#5a3818'; g.fillRect(x, y + 24, w, 8);
  g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x, y + 24, w, 2);
  const n = 7, aw = (w + 16) / n;
  for (let i = 0; i < n; i++) {
    const sx = x - 8 + i * aw;
    g.fillStyle = i % 2 ? '#fff7ed' : '#f97316';
    g.beginPath(); g.moveTo(sx, y); g.lineTo(sx + aw, y); g.lineTo(sx + aw, y + 26); g.quadraticCurveTo(sx + aw / 2, y + 36, sx, y + 26); g.closePath(); g.fill();
  }
  g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(x - 8, y, w + 16, 4);
  g.fillStyle = '#fef3c7'; g.font = `600 13px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('Sulaimani', x + w / 2, y + 52);
  for (let i = 0; i < 4; i++) {
    g.fillStyle = 'rgba(255,255,255,.75)'; rr(g, x + 22 + i * 26, y + 64, 11, 14, 2); g.fill();
    g.fillStyle = '#c2803a'; g.fillRect(x + 23 + i * 26, y + 69, 9, 8);
  }
  g.fillStyle = vgrad(g, y + 60, y + 80, '#b9bfc8', '#6e7684'); rr(g, x + w - 26, y + 58, 16, 20, 3); g.fill();
  g.strokeStyle = '#ffe9a8'; g.lineWidth = 1.5; g.beginPath(); g.arc(x + 9, y + 40, 0, 0, 0); g.stroke();
  for (const bx of [x + 22, x + w - 30]) lantern(g, bx, y + 28, '#ffcf6a');
  g.fillStyle = '#5a3818'; g.beginPath(); g.ellipse(x - 14, y + h - 4, 9, 5, 0, 0, 7); g.fill(); g.fillRect(x - 23, y + h - 4, 18, 14);
}

function drawBoard(g, z) {
  const { x, y, w, h } = z;
  softShadow(g, x + w / 2 + 12, y + h + 8, w * 0.6, 12, 0.3);
  g.fillStyle = '#4b3219'; g.fillRect(x + 14, y + 40, 8, h - 40); g.fillRect(x + w - 22, y + 40, 8, h - 40);
  g.fillStyle = vgrad(g, y, y + 58, '#2c3a4f', '#18212f'); rr(g, x, y, w, 58, 8); g.fill();
  g.strokeStyle = '#eab308'; g.lineWidth = 3; rr(g, x + 3, y + 3, w - 6, 52, 6); g.stroke();
  g.fillStyle = '#fde68a'; g.font = `600 12px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('Scoreboard', x + w / 2, y + 44);
  // trophy
  g.fillStyle = '#facc15'; g.beginPath(); g.moveTo(x + w / 2 - 9, y + 10); g.lineTo(x + w / 2 + 9, y + 10); g.lineTo(x + w / 2 + 5, y + 26); g.lineTo(x + w / 2 - 5, y + 26); g.closePath(); g.fill();
  g.fillRect(x + w / 2 - 2, y + 26, 4, 6); g.fillRect(x + w / 2 - 7, y + 32, 14, 3);
}


// ---- Kozhikode landmarks -------------------------------------------------------

// Small wooden info plaque on a post.
function drawInfoBoard(g, z) {
  const { x, y, w, h } = z;
  softShadow(g, x + w / 2 + 8, y + h + 8, 40, 8, 0.3);
  g.fillStyle = '#4b3219'; g.fillRect(x + 12, y + h - 6, 6, 18); g.fillRect(x + w - 18, y + h - 6, 6, 18);
  g.fillStyle = vgrad(g, y, y + h, '#9a6a3a', '#6a4422'); rr(g, x, y, w, h, 5); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 1; rr(g, x + 0.5, y + 0.5, w - 1, h - 1, 5); g.stroke();
  g.fillStyle = '#fef3c7'; g.font = `600 10px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(z.label, x + w / 2, y + h / 2 + 1);
  g.fillStyle = z.accent; g.fillRect(x + 8, y + h - 5, w - 16, 2);
}

// Thali Temple: Kerala temple with a copper-tiled two-tier sanctum, a pillared verandah and a lamp pillar.
function drawTemple(g, z) {
  const { x, y, w, h } = z;
  softShadow(g, x + w / 2 + 20, y + h + 4, w * 0.62, 28, 0.32);
  // granite platform and steps
  g.fillStyle = vgrad(g, y + 150, y + h, '#d8d2c2', '#a9a291'); rr(g, x - 6, y + 150, w + 12, h - 150, 6); g.fill();
  for (let k = 0; k < 3; k++) { g.fillStyle = vgrad(g, y + h - 8 + k * 5, y + h + k * 5 + 4, '#ddd6c4', '#aaa392'); rr(g, x + 100 - k * 8, y + h - 6 + k * 5, w - 200 + k * 16, 7, 2); g.fill(); }
  // sanctum walls
  wallFill(g, x + 88, y + 70, 124, 88, '#f8f1dc', '#dccfa8', 3);
  g.fillStyle = '#8a2f1b'; g.fillRect(x + 88, y + 112, 124, 6); g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(x + 88, y + 118, 124, 2);
  g.fillStyle = hgrad(g, x + 88, x + 212, 'rgba(255,255,255,.2)', 'rgba(0,0,0,.14)'); g.fillRect(x + 88, y + 70, 124, 88);
  // two-tier copper roof
  roofTiles(g, x + 62, x + 238, x + 100, x + 200, y + 84, y + 44, '#b0622c', 11, 14);
  roofTiles(g, x + 92, x + 208, x + 126, x + 174, y + 50, y + 16, '#b86e34', 10, 12);
  eaveShadow(g, x + 70, y + 86, 160, 12);
  // golden finial
  g.fillStyle = '#f2c14e'; g.fillRect(x + 148, y - 8, 4, 20);
  blob(g, x + 150, y - 12, 6, '#f2c14e', 0.3, -0.2); blob(g, x + 150, y - 22, 4, '#f2c14e', 0.3, -0.2);
  g.fillStyle = '#f2c14e'; g.beginPath(); g.moveTo(x + 150, y - 36); g.lineTo(x + 147, y - 26); g.lineTo(x + 153, y - 26); g.closePath(); g.fill();
  // verandah (nalambalam) roof and pillars
  roofTiles(g, x, x + w, x + 24, x + w - 24, y + 142, y + 112, '#9a4e26', 11, 14);
  eaveShadow(g, x + 4, y + 144, w - 8, 14);
  for (let k = 0; k < 9; k++) {
    const px = x + 14 + k * ((w - 36) / 8);
    g.fillStyle = hgrad(g, px, px + 8, '#a8743c', '#6a4422'); g.fillRect(px, y + 148, 8, 42);
    g.fillStyle = '#4b3219'; g.fillRect(px - 2, y + 146, 12, 4); g.fillRect(px - 2, y + 188, 12, 4);
  }
  // sanctum doorway with warm lamplight
  const dx = x + w / 2;
  g.fillStyle = '#2a1a0a'; rr(g, dx - 19, y + 150, 38, 44, [18, 18, 0, 0]); g.fill();
  const lg = g.createRadialGradient(dx, y + 180, 2, dx, y + 180, 26); lg.addColorStop(0, 'rgba(255,200,90,.85)'); lg.addColorStop(1, 'rgba(255,200,90,0)');
  g.fillStyle = lg; g.beginPath(); g.arc(dx, y + 180, 26, 0, 7); g.fill();
  // brass lamp pillar (deepastambham)
  const lx = x + 46, ly = y + h + 14;
  g.fillStyle = hgrad(g, lx - 5, lx + 5, '#f0c457', '#a97a28'); g.fillRect(lx - 3, ly - 54, 6, 54);
  for (let k = 0; k < 4; k++) { g.fillStyle = '#d9a840'; g.beginPath(); g.ellipse(lx, ly - 52 + k * 11, 12 - k, 3, 0, 0, 7); g.fill(); g.fillStyle = '#ffd36b'; for (const o of [-8 + k, 0, 8 - k]) { g.beginPath(); g.arc(lx + o, ly - 54 + k * 11, 1.6, 0, 7); g.fill(); } }
  signPlate(g, z, y - 66);
}

// Mishkal Mosque (Kuttichira): stacked timber-and-tile roofs over a whitewashed hall, with lattice windows.
function drawMosque(g, z) {
  const { x, y, w, h } = z;
  softShadow(g, x + w / 2 + 18, y + h + 4, w * 0.64, 24, 0.32);
  wallFill(g, x + 20, y + 78, w - 40, h - 78, '#f6efdc', '#d8c9a2', 3);
  g.fillStyle = hgrad(g, x + 20, x + w - 20, 'rgba(255,255,255,.2)', 'rgba(0,0,0,.12)'); g.fillRect(x + 20, y + 78, w - 40, h - 78);
  plinth(g, x + 20, y + h - 14, w - 40, 14, '#bda97a');
  // carved wooden lattice windows
  for (let k = 0; k < 5; k++) {
    const wx = x + 36 + k * 48;
    g.fillStyle = '#6a4422'; rr(g, wx, y + 92, 32, 34, [16, 16, 2, 2]); g.fill();
    g.fillStyle = vgrad(g, y + 94, y + 124, '#3f7f6a', '#1d4a3c'); rr(g, wx + 3, y + 95, 26, 30, [13, 13, 1, 1]); g.fill();
    g.strokeStyle = '#8a5a2e'; g.lineWidth = 1.3;
    for (let q = 6; q < 30; q += 6) { g.beginPath(); g.moveTo(wx + q, y + 95); g.lineTo(wx + q, y + 125); g.stroke(); }
    for (let q = 106; q < 126; q += 7) { g.beginPath(); g.moveTo(wx + 3, y + q); g.lineTo(wx + 29, y + q); g.stroke(); }
  }
  // arched entrance
  archedDoor(g, x + w / 2, y + h - 6, 44, 42, '#5a3a1a', '#d9a840');
  // three stacked tiled roofs
  roofTiles(g, x, x + w, x + 40, x + w - 40, y + 82, y + 50, '#8e4a2a', 11, 14);
  eaveShadow(g, x + 4, y + 84, w - 8, 12);
  roofTiles(g, x + 40, x + w - 40, x + 82, x + w - 82, y + 54, y + 26, '#98512e', 10, 13);
  roofTiles(g, x + 84, x + w - 84, x + 118, x + w - 118, y + 30, y + 4, '#a25a34', 9, 12);
  g.fillStyle = '#f2c14e'; g.fillRect(x + w / 2 - 2, y - 16, 4, 22); blob(g, x + w / 2, y - 18, 5, '#f2c14e', 0.3, -0.2);
  signPlate(g, z, y - 56);
}

// Kozhikode lighthouse by the beach.
function drawLighthouse(g, z) {
  const { x, y, w } = z, cx = x + w / 2;
  softShadow(g, cx + 30, y + 112, 70, 16, 0.32);
  // base
  g.fillStyle = vgrad(g, y + 70, y + 112, '#cfc8b8', '#9a9484'); rr(g, x + 6, y + 72, w - 12, 40, 4); g.fill();
  g.fillStyle = '#4a3a2a'; rr(g, cx - 12, y + 80, 24, 32, [12, 12, 0, 0]); g.fill();
  // tapering tower with red and white bands
  g.save();
  g.beginPath(); g.moveTo(cx - 34, y + 76); g.lineTo(cx + 34, y + 76); g.lineTo(cx + 19, y - 120); g.lineTo(cx - 19, y - 120); g.closePath(); g.clip();
  for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#e44d4d' : '#f6f4ee'; g.fillRect(cx - 40, y + 76 - (k + 1) * 28, 80, 28); }
  g.fillStyle = hgrad(g, cx - 34, cx + 34, 'rgba(255,255,255,.35)', 'rgba(0,0,0,.28)'); g.fillRect(cx - 40, y - 130, 80, 210);
  g.restore();
  for (let k = 0; k < 3; k++) { g.fillStyle = 'rgba(20,20,30,.7)'; rr(g, cx - 3, y + 30 - k * 60, 6, 12, 3); g.fill(); }
  // gallery and lantern room
  g.fillStyle = '#2a303c'; rr(g, cx - 30, y - 128, 60, 10, 3); g.fill();
  g.strokeStyle = '#2a303c'; g.lineWidth = 2; for (let k = 0; k < 7; k++) { g.beginPath(); g.moveTo(cx - 28 + k * 9.3, y - 138); g.lineTo(cx - 28 + k * 9.3, y - 128); g.stroke(); }
  g.beginPath(); g.moveTo(cx - 28, y - 138); g.lineTo(cx + 28, y - 138); g.stroke();
  const lg = g.createRadialGradient(cx, y - 152, 3, cx, y - 152, 54); lg.addColorStop(0, 'rgba(255,236,160,.75)'); lg.addColorStop(1, 'rgba(255,236,160,0)');
  g.fillStyle = lg; g.beginPath(); g.arc(cx, y - 152, 54, 0, 7); g.fill();
  g.fillStyle = vgrad(g, y - 170, y - 138, '#fff4c4', '#f2c14e'); rr(g, cx - 14, y - 170, 28, 32, 4); g.fill();
  g.strokeStyle = '#2a303c'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, y - 170); g.lineTo(cx, y - 138); g.stroke();
  g.fillStyle = '#2a303c'; g.beginPath(); g.moveTo(cx - 20, y - 168); g.lineTo(cx, y - 192); g.lineTo(cx + 20, y - 168); g.closePath(); g.fill();
  signPlate(g, z, y - 232);
}

// Beypore: uru yard with a hull under construction, logs and halwa crates.
function drawUruYard(g, z) {
  const { x, y, w, h } = z;
  softShadow(g, x + w / 2 + 16, y + h + 6, w * 0.62, 20, 0.3);
  // sawdust ground, then a timber shed along the back
  g.fillStyle = vgrad(g, y + 70, y + h + 10, '#c9ac78', '#a98c5c'); rr(g, x - 10, y + 70, w + 20, h - 60, 10); g.fill();
  g.fillStyle = 'rgba(120,90,50,.25)'; for (let k = 0; k < 40; k++) g.fillRect(x + ((k * 53) % w), y + 78 + ((k * 31) % (h - 90)), 3, 2);
  wallFill(g, x, y + 22, w, 56, '#8a6234', '#5a3c1c', 4);
  g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; for (let k = 10; k < w; k += 14) { g.beginPath(); g.moveTo(x + k, y + 22); g.lineTo(x + k, y + 78); g.stroke(); }
  roofTiles(g, x - 12, x + w + 12, x + 20, x + w - 20, y + 48, y + 2, '#a9542c', 11, 14);
  eaveShadow(g, x, y + 50, w, 12);
  // the hull on the slipway: planked on the right, bare ribs on the left
  const hx = x + 4, hy = y + 108;
  g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(hx + 110, hy + 56, 116, 10, 0, 0, 7); g.fill();
  g.fillStyle = '#4b3219'; for (const k of [30, 90, 150, 200]) g.fillRect(hx + k, hy + 42, 8, 16);
  g.beginPath(); g.moveTo(hx - 4, hy + 8); g.quadraticCurveTo(hx + 4, hy + 42, hx + 60, hy + 46); g.lineTo(hx + 190, hy + 46); g.quadraticCurveTo(hx + 232, hy + 38, hx + 236, hy - 6); g.lineTo(hx + 226, hy - 6); g.quadraticCurveTo(hx + 220, hy + 28, hx + 186, hy + 34); g.lineTo(hx + 56, hy + 34); g.quadraticCurveTo(hx + 12, hy + 28, hx + 6, hy - 6); g.closePath(); g.fillStyle = '#6a4422'; g.fill();
  g.save(); g.beginPath(); g.moveTo(hx + 110, hy - 8); g.lineTo(hx + 240, hy - 8); g.lineTo(hx + 240, hy + 50); g.lineTo(hx + 110, hy + 50); g.closePath(); g.clip();
  g.fillStyle = vgrad(g, hy - 8, hy + 46, '#c28a4c', '#8a5a2c'); g.beginPath(); g.moveTo(hx + 20, hy + 34); g.quadraticCurveTo(hx + 4, hy - 4, hx - 4, hy - 8); g.lineTo(hx + 240, hy - 8); g.lineTo(hx + 236, hy + 44); g.lineTo(hx + 20, hy + 44); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(60,30,10,.4)'; g.lineWidth = 1.4; for (let k = 2; k < 50; k += 8) { g.beginPath(); g.moveTo(hx + 100, hy - 8 + k); g.lineTo(hx + 240, hy - 8 + k); g.stroke(); }
  g.restore();
  g.strokeStyle = '#d9b27a'; g.lineWidth = 3; g.lineCap = 'round';
  for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(hx + 20 + k * 16, hy + 36 - Math.abs(k - 2.5) * 0); g.quadraticCurveTo(hx + 22 + k * 16, hy + 10, hx + 14 + k * 16, hy - 6); g.stroke(); }
  g.fillStyle = '#3b2814'; rr(g, hx + 214, hy - 14, 26, 8, 3); g.fill();
  // scaffolding poles and rope
  g.strokeStyle = '#8a6234'; g.lineWidth = 3; for (const px of [hx + 40, hx + 130, hx + 200]) { g.beginPath(); g.moveTo(px, hy + 46); g.lineTo(px - 10, hy - 36); g.stroke(); }
  g.strokeStyle = '#d9c8a0'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(hx + 30, hy - 32); g.quadraticCurveTo(hx + 90, hy - 20, hx + 120, hy - 34); g.stroke();
  // logs and halwa crates
  for (let k = 0; k < 3; k++) { g.fillStyle = vgrad(g, y + h - 20, y + h, '#a8743c', '#6a4422'); rr(g, x + w - 70, y + h - 6 - k * 8, 60, 8, 4); g.fill(); }
  signPlate(g, z, y - 36);
}

// Bus stop: a small shelter with a bench and a sign post.
function drawBusShelter(g, z) {
  const { x, y, w, h } = z;
  softShadow(g, x + w / 2 + 10, y + h + 6, 44, 9, 0.28);
  g.fillStyle = vgrad(g, y + 8, y + h, '#cfd8e3', '#9aa6b6'); rr(g, x + 2, y + 8, w - 4, h - 8, 3); g.fill();
  g.fillStyle = 'rgba(125,200,235,.55)'; rr(g, x + 6, y + 12, w - 12, h - 18, 2); g.fill();
  g.fillStyle = '#6a4422'; rr(g, x + 10, y + h - 12, w - 20, 5, 2); g.fill();
  g.fillStyle = '#2b3a4f'; g.fillRect(x, y + 6, 4, h - 4); g.fillRect(x + w - 4, y + 6, 4, h - 4);
  g.fillStyle = vgrad(g, y - 4, y + 10, '#2d7fd0', '#1a4f8f'); rr(g, x - 4, y - 4, w + 8, 12, 4); g.fill();
  g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x - 2, y - 3, w + 4, 2);
  // sign post
  const sx = z.side === 'w' ? x - 10 : x + w + 10; // the sign post goes on the side away from the road
  g.fillStyle = '#3a4150'; g.fillRect(sx - 1.5, y - 22, 3, h + 22);
  g.fillStyle = '#1f6fd0'; rr(g, sx - 12, y - 30, 24, 16, 3); g.fill();
  g.fillStyle = '#fff'; g.font = `700 10px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BUS', sx, y - 22);
}

// A city bus seen from above, its whole length along the road, rotated to the road's direction (o.ang). Used when the road
// runs mostly up or down the screen, where a side view would be a flat square.
function drawBusTop(g, t, o) {
  const moving = !!o.moving, bump = moving ? Math.sin(t * 26) * 0.5 : 0;
  g.save(); g.rotate(o.ang || 0); g.translate(0, bump);
  g.fillStyle = 'rgba(0,0,0,.22)'; rr(g, -72, -22, 156, 56, 16); g.fill();
  g.fillStyle = '#14161c'; for (const [wx, wy] of [[-52, -33], [-52, 27], [38, -33], [38, 27]]) { rr(g, wx, wy, 22, 8, 3); g.fill(); }
  g.fillStyle = vgrad(g, -30, 30, '#2d7fd0', '#1a4f8f'); rr(g, -76, -29, 152, 58, 12); g.fill();
  g.fillStyle = vgrad(g, -26, 26, '#fbfdff', '#d9e1ec'); rr(g, -74, -24, 148, 48, 10); g.fill();
  g.fillStyle = '#f2c230'; g.fillRect(-72, -25, 144, 2.5); g.fillRect(-72, 22.5, 144, 2.5);
  g.fillStyle = '#c3ccd8'; rr(g, -44, -14, 36, 28, 4); g.fill(); rr(g, 0, -14, 22, 28, 4); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 1; for (let k = -56; k < 44; k += 20) { g.beginPath(); g.moveTo(k, -22); g.lineTo(k, 22); g.stroke(); }
  g.fillStyle = vgrad(g, -22, 22, '#2e4a66', '#16293b'); rr(g, 52, -21, 20, 42, [3, 8, 8, 3]); g.fill();
  g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.moveTo(54, -19); g.lineTo(66, -19); g.lineTo(54, -2); g.closePath(); g.fill();
  g.fillStyle = vgrad(g, -22, 22, '#7aa9c6', '#4e7a98'); rr(g, -74, -19, 10, 38, [8, 3, 3, 8]); g.fill();
  g.fillStyle = '#fff7c2'; g.beginPath(); g.arc(75, -17, 3.4, 0, 7); g.arc(75, 17, 3.4, 0, 7); g.fill();
  g.fillStyle = '#ef4444'; g.beginPath(); g.arc(-75, -17, 2.8, 0, 7); g.arc(-75, 17, 2.8, 0, 7); g.fill();
  g.restore();
}

// A city bus, side view, facing right, origin on the ground line. o.view: 'side' (default), 'front' or 'back'.
export function drawBus(g, t, o = {}) {
  if (o.view === 'top') return drawBusTop(g, t, o);
  const moving = !!o.moving, riders = Math.min(5, o.riders || 0), bump = moving ? Math.sin(t * 26) * 0.7 : 0;
  g.save(); g.translate(0, bump);
  g.fillStyle = 'rgba(0,0,0,.24)'; g.beginPath(); g.ellipse(2, 3, 84, 9, 0, 0, 7); g.fill();
  g.fillStyle = vgrad(g, -56, -8, '#f8fafc', '#d3dbe6'); rr(g, -76, -56, 152, 48, 9); g.fill();
  g.fillStyle = vgrad(g, -22, -8, '#2d7fd0', '#1a4f8f'); rr(g, -76, -22, 152, 14, [0, 0, 9, 9]); g.fill();
  g.fillStyle = '#f2c230'; g.fillRect(-76, -23, 152, 3);
  g.fillStyle = 'rgba(255,255,255,.4)'; rr(g, -72, -54, 144, 5, 3); g.fill();
  g.fillStyle = '#c3ccd8'; rr(g, -34, -62, 40, 8, 3); g.fill();
  for (let k = 0; k < 5; k++) {
    const wx = -66 + k * 22;
    g.fillStyle = vgrad(g, -46, -28, '#cdeeff', '#6fb4de'); rr(g, wx, -46, 18, 18, 3); g.fill();
    if (k < riders) { g.fillStyle = ['#e0ac85', '#c68642', '#f2d1b3', '#a16a3f', '#7a4a2a'][k]; g.beginPath(); g.arc(wx + 9, -34, 5, 0, 7); g.fill(); g.fillStyle = ['#3b2416', '#1b1512', '#6b3f1f', '#1b1512', '#3b2416'][k]; g.beginPath(); g.arc(wx + 9, -37, 5, Math.PI, 2 * Math.PI); g.fill(); }
  }
  g.fillStyle = vgrad(g, -46, -10, '#cdeeff', '#6fb4de'); rr(g, 46, -46, 26, 36, [3, 8, 0, 0]); g.fill();
  g.fillStyle = '#243247'; g.fillRect(36, -46, 3, 38);
  g.fillStyle = '#16202e'; rr(g, 56, -62 + 3, 18, 8, 2); g.fill(); g.fillStyle = '#ffd36b'; g.font = `700 6px ${FONT}`; g.textAlign = 'center'; g.fillText('CITY', 65, -55);
  g.fillStyle = '#fff7c2'; g.beginPath(); g.arc(74, -14, 3.4, 0, 7); g.fill(); g.fillStyle = '#ef4444'; g.beginPath(); g.arc(-75, -14, 2.8, 0, 7); g.fill();
  for (const wx of [-48, 40]) {
    g.fillStyle = '#14161c'; g.beginPath(); g.arc(wx, -6, 10, 0, 7); g.fill();
    g.fillStyle = '#9aa3af'; g.beginPath(); g.arc(wx, -6, 5, 0, 7); g.fill();
    g.strokeStyle = '#4a4f58'; g.lineWidth = 1.4; for (let k = 0; k < 3; k++) { const a = (moving ? t * 12 : 0) + k * 1.047; g.beginPath(); g.moveTo(wx - Math.cos(a) * 5, -6 - Math.sin(a) * 5); g.lineTo(wx + Math.cos(a) * 5, -6 + Math.sin(a) * 5); g.stroke(); }
  }
  g.restore();
}

// T nd T: a red-themed shawaya restaurant on Mavoor Road (our own drawing, not a copy of any logo).
function drawTnT(g, z) {
  const { x, y, w, h } = z, red = '#c62828';
  softShadow(g, x + w / 2 + 18, y + h + 4, w * 0.62, 24, 0.32);
  g.fillStyle = vgrad(g, y + 34, y + h, '#d83a34', '#9c1d1d'); rr(g, x, y + 34, w, h - 34, 6); g.fill();
  g.fillStyle = hgrad(g, x, x + w, 'rgba(255,255,255,.16)', 'rgba(0,0,0,.14)'); g.fillRect(x, y + 34, w, h - 34);
  g.fillStyle = '#6e1212'; g.fillRect(x, y + 28, w, 10); g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(x, y + 28, w, 2);
  plinth(g, x, y + h - 14, w, 14, '#7d2020');
  // big sign
  g.fillStyle = 'rgba(0,0,0,.3)'; rr(g, x + w / 2 - 92, y - 24, 190, 58, 10); g.fill();
  g.fillStyle = vgrad(g, y - 28, y + 28, '#e53935', '#b71c1c'); rr(g, x + w / 2 - 95, y - 28, 190, 58, 10); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 3; rr(g, x + w / 2 - 90, y - 23, 180, 48, 7); g.stroke();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 30px ${FONT}`; g.fillText('T nd T', x + w / 2, y - 4);
  g.fillStyle = '#fde68a'; g.font = `700 11px ${FONT}`; g.fillText('SHAWAYA', x + w / 2, y + 17);
  // windows, one with the shawaya grill
  const wy = y + 70;
  for (const wx of [x + 22, x + w - 112]) {
    g.fillStyle = '#4a0d0d'; rr(g, wx - 4, wy - 4, 98, 58, 5); g.fill();
    g.fillStyle = vgrad(g, wy, wy + 50, '#ffe2a6', '#f0a24a'); rr(g, wx, wy, 90, 50, 3); g.fill();
  }
  const gx = x + 67; // the grill: a spit with a cone of meat
  g.fillStyle = '#3b3b44'; g.fillRect(gx - 1.5, wy + 4, 3, 42);
  g.fillStyle = vgrad(g, wy + 8, wy + 42, '#a4552a', '#6a3416'); g.beginPath(); g.moveTo(gx - 8, wy + 42); g.lineTo(gx - 14, wy + 14); g.lineTo(gx + 14, wy + 14); g.lineTo(gx + 8, wy + 42); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(40,15,5,.5)'; g.lineWidth = 1; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(gx - 13, wy + 17 + k * 4.4); g.lineTo(gx + 13, wy + 17 + k * 4.4); g.stroke(); }
  g.fillStyle = '#ffb347'; g.beginPath(); g.ellipse(gx + 20, wy + 30, 4, 10, 0, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.moveTo(x + w - 108, wy + 2); g.lineTo(x + w - 70, wy + 2); g.lineTo(x + w - 108, wy + 34); g.fill();
  // door and striped awning
  const dx = x + w / 2 - 26;
  g.fillStyle = '#4a0d0d'; rr(g, dx - 4, y + h - 62, 60, 62, [6, 6, 0, 0]); g.fill();
  g.fillStyle = vgrad(g, y + h - 58, y + h, '#ffd9a0', '#d98d3c'); rr(g, dx, y + h - 58, 52, 58, [4, 4, 0, 0]); g.fill();
  g.strokeStyle = '#4a0d0d'; g.lineWidth = 2; g.beginPath(); g.moveTo(dx + 26, y + h - 58); g.lineTo(dx + 26, y + h); g.stroke();
  g.fillStyle = vgrad(g, y + h, y + h + 8, '#f1e2c4', '#bca57a'); rr(g, dx - 8, y + h, 68, 8, 2); g.fill();
  const n = 14, aw = (w + 16) / n;
  for (let i = 0; i < n; i++) {
    const sx = x - 8 + i * aw; g.fillStyle = i % 2 ? '#ffffff' : red;
    g.beginPath(); g.moveTo(sx, y + 44); g.lineTo(sx + aw, y + 44); g.lineTo(sx + aw, y + 58); g.quadraticCurveTo(sx + aw / 2, y + 70, sx, y + 58); g.closePath(); g.fill();
  }
  g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x - 8, y + 44, w + 16, 4);
  // OPEN sign on the door, a chalk menu board on the pavement and a glowing price strip under the sign
  g.fillStyle = '#c62828'; rr(g, dx + 10, y + h - 44, 32, 12, 3); g.fill(); g.fillStyle = '#fff'; g.font = `800 8px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('OPEN', dx + 26, y + h - 38);
  const mx = x + w / 2 - 88, my = y + h + 14;
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(mx + 16, my + 34, 20, 5, 0, 0, 7); g.fill();
  g.strokeStyle = '#6a4a2a'; g.lineWidth = 3; g.beginPath(); g.moveTo(mx + 2, my + 34); g.lineTo(mx + 8, my); g.moveTo(mx + 30, my + 34); g.lineTo(mx + 24, my); g.stroke();
  g.fillStyle = '#26332b'; rr(g, mx + 2, my + 2, 28, 30, 3); g.fill(); g.strokeStyle = '#8a6a3a'; g.lineWidth = 2; rr(g, mx + 2, my + 2, 28, 30, 3); g.stroke();
  g.fillStyle = '#f5ecd0'; g.font = `700 6px ${FONT}`; g.fillText('MENU', mx + 16, my + 8); g.fillRect(mx + 7, my + 12, 18, 1.2); g.fillRect(mx + 7, my + 18, 14, 1.2); g.fillRect(mx + 7, my + 24, 17, 1.2);
  // string lights and two outdoor tables
  g.strokeStyle = 'rgba(40,30,20,.6)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y + 30); g.quadraticCurveTo(x + w / 2, y + 52, x + w, y + 30); g.stroke();
  for (let k = 1; k < 12; k++) { const q = k / 12, px = x + w * q, py = y + 30 + 18 * 4 * q * (1 - q) * 0.9; g.fillStyle = '#ffd36b'; g.beginPath(); g.arc(px, py, 2.6, 0, 7); g.fill(); }
  for (const tx of [x + 40, x + w - 40]) {
    g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(tx + 3, y + h + 14, 16, 5, 0, 0, 7); g.fill();
    g.fillStyle = '#f5f5f0'; g.beginPath(); g.ellipse(tx, y + h + 8, 14, 6, 0, 0, 7); g.fill(); g.fillStyle = '#b71c1c'; g.fillRect(tx - 1.5, y + h + 8, 3, 8);
    for (const sx of [-22, 22]) { g.fillStyle = red; g.beginPath(); g.ellipse(tx + sx, y + h + 12, 7, 4, 0, 0, 7); g.fill(); }
  }
}

// ---- Kerala Water Authority works: a burst pipe, a trench, barriers, potholes ---------------------
function drawPothole(g, h) {
  g.fillStyle = 'rgba(60,45,25,.35)'; g.beginPath(); g.ellipse(h.x, h.y + 2, h.r + 4, h.r * 0.55 + 3, 0, 0, 7); g.fill();
  g.fillStyle = '#4b3c28'; g.beginPath(); g.ellipse(h.x, h.y, h.r, h.r * 0.5, 0, 0, 7); g.fill();
  g.fillStyle = vgrad(g, h.y - h.r * 0.4, h.y + h.r * 0.4, '#6fb5ba', '#3d8892'); g.beginPath(); g.ellipse(h.x, h.y + 1, h.r * 0.8, h.r * 0.36, 0, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(h.x - h.r * 0.25, h.y - h.r * 0.1, h.r * 0.25, h.r * 0.08, 0, 0, 7); g.fill();
}

function cone(g, x, y) {
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x + 3, y + 3, 9, 3, 0, 0, 7); g.fill();
  g.fillStyle = '#e8541c'; g.beginPath(); g.moveTo(x - 7, y); g.lineTo(x - 2, y - 20); g.lineTo(x + 2, y - 20); g.lineTo(x + 7, y); g.closePath(); g.fill();
  g.fillStyle = '#fff'; g.fillRect(x - 5, y - 11, 10, 3.5);
  g.fillStyle = '#3a3a3a'; g.fillRect(x - 9, y - 1, 18, 3);
}

function drawWorks(g) {
  const [tr, , bw, be] = WORKS, mx = tr.x + tr.w / 2;
  // soaked road around the leak
  g.fillStyle = 'rgba(40,70,80,.22)'; g.beginPath(); g.ellipse(mx + 10, LEAK.y + 22, 120, 34, -0.04, 0, 7); g.fill();
  // trench with its spoil heaps
  g.fillStyle = '#7a5d3a'; g.beginPath(); g.ellipse(tr.x - 8, tr.y + 6, 16, 11, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(tr.x + tr.w + 14, tr.y + 24, 20, 12, 0, 0, 7); g.fill();
  g.fillStyle = '#9a7a52'; g.beginPath(); g.ellipse(tr.x - 8, tr.y + 2, 12, 7, 0, 0, 7); g.fill();
  g.fillStyle = '#2c2218'; rr(g, tr.x, tr.y, tr.w, tr.h, 3); g.fill();
  g.fillStyle = vgrad(g, tr.y + 6, tr.y + tr.h, '#4b8f98', '#2a5560'); rr(g, tr.x + 4, tr.y + 8, tr.w - 8, tr.h - 12, 2); g.fill();
  g.strokeStyle = '#8a6b3a'; g.lineWidth = 3; g.strokeRect(tr.x, tr.y, tr.w, tr.h);
  // the pipe, broken in the middle
  g.fillStyle = vgrad(g, tr.y + 10, tr.y + 24, '#7d8a96', '#4c5662');
  rr(g, tr.x + 4, tr.y + 12, 46, 11, 4); g.fill(); rr(g, tr.x + tr.w - 50, tr.y + 12, 46, 11, 4); g.fill();
  g.fillStyle = '#2a3038'; g.beginPath(); g.moveTo(tr.x + 50, tr.y + 12); g.lineTo(tr.x + 54, tr.y + 17); g.lineTo(tr.x + 50, tr.y + 22); g.fill(); g.beginPath(); g.moveTo(tr.x + tr.w - 50, tr.y + 12); g.lineTo(tr.x + tr.w - 55, tr.y + 17); g.lineTo(tr.x + tr.w - 50, tr.y + 22); g.fill();
  // barriers across the road, striped red and white
  for (const b of [bw, be]) {
    g.fillStyle = '#3a3a3a'; g.fillRect(b.x, b.y, 3, b.h); g.fillRect(b.x + 5, b.y, 3, b.h);
    for (let k = 0; k < 5; k++) { g.fillStyle = k % 2 ? '#fff' : '#d92d20'; g.fillRect(b.x - 6, b.y + 6 + k * 12, 20, 8); }
  }
  for (const [cx, cy] of [[tr.x - 40, tr.y - 8], [tr.x - 40, tr.y + 44], [tr.x + tr.w + 40, tr.y - 8], [tr.x + tr.w + 40, tr.y + 44]]) cone(g, cx, cy);
  // KWA warning sign
  g.fillStyle = '#3a4150'; g.fillRect(tr.x + 18, tr.y - 38, 3, 40);
  g.fillStyle = '#1f6fd0'; rr(g, tr.x + 4, tr.y - 60, 38, 24, 4); g.fill(); g.fillStyle = '#fff'; g.font = `700 12px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('KWA', tr.x + 23, tr.y - 48);
}

// The JCB, side view facing left, ground line at y = 0. The digging arm swings over the trench with t.
export function drawJcb(g, t) {
  const dig = Math.sin(t * 1.6) * 0.5 + 0.5; // 0 raised, 1 in the trench
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(2, 3, 60, 8, 0, 0, 7); g.fill();
  // rear hoe arm reaches up and over to the trench
  g.strokeStyle = '#2a2a30'; g.lineWidth = 7; g.lineCap = 'round'; g.lineJoin = 'round';
  const bx = 34, by = -36, ex = 28 - dig * 4, ey = -74 - (1 - dig) * 10, kx = 18 - dig * 2, ky = -50 - 54 * dig;
  g.beginPath(); g.moveTo(bx, by); g.lineTo(ex, ey); g.lineTo(kx, ky + 4); g.stroke();
  g.strokeStyle = '#f2b200'; g.lineWidth = 4.5; g.beginPath(); g.moveTo(bx, by); g.lineTo(ex, ey); g.lineTo(kx, ky + 4); g.stroke();
  g.fillStyle = '#2a2a30'; g.beginPath(); g.moveTo(kx - 8, ky + 4); g.lineTo(kx + 8, ky + 4); g.lineTo(kx + 6, ky + 20); g.lineTo(kx - 10, ky + 16); g.closePath(); g.fill();
  // body, cab, front loader
  g.fillStyle = vgrad(g, -40, -6, '#ffcc1a', '#d99a00'); rr(g, -50, -34, 100, 28, 5); g.fill();
  g.fillStyle = vgrad(g, -66, -34, '#ffcc1a', '#d99a00'); rr(g, -4, -62, 44, 30, 5); g.fill();
  g.fillStyle = vgrad(g, -60, -38, '#c9ecff', '#6fb4de'); rr(g, 0, -58, 36, 22, 3); g.fill();
  g.fillStyle = '#1b1b20'; rr(g, -50, -12, 100, 8, 3); g.fill();
  g.fillStyle = '#2a2a30'; g.beginPath(); g.moveTo(-50, -26); g.lineTo(-76, -22); g.lineTo(-76, -4); g.lineTo(-50, -10); g.closePath(); g.fill();
  g.fillStyle = '#16161a'; for (const wx of [-26, 30]) { g.beginPath(); g.arc(wx, -8, wx > 0 ? 15 : 11, 0, 7); g.fill(); g.fillStyle = '#9aa3af'; g.beginPath(); g.arc(wx, -8, 5, 0, 7); g.fill(); g.fillStyle = '#16161a'; }
  g.fillStyle = '#ef4444'; g.beginPath(); g.arc(2, -66, 3, 0, 7); g.fill();
}

// A caparisoned temple elephant, side view facing right, ground line at y = 0. k picks the cloth colours;
// t drives the slow walk, the swinging trunk and the umbrella exchange (kudamattam) on its back.
export function drawElephant(g, t, o = {}) {
  const k = o.k || 0, moving = o.moving !== false, seed = k * 2.7 + 1.3;
  const walk = moving ? t * 3 : 0; // one stride every two seconds: stately, and slow enough for the feet not to slide
  const ss = (a, b, x) => { const q = Math.max(0, Math.min(1, (x - a) / (b - a))); return q * q * (3 - 2 * q); };
  // what the animal is doing: a slow cycle of resting, swaying the trunk, raising it (a blessing, a trumpet) and shifting weight
  const cyc = (t + seed * 5) % 15;
  const lift = moving ? 0 : ss(8.5, 9.5, cyc) * (1 - ss(11.5, 12.5, cyc)); // trunk raised
  const bob = moving ? Math.abs(Math.sin(walk)) * 2.2 : Math.sin(t * 0.9 + seed) * 0.9; // breathing, or the roll of a step
  const shiftX = moving ? 0 : Math.sin(t * 0.33 + seed) * 1.6;
  const footUp = moving ? 0 : Math.max(0, Math.sin(t * 0.37 + seed * 2) - 0.86) / 0.14 * 9; // a fore foot picked up and put down
  const flap = Math.sin(t * (2.3 + (Math.sin(t * 0.5 + seed) > 0.55 ? 3.2 : 0)) + seed); // ears flap in bursts
  const swish = Math.sin(t * 2.1 + seed) * 7 + Math.sin(t * 5.3 + seed) * 2;
  const [cloth, gold] = [['#b3122a', '#f5c542'], ['#1f4d9c', '#f5c542'], ['#0f6b4a', '#f0c040']][k % 3];
  const skin = (y0, y1) => vgrad(g, y0, y1, '#7b808c', '#565b67');
  g.save();
  g.fillStyle = 'rgba(0,0,0,.26)'; g.beginPath(); g.ellipse(4, 3, 78, 10, 0, 0, 7); g.fill();
  // legs, with gold anklets. Walking: one leg at a time in the order hind-left, fore-left, hind-right, fore-right.
  // The leg is a limb that swings from the hip and bends as the foot lifts.
  g.translate(shiftX, -bob);
  for (const [lx, ph, far, fore] of [[-44, Math.PI * 0.5, 1, 0], [22, 0, 1, 1], [-24, Math.PI * 1.5, 0, 0], [46, Math.PI, 0, 1]]) {
    const sw = moving ? Math.sin(walk + ph) * 8 : 0, up = moving ? Math.max(0, Math.cos(walk + ph)) * 9 : (fore && !far ? footUp : 0);
    g.fillStyle = far ? '#4e535e' : skin(-52, 0); rr(g, lx - 9 + sw, -56, 19, 56 - up, 8); g.fill();
    g.fillStyle = gold; g.fillRect(lx - 9 + sw, -14 - up, 19, 4);
    g.fillStyle = '#e8e0d0'; for (const nx of [-5, 0, 5]) g.fillRect(lx - 1 + nx + sw, -3 - up, 3, 3);
  }
  // body and tail
  g.fillStyle = skin(-104, -26); g.beginPath(); g.ellipse(0, -66, 66, 42, 0, 0, 7); g.fill();
  g.strokeStyle = '#4e535e'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(-64, -72); g.quadraticCurveTo(-82 - swish * 0.3, -50, -76 + swish, -30); g.stroke();
  g.fillStyle = '#3d4049'; g.beginPath(); g.arc(-76 + swish, -28, 4, 0, 7); g.fill();
  // ear, head and trunk
  const ear = flap * 0.13;
  g.save(); g.translate(48, -86); g.rotate(ear); g.fillStyle = '#6a6f7a'; g.beginPath(); g.ellipse(0, 8, 20, 30, 0.1, 0, 7); g.fill(); g.fillStyle = '#8d8189'; g.beginPath(); g.ellipse(0, 10, 12, 22, 0.1, 0, 7); g.fill(); g.restore();
  g.fillStyle = skin(-114, -52); g.beginPath(); g.ellipse(72, -78, 30, 32, 0, 0, 7); g.fill();
  // trunk: swings low while walking or resting; raised and curled on the rest cycle
  const sway = moving ? Math.sin(walk * 0.5) * 9 : Math.sin(t * 0.8 + seed) * 7 + Math.sin(t * 2.1 + seed) * 1.5;
  const cx = 110 + sway + lift * 24, cy = -46 - lift * 44, tx = 104 + sway * 0.8 + lift * 30, ty = -12 - lift * 116;
  for (const [col, wd] of [['#6b707c', 19], ['#7b808c', 12]]) { g.strokeStyle = col; g.lineWidth = wd; g.beginPath(); g.moveTo(92, -74); g.quadraticCurveTo(cx, cy, tx, ty); g.stroke(); }
  if (lift > 0.2) { g.strokeStyle = '#7b808c'; g.lineWidth = 9; g.beginPath(); g.arc(tx - 6, ty + 2, 6, -0.4, Math.PI * 1.1, true); g.stroke(); }
  g.strokeStyle = '#f4efe2'; g.lineWidth = 5; g.beginPath(); g.moveTo(86, -56); g.quadraticCurveTo(108, -46, 112, -66); g.stroke();
  g.fillStyle = '#16161a'; g.beginPath(); g.arc(84, -88, 2.8, 0, 7); g.fill();
  // nettipattam: the golden headdress down the forehead, with jewels
  g.fillStyle = vgrad(g, -112, -66, '#ffe38a', '#d99a00'); g.beginPath(); g.moveTo(64, -108); g.lineTo(88, -104); g.lineTo(98, -76); g.lineTo(88, -64); g.lineTo(70, -72); g.closePath(); g.fill();
  g.strokeStyle = '#a56d00'; g.lineWidth = 1.2; g.stroke();
  for (const [jx, jy, c] of [[78, -100, '#d92d20'], [84, -88, '#2563eb'], [90, -77, '#d92d20'], [74, -86, '#16a34a']]) { g.fillStyle = c; g.beginPath(); g.arc(jx, jy, 2.4, 0, 7); g.fill(); }
  // the cloth over the back, with a gold border, medallions and tassels
  g.fillStyle = cloth; g.beginPath(); g.moveTo(-58, -100); g.quadraticCurveTo(0, -112, 46, -100); g.lineTo(54, -44); for (let q = 0; q < 9; q++) g.lineTo(54 - q * 13 - 6, -44 + (q % 2 ? 0 : 9)); g.lineTo(-64, -44); g.closePath(); g.fill();
  g.strokeStyle = gold; g.lineWidth = 3; g.stroke();
  for (let q = 0; q < 5; q++) { g.fillStyle = gold; g.beginPath(); g.arc(-40 + q * 22, -72, 6, 0, 7); g.fill(); g.fillStyle = cloth; g.beginPath(); g.arc(-40 + q * 22, -72, 2.6, 0, 7); g.fill(); }
  for (let q = 0; q < 8; q++) { g.fillStyle = gold; g.fillRect(-60 + q * 15, -40, 2, 8 + (q % 2) * 3); g.beginPath(); g.arc(-59 + q * 15, -30 + (q % 2) * 3, 2.4, 0, 7); g.fill(); }
  // bells on the neck rope
  g.strokeStyle = '#5a3a1a'; g.lineWidth = 2; g.beginPath(); g.moveTo(52, -56); g.quadraticCurveTo(62, -40, 80, -52); g.stroke();
  for (const [bx, by] of [[58, -46], [68, -42], [77, -47]]) { g.fillStyle = gold; g.beginPath(); g.arc(bx, by + Math.sin(walk * 2 + bx) * 1.5, 3.2, 0, 7); g.fill(); }
  // the mahout on the neck and three riders with umbrellas on the back
  const person = (x, y, shirt) => { g.fillStyle = '#f8f8f0'; g.fillRect(x - 6, y + 2, 12, 12); g.fillStyle = shirt; g.fillRect(x - 6, y - 12, 12, 14); g.fillStyle = '#c68642'; g.beginPath(); g.arc(x, y - 18, 6, 0, 7); g.fill(); g.fillStyle = '#1b1512'; g.beginPath(); g.arc(x, y - 20, 6, Math.PI, 2 * Math.PI); g.fill(); };
  person(48, -102, '#e5e7eb');
  // kudamattam: every 20 s the umbrellas go up together and swap colours in turn. In between, the side riders wave fans
  // (a white venchamaram and a round alavattam) and the umbrella in the middle turns slowly.
  const kuda = o.kuda === undefined ? false : o.kuda, kt = o.kt || t;
  const PAL = ['#d92d20', '#f5c542', '#16a34a', '#2563eb', '#7c3aed', '#f97316', '#0ea5e9'];
  [-34, -4, 24].forEach((rx, i) => {
    person(rx, -104, ['#f59e0b', '#fde68a', '#fb923c'][i]);
    const up = kuda ? 1 : (i === 1 ? 0.35 + 0.2 * Math.sin(kt * 0.8 + k) : 0);
    if (!kuda && i !== 1) {
      // a fan held out to one side, swung with the beat
      const sw = Math.sin(kt * 3.2 + k + i) * 0.35;
      g.save(); g.translate(rx + 6, -112); g.rotate(-0.5 + sw * (i ? -1 : 1));
      g.strokeStyle = '#6a4a1a'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -34); g.stroke();
      if (i === 0) { g.fillStyle = '#f7f5ee'; for (let f = -3; f <= 3; f++) { g.beginPath(); g.ellipse(f * 3.2, -44, 3, 15, f * 0.12, 0, 7); g.fill(); } }
      else { g.fillStyle = '#1a1a1d'; g.beginPath(); g.arc(0, -44, 15, 0, 7); g.fill(); g.strokeStyle = gold; g.lineWidth = 2; g.beginPath(); g.arc(0, -44, 11, 0, 7); g.stroke(); g.beginPath(); g.arc(0, -44, 5, 0, 7); g.stroke(); }
      g.restore();
      return;
    }
    const step = kuda ? Math.floor(kt * 1.4 + i * 0.7) : Math.floor(kt / 6);
    const top = -158 - (kuda ? 16 + Math.max(0, Math.sin(kt * 3 + i)) * 12 : up * 8), c = PAL[(step * 2 + i * 2 + k) % PAL.length];
    const spin = kuda ? Math.sin(kt * 4 + i) * 4 : Math.sin(kt * 1.5 + k) * 1.5; // the canopy turns on its handle
    g.strokeStyle = '#6a4a1a'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(rx + 6, -100); g.lineTo(rx + 6, top + 4); g.stroke();
    g.fillStyle = c; g.beginPath(); g.moveTo(rx - 18 + spin, top + 6); g.quadraticCurveTo(rx + 6, top - 26, rx + 30 - spin, top + 6);
    for (let f = 4; f >= 0; f--) g.quadraticCurveTo(rx - 18 + spin + (f + 0.5) * 9.6 + 4.8, top + 12, rx - 18 + spin + f * 9.6, top + 6);
    g.closePath(); g.fill();
    g.strokeStyle = gold; g.lineWidth = 1.6; g.beginPath(); g.moveTo(rx - 16, top + 7); g.quadraticCurveTo(rx + 6, top + 13, rx + 28, top + 7); g.stroke();
    g.fillStyle = gold; g.beginPath(); g.arc(rx + 6, top - 15, 2.6, 0, 7); g.fill();
    if (kuda) { g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(rx + 6 + Math.sin(kt * 7 + i) * 18, top - 4, 1.6, 0, 7); g.fill(); }
  });
  g.restore();
}

// A police jeep seen from above, facing right (+x) like the bus; rotate with ang. flash alternates the roof lights.
export function drawJeepTop(g, t, o = {}) {
  const moving = !!o.moving, bump = moving ? Math.sin(t * 30) * 0.4 : 0;
  g.save(); g.rotate(o.ang || 0); g.translate(0, bump);
  g.fillStyle = 'rgba(0,0,0,.24)'; rr(g, -40, -19, 88, 44, 10); g.fill();
  g.fillStyle = '#14161c'; for (const [wx, wy] of [[-28, -25], [-28, 18], [16, -25], [16, 18]]) { rr(g, wx, wy, 16, 7, 3); g.fill(); }
  g.fillStyle = vgrad(g, -22, 22, '#f4f6fa', '#c9d1de'); rr(g, -44, -22, 88, 44, 9); g.fill();
  g.fillStyle = '#1d4ed8'; g.fillRect(-42, -3, 84, 6); // the blue band along the sides
  g.fillStyle = vgrad(g, -22, 22, '#1e293b', '#0f172a'); rr(g, 12, -17, 15, 34, 4); g.fill(); // windscreen
  g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(15, -15, 3, 30);
  g.fillStyle = '#e2e8f0'; rr(g, -40, -18, 50, 36, 6); g.fill(); g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 1; rr(g, -40, -18, 50, 36, 6); g.stroke(); // canvas roof over the back
  g.save(); g.translate(-15, 0); g.rotate(Math.PI / 2); g.fillStyle = '#1d4ed8'; g.font = `800 8px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('POLICE', 0, 0); g.restore();
  g.fillStyle = '#fef08a'; for (const sy of [-14, 14]) { g.beginPath(); g.arc(44, sy, 3, 0, 7); g.fill(); } // headlights
  const f = o.flash ? 1 : 0; // roof light bar
  g.fillStyle = f ? '#ef4444' : '#7f1d1d'; rr(g, 4, -16, 7, 15, 2); g.fill();
  g.fillStyle = f ? '#1e3a8a' : '#3b82f6'; rr(g, 4, 1, 7, 15, 2); g.fill();
  g.restore();
  if (o.flash !== undefined && moving !== undefined) {
    const x = Math.cos(o.ang || 0), y = Math.sin(o.ang || 0);
    g.fillStyle = f ? 'rgba(239,68,68,.28)' : 'rgba(59,130,246,.28)'; g.beginPath(); g.arc(x * -4 + 0, y * -4, 30, 0, 7); g.fill();
  }
}

// A bicycle seen from above, facing right. rider: false leaves it parked on its own. bag: the stolen cash on the carrier.
export function drawBikeTop(g, t, o = {}) {
  const moving = !!o.moving, pedal = moving ? t * 9 : 0;
  g.save(); g.rotate(o.ang || 0);
  g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(0, 3, 26, 8, 0, 0, 7); g.fill();
  for (const wx of [-17, 17]) { g.fillStyle = '#111'; rr(g, wx - 11, -2.2, 22, 4.4, 2); g.fill(); g.strokeStyle = '#9ca3af'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(wx - 8, 0); g.lineTo(wx + 8, 0); g.stroke(); }
  g.strokeStyle = '#2563eb'; g.lineWidth = 2.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(-17, 0); g.lineTo(2, 0); g.lineTo(17, 0); g.stroke();
  g.strokeStyle = '#111'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(15, -9); g.lineTo(15, 9); g.stroke(); // handlebar
  if (o.bag) { g.fillStyle = '#8a5a2a'; rr(g, -29, -7, 13, 14, 3); g.fill(); g.fillStyle = '#f5c542'; g.font = `700 9px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('\u20b9', -22.5, 0.5); }
  if (o.rider !== false) {
    const lx = Math.cos(pedal) * 5, rx = Math.cos(pedal + Math.PI) * 5;
    g.strokeStyle = '#1f2937'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(-3, -4); g.lineTo(3 + lx, -4); g.moveTo(-3, 4); g.lineTo(3 + rx, 4); g.stroke(); // legs on the pedals
    g.fillStyle = '#2b2b33'; rr(g, -8, -7, 14, 14, 5); g.fill(); // back
    g.strokeStyle = '#2b2b33'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -6); g.lineTo(15, -9); g.moveTo(0, 6); g.lineTo(15, 9); g.stroke(); // arms to the bars
    g.fillStyle = '#c68642'; g.beginPath(); g.arc(4, 0, 5.2, 0, 7); g.fill(); g.fillStyle = '#1b1b1f'; g.beginPath(); g.arc(3, 0, 4.4, Math.PI * 0.4, Math.PI * 1.6); g.fill();
  }
  g.restore();
}

// The temple ground (maidanam): paved with granite slabs, a lighter processional path through the middle, brass lamp towers.
function lampTower(g, x, y) {
  softShadow(g, x + 8, y + 4, 22, 6, 0.3);
  g.fillStyle = hgrad(g, x - 6, x + 6, '#cfc9ba', '#8f897a'); g.fillRect(x - 5, y - 60, 10, 62);
  g.fillStyle = '#a8a291'; rr(g, x - 10, y - 4, 20, 8, 2); g.fill();
  for (let k = 0; k < 5; k++) { g.fillStyle = '#d9a840'; g.beginPath(); g.ellipse(x, y - 56 + k * 11, 14 - k * 1.5, 3, 0, 0, 7); g.fill(); g.fillStyle = '#ffd36b'; for (const o of [-9 + k, 0, 9 - k]) { g.beginPath(); g.arc(x + o, y - 58 + k * 11, 1.6, 0, 7); g.fill(); } }
}
function drawTempleGround(g) {
  const { x, y, w, h } = TEMPLE_GROUND;
  // a granite path from the temple door down to the ground
  { const cx = x + w / 2; g.fillStyle = '#8c7556'; g.fillRect(cx - 50, y - 100, 100, 108); g.fillStyle = vgrad(g, y - 100, y, '#e0c9a2', '#cdb48a'); g.fillRect(cx - 44, y - 100, 88, 108); g.strokeStyle = 'rgba(110,80,45,.26)'; g.lineWidth = 1.3; for (let yy = y - 100; yy < y; yy += 36) { g.beginPath(); g.moveTo(cx - 44, yy); g.lineTo(cx + 44, yy); g.stroke(); } }
  softShadow(g, x + w / 2 + 10, y + h + 6, w * 0.5, 14, 0.18);
  g.fillStyle = '#8c7556'; rr(g, x - 8, y - 8, w + 16, h + 16, 16); g.fill();
  g.fillStyle = vgrad(g, y, y + h, '#e0c9a2', '#c8a97d'); rr(g, x, y, w, h, 12); g.fill();
  // granite slabs
  g.save(); rr(g, x, y, w, h, 12); g.clip();
  g.strokeStyle = 'rgba(110,80,45,.26)'; g.lineWidth = 1.3;
  for (let r = 0, yy = y; yy < y + h; yy += 36, r++) {
    g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke();
    for (let xx = x + (r % 2) * 36; xx < x + w; xx += 72) { g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx, yy + 36); g.stroke(); }
  }
  g.fillStyle = 'rgba(255,248,225,.3)'; rr(g, x + 20, y + 56, w - 40, 64, 10); g.fill();
  g.strokeStyle = 'rgba(150,40,30,.4)'; g.lineWidth = 2; g.setLineDash([10, 9]); rr(g, x + 20, y + 56, w - 40, 64, 10); g.stroke(); g.setLineDash([]);
  g.restore();
  // stone kerb with a darker edge
  g.strokeStyle = '#9d8763'; g.lineWidth = 4; rr(g, x + 2, y + 2, w - 4, h - 4, 11); g.stroke();
  // steps up to the temple's door
  for (let k = 0; k < 3; k++) { g.fillStyle = vgrad(g, y - 6 + k * 5, y + k * 5 + 4, '#ece6d6', '#b9b09a'); rr(g, x + w / 2 - 60 - k * 8, y - 8 + k * 6, 120 + k * 16, 9, 2); g.fill(); }
  // lamp towers along the temple side, and a lit sanctum lamp row
  for (const lx of [x + 50, x + w - 60]) lampTower(g, lx, y + 20);
}
// the tall flagstaff (kodimaram) and the gateway at the west entrance, drawn over people
function drawTempleTop(g) {
  const { x, y, w } = TEMPLE_GROUND, fx = x + w + 36, fy = y + 50; // beside the ground, clear of the temple front and the cast
  g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(fx + 8, fy + 4, 20, 6, 0, 0, 7); g.fill();
  g.fillStyle = '#a8a291'; rr(g, fx - 12, fy - 6, 24, 10, 2); g.fill();
  g.fillStyle = hgrad(g, fx - 5, fx + 5, '#f3d27a', '#b98a1c'); g.fillRect(fx - 4, fy - 196, 8, 192);
  for (let k = 0; k < 6; k++) { g.fillStyle = '#8a5a12'; g.fillRect(fx - 5, fy - 150 + k * 26, 10, 3); }
  g.fillStyle = '#f2c14e'; g.beginPath(); g.arc(fx, fy - 202, 6, 0, 7); g.fill(); g.fillRect(fx - 1, fy - 224, 2, 18);
  g.fillStyle = '#d92d20'; g.beginPath(); g.moveTo(fx + 4, fy - 188); g.quadraticCurveTo(fx + 24, fy - 182, fx + 40, fy - 188); g.lineTo(fx + 40, fy - 162); g.quadraticCurveTo(fx + 24, fy - 168, fx + 4, fy - 160); g.closePath(); g.fill();
}

// ---- PWD road works on the bus route: potholes and a trench on the road, barricades, cones, a board, a worker (and a JCB). ----
// w is a work from roadworkSlot(): its x, y and the road's angle there. fade 0..1 as the crew arrives and packs up.
export function drawRoadworkGround(g, t, w, fade = 1) {
  g.save(); g.translate(w.x, w.y); g.rotate(w.ang); g.globalAlpha = fade;
  if (w.kind === 'dig') {
    g.fillStyle = 'rgba(70,45,25,.35)'; rr(g, -44, -20, 88, 40, 8); g.fill(); // broken road edge
    g.fillStyle = vgrad(g, -14, 14, '#3a2616', '#241508'); rr(g, -36, -13, 72, 26, 5); g.fill();
    g.fillStyle = 'rgba(120,180,210,.55)'; g.beginPath(); g.ellipse(-8, 4, 18, 4, 0, 0, 7); g.fill(); // water seeping in
    g.fillStyle = '#8a6a44'; for (const [mx, my] of [[-30, -17], [-6, -19], [20, -17], [30, 17], [-18, 18]]) { g.beginPath(); g.ellipse(mx, my, 9, 4.5, 0, 0, 7); g.fill(); } // heaped soil
  } else {
    g.fillStyle = '#1d1d22'; for (const [px, py, pw, ph] of [[-30, -10, 26, 16], [4, 8, 30, 18], [-8, -18, 18, 10]]) { rr(g, px, py, pw, ph, 6); g.fill(); } // fresh tar patches
  }
  // potholes round about
  for (const [px, py, r] of [[-62 + 6, 12, 8], [66, -14, 9], [-44, -26, 6], [50, 22, 7]]) {
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(px, py, r + 2.4, (r + 2.4) * 0.6, 0, 0, 7); g.fill();
    g.fillStyle = '#2a2622'; g.beginPath(); g.ellipse(px, py, r, r * 0.58, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(150,190,215,.45)'; g.beginPath(); g.ellipse(px - 1, py + 1, r * 0.6, r * 0.28, 0, 0, 7); g.fill();
  }
  g.restore();
}
export function drawRoadworkProps(g, t, w, fade = 1) {
  const c = Math.cos(w.ang), sn = Math.sin(w.ang), at = (lx, ly) => [w.x + c * lx - sn * ly, w.y + sn * lx + c * ly];
  g.save(); g.globalAlpha = fade;
  const blink = Math.floor(t * 2.5) % 2;
  // barricades either side, a board by the road, cones leading in
  for (const lx of [-66, 66]) {
    const [bx, by] = at(lx, 0);
    g.save(); g.translate(bx, by); g.rotate(w.ang);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(2, 2, 7, 30, 0, 0, 7); g.fill();
    g.fillStyle = '#6a6a72'; g.fillRect(-2, -28, 3, 8); g.fillRect(-2, 20, 3, 8);
    for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? '#fafafa' : '#d92d20'; g.fillRect(-4, -30 + k * 10, 8, 10); }
    g.restore();
    g.fillStyle = blink ? '#ffb020' : '#8a5a10'; g.beginPath(); g.arc(bx, by - 16, 3.4, 0, 7); g.fill();
    if (blink) { g.fillStyle = 'rgba(255,176,32,.28)'; g.beginPath(); g.arc(bx, by - 16, 11, 0, 7); g.fill(); }
  }
  for (const [lx, ly] of [[-96, -20], [-96, 0], [-96, 20], [-126, -12], [-126, 12], [96, -20], [96, 0], [96, 20], [126, -12], [126, 12]]) {
    const [cx, cy] = at(lx, ly);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(cx + 1, cy + 1, 6, 2.4, 0, 0, 7); g.fill();
    g.fillStyle = '#f2641c'; g.beginPath(); g.moveTo(cx - 5, cy); g.lineTo(cx - 1.8, cy - 15); g.lineTo(cx + 1.8, cy - 15); g.lineTo(cx + 5, cy); g.closePath(); g.fill();
    g.fillStyle = '#fafafa'; g.fillRect(cx - 3.4, cy - 9, 6.8, 3);
  }
  { const [bx, by] = at(0, -58);
    g.fillStyle = '#6a4a2a'; g.fillRect(bx - 14, by - 4, 3, 18); g.fillRect(bx + 11, by - 4, 3, 18);
    g.fillStyle = '#f7c418'; rr(g, bx - 22, by - 24, 44, 24, 3); g.fill(); g.strokeStyle = '#1a1a1a'; g.lineWidth = 1.5; rr(g, bx - 22, by - 24, 44, 24, 3); g.stroke();
    g.fillStyle = '#1a1a1a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 9px ${FONT}`; g.fillText('PWD', bx, by - 17); g.font = `700 6.5px ${FONT}`; g.fillText('ROAD WORK', bx, by - 8); }
  // the worker: a vest, a yellow helmet and a shovel that goes up and down
  { const [wx, wy] = at(w.kind === 'dig' ? -4 : 10, 32), dig = Math.sin(t * 3.2);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(wx, wy + 2, 9, 3, 0, 0, 7); g.fill();
    g.fillStyle = '#3b3f4a'; g.fillRect(wx - 5, wy - 12, 4, 13); g.fillRect(wx + 1, wy - 12, 4, 13);
    g.fillStyle = '#f2641c'; rr(g, wx - 7, wy - 28, 14, 18, 4); g.fill(); g.fillStyle = '#e8e4a0'; g.fillRect(wx - 7, wy - 21, 14, 2.4);
    g.fillStyle = '#c68642'; g.beginPath(); g.arc(wx, wy - 33, 5.6, 0, 7); g.fill();
    g.fillStyle = '#f7c418'; g.beginPath(); g.arc(wx, wy - 35, 6, Math.PI, 0); g.fill(); g.fillRect(wx - 7.5, wy - 35, 15, 2);
    g.strokeStyle = '#6a4a2a'; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(wx + 6, wy - 22 + dig * 3); g.lineTo(wx + 15, wy - 2 - dig * 5); g.stroke();
    g.fillStyle = '#9aa0ab'; g.beginPath(); g.ellipse(wx + 16, wy - dig * 5, 4.4, 3, 0.4, 0, 7); g.fill(); }
  if (w.kind === 'dig') {
    const [jx, jy] = at(0, -88);
    g.save(); g.translate(jx, jy + 20); g.scale(0.72, 0.72); drawJcb(g, t); g.restore();
  } else {
    // steam off the fresh tar
    const [sx, sy] = at(-6, 0);
    for (let k = 0; k < 4; k++) { const q = (t * 0.5 + k / 4) % 1; g.fillStyle = `rgba(230,230,235,${0.28 * (1 - q)})`; g.beginPath(); g.arc(sx + Math.sin(k * 3 + t) * 8, sy - q * 30, 4 + q * 7, 0, 7); g.fill(); }
  }
  g.restore();
}

// A parish church seen from the front: whitewashed facade, central bell tower with a spire and cross, red tile roofs, arched door.
function drawChurch(g, z) {
  const { x, y, w, h } = z, cx = x + w / 2;
  softShadow(g, cx + 16, y + h + 4, w * 0.6, 20, 0.3);
  // steps and a low platform
  g.fillStyle = vgrad(g, y + h - 14, y + h, '#d9d4c6', '#a9a292'); rr(g, x - 6, y + h - 14, w + 12, 14, 4); g.fill();
  for (let k = 0; k < 2; k++) { g.fillStyle = vgrad(g, y + h + k * 5, y + h + k * 5 + 6, '#e1dccd', '#aaa493'); rr(g, cx - 34 - k * 8, y + h + k * 5, 68 + k * 16, 6, 2); g.fill(); }
  // nave walls with the two wings' sloping roofs
  const wy = y + 70;
  wallFill(g, x, wy, w, h - 84, '#f6f2e8', '#d8d0bc', 3);
  g.fillStyle = hgrad(g, x, x + w, 'rgba(255,255,255,.18)', 'rgba(0,0,0,.14)'); g.fillRect(x, wy, w, h - 84);
  for (const [a0, a1] of [[x - 10, cx - 36], [cx + 36, x + w + 10]]) {
    roofTiles(g, a0, a1, a0 + (a0 < cx ? 10 : 0), a1 - (a0 < cx ? 0 : 10), wy + 4, wy - 22, '#b3502f', 10, 13);
  }
  // arched windows with coloured glass
  for (const wx of [x + 26, x + w - 44]) {
    g.fillStyle = '#6b6252'; rr(g, wx - 2, wy + 16, 22, 44, [11, 11, 0, 0]); g.fill();
    g.fillStyle = vgrad(g, wy + 18, wy + 58, '#7fb6e6', '#d95b6c'); rr(g, wx, wy + 18, 18, 40, [9, 9, 0, 0]); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(wx + 9, wy + 18); g.lineTo(wx + 9, wy + 58); g.moveTo(wx, wy + 38); g.lineTo(wx + 18, wy + 38); g.stroke();
  }
  // the bell tower in the middle
  const tx = cx - 34, tw = 68, ty = y - 4;
  wallFill(g, tx, ty, tw, h - 6, '#faf6ec', '#d4cbb5', 3);
  g.fillStyle = hgrad(g, tx, tx + tw, 'rgba(255,255,255,.2)', 'rgba(0,0,0,.16)'); g.fillRect(tx, ty, tw, h - 6);
  g.fillStyle = '#e4dcc8'; g.fillRect(tx - 3, ty + 40, tw + 6, 5); g.fillRect(tx - 3, ty + 4, tw + 6, 5);
  // belfry arch with a bell
  g.fillStyle = '#2b2620'; rr(g, cx - 13, ty + 12, 26, 28, [13, 13, 0, 0]); g.fill();
  g.fillStyle = '#c99a3a'; g.beginPath(); g.moveTo(cx - 8, ty + 36); g.quadraticCurveTo(cx - 9, ty + 22, cx, ty + 20); g.quadraticCurveTo(cx + 9, ty + 22, cx + 8, ty + 36); g.closePath(); g.fill();
  // spire and cross
  g.fillStyle = vgrad(g, ty - 46, ty + 4, '#c25a36', '#8e3a22'); g.beginPath(); g.moveTo(tx - 6, ty + 4); g.lineTo(cx, ty - 50); g.lineTo(tx + tw + 6, ty + 4); g.closePath(); g.fill();
  g.fillStyle = 'rgba(0,0,0,.14)'; g.beginPath(); g.moveTo(cx, ty - 50); g.lineTo(tx + tw + 6, ty + 4); g.lineTo(cx, ty + 4); g.closePath(); g.fill();
  g.fillStyle = '#f2efe6'; g.fillRect(cx - 1.6, ty - 80, 3.2, 32); g.fillRect(cx - 9, ty - 70, 18, 3.2);
  // door and the round window above it
  g.fillStyle = '#4a3322'; rr(g, cx - 17, wy + 40, 34, h - 84 - 40 + 0, [17, 17, 0, 0]); g.fill();
  g.fillStyle = vgrad(g, wy + 44, y + h - 14, '#9a6b3e', '#6e4727'); rr(g, cx - 13, wy + 44, 26, h - 84 - 44, [13, 13, 0, 0]); g.fill();
  g.strokeStyle = '#3b2616'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(cx, wy + 44); g.lineTo(cx, y + h - 14); g.stroke();
  g.fillStyle = '#6b6252'; g.beginPath(); g.arc(cx, wy + 20, 12, 0, 7); g.fill();
  g.fillStyle = '#7fb6e6'; g.beginPath(); g.arc(cx, wy + 20, 9, 0, 7); g.fill();
  for (let k = 0; k < 4; k++) { g.fillStyle = ['#d95b6c', '#f2c14e', '#7fb6e6', '#8fd19e'][k]; g.beginPath(); g.moveTo(cx, wy + 20); g.arc(cx, wy + 20, 9, k * Math.PI / 2, (k + 1) * Math.PI / 2); g.fill(); }
  // a lantern each side of the door
  for (const lx of [cx - 30, cx + 30]) { g.fillStyle = '#3b3b44'; g.fillRect(lx - 1, wy + 36, 2, 10); g.fillStyle = '#ffd36b'; g.beginPath(); g.arc(lx, wy + 50, 3.4, 0, 7); g.fill(); }
}

// The churchyard: a low whitewashed wall with a gate toward the road, grass, a gravel path and the graves.
function drawGraveyard(g) {
  const { x, y, w, h } = GRAVEYARD, gx = x + w / 2;
  softShadow(g, x + w / 2 + 8, y + h + 6, w * 0.52, 10, 0.2);
  g.fillStyle = '#586b44'; rr(g, x - 4, y - 4, w + 8, h + 8, 8); g.fill();
  g.fillStyle = vgrad(g, y, y + h, '#6f8553', '#5b7045'); rr(g, x, y, w, h, 6); g.fill();
  for (let k = 0; k < 90; k++) { const q = hash01(k, 21), r = hash01(k, 22); g.fillStyle = r > 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.07)'; g.fillRect(x + 6 + q * (w - 12), y + 6 + r * (h - 12), 3, 2); }
  // gravel path from the gate
  g.fillStyle = '#b8ab8c'; g.fillRect(gx - 20, y + 30, 40, h - 30); g.fillStyle = 'rgba(255,255,255,.18)'; for (let k = 0; k < 24; k++) g.fillRect(gx - 18 + hash01(k, 23) * 36, y + 34 + hash01(k, 24) * (h - 40), 2, 2);
  // the graves
  for (const gr of GRAVES) {
    g.save(); g.translate(gr.x, gr.y); g.rotate(gr.lean);
    g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(2, 3, 11, 3.6, 0, 0, 7); g.fill();
    g.fillStyle = '#7d8a5c'; rr(g, -9, -1, 18, 9, 3); g.fill(); // the mound
    if (gr.kind === 0) { g.fillStyle = vgrad(g, -26, 0, '#efece2', '#b9b4a4'); g.fillRect(-2, -26, 4, 26); g.fillRect(-8, -20, 16, 4); }
    else if (gr.kind === 1) { g.fillStyle = vgrad(g, -22, 0, '#d7d3c6', '#a09b8b'); rr(g, -7, -22, 14, 22, [7, 7, 1, 1]); g.fill(); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-3, -15, 6, 1.4); g.fillRect(-3, -11, 6, 1.4); }
    else { g.fillStyle = vgrad(g, -8, 0, '#cfcabb', '#97927f'); rr(g, -11, -8, 22, 8, 2); g.fill(); g.fillStyle = '#efece2'; g.fillRect(-1, -14, 2, 6); g.fillRect(-4, -12, 8, 2); }
    g.restore();
  }
  // the wall, with the gate gap on the road side and pillars either side of it
  g.fillStyle = '#e9e3d2'; g.strokeStyle = '#a69f8a'; g.lineWidth = 1.4;
  for (const [rx, ry, rw, rh] of [[x - 4, y - 4, w + 8, 7], [x - 4, y - 4, 7, h + 8], [x + w - 3, y - 4, 7, h + 8], [x - 4, y + h - 3, gx - 30 - x + 4, 7], [gx + 30, y + h - 3, x + w - gx - 30 + 4, 7]]) { rr(g, rx, ry, rw, rh, 2); g.fill(); g.stroke(); }
  for (const px of [gx - 34, gx + 34]) { g.fillStyle = vgrad(g, y + h - 30, y + h + 4, '#f2eddd', '#bdb6a1'); rr(g, px - 6, y + h - 30, 12, 36, 2); g.fill(); g.fillStyle = '#c0b9a3'; rr(g, px - 8, y + h - 34, 16, 6, 2); g.fill(); }
}

// Football on the beach: a marked patch of sand with two goals.
function drawPitch(g) {
  const { x, y, w, h } = PITCH;
  g.fillStyle = 'rgba(150,120,70,.25)'; rr(g, x - 6, y - 6, w + 12, h + 12, 14); g.fill();
  g.fillStyle = vgrad(g, y, y + h, '#f3e5b8', '#e6d29c'); rr(g, x, y, w, h, 10); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3;
  g.strokeRect(x + 8, y + 8, w - 16, h - 16);
  g.beginPath(); g.moveTo(x + w / 2, y + 8); g.lineTo(x + w / 2, y + h - 8); g.stroke();
  g.beginPath(); g.arc(x + w / 2, y + h / 2, 26, 0, 7); g.stroke();
  for (const side of [0, 1]) {
    const gx = side ? x + w - 8 : x + 8, dir = side ? 1 : -1;
    g.strokeRect(side ? x + w - 46 : x + 8, y + h / 2 - 34, 38, 68);
    g.strokeStyle = '#f4f4f0'; g.lineWidth = 4; g.beginPath(); g.moveTo(gx, y + h / 2 - 22); g.lineTo(gx + dir * 14, y + h / 2 - 22); g.moveTo(gx, y + h / 2 + 22); g.lineTo(gx + dir * 14, y + h / 2 + 22); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1; for (let k = -20; k <= 20; k += 6) { g.beginPath(); g.moveTo(gx, y + h / 2 + k); g.lineTo(gx + dir * 14, y + h / 2 + k); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3;
  }
}

// ---- Mananchira Tank, the temple compound's neighbour and the old piers ------------

function drawTank(g, w, t, rng) {
  // manicured lawn with a ring path
  g.fillStyle = 'rgba(30,70,25,.25)'; rr(g, w.x - 60, w.y - 44, w.w + 124, w.h + 96, 44); g.fill();
  g.fillStyle = vgrad(g, w.y - 50, w.y + w.h + 50, '#72b552', '#58a043'); rr(g, w.x - 56, w.y - 48, w.w + 112, w.h + 100, 40); g.fill();
  g.save(); rr(g, w.x - 56, w.y - 48, w.w + 112, w.h + 100, 40); g.clip();
  g.fillStyle = 'rgba(255,255,255,.05)'; for (let xx = w.x - 56; xx < w.x + w.w + 56; xx += 28) g.fillRect(xx, w.y - 48, 14, w.h + 100);
  g.restore();
  g.strokeStyle = '#d9c391'; g.lineWidth = 16; rr(g, w.x - 34, w.y - 28, w.w + 68, w.h + 60, 36); g.stroke();
  g.strokeStyle = '#e8d6aa'; g.lineWidth = 10; rr(g, w.x - 34, w.y - 28, w.w + 68, w.h + 60, 36); g.stroke();
  // stone coping and steps
  g.fillStyle = vgrad(g, w.y - 14, w.y + w.h + 14, '#d8d3c6', '#a9a496'); rr(g, w.x - 14, w.y - 12, w.w + 28, w.h + 28, w.r + 10); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1.2; rr(g, w.x - 6, w.y - 5, w.w + 12, w.h + 14, w.r + 4); g.stroke();
  // water
  g.fillStyle = vgrad(g, w.y, w.y + w.h, '#4fb0b2', '#1f6f7a'); rr(g, w.x, w.y, w.w, w.h, w.r); g.fill();
  g.save(); rr(g, w.x, w.y, w.w, w.h, w.r); g.clip();
  g.strokeStyle = 'rgba(190,245,245,.3)'; g.lineWidth = 30; rr(g, w.x, w.y, w.w, w.h, w.r); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.1)'; g.beginPath(); g.moveTo(w.x + 12, w.y + 10); g.lineTo(w.x + 120, w.y + 10); g.lineTo(w.x + 12, w.y + 80); g.fill();
  g.restore();
  // fountain basin in the middle
  const fx = w.x + w.w / 2, fy = w.y + w.h / 2;
  g.fillStyle = 'rgba(0,30,40,.25)'; g.beginPath(); g.ellipse(fx + 3, fy + 4, 34, 17, 0, 0, 7); g.fill();
  g.fillStyle = vgrad(g, fy - 14, fy + 14, '#d8d3c6', '#8f8a7c'); g.beginPath(); g.ellipse(fx, fy, 30, 15, 0, 0, 7); g.fill();
  g.fillStyle = '#7cd0d4'; g.beginPath(); g.ellipse(fx, fy - 1, 22, 10, 0, 0, 7); g.fill();
  g.fillStyle = '#c8c3b4'; g.fillRect(fx - 3, fy - 16, 6, 16);
  // benches under the trees at the north and south edges
  for (const bx of [w.x + 70, w.x + w.w - 130]) for (const by of [w.y - 44, w.y + w.h + 30]) {
    g.fillStyle = 'rgba(0,0,0,.22)'; rr(g, bx + 4, by + 8, 60, 8, 3); g.fill();
    g.fillStyle = '#6a4422'; rr(g, bx, by, 60, 8, 3); g.fill(); g.fillStyle = '#8a5e32'; g.fillRect(bx, by, 60, 2);
    g.fillStyle = '#3b2814'; g.fillRect(bx + 4, by + 8, 4, 8); g.fillRect(bx + 52, by + 8, 4, 8);
  }
}

function drawMishkalPool(g, w) {
  g.fillStyle = vgrad(g, w.y - 10, w.y + w.h + 10, '#d8d3c6', '#a9a496'); rr(g, w.x - 12, w.y - 10, w.w + 24, w.h + 20, 8); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1; for (let k = 1; k < 6; k++) { g.beginPath(); g.moveTo(w.x - 12 + k * 30, w.y - 10); g.lineTo(w.x - 12 + k * 30, w.y); g.stroke(); }
  g.fillStyle = vgrad(g, w.y, w.y + w.h, '#3f9a9a', '#1b5b66'); rr(g, w.x, w.y, w.w, w.h, 4); g.fill();
  g.strokeStyle = 'rgba(190,245,245,.3)'; g.lineWidth = 12; rr(g, w.x, w.y, w.w, w.h, 4); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(w.x + 14, w.y + 30); g.quadraticCurveTo(w.x + 40, w.y + 24, w.x + 66, w.y + 30); g.stroke();
}

const OLD_PIERS = [{ x: 690, y: 1980, n: 9 }, { x: 700, y: 2150, n: 8 }];
function drawOldPier(g, p) {
  for (let k = 0; k < p.n; k++) for (const dy of [0, 46]) {
    const px = p.x + k * 34, py = p.y + dy;
    g.fillStyle = 'rgba(0,30,50,.25)'; g.beginPath(); g.ellipse(px + 4, py + 6, 12, 5, 0, 0, 7); g.fill();
    g.fillStyle = hgrad(g, px - 8, px + 8, '#8c8576', '#4e4a40'); g.fillRect(px - 8, py - 22, 16, 28);
    g.fillStyle = '#a9a291'; g.beginPath(); g.ellipse(px, py - 22, 8, 4, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(90,150,70,.5)'; g.fillRect(px - 8, py - 4, 16, 8);
  }
  g.fillStyle = '#6a4422';
  for (let k = 0; k < p.n - 1; k += 2) { g.save(); g.translate(p.x + k * 34 + 17, p.y + 23 - 20); g.rotate(0.1 * (k % 3 - 1)); g.fillRect(-4, -28, 8, 56); g.restore(); }
}

// SM Street gateway: two painted pillars with pennants strung between them.
function drawArch(g, a) {
  const top = (sy) => a.y + sy * 70 - 84;
  for (const sy of [-1, 1]) {
    const bx = a.x, by = a.y + sy * 70;
    softShadow(g, bx + 10, by + 6, 20, 6, 0.3);
    g.fillStyle = hgrad(g, bx - 11, bx + 11, '#f4e9c8', '#c4b28a'); rr(g, bx - 10, by - 80, 20, 82, 3); g.fill();
    g.fillStyle = '#b4472a'; g.fillRect(bx - 12, by - 86, 24, 8); g.fillRect(bx - 12, by - 6, 24, 6);
    g.fillStyle = '#f2c14e'; g.fillRect(bx - 12, by - 88, 24, 3);
    g.fillStyle = '#d9a840'; g.beginPath(); g.arc(bx, by - 96, 7, 0, 7); g.fill();
  }
  const y0 = top(-1), y1 = top(1);
  g.strokeStyle = '#6a4422'; g.lineWidth = 2; g.beginPath(); g.moveTo(a.x, y0); g.quadraticCurveTo(a.x, (y0 + y1) / 2 + 26, a.x, y1); g.stroke();
  const cols = ['#ef4444', '#facc15', '#22c55e', '#3b82f6', '#f97316'];
  for (let k = 1; k < 13; k++) {
    const q = k / 13, py = (1 - q) * (1 - q) * y0 + 2 * (1 - q) * q * ((y0 + y1) / 2 + 26) + q * q * y1;
    g.fillStyle = cols[k % 5]; g.beginPath(); g.moveTo(a.x - 6, py - 1); g.lineTo(a.x + 6, py - 1); g.lineTo(a.x, py + 12); g.closePath(); g.fill();
  }
}


// One rickshaw drawn the same for stands and for rides. Faces right, origin on the ground line.
export function rickshawBody(g, t, passenger) {
  const spin = t * 16;
  g.fillStyle = 'rgba(0,0,0,.24)'; g.beginPath(); g.ellipse(2, 19, 46, 7, 0, 0, 7); g.fill();
  for (const [wx, wr] of [[-24, 8], [27, 7]]) {
    g.fillStyle = '#16161a'; g.beginPath(); g.arc(wx, 12, wr, 0, 7); g.fill();
    g.fillStyle = '#8a8a92'; g.beginPath(); g.arc(wx, 12, wr - 3, 0, 7); g.fill();
    g.strokeStyle = '#4a4a52'; g.lineWidth = 1.5;
    for (let k = 0; k < 3; k++) { const a = spin + k * 1.047; g.beginPath(); g.moveTo(wx - Math.cos(a) * (wr - 3), 12 - Math.sin(a) * (wr - 3)); g.lineTo(wx + Math.cos(a) * (wr - 3), 12 + Math.sin(a) * (wr - 3)); g.stroke(); }
  }
  if (passenger) passenger();
  g.fillStyle = vgrad(g, -3, 14, '#ffd43b', '#e0a300'); rr(g, -36, -3, 66, 17, 6); g.fill();
  g.fillStyle = '#111827'; g.fillRect(-36, 8, 66, 3);
  g.fillStyle = vgrad(g, -12, 14, '#ffd43b', '#e0a300'); rr(g, 20, -12, 16, 26, 7); g.fill();
  g.fillStyle = '#fff7c2'; g.beginPath(); g.arc(35, 2, 3, 0, 7); g.fill();
  g.fillStyle = '#111827'; g.fillRect(-36, -26, 3, 24); g.fillRect(22, -26, 3, 24);
  g.fillStyle = vgrad(g, -42, -23, '#2c3748', '#111827');
  g.beginPath(); g.moveTo(-40, -26); g.quadraticCurveTo(-4, -44, 30, -26); g.lineTo(30, -23); g.lineTo(-40, -23); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.moveTo(-34, -29); g.quadraticCurveTo(-6, -40, 16, -32); g.lineTo(-34, -27); g.closePath(); g.fill();
  g.fillStyle = 'rgba(186,230,253,.55)'; rr(g, 24, -24, 7, 17, 2); g.fill();
}

// The rickshaw seen from above, rotated to the road's direction (ang), for roads that run up or down the screen.
export function rickshawTop(g, t, ang, withPassenger) {
  g.save(); g.rotate(ang || 0);
  g.fillStyle = 'rgba(0,0,0,.22)'; rr(g, -34, -15, 76, 36, 14); g.fill();
  g.fillStyle = '#14161c'; rr(g, -30, -21, 14, 6, 2); g.fill(); rr(g, -30, 15, 14, 6, 2); g.fill(); rr(g, 24, -3, 12, 6, 2); g.fill();
  g.fillStyle = vgrad(g, -18, 18, '#ffd43b', '#e0a300'); rr(g, -34, -18, 66, 36, [10, 14, 14, 10]); g.fill();
  g.fillStyle = vgrad(g, -16, 16, '#2c3748', '#111827'); rr(g, -30, -15, 44, 30, 8); g.fill();
  g.fillStyle = 'rgba(255,255,255,.14)'; rr(g, -28, -13, 30, 8, 4); g.fill();
  if (withPassenger) { g.fillStyle = '#e0ac85'; g.beginPath(); g.arc(-10, 0, 5.5, 0, 7); g.fill(); g.fillStyle = '#2a1b12'; g.beginPath(); g.arc(-10, 0, 5.5, Math.PI * 0.9, Math.PI * 2.1); g.fill(); }
  g.fillStyle = 'rgba(186,230,253,.6)'; rr(g, 16, -12, 10, 24, 3); g.fill();
  g.fillStyle = '#fff7c2'; g.beginPath(); g.arc(31, 0, 3, 0, 7); g.fill();
  g.restore();
}

// Auto-rickshaw stand: a parked rickshaw and a small sign.
function drawStand(g, z) {
  const cx = z.x + z.w / 2, cy = z.y + z.h / 2;
  g.save(); g.translate(cx, cy + 6); rickshawBody(g, 0, null); g.restore();
  g.fillStyle = '#111'; rr(g, cx - 26, cy + 38, 52, 18, 4); g.fill();
  g.fillStyle = '#fde68a'; g.font = `600 10px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Auto', cx, cy + 47);
}

// ---- nature ------------------------------------------------------------------

const TREE_SIZE = [0.92, 1, 1.1, 0.96];
const PALM_GREENS = ['#3f9a3a', '#4aa83f', '#358a3a', '#52a845'];
const MANGO_GREENS = ['#3d8a34', '#468f3a', '#357d30', '#4c9540'];

function treeBottom(g, t) {
  const r = mulberry(t.x * 31 + t.y), s = TREE_SIZE[t.v % 4];
  if (t.kind === 'palm') {
    const h = (62 + r() * 22) * s, lean = (r() - 0.5) * 30;
    softShadow(g, t.x + 26, t.y + 6, 42, 12, 0.3);
    g.lineCap = 'round';
    g.strokeStyle = '#5c3d1f'; g.lineWidth = 11; g.beginPath(); g.moveTo(t.x + 1, t.y); g.quadraticCurveTo(t.x + lean * 0.2 + 1, t.y - h * 0.5, t.x + lean + 1, t.y - h); g.stroke();
    g.strokeStyle = '#8a5f33'; g.lineWidth = 9; g.beginPath(); g.moveTo(t.x, t.y); g.quadraticCurveTo(t.x + lean * 0.2, t.y - h * 0.5, t.x + lean, t.y - h); g.stroke();
    g.strokeStyle = '#b08350'; g.lineWidth = 3; g.beginPath(); g.moveTo(t.x - 2, t.y); g.quadraticCurveTo(t.x + lean * 0.2 - 2, t.y - h * 0.5, t.x + lean - 2, t.y - h); g.stroke();
    g.strokeStyle = 'rgba(40,20,5,.35)'; g.lineWidth = 2;
    for (let k = 1; k < 9; k++) { const q = k / 9, px = t.x + lean * q * q, py = t.y - h * q; g.beginPath(); g.moveTo(px - 5, py + 1); g.lineTo(px + 5, py - 1); g.stroke(); }
  } else if (t.kind === 'banana') {
    softShadow(g, t.x + 24, t.y + 6, 38, 10, 0.26);
    g.fillStyle = hgrad(g, t.x - 6, t.x + 6, '#c4cf86', '#7f9a4c'); g.beginPath(); g.ellipse(t.x, t.y - 20, 6.5, 23, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(60,80,20,.3)'; g.lineWidth = 1; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(t.x - 6, t.y - 8 - k * 9); g.lineTo(t.x + 6, t.y - 6 - k * 9); g.stroke(); }
  } else {
    const th = 52 * s;
    softShadow(g, t.x + 30, t.y + 6, 50, 13, 0.3);
    g.fillStyle = hgrad(g, t.x - 8, t.x + 8, '#9b6c3c', '#5c3d1f'); g.beginPath(); g.moveTo(t.x - 9, t.y + 2); g.quadraticCurveTo(t.x - 5, t.y - th * 0.5, t.x - 6, t.y - th); g.lineTo(t.x + 6, t.y - th); g.quadraticCurveTo(t.x + 5, t.y - th * 0.5, t.x + 9, t.y + 2); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(30,15,5,.3)'; g.lineWidth = 1.2; for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(t.x - 2 + k * 2, t.y - 4); g.lineTo(t.x - 3 + k * 2, t.y - th + 8); g.stroke(); }
  }
}

function frond(g, cx, cy, a, len, col) {
  const ex = cx + Math.cos(a) * len, ey = cy + Math.sin(a) * len * 0.62 + 12;
  const qx = cx + Math.cos(a) * len * 0.5, qy = cy + Math.sin(a) * len * 0.3 - 14;
  g.lineCap = 'round';
  g.strokeStyle = shade(col, -0.18); g.lineWidth = 9; g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(qx, qy, ex, ey); g.stroke();
  g.strokeStyle = col; g.lineWidth = 6; g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(qx, qy, ex, ey); g.stroke();
  g.strokeStyle = shade(col, 0.2); g.lineWidth = 1.6; g.beginPath(); g.moveTo(cx, cy - 1); g.quadraticCurveTo(qx, qy - 1, ex, ey - 1); g.stroke();
  // leaflets
  g.strokeStyle = shade(col, -0.1); g.lineWidth = 1.6;
  for (let k = 1; k < 9; k++) {
    const q = k / 9, px = (1 - q) * (1 - q) * cx + 2 * (1 - q) * q * qx + q * q * ex, py = (1 - q) * (1 - q) * cy + 2 * (1 - q) * q * qy + q * q * ey;
    const nx = -(ey - cy), ny = ex - cx, nl = Math.hypot(nx, ny) || 1, ll = 7 * (1 - q * 0.5);
    g.beginPath(); g.moveTo(px, py); g.lineTo(px + (nx / nl) * ll, py + (ny / nl) * ll + 3); g.moveTo(px, py); g.lineTo(px - (nx / nl) * ll, py - (ny / nl) * ll + 3); g.stroke();
  }
}

function treeTop(g, t) {
  const r = mulberry(t.x * 31 + t.y), s = TREE_SIZE[t.v % 4];
  if (t.kind === 'palm') {
    const h = (62 + r() * 22) * s, lean = (r() - 0.5) * 30, seed = r();
    const cx = t.x + lean, cy = t.y - h, col = PALM_GREENS[t.v % 4];
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2 + seed * 3, len = (42 + ((k * 7 + seed * 10) % 12)) * s;
      frond(g, cx, cy, a, len, k % 2 ? shade(col, -0.06) : col);
    }
    blob(g, cx, cy + 2, 6, '#4a3118', 0.15, -0.2);
    for (let k = 0; k < 3; k++) blob(g, cx - 5 + k * 5, cy + 7, 4.4, '#6d4a1f', 0.25, -0.2);
  } else if (t.kind === 'banana') {
    const bx = t.x, by = t.y - 38;
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI / 2 + (k - 2.5) * 0.62, len = 48 + (k % 2) * 8;
      g.save(); g.translate(bx, by); g.rotate(a);
      const lg = g.createLinearGradient(0, -10, 0, 10); lg.addColorStop(0, '#6fc255'); lg.addColorStop(1, '#3f8f3a');
      g.fillStyle = lg; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(len * 0.3, -13, len * 0.8, -12, len, 0); g.bezierCurveTo(len * 0.8, 12, len * 0.3, 13, 0, 0); g.fill();
      g.strokeStyle = 'rgba(25,70,25,.45)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(len * 0.96, 0); g.stroke();
      g.strokeStyle = 'rgba(25,70,25,.22)'; g.lineWidth = 1;
      for (let q = 0.2; q < 0.9; q += 0.14) { g.beginPath(); g.moveTo(len * q, 0); g.lineTo(len * (q + 0.1), -9); g.moveTo(len * q, 0); g.lineTo(len * (q + 0.1), 9); g.stroke(); }
      g.restore();
    }
    g.strokeStyle = '#e8c83a'; g.lineWidth = 4; g.lineCap = 'round';
    for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(bx + 7, by + 12 + k * 3, 7, Math.PI * 0.15, Math.PI * 0.85); g.stroke(); }
    blob(g, bx + 12, by + 28, 5, '#7a2f6a', 0.2, -0.2);
  } else {
    const cy = t.y - 66 * s, col = MANGO_GREENS[t.v % 4];
    const spots = [[-26, 10, 27], [26, 10, 27], [0, -12, 32], [-30, -8, 22], [30, -8, 22], [0, 12, 26]];
    for (const [dx, dy, rad] of spots) blob(g, t.x + dx * s, cy + dy * s + 5, rad * s, shade(col, -0.16), 0, -0.1);
    for (const [dx, dy, rad] of spots) blob(g, t.x + dx * s, cy + dy * s, rad * s, col, 0.12, -0.18);
    for (const [dx, dy, rad] of [[-10, -16, 18], [14, -8, 15], [-22, 2, 12]]) blob(g, t.x + dx * s, cy + dy * s, rad * s, shade(col, 0.1), 0.2, -0.05);
    g.lineWidth = 1.6; g.lineCap = 'round';
    for (let k = 0; k < 46; k++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * 42 * s, px = t.x + Math.cos(a) * d, py = cy + 4 + Math.sin(a) * d * 0.7;
      g.strokeStyle = r() < 0.5 ? 'rgba(20,60,20,.4)' : 'rgba(190,235,130,.35)';
      g.beginPath(); g.moveTo(px, py); g.lineTo(px + 3, py - 3); g.stroke();
    }
    for (let k = 0; k < 4; k++) { const fx = t.x - 22 * s + k * 15 * s, fy = cy + 8 + ((k * 7) % 14); blob(g, fx, fy, 4.2, k % 2 ? '#f59e0b' : '#e8b030', 0.25, -0.15); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(fx - 1.4, fy - 1.4, 1, 0, 7); g.fill(); }
  }
}

// ---- ground details -----------------------------------------------------------

function drawPaddy(g, p, i) {
  g.fillStyle = 'rgba(40,25,10,.25)'; rr(g, p.x - 5, p.y - 3, p.w + 16, p.h + 16, 12); g.fill();
  g.fillStyle = vgrad(g, p.y - 8, p.y + p.h + 8, '#9a7a46', '#6f5530'); rr(g, p.x - 9, p.y - 9, p.w + 18, p.h + 18, 12); g.fill();
  g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(p.x - 4, p.y - 9, p.w + 8, 2);
  const ripe = i % 4 === 3;
  g.fillStyle = vgrad(g, p.y, p.y + p.h, '#5fae8c', '#357a64'); rr(g, p.x, p.y, p.w, p.h, 6); g.fill();
  const r = mulberry(i * 977 + 5), base = ripe ? '#d6bd54' : i % 3 === 0 ? '#86c04a' : '#5fae3e';
  for (let row = 0; row < 9; row++) {
    const yy = p.y + 12 + row * ((p.h - 20) / 8);
    for (let xx = p.x + 7; xx < p.x + p.w - 5; xx += 6.5) {
      const hh = 8 + r() * 4;
      g.strokeStyle = r() < 0.5 ? shade(base, -0.12) : shade(base, 0.12); g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx - 1.5, yy - hh); g.moveTo(xx, yy); g.lineTo(xx + 1.5, yy - hh + 1); g.stroke();
    }
  }
  g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(p.x + 4, p.y + 4); g.lineTo(p.x + 40, p.y + 4); g.lineTo(p.x + 4, p.y + 28); g.fill();
}

function drawStallRow(g, s) {
  const colors = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#14b8a6'];
  const c = colors[s.i % colors.length], kind = s.i % 4;
  softShadow(g, s.x + s.w / 2 + 10, s.y + s.h + 4, s.w * 0.7, 10, 0.28);
  g.fillStyle = vgrad(g, s.y + 22, s.y + s.h, '#9a6a36', '#6a4420'); rr(g, s.x, s.y + 22, s.w, s.h - 22, 4); g.fill();
  const n = 5, aw = (s.w + 10) / n;
  for (let i = 0; i < n; i++) {
    g.fillStyle = i % 2 ? '#ffffff' : c; const sx = s.x - 5 + i * aw;
    g.beginPath(); g.moveTo(sx, s.y); g.lineTo(sx + aw, s.y); g.lineTo(sx + aw, s.y + 22); g.quadraticCurveTo(sx + aw / 2, s.y + 30, sx, s.y + 22); g.closePath(); g.fill();
  }
  g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(s.x - 5, s.y, s.w + 10, 3);
  g.fillStyle = 'rgba(15,15,20,.82)'; rr(g, s.x + 14, s.y + 5, s.w - 28, 13, 4); g.fill();
  g.fillStyle = '#fef3c7'; g.font = `600 8px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(STALL_NAMES[s.i % STALL_NAMES.length], s.x + s.w / 2, s.y + 12);
  for (let i = 0; i < 5; i++) {
    const gx = s.x + 12 + i * 20, gy = s.y + 40;
    if (kind === 0) blob(g, gx, gy, 7, ['#ef4444', '#f59e0b', '#84cc16'][i % 3], 0.25, -0.2);
    else if (kind === 1) { g.fillStyle = vgrad(g, gy - 8, gy + 8, shade(c, 0.12), shade(c, -0.2)); rr(g, gx - 8, gy - 8, 16, 16, 2); g.fill(); }
    else if (kind === 2) { g.fillStyle = hgrad(g, gx - 7, gx + 7, '#d9895a', '#a4562c'); g.beginPath(); g.moveTo(gx - 6, gy - 7); g.lineTo(gx + 6, gy - 7); g.lineTo(gx + 8, gy + 4); g.lineTo(gx - 8, gy + 4); g.closePath(); g.fill(); }
    else { for (let k = 0; k < 3; k++) blob(g, gx - 4 + k * 4, gy - 3, 4, ['#f472b6', '#fde047', '#fb923c'][k], 0.2, -0.15); g.fillStyle = '#3f9a3a'; g.fillRect(gx - 1, gy, 2, 7); }
  }
}

function drawBoat(g, b) {
  g.save(); g.translate(b.x, b.y); g.rotate(b.a);
  softShadow(g, 8, 14, 78, 10, 0.28);
  g.fillStyle = vgrad(g, -8, 14, '#9a5a2c', '#5c3418'); g.beginPath(); g.moveTo(-72, -4); g.quadraticCurveTo(0, 24, 72, -4); g.quadraticCurveTo(0, 8, -72, -4); g.fill();
  g.fillStyle = '#1d4ed8'; g.fillRect(-62, -6, 124, 4); g.fillStyle = '#f8fafc'; g.fillRect(-62, -2, 124, 2);
  g.strokeStyle = '#4b3219'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -4); g.lineTo(0, -48); g.stroke();
  g.fillStyle = vgrad(g, -46, -10, '#ffffff', '#d6dde8'); g.beginPath(); g.moveTo(2, -46); g.quadraticCurveTo(30, -26, 40, -10); g.lineTo(2, -10); g.closePath(); g.fill();
  g.restore();
}

function drawSign(g, s) {
  softShadow(g, s.x + 8, s.y + 6, 18, 5, 0.3);
  g.fillStyle = '#4b3219'; g.fillRect(s.x - 3, s.y - 56, 6, 60);
  g.font = `600 11px ${FONT}`;
  const w = Math.max(...s.lines.map((l) => g.measureText(l).width)) + 18, hh = s.lines.length * 15 + 10;
  g.fillStyle = 'rgba(0,0,0,.25)'; rr(g, s.x - w / 2 + 2, s.y - 76, w, hh, 5); g.fill();
  g.fillStyle = vgrad(g, s.y - 78, s.y - 78 + hh, '#9a6a3a', '#6f4722'); rr(g, s.x - w / 2, s.y - 78, w, hh, 5); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1; rr(g, s.x - w / 2 + 0.5, s.y - 77.5, w - 1, hh - 1, 5); g.stroke();
  g.fillStyle = '#fef3c7'; g.textAlign = 'center'; g.textBaseline = 'middle';
  s.lines.forEach((l, i) => g.fillText(l, s.x, s.y - 66 + i * 15));
}

function drawViewpoint(g) {
  const { x, y, r } = VIEWPOINT;
  softShadow(g, x + 12, y + 14, r + 20, r * 0.6, 0.28);
  g.fillStyle = '#a89468'; g.beginPath(); g.arc(x, y, r + 8, 0, 7); g.fill();
  const gr = g.createRadialGradient(x - 30, y - 30, 10, x, y, r); gr.addColorStop(0, '#e8d9a8'); gr.addColorStop(1, '#c8b680');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.strokeStyle = '#6f5c36'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(x, y, r - 4, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
  g.strokeStyle = '#8a7648'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r - 4, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
  g.fillStyle = '#6a4a28'; rr(g, x - 40, y + 14, 80, 9, 2); g.fill(); g.fillStyle = '#4b3219'; g.fillRect(x - 34, y + 23, 6, 14); g.fillRect(x + 28, y + 23, 6, 14);
  // telescope
  g.fillStyle = '#3b4252'; g.fillRect(x - 3, y - 24, 6, 22); g.save(); g.translate(x, y - 26); g.rotate(-0.5); g.fillStyle = '#2a3140'; rr(g, -4, -22, 8, 26, 3); g.fill(); g.fillStyle = '#9fb4c8'; g.fillRect(-4, -22, 8, 3); g.restore();
  g.fillStyle = '#fef3c7'; g.font = `600 13px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Viewpoint', x, y - 56);
}

// ---- scattered props: bushes, rocks, flower patches, reeds, lamps, lily pads ---------

let DECOR = null;
function getDecor() {
  if (DECOR) return DECOR;
  const rng = mulberry(555);
  const out = { bushes: [], rocks: [], flowers: [], reeds: [], lamps: [], pads: [], shells: [], parasols: [] };
  const roadD = (x, y) => { let m = 1e9; for (const sg of PATHS) m = Math.min(m, distSeg(x, y, sg)); return m; };
  for (let i = 0; i < 16000 && (out.bushes.length < 170 || out.rocks.length < 90 || out.flowers.length < 110); i++) {
    const x = 70 + rng() * (WORLD.w - 140), y = 90 + rng() * (WORLD.h - 180), pick = rng(), v = Math.floor(rng() * 4), sz = 0.8 + rng() * 0.6;
    if (blocked(x, y, 26)) continue;
    if (inRect(x, y, PITCH, 40)) continue;
    if (roadD(x, y) < 60) continue;
    if (PADDY.some((p) => inRect(x, y, p, 24))) continue;
    if (waterDist(x, y) < 44) continue;
    if (BRIDGES.some((b) => inRect(x, y, b, 40))) continue;
    if (Math.hypot(x - SPAWN.x, y - SPAWN.y) < PLAZA_R + 50) continue;
    if (Math.hypot(x - VIEWPOINT.x, y - VIEWPOINT.y) < VIEWPOINT.r + 40) continue;
    if (STALLS.some((s) => inRect(x, y, s, 50)) || SIGNS.some((s) => Math.abs(s.x - x) < 90 && y > s.y - 110 && y < s.y + 50)) continue;
    if (WATER.some((w) => inRect(x, y, w, 110))) continue;
    const high = elevation(x, y) > 0.5;
    if (onSand(x, y)) { if (pick < 0.55 && out.rocks.length < 90) out.rocks.push({ x, y, v, s: sz }); else if (out.shells.length < 60) out.shells.push({ x, y, v }); continue; }
    if (high) { if (out.rocks.length < 90 && pick < 0.7) out.rocks.push({ x, y, v, s: sz * 1.3 }); continue; }
    if (pick < 0.4 && out.bushes.length < 170) out.bushes.push({ x, y, v, s: sz });
    else if (pick < 0.6 && out.rocks.length < 90) out.rocks.push({ x, y, v, s: sz });
    else if (out.flowers.length < 110) out.flowers.push({ x, y, v });
  }
  // reeds and lily pads along the rivers
  for (const rv of RIVERS) {
    for (let i = 1; i < rv.pts.length; i++) {
      const [x1, y1] = rv.pts[i - 1], [x2, y2] = rv.pts[i], len = Math.hypot(x2 - x1, y2 - y1);
      const ux = (x2 - x1) / len, uy = (y2 - y1) / len;
      for (let d = 30; d < len; d += 90) {
        for (const side of [-1, 1]) {
          const off = riverWidth(rv, x1 + ux * d) / 2 + 8 + rng() * 10, x = x1 + ux * d - uy * off * side, y = y1 + uy * d + ux * off * side;
          if (BRIDGES.some((b) => inRect(x, y, b, 60)) || roadD(x, y) < 50 || blocked(x, y, 6)) continue;
          if (rng() < 0.55) out.reeds.push({ x, y, v: Math.floor(rng() * 3) });
        }
        if (rv.id !== 'korapuzha' && rng() < 0.5) {
          const cx = x1 + ux * d, cy = y1 + uy * d, off = (rng() - 0.5) * riverWidth(rv, cx) * 0.5;
          const px = cx - uy * off, py = cy + ux * off;
          if (!BRIDGES.some((b) => inRect(px, py, b, 70))) out.pads.push({ x: px, y: py, flower: rng() < 0.35, v: Math.floor(rng() * 4) });
        }
      }
    }
  }
  // mangroves along both banks where each river opens into the sea
  out.mangroves = [];
  for (const rv of RIVERS) {
    const sm = riverSamples(rv);
    for (let k = 1; k < sm.length; k++) {
      const [x, y, w] = sm[k], [px, py] = sm[k - 1];
      if (x > 1500 || k % 3) continue;
      const dx = x - px, dy = y - py, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
      for (const side of [-1, 1]) {
        const off = w / 2 + 16 + rng() * 26, mx = x + nx * off * side, my = y + ny * off * side;
        if (BRIDGES.some((b) => inRect(mx, my, b, 80)) || roadD(mx, my) < 60 || coastX(my) > mx - 30) continue;
        if (rng() < 0.8) out.mangroves.push({ x: mx, y: my, v: Math.floor(rng() * 3) });
      }
    }
  }
  // lamp posts along the long roads
  for (const sg of PATHS) {
    const len = Math.hypot(sg[2] - sg[0], sg[3] - sg[1]);
    if (len < 700) continue;
    const ux = (sg[2] - sg[0]) / len, uy = (sg[3] - sg[1]) / len;
    for (let d = 300, side = 1; d < len - 200; d += 720, side *= -1) {
      const x = sg[0] + ux * d - uy * 54 * side, y = sg[1] + uy * d + ux * 54 * side;
      if (blocked(x, y, 10) || waterDist(x, y) < 20 || BRIDGES.some((b) => inRect(x, y, b, 20)) || Math.hypot(x - SPAWN.x, y - SPAWN.y) < PLAZA_R + 40) continue;
      // keep lamps off the buildings, stalls, stands, shelters and direction boards (the blueprint test checks this)
      if (inRect(x, y, TEMPLE_GROUND, 50) || ZONES.some((z) => inRect(x, y, z, 60)) || STALLS.some((st) => inRect(x, y, st, 50)) || SIGNS.some((sg) => Math.abs(sg.x - x) < 100 && y > sg.y - 100 && y < sg.y + 80) || ARCHES.some((a) => Math.hypot(a.x - x, a.y - y) < 110)) continue;
      out.lamps.push({ x, y });
    }
  }
  for (const [x, y] of [[1150, 1930], [1190, 2060], [1130, 2300], [1210, 2400]]) if (onSand(x, y) && !inRect(x, y, PITCH, 70)) out.parasols.push({ x, y });
  DECOR = out;
  return out;
}

function drawBush(g, b) {
  const s = b.s, cols = ['#3f8a36', '#4a9a3c', '#377a30', '#52a044'];
  softShadow(g, b.x + 12 * s, b.y + 6 * s, 28 * s, 8 * s, 0.26);
  const c = cols[b.v];
  for (const [dx, dy, r] of [[-10, 2, 11], [10, 3, 10], [0, -4, 13]]) blob(g, b.x + dx * s, b.y + dy * s, r * s, shade(c, -0.1), 0.05, -0.15);
  for (const [dx, dy, r] of [[-9, 0, 10], [9, 1, 9], [0, -6, 12]]) blob(g, b.x + dx * s, b.y + dy * s - 2, r * s, c, 0.16, -0.12);
  if (b.v % 2) for (let k = 0; k < 5; k++) blob(g, b.x - 10 * s + k * 5 * s, b.y - 6 * s + (k % 2) * 6 * s, 2.6, ['#f472b6', '#fde047'][k % 2], 0.2, -0.1);
}

function drawRock(g, r) {
  const s = r.s, cols = ['#8d949c', '#9a9288', '#7f8790', '#a39a8c'];
  softShadow(g, r.x + 10 * s, r.y + 6 * s, 24 * s, 7 * s, 0.3);
  const c = cols[r.v];
  g.fillStyle = vgrad(g, r.y - 14 * s, r.y + 8 * s, shade(c, 0.16), shade(c, -0.22));
  g.beginPath(); g.moveTo(r.x - 15 * s, r.y + 5 * s); g.quadraticCurveTo(r.x - 16 * s, r.y - 9 * s, r.x - 4 * s, r.y - 12 * s); g.quadraticCurveTo(r.x + 10 * s, r.y - 14 * s, r.x + 15 * s, r.y - 2 * s); g.quadraticCurveTo(r.x + 16 * s, r.y + 6 * s, r.x + 8 * s, r.y + 7 * s); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.ellipse(r.x - 5 * s, r.y - 7 * s, 6 * s, 3 * s, -0.4, 0, 7); g.fill();
  if (r.v === 1) { g.fillStyle = 'rgba(80,140,60,.55)'; g.beginPath(); g.ellipse(r.x + 4 * s, r.y - 9 * s, 7 * s, 3 * s, 0.2, 0, 7); g.fill(); }
}

function drawFlowers(g, f) {
  const cols = [['#f472b6', '#fb7185'], ['#fde047', '#fbbf24'], ['#ffffff', '#e5e7eb'], ['#c084fc', '#a855f7']][f.v];
  const r = mulberry(f.x * 13 + f.y);
  for (let k = 0; k < 9; k++) {
    const x = f.x + (r() - 0.5) * 34, y = f.y + (r() - 0.5) * 20;
    g.strokeStyle = '#3f8a2e'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y + 6); g.lineTo(x, y); g.stroke();
    g.fillStyle = cols[k % 2]; for (let p = 0; p < 5; p++) { g.beginPath(); g.arc(x + Math.cos(p * 1.256) * 2.6, y + Math.sin(p * 1.256) * 2.6, 1.9, 0, 7); g.fill(); }
    g.fillStyle = '#f59e0b'; g.beginPath(); g.arc(x, y, 1.4, 0, 7); g.fill();
  }
}

function drawReeds(g, r) {
  const rr_ = mulberry(r.x * 7 + r.y);
  for (let k = 0; k < 6; k++) {
    const x = r.x + (k - 3) * 4 + rr_() * 3, h = 26 + rr_() * 20;
    g.strokeStyle = k % 2 ? '#5a8a3a' : '#6f9e44'; g.lineWidth = 2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, r.y); g.quadraticCurveTo(x + (rr_() - 0.5) * 8, r.y - h * 0.6, x + (rr_() - 0.5) * 10, r.y - h); g.stroke();
    if (r.v === 0 && k % 3 === 0) { g.fillStyle = '#6b4a28'; rr(g, x - 1.8, r.y - h - 7, 3.6, 9, 2); g.fill(); }
  }
}

function drawLilyPad(g, p) {
  g.fillStyle = 'rgba(10,50,60,.25)'; g.beginPath(); g.ellipse(p.x + 2, p.y + 3, 15, 6, 0, 0, 7); g.fill();
  g.fillStyle = vgrad(g, p.y - 6, p.y + 6, '#5fbf62', '#2f8a46');
  g.beginPath(); g.moveTo(p.x, p.y); g.arc(p.x, p.y, 13, 0.35, Math.PI * 2 - 0.1 + p.v * 0.4); g.closePath(); g.save(); g.translate(p.x, p.y); g.scale(1, 0.46); g.translate(-p.x, -p.y); g.fill(); g.restore();
  if (p.flower) { for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? '#f9a8d4' : '#fbcfe8'; g.beginPath(); g.ellipse(p.x + Math.cos(k) * 3.4, p.y - 2 + Math.sin(k) * 2, 2.8, 1.8, k, 0, 7); g.fill(); } g.fillStyle = '#fde047'; g.beginPath(); g.arc(p.x, p.y - 2, 1.6, 0, 7); g.fill(); }
}

function drawParasol(g, p) {
  softShadow(g, p.x + 16, p.y + 10, 38, 11, 0.24);
  g.fillStyle = '#e8e0cf'; g.fillRect(p.x - 2, p.y - 46, 4, 52);
  const cols = ['#ef4444', '#ffffff'];
  for (let k = 0; k < 6; k++) {
    g.fillStyle = cols[k % 2]; g.beginPath(); g.moveTo(p.x, p.y - 50);
    g.quadraticCurveTo(p.x - 34 + k * 11.5, p.y - 66 + Math.abs(k - 2.5) * 5, p.x - 34 + (k + 1) * 11.5, p.y - 40); g.closePath(); g.fill();
  }
  g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(p.x - 34, p.y - 41, 68, 3);
  // towel
  g.fillStyle = '#3b82f6'; rr(g, p.x + 16, p.y + 2, 34, 18, 2); g.fill(); g.fillStyle = '#fff'; g.fillRect(p.x + 16, p.y + 8, 34, 3);
}

function drawShell(g, s) {
  g.fillStyle = ['#f5d6c4', '#fbe7d6', '#f0c8b0', '#fff2e4'][s.v];
  g.beginPath(); g.ellipse(s.x, s.y, 4, 3, s.v, 0, 7); g.fill();
  g.strokeStyle = 'rgba(160,100,70,.4)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(s.x - 3, s.y); g.lineTo(s.x + 3, s.y); g.stroke();
}

function drawLampBase(g, l) { softShadow(g, l.x + 10, l.y + 4, 16, 5, 0.26); g.fillStyle = '#3a4150'; g.beginPath(); g.ellipse(l.x, l.y, 6, 3, 0, 0, 7); g.fill(); g.fillStyle = '#2a303c'; g.fillRect(l.x - 2, l.y - 52, 4, 52); }
function drawLampHead(g, l) {
  const gr = g.createRadialGradient(l.x, l.y - 58, 2, l.x, l.y - 58, 26); gr.addColorStop(0, 'rgba(255,214,120,.38)'); gr.addColorStop(1, 'rgba(255,214,120,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(l.x, l.y - 58, 26, 0, 7); g.fill();
  g.fillStyle = '#2a303c'; g.beginPath(); g.moveTo(l.x - 8, l.y - 62); g.lineTo(l.x + 8, l.y - 62); g.lineTo(l.x + 4, l.y - 68); g.lineTo(l.x - 4, l.y - 68); g.closePath(); g.fill();
  g.fillStyle = vgrad(g, l.y - 62, l.y - 50, '#fff2b8', '#ffc85a'); rr(g, l.x - 6, l.y - 62, 12, 12, 3); g.fill();
  g.fillStyle = '#2a303c'; g.fillRect(l.x - 7, l.y - 50, 14, 3);
}

// ---- tile painting -----------------------------------------------------------

function grass(g, t, rng) {
  // Everything here is computed from world coordinates, so tile edges never show.
  g.fillStyle = '#6a9b55';
  g.fillRect(t.x0, t.y0, T, T);
  const CS = 600;
  for (let cx = Math.floor((t.x0 - 400) / CS); cx <= Math.floor((t.x1 + 400) / CS); cx++) {
    for (let cy = Math.floor((t.y0 - 400) / CS); cy <= Math.floor((t.y1 + 400) / CS); cy++) {
      const r = mulberry((cx * 73856093) ^ (cy * 19349663) ^ 911);
      const x = cx * CS + r() * CS, y = cy * CS + r() * CS, rad = 240 + r() * 220, light = r() < 0.5;
      const bg = g.createRadialGradient(x, y, 0, x, y, rad);
      bg.addColorStop(0, light ? 'rgba(170,215,110,.08)' : 'rgba(30,80,30,.08)');
      bg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = bg; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }
  const vg = g.createRadialGradient(SPAWN.x, SPAWN.y, 900, SPAWN.x, SPAWN.y, 3800);
  vg.addColorStop(0, 'rgba(20,60,15,0)'); vg.addColorStop(1, 'rgba(20,60,15,.18)');
  g.fillStyle = vg; g.fillRect(t.x0, t.y0, T, T);
  for (let i = 0; i < 300; i++) {
    const x = t.x0 + rng() * T, y = t.y0 + rng() * T;
    g.strokeStyle = rng() < 0.5 ? 'rgba(40,90,30,.2)' : 'rgba(160,210,110,.18)';
    g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rng() - 0.5) * 3, y - 4 - rng() * 4); g.stroke();
  }
  // grass tufts
  for (let i = 0; i < 10; i++) {
    const x = t.x0 + rng() * T, y = t.y0 + rng() * T;
    g.strokeStyle = 'rgba(30,80,25,.28)'; g.lineWidth = 1.6;
    for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(x + k * 3, y); g.lineTo(x + k * 5, y - 7 - rng() * 3); g.stroke(); }
  }
  const flowers = ['#fde047', '#f472b6', '#fff', '#fb923c'];
  for (let i = 0; i < 8; i++) {
    g.fillStyle = flowers[Math.floor(rng() * 4)];
    g.beginPath(); g.arc(t.x0 + rng() * T, t.y0 + rng() * T, 1.8 + rng() * 1.4, 0, 7); g.fill();
  }
}

// ---- terrain painting -------------------------------------------------------

const coastDraw = (y) => coastX(y) + 8 * Math.sin(y / 70) + 5 * Math.sin(y / 23);
const sandDraw = (y) => coastDraw(y) + sandWidth(y) + 10 * Math.sin(y / 53 + 1) + 6 * Math.sin(y / 19);

function bandPoints(t, f) {
  const pts = [];
  for (let y = t.y0 - 80; y <= t.y1 + 80; y += 40) pts.push([f(y), y]);
  return pts;
}

// Contours, hillshade and colour for the foothills and the Western Ghats.
function paintElevation(g, t, rng) {
  if (t.x1 < 3500) return;
  const N = 128, S = T / N;
  const el = new Float32Array((N + 2) * (N + 2));
  let top = 0;
  for (let j = -1; j <= N; j++) for (let i = -1; i <= N; i++) { const e = elevation(t.x0 + i * S + S / 2, t.y0 + j * S + S / 2); el[(j + 1) * (N + 2) + i + 1] = e; if (e > top) top = e; }
  if (top < 0.04) return;
  const c = document.createElement('canvas'); c.width = c.height = N;
  const cg = c.getContext('2d'), img = cg.createImageData(N, N), d = img.data;
  const L = [-0.55, -0.6, 0.58], ll = Math.hypot(...L), lz = L[2] / ll;
  const sm = (a, b, v) => { const q = Math.max(0, Math.min(1, (v - a) / (b - a))); return q * q * (3 - 2 * q); };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const at = (a, b) => el[(j + 1 + b) * (N + 2) + i + 1 + a];
    const e = at(0, 0), gx = at(1, 0) - at(-1, 0), gy = at(0, 1) - at(0, -1);
    const nx = -gx * 90, ny = -gy * 90, nl = Math.hypot(nx, ny, 1);
    const lam = (nx * L[0] + ny * L[1] + L[2]) / (nl * ll) - lz;
    let r = 0, gg = 0, b = 0, a = 0;
    const blend = (cr, cg2, cb, ca) => { const na = ca + a * (1 - ca); if (na <= 0) return; r = (cr * ca + r * a * (1 - ca)) / na; gg = (cg2 * ca + gg * a * (1 - ca)) / na; b = (cb * ca + b * a * (1 - ca)) / na; a = na; };
    blend(20, 62, 30, sm(0.08, 0.6, e) * 0.45);
    blend(122, 114, 98, sm(0.55, 0.9, e) * 0.62);
    blend(226, 232, 236, sm(0.8, 1, e) * 0.3);
    if (lam < 0) blend(18, 34, 36, Math.min(0.4, -lam * 4)); else blend(255, 246, 214, Math.min(0.34, lam * 3.5));
    const cn = Math.floor(e / 0.05);
    if (cn !== Math.floor(at(1, 0) / 0.05) || cn !== Math.floor(at(0, 1) / 0.05)) blend(36, 48, 28, e > 0.5 ? 0.3 : 0.22);
    const o = (j * N + i) * 4;
    d[o] = r; d[o + 1] = gg; d[o + 2] = b; d[o + 3] = a * 255;
  }
  cg.putImageData(img, 0, 0);
  g.save(); g.imageSmoothingEnabled = true; g.drawImage(c, t.x0, t.y0, T, T); g.restore();
  if (top > 0.5) {
    for (let k = 0; k < 150; k++) {
      const x = t.x0 + rng() * T, y = t.y0 + rng() * T, e = elevation(x, y);
      if (e < 0.5) continue;
      const len = 6 + rng() * 12;
      g.strokeStyle = 'rgba(25,28,24,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + len * 0.7, y + len); g.stroke();
      g.strokeStyle = 'rgba(255,250,235,.22)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x - 2, y - 1); g.lineTo(x + len * 0.7 - 2, y + len - 1); g.stroke();
    }
  }
}

function smoothPath(g, pts) {
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
  g.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
}

function paintShore(g, t, rng, D) {
  if (t.x0 > 1500) return;
  // sand
  const coast = bandPoints(t, coastDraw), sand = bandPoints(t, sandDraw);
  g.beginPath(); g.moveTo(coast[0][0], coast[0][1]); for (const p of coast) g.lineTo(p[0], p[1]); for (let i = sand.length - 1; i >= 0; i--) g.lineTo(sand[i][0], sand[i][1]); g.closePath();
  g.save(); g.clip();
  g.fillStyle = hgrad(g, 900, 1500, '#cdb57e', '#f0dfae'); g.fillRect(t.x0 - 10, t.y0 - 90, T + 20, T + 180);
  g.strokeStyle = 'rgba(170,140,80,.22)'; g.lineWidth = 1.4;
  for (let i = 0; i < 46; i++) { const x = t.x0 + rng() * T, y = t.y0 + rng() * T; g.beginPath(); g.arc(x, y, 14 + rng() * 14, 0.2, 2.9); g.stroke(); }
  g.fillStyle = 'rgba(150,120,66,.25)'; for (let i = 0; i < 110; i++) g.fillRect(t.x0 + rng() * T, t.y0 + rng() * T, 2, 2);
  g.restore();
  g.strokeStyle = 'rgba(120,100,60,.3)'; g.lineWidth = 6; g.beginPath(); for (let i = 0; i < sand.length; i++) { if (i) g.lineTo(sand[i][0], sand[i][1]); else g.moveTo(sand[i][0], sand[i][1]); } g.stroke();
}

function paintSea(g, t) {
  if (t.x0 > 1300) return;
  const coast = bandPoints(t, coastDraw);
  g.beginPath(); g.moveTo(-300, coast[0][1]); for (const p of coast) g.lineTo(p[0], p[1]); g.lineTo(-300, coast[coast.length - 1][1]); g.closePath();
  g.save(); g.clip();
  const sg = g.createLinearGradient(0, 0, 1060, 0); sg.addColorStop(0, '#0f3a5c'); sg.addColorStop(0.55, '#1b628e'); sg.addColorStop(1, '#3aa3c4');
  g.fillStyle = sg; g.fillRect(t.x0 - 10, t.y0 - 90, T + 20, T + 180);
  const stroke = (lw, col) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); for (let i = 0; i < coast.length; i++) { if (i) g.lineTo(coast[i][0], coast[i][1]); else g.moveTo(coast[i][0], coast[i][1]); } g.stroke(); };
  stroke(150, 'rgba(120,225,230,.16)'); stroke(70, 'rgba(170,240,240,.2)'); stroke(26, 'rgba(210,250,250,.22)');
  g.restore();
  g.strokeStyle = 'rgba(255,255,255,.62)'; g.lineWidth = 5; g.beginPath(); for (let i = 0; i < coast.length; i++) { const x = coast[i][0] - 5; if (i) g.lineTo(x, coast[i][1]); else g.moveTo(x, coast[i][1]); } g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < coast.length; i++) { const x = coast[i][0] - 24 + 4 * Math.sin(coast[i][1] / 30); if (i) g.lineTo(x, coast[i][1]); else g.moveTo(x, coast[i][1]); } g.stroke();
}

const RIVER_SAMPLES = new Map();
// The river's smooth centre line, sampled, with its width at each point.
function riverSamples(rv) {
  if (RIVER_SAMPLES.has(rv.id)) return RIVER_SAMPLES.get(rv.id);
  const pts = rv.pts, out = [];
  const push = (x, y) => out.push([x, y, riverWidth(rv, x)]);
  let cx = pts[0][0], cy = pts[0][1];
  push(cx, cy);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
    for (let k = 1; k <= 10; k++) {
      const q = k / 10;
      push((1 - q) * (1 - q) * cx + 2 * (1 - q) * q * pts[i][0] + q * q * mx, (1 - q) * (1 - q) * cy + 2 * (1 - q) * q * pts[i][1] + q * q * my);
    }
    cx = mx; cy = my;
  }
  push(pts[pts.length - 1][0], pts[pts.length - 1][1]);
  RIVER_SAMPLES.set(rv.id, out);
  return out;
}

function strokeRiver(g, rv, grow, scale, style) {
  const sm = riverSamples(rv);
  g.strokeStyle = style; g.lineCap = 'round';
  for (let k = 1; k < sm.length; k++) {
    g.lineWidth = (sm[k][2] + sm[k - 1][2]) / 2 * scale + grow;
    g.beginPath(); g.moveTo(sm[k - 1][0], sm[k - 1][1]); g.lineTo(sm[k][0], sm[k][1]); g.stroke();
  }
}

function drawMangrove(g, m) {
  softShadow(g, m.x + 12, m.y + 8, 30, 8, 0.28);
  g.strokeStyle = '#5a4026'; g.lineWidth = 2; g.lineCap = 'round';
  for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(m.x + k * 4, m.y - 6); g.quadraticCurveTo(m.x + k * 6, m.y + 6, m.x + k * 8, m.y + 12); g.stroke(); }
  const cols = ['#2f6b3a', '#38783f', '#285f34'];
  for (const [dx, dy, r] of [[-10, -12, 13], [10, -10, 12], [0, -20, 14]]) blob(g, m.x + dx, m.y + dy, r, cols[m.v], 0.16, -0.2);
}

function paintRivers(g, t, layer) {
  for (const rv of RIVERS) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, y] of rv.pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (!hit(x0 - 100, y0 - 100, x1 - x0 + 200, y1 - y0 + 200, t)) continue;
    g.lineCap = 'round'; g.lineJoin = 'round';
    if (layer === 'bank') { strokeRiver(g, rv, 48, 1, 'rgba(70,55,30,.2)'); strokeRiver(g, rv, 34, 1, '#d2bb86'); strokeRiver(g, rv, 20, 1, '#e8d6a4'); strokeRiver(g, rv, 6, 1, '#7da560'); continue; }
    // deeper in the middle, paler and shallow towards the banks
    strokeRiver(g, rv, 6, 1, '#4f9fa5'); strokeRiver(g, rv, 0, 1, '#2a7686'); strokeRiver(g, rv, 0, 0.72, '#36909d'); strokeRiver(g, rv, 0, 0.36, '#58aeb3');
    g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 2; g.setLineDash([26, 40]); smoothPath(g, rv.pts); g.stroke(); g.setLineDash([]);
  }
}

function drawBridge(g, b) {
  const vertical = b.h >= b.w;
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(b.x - 8 + (vertical ? 0 : 0), b.y + 6, b.w + 14, b.h);
  g.fillStyle = '#5c3d20'; g.fillRect(b.x - (vertical ? 10 : 0), b.y - (vertical ? 0 : 10), b.w + (vertical ? 20 : 0), b.h + (vertical ? 0 : 20));
  g.fillStyle = vertical ? hgrad(g, b.x, b.x + b.w, '#a67c4c', '#8a6238') : vgrad(g, b.y, b.y + b.h, '#a67c4c', '#8a6238');
  g.fillRect(b.x, b.y, b.w, b.h);
  g.strokeStyle = 'rgba(50,28,10,.55)'; g.lineWidth = 2;
  if (vertical) for (let yy = b.y; yy < b.y + b.h; yy += 16) { g.beginPath(); g.moveTo(b.x, yy); g.lineTo(b.x + b.w, yy); g.stroke(); }
  else for (let xx = b.x; xx < b.x + b.w; xx += 16) { g.beginPath(); g.moveTo(xx, b.y); g.lineTo(xx, b.y + b.h); g.stroke(); }
  g.fillStyle = '#3b2814';
  if (vertical) for (let yy = b.y + 8; yy < b.y + b.h; yy += 56) { g.fillRect(b.x - 12, yy, 6, 6); g.fillRect(b.x + b.w + 6, yy, 6, 6); }
  else for (let xx = b.x + 8; xx < b.x + b.w; xx += 56) { g.fillRect(xx, b.y - 12, 6, 6); g.fillRect(xx, b.y + b.h + 6, 6, 6); }
}

function paintBottom(g, t, rng) {
  grass(g, t, rng);
  paintElevation(g, t, rng);
  const D = getDecor();

  paintShore(g, t, rng, D);
  paintRivers(g, t, 'bank');
  paintSea(g, t);
  paintRivers(g, t, 'water');

  for (const w of WATER) {
    if (!hit(w.x, w.y, w.w, w.h, t, 70)) continue;
    if (w.id === 'tank') drawTank(g, w); else drawMishkalPool(g, w);
  }
  for (const p of OLD_PIERS) if (hit(p.x - 30, p.y - 40, p.n * 34 + 60, 120, t)) drawOldPier(g, p);
  for (const p of D.pads) if (hit(p.x - 20, p.y - 12, 40, 24, t)) drawLilyPad(g, p);

  PADDY.forEach((p, i) => { if (hit(p.x, p.y, p.w, p.h, t, 20)) drawPaddy(g, p, i); });
  if (hit(VIEWPOINT.x - 140, VIEWPOINT.y - 140, 280, 280, t)) drawViewpoint(g);

  // roads: dark edge, packed earth, light centre, pebbles
  const road = (w, c) => {
    g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round';
    for (const [x1, y1, x2, y2] of PATHS) {
      if (!hit(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1), t, 50)) continue;
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    }
  };
  road(78, 'rgba(60,45,20,.2)'); road(72, '#b99a62'); road(64, '#d6c08c'); road(52, '#e7d5a8');
  for (let i = 0; i < 110; i++) { const x = t.x0 + rng() * T, y = t.y0 + rng() * T; g.fillStyle = rng() < 0.5 ? 'rgba(150,120,70,.22)' : 'rgba(255,245,210,.3)'; g.fillRect(x, y, 2 + rng() * 2, 2); }
  for (const b of BRIDGES) if (hit(b.x - 14, b.y - 14, b.w + 28, b.h + 28, t)) drawBridge(g, b);
  for (const h of POTHOLES) if (hit(h.x - h.r, h.y - h.r, h.r * 2, h.r * 2, t)) drawPothole(g, h);
  if (hit(WORKS[0].x - 60, WORKS[0].y - 60, 260, 160, t)) drawWorks(g);
  if (hit(PITCH.x - 10, PITCH.y - 10, PITCH.w + 20, PITCH.h + 20, t)) drawPitch(g);
  if (hit(GRAVEYARD.x - 20, GRAVEYARD.y - 20, GRAVEYARD.w + 40, GRAVEYARD.h + 50, t)) drawGraveyard(g);
  if (hit(TEMPLE_GROUND.x - 20, TEMPLE_GROUND.y - 110, TEMPLE_GROUND.w + 40, TEMPLE_GROUND.h + 130, t)) drawTempleGround(g);

  // plaza
  if (hit(SPAWN.x - PLAZA_R - 10, SPAWN.y - PLAZA_R - 10, PLAZA_R * 2 + 20, PLAZA_R * 2 + 20, t)) {
    softShadow(g, SPAWN.x + 10, SPAWN.y + 12, PLAZA_R + 16, PLAZA_R * 0.5, 0.1);
    g.fillStyle = '#b8995f'; g.beginPath(); g.arc(SPAWN.x, SPAWN.y, PLAZA_R + 8, 0, 7); g.fill();
    const pg = g.createRadialGradient(SPAWN.x - 40, SPAWN.y - 40, 20, SPAWN.x, SPAWN.y, PLAZA_R); pg.addColorStop(0, '#f2e6c4'); pg.addColorStop(1, '#dccb9c');
    g.fillStyle = pg; g.beginPath(); g.arc(SPAWN.x, SPAWN.y, PLAZA_R, 0, 7); g.fill();
    g.strokeStyle = 'rgba(150,120,70,.35)'; g.lineWidth = 2;
    for (let r = 30; r < PLAZA_R; r += 30) { g.beginPath(); g.arc(SPAWN.x, SPAWN.y, r, 0, 7); g.stroke(); }
    for (let a = 0; a < 16; a++) { const an = (a / 16) * Math.PI * 2; g.beginPath(); g.moveTo(SPAWN.x + Math.cos(an) * 30, SPAWN.y + Math.sin(an) * 30); g.lineTo(SPAWN.x + Math.cos(an) * PLAZA_R, SPAWN.y + Math.sin(an) * PLAZA_R); g.stroke(); }
    // marigold ring (a pookalam, Kerala festival flower carpet)
    for (let k = 0; k < 24; k++) { const an = (k / 24) * Math.PI * 2; blob(g, SPAWN.x + Math.cos(an) * 46, SPAWN.y + Math.sin(an) * 46, 5, k % 2 ? '#f59e0b' : '#ef4444', 0.2, -0.15); }
    for (let k = 0; k < 12; k++) { const an = (k / 12) * Math.PI * 2 + 0.26; blob(g, SPAWN.x + Math.cos(an) * 66, SPAWN.y + Math.sin(an) * 66, 4, '#ffffff', 0.05, -0.12); }
    // nilavilakku lamp
    softShadow(g, SPAWN.x + 12, SPAWN.y + 10, 26, 9, 0.3);
    g.fillStyle = vgrad(g, SPAWN.y - 6, SPAWN.y + 10, '#d9a840', '#8e6420'); g.beginPath(); g.ellipse(SPAWN.x, SPAWN.y + 2, 20, 8, 0, 0, 7); g.fill();
    g.fillStyle = hgrad(g, SPAWN.x - 4, SPAWN.x + 4, '#f0c457', '#a97a28'); g.fillRect(SPAWN.x - 3, SPAWN.y - 34, 6, 36);
    g.fillStyle = vgrad(g, SPAWN.y - 40, SPAWN.y - 30, '#f0c457', '#a97a28'); g.beginPath(); g.ellipse(SPAWN.x, SPAWN.y - 34, 14, 5, 0, 0, 7); g.fill();
  }

  for (const f of D.flowers) if (hit(f.x - 24, f.y - 16, 48, 32, t)) drawFlowers(g, f);
  for (const s of D.shells) if (hit(s.x - 6, s.y - 6, 12, 12, t)) drawShell(g, s);
  for (const r of D.reeds) if (hit(r.x - 16, r.y - 50, 32, 56, t)) drawReeds(g, r);
  for (const m of D.mangroves) if (hit(m.x - 40, m.y - 50, 80, 70, t)) drawMangrove(g, m);
  for (const r of D.rocks) if (hit(r.x - 28, r.y - 20, 56, 34, t)) drawRock(g, r);
  for (const s of STALLS) if (hit(s.x, s.y, s.w, s.h, t, 24)) drawStallRow(g, s);
  for (const b of BOATS) if (hit(b.x - 90, b.y - 60, 180, 100, t)) drawBoat(g, b);
  for (const p of D.parasols) if (hit(p.x - 50, p.y - 80, 110, 110, t)) drawParasol(g, p);
  for (const b of D.bushes) if (hit(b.x - 36, b.y - 26, 72, 44, t)) drawBush(g, b);

  for (const z of ZONES) {
    if (!hit(z.x - 110, z.y - 250, z.w + 240, z.h + 310, t)) continue;
    if (z.kind === 'landmark') (z.small ? drawInfoBoard : LANDMARKS[z.id])(g, z);
    else if (z.kind === 'project') BUILDERS[z.id](g, z);
    else if (z.kind === 'guestbook') drawWall(g, z);
    else if (z.kind === 'about') drawStall(g, z);
    else if (z.kind === 'leaderboard') drawBoard(g, z);
    else if (z.kind === 'stand') drawStand(g, z);
    else if (z.kind === 'busstop') drawBusShelter(g, z);
  }
  for (const s of SIGNS) if (hit(s.x - 60, s.y - 90, 120, 100, t)) drawSign(g, s);
  for (const l of D.lamps) if (hit(l.x - 20, l.y - 60, 40, 70, t)) drawLampBase(g, l);
  for (const tr of TREES) if (hit(tr.x - 50, tr.y - 10, 100, 24, t)) treeBottom(g, tr);
}

function paintTop(g, t) {
  const D = getDecor();
  for (const l of D.lamps) if (hit(l.x - 30, l.y - 80, 60, 40, t)) drawLampHead(g, l);
  for (const a of ARCHES) if (hit(a.x - 60, a.y - 200, 120, 360, t)) drawArch(g, a);
  if (hit(TEMPLE_GROUND.x - 40, TEMPLE_GROUND.y - 260, TEMPLE_GROUND.w + 170, 340, t)) drawTempleTop(g);
  for (const tr of TREES) if (hit(tr.x - 80, tr.y - 140, 160, 150, t)) treeTop(g, tr);
}

export function lampPositions() { return getDecor().lamps; }

export function createWorldPainter() {
  const tiles = new Map();
  const MAX = 90;

  function tile(tx, ty) {
    const key = tx + ty * 1000;
    let e = tiles.get(key);
    if (!e) {
      e = { bottom: null, top: null };
      tiles.set(key, e);
      if (tiles.size > MAX) tiles.delete(tiles.keys().next().value);
    }
    return e;
  }

  function make(tx, ty, layer) {
    const c = document.createElement('canvas');
    c.width = c.height = T;
    const g = c.getContext('2d');
    g.translate(-tx * T, -ty * T);
    const t = { x0: tx * T, y0: ty * T, x1: tx * T + T, y1: ty * T + T };
    g.save(); g.beginPath(); g.rect(t.x0, t.y0, T, T); g.clip();
    if (layer === 'bottom') paintBottom(g, t, mulberry(tx * 7919 + ty * 104729 + 7));
    else paintTop(g, t);
    g.restore();
    return c;
  }

  function draw(ctx, layer, view) {
    const x0 = Math.max(0, Math.floor(view.x0 / T)), x1 = Math.min(Math.floor((WORLD.w - 1) / T), Math.floor(view.x1 / T));
    const y0 = Math.max(0, Math.floor(view.y0 / T)), y1 = Math.min(Math.floor((WORLD.h - 1) / T), Math.floor(view.y1 / T));
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const e = tile(tx, ty);
        if (!e[layer]) e[layer] = make(tx, ty, layer);
        // +1 overlap avoids hairline seams between tiles when zoomed
        ctx.drawImage(e[layer], tx * T, ty * T, T + 1, T + 1);
      }
    }
  }
  return { bottom: (ctx, view) => draw(ctx, 'bottom', view), top: (ctx, view) => draw(ctx, 'top', view) };
}

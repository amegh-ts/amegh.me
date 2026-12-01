// world-paint.js
// Paints the static world in 512px tiles, on demand, and caches them.
// A 6000x4000 map as one canvas would be ~96 MB of pixels; tiles keep memory
// to what the camera has actually seen.

import {
  WORLD, SPAWN, ZONES, PATHS, TREES, WATER, BRIDGES, SAND, PADDY, STALLS, BOATS, SIGNS, VIEWPOINT, PLAZA_R,
} from './room-core.js';

const T = 512;

function mulberry(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function rr(g, x, y, w, h, r) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r);
  else g.rect(x, y, w, h);
}

const hit = (x, y, w, h, t, m = 0) => x + w + m > t.x0 && x - m < t.x1 && y + h + m > t.y0 && y - m < t.y1;

const FONT = 'ui-sans-serif,system-ui,sans-serif';

// ---- buildings, one design per project so no two look the same ----------------

function shadow(g, x, y, w, h) { g.fillStyle = 'rgba(0,0,0,.22)'; rr(g, x + 10, y, w + 8, h + 16, 12); g.fill(); }

function signPlate(g, z, y) {
  const { x, w, accent, label } = z;
  g.font = `600 20px ${FONT}`;
  const tw = g.measureText(label).width + 30;
  g.fillStyle = 'rgba(0,0,0,.25)'; rr(g, x + w / 2 - tw / 2 + 3, y + 3, tw, 34, 8); g.fill();
  g.fillStyle = '#111'; rr(g, x + w / 2 - tw / 2, y, tw, 34, 8); g.fill();
  g.fillStyle = accent; g.fillRect(x + w / 2 - tw / 2 + 10, y + 27, tw - 20, 3);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(label, x + w / 2, y + 15);
}

function door(g, z, color) {
  const { x, y, w, h, accent } = z;
  g.fillStyle = color; rr(g, x + w / 2 - 23, y + h - 56, 46, 56, [22, 22, 0, 0]); g.fill();
  g.fillStyle = accent; g.beginPath(); g.arc(x + w / 2 + 12, y + h - 26, 3, 0, 7); g.fill();
}

function windows(g, z, y0, frame, glass) {
  const { x, w } = z;
  for (const wx of [x + 30, x + w - 80]) {
    g.fillStyle = frame; rr(g, wx, y0, 50, 34, 4); g.fill();
    g.fillStyle = glass; rr(g, wx + 4, y0 + 4, 42, 26, 3); g.fill();
    g.strokeStyle = frame; g.lineWidth = 3;
    g.beginPath(); g.moveTo(wx + 25, y0 + 4); g.lineTo(wx + 25, y0 + 30); g.stroke();
  }
}

// Oppam: Kerala tiled-roof house with a garden and a bench.
function drawOppam(g, z) {
  const { x, y, w, h, accent } = z;
  const roofH = h * 0.56;
  shadow(g, x, y + roofH, w, h - roofH);
  g.fillStyle = '#f2e6cc'; rr(g, x, y + roofH - 12, w, h - roofH + 12, 6); g.fill();
  g.fillStyle = '#d8c59b'; g.fillRect(x, y + h - 14, w, 14);
  g.fillStyle = accent; g.fillRect(x, y + roofH - 4, w, 5);
  windows(g, z, y + roofH + 16, '#5b3b1d', '#ffe9a8');
  door(g, z, '#6b3f1f');
  g.fillStyle = '#9c3b22';
  g.beginPath(); g.moveTo(x - 18, y + roofH); g.lineTo(x + w + 18, y + roofH); g.lineTo(x + w - 34, y - 6); g.lineTo(x + 34, y - 6); g.closePath(); g.fill();
  g.save(); g.clip();
  g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = 2;
  for (let yy = y; yy < y + roofH; yy += 12) { g.beginPath(); g.moveTo(x - 20, yy); g.lineTo(x + w + 20, yy); g.stroke(); }
  g.restore();
  g.fillStyle = '#7a2c18'; g.fillRect(x + 34, y - 10, w - 68, 8);
  signPlate(g, z, y + roofH * 0.36);
  // garden: flower beds and a bench
  for (const bx of [x - 34, x + w + 8]) {
    g.fillStyle = '#7a5530'; rr(g, bx, y + h - 40, 26, 40, 6); g.fill();
    for (let i = 0; i < 5; i++) { g.fillStyle = ['#f472b6', '#fde047', '#fff'][i % 3]; g.beginPath(); g.arc(bx + 6 + (i % 2) * 12, y + h - 32 + i * 7, 4, 0, 7); g.fill(); }
  }
  g.fillStyle = '#5c3d20'; g.fillRect(x + w / 2 + 40, y + h + 4, 56, 8); g.fillRect(x + w / 2 + 44, y + h + 12, 5, 8); g.fillRect(x + w / 2 + 87, y + h + 12, 5, 8);
}

// Club Travalet: travel agency, striped awning, bus parked outside, luggage.
function drawTravalet(g, z) {
  const { x, y, w, h, accent } = z;
  shadow(g, x, y + 40, w, h - 40);
  g.fillStyle = '#e9eef5'; rr(g, x, y + 40, w, h - 40, 8); g.fill();
  g.fillStyle = accent; g.fillRect(x, y + 40, w, 36);
  g.fillStyle = '#dbe3ee'; g.fillRect(x, y + h - 14, w, 14);
  windows(g, z, y + 110, '#334155', '#bae6fd');
  door(g, z, '#1e3a5f');
  for (let i = 0; i < 9; i++) {
    g.fillStyle = i % 2 ? '#fff' : accent;
    g.beginPath(); const sx = x - 6 + i * ((w + 12) / 9);
    g.moveTo(sx, y + 76); g.lineTo(sx + (w + 12) / 9, y + 76); g.lineTo(sx + (w + 12) / 9, y + 96); g.quadraticCurveTo(sx + (w + 12) / 18, y + 106, sx, y + 96); g.fill();
  }
  signPlate(g, z, y + 4);
  // bus
  const bx = x + w + 24, by = y + h - 46;
  g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(bx + 70, by + 52, 74, 9, 0, 0, 7); g.fill();
  g.fillStyle = '#f59e0b'; rr(g, bx, by, 140, 46, 10); g.fill();
  g.fillStyle = '#fef3c7'; for (let i = 0; i < 5; i++) { rr(g, bx + 10 + i * 24, by + 8, 18, 14, 3); g.fill(); }
  g.fillStyle = '#1f2937'; g.beginPath(); g.arc(bx + 30, by + 46, 8, 0, 7); g.arc(bx + 110, by + 46, 8, 0, 7); g.fill();
  // signpost + luggage
  g.fillStyle = '#5c3d20'; g.fillRect(x - 50, y + h - 60, 6, 64);
  g.fillStyle = accent; rr(g, x - 84, y + h - 70, 70, 20, 4); g.fill();
  g.fillStyle = '#7c2d12'; rr(g, x - 44, y + h - 14, 26, 18, 3); g.fill();
  g.fillStyle = '#1d4ed8'; rr(g, x - 20, y + h - 8, 22, 14, 3); g.fill();
}

// Finance App: small bank with columns, ATM and an SMS tower.
function drawBank(g, z) {
  const { x, y, w, h, accent } = z;
  shadow(g, x, y + 50, w, h - 50);
  g.fillStyle = '#f1f5f1'; rr(g, x, y + 56, w, h - 56, 4); g.fill();
  g.fillStyle = '#d4ddd4'; g.fillRect(x, y + h - 14, w, 14);
  g.fillStyle = '#cfd8cf';
  g.beginPath(); g.moveTo(x - 14, y + 62); g.lineTo(x + w / 2, y + 8); g.lineTo(x + w + 14, y + 62); g.closePath(); g.fill();
  g.fillStyle = accent; g.beginPath(); g.arc(x + w / 2, y + 40, 14, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.font = `700 16px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('₹', x + w / 2, y + 41);
  g.fillStyle = '#e5e7e5';
  for (let i = 0; i < 5; i++) { g.fillRect(x + 22 + i * 64, y + 76, 14, h - 92); g.fillStyle = i % 2 ? '#e5e7e5' : '#dde3dd'; }
  door(g, z, '#14532d');
  signPlate(g, z, y + 74);
  // ATM
  g.fillStyle = '#1f2937'; rr(g, x + w + 22, y + h - 74, 44, 74, 6); g.fill();
  g.fillStyle = '#86efac'; rr(g, x + w + 28, y + h - 66, 32, 22, 3); g.fill();
  // SMS tower
  const tx = x - 40;
  g.strokeStyle = '#64748b'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(tx - 14, y + h); g.lineTo(tx, y - 20); g.lineTo(tx + 14, y + h); g.stroke();
  for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(tx - 14 + i * 2.5, y + h - i * 50); g.lineTo(tx + 14 - i * 2.5, y + h - i * 50); g.stroke(); }
  g.fillStyle = accent; g.beginPath(); g.arc(tx, y - 22, 5, 0, 7); g.fill();
}

// UniTide: glass office with a team board.
function drawOffice(g, z) {
  const { x, y, w, h, accent } = z;
  shadow(g, x, y + 20, w, h - 20);
  g.fillStyle = '#334155'; rr(g, x, y + 20, w, h - 20, 8); g.fill();
  const glass = g.createLinearGradient(0, y + 30, 0, y + h);
  glass.addColorStop(0, '#7dd3fc'); glass.addColorStop(1, '#bae6fd');
  g.fillStyle = glass;
  for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) { rr(g, x + 12 + c * 54, y + 56 + r * 70, 46, 56, 4); g.fill(); }
  g.fillStyle = 'rgba(255,255,255,.35)';
  for (let c = 0; c < 6; c++) { g.beginPath(); g.moveTo(x + 14 + c * 54, y + 58); g.lineTo(x + 34 + c * 54, y + 58); g.lineTo(x + 14 + c * 54, y + 90); g.fill(); }
  g.fillStyle = accent; g.fillRect(x, y + 20, w, 8);
  door(g, z, '#0f172a');
  signPlate(g, z, y - 8);
  // team board
  g.fillStyle = '#5c3d20'; g.fillRect(x - 70, y + h - 40, 5, 44); g.fillRect(x - 28, y + h - 40, 5, 44);
  g.fillStyle = '#fff'; rr(g, x - 80, y + h - 96, 66 + 20, 58, 4); g.fill();
  g.fillStyle = accent; for (let i = 0; i < 3; i++) g.fillRect(x - 72, y + h - 88 + i * 16, 20 + i * 14, 8);
  // bike rack
  g.strokeStyle = '#475569'; g.lineWidth = 3;
  for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x + w + 24 + i * 26, y + h + 4, 9, 0, 7); g.stroke(); }
}

const BUILDERS = { oppam: drawOppam, 'club-travalet': drawTravalet, 'finance-app': drawBank, unitide: drawOffice };

function drawWall(g, z) {
  const { x, y, w, h } = z;
  g.fillStyle = 'rgba(0,0,0,.2)'; rr(g, x + 8, y + 12, w, h, 8); g.fill();
  g.fillStyle = '#7a5532'; rr(g, x, y, w, h, 8); g.fill();
  g.fillStyle = '#9c7045'; rr(g, x + 6, y + 6, w - 12, h - 14, 5); g.fill();
  g.fillStyle = '#5c3d20';
  for (const px of [x + 20, x + w - 28]) g.fillRect(px, y + h - 6, 8, 18);
  g.fillStyle = '#111'; rr(g, x + w / 2 - 60, y - 22, 120, 26, 7); g.fill();
  g.fillStyle = '#fff'; g.font = `600 14px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('Guestbook', x + w / 2, y - 9);
}

function drawStall(g, z) {
  const { x, y, w, h } = z;
  g.fillStyle = 'rgba(0,0,0,.2)'; rr(g, x + 8, y + 12, w, h, 8); g.fill();
  g.fillStyle = '#8a5a2b'; rr(g, x, y + 24, w, h - 24, 4); g.fill();
  g.fillStyle = '#6b4220'; g.fillRect(x, y + 24, w, 8);
  for (let i = 0; i < 7; i++) {
    g.fillStyle = i % 2 ? '#fff7ed' : '#f97316';
    g.beginPath(); const sx = x - 8 + (i * (w + 16)) / 7;
    g.moveTo(sx, y); g.lineTo(sx + (w + 16) / 7, y); g.lineTo(sx + (w + 16) / 7, y + 26);
    g.quadraticCurveTo(sx + (w + 16) / 14, y + 34, sx, y + 26); g.fill();
  }
  g.fillStyle = '#fef3c7'; g.font = `600 13px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('Chai Kada', x + w / 2, y + 52);
  for (let i = 0; i < 4; i++) {
    g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(x + 22 + i * 26, y + 66, 10, 12);
    g.fillStyle = '#c2803a'; g.fillRect(x + 23 + i * 26, y + 70, 8, 7);
  }
}

function drawBoard(g, z) {
  const { x, y, w, h } = z;
  g.fillStyle = 'rgba(0,0,0,.2)'; rr(g, x + 8, y + 12, w, h, 8); g.fill();
  g.fillStyle = '#5c3d20'; g.fillRect(x + 14, y + 40, 8, h - 40); g.fillRect(x + w - 22, y + 40, 8, h - 40);
  g.fillStyle = '#1f2937'; rr(g, x, y, w, 58, 8); g.fill();
  g.strokeStyle = '#eab308'; g.lineWidth = 3; rr(g, x + 3, y + 3, w - 6, 52, 6); g.stroke();
  g.fillStyle = '#fde68a'; g.font = `600 13px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('Scoreboard', x + w / 2, y + 29);
}

// Auto-rickshaw stand: a parked rickshaw and a small sign.
function drawStand(g, z) {
  const cx = z.x + z.w / 2, cy = z.y + z.h / 2;
  g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(cx + 4, cy + 22, 42, 8, 0, 0, 7); g.fill();
  g.fillStyle = '#facc15'; rr(g, cx - 34, cy - 20, 68, 36, 10); g.fill();
  g.fillStyle = '#1f2937'; g.beginPath(); g.moveTo(cx - 30, cy - 18); g.quadraticCurveTo(cx, cy - 36, cx + 30, cy - 18); g.lineTo(cx + 30, cy - 12); g.lineTo(cx - 30, cy - 12); g.fill();
  g.fillStyle = '#bae6fd'; rr(g, cx + 6, cy - 12, 22, 14, 3); g.fill();
  g.fillStyle = '#111'; for (const dx of [-22, 22]) { g.beginPath(); g.arc(cx + dx, cy + 18, 7, 0, 7); g.fill(); }
  g.fillStyle = '#111'; rr(g, cx - 26, cy + 38, 52, 18, 4); g.fill();
  g.fillStyle = '#fde68a'; g.font = `600 10px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Auto', cx, cy + 47);
}

// ---- nature ------------------------------------------------------------------

function trunk(g, t, h, lean, w) {
  g.strokeStyle = '#7a5530'; g.lineWidth = w; g.lineCap = 'round';
  g.beginPath(); g.moveTo(t.x, t.y); g.quadraticCurveTo(t.x + lean * 0.2, t.y - h * 0.5, t.x + lean, t.y - h); g.stroke();
}

function treeBottom(g, t) {
  const r = mulberry(t.x * 31 + t.y);
  g.fillStyle = 'rgba(0,0,0,.16)'; g.beginPath(); g.ellipse(t.x + 20, t.y + 2, 32, 10, 0, 0, 7); g.fill();
  if (t.kind === 'palm') {
    const h = 62 + r() * 22, lean = (r() - 0.5) * 30;
    trunk(g, t, h, lean, 9);
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 2;
    for (let k = 1; k < 6; k++) { const q = k / 6, px = t.x + lean * q, py = t.y - h * q; g.beginPath(); g.moveTo(px - 4, py); g.lineTo(px + 4, py - 1); g.stroke(); }
  } else if (t.kind === 'banana') {
    g.fillStyle = '#9ca36a'; g.beginPath(); g.ellipse(t.x, t.y - 20, 6, 22, 0, 0, 7); g.fill();
  } else {
    trunk(g, t, 40, 0, 12);
  }
}

function treeTop(g, t) {
  const r = mulberry(t.x * 31 + t.y);
  if (t.kind === 'palm') {
    const h = 62 + r() * 22, lean = (r() - 0.5) * 30, seed = r();
    const cx = t.x + lean, cy = t.y - h;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + seed * 3, len = 40 + ((k * 7 + seed * 10) % 12);
      const ex = cx + Math.cos(a) * len, ey = cy + Math.sin(a) * len * 0.62 + 10;
      g.strokeStyle = k % 2 ? '#2f7d32' : '#3c9440'; g.lineWidth = 9; g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(cx + Math.cos(a) * len * 0.5, cy + Math.sin(a) * len * 0.3 - 12, ex, ey); g.stroke();
    }
    g.fillStyle = '#6b4a1f';
    for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(cx - 5 + k * 5, cy + 5, 4.2, 0, 7); g.fill(); }
  } else if (t.kind === 'banana') {
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI / 2 + (k - 2.5) * 0.55, len = 44 + (k % 2) * 8;
      const ex = t.x + Math.cos(a) * len, ey = t.y - 36 + Math.sin(a) * len * 0.7 + 14;
      g.fillStyle = k % 2 ? '#4d9a3a' : '#5fb04a';
      g.beginPath(); g.moveTo(t.x, t.y - 36); g.quadraticCurveTo((t.x + ex) / 2 - 8, (t.y - 36 + ey) / 2 - 14, ex, ey); g.quadraticCurveTo((t.x + ex) / 2 + 8, (t.y - 36 + ey) / 2 - 4, t.x, t.y - 36); g.fill();
    }
    g.fillStyle = '#e5c13d'; g.beginPath(); g.ellipse(t.x + 6, t.y - 24, 4, 7, 0.4, 0, 7); g.fill();
  } else {
    const cy = t.y - 62;
    g.fillStyle = '#2f6f2a'; g.beginPath(); g.arc(t.x - 22, cy + 8, 28, 0, 7); g.arc(t.x + 22, cy + 8, 28, 0, 7); g.arc(t.x, cy - 12, 34, 0, 7); g.fill();
    g.fillStyle = '#3f8a37'; g.beginPath(); g.arc(t.x - 8, cy - 4, 24, 0, 7); g.arc(t.x + 14, cy + 4, 20, 0, 7); g.fill();
    g.fillStyle = '#f59e0b'; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(t.x - 18 + k * 18, cy + 6 + (k % 2) * 8, 4, 0, 7); g.fill(); }
  }
}

function drawPaddy(g, p, i) {
  g.fillStyle = '#8a6a3c'; rr(g, p.x - 8, p.y - 8, p.w + 16, p.h + 16, 10); g.fill();
  g.fillStyle = '#4aa8b8'; rr(g, p.x, p.y, p.w, p.h, 6); g.fill();
  const r = mulberry(i * 977 + 5);
  g.fillStyle = i % 3 === 0 ? '#86c04a' : '#5fae3e';
  g.fillRect(p.x + 6, p.y + 6, p.w - 12, p.h - 12);
  for (let k = 0; k < 90; k++) {
    g.strokeStyle = r() < 0.5 ? '#3f8a2e' : '#a3d65a'; g.lineWidth = 1.5;
    const x = p.x + 10 + r() * (p.w - 20), y = p.y + 10 + r() * (p.h - 20);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 3, y - 6); g.stroke();
  }
}

function drawStallRow(g, s) {
  const colors = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#14b8a6'];
  const c = colors[s.i % colors.length];
  g.fillStyle = 'rgba(0,0,0,.2)'; rr(g, s.x + 6, s.y + 10, s.w, s.h, 6); g.fill();
  g.fillStyle = '#8a5a2b'; rr(g, s.x, s.y + 22, s.w, s.h - 22, 4); g.fill();
  for (let i = 0; i < 5; i++) {
    g.fillStyle = i % 2 ? '#fff' : c;
    g.fillRect(s.x - 4 + i * ((s.w + 8) / 5), s.y, (s.w + 8) / 5, 24);
  }
  const goods = ['#f87171', '#fbbf24', '#86efac', '#fdba74', '#c4b5fd'];
  for (let i = 0; i < 6; i++) { g.fillStyle = goods[(s.i + i) % goods.length]; g.beginPath(); g.arc(s.x + 14 + i * 16, s.y + 38, 6, 0, 7); g.fill(); }
}

function drawBoat(g, b) {
  g.save(); g.translate(b.x, b.y); g.rotate(b.a);
  g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(4, 12, 70, 10, 0, 0, 7); g.fill();
  g.fillStyle = '#7c4a21'; g.beginPath(); g.moveTo(-70, -4); g.quadraticCurveTo(0, 22, 70, -4); g.quadraticCurveTo(0, 6, -70, -4); g.fill();
  g.fillStyle = '#1d4ed8'; g.fillRect(-60, -6, 120, 5);
  g.strokeStyle = '#5c3d20'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -4); g.lineTo(0, -46); g.stroke();
  g.fillStyle = '#f8fafc'; g.beginPath(); g.moveTo(2, -44); g.lineTo(38, -10); g.lineTo(2, -10); g.fill();
  g.restore();
}

function drawSign(g, s) {
  g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(s.x + 4, s.y + 6, 16, 5, 0, 0, 7); g.fill();
  g.fillStyle = '#5c3d20'; g.fillRect(s.x - 3, s.y - 56, 6, 60);
  g.font = `600 11px ${FONT}`;
  const w = Math.max(...s.lines.map((l) => g.measureText(l).width)) + 16;
  g.fillStyle = '#7a5532'; rr(g, s.x - w / 2, s.y - 78, w, s.lines.length * 15 + 8, 5); g.fill();
  g.fillStyle = '#fef3c7'; g.textAlign = 'center'; g.textBaseline = 'middle';
  s.lines.forEach((l, i) => g.fillText(l, s.x, s.y - 68 + i * 15));
}

function drawViewpoint(g) {
  const { x, y, r } = VIEWPOINT;
  g.fillStyle = '#b8a47a'; g.beginPath(); g.arc(x, y, r + 8, 0, 7); g.fill();
  g.fillStyle = '#d9c898'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.strokeStyle = '#8a7a52'; g.lineWidth = 8; g.beginPath(); g.arc(x, y, r - 4, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
  g.fillStyle = '#5c3d20'; g.fillRect(x - 40, y + 16, 80, 8); g.fillRect(x - 34, y + 24, 6, 14); g.fillRect(x + 28, y + 24, 6, 14);
  g.fillStyle = '#fef3c7'; g.font = `600 13px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Viewpoint', x, y - 28);
}

// ---- tile painting -----------------------------------------------------------

function grass(g, t, rng) {
  const tint = (t.x0 + t.y0) % 3;
  g.fillStyle = ['#5f9e46', '#5a9a42', '#64a44a'][tint];
  g.fillRect(t.x0, t.y0, T, T);
  // lighter towards the middle of the map, darker at the edges
  const d = Math.hypot((t.x0 + T / 2) - SPAWN.x, (t.y0 + T / 2) - SPAWN.y) / 3600;
  g.fillStyle = `rgba(20,60,15,${Math.min(0.28, d * 0.3)})`; g.fillRect(t.x0, t.y0, T, T);
  for (let i = 0; i < 520; i++) {
    const x = t.x0 + rng() * T, y = t.y0 + rng() * T;
    g.strokeStyle = rng() < 0.5 ? 'rgba(40,90,30,.35)' : 'rgba(160,210,110,.28)';
    g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rng() - 0.5) * 3, y - 4 - rng() * 4); g.stroke();
  }
  const flowers = ['#fde047', '#f472b6', '#fff', '#fb923c'];
  for (let i = 0; i < 34; i++) {
    g.fillStyle = flowers[Math.floor(rng() * 4)];
    g.beginPath(); g.arc(t.x0 + rng() * T, t.y0 + rng() * T, 2 + rng() * 1.5, 0, 7); g.fill();
  }
}

function paintBottom(g, t, rng) {
  grass(g, t, rng);

  if (hit(SAND.x, SAND.y, SAND.w, SAND.h, t, 40)) {
    g.fillStyle = '#e8d6a4'; rr(g, SAND.x, SAND.y, SAND.w, SAND.h, SAND.r); g.fill();
    g.fillStyle = '#d8c48a';
    for (let i = 0; i < 80; i++) { const x = t.x0 + rng() * T, y = t.y0 + rng() * T; if (x > SAND.x + 60 && y > SAND.y + 60 && x < SAND.x + SAND.w - 60) g.fillRect(x, y, 2, 2); }
  }

  for (const w of WATER) {
    if (!hit(w.x, w.y, w.w, w.h, t, 60)) continue;
    g.fillStyle = '#e3cf9c'; rr(g, w.x - 22, w.y - 18, w.w + 44, w.h + 36, w.r + 12); g.fill();
    const wg = g.createLinearGradient(0, w.y, 0, w.y + w.h);
    wg.addColorStop(0, w.id === 'sea' ? '#2f8fb0' : '#2b8a9a'); wg.addColorStop(1, w.id === 'sea' ? '#1b5f86' : '#1d6475');
    g.fillStyle = wg; rr(g, w.x, w.y, w.w, w.h, w.r); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 3; rr(g, w.x + 6, w.y + 6, w.w - 12, w.h - 12, w.r - 6); g.stroke();
  }

  for (const p of PADDY.keys()) if (hit(PADDY[p].x, PADDY[p].y, PADDY[p].w, PADDY[p].h, t, 20)) drawPaddy(g, PADDY[p], p);

  // viewpoint hill
  if (hit(VIEWPOINT.x - 130, VIEWPOINT.y - 130, 260, 260, t)) drawViewpoint(g);

  // roads
  const road = (w, c, skip) => {
    g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round';
    for (let i = 0; i < PATHS.length; i++) {
      const [x1, y1, x2, y2] = PATHS[i];
      if (!hit(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1), t, 50)) continue;
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    }
  };
  road(70, '#c9ad76'); road(60, '#e4cf9f');
  for (let i = 0; i < 120; i++) {
    const x = t.x0 + rng() * T, y = t.y0 + rng() * T;
    g.fillStyle = 'rgba(150,120,70,.18)'; g.fillRect(x, y, 2, 2);
  }

  // bridges and pier planks
  for (const b of BRIDGES) {
    if (!hit(b.x, b.y, b.w, b.h, t, 20)) continue;
    g.fillStyle = '#6b4a2a'; g.fillRect(b.x - 14, b.y, b.w + 28, b.h);
    g.fillStyle = '#9c7045'; g.fillRect(b.x - 6, b.y, b.w + 12, b.h);
    g.strokeStyle = 'rgba(60,35,15,.5)'; g.lineWidth = 2;
    for (let yy = b.y; yy < b.y + b.h; yy += 16) { g.beginPath(); g.moveTo(b.x - 6, yy); g.lineTo(b.x + b.w + 6, yy); g.stroke(); }
  }

  // plaza
  if (hit(SPAWN.x - PLAZA_R - 10, SPAWN.y - PLAZA_R - 10, PLAZA_R * 2 + 20, PLAZA_R * 2 + 20, t)) {
    g.fillStyle = '#c9ad76'; g.beginPath(); g.arc(SPAWN.x, SPAWN.y, PLAZA_R + 6, 0, 7); g.fill();
    g.fillStyle = '#eadbb5'; g.beginPath(); g.arc(SPAWN.x, SPAWN.y, PLAZA_R, 0, 7); g.fill();
    g.strokeStyle = 'rgba(160,130,80,.35)'; g.lineWidth = 2;
    for (let r = 30; r < PLAZA_R; r += 30) { g.beginPath(); g.arc(SPAWN.x, SPAWN.y, r, 0, 7); g.stroke(); }
    for (let a = 0; a < 16; a++) {
      const an = (a / 16) * Math.PI * 2;
      g.beginPath(); g.moveTo(SPAWN.x + Math.cos(an) * 30, SPAWN.y + Math.sin(an) * 30);
      g.lineTo(SPAWN.x + Math.cos(an) * PLAZA_R, SPAWN.y + Math.sin(an) * PLAZA_R); g.stroke();
    }
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(SPAWN.x + 4, SPAWN.y + 8, 22, 9, 0, 0, 7); g.fill();
    g.fillStyle = '#b8862b'; g.beginPath(); g.ellipse(SPAWN.x, SPAWN.y + 2, 20, 8, 0, 0, 7); g.fill();
    g.fillStyle = '#d4a23a'; g.fillRect(SPAWN.x - 3, SPAWN.y - 34, 6, 36);
    g.beginPath(); g.ellipse(SPAWN.x, SPAWN.y - 34, 14, 5, 0, 0, 7); g.fill();
  }

  for (const s of STALLS) if (hit(s.x, s.y, s.w, s.h, t, 20)) drawStallRow(g, s);
  for (const b of BOATS) if (hit(b.x - 90, b.y - 60, 180, 100, t)) drawBoat(g, b);

  for (const z of ZONES) {
    if (!hit(z.x - 100, z.y - 40, z.w + 220, z.h + 90, t)) continue;
    if (z.kind === 'project') BUILDERS[z.id](g, z);
    else if (z.kind === 'guestbook') drawWall(g, z);
    else if (z.kind === 'about') drawStall(g, z);
    else if (z.kind === 'leaderboard') drawBoard(g, z);
    else if (z.kind === 'stand') drawStand(g, z);
  }
  for (const s of SIGNS) if (hit(s.x - 60, s.y - 90, 120, 100, t)) drawSign(g, s);
  for (const tr of TREES) if (hit(tr.x - 40, tr.y - 10, 80, 20, t)) treeBottom(g, tr);

  // hedge at the map edge
  g.strokeStyle = '#2f5f24'; g.lineWidth = 22; g.strokeRect(0, 0, WORLD.w, WORLD.h);
  g.strokeStyle = '#3e7a2f'; g.lineWidth = 8; g.strokeRect(14, 14, WORLD.w - 28, WORLD.h - 28);
}

function paintTop(g, t) {
  for (const tr of TREES) if (hit(tr.x - 70, tr.y - 130, 140, 140, t)) treeTop(g, tr);
}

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

// lamps.js: where the lamp posts stand: along the big roads (motorway, trunk, primary), on alternate sides, clear of buildings, water and the plaza.
// The 3D view builds them; the map blueprint checks them against everything else.
import { ROADS, SPAWN, PLAZA_R, ZONES, STALLS, TEMPLE_GROUND, zoneBox, blocked, waterDist } from '../core/room-core.js';

const inRect = (x, y, r, m = 0) => x > r.x - m && x < r.x + r.w + m && y > r.y - m && y < r.y + r.h + m;
const GAP = 720, SIDE = 40;
let LAMPS = null;
export function lampPositions() {
  if (LAMPS) return LAMPS;
  const out = [], boxes = ZONES.map(zoneBox);
  let side = 1;
  for (const r of ROADS) {
    if (!['motorway', 'trunk', 'primary'].includes(r.cls)) continue;
    let carry = GAP / 2;
    for (let i = 1; i < r.pts.length; i++) {
      const [ax, ay] = r.pts[i - 1], [bx, by] = r.pts[i], len = Math.hypot(bx - ax, by - ay); if (len < 1) continue;
      const ux = (bx - ax) / len, uy = (by - ay) / len;
      for (let d = carry; d < len; d += GAP) {
        side = -side;
        const x = Math.round(ax + ux * d - uy * SIDE * side), y = Math.round(ay + uy * d + ux * SIDE * side);
        if (blocked(x, y, 10) || waterDist(x, y) < 20 || Math.hypot(x - SPAWN.x, y - SPAWN.y) < PLAZA_R + 40) continue;
        if (inRect(x, y, TEMPLE_GROUND, 50) || boxes.some((z) => inRect(x, y, z, 30)) || STALLS.some((st) => inRect(x, y, st, 50))) continue;
        out.push({ x, y });
      }
      carry = ((carry - len) % GAP + GAP) % GAP; if (carry === 0) carry = GAP;
    }
  }
  LAMPS = out;
  return out;
}

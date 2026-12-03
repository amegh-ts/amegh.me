// lamps.js: where the lamp posts stand: along the long roads, on alternate sides, clear of buildings, water, bridges and the plaza.
// The 3D view builds them; the map blueprint checks them against everything else.
import { PATHS, WATER, BRIDGES, SPAWN, PLAZA_R, ZONES, STALLS, SIGNS, ARCHES, TEMPLE_GROUND, blocked, waterDist } from '../core/room-core.js';

const inRect = (x, y, r, m = 0) => x > r.x - m && x < r.x + r.w + m && y > r.y - m && y < r.y + r.h + m;
let LAMPS = null;
export function lampPositions() {
  if (LAMPS) return LAMPS;
  const out = [];
  for (const sg of PATHS) {
    const len = Math.hypot(sg[2] - sg[0], sg[3] - sg[1]);
    if (len < 700) continue;
    const ux = (sg[2] - sg[0]) / len, uy = (sg[3] - sg[1]) / len;
    for (let d = 300, side = 1; d < len - 200; d += 720, side *= -1) {
      const x = sg[0] + ux * d - uy * 54 * side, y = sg[1] + uy * d + ux * 54 * side;
      if (blocked(x, y, 10) || waterDist(x, y) < 20 || BRIDGES.some((b) => inRect(x, y, b, 20)) || Math.hypot(x - SPAWN.x, y - SPAWN.y) < PLAZA_R + 40) continue;
      if (inRect(x, y, TEMPLE_GROUND, 50) || ZONES.some((z) => inRect(x, y, z, 60)) || STALLS.some((st) => inRect(x, y, st, 50)) || SIGNS.some((s) => Math.abs(s.x - x) < 100 && y > s.y - 100 && y < s.y + 80) || ARCHES.some((a) => Math.hypot(a.x - x, a.y - y) < 110)) continue;
      out.push({ x, y });
    }
  }
  LAMPS = out;
  return out;
}

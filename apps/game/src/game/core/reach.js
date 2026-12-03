// reach.js: what each placed thing really looks like (not just its solid footprint), so nothing else is put where its sign, garden or
// shelter pole stands. [left, up, right, down] margins around the footprint. Used by the world and by scripts/build-layout.mjs.
export const ZONE_REACH = {
  oppam: [40, 20, 40, 22], 'club-travalet': [95, 10, 180, 10], 'finance-app': [62, 50, 75, 16], unitide: [95, 30, 110, 16],
  guestbook: [3, 26, 3, 6], chai: [12, 4, 12, 14], scores: [0, 0, 0, 14],
  church: [10, 100, 10, 10], tnt: [20, 64, 20, 22], thali: [10, 70, 10, 20], mishkal: [5, 58, 5, 8], lighthouse: [10, 236, 10, 12], beypore: [12, 40, 12, 20],
};
export function zoneBox(z) {
  if (z.kind === 'stand') { const cx = z.x + z.w / 2, cy = z.y + z.h / 2; return { x: cx - 46, y: cy - 40, w: 92, h: 62 }; }
  if (z.kind === 'busstop') return z.side === 'w' ? { x: z.x - 24, y: z.y - 30, w: z.w + 28, h: z.h + 36 } : { x: z.x - 4, y: z.y - 30, w: z.w + 38, h: z.h + 36 };
  const r = ZONE_REACH[z.id] || [0, 0, 0, 0];
  return { x: z.x - r[0], y: z.y - r[1], w: z.w + r[0] + r[2], h: z.h + r[1] + r[3] };
}

// What is solid about a placed thing. Each object owns its own collision: the places that walk-through-able bits (an auto stand is just the
// parked auto, not the whole bay) say so here, so the collision always belongs to the object it came from and moves with it.
export function solidsOf(o) {
  if (o.kind === 'stand') { const cx = o.x + o.w / 2, cy = o.y + o.h / 2; return [{ x: Math.round(cx - 40), y: Math.round(cy - 20), w: 80, h: 40 }]; }
  return [{ x: o.x, y: o.y, w: o.w, h: o.h }];
}

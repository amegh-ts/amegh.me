/* where each stop rests on the page. Measuring makes the browser lay the page out, so it is done once and kept
   until something says the page has changed */

export function makeAnchors(measure: () => number[]) {
  let kept: number[] | null = null;
  return {
    get: () => (kept ??= measure()),
    drop() {
      kept = null;
    },
  };
}

/** scroll position `y` in stops, resting at whole numbers. The first and last 14% between two stops belong to them */
export function stationAt(anchors: readonly number[], y: number) {
  for (let i = 1; i < anchors.length; i++) {
    const a = anchors[i - 1],
      b = anchors[i];
    if (y <= b) return i - 1 + Math.max(0, Math.min(1, ((y - a) / Math.max(1, b - a) - 0.14) / 0.72));
  }
  return anchors.length - 1;
}

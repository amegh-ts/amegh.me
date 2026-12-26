/* the sums of the read-out, from plain time stamps */

/** frames per second and the longest wait between two frames, over the last `span` ms of frame stamps */
export function frameStats(stamps: readonly number[], span = 1000) {
  const last = stamps[stamps.length - 1];
  let first = stamps.length - 1;
  while (first > 0 && last - stamps[first - 1] <= span) first--;
  const frames = stamps.length - 1 - first;
  if (frames < 1) return {fps: 0, worst: 0};
  let worst = 0;
  for (let i = first + 1; i < stamps.length; i++) worst = Math.max(worst, stamps[i] - stamps[i - 1]);
  return {fps: Math.round((frames * 1000) / (last - stamps[first])), worst: Math.round(worst * 10) / 10};
}

/** drops stamps that are too old to matter, keeping one before the span */
export function trim(stamps: number[], span = 1000) {
  const last = stamps[stamps.length - 1];
  while (stamps.length > 2 && last - stamps[1] > span) stamps.shift();
  return stamps;
}

type Point = {x: number; y: number; z: number};

/** city units per real second */
export function speedOf(from: Point, to: Point, milliseconds: number) {
  if (milliseconds <= 0) return 0;
  return (Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z) * 1000) / milliseconds;
}

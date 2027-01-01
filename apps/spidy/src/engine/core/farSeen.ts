/* the original's choice of what a far copy draws, held much harder: physical paint costs more than cel paint, and air
   with haze in it hides small things sooner. A part under a dozen pixels across from everywhere it is seen from, or
   lost in the haze, is left out. A phone's picture is judged like any other */
import * as THREE from 'three';

/** pixels across below which a part is left out: as a rule, for an outline, and on a weak machine */
const LEAST = 12,
  OUTLINE = 16,
  /* more would be seen arriving with the whole thing */
  WEAK = 16;
/** how far the camera strays from the straight way between two stops */
const STRAY = 12;
/** from here on the haze leaves nothing to see */
const GONE = 330;

export interface Eyes {
  /** a phone draws every part: its picture is small, and nothing left out there goes unseen */ all: boolean;
  /** where each stop is */ stops: number[][];
  /** the picture, in pixels and degrees */ view: {height: number; fov: number};
  /** where a thing stands, in stops, and how near he comes before it is shown whole: as a rule, and on a weak
      machine */
  home: (root: THREE.Object3D) => [at: number, near: number, nearWeak: number];
}

const way = new THREE.Line3(),
  near = new THREE.Vector3();

/** how close the camera comes to `point` while the stop `i` is the nearest one and the copy of a thing at `at` is
    on show: only when he is `gap` stops or more from it */
function closest(stops: number[][], point: THREE.Vector3, i: number, at: number, gap: number) {
  const from = Math.max(0, i - 0.5),
    to = Math.min(stops.length - 1, i + 0.5);
  let best = Infinity;
  for (const [a, b] of [
    [from, Math.min(to, at - gap)],
    [Math.max(from, at + gap), to],
  ])
    /* a stretch never runs past a stop without turning there */
    for (let s = a; s <= b;) {
      const k = Math.min(stops.length - 2, Math.floor(s)),
        end = Math.min(b, k + 1),
        on = (t: number, v: THREE.Vector3) => v.fromArray(stops[k]).lerp(near.fromArray(stops[k + 1]), t - k);
      on(s, way.start);
      on(end, way.end);
      best = Math.min(best, way.closestPointToPoint(point, true, near).distanceTo(point));
      if (end >= b) break;
      s = end;
    }
  return best;
}

/** one bit for each stop from which the part in `sphere` shows, and above those the same for a weak machine */
export function seenFrom(
  {stops, view}: Eyes,
  [at, gap, gapWeak]: ReturnType<Eyes['home']>,
  {center, radius}: THREE.Sphere,
  outline: boolean,
  /** pixels across to be worth it on a weak machine, or to the one asking */
  weak = WEAK,
) {
  const n = stops.length,
    /* pixels across at one unit away */
    scale = (radius * (view.height || 900)) / Math.tan(THREE.MathUtils.degToRad(view.fov / 2));
  const shows = (i: number, within: number, least: number) => {
    const d = closest(stops, center, i, at, within) - STRAY - radius;
    return d <= GONE && scale / Math.max(1, d) >= least;
  };
  let mask = 0;
  for (let i = 0; i < n; i++) {
    if (shows(i, gap, outline ? OUTLINE : LEAST)) mask |= 1 << i;
    if (shows(i, gapWeak, weak)) mask |= 1 << (i + n);
  }
  return mask;
}

/** how large one pixel is, in the city's units, at the nearest the camera ever comes to the part while its copy shows */
export function pixelAt({stops, view}: Eyes, [at, gap]: ReturnType<Eyes['home']>, {center, radius}: THREE.Sphere) {
  let d = Infinity;
  for (let i = 0; i < stops.length; i++) d = Math.min(d, closest(stops, center, i, at, gap));
  return (
    Math.max(1, d - STRAY - radius) / ((view.height || 900) / 2 / Math.tan(THREE.MathUtils.degToRad(view.fov / 2)))
  );
}

/* the clock of a scene that plays by itself: once. Whoever is beaten stays beaten, and what is
   mended stays mended, until the page is opened again */
let heard = false;
/** runs `step` and tells whether a scene that was stepped inside it is playing, so no stop has to report it */
export function playingIn(step: () => void) {
  heard = false;
  step();
  return heard;
}
export function makeShow(length: number, cues: [number, () => void][] = []) {
  let clock = length + 1,
    played = false;
  return {
    /** seconds into the scene; past `length` nothing happens */ get clock() {
      return clock;
    },
    /** `near`: he is here and free to see it. A scene that has begun plays to its end */
    step(dt: number, near: boolean) {
      const before = clock;
      if (clock < length + 1) clock += dt;
      else if (near && !played) {
        clock = 0;
        played = true;
      }
      if (near) for (const [at, play] of cues) if (before < at && clock >= at) play();
      if (clock < length) heard = true;
      return clock;
    },
    /** the visitor left in the middle: it counts as over */
    finish() {
      if (played) clock = length + 1;
    },
  };
}
/** seconds since the last call, for scenes that only get the running time */
export function makeDelta() {
  let last: number | null = null;
  return (time: number) => {
    const dt = last === null ? 0 : Math.min(0.1, Math.max(0, time - last));
    last = time;
    return dt;
  };
}

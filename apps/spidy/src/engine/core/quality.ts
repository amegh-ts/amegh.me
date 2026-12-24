/* keeps the frame rate up on slow machines by drawing fewer pixels */
export function makeQuality(sharp: number, changed: () => void) {
  let slow = 0,
    frames = 0,
    heavy = 0,
    calm = 0,
    raised = false;
  const quality = {
    ratio: sharp,
    /** 0 is full quality; from 2 on the picture skips the print pass */ level: 0,
    /** too slow twice in a row: fewer pixels. Fast again for a good while: sharpness comes back, but only once,
        so it never flickers between the two */
    measure(milliseconds: number) {
      slow += milliseconds;
      if (++frames < 80) return;
      const mean = slow / frames;
      slow = frames = 0;
      if (mean > 27) {
        calm = 0;
        if (++heavy >= 2 && quality.level < 3) {
          quality.level++;
          heavy = 0;
          quality.ratio = Math.max(0.7, quality.ratio * (quality.level === 1 ? 0.75 : 0.85));
          changed();
        }
      } else {
        heavy = 0;
        if (mean < 18.5 && quality.level > 0 && !raised && ++calm >= 8) {
          raised = true;
          quality.level = 0;
          quality.ratio = sharp;
          changed();
        }
      }
    },
  };
  return quality;
}

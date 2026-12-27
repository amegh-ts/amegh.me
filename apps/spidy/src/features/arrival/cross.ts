/* the crossing from amegh.me. Its footer portal swallows its page with four jagged rings on ink and then comes here:
   the same rings are carried on, from the same place and the same drawing. `#portal=x,y,i` says where and which: x and
   y as shares of the window, i the drawing it left at. The first moments are painted by the script in index.html,
   which reads the address the same way */
export type Cross = {
  x: number;
  y: number;
  /* the drawing that was on the screen at `at`, ms since 1970; twelve more a second since */
  i: number;
  at: number;
};

/** how far the rings reach, as a share of the way to the furthest corner: amegh.me's 1.6 times its opening */
export const REACH = 1.6 * 0.71;

const NUMBER = /^-?\d*\.?\d+$/;
const clamp = (v: number, most: number) => Math.min(most, Math.max(0, v));

/** `through`: the address says he came by the portal. Nonsense after it is ignored */
export function readCross(hash: string) {
  const found = /^#portal(?:=(.*))?$/.exec(hash),
    parts = found?.[1]?.split(',') ?? [],
    good = parts.length === 3 && parts.every(p => NUMBER.test(p));
  return {
    through: !!found,
    x: good ? clamp(+parts[0], 1) : 0.5,
    y: good ? clamp(+parts[1], 1) : 0.5,
    i: good ? Math.round(clamp(+parts[2], 120)) : 9,
  };
}

export const drawingAt = (cross: Cross, now: number) =>
  cross.i + Math.max(0, Math.floor(((now - cross.at) * 12) / 1000));

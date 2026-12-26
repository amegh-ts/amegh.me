/* where a balloon goes: near his head, clear of his face, his body, the card and the menu, inside the window */

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
export interface Ask {
  /** half sizes of the balloon */ a: number;
  b: number;
  head: [number, number];
  radius: number;
  window: {width: number; height: number};
  /** things that must stay readable */ keep: Box[];
  /** the choice of the last frame */ last: number | null;
}
export interface Spot {
  x: number;
  y: number;
  choice: number;
}

/* directions from his head, the best first: up and to a side, straight up, level, low */
const WAYS = [-50, -130, -28, -152, -90, -8, -172, 25, 155, 45, 135, 65, 115].map(d => (d * Math.PI) / 180);
/* beside his head, from a little above it to well below: how far down, in head radii */
const BESIDE = [-2, -1, 0, 1, 2, 3.5, 5];
const EDGE = 8;

export const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
  Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

/** his chest, arms and hips: 1.4 head widths wide and 3 head heights down from his chin */
export const torso = ([hx, hy]: [number, number], radius: number): Box => ({
  left: hx - radius * 1.4,
  top: hy + radius,
  right: hx + radius * 1.4,
  bottom: hy + radius * 7,
});

/** the places worth trying, each with what it costs to settle for it */
function wishes({a, b, head, radius, window}: Ask) {
  const [hx, hy] = head,
    list: {x: number; y: number; cost: number; way: number}[] = [],
    /* toward the roomier side of the window */
    roomy = (side: number) => (side === Math.sign(hx - window.width / 2) ? 14 : 0);
  WAYS.forEach((angle, i) => {
    for (const reach of [1, 1.7]) {
      const c = Math.cos(angle),
        s = Math.sin(angle),
        far = (radius + 20) * reach;
      list.push({
        x: hx + c * (far + a * Math.abs(c)),
        y: hy + s * (far + b * Math.abs(s)),
        cost: i * 9 + (reach - 1) * 60 + roomy(Math.sign(c)),
        way: i,
      });
    }
  });
  /* just past his face or past his body, for when the angles all miss a narrow gap */
  [-1, 1].forEach((side, j) => {
    BESIDE.forEach((down, k) => {
      const y = hy + down * radius,
        past = radius * (y + b > hy + radius ? 1.4 : 1.15);
      list.push({
        x: hx + side * (past + a + 2),
        y,
        cost: 110 + Math.abs(down) * 8 + roomy(side),
        way: WAYS.length + j * BESIDE.length + k,
      });
    });
  });
  /* under his body, over legs and feet: the last place before saying nothing */
  list.push({x: hx, y: hy + radius * 7 + b + 2, cost: 400, way: WAYS.length + BESIDE.length * 2});
  return list;
}

/** null when every place would cover something: then he holds his tongue */
export function place(ask: Ask): Spot | null {
  const {a, b, head, radius, window, keep, last} = ask;
  const [hx, hy] = head,
    r = radius * 1.15;
  const face = {left: hx - r, top: hy - r, right: hx + r, bottom: hy + r};
  const clear = [face, torso(head, radius), ...keep];
  let best: (Spot & {score: number}) | null = null;
  for (const wish of wishes(ask)) {
    const x = Math.max(EDGE + a, Math.min(window.width - EDGE - a, wish.x)),
      y = Math.max(EDGE + b, Math.min(window.height - EDGE - b, wish.y));
    const box = {left: x - a, top: y - b, right: x + a, bottom: y + b};
    if (clear.some(k => overlap(box, k) > 0)) continue;
    const score = Math.hypot(x - wish.x, y - wish.y) * 2 + wish.cost - (wish.way === last ? 45 : 0);
    if (!best || score < best.score) best = {x, y, choice: wish.way, score};
  }
  return best;
}

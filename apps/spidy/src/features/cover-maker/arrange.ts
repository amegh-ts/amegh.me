/* where everybody stands on a cover. Any pose fits any villain, because the pose is measured first and then given
   the room its layout leaves it. Only numbers here: u and v are shares of the sheet's width and height */
export const MEETS = [
  {name: 'Looming', id: 'loom'},
  {name: 'Face off', id: 'face'},
  {name: 'Split', id: 'split'},
  {name: 'In the sky', id: 'sky'},
  {name: 'Panels', id: 'panels'},
] as const;
export type Meet = (typeof MEETS)[number]['id'];
type Pair = readonly [number, number];
/** left, top, right, bottom */
export type Box = readonly [number, number, number, number];

/** what he covers in one pose at zoom 1, measured from the middle of the sheet in sheet widths */
export interface Shape {
  box: Box;
  /** middles of the small squares he fills */ cells: readonly Pair[];
  /** side of a square */ cell: number;
}
/** his size and place on top of the camera of the pose; x and y in sheet widths */
export interface Seat {
  zoom: number;
  x: number;
  y: number;
}
export interface Foe {
  face: Pair;
  /** above 1 is nearer */ close: number;
  /** mirrored, so that he always looks at the hero */ flip: boolean;
  /** radius of his head in sheet widths */ head: number;
}
export interface Arranged {
  meet: Meet | null;
  /** the villain's side of the sheet */ side: 1 | -1;
  /** free picture between title and foot */ area: Box;
  seat: Seat;
  foe: Foe | null;
  /** the point the backdrop is drawn around */ focus: Pair;
  /** two small panels: the villain, and the hero's eyes */ insets: readonly Box[];
}
export interface Wanted {
  w: number;
  h: number;
  meet: Meet | null;
  titled: boolean;
  rows: number;
  shape: Shape | null;
  side: 1 | -1;
  /** he stands on a roof, so his feet go to the foot of the picture */ roof: boolean;
  /** he hangs head down */ hang: boolean;
  /** head radius of the villain at `close` 1, in sheet widths */ head: number;
}

/** the camera draws the middle of the picture this much lower than the middle of the sheet */
export const DROP = 0.085;
const mirror = (b: Box): Box => [1 - b[2], b[1], 1 - b[0], b[3]];

/* for each layout: the villain's face, how near he is, and the hero's room. Height counts from title to foot */
const PLANS: Record<Meet, {face: Pair; close: number; room: Box}> = {
  loom: {face: [0.5, 0.15], close: 0.98, room: [0.1, 0.44, 0.9, 1]},
  face: {face: [0.77, 0.2], close: 1, room: [0.03, 0.2, 0.62, 1]},
  split: {face: [0.75, 0.3], close: 1.4, room: [0.02, 0.14, 0.56, 1]},
  sky: {face: [0.62, 0.24], close: 2, room: [0.06, 0.42, 0.72, 1]},
  panels: {face: [0.8, 0.2], close: 1, room: [0.02, 0.1, 0.66, 1]},
};

const LEAST = 0.66;
export function fit(shape: Shape, room: Box, tall: number, low: boolean): Seat {
  const [l, t, r, b] = shape.box,
    [x0, y0, x1, y1] = room,
    whole = Math.min((x1 - x0) / (r - l), ((y1 - y0) * tall) / (b - t), 1.35),
    /* a standing man would become tiny: rather let the sheet cut him at the knees */
    zoom = low ? Math.max(whole, Math.min(LEAST, (x1 - x0) / (r - l), ((y1 - y0) * tall) / (b - t) / 0.7)) : whole;
  const over = (b - t) * zoom - (y1 - y0) * tall,
    cy = low ? y1 * tall - b * zoom + Math.max(0, over) : ((y0 + y1) / 2) * tall - ((t + b) / 2) * zoom;
  return {zoom, x: (x0 + x1) / 2 - 0.5 - ((l + r) / 2) * zoom, y: cy - (0.5 + DROP) * tall};
}

export function arrange(o: Wanted): Arranged {
  const wall = o.h > 1500,
    tall = o.h / o.w,
    two = o.titled && o.rows > 1,
    top = wall ? (o.titled ? (two ? 0.465 : 0.425) : 0.22) : o.titled ? (two ? 0.385 : 0.335) : 0.09,
    area: Box = [0.03, top, 0.97, wall ? 0.85 : 0.93],
    down = (v: number) => top + v * (area[3] - top);
  if (!o.meet || !o.shape) {
    /* alone he keeps the picture his pose was made for; under a long title he gives way a little */
    const sink = (wall ? (o.titled ? 0.27 : 0.12) : o.titled ? 0 : -0.07) + (two && !o.hang ? 0.05 : 0);
    return {
      meet: null,
      side: o.side,
      area,
      seat: {zoom: two ? 0.92 : o.titled ? 1 : 1.1, x: 0, y: sink},
      foe: null,
      focus: [0.5, 0.55],
      insets: [],
    };
  }
  const plan = PLANS[o.meet],
    turned = o.side < 0,
    room: Box = [plan.room[0], down(plan.room[1]), plan.room[2], down(plan.room[3])],
    face: Pair = [turned ? 1 - plan.face[0] : plan.face[0], down(plan.face[1])],
    seat = fit(o.shape, turned ? mirror(room) : room, tall, o.roof);
  const insets: Box[] =
    o.meet === 'panels'
      ? [
          [0.62, down(0.03), 0.955, down(0.44)],
          [0.66, down(0.49), 0.955, down(0.7)],
        ]
      : [];
  return {
    meet: o.meet,
    side: o.side,
    area,
    seat,
    foe: {face, close: plan.close, flip: turned, head: o.head * plan.close},
    focus: o.meet === 'panels' || o.meet === 'split' ? [turned ? 0.64 : 0.36, 0.58] : [face[0], face[1] + 0.06],
    insets: turned ? insets.map(mirror) : insets,
  };
}

/** something on the sheet that a word should not cover; `cost` 1 for a full overlap counts as much as he does */
export interface Block {
  box: Box;
  cost: number;
}
/** what is taken already: the title, the foot, the villain and his face, the panels */
export const taken = (a: Arranged, h: number, w: number): Block[] => {
  const out: Block[] = a.insets.map(box => ({box, cost: 5}));
  if (a.foe && a.meet !== 'panels') {
    const [u, v] = a.foe.face,
      r = a.foe.head,
      s = (r * w) / h;
    out.push({box: [u - r, v - s, u + r, v + s], cost: 7});
    out.push({box: [u - r * 1.7, v + s, u + r * 1.7, v + s * 4], cost: 0.7});
  }
  return out;
};

/** the best free place for something `size` large. Returns its middle */
export function findRoom(
  size: Pair,
  a: Arranged,
  shape: Shape | null,
  tall: number,
  blocks: readonly Block[],
  near: Pair,
  pull = 0.6,
): Pair {
  const [sw, sh] = size,
    [x0, y0, x1, y1] = a.area,
    seat = a.seat;
  const his = (shape?.cells ?? []).map(
      ([x, y]) => [0.5 + x * seat.zoom + seat.x, 0.5 + DROP + (y * seat.zoom + seat.y) / tall] as Pair,
    ),
    share = ((shape?.cell ?? 0) * seat.zoom) ** 2 / tall / (sw * sh);
  let best = Infinity,
    at: Pair = [(x0 + x1) / 2, (y0 + y1) / 2];
  const left = x0 + sw / 2,
    top = y0 + sh / 2,
    STEPS = 22;
  for (let i = 0; i <= STEPS; i++)
    for (let j = 0; j <= STEPS; j++) {
      const u = left + ((x1 - sw / 2 - left) * i) / STEPS,
        v = top + ((y1 - sh / 2 - top) * j) / STEPS;
      let cost = Math.hypot(u - near[0], (v - near[1]) * tall) * pull;
      for (const [x, y] of his) if (Math.abs(x - u) < sw / 2 && Math.abs(y - v) < sh / 2) cost += share * 3.5;
      for (const b of blocks) {
        const over =
          Math.max(0, Math.min(b.box[2], u + sw / 2) - Math.max(b.box[0], u - sw / 2)) *
          Math.max(0, Math.min(b.box[3], v + sh / 2) - Math.max(b.box[1], v - sh / 2));
        /* a small face under a large word is still a face covered */
        cost += (over / Math.min(sw * sh, (b.box[2] - b.box[0]) * (b.box[3] - b.box[1]))) * b.cost;
      }
      if (cost < best) {
        best = cost;
        at = [u, v];
      }
    }
  return at;
}

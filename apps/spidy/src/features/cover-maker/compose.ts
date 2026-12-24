/* from what was picked to a sheet ready for the press: where everybody stands, where the words go, which colours */
import {arrange, DROP, findRoom, MEETS, taken, type Block} from './arrange';
import type {Choices} from './choices';
import {ACTS, PLACES, SIZES} from './looks';
import {lineFor, tintsFor, voiceOf} from './match';
import {blow, type Balloon} from './print/balloon';
import {twoRows} from './print/lettering';
import type {Sheet} from './print/sheet';
import {RIVALS} from './rivals';
import type {Studio, View} from './studio';

export interface Words {
  /** null: no title at all */ title: string | null;
  line: string | null;
}
interface Pictures {
  art: HTMLImageElement | null;
  bomb: HTMLCanvasElement | null;
  face: HTMLCanvasElement | null;
}

export interface Composed {
  sheet: Sheet;
  view: Omit<View, 'turn' | 'tilt'>;
  /** the title goes over him */ ahead: boolean;
}
export function compose(c: Choices, words: Words, studio: Studio | null, pictures: Pictures): Composed {
  const {w, h} = SIZES[c.size],
    act = ACTS[c.act],
    who = studio ? RIVALS[c.rival].who : null,
    rival = who ? c.rival : 0,
    name = words.title === null ? '' : words.title.trim() || c.called,
    two = twoRows(name),
    shape = studio?.shape(act) ?? null;
  const plan = arrange({
    w,
    h,
    meet: who ? MEETS[c.meet].id : null,
    titled: !!name,
    rows: two ? 2 : 1,
    shape,
    side: act.aim ?? 1,
    roof: !!act.roof,
    hang: !!act.hang,
    head: who ? (who.face[2] / who.high) * 1.25 : 0,
  });
  const voice = voiceOf(c.voice, rival),
    line = words.line === null ? '' : words.line.trim() || lineFor(voice, rival, c.act),
    tall = h / w,
    blocks: Block[] = taken(plan, h, w),
    foot = plan.area[3];
  /* face, caption and barcode at the foot */
  blocks.push(
    {box: [0, foot - 0.105, line && !voice ? 0.72 : 0.18, 1], cost: 3},
    {box: [0.77, foot - 0.105, 1, 1], cost: 3},
  );
  /* stickers that always sit in the same spot */
  const lies = (name: string, ...box: [number, number, number, number]) => {
    if (c.extras.includes(name)) blocks.push({box, cost: 4});
  };
  lies('Web splat', 0, foot - 0.36, 0.31, foot - 0.12);
  lies('Pumpkin bombs', 0.03, foot - 0.33, 0.27, foot - 0.13);
  lies('Seal', 0, foot - 0.24, 0.17, foot - 0.1);
  lies('Price burst', 0.75, foot - 0.23, 1, foot - 0.06);
  const {seat} = plan,
    head = studio?.headAt(act);
  let balloon: Balloon | null = null,
    his: readonly [number, number, number] = [0.5, 0.5, 0.05];
  if (head) {
    const [x, y, r] = head;
    his = [0.5 + x * seat.zoom + seat.x, 0.5 + DROP + (y * seat.zoom + seat.y) / tall, r * seat.zoom];
    const [u, v, k] = his;
    blocks.push({box: [u - k, v - k / tall, u + k, v + k / tall], cost: 7});
  }
  if (line && voice && shape && head) {
    const b = blow(line),
      /* a little air round it */
      size = [(b.w + 26) / w, (b.h + 26) / h] as const,
      from = voice === 2 && plan.foe && plan.meet !== 'panels' ? plan.foe : null,
      inset = voice === 2 && plan.meet === 'panels' ? plan.insets[0] : null,
      mouth: readonly [number, number, number] = from
        ? [from.face[0], from.face[1], from.head]
        : inset
          ? [(inset[0] + inset[2]) / 2, (inset[1] + inset[3]) / 2, 0.12]
          : his;
    const [u, v] = findRoom(size, plan, shape, tall, blocks, [mouth[0], mouth[1]], 1.1);
    balloon = {
      ...b,
      x: u * w,
      y: v * h,
      ...(voice === 2 && who ? {glow: who.glow, head: [mouth[0] * w, mouth[1] * h, mouth[2] * w] as const} : {}),
    };
    blocks.push({box: [u - size[0] / 2, v - size[1] / 2, u + size[0] / 2, v + size[1] / 2], cost: 9});
  }
  const near = [0.5 + seat.x, 0.56] as const,
    shout = c.sound ? findRoom([0.4, 0.23 * (1.25 / tall)], plan, shape, tall, blocks, near, 0.25) : null;
  const eyes = pictures.face;
  return {
    sheet: {
      w,
      h,
      name,
      line: voice ? '' : line,
      place: PLACES[c.place],
      art: pictures.art,
      print: c.print,
      title: c.title,
      tint: c.tint ?? tintsFor(rival, c.place)[0],
      rival: null,
      closeups: plan.insets.length ? [null, eyes] : [],
      glow: who?.glow,
      bomb: c.extras.includes('Pumpkin bombs') ? pictures.bomb : null,
      extras: c.extras,
      sound: c.sound,
      shout: shout && [shout[0] * w, shout[1] * h],
      rush: act.rush,
      plan,
      balloon,
    },
    view: {act, place: PLACES[c.place], ...seat},
    ahead: two && !!act.hang && !who,
  };
}

/** adds the villain, drawn `k` times as sharp as the sheet is wide */
export function cast(s: Sheet, studio: Studio | null, rival: number, k: number): Sheet {
  const {foe, insets, meet} = s.plan;
  if (!foe || !studio) return s;
  if (meet !== 'panels')
    return {...s, rival: studio.rivals.shoot(rival, Math.round(s.w * k), Math.round(s.h * k), foe)};
  const [l, t, r, b] = insets[0],
    iw = Math.round((r - l) * s.w * k),
    ih = Math.round((b - t) * s.h * k),
    /* his head fills a good third of the panel */
    close = (0.24 / foe.head) * foe.close * (ih / iw < 1.25 ? 1 : 1.1);
  return {
    ...s,
    closeups: [studio.rivals.shoot(rival, iw, ih, {face: [0.5, 0.42], close, flip: foe.flip}), s.closeups[1]],
  };
}

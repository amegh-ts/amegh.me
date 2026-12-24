/* the small pictures on the buttons: each shows the real thing, drawn by the same code as the cover */
import {arrange} from './arrange';
import {cast, compose} from './compose';
import {ACTS, PLACES, TINTS} from './looks';
import {backdrop} from './print/backdrop';
import {lettering} from './print/lettering';
import {front} from './print/front';
import {behind, between, masthead, noise, press} from './print/press';
import {dots, sheet, type Sheet} from './print/sheet';
import {EXTRAS, senses} from './stickers';
import {STORIES} from './stories';
import {noiseWord, SOUNDS} from './stickers/sounds';
import type {Studio} from './studio';
import {REST} from './usePosing';

export const THUMB = {w: 180, h: 144},
  COVER = {w: 216, h: 270};
type Paint = (to: CanvasRenderingContext2D) => void | Promise<void>;

const BARE: Sheet = {
  w: 1080,
  h: 1350,
  name: '',
  line: '',
  place: PLACES[0],
  art: null,
  print: 0,
  title: 0,
  tint: 0,
  rival: null,
  bomb: null,
  extras: [],
  sound: 0,
  shout: null,
  closeups: [],
  balloon: null,
  plan: arrange({
    w: 1080,
    h: 1350,
    meet: null,
    titled: false,
    rows: 1,
    shape: null,
    side: 1,
    roof: false,
    hang: false,
    head: 0,
  }),
};
const ground = (g: CanvasRenderingContext2D, color = '#8c1628') => {
  g.fillStyle = color;
  g.fillRect(0, 0, THUMB.w, THUMB.h);
  dots(g, 0, 0, THUMB.w, THUMB.h, 9, 'rgba(13,11,26,.4)', (_, v) => 0.25 + v * 0.6);
};

export function makeThumbs(studio: Studio | null, picture: (src: string) => Promise<HTMLImageElement>) {
  const kept = new Map<string, HTMLCanvasElement>();
  let bomb: HTMLCanvasElement | null = null;
  /** draws once, then copies */
  const once =
    (key: string, paint: Paint, size = THUMB): ((to: HTMLCanvasElement) => Promise<void>) =>
    async to => {
      let c = kept.get(key);
      if (!c) {
        c = sheet(size.w, size.h);
        await paint(c.getContext('2d')!);
        kept.set(key, c);
      }
      to.getContext('2d')!.drawImage(c, 0, 0);
    };
  const pumpkin = () => (bomb ||= studio?.rivals.pumpkin(420) ?? null);
  return {
    /** one bomb for every cover and button */ pumpkin,
    /** a whole cover, small */
    story: (i: number, face: HTMLCanvasElement | null) =>
      once(
        'story' + i,
        async g => {
          const c = STORIES[i],
            {art} = PLACES[c.place],
            k = (COVER.w * 2) / 1080,
            made = compose(c, {title: '', line: ''}, studio, {
              art: art ? await picture(art) : null,
              bomb: pumpkin(),
              face,
            }),
            s = cast(made.sheet, studio, c.rival, k),
            out = sheet(1, 1),
            layers = {
              back: behind(s, k),
              title: masthead(s, k),
              middle: between(s, k),
              noise: noise(s, k),
              front: front(s, k, face),
            },
            hero = studio?.render({...made.view, turn: 0, tilt: 0}, s.w * k, s.h * k) ?? null,
            at = studio?.head();
          press(out, s, layers, hero, k, made.ahead, at ? [at[0] * s.w, at[1] * s.h, at[2] * s.w] : null);
          g.imageSmoothingQuality = 'high';
          g.drawImage(out, 0, 0, COVER.w, COVER.h);
        },
        COVER,
      ),
    act: (i: number) =>
      once('act' + i, g => {
        g.clearRect(0, 0, THUMB.w, THUMB.h);
        if (studio)
          g.drawImage(studio.render({act: ACTS[i], place: PLACES[3], ...REST, zoom: 1.02, y: -0.03}, 180, 180), 0, -12);
      }),
    place: (i: number) =>
      once('place' + i, async g => {
        const p = PLACES[i],
          art = p.art ? await picture(p.art) : null,
          k = THUMB.w / 1020;
        g.scale(k, k);
        g.translate(-30, p.art ? -230 : -330);
        backdrop(g, {...BARE, place: p, art});
      }),
    rival: (i: number) =>
      once('rival' + i, g => {
        ground(g);
        const c = studio?.rivals.shoot(i, THUMB.w, THUMB.h, {face: [0.52, 0.4], close: 1.05});
        if (c) g.drawImage(c, 0, 0);
      }),
    sound: (i: number) =>
      once('sound' + i, g => {
        ground(g);
        const s = SOUNDS[i];
        if (s) noiseWord(g, s, THUMB.w / 2, THUMB.h / 2, THUMB.w * 0.74, -0.12);
      }),
    extra: (i: number, face: HTMLCanvasElement | null) =>
      once('extra' + i, g => {
        const e = EXTRAS[i],
          [x, y, w] = e.crop;
        ground(g);
        if (e.name === 'Webbed title') {
          g.drawImage(lettering('WEB', 0, 520, 420, 0.5, TINTS[0], true), 4, 2, THUMB.w - 8, THUMB.h - 4);
          return;
        }
        if (e.name === 'Spider sense') {
          if (face) g.drawImage(face, 42, 36, 104, 104);
          senses(g, 94, 80, 31);
          return;
        }
        g.scale(THUMB.w / w, THUMB.w / w);
        g.translate(-x, -y);
        const s = {...BARE, extras: [e.name], bomb: pumpkin()};
        for (const layer of ['sky', 'back', 'middle', 'front', 'top'] as const) e.on[layer]?.(g, s);
      }),
  };
}
export type Thumbs = ReturnType<typeof makeThumbs>;

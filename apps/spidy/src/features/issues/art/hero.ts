/* pictures of the hero for the panels, taken with the cover maker's camera once the issue is already on screen */
import {useEffect, useState} from 'react';
import type {IssueId} from '@/content/issues/types';

export interface Shot {
  act: string;
  /** 0 night, 1 dusk, 2 dawn, 3 noon */ light: number;
  turn?: number;
  tilt?: number;
}
export type Pictures = Record<string, string>;

const kept = new Map<IssueId, Pictures>(),
  coming = new Map<IssueId, Promise<Pictures | null>>();
/* one camera at a time: each has a WebGL context of its own, given back when it stops */
let queue: Promise<unknown> = Promise.resolve();

async function take(shots: Record<string, Shot>): Promise<Pictures> {
  const [{makeStudio}, {ACTS, PLACES}] = await Promise.all([
    import('@/features/cover-maker/studio'),
    import('@/features/cover-maker/looks'),
  ]);
  const studio = await makeStudio(),
    w = 600,
    h = 750;
  const out: Pictures = {},
    c = document.createElement('canvas'),
    g = c.getContext('2d', {willReadFrequently: true})!;
  for (const [name, s] of Object.entries(shots)) {
    const act = ACTS.find(a => a.name === s.act)!;
    const drawn = studio.render(
      {act, place: PLACES[s.light], turn: s.turn ?? 0, tilt: s.tilt ?? 0, zoom: 0.74, x: 0, y: 0},
      w,
      h,
      0,
      /* no roof under him: the panel draws where he is. A thread only where the pose hangs from it */
      {bare: !act.hang && s.act !== 'Swing'},
    );
    c.width = w;
    c.height = h;
    g.drawImage(drawn, 0, 0);
    /* trimmed to what is drawn, so a panel can stand him where it likes */
    const {data} = g.getImageData(0, 0, w, h);
    let x0 = w,
      y0 = h,
      x1 = 0,
      y1 = 0;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (data[(y * w + x) * 4 + 3] > 40) {
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x);
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y);
        }
    if (x1 <= x0) continue;
    const cut = document.createElement('canvas');
    cut.width = x1 - x0 + 1;
    cut.height = y1 - y0 + 1;
    cut.getContext('2d')!.drawImage(c, -x0, -y0);
    out[name] = cut.toDataURL('image/webp', 0.9);
    /* a breath between pictures, so the city behind does not stutter */
    await new Promise(r => setTimeout(r));
  }
  studio.stop();
  return out;
}

const has3d = () => document.documentElement.matches('.gl:not(.pictures)');

/** takes the pictures of one issue, once. Also called ahead of time, when the visitor is about to open it */
export function warm(id: IssueId, shots: Record<string, Shot>): Promise<Pictures | null> {
  if (!has3d()) return Promise.resolve(null);
  let job = coming.get(id);
  if (!job) {
    job = queue
      .then(() => take(shots))
      .then(
        p => {
          kept.set(id, p);
          return p;
        },
        () => {
          coming.delete(id);
          console.warn('No pictures of the hero; the issue reads without them.');
          return null;
        },
      );
    coming.set(id, job);
    queue = job;
  }
  return job;
}

export interface HeroPictures {
  pictures: Pictures;
  /** still in the darkroom: panels hold his place */
  waiting: boolean;
}

/** without 3D the panels simply do without him */
export function useHeroShots(id: IssueId, shots: Record<string, Shot>): HeroPictures {
  const [state, setState] = useState<HeroPictures>(() => ({
    pictures: kept.get(id) ?? {},
    waiting: !kept.has(id) && has3d(),
  }));
  useEffect(() => {
    if (kept.has(id)) return;
    let gone = false;
    /* the window is on screen first */
    const wait = window.setTimeout(() => {
      void warm(id, shots).then(p => !gone && setState({pictures: p ?? {}, waiting: false}));
    }, 60);
    return () => {
      gone = true;
      clearTimeout(wait);
    };
  }, [id, shots]);
  return state;
}

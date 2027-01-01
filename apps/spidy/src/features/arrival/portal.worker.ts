/* the portal off the main thread, so that it keeps moving while the city is built */
import type {Cross} from './cross';
import {type Portal, type Size, startPortal} from './portal';

export type ToWorker =
  | {kind: 'start'; canvas: OffscreenCanvas; size: Size; cross: Cross; light: boolean; through: boolean}
  | {kind: 'size'; size: Size}
  | {kind: 'open'};
export type FromWorker = {kind: 'first'} | {kind: 'done'; frames: number; gap: number} | {kind: 'fail'};

let portal: Portal | null = null;
const say = (message: FromWorker) => postMessage(message);

onmessage = ({data}: MessageEvent<ToWorker>) => {
  try {
    if (data.kind === 'start') {
      portal = startPortal(
        data.canvas,
        data.size,
        {
          first: () => say({kind: 'first'}),
          done: stats => say({kind: 'done', ...stats}),
          fail: () => say({kind: 'fail'}),
        },
        data.cross,
        data.light,
        data.through,
      );
      if (!portal) say({kind: 'fail'});
    } else if (data.kind === 'size') portal?.size(data.size);
    else portal?.open();
  } catch {
    say({kind: 'fail'});
  }
};

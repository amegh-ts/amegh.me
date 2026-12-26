/* where the camera stands at each stop, worked out from the page: he has to fit beside, or above, that stop's card */
import type * as THREE from 'three';
import type {StopPlace} from '@/engine/core/types';
import {clamp, rad, V} from '@/engine/lib/math';

/** his height in the city */
export const TALL = 3.4;

export interface Shot {
  /** from the hero to the camera */ offset: THREE.Vector3;
  /** shift of the picture, -1 to 1 */ x: number;
  y: number;
  /** pixels from the bottom of the picture that the card under him covers, or 0 */ floor: number;
}
export interface View {
  width: number;
  height: number;
  /** phone layout: the card lies under the scene */ narrow: boolean;
  fov: number;
  shots: Shot[];
}
export const makeView = (): View => ({width: 0, height: 0, narrow: false, fov: 40, shots: []});

export function measure(view: View, canvas: HTMLCanvasElement) {
  view.width = canvas.clientWidth;
  view.height = canvas.clientHeight;
  view.narrow = view.width <= 820;
  view.fov = view.narrow ? 46 : 40;
}

export function frameStops(view: View, places: StopPlace[]) {
  const {width, height, narrow, fov} = view,
    aspect = width / height,
    tan = Math.tan(rad(fov / 2)),
    pins = document.querySelectorAll<HTMLElement>('.pin');
  view.shots = places.map((s, i) => {
    const panel = pins[i].querySelector<HTMLElement>('.panel')!;
    let share = s.share,
      room = 0,
      x = s.side * (s.beside ?? 0.46) * Math.min(1, 2 / aspect),
      floor = 0,
      drop = s.drop ?? -0.03;
    /* a phone on its side lays the card beside him, as a desktop does */
    const under = narrow && !(height <= 500 && width >= 560);
    if (under) {
      /* phones: the scene gets exactly the space left between the menu and this stop's card */
      const top = document.querySelector('nav')!.offsetHeight,
        bottom = Math.min(pins[i].offsetHeight, innerHeight) - panel.offsetHeight - 34,
        free = Math.max(110, bottom - top);
      const seen = Math.max(
        ((s.span || 3.5) * height) / free,
        TALL / (s.phoneShare * 1.2),
        ((s.wide || 0) * height) / width,
      );
      share = TALL / seen;
      room = 1 - (top * 2 + free) / height + (2 * (s.lift || 0)) / seen;
      floor = panel.offsetHeight + 20;
    } else {
      share *= aspect < 1.3 ? 0.8 : 1;
      if (narrow) {
        /* on its side: all of him between the menu with its thread and the bottom of the screen */
        const top = document.querySelector('nav')!.offsetHeight + 16;
        share = Math.min(share, (0.78 * (height - top)) / height);
        drop = -top / height;
      }
      /* beside a card: everything he works with has to fit between the card and the edge of the screen */
      const [l, r] = s.reach || [1.6, 1.6],
        edge = height < 500 ? 16 : 62,
        x0 = s.side > 0 ? panel.offsetLeft + panel.offsetWidth + 26 : 18,
        x1 = s.side > 0 ? width - edge : panel.offsetLeft - 22;
      share = Math.min(share, (Math.max(160, x1 - x0) * TALL) / (height * (l + r)));
      const unit = (height * share) / TALL,
        at = clamp(((x + 1) / 2) * width, x0 + l * unit, Math.max(x0 + l * unit, x1 - r * unit));
      x = (at / width) * 2 - 1;
    }
    const distance = TALL / (share * 2 * tan),
      a = rad(s.azimuth),
      e = rad(s.elevation);
    return {
      offset: V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(distance),
      x: under ? s.phoneShift || 0 : x,
      y: under ? room : drop,
      floor,
    };
  });
}

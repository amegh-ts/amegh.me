/* turning, moving and zooming the hero on the cover, by finger, mouse or keyboard */
import {useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject} from 'react';
import {clamp} from '@/engine/lib/math';

export const REST = {turn: 0, tilt: 0, zoom: 1, x: 0, y: 0};
export type Posed = typeof REST;

export function usePosing(
  canvas: RefObject<HTMLCanvasElement | null>,
  view: RefObject<Posed>,
  posable: () => boolean,
  wake: (milliseconds: number) => void,
) {
  const [moved, setMoved] = useState(false);
  const settle = () => {
    view.current = {...REST};
    setMoved(false);
  };
  const nudge = (d: Partial<Posed>) => {
    if (!posable()) return;
    const v = view.current;
    v.turn += d.turn || 0;
    v.tilt = clamp(v.tilt + (d.tilt || 0), -32, 38);
    v.zoom = clamp(v.zoom * (d.zoom || 1), 0.55, 2.4);
    v.x = clamp(v.x + (d.x || 0), -0.5, 0.5);
    v.y = clamp(v.y + (d.y || 0), -0.5, 0.5);
    setMoved(true);
    wake(120);
  };

  /* one finger turns him, two fingers zoom and move him, the wheel zooms */
  const fingers = useRef(new Map<number, [number, number]>());
  const drag = (e: PointerEvent<HTMLCanvasElement>) => {
    const f = fingers.current,
      was = f.get(e.pointerId);
    if (!was) return;
    const wide = e.currentTarget.clientWidth,
      dx = e.clientX - was[0],
      dy = e.clientY - was[1];
    if (f.size === 1) {
      if (e.shiftKey) nudge({x: dx / wide, y: dy / wide});
      else nudge({turn: (dx / wide) * 190, tilt: (dy / wide) * 80});
    } else {
      const other = [...f].find(([id]) => id !== e.pointerId)![1],
        gap = Math.hypot(was[0] - other[0], was[1] - other[1]);
      nudge({
        x: dx / wide / 2,
        y: dy / wide / 2,
        zoom: Math.hypot(e.clientX - other[0], e.clientY - other[1]) / Math.max(20, gap),
      });
    }
    f.set(e.pointerId, [e.clientX, e.clientY]);
  };
  useEffect(() => {
    const c = canvas.current!,
      wheel = (e: WheelEvent) => {
        e.preventDefault();
        nudge({zoom: Math.exp(-clamp(e.deltaY, -60, 60) * 0.004)});
      };
    c.addEventListener('wheel', wheel, {passive: false});
    return () => c.removeEventListener('wheel', wheel);
  }, []);
  const keys = (e: KeyboardEvent) => {
    const d = (
      {
        ArrowLeft: {turn: -12},
        ArrowRight: {turn: 12},
        ArrowUp: {tilt: -5},
        ArrowDown: {tilt: 5},
        '+': {zoom: 1.1},
        '=': {zoom: 1.1},
        '-': {zoom: 1 / 1.1},
      } as Record<string, Partial<Posed>>
    )[e.key];
    if (d) {
      e.preventDefault();
      nudge(d);
    }
  };

  const lift = (e: PointerEvent) => fingers.current.delete(e.pointerId);
  const handlers = {
    onPointerDown(e: PointerEvent<HTMLCanvasElement>) {
      e.currentTarget.setPointerCapture(e.pointerId);
      fingers.current.set(e.pointerId, [e.clientX, e.clientY]);
    },
    onPointerMove: drag,
    onPointerUp: lift,
    onPointerCancel: lift,
    onKeyDown: keys,
  };
  return {settle, moved, handlers};
}

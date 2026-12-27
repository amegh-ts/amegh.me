/* the portal where there is no WebGL to draw the tunnel with: four jagged rings, torn open at the end */
import {type Cross, drawingAt, REACH} from './cross';
import {loop, OPEN, rift} from './rift';
import type {Portal, Tell} from './portal';

const STEP = 1000 / 12,
  COLORS = ['#ff2e88', '#22c7ff', '#ffd23f', '#7a2cf0'];

export function startFlat(c: HTMLCanvasElement, tell: Tell, cross: Cross): Portal | null {
  const g = c.getContext('2d');
  if (!g) return null;
  let w = 0,
    h = 0,
    far = 0,
    cx = 0,
    cy = 0,
    step = 0,
    open = 0,
    asked = false,
    stopped = false,
    last = -STEP;
  const fit = () => {
    const k = Math.min(1, 1400 / Math.max(innerWidth, innerHeight));
    w = innerWidth;
    h = innerHeight;
    cx = cross.x * w;
    cy = cross.y * h;
    far = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy));
    c.width = Math.round(w * k);
    c.height = Math.round(h * k);
    g.setTransform(k, 0, 0, k, 0, 0);
  };
  const draw = () => {
    step++;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#0d0b1a';
    g.fillRect(0, 0, w, h);
    for (let n = 0; n < 4; n++) {
      const i = drawingAt(cross, performance.timeOrigin + performance.now()),
        q = ((i * 0.09 + n / 4) % 1) ** 1.6 * far * REACH;
      g.strokeStyle = COLORS[n];
      g.lineWidth = 3 + q * 0.035;
      g.stroke(loop(cx, cy, q, n * 30 + i * 3, 0.09, n));
    }
    if (!open) return;
    const r = far * 1.75 * (open / 11) ** 1.8;
    rift(g, cx, cy, r, step);
    g.globalCompositeOperation = 'destination-out';
    g.fill(loop(cx, cy, r * OPEN, step * 17, 0.05));
  };
  const tick = (now: number) => {
    if (stopped) return;
    if (now - last >= STEP - 4) {
      last = now;
      if (asked) open++;
      if (open > 11) return tell.done({frames: step, gap: 0});
      try {
        draw();
      } catch {
        return tell.fail();
      }
    }
    requestAnimationFrame(tick);
  };
  fit();
  /* the first picture is on the canvas at once */
  draw();
  tell.first();
  requestAnimationFrame(tick);
  return {open: () => void (asked = true), size: fit, stop: () => void (stopped = true)};
}

/* he came through the portal on amegh.me: the page starts inside it, and it tears open on the city */
import {reduced} from '@/app/store';
import {loop, OPEN, rift} from './rift';

const STEP = 1000 / 12,
  COLORS = ['#ff2e88', '#22c7ff', '#ffd23f', '#7a2cf0'];

/** Runs before the page is built. Takes the mark out of the address, so that a reload is an ordinary visit */
export function arrive() {
  if (location.hash !== '#portal') return;
  history.replaceState(null, '', location.pathname + location.search);
  if (reduced) return;
  try {
    /* whoever comes this way always gets the entrance */
    localStorage.removeItem('spidy-entrance');
  } catch {
    /* private mode always plays it */
  }
  const root = document.documentElement,
    c = document.createElement('canvas'),
    g = c.getContext('2d')!,
    k = Math.min(1, 1400 / Math.max(innerWidth, innerHeight)),
    w = innerWidth,
    h = innerHeight,
    far = Math.hypot(w, h) / 2,
    born = performance.now();
  c.id = 'arrival';
  c.setAttribute('aria-hidden', 'true');
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  document.body.append(c);
  g.scale(k, k);
  let step = 0,
    open = 0,
    last = -STEP;
  const draw = () => {
    step++;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#0d0b1a';
    g.fillRect(0, 0, w, h);
    for (let n = 0; n < 4; n++) {
      const q = ((step * 0.09 + n / 4) % 1) ** 1.6 * far * 1.15;
      g.strokeStyle = COLORS[n];
      g.lineWidth = 3 + q * 0.035;
      g.stroke(loop(w / 2, h / 2, q, n * 30 + step * 3, 0.09, n));
    }
    if (!open) return;
    const r = far * 1.75 * (open / 11) ** 1.8;
    rift(g, w / 2, h / 2, r, step);
    g.globalCompositeOperation = 'destination-out';
    g.fill(loop(w / 2, h / 2, r * OPEN, step * 17, 0.05));
  };
  const tick = (now: number) => {
    if (now - last >= STEP - 4) {
      last = now;
      /* waits for the city, or for the plain list of cards, but never longer than twelve seconds */
      if (open || root.matches('.ready, :not(.gl)') || now - born > 12000) open++;
      if (open > 11) return c.remove();
      draw();
    }
    requestAnimationFrame(tick);
  };
  draw();
  requestAnimationFrame(tick);
}

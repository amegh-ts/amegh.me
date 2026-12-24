/* spider-sense: a jolt, lenses wide, when the pointer comes near his head */
import {reduced} from '@/app/store';
import type {Engine} from '@/engine/core/engine';
import {onPage} from '@/engine/input/page';

export function makeSense({trip: s, motion: m, view, points, webs, toScreen, settled, signal}: Engine) {
  let rest = 0;
  const feel = (e: PointerEvent) => {
    if (reduced || !settled() || !onPage(e) || rest > 0 || webs.busy()) return;
    const [x, y] = toScreen(points.head);
    if (Math.hypot(e.clientX - x, e.clientY - y) >= view.height * (e.pointerType === 'touch' ? 0.17 : 0.12)) return;
    m.senseFor = 1.1;
    rest = 4;
  };
  addEventListener('pointermove', feel, {passive: true, signal});
  addEventListener('pointerdown', feel, {passive: true, signal});
  return () => {
    m.senseFor = Math.max(0, m.senseFor - s.dt);
    rest = Math.max(0, rest - s.dt);
    if (!settled() || m.aim) m.senseFor = 0;
    m.sense += ((m.senseFor > 0 ? 1 : 0) - m.sense) * (1 - Math.exp(-s.dt * (m.senseFor > 0 ? 22 : 7)));
  };
}

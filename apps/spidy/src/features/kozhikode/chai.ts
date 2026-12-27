/* the chai stall with a steel kettle, painted cart and glasses of tea; everything else is the original's */
import {makeChai as original} from '@/features/kozhikode/chai.base';
import {added, dress, isPaint, solid} from '@/features/festivals/surface';

export function makeChai(...args: Parameters<typeof original>): ReturnType<typeof original> {
  const [out, meshes] = added(args[0].scene, () => original(...args)),
    keep = new Map();
  for (const m of meshes) {
    const g = m.geometry as unknown as {parameters?: {radiusTop?: number}};
    /* the four little cylinders on the counter are glasses */
    if (isPaint(m) && g.parameters?.radiusTop === 0.055) solid(m, keep, 0.06, 0.15, {coat: 1});
  }
  dress(
    meshes.filter(m => (m.geometry as unknown as {parameters?: {radiusTop?: number}}).parameters?.radiusTop !== 0.055),
    keep,
  );
  return out;
}

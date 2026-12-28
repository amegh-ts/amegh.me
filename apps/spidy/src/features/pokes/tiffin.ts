/* the tiffin carrier in steel; lid, steam and pokes are the original's */
import {makeTiffin as original} from '@/features/pokes/tiffin.base';
import {added, dress} from '@/features/festivals/surface';

export function makeTiffin(...args: Parameters<typeof original>): ReturnType<typeof original> {
  const [out, meshes] = added(args[0].scene, () => original(...args));
  dress(meshes);
  return out;
}

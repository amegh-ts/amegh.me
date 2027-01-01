/* the pizza rider with glossy scooter paint, rubber wheels; the ride is the original's */
import {laneX, makePizza as original, ride} from '@/features/city-life/pizza.base';
import {added, dress} from '@/features/festivals/surface';

export {laneX, ride};

export function makePizza(...args: Parameters<typeof original>): ReturnType<typeof original> {
  const [out, meshes] = added(args[0].scene, () => original(...args));
  dress(meshes);
  return out;
}

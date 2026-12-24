/* shared shader parts, pasted in front of the code that needs them */
import fog from './fog.glsl?raw';
import hash from './hash.glsl?raw';
import noise from './noise.glsl?raw';

export const FOG = fog;
export const HASH = hash;
/** includes HASH */
export const NOISE = hash + noise;

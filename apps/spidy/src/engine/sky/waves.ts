/* the swell of the sea, as two numbers-only waves: the shader draws it and whatever floats rides it */

const LEVEL = -0.55,
  A = {x: 0.14, rate: 1.2, high: 0.3},
  B = {z: 0.11, x: 0.05, rate: 0.9, high: 0.4};

/** how high the sea runs today, set by the season: the shader reads `uSwell` */
export const swell = {high: 1};

/** height of the water at a place in the world, at the time the sea is drawn with */
export const seaHeight = (x: number, z: number, time: number) =>
  LEVEL +
  swell.high * (Math.sin(x * A.x + time * A.rate) * A.high + Math.sin(z * B.z + x * B.x + time * B.rate) * B.high);

/** the same, for the vertex shader: `p` is the point in the world */
export const SEA_GLSL = `uSwell*(sin(p.x*${A.x}+uTime*${A.rate})*${A.high}+sin(p.z*${B.z}+p.x*${B.x}+uTime*${B.rate})*${B.high})+(${LEVEL})`;

/** how a hull lies on the water: its long axis is its own +x, turned by `heading`. Set the angles in 'YXZ' order */
export function afloat(x: number, z: number, heading: number, long: number, beam: number, time: number) {
  const c = Math.cos(heading),
    s = Math.sin(heading),
    at = (along: number, across: number) => seaHeight(x + c * along + s * across, z - s * along + c * across, time),
    bow = at(long / 2, 0),
    stern = at(-long / 2, 0),
    near = at(0, beam / 2),
    far = at(0, -beam / 2);
  return {
    y: (bow + stern + 2 * at(0, 0)) / 4,
    /** about its own z: bow up is positive */ pitch: Math.atan2(bow - stern, long),
    /** about its own x */ roll: -Math.atan2(near - far, beam),
  };
}

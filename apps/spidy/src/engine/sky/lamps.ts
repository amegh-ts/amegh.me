/* the few street lamps that really light things: the ones nearest to what is being looked at, handed to the wall,
   ground and hero shaders as shared uniforms. No real lights and no drawing of their own */

/** slots in the shared uniform; a phone's shaders read only the first few */
export const LAMP_SLOTS = 6,
  PHONE_LAMP_SLOTS = 3;

export const onPhone = () => !!globalThis.matchMedia?.('(max-width:820px),(pointer:coarse)').matches;
export const lampSlots = (mobile = onPhone()) => (mobile ? PHONE_LAMP_SLOTS : LAMP_SLOTS);

/** declarations for a shader that reads the pool: xyz is the lamp, w how strong it burns (0 by day) */
export const lampGlsl = (slots: number) =>
  `#define LAMPS ${slots}
uniform vec4 uLamp[LAMPS];uniform vec3 uLampColor;uniform float uLampR;
`;

/** nothing further than this along z is looked at */
const REACH = 70,
  /** a lamp fades over this distance before another takes its slot, so none pops */ FADE = 12;

type Post = {x: number; y: number; z: number};
type Slot = {set(x: number, y: number, z: number, w: number): unknown};

const found: number[] = new Array(LAMP_SLOTS + 1),
  far: number[] = new Array(LAMP_SLOTS + 1);

/** fills the first `count` slots with the posts nearest to (x, z), and empties the rest. `posts` go from high z to
 * low. Only the stretch of street within reach is looked at, and nothing is allocated */
export function pickLamps(
  posts: readonly Post[],
  x: number,
  z: number,
  slots: readonly Slot[],
  count: number,
  strength: number,
) {
  let n = 0;
  if (strength > 0) {
    let lo = 0,
      hi = posts.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (posts[mid].z > z + REACH) lo = mid + 1;
      else hi = mid;
    }
    for (let i = lo; i < posts.length && posts[i].z >= z - REACH; i++) {
      const d = Math.hypot(posts[i].x - x, posts[i].z - z);
      if (d >= REACH || (n > count && d >= far[count])) continue;
      /* kept in order of distance, one more than there are slots */
      let j = Math.min(n, count);
      for (; j > 0 && far[j - 1] > d; j--) {
        far[j] = far[j - 1];
        found[j] = found[j - 1];
      }
      far[j] = d;
      found[j] = i;
      n = Math.min(n + 1, count + 1);
    }
  }
  const edge = n > count ? far[count] : REACH;
  for (let i = 0; i < slots.length; i++) {
    if (i < Math.min(n, count)) {
      const p = posts[found[i]];
      slots[i].set(p.x, p.y, p.z, strength * Math.min(1, Math.max(0, (edge - far[i]) / FADE)));
    } else slots[i].set(0, 0, 0, 0);
  }
}

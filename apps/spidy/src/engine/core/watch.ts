/* what the page may know about him, for things drawn over the city in HTML. The engine only tells, it never asks */

export interface Sight {
  /** middle of his head, on the screen */ head: [number, number];
  mouth: [number, number];
  /** size of his head on the screen */ radius: number;
  /** stop he rests at and is not about to leave, or null */ at: number | null;
  /** he is in the middle of a backflip */ flipping: boolean;
  /** a scene is playing by itself where he is */ scripted: boolean;
}
/** what the visitor did to him or to the city */
export type Deed = 'flip' | 'web' | 'poke';

const eyes = new Set<(sight: Sight) => void>(),
  ears = new Set<(deed: Deed, what: string) => void>();
const join = <T>(set: Set<T>, f: T) => {
  set.add(f);
  return () => void set.delete(f);
};

/** called after every frame that was drawn */
export const watchHero = (f: (sight: Sight) => void) => join(eyes, f);
/** `what` names the thing that was touched, on a poke */
export const watchDeeds = (f: (deed: Deed, what: string) => void) => join(ears, f);
export const watched = () => eyes.size > 0;
export const show = (sight: Sight) => eyes.forEach(f => f(sight));
export const tell = (deed: Deed, what = '') => ears.forEach(f => f(deed, what));

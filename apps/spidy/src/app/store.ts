import {useSyncExternalStore} from 'react';

export const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;

export interface State {
  /** stop the visitor asked for */
  current: number;
  /** stop whose card is on screen, or null while the hero is in the air */
  shown: number | null;
  /** flight he is on, once it is well under way */
  flight: number | null;
  /** nav link to highlight */
  section: string;
  /** skill highlighted in the list and in the city */
  power: number | null;
  sound: boolean;
  /** the comic cover window is open */
  cover: boolean;
}

let state: State = {current: 0, shown: null, flight: null, section: 'top', power: null, sound: false, cover: false};
const listeners = new Set<() => void>();

export const store = {
  get: () => state,
  set(change: Partial<State>) {
    if ((Object.keys(change) as (keyof State)[]).every(k => state[k] === change[k])) return;
    state = {...state, ...change};
    listeners.forEach(f => f());
  },
  subscribe(f: () => void) {
    listeners.add(f);
    return () => void listeners.delete(f);
  },
};

export const useStore = <T>(pick: (s: State) => T) => useSyncExternalStore(store.subscribe, () => pick(state));

/** calls from components into the scroll controller */
export const bridge = {goTo: (_stop: number) => {}};

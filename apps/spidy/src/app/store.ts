import {useSyncExternalStore} from 'react';
import {grade} from './begin';
import {type Graphics, wantsCalm} from './prefs';

/** less motion: chosen in Options, or asked by the system. Read once: a change loads the page again, except in
 * development, where the panel changes it in place */
export let reduced = wantsCalm();
export const rethinkCalm = () => (reduced = wantsCalm());

export interface State {
  /** the comic issue being read */
  issue: import('@/content/issues/types').IssueId | null;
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
  /** the end credits are running */
  credits: boolean;
  /** the photo desk is open: the city holds still */
  photo: boolean;
  /** the Options window is open */
  options: boolean;
  /** the résumé lies over the city */
  resume: boolean;
  /** the level of this visit: a choice of another loads the page again */
  graphics: Graphics;
}

let state: State = {
  issue: null,
  current: 0,
  shown: null,
  flight: null,
  section: 'top',
  power: null,
  sound: false,
  cover: false,
  credits: false,
  photo: false,
  options: false,
  resume: false,
  graphics: grade(),
};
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

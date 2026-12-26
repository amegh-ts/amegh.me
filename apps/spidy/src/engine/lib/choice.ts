/* one thing picked out of a few, shared by a stop's card and its scene: what is chosen, and what is pointed at */
export function makeChoice() {
  let state: {chosen: number | null; pointed: number | null} = {chosen: null, pointed: null};
  const listeners = new Set<() => void>();
  const set = (change: Partial<typeof state>) => {
    if ((Object.keys(change) as (keyof typeof state)[]).every(k => state[k] === change[k])) return;
    state = {...state, ...change};
    listeners.forEach(f => f());
  };
  return {
    get: () => state,
    choose: (chosen: number | null) => set({chosen}),
    /** the same one again lets go */
    toggle: (i: number) => set({chosen: state.chosen === i ? null : i}),
    point: (pointed: number | null) => set({pointed}),
    subscribe(f: () => void) {
      listeners.add(f);
      return () => void listeners.delete(f);
    },
  };
}

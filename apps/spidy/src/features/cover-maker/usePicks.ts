/* the picks, what a shuffle leaves alone, and the way back */
import {useState} from 'react';
import {FIRST, type Choices, type Keep} from './choices';

const FAR = 40;
export function usePicks() {
  const [{now, past}, step] = useState<{now: Choices; past: readonly Choices[]}>({now: FIRST, past: []}),
    [keeps, setKeeps] = useState<readonly Keep[]>([]);
  return {
    choices: now,
    change: (make: (c: Choices) => Choices) => step(s => ({now: make(s.now), past: [...s.past, s.now].slice(-FAR)})),
    undo: () => step(s => (s.past.length ? {now: s.past.at(-1)!, past: s.past.slice(0, -1)} : s)),
    undoable: past.length > 0,
    keeps,
    toggle: (k: Keep) => setKeeps(l => (l.includes(k) ? l.filter(x => x !== k) : [...l, k])),
  };
}

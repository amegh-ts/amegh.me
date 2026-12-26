/* how the panel stands. Kept for the tab, so a switch that loads the page again comes back the same */
import {useSyncExternalStore} from 'react';

export const KEY = 'spidy-dev';

export interface PanelState {
  open: boolean;
  collapsed: boolean;
  /** which side of a wide window */ side: 'left' | 'right';
  speed: number;
  paused: boolean;
  areas: boolean;
  markers: boolean;
  box: boolean;
  /** how far the panel is scrolled */ scroll: number;
}

export const SPEEDS = [0.1, 0.25, 0.5, 1, 2];

export const START: PanelState = {
  open: false,
  collapsed: false,
  side: 'right',
  speed: 1,
  paused: false,
  areas: false,
  markers: false,
  box: false,
  scroll: 0,
};

/** what a closed panel leaves behind: the site as it is without it */
export const closed = (s: PanelState): PanelState => ({...START, side: s.side});

/** anything unreadable or of the wrong kind falls back to the start */
export function parseState(text: string | null): PanelState {
  let kept: Record<string, unknown> = {};
  try {
    const value: unknown = JSON.parse(text ?? '{}');
    if (value && typeof value === 'object') kept = value as Record<string, unknown>;
  } catch {
    return START;
  }
  const out = Object.fromEntries(
    Object.entries(START).map(([name, fallback]) => [
      name,
      typeof kept[name] === typeof fallback ? kept[name] : fallback,
    ]),
  ) as unknown as PanelState;
  if (!SPEEDS.includes(out.speed)) out.speed = 1;
  if (out.side !== 'left') out.side = 'right';
  return out;
}

let state: PanelState | null = null;
const listeners = new Set<() => void>();
function read() {
  if (state) return state;
  try {
    state = parseState(sessionStorage.getItem(KEY));
  } catch {
    state = START;
  }
  return state;
}

export const panel = {
  get: read,
  set(change: Partial<PanelState>) {
    state = {...read(), ...change};
    try {
      sessionStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* private mode: a reload starts closed */
    }
    listeners.forEach(f => f());
  },
  close() {
    panel.set(closed(read()));
  },
  subscribe(f: () => void) {
    listeners.add(f);
    return () => void listeners.delete(f);
  },
};

export const usePanel = () => useSyncExternalStore(panel.subscribe, read);

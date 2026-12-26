/* how the panel stands. Kept for the tab, so a switch that loads the page again comes back the same */
import {useSyncExternalStore} from 'react';

export const KEY = 'spidy-dev';

export const TABS = ['go', 'world', 'graphics', 'actions', 'inspect'] as const;
export type Tab = (typeof TABS)[number];

export interface PanelState {
  open: boolean;
  /** only the header and the status strip */ collapsed: boolean;
  tab: Tab;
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
  tab: 'go',
  side: 'right',
  speed: 1,
  paused: false,
  areas: false,
  markers: false,
  box: false,
  scroll: 0,
};

/** what a closed panel leaves behind: the site as it is without it, and how the panel was arranged */
export const closed = (s: PanelState): PanelState => ({...START, side: s.side, tab: s.tab, collapsed: s.collapsed});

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
  if (!TABS.includes(out.tab)) out.tab = 'go';
  return out;
}

/* set when a person opens the panel, so it takes the keys then, and never on its own after a reload */
let wantsFocus = false;
export const takeFocus = () => {
  const wants = wantsFocus;
  wantsFocus = false;
  return wants;
};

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
  open() {
    wantsFocus = true;
    panel.set({open: true});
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

/* the last few things that happened, newest last */
export interface Entry {
  /** ms since 1970 */ at: number;
  text: string;
}

export function makeLog(size: number) {
  let entries: Entry[] = [];
  const listeners = new Set<() => void>();
  const changed = () => listeners.forEach(f => f());
  return {
    all: () => entries,
    add(text: string, at = Date.now()) {
      entries = [...entries, {at, text}].slice(-size);
      changed();
    },
    clear() {
      entries = [];
      changed();
    },
    subscribe(f: () => void) {
      listeners.add(f);
      return () => void listeners.delete(f);
    },
  };
}

/** 14:03:09.042, by the machine's own clock */
export function stamp(at: number) {
  const d = new Date(at),
    two = (n: number) => String(n).padStart(2, '0');
  return `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}.${String(d.getMilliseconds()).padStart(3, '0')}`;
}

export const events = makeLog(30);
export const errors = makeLog(50);

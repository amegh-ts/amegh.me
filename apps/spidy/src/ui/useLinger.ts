import {useEffect, useState} from 'react';
import {reduced} from '@/app/store';

/** how long a window takes to go, in milliseconds; `window-out` in windows.css takes as long */
export const LEAVES = 180;

/** What a window shows, and for a moment after it was closed still shows, so that it can go instead of vanish.
    `leaving` is the class it wears meanwhile. Without motion it is gone at once */
export function useLinger<T>(open: T | null): {shown: T | null; leaving: string} {
  const [kept, keep] = useState(open);
  if (open !== null && kept !== open) keep(open);
  useEffect(() => {
    if (open !== null || kept === null) return;
    const timer = setTimeout(() => keep(null), reduced ? 0 : LEAVES);
    return () => clearTimeout(timer);
  }, [open, kept]);
  return {shown: open ?? kept, leaving: open === null && kept !== null ? 'leaving' : ''};
}

import {STOP_IDS} from '@/content/types';

export const HASH = '#credits';

/** the address to leave in place of #credits when it was not us who added it: that of the stop behind */
export function addressBehind(pathname: string, search: string, stop: number) {
  return pathname + search + (stop > 0 && STOP_IDS[stop] ? '#' + STOP_IDS[stop] : '');
}

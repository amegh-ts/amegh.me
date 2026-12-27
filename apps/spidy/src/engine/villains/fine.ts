import {NARROW} from '@/engine/lib/props';

/** segments round a part, cut to what its size on screen needs, and again on a phone */
export const fine = (n: number) => Math.max(5, Math.round(n * (NARROW ? 0.46 : 0.62)));

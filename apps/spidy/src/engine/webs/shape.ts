import {V} from '@/engine/lib/math';

/** points a web is drawn through */
export const POINTS = 25;
export const points = () => Array.from({length: POINTS}, () => V());

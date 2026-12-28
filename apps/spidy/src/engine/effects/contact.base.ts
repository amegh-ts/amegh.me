/* painted contact shading: flat, hard-edged tones of a darker, cooler colour where things meet what they stand on.
   Under buildings the street works it out from the plan; trees, lamps and cars share one drawing of patches */
import {AVE, BLOCK, INLET, NB, Z0} from '@/engine/city/layout';

/** how much of each block is built along z, from its near end */
export const BUILT = 70;

/** the strips along z that `plan` builds on, as distances from the middle of the avenue: toward the sea (x < 0) and
    inland */
export function strips(mobile: boolean) {
  const inland: [number, number][] = [
    [AVE, 46],
    [60, 92],
  ];
  if (!mobile) inland.push([106, 138]);
  return {sea: [[AVE, 46]] as [number, number][], inland};
}

const n = (v: number) => v.toFixed(1);

/** `footing(p)`: how far the street at (x, z) is from the nearest building */
export function footing(mobile: boolean) {
  const {sea, inland} = strips(mobile),
    across = (list: [number, number][]) =>
      list.map(([a, b]) => `max(${n(a)}-ax,ax-${n(b)})`).reduce((out, one) => `min(${out},${one})`),
    end = Z0 - (NB - 1) * BLOCK - BUILT;
  return `float footing(vec2 p){
  if(p.x<0.&&p.y>${n(INLET[0] + 3)}&&p.y<${n(INLET[1])})return 1000.;
  float ax=abs(p.x),dx=p.x<0.?${across(sea)}:${across(inland)};
  float m=mod(${n(Z0)}-p.y,${n(BLOCK)}),dz=p.y>${n(Z0)}?p.y-${n(Z0)}:p.y<${n(end)}?${n(end)}-p.y:min(m-${n(BUILT)},${n(BLOCK)}-m);
  return length(max(vec2(dx,dz),0.));}
`;
}

/** a patch under something that stands on the street: where, and how wide and long */
export type Patch = [x: number, z: number, wide: number, long: number];

/* phones show him a few hundred pixels tall: half-size pictures look the same there and take a quarter of the memory.
   Tablets, desktops (however narrow the window) and the High graphics level get the full ones */
import {grade} from './begin';

export const smallHero = () =>
  !['high', 'cine'].includes(grade()) &&
  matchMedia('(pointer:coarse)').matches &&
  Math.min(screen.width, screen.height) <= 600;

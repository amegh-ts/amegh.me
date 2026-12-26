/* phones show him a few hundred pixels tall: half-size pictures look the same there and take a quarter of the memory.
   Tablets, desktops (however narrow the window) and the High graphics level get the full ones */
import {graphics} from './prefs';

export const smallHero = () =>
  !['high', 'cine'].includes(graphics()) &&
  matchMedia('(pointer:coarse)').matches &&
  Math.min(screen.width, screen.height) <= 600;

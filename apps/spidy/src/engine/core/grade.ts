/* the graphics level this visit was built at. It never changes while the page is open: what a level looks like is made
   into the city at the start, and another choice loads the page again */
import {grade} from '@/app/begin';

export const GRADE = grade();
/** flat paint, no shadows, no glow, few small things: little to draw, and drawn sharp */
export const PLAIN = GRADE === 'low';
/** built fronts, corner shade, light in the air: what needs the picture's depth */
export const DEEP = GRADE === 'high' || GRADE === 'cine';
/** the look of a film on top: a soft far distance, a stronger glow and longer shadows */
export const CINE = GRADE === 'cine';

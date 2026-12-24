// The quiet way to spidy.amegh.me, the comic-book version of this site. A plain link that works
// without script; src/lib/portal.ts draws the opening into the canvas.
import { SPIDY } from "../data/site";

export function Portal() {
  return (
    <a className="portal" href={SPIDY}>
      <canvas width="600" height="600" aria-hidden="true"></canvas>
      <span>Meet my Spidy side</span>
    </a>
  );
}

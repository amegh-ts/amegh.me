/* comic balloons from his head. React only holds the elements: every frame the engine says where the head is, and
   they are moved by hand, without rendering. Hidden from screen readers: this is banter that comes on a timer, and
   reading it out would talk over the cards, which already hold every fact in it */
import {useEffect, useRef} from 'react';
import {reduced, store} from '@/app/store';
import {STOP_IDS} from '@/content/types';
import {watchDeeds, watchHero} from '@/engine/core/watch';
import {run, type Parts} from './run';
import './balloons.css';

export function Balloons() {
  const layer = useRef<HTMLDivElement>(null),
    pop = useRef<HTMLDivElement>(null),
    text = useRef<HTMLParagraphElement>(null),
    body = useRef<SVGPathElement>(null),
    trail = useRef<SVGGElement>(null);

  useEffect(() => {
    if (!document.documentElement.classList.contains('gl')) return;
    const parts: Parts = {
      layer: layer.current!,
      pop: pop.current!,
      text: text.current!,
      body: body.current!,
      trail: trail.current!,
    };
    return run(parts, {store, stops: STOP_IDS, still: reduced, watchHero, watchDeeds});
  }, []);

  return (
    <div id="balloons" ref={layer} aria-hidden="true">
      <div className="pop" ref={pop}>
        <svg>
          <path ref={body} />
          <g ref={trail}>
            <circle />
            <circle />
            <circle />
          </g>
        </svg>
        <p ref={text} />
      </div>
    </div>
  );
}

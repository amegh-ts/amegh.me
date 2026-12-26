import {useEffect, useRef} from 'react';
import {useStore} from '@/app/store';
import {Events} from './Events';
import {Go} from './Go';
import {Numbers} from './Numbers';
import {Open} from './Open';
import {Overlays} from './Overlays';
import {panel, usePanel} from './state';
import {Time} from './Time';
import {Triggers} from './Triggers';
import {Utils} from './Utils';
import {World} from './World';

export function Panel() {
  const {collapsed, side} = usePanel(),
    body = useRef<HTMLDivElement>(null);
  /* so that pressed buttons follow what the site does on its own */
  useStore(s => s.current);
  useStore(s => s.shown);

  useEffect(() => {
    if (!collapsed && body.current) body.current.scrollTop = panel.get().scroll;
  }, [collapsed]);

  return (
    <section className="dv-panel" role="dialog" aria-label="Developer panel" data-side={side}>
      <header>
        <b>Dev tools</b>
        <button type="button" aria-expanded={!collapsed} onClick={() => panel.set({collapsed: !collapsed})}>
          {collapsed ? 'Expand' : 'Collapse'}
        </button>
        <button
          type="button"
          className="dv-swap"
          onClick={() => panel.set({side: side === 'right' ? 'left' : 'right'})}
        >
          Swap side
        </button>
        <button type="button" onClick={panel.close}>
          Close
        </button>
      </header>
      {!collapsed && (
        <div className="dv-body" ref={body} onScroll={e => panel.set({scroll: e.currentTarget.scrollTop})}>
          <Go />
          <Open />
          <World />
          <Time />
          <Numbers />
          <Triggers />
          <Overlays />
          <Events />
          <Utils />
        </div>
      )}
    </section>
  );
}

import {type KeyboardEvent, useEffect, useRef, useState, useSyncExternalStore} from 'react';
import {useStore} from '@/app/store';
import {ActionsTab} from './ActionsTab';
import {filter} from './find';
import {GoTab} from './GoTab';
import {GraphicsTab} from './GraphicsTab';
import {InspectTab} from './InspectTab';
import {errors} from './log';
import {panel, takeFocus, TABS, type Tab, usePanel} from './state';
import {Status} from './Status';
import {useMeter} from './useReadout';
import {WorldTab} from './WorldTab';

const PAGES: Record<Tab, [string, () => React.ReactNode]> = {
  go: ['Go', GoTab],
  world: ['World', WorldTab],
  graphics: ['Graphics', GraphicsTab],
  actions: ['Actions', ActionsTab],
  inspect: ['Inspect', InspectTab],
};

const show = (tab: Tab) => panel.set({tab, scroll: 0, collapsed: false});

export function Panel() {
  const {collapsed, side, tab} = usePanel(),
    failed = useSyncExternalStore(errors.subscribe, errors.all).length,
    [asked, setAsked] = useState(''),
    self = useRef<HTMLElement>(null),
    body = useRef<HTMLDivElement>(null);
  /* so that pressed buttons follow what the site does on its own */
  useStore(s => s.current);
  useStore(s => s.shown);
  useMeter();

  useEffect(() => {
    if (takeFocus()) self.current?.focus({preventScroll: true});
  }, []);
  useEffect(() => {
    if (!collapsed && body.current) body.current.scrollTop = panel.get().scroll;
  }, [collapsed, tab]);
  /* rows come and go on their own (props, errors), so the filter is laid over them again when they do */
  useEffect(() => {
    const root = body.current;
    if (!root) return;
    filter(root, asked);
    const watch = new MutationObserver(() => filter(root, asked));
    watch.observe(root, {childList: true, subtree: true});
    return () => watch.disconnect();
  }, [asked, collapsed]);

  const keys = (e: KeyboardEvent<HTMLElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey || (e.target as Element).closest('input,textarea,select')) return;
    const next = TABS[Number(e.key) - 1];
    if (!next) return;
    e.preventDefault();
    setAsked('');
    show(next);
    self.current?.querySelector<HTMLElement>(`#dv-tab-${next}`)?.focus();
  };
  const arrows = (e: KeyboardEvent<HTMLElement>) => {
    const at = TABS.indexOf(tab),
      to = {ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: TABS.length - 1}[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = TABS[(to + TABS.length) % TABS.length];
    show(next);
    self.current?.querySelector<HTMLElement>(`#dv-tab-${next}`)?.focus();
  };

  return (
    <section
      ref={self}
      className="dv-panel"
      role="dialog"
      aria-label="Developer panel"
      tabIndex={-1}
      data-side={side}
      data-compact={collapsed}
      onKeyDown={keys}
    >
      <header>
        <b>Dev tools</b>
        <button
          type="button"
          data-dev="compact"
          aria-pressed={collapsed}
          title="Leave only the status strip"
          onClick={() => panel.set({collapsed: !collapsed})}
        >
          Compact
        </button>
        <button
          type="button"
          data-dev="side"
          className="dv-swap"
          title="Dock on the other side"
          onClick={() => panel.set({side: side === 'right' ? 'left' : 'right'})}
        >
          Swap side
        </button>
        <button type="button" data-dev="close" title="Close (Esc)" onClick={panel.close}>
          Close
        </button>
      </header>
      <Status />
      {!collapsed && (
        <>
          <div className="dv-tabs" role="tablist" aria-label="Panel sections" onKeyDown={arrows}>
            {TABS.map((id, i) => (
              <button
                key={id}
                id={`dv-tab-${id}`}
                type="button"
                role="tab"
                data-dev={`tab-${id}`}
                aria-selected={!asked && tab === id}
                aria-controls="dv-page"
                tabIndex={tab === id ? 0 : -1}
                title={`Key ${i + 1}`}
                onClick={() => {
                  setAsked('');
                  show(id);
                }}
              >
                {PAGES[id][0]}
                {id === 'inspect' && failed > 0 && <i> {failed}</i>}
              </button>
            ))}
          </div>
          <div
            id="dv-page"
            className="dv-body"
            role="tabpanel"
            aria-labelledby={`dv-tab-${tab}`}
            ref={body}
            onScroll={e => panel.set({scroll: e.currentTarget.scrollTop})}
          >
            <input
              type="search"
              data-dev="filter"
              aria-label="Filter controls"
              placeholder="Filter controls"
              value={asked}
              onChange={e => setAsked(e.target.value)}
            />
            {/* a filter looks through every tab */}
            {(asked ? TABS : [tab]).map(id => {
              const [name, Page] = PAGES[id];
              return (
                <div key={id} data-group={id}>
                  {asked && <h2>{name}</h2>}
                  <Page />
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}

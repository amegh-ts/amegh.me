import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {reduced} from '@/app/store';
import {issues} from '@/content/issues';
import {ISSUE_IDS, type IssueId} from '@/content/issues/types';
import * as sound from '@/engine/audio/sound';
import {pageBox} from './fit';
import {type Book, makeBook, type Shown} from './turn';
import {useHeroShots} from './art/hero';
import {comics} from './art';
import {HeroShots, Sheet, SwapIssue} from './art/parts';
import './issues.css';

/* a phone on its side; issues.css moves the controls beside the page by the same question */
const SIDEWAYS = '(max-height: 520px) and (orientation: landscape)';

export interface ReaderProps {
  id: IssueId;
  /** the class of a window on its way out, or nothing */ leaving: string;
  close(): void;
  swap(id: IssueId): void;
}

export default function Reader(props: ReaderProps) {
  const {id, leaving, close} = props,
    issue = issues[id];
  /* one window for all the issues. Closing it between two would hand the focus back to the button on the page
     behind, and the page would scroll to that button's stop. So it is never closed by hand: taking it off the
     page is enough, and Issues puts the focus where it belongs */
  return (
    <dialog
      id="issue"
      className={`iss-${id} ${leaving}`}
      tabIndex={-1}
      aria-label={`Issue ${issue.number}: ${issue.name}, a comic`}
      onCancel={e => {
        e.preventDefault();
        close();
      }}
    >
      {/* a new issue is a new book */}
      <Pages key={id} {...props} />
    </dialog>
  );
}

function Pages({id, close, swap}: ReaderProps) {
  const issue = issues[id],
    {Cover, pages, shots} = comics[id];
  const stage = useRef<HTMLDivElement>(null),
    paper = useRef<HTMLDivElement>(null),
    book = useRef<Book | null>(null);
  const [shown, setShown] = useState<Shown>({pages: [0], first: true, last: false});
  const hero = useHeroShots(id, shots);
  const total = pages.length + 1;

  useLayoutEffect(() => {
    const d = stage.current!.closest('dialog')!;
    if (!d.open) d.showModal();
    d.focus();
  }, []);

  useLayoutEffect(() => {
    const box = stage.current!,
      el = paper.current!;
    const turned = () => {
      sound.page();
      box.scrollTo({top: 0, behavior: reduced ? 'auto' : 'smooth'});
    };
    const surface = box.closest('dialog')!;
    const made = makeBook(el, {calm: reduced, onShow: setShown, onTurn: turned, surface});
    book.current = made;
    /* the largest page that fits: two side by side where there is room */
    const fit = () => {
      const room = getComputedStyle(box),
        w = box.clientWidth - parseFloat(room.paddingLeft) - parseFloat(room.paddingRight),
        h = box.clientHeight - parseFloat(room.paddingTop) - parseFloat(room.paddingBottom);
      const {pw, ph, spread, scroll} = pageBox(w, h, matchMedia(SIDEWAYS).matches);
      el.style.setProperty('--pw', pw + 'px');
      el.style.setProperty('--ph', ph + 'px');
      el.classList.toggle('spread', spread);
      box.classList.toggle('scrolls', scroll);
      made.shape(spread);
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(box);
    return () => {
      watch.disconnect();
      made.destroy();
      book.current = null;
    };
  }, []);

  useEffect(() => {
    const d = stage.current!.closest('dialog')!,
      life = new AbortController(),
      {signal} = life;
    /* the city behind must not hear anything */
    for (const type of ['wheel', 'touchstart', 'touchmove'] as const)
      d.addEventListener(type, e => e.stopPropagation(), {signal, passive: true});
    d.addEventListener(
      'keydown',
      e => {
        e.stopPropagation();
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        const k = e.key,
          onButton = (e.target as Element).closest('a,button');
        if (k === 'Tab') {
          const all = [...d.querySelectorAll<HTMLElement>('a[href],button:not(:disabled)')].filter(
            x => !x.closest('[inert]'),
          );
          const i = all.indexOf(document.activeElement as HTMLElement),
            to = e.shiftKey ? (i <= 0 ? all.length - 1 : -1) : i === all.length - 1 ? 0 : -1;
          if (to >= 0) {
            e.preventDefault();
            all[to].focus();
          }
          return;
        }
        if (k === 'ArrowRight' || k === 'PageDown' || (k === ' ' && !onButton && !e.shiftKey)) book.current?.go(1);
        else if (k === 'ArrowLeft' || k === 'PageUp' || (k === ' ' && !onButton)) book.current?.go(-1);
        else if (k === 'Home') book.current?.jump('first');
        else if (k === 'End') book.current?.jump('last');
        else if (k === 'ArrowDown' || k === 'ArrowUp')
          /* a page taller than the window is read with these */
          stage.current?.scrollBy({top: k === 'ArrowDown' ? 90 : -90, behavior: reduced ? 'auto' : 'smooth'});
        else return;
        e.preventDefault();
      },
      {signal},
    );
    return () => life.abort();
  }, []);

  /* a button that has just been switched off drops the focus out of the window */
  useEffect(() => {
    const d = stage.current!.closest('dialog')!,
      at = document.activeElement;
    if (!d.contains(at) || at?.matches(':disabled')) d.focus();
  }, [shown]);

  const where = shown.pages.map(p => p + 1).join(' and ');
  return (
    <>
      <div className="bar">
        <p>
          Issue #{issue.number}: <b>{issue.name}</b>
        </p>
        <button type="button" className="shut" onClick={close}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M4 4l12 12M16 4L4 16" />
          </svg>
          Close
        </button>
      </div>
      <div className="stage" ref={stage}>
        <HeroShots.Provider value={hero}>
          <SwapIssue.Provider
            value={{
              next: ISSUE_IDS[(ISSUE_IDS.indexOf(id) + 1) % ISSUE_IDS.length],
              swap,
            }}
          >
            <div className="book" ref={paper}>
              <Sheet index={0} total={total} label={`Cover of issue ${issue.number}: ${issue.name}`}>
                <Cover issue={issue} />
              </Sheet>
              {pages.map((Page, i) => (
                <Sheet key={i} index={i + 1} total={total} label={issue.pages[i].title}>
                  <Page page={issue.pages[i]} issue={issue} />
                </Sheet>
              ))}
            </div>
          </SwapIssue.Provider>
        </HeroShots.Provider>
      </div>
      <div className="turner">
        <button type="button" onClick={() => book.current?.go(-1)} disabled={shown.first} aria-label="Previous page">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 4L7 12l8 8" />
          </svg>
        </button>
        <p role="status">
          <span className="sr">Page </span>
          {where} <span aria-hidden="true">/</span>
          <span className="sr"> of</span> {total}
        </p>
        <button type="button" onClick={() => book.current?.go(1)} disabled={shown.last} aria-label="Next page">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 4l8 8-8 8" />
          </svg>
        </button>
      </div>
    </>
  );
}

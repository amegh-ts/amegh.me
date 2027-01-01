import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import cutout from '@/assets/art/hero-cut.webp';
import night from '@/assets/art/city-night.webp';
import {reduced, store} from '@/app/store';
import {titleCard} from '@/content/credits';
import {sprocket} from '@/engine/audio/sound';
import {SpiderMark} from '@/ui/SpiderMark';
import {Roll} from './Roll';
import {Scene} from './Scene';
import {Dots} from './Vignettes';
import './credits.css';

/** the picture closes to black, the title card, the roll, a beat of nothing, and one more page */
type Phase = 'iris' | 'title' | 'roll' | 'black' | 'end';

/** seconds each still part lasts */
const LASTS = {iris: 1.1, title: 3.2, black: 1.7};
/** seconds the last line stays before the lights go out */
const HOLD = 2.4;
/** pixels a second: a comfortable read, a little slower on a phone */
const pace = () => (innerWidth < 700 ? 46 : 62);

export default function CreditsShow({close}: {close: () => void}) {
  return reduced ? <Still close={close} /> : <Cinema close={close} />;
}

const Shut = ({close}: {close: () => void}) => (
  <button className="shut" type="button" onClick={close} aria-label="Close the credits">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  </button>
);

/** for visitors who want no motion: the same words as one page to read */
const Still = ({close}: {close: () => void}) => (
  <div className="show still">
    <Dots />
    <Shut close={close} />
    <div className="paper-roll">
      <header className="title-card">
        <p className="cap">{titleCard.over}</p>
        <h1>{titleCard.title}</h1>
      </header>
      <Roll />
    </div>
    <Scene close={close} />
  </div>
);

function Cinema({close}: {close: () => void}) {
  const [phase, setPhase] = useState<Phase>('iris'),
    [paused, setPaused] = useState(false);
  const show = useRef<HTMLDivElement>(null),
    view = useRef<HTMLDivElement>(null),
    roll = useRef<HTMLDivElement>(null),
    /** how far the roll has run, in pixels */ run = useRef(-1),
    held = useRef(paused),
    dragging = useRef(false);
  useEffect(() => {
    held.current = paused;
  }, [paused]);

  const rolling = phase === 'title' || phase === 'roll';

  /** puts the roll where `run` says, and answers where it ends */
  const place = () => {
    const v = view.current!,
      r = roll.current!,
      last = r.lastElementChild as HTMLElement,
      h = v.clientHeight,
      end = last.offsetTop + last.offsetHeight / 2 + h / 2;
    if (run.current < 0) run.current = h * 0.45;
    run.current = Math.max(h * 0.45, Math.min(end, run.current));
    r.style.transform = `translate3d(0, ${h - run.current}px, 0)`;
    show.current!.style.setProperty('--run', `${run.current}px`);
    show.current!.style.setProperty('--done', String(run.current / end));
    return end;
  };

  /* in its place before the roll is first seen, not a picture later */
  useLayoutEffect(() => {
    if (phase === 'roll') place();
  }, [phase]);

  useEffect(() => {
    if (phase === 'end') return;
    let frame = 0,
      before = performance.now(),
      time = 0,
      clicks = 0,
      waited = 0;
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - before) / 1000);
      before = now;
      if (phase === 'roll') {
        const end = place();
        if (held.current || dragging.current) return;
        run.current += pace() * dt;
        waited = run.current >= end ? waited + dt : 0;
        if (waited > HOLD) setPhase('black');
        /* the projector, only while the site's sound is on */
        clicks += dt;
        if (clicks > 1 / 6 && run.current < end) {
          clicks = 0;
          if (store.get().sound) sprocket();
        }
        return;
      }
      if (held.current) return;
      time += dt;
      if (time > LASTS[phase]) setPhase(phase === 'iris' ? 'title' : phase === 'title' ? 'roll' : 'end');
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [phase]);

  const scrub = (by: number) => {
    if (phase === 'title') return setPhase('roll');
    if (phase !== 'roll') return;
    run.current += by;
    place();
  };
  const skip = () => {
    setPaused(false);
    setPhase('black');
    show.current!.closest('dialog')!.focus();
  };
  const again = () => {
    run.current = -1;
    setPaused(false);
    setPhase('title');
    show.current!.closest('dialog')!.focus();
  };

  /* wheel, drag and keys. Listened for on the window itself, the dialog keeps them from the city */
  const moves = useRef({scrub, skip, rolling});
  useEffect(() => {
    moves.current = {scrub, skip, rolling};
  });
  useEffect(() => {
    const d = show.current!.closest('dialog')!,
      v = view.current!,
      life = new AbortController(),
      {signal} = life;
    let y = 0;
    d.addEventListener('wheel', e => moves.current.scrub(e.deltaY * (e.deltaMode ? 33 : 1)), {signal, passive: true});
    d.addEventListener(
      'keydown',
      e => {
        if (!moves.current.rolling || e.metaKey || e.ctrlKey || e.altKey) return;
        const k = e.key;
        /* space on a button reached by keyboard still presses it */
        if (k === ' ' && !(e.target as Element).matches('button:focus-visible, a:focus-visible')) {
          e.preventDefault();
          if (!e.repeat) setPaused(p => !p);
        } else if (k === 'ArrowDown' || k === 'ArrowUp') {
          e.preventDefault();
          moves.current.scrub(k === 'ArrowDown' ? 90 : -90);
        } else if (k === 'PageDown' || k === 'PageUp') {
          e.preventDefault();
          moves.current.scrub(k === 'PageDown' ? innerHeight * 0.7 : -innerHeight * 0.7);
        } else if (k === 'End') {
          e.preventDefault();
          moves.current.skip();
        }
      },
      {signal},
    );
    v.addEventListener(
      'pointerdown',
      e => {
        if (!e.isPrimary || e.button !== 0 || (e.target as Element).closest('a')) return;
        dragging.current = true;
        y = e.clientY;
        v.setPointerCapture(e.pointerId);
      },
      {signal},
    );
    v.addEventListener(
      'pointermove',
      e => {
        if (!dragging.current || !e.isPrimary) return;
        moves.current.scrub(y - e.clientY);
        y = e.clientY;
      },
      {signal},
    );
    for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture'])
      v.addEventListener(kind, () => (dragging.current = false), {signal});
    return () => life.abort();
  }, []);

  return (
    <div ref={show} className={`show is-${phase} ${paused ? 'paused' : ''}`}>
      <Dots />
      <img className="backdrop" src={night} alt="" draggable={false} />
      <div className="shade" />
      <div className="view" ref={view}>
        <div className="roll" ref={roll}>
          <Roll />
        </div>
      </div>
      <div className="sprockets" aria-hidden="true" />
      <div className="sprockets far" aria-hidden="true" />

      {(phase === 'iris' || phase === 'title') && (
        <div className="title-card">
          <div className="rays" aria-hidden="true" />
          <img className="swing" src={cutout} alt="" draggable={false} />
          <div className="words">
            <p className="cap">{titleCard.over}</p>
            <h1>{titleCard.title}</h1>
            <p className="under">{titleCard.under}</p>
          </div>
        </div>
      )}
      {phase === 'iris' && <div className="iris" aria-hidden="true" />}

      {phase === 'black' && <div className="black" />}
      {phase === 'end' && <Scene again={again} close={close} />}

      {rolling && (
        <div className="bar">
          <button className="btn" type="button" aria-pressed={paused} onClick={() => setPaused(!paused)}>
            {paused ? 'Play' : 'Pause'}
          </button>
          <div className="thread" aria-hidden="true">
            <SpiderMark />
          </div>
          <button className="btn" type="button" onClick={skip}>
            Skip to the end scene
          </button>
        </div>
      )}
      <Shut close={close} />
    </div>
  );
}

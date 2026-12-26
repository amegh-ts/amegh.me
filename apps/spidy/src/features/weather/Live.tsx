import {query} from '@/app/forced';
import {useEffect, useRef, useState} from 'react';
import {outside} from '@/ui/outside';
import {useStore} from '@/app/store';
import {captionFor, conditions, isLive, live, loadWeather, setLive, type Weather} from '@/content/weather';
import {phaseNow} from '@/engine/sky/day';
import {setMood} from '@/engine/sky/mood';
import {dateThere, SEASON_LINES, seasonShown} from '@/content/seasons';
import {minutesThere, moodOf} from './mood';
import './weather.css';

const clock = (minute: number) =>
  `${Math.floor(minute / 60) % 12 || 12}:${String(minute % 60).padStart(2, '0')} ${minute < 720 ? 'am' : 'pm'}`;

/** asks, hands the city its mood, and keeps the evening moving while the page stays open */
function useWeather(on: boolean) {
  /* development: counts the panel's changes, to ask again */
  const [again, setAgain] = useState(0),
    [weather, setWeather] = useState<Weather | null>(null),
    [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const ask = () => setAgain(n => n + 1);
    addEventListener('spidy-dev:world', ask);
    return () => removeEventListener('spidy-dev:world', ask);
  }, []);
  useEffect(() => {
    if (!on) {
      setMood(null);
      return;
    }
    let timer = 0,
      gone = false;
    loadWeather().then(w => {
      if (gone || !w) return;
      setWeather(w);
      setMood(moodOf(w, new Date()));
      timer = window.setInterval(() => {
        const then = new Date();
        setMood(moodOf(w, then));
        setNow(then);
      }, 60_000);
    });
    return () => {
      gone = true;
      clearInterval(timer);
    };
  }, [on, again]);
  return {weather, now};
}

/** The city follows the real weather; this says so, quietly, and lets the visitor turn it off. */
export function Live() {
  const [on, setOn] = useState(isLive),
    [open, setOpen] = useState(false),
    {weather, now} = useWeather(on),
    away = useStore(s => s.cover || s.photo || s.credits || !!s.issue || s.flight !== null),
    box = useRef<HTMLDivElement>(null),
    wasOpen = useRef(false),
    /* opened by the keyboard arriving on the chip: the first Enter or Space keeps it open */
    byFocus = useRef(false),
    /* it stays while open, so that switching back on does not take it from under the pointer */
    shows = !on || !!weather || open;
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('pointerdown', outside);
    addEventListener('scroll', outside, {passive: true});
    return () => {
      document.removeEventListener('pointerdown', outside);
      removeEventListener('scroll', outside);
    };
  }, [open]);

  if (!shows) return null;
  /* "Meanwhile in " goes on narrow phones: the place is enough there */
  const [lead, place] = live.title.split(/(?=Kozhikode)/),
    minute = weather?.at ?? minutesThere(now),
    /* the sky's own times, so that the words never disagree with the picture */
    night = !!weather && phaseNow().darkness > 0.5;

  return (
    <div
      ref={box}
      className="wx"
      data-away={away || undefined}
      data-open={open || undefined}
      onKeyDown={e => {
        if (e.key !== 'Escape') return;
        setOpen(false);
      }}
      onBlur={e => e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
    >
      <button
        type="button"
        className="wx-chip"
        aria-expanded={open}
        aria-controls="wx-note"
        onPointerDown={() => (wasOpen.current = open)}
        onFocus={e => {
          if (!e.target.matches(':focus-visible')) return;
          byFocus.current = !open;
          setOpen(true);
        }}
        onClick={e => {
          const keep = byFocus.current;
          byFocus.current = false;
          /* a click from a key has no count, and no pointer went down to say how things stood */
          if (e.detail === 0) setOpen(keep || !open);
          else setOpen(!wasOpen.current);
        }}
      >
        {on && weather ? (
          <>
            <b>
              <span className="wx-lead">{lead}</span>
              {place}:
            </b>{' '}
            {captionFor(weather, night)}
          </>
        ) : on ? (
          live.title
        ) : (
          live.off
        )}
      </button>
      <div className="wx-note" id="wx-note" hidden={!open}>
        <p>{SEASON_LINES[seasonShown(dateThere(), new URLSearchParams(query()).get('season')).main]}</p>
        {on && weather && (
          <dl>
            <div>
              <dt>{live.time}</dt>
              <dd>{clock(minute)}</dd>
            </div>
            <div>
              <dt>{live.now}</dt>
              <dd>{conditions[weather.kind]}</dd>
            </div>
            <div>
              <dt>{live.feels}</dt>
              <dd>{weather.feels}°</dd>
            </div>
          </dl>
        )}
        <button
          type="button"
          role="switch"
          aria-checked={on}
          onClick={() => {
            setLive(!on);
            setOn(!on);
          }}
        >
          {live.switch}: <b>{on ? 'on' : 'off'}</b>
        </button>
        <p>
          <a href={live.credit.href} {...outside(live.credit.href)}>
            {live.credit.text}
          </a>{' '}
          (
          <a href={live.licence.href} {...outside(live.licence.href)}>
            {live.licence.text}
          </a>
          )
        </p>
      </div>
    </div>
  );
}

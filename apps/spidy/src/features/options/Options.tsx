import {type ReactNode, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {ownGrade, tryCity} from '@/app/begin';
import {type Graphics, pick, reloadWith, systemCalm} from '@/app/prefs';
import {reduced, store, useStore} from '@/app/store';
import {isLive, setLive} from '@/content/weather';
import {toggle} from '@/engine/audio/sound';
import {useLinger} from '@/ui/useLinger';
import {canTilt, useTilt} from './useTilt';
import './options.css';
import './dock.css';

const LEVELS: [Graphics, string][] = [
  ['low', 'Low'],
  ['medium', 'Medium'],
  ['high', 'High'],
  ['cine', 'Cinematic'],
];
const GRAPHICS: Record<Graphics, string> = {
  low: 'A plain city in flat colours. The smoothest, and easy on the battery.',
  medium: 'Brick, stone and worn streets, with shadows and glow.',
  high: 'Built windows, deep shade and light in the air.',
  cine: 'Like a film: long shadows, glowing lights and a soft distance. For strong devices.',
};

interface RowProps {
  id: string;
  name: string;
  note: ReactNode;
  on: boolean;
  busy?: boolean;
  flip(): void;
}
const Row = ({id, name, note, on, busy, flip}: RowProps) => (
  <li>
    <div>
      <b id={`op-${id}`}>{name}</b>
      <p id={`op-${id}-note`}>{note}</p>
    </div>
    <button
      type="button"
      className="op-switch"
      aria-pressed={on}
      aria-labelledby={`op-${id}`}
      aria-describedby={`op-${id}-note`}
      onClick={flip}
    >
      {busy ? '...' : on ? 'On' : 'Off'}
    </button>
  </li>
);

/** Options for the visitor. In the plain version the way back to 3D also stands at the top of the page. */
export function Options() {
  const open = useStore(s => s.options),
    {shown, leaving} = useLinger(open || null),
    sound = useStore(s => s.sound),
    quality = useStore(s => s.graphics),
    own = ownGrade(),
    box = useRef<HTMLDialogElement>(null),
    tilt = useTilt(),
    [weather, setWeather] = useState(isLive),
    plain = document.documentElement.classList.contains('plain'),
    pictures = document.documentElement.classList.contains('pictures'),
    city = document.documentElement.classList.contains('gl') && !pictures;
  useEffect(() => {
    const d = box.current!;
    if (open && !d.open) d.showModal();
  }, [open]);
  /* before the picture in which it is no longer leaving, or it would show once more */
  useLayoutEffect(() => {
    if (!shown && box.current!.open) box.current!.close();
  }, [shown]);

  /* what happens in the window stays there: the city must not take the scroll, swipes or keys */
  useEffect(() => {
    const d = box.current!,
      keep = (e: Event) => e.stopPropagation(),
      kinds = ['wheel', 'pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend'];
    kinds.forEach(k => d.addEventListener(k, keep, {passive: true}));
    const keys = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key !== 'Tab') return;
      /* Tab goes round inside */
      const all = d.querySelectorAll<HTMLElement>('button'),
        first = all[0],
        last = all[all.length - 1];
      if (e.shiftKey ? document.activeElement === first : document.activeElement === last) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    d.addEventListener('keydown', keys);
    return () => {
      kinds.forEach(k => d.removeEventListener(k, keep));
      d.removeEventListener('keydown', keys);
    };
  }, []);

  const show = () => {
    setWeather(isLive());
    store.set({options: true});
  };
  const close = () => store.set({options: false});

  /* the weather caption owns its switch; pressing it keeps the city and the caption in step */
  const flipWeather = () => {
    const own = document.querySelector<HTMLButtonElement>('.wx [role="switch"]');
    if (own) own.click();
    else setLive(!weather);
    setWeather(isLive());
  };

  return (
    <div className="options-bar">
      {plain && (
        <button
          type="button"
          className="btn main back3d"
          aria-pressed={false}
          onClick={() => reloadWith('plain', false)}
        >
          3D version
        </button>
      )}
      <button className="snap options-btn" type="button" aria-label="Options" aria-haspopup="dialog" onClick={show}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 6h8M17 6h4M3 12h2M11 12h10M3 18h10M19 18h2" />
          <circle cx="14" cy="6" r="2.700" />
          <circle cx="8" cy="12" r="2.700" />
          <circle cx="16" cy="18" r="2.700" />
        </svg>
        <span aria-hidden="true">Options</span>
      </button>
      <dialog
        id="options"
        ref={box}
        className={leaving || (reduced ? 'still' : '')}
        aria-labelledby="options-title"
        onCancel={e => {
          e.preventDefault();
          close();
        }}
        onClose={close}
        onClick={e => e.target === box.current && close()}
      >
        <div className="op-panel">
          <h2 className="cap" id="options-title">
            Options
          </h2>
          <button type="button" className="op-shut" aria-label="Close options" onClick={close}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
          <ul>
            <Row
              id="plain"
              name="Plain version"
              note={plain ? 'The 3D city is off. Just the pages.' : 'Turns the 3D city off. Just the pages.'}
              on={plain}
              flip={() => reloadWith('plain', !plain)}
            />
            {pictures && (
              <Row
                id="city"
                name="3D city"
                note="Pictures are shown instead, as this device was slow with it."
                on={false}
                flip={tryCity}
              />
            )}
            <Row
              id="calm"
              name="Less motion"
              note={
                reduced && systemCalm()
                  ? 'On because your device asks for less motion.'
                  : 'Stills instead of swinging, shaking and popping.'
              }
              on={reduced}
              flip={() => reloadWith('calm', !reduced)}
            />
            {canTilt() && (
              <Row
                id="tilt"
                name="Tilt to look"
                note={<span aria-live="polite">{tilt.note || 'Tip your phone to peek around the city.'}</span>}
                on={tilt.state === 'on'}
                busy={tilt.state === 'asking'}
                flip={tilt.toggle}
              />
            )}
            <Row
              id="sound"
              name="Sound"
              note={city ? 'Wind, webs and rain.' : 'Page turns and the credits projector.'}
              on={sound}
              flip={() => store.set({sound: toggle()})}
            />
            {city && (
              <Row
                id="weather"
                name="Live weather"
                note="The sky follows Kozhikode as it is now."
                on={weather}
                flip={flipWeather}
              />
            )}
            {city && (
              <li className="op-graphics">
                <div>
                  <b id="op-graphics">Graphics</b>
                  <p>
                    {GRAPHICS[quality]}{' '}
                    {quality === own ? 'Picked for this device.' : 'Another level loads the city again.'}
                  </p>
                </div>
                <div role="group" aria-labelledby="op-graphics">
                  {LEVELS.map(([value, text]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={quality === value}
                      onClick={() => value !== quality && pick(value === own ? null : value)}
                    >
                      {text}
                    </button>
                  ))}
                </div>
              </li>
            )}
          </ul>
        </div>
      </dialog>
    </div>
  );
}

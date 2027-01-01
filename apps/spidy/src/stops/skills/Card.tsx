import {type KeyboardEvent, useEffect, useRef, useSyncExternalStore} from 'react';
import {store, useStore} from '@/app/store';
import {powers} from '@/content/skills';
import {inProjects, usedIn, usedLine} from '@/content/usage';
import * as sound from '@/engine/audio/sound';
import {Card, type CardPlace} from '@/ui/Card';
import {flyTo} from '@/ui/flyTo';
import {afterPress, skill} from './choice';
import {COLOURS, css} from './colours';
import './card.css';

const choose = (i: number | null) => {
  if (i !== null && skill.get().chosen !== i) sound.tick();
  skill.choose(i);
};

export default function Powers(place: CardPlace) {
  const {chosen} = useSyncExternalStore(skill.subscribe, skill.get),
    hot = useStore(s => s.power),
    here = useStore(s => s.current === place.index),
    rows = useRef<(HTMLButtonElement | null)[]>([]),
    /* focusing a row selects it, so a click has to know what was selected before the press */
    before = useRef<number | null>(null),
    /* row the keyboard has just landed on, until it is pressed */
    fresh = useRef<number | null>(null);

  useEffect(() => {
    if (!here) skill.choose(null);
  }, [here]);
  useEffect(() => {
    if (chosen === null) return;
    const close = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && skill.choose(null);
    addEventListener('keydown', close);
    return () => removeEventListener('keydown', close);
  }, [chosen]);

  const arrows = (e: KeyboardEvent, i: number) => {
    const d =
      e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    e.stopPropagation();
    rows.current[(i + d + powers.length) % powers.length]?.focus();
  };

  return (
    <Card {...place} id="skills" label="Skills" cap="Powers, fully charged">
      <h2>Powers</h2>
      <ul className={chosen === null ? 'powers' : 'powers picked'}>
        {powers.map(([name, list], i) => (
          <li
            key={name}
            className={chosen === i ? 'on' : hot === i ? 'hot' : undefined}
            onPointerEnter={() => store.set({power: i})}
            onPointerLeave={() => store.set({power: null})}
          >
            <button
              type="button"
              className="row"
              ref={el => void (rows.current[i] = el)}
              aria-pressed={chosen === i}
              onPointerDown={() => (before.current = skill.get().chosen)}
              onClick={e => {
                /* from the keyboard there was no press: what is selected now is what was selected before */
                const key = !e.detail,
                  was = key ? skill.get().chosen : before.current;
                choose(afterPress(was, i, key && fresh.current === i));
                fresh.current = null;
              }}
              onFocus={e => {
                if (!e.currentTarget.matches(':focus-visible')) return;
                fresh.current = i;
                choose(i);
              }}
              onBlur={() => (fresh.current = null)}
              onKeyDown={e => arrows(e, i)}
            >
              <i className="mark" aria-hidden="true" style={{background: css(COLOURS[i])}} />
              <b>{name}</b>
              <span className="tools">{list}</span>
              <span className="sr">, in {inProjects(usedIn[i].length)}</span>
            </button>
            {chosen === i && (
              <p className="used">
                <span>Used in</span>
                {usedIn[i].map(p => (
                  <button
                    type="button"
                    key={p.id}
                    className="chip"
                    title={p.tools}
                    aria-label={`${p.name}: ${p.tools}`}
                    onClick={() => {
                      sound.swish();
                      flyTo(p.id);
                    }}
                  >
                    {p.name}
                  </button>
                ))}
              </p>
            )}
          </li>
        ))}
      </ul>
      <p className="sr" role="status">
        {chosen === null ? '' : usedLine(chosen)}
      </p>
    </Card>
  );
}

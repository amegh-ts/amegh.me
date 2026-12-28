/* time of day, weather, season, festival, headlines and the animation clock. Everything changes in place: no reload,
   and the address is left alone */
import {useEffect, useRef, useState, useSyncExternalStore} from 'react';
import {query} from '@/app/forced';
import {FESTIVAL_IDS, kozhikodeToday} from '@/content/festivals';
import {SEASON_IDS} from '@/content/seasons';
import {isLive} from '@/content/weather';
import {devPort} from '@/engine/core/devPort';
import {apply, changes, dress, scene, setHour, sky} from './actions';
import {toggleFestival} from './address';
import {Btn, Row, Seg} from './parts';
import {presets} from './presets';
import {panel, SPEEDS, usePanel} from './state';

const MOODS = ['clear', 'cloud', 'overcast', 'mist', 'drizzle', 'rain', 'heavy', 'storm'];
const HOURS: [string, number][] = [
  ['Dawn', 7],
  ['Noon', 12],
  ['Golden', 17],
  ['Dusk', 18],
  ['Night', 22],
];

/** dragging only moves the figure; the city changes when the slider is let go */
function Hour({
  forced,
  sky,
}: {
  forced: number | null;
  /** a made-up sky is on, which is at noon by itself */ sky: boolean;
}) {
  const slider = useRef<HTMLInputElement>(null),
    [draft, setDraft] = useState<number | null>(null),
    shown = draft ?? forced ?? (sky ? 12 : kozhikodeToday().hour);
  useEffect(() => {
    const input = slider.current!;
    const done = () => void setHour(Number(input.value)).then(() => setDraft(null));
    input.addEventListener('change', done);
    return () => input.removeEventListener('change', done);
  }, []);
  return (
    <Row label="Hour in the city" find="time of day" kind="hour">
      <output>
        {shown}:00 <small>{forced === null && draft === null ? (sky ? '(noon)' : '(now)') : ''}</small>
      </output>
      <input
        ref={slider}
        type="range"
        data-dev="hour"
        aria-label="Hour"
        aria-valuetext={`${shown}:00`}
        min={0}
        max={23}
        step={1}
        value={shown}
        onChange={e => setDraft(Number(e.target.value))}
      />
      <Seg cols={3}>
        <Btn kind="choice" id="hour-live" on={forced === null} do={() => void apply({hour: null}, {seconds: 0.5})}>
          No hour
        </Btn>
        {HOURS.map(([name, h]) => (
          <Btn key={name} kind="choice" id={`hour-${name.toLowerCase()}`} on={forced === h} do={() => void setHour(h)}>
            {name} <span className="dv-num">{h}</span>
          </Btn>
        ))}
      </Seg>
    </Row>
  );
}

function Clock() {
  const {speed, paused} = usePanel(),
    city = document.documentElement.classList.contains('gl');
  return (
    <Row label="Animation clock" find="time pause step speed slow">
      <div className="dv-acts">
        <Btn id="pause" kind="toggle" off={!city} on={paused} do={() => panel.set({paused: !paused})}>
          {paused ? 'Resume' : 'Pause'}
        </Btn>
        <Btn
          id="step"
          off={!city}
          do={() => {
            if (!paused) panel.set({paused: true});
            devPort()?.step();
          }}
        >
          Step 1 frame
        </Btn>
      </div>
      <Seg cols={SPEEDS.length}>
        {SPEEDS.map(s => (
          <Btn
            key={s}
            kind="choice"
            id={`speed-${s}`}
            off={!city}
            on={speed === s}
            do={() => panel.set({speed: s, paused: false})}
          >
            <span className="dv-num">{s}x</span>
          </Btn>
        ))}
      </Seg>
    </Row>
  );
}

export function WorldTab() {
  useSyncExternalStore(changes.subscribe, changes.get);
  const words = new URLSearchParams(query()),
    weather = words.get('weather'),
    hour = words.get('hour'),
    festival = words.get('festival'),
    season = words.get('season'),
    github = words.get('github');
  return (
    <>
      <Hour forced={weather && hour !== null ? Number(hour) : null} sky={!!weather} />
      <Row label="Weather" find="sky">
        <Seg cols={3}>
          <Btn kind="choice" id="weather-live" on={!weather} do={() => void apply({weather: null, hour: null})}>
            live
          </Btn>
          {MOODS.map(m => (
            <Btn key={m} kind="choice" id={`weather-${m}`} on={weather === m} do={() => void sky({weather: m})}>
              {m}
            </Btn>
          ))}
        </Seg>
        {!isLive() && <p className="dv-note">Live weather is off in Options. Picking a sky or an hour turns it on.</p>}
      </Row>
      <Row label="Festival (up to 2)">
        <Seg cols={2}>
          <Btn kind="choice" id="festival-date" on={!festival} do={() => void dress({festival: null})}>
            by date
          </Btn>
          <Btn kind="choice" id="festival-none" on={festival === 'none'} do={() => void dress({festival: 'none'})}>
            none
          </Btn>
        </Seg>
        <div className="dv-acts">
          {FESTIVAL_IDS.map(id => (
            <Btn
              key={id}
              kind="toggle"
              id={`festival-${id}`}
              on={!!festival?.split(',').includes(id)}
              do={() => void dress({festival: toggleFestival(festival, id)})}
            >
              {id}
            </Btn>
          ))}
        </div>
      </Row>
      <Row label="Season">
        <Seg cols={3}>
          {['auto', ...SEASON_IDS].map(id => (
            <Btn
              key={id}
              kind="choice"
              id={`season-${id}`}
              on={(season ?? 'auto') === id}
              do={() => void dress({season: id === 'auto' ? null : id})}
            >
              {id}
            </Btn>
          ))}
        </Seg>
      </Row>
      <Row label="Presets" find="scene">
        <div className="dv-pair">
          {presets(kozhikodeToday()).map(p => (
            <Btn key={p.id} id={`preset-${p.id}`} do={() => void scene(p.words)}>
              {p.label}
            </Btn>
          ))}
        </div>
      </Row>
      <Row label="GitHub headlines">
        <Seg cols={3}>
          {[null, 'demo', 'off'].map(v => (
            <Btn
              key={v ?? 'live'}
              kind="choice"
              id={`github-${v ?? 'live'}`}
              on={github === v}
              do={() => void dress({github: v})}
            >
              {v ?? 'live'}
            </Btn>
          ))}
        </Seg>
      </Row>
      <Clock />
    </>
  );
}

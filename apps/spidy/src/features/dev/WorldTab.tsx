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
import {Btn, Row} from './parts';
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
      <output>
        {shown}:00 {forced === null && draft === null ? (sky ? '(noon)' : '(now)') : ''}
      </output>
      <Btn id="hour-live" on={forced === null} do={() => void apply({hour: null}, {seconds: 0.5})}>
        No hour
      </Btn>
      {HOURS.map(([name, h]) => (
        <Btn key={name} id={`hour-${name.toLowerCase()}`} on={forced === h} do={() => void setHour(h)}>
          {name} {h}
        </Btn>
      ))}
    </Row>
  );
}

function Clock() {
  const {speed, paused} = usePanel(),
    city = document.documentElement.classList.contains('gl');
  return (
    <Row label="Animation clock" find="time pause step speed slow">
      <Btn id="pause" off={!city} on={paused} do={() => panel.set({paused: !paused})}>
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
      {SPEEDS.map(s => (
        <Btn key={s} id={`speed-${s}`} off={!city} on={speed === s} do={() => panel.set({speed: s, paused: false})}>
          {s}x
        </Btn>
      ))}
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
      <Row label="Presets" find="scene">
        {presets(kozhikodeToday()).map(p => (
          <Btn key={p.id} id={`preset-${p.id}`} do={() => void scene(p.words)}>
            {p.label}
          </Btn>
        ))}
      </Row>
      <Hour forced={weather && hour !== null ? Number(hour) : null} sky={!!weather} />
      <Row label="Weather" find="sky">
        <Btn id="weather-live" on={!weather} do={() => void apply({weather: null, hour: null})}>
          live
        </Btn>
        {MOODS.map(m => (
          <Btn key={m} id={`weather-${m}`} on={weather === m} do={() => void sky({weather: m})}>
            {m}
          </Btn>
        ))}
        {!isLive() && <p className="dv-note">Live weather is off in Options. Picking a sky or an hour turns it on.</p>}
      </Row>
      <Row label="Season">
        {['auto', ...SEASON_IDS].map(id => (
          <Btn
            key={id}
            id={`season-${id}`}
            on={(season ?? 'auto') === id}
            do={() => void dress({season: id === 'auto' ? null : id})}
          >
            {id}
          </Btn>
        ))}
      </Row>
      <Row label="Festival (up to 2)">
        <Btn id="festival-date" on={!festival} do={() => void dress({festival: null})}>
          by date
        </Btn>
        <Btn id="festival-none" on={festival === 'none'} do={() => void dress({festival: 'none'})}>
          none
        </Btn>
        {FESTIVAL_IDS.map(id => (
          <Btn
            key={id}
            id={`festival-${id}`}
            on={!!festival?.split(',').includes(id)}
            do={() => void dress({festival: toggleFestival(festival, id)})}
          >
            {id}
          </Btn>
        ))}
      </Row>
      <Row label="GitHub headlines">
        {[null, 'demo', 'off'].map(v => (
          <Btn key={v ?? 'live'} id={`github-${v ?? 'live'}`} on={github === v} do={() => void dress({github: v})}>
            {v ?? 'live'}
          </Btn>
        ))}
      </Row>
      <Clock />
    </>
  );
}

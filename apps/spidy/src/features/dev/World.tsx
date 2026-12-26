/* weather, festival, headlines, graphics, motion. Everything changes in place: no reload, and the address is left
   alone */
import {useState} from 'react';
import {query} from '@/app/forced';
import {reduced, useStore} from '@/app/store';
import type {Graphics} from '@/app/prefs';
import {FESTIVAL_IDS} from '@/content/festivals';
import {isLive, setLive} from '@/content/weather';
import {apply, reset} from './actions';
import {SEASON_IDS} from '@/content/seasons';
import {toggleFestival} from './address';
import {Btn, Row, Section} from './parts';

const MOODS = ['clear', 'cloud', 'overcast', 'mist', 'drizzle', 'rain', 'heavy', 'storm'];
/** how a change that rebuilds the extras is made */
const FEST = {seconds: 0.5, rebuild: true};
const LEVELS: Graphics[] = ['auto', 'low', 'high'];

export function World() {
  const graphics = useStore(s => s.graphics),
    [, setTurn] = useState(0),
    words = new URLSearchParams(query()),
    weather = words.get('weather'),
    hour = words.get('hour') ?? '',
    festival = words.get('festival'),
    season = words.get('season'),
    github = words.get('github');
  /* the change is made in place; the panel reads itself again once it is */
  const read = (done: Promise<void>) => {
    setTurn(n => n + 1);
    void done.then(() => setTurn(n => n + 1));
  };
  const set = (changes: Record<string, string | null>, how?: {seconds?: number; rebuild?: boolean}) =>
    read(apply(changes, how));
  /* a made-up sky only shows while the visitor's weather switch is on */
  const force = (changes: Record<string, string | null>) => {
    if (!isLive()) setLive(true);
    set(changes);
  };
  const forced = (name: string) => (words.get(name) === null ? null : <i title="forced">●</i>);
  return (
    <Section title="World">
      <Row label="Weather">
        {forced('weather')}
        <Btn on={!weather} do={() => set({weather: null, hour: null})}>
          live
        </Btn>
        {MOODS.map(m => (
          <Btn key={m} on={weather === m} do={() => force({weather: m})}>
            {m}
          </Btn>
        ))}
        <label>
          hour{' '}
          <select
            aria-label="Weather hour"
            value={weather ? hour : ''}
            onChange={e => force({weather: weather ?? 'clear', hour: e.target.value || null})}
          >
            <option value="">noon</option>
            {Array.from({length: 24}, (_, i) => (
              <option key={i} value={i}>
                {i}:00
              </option>
            ))}
          </select>
        </label>
        {!isLive() && <p className="dv-note">Live weather is off in Options. Picking a mood turns it on.</p>}
      </Row>
      <Row label="Season">
        {forced('season')}
        {['auto', ...SEASON_IDS].map(id => (
          <Btn
            key={id}
            on={(season ?? 'auto') === id}
            do={() => set({season: id === 'auto' ? null : id}, {rebuild: true})}
          >
            {id}
          </Btn>
        ))}
      </Row>
      <Row label="Festival (up to 2)">
        {forced('festival')}
        <Btn on={!festival} do={() => set({festival: null}, FEST)}>
          by date
        </Btn>
        <Btn on={festival === 'none'} do={() => set({festival: 'none'}, FEST)}>
          none
        </Btn>
        {FESTIVAL_IDS.map(id => (
          <Btn
            key={id}
            on={!!festival?.split(',').includes(id)}
            do={() => set({festival: toggleFestival(festival, id)}, FEST)}
          >
            {id}
          </Btn>
        ))}
      </Row>
      <Row label="GitHub headlines">
        {forced('github')}
        {[null, 'demo', 'off'].map(v => (
          <Btn key={v ?? 'live'} on={github === v} do={() => set({github: v}, FEST)}>
            {v ?? 'live'}
          </Btn>
        ))}
      </Row>
      <Row label="Graphics">
        {forced('quality')}
        {LEVELS.map(level => (
          <Btn
            key={level}
            on={graphics === level}
            do={() => set({quality: level === 'auto' ? null : level}, {seconds: 0.5})}
          >
            {level}
          </Btn>
        ))}
      </Row>
      <Row label="Less motion">
        {forced('calm')}
        <Btn on={reduced} do={() => set({calm: reduced ? '0' : '1'}, FEST)}>
          {reduced ? 'on' : 'off'}
        </Btn>
      </Row>
      <Row>
        <Btn do={() => read(reset())}>Reset</Btn>
      </Row>
    </Section>
  );
}

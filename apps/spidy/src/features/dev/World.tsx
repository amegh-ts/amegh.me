/* weather, festival, headlines, graphics, motion. Everything changes in place: no reload, and the address is left
   alone */
import {useState} from 'react';
import {query} from '@/app/forced';
import {reduced, useStore} from '@/app/store';
import {FESTIVAL_IDS} from '@/content/festivals';
import {isLive, setLive} from '@/content/weather';
import {apply, chooseGraphics, holdGraphics, reset} from './actions';
import {devPort} from '@/engine/core/devPort';
import {SEASON_IDS} from '@/content/seasons';
import {toggleFestival} from './address';
import {Btn, Row, Section} from './parts';

const MOODS = ['clear', 'cloud', 'overcast', 'mist', 'drizzle', 'rain', 'heavy', 'storm'];
/** how a change that rebuilds the extras is made */
const FEST = {seconds: 0.5, rebuild: true};
const CHOICES = ['auto', 'low', 'high'] as const;
const HELD = ['cine', 0, 1, 2, 3, 4] as const;

export function World() {
  const graphics = useStore(s => s.graphics),
    held = devPort()?.quality.held?.() ?? null,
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
        {CHOICES.map(level => (
          <Btn key={level} on={held === null && graphics === level} do={() => read(chooseGraphics(level))}>
            {level}
          </Btn>
        ))}
        {HELD.map(level => (
          <Btn key={level} on={held === level} do={() => read(holdGraphics(level))}>
            {level === 'cine' ? level : `level ${level}`}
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

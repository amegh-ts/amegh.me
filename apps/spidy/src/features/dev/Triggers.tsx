import {useEffect, useState} from 'react';
import {store} from '@/app/store';
import {STOP_IDS} from '@/content/types';
import {devPort} from '@/engine/core/devPort';
import {flip, sayLine, webShot} from './actions';
import {lineGroups, pickLine} from './lines';
import {Btn, Row, Section, useNote} from './parts';

/** props arrive a moment after the city, so the list is read again now and then */
function useProps() {
  const [names, setNames] = useState('');
  useEffect(() => {
    const read = () => setNames(devPort()?.engine.pokes.names().join(' ') ?? '');
    read();
    const timer = window.setInterval(read, 1000);
    return () => clearInterval(timer);
  }, []);
  return names ? names.split(' ') : [];
}

export function Triggers() {
  const [group, setGroup] = useState(''),
    {note, say} = useNote(),
    props = useProps();
  const stop = () => STOP_IDS[store.get().current];
  const speak = () => {
    const line = pickLine(stop(), group);
    if (!line) return say('No lines of that kind at this stop.');
    sayLine(line);
    say(
      store.get().shown === null ? 'He only talks while he rests at a stop.' : `Said, if there is room: ${line.text}`,
    );
  };
  return (
    <Section title="Triggers">
      <Row label="Say a line">
        <select aria-label="Line category" value={group} onChange={e => setGroup(e.target.value)}>
          <option value="">random</option>
          {lineGroups(stop()).map(([name]) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <Btn do={speak}>Say it</Btn>
      </Row>
      <Row label="Props">
        {props.length === 0 && <span>none yet</span>}
        {props.map(id => (
          <Btn
            key={id}
            do={() => {
              const how = devPort()?.engine.pokes.fire(id);
              say(
                how === 'seen' ? `${id} played.` : how === 'unseen' ? `${id} played, out of sight.` : `${id}: not now.`,
              );
            }}
          >
            {id}
          </Btn>
        ))}
      </Row>
      <Row label="Hero">
        <Btn do={() => say(webShot(false) ? 'Web shot.' : 'No web: he has to be at rest at a stop.')}>Web shot</Btn>
        <Btn do={() => say(webShot(true) ? 'Split web shot.' : 'No web: he has to be at rest at a stop.')}>
          Split web
        </Btn>
        <Btn do={() => say(flip() ? 'Flip.' : 'No flip here (hanging, moving or less motion).')}>Flip</Btn>
      </Row>
      {note}
    </Section>
  );
}

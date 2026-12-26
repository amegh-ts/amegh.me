import {useSyncExternalStore} from 'react';
import {events, stamp} from './log';
import {Btn, Row, Section} from './parts';

export function Events() {
  const list = useSyncExternalStore(events.subscribe, events.all);
  return (
    <Section title={`Events (${list.length})`}>
      <ol className="dv-log" aria-label="Event log">
        {[...list].reverse().map((e, i) => (
          <li key={list.length - i}>
            <time>{stamp(e.at)}</time> {e.text}
          </li>
        ))}
      </ol>
      <Row>
        <Btn do={events.clear}>Clear log</Btn>
      </Row>
    </Section>
  );
}

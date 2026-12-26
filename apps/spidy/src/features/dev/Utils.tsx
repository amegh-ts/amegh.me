import {query} from '@/app/forced';
import {useState, useSyncExternalStore} from 'react';
import {store} from '@/app/store';
import {STOP_IDS} from '@/content/types';
import {forgetPreferences} from './actions';
import {stateAddress} from './address';
import {errors, stamp} from './log';
import {Btn, Row, Section, useNote} from './parts';

export function Utils() {
  const caught = useSyncExternalStore(errors.subscribe, errors.all),
    [address, setAddress] = useState(''),
    {note, say} = useNote();
  const copy = () => {
    const {current, issue, credits, graphics} = store.get(),
      made = stateAddress({
        href: new URL(query() || location.pathname, location.href).href,
        stop: STOP_IDS[current],
        issue,
        credits,
        graphics,
        plain: document.documentElement.classList.contains('plain'),
      });
    setAddress(made);
    /* no clipboard over plain http on another machine: the field below is there to copy by hand */
    const written = navigator.clipboard?.writeText(made);
    if (!written) return say('Copy it from the field.');
    written.then(
      () => say('Copied.'),
      () => say('Copy it from the field.'),
    );
  };
  return (
    <Section title="Utilities">
      <Row>
        <Btn do={copy}>Copy address for this state</Btn>
        <Btn
          do={() => {
            if (confirm("Clear this site's saved preferences and load the page again?")) forgetPreferences();
          }}
        >
          Reset saved preferences
        </Btn>
      </Row>
      {address && (
        <input readOnly aria-label="Address for this state" value={address} onFocus={e => e.target.select()} />
      )}
      {note}
      <p className="dv-label">Console errors since load: {caught.length}</p>
      <ol className="dv-log" aria-label="Console errors">
        {caught.map((e, i) => (
          <li key={i}>
            <time>{stamp(e.at)}</time> {e.text}
          </li>
        ))}
      </ol>
      {caught.length > 0 && (
        <Row>
          <Btn do={errors.clear}>Clear errors</Btn>
        </Row>
      )}
    </Section>
  );
}

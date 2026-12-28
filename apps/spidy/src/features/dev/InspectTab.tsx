import {useState, useSyncExternalStore} from 'react';
import {store} from '@/app/store';
import {STOP_IDS} from '@/content/types';
import {forgetPreferences} from './actions';
import {stopAddress} from './address';
import {errors, events, stamp} from './log';
import {Btn, holdFocus, Row, useNote} from './parts';
import {useReadout} from './useReadout';

function Numbers() {
  const {rows} = useReadout();
  return (
    <div data-group="read-out">
      <Row label="Read-out" find="numbers frame time fps draw calls">
        <dl className="dv-readout">
          {rows.map(([name, value]) => (
            <div key={name} data-row={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </Row>
    </div>
  );
}

export function InspectTab() {
  const list = useSyncExternalStore(events.subscribe, events.all),
    caught = useSyncExternalStore(errors.subscribe, errors.all),
    [address, setAddress] = useState(''),
    {note, say} = useNote();
  const copy = () => {
    const {current, issue, credits} = store.get(),
      made = stopAddress({href: location.href, stop: STOP_IDS[current], issue, credits});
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
    <>
      <Row find="link utilities" kind="stack">
        <Btn id="copy-link" do={copy}>
          Copy link to this stop
        </Btn>
        {address && <input readOnly aria-label="Link to this stop" value={address} onFocus={e => e.target.select()} />}
        {note}
      </Row>
      <Numbers />
      <Row label={`Console errors since load: ${caught.length}`}>
        <ol className="dv-log" aria-label="Console errors">
          {caught.map((e, i) => (
            <li key={i}>
              <time>{stamp(e.at)}</time> {e.text}
            </li>
          ))}
        </ol>
        {caught.length > 0 && (
          <Btn
            id="clear-errors"
            do={() => {
              holdFocus();
              errors.clear();
            }}
          >
            Clear errors
          </Btn>
        )}
      </Row>
      <Row label={`Events (${list.length})`} find="log">
        <ol className="dv-log" aria-label="Event log">
          {[...list].reverse().map((e, i) => (
            <li key={list.length - i}>
              <time>{stamp(e.at)}</time> {e.text}
            </li>
          ))}
        </ol>
        <Btn id="clear-log" do={events.clear}>
          Clear log
        </Btn>
      </Row>
      <Row find="preferences storage reset">
        <Btn
          id="forget"
          do={() => {
            if (confirm("Forget this site's saved preferences and load the page again?")) forgetPreferences();
          }}
        >
          Forget saved preferences
        </Btn>
      </Row>
    </>
  );
}

import {reduced, useStore} from '@/app/store';
import {railLabels} from '@/content/rail';
import {STOP_IDS} from '@/content/types';
import {goTo, replay} from './actions';
import {Btn, Row, Section} from './parts';

export function Go() {
  const current = useStore(s => s.current),
    city = document.documentElement.classList.contains('gl');
  return (
    <Section title="Go to">
      <Row label="Stops">
        {STOP_IDS.map((id, i) => (
          <Btn key={id} on={i === current} do={() => goTo(i)}>
            {railLabels[id]}
          </Btn>
        ))}
      </Row>
      <Row>
        <Btn off={current === 0} do={() => goTo(current - 1)}>
          Previous
        </Btn>
        <Btn off={current === STOP_IDS.length - 1} do={() => goTo(current + 1)}>
          Next
        </Btn>
        <Btn off={!city || reduced} do={replay}>
          Replay flight
        </Btn>
      </Row>
    </Section>
  );
}

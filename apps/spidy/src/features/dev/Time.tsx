import {devPort} from '@/engine/core/devPort';
import {Btn, Row, Section} from './parts';
import {panel, SPEEDS, usePanel} from './state';

export function Time() {
  const {speed, paused} = usePanel(),
    city = document.documentElement.classList.contains('gl');
  return (
    <Section title="Time (city clock)">
      <Row>
        <Btn off={!city} on={paused} do={() => panel.set({paused: !paused})}>
          {paused ? 'Resume' : 'Pause'}
        </Btn>
        <Btn
          off={!city}
          do={() => {
            if (!paused) panel.set({paused: true});
            devPort()?.step();
          }}
        >
          Step 1 frame
        </Btn>
      </Row>
      <Row label="Speed">
        {SPEEDS.map(s => (
          <Btn key={s} off={!city} on={speed === s} do={() => panel.set({speed: s, paused: false})}>
            {s}x
          </Btn>
        ))}
      </Row>
    </Section>
  );
}

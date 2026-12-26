import {Section} from './parts';
import {useReadout} from './useReadout';

export function Numbers() {
  const rows = useReadout();
  return (
    <Section title="Read-out">
      <dl className="dv-readout">
        {rows.map(([name, value]) => (
          <div key={name} data-row={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

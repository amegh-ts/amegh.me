/* always in sight: what is on screen, what of it is forced, and the way back */
import {release, resetAll} from './actions';
import {holdFocus} from './parts';
import {useReadout} from './useReadout';

/** a frame of up to 18 ms keeps 55 a second; past 34 ms it is under 30 */
const cue = (value: string) => {
  const ms = parseFloat(value);
  return Number.isNaN(ms) ? undefined : ms <= 18 ? 'fine' : ms <= 34 ? 'slow' : 'bad';
};

export function ResetAll() {
  const forced = useReadout().status.some(s => s.forced);
  return (
    <button
      type="button"
      data-dev="reset-all"
      className="dv-icon"
      title="Reset all"
      aria-label="Reset all"
      disabled={!forced}
      onClick={() => {
        holdFocus();
        void resetAll();
      }}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d="M3 8a5 5 0 1 0 1.6-3.7M4.2 1.6v3h3" />
      </svg>
    </button>
  );
}

export function Status() {
  const {status} = useReadout();
  return (
    <div className="dv-status" role="group" aria-label="Status">
      {status.map(({id, label, value, forced}) =>
        forced && id !== 'stop' && id !== 'frame' ? (
          <button
            key={id}
            type="button"
            data-dev={`status-${id}`}
            className="dv-item dv-forced"
            title={`${label} is forced. Press to release it`}
            aria-label={`${label} ${value}, forced. Release`}
            onClick={() => {
              holdFocus();
              void release(id);
            }}
          >
            <small>{label}</small> <b>{value}</b> <span aria-hidden="true">×</span>
          </button>
        ) : (
          <span
            key={id}
            className="dv-item"
            data-dev={`status-${id}`}
            data-cue={id === 'frame' ? cue(value) : undefined}
          >
            <small>{label}</small> <b>{value}</b>
          </span>
        ),
      )}
    </div>
  );
}

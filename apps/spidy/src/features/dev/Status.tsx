/* always in sight: what is on screen, what of it is forced, and the way back */
import {release, resetAll} from './actions';
import {useReadout} from './useReadout';

export function Status() {
  const {status} = useReadout(),
    forced = status.some(s => s.forced);
  return (
    <div className="dv-status" role="group" aria-label="Status">
      <button
        type="button"
        data-dev="reset-all"
        className="dv-reset"
        disabled={!forced}
        onClick={() => void resetAll()}
      >
        Reset all
      </button>
      {status.map(({id, label, value, forced}) =>
        forced && id !== 'stop' && id !== 'frame' ? (
          <button
            key={id}
            type="button"
            data-dev={`status-${id}`}
            className="dv-item dv-forced"
            title={`${label} is forced. Press to release it`}
            aria-label={`${label} ${value}, forced. Release`}
            onClick={() => void release(id)}
          >
            <small>{label}</small> {value} <span aria-hidden="true">×</span>
          </button>
        ) : (
          <span key={id} className="dv-item" data-dev={`status-${id}`}>
            <small>{label}</small> {value}
          </span>
        ),
      )}
    </div>
  );
}

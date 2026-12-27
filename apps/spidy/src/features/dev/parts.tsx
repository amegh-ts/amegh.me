/* the few shapes the tabs are made of */
import {type ReactNode, useState} from 'react';

/** `find` is what the filter box knows a row by, beside its buttons' own words */
export const Row = ({
  label,
  find,
  kind,
  children,
}: {
  label?: string;
  find?: string;
  kind?: string;
  children: ReactNode;
}) => (
  <div
    className={`dv-row${kind ? ` dv-${kind}` : ''}`}
    role="group"
    aria-label={label}
    data-find={`${label ?? ''} ${find ?? ''}`}
  >
    {label && <span className="dv-label">{label}</span>}
    {children}
  </div>
);

/** for a press that takes its own button away or switches it off, so that the focus is not lost with it */
export const holdFocus = () =>
  document.querySelector<HTMLElement>('#spidy-dev .dv-panel')?.focus({preventScroll: true});

/** an exclusive choice: equal cells in one track */
export const Seg = ({cols, children}: {cols: number; children: ReactNode}) => (
  <div className="dv-seg" style={{gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`}}>
    {children}
  </div>
);

interface ButtonProps {
  /** a steady name for tests, whatever the label says */ id?: string;
  /** how it looks: one of an exclusive set, something switched on and off, or done once */
  kind?: 'choice' | 'toggle' | 'action';
  /** the main action of its group */ primary?: boolean;
  on?: boolean;
  off?: boolean;
  title?: string;
  do(): void;
  children: ReactNode;
}
export const Btn = ({id, kind = 'action', primary, on, off, title, do: act, children}: ButtonProps) => (
  <button
    type="button"
    className={`dv-${kind}${primary ? ' dv-primary' : ''}`}
    data-dev={id}
    aria-pressed={on}
    disabled={off}
    title={title}
    onClick={act}
  >
    {children}
  </button>
);

/** says how the last trigger went */
export function useNote() {
  const [note, set] = useState('');
  return {
    note: note && (
      <p className="dv-note" role="status">
        {note}
      </p>
    ),
    say: set,
  };
}

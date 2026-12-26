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

interface ChoiceProps {
  /** a steady name for tests, whatever the label says */ id?: string;
  on?: boolean;
  off?: boolean;
  title?: string;
  do(): void;
  children: ReactNode;
}
export const Btn = ({id, on, off, title, do: act, children}: ChoiceProps) => (
  <button type="button" data-dev={id} aria-pressed={on} disabled={off} title={title} onClick={act}>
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

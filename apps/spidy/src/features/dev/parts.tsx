/* the few shapes the sections are made of */
import {type ReactNode, useState} from 'react';

export function Section({title, children}: {title: string; children: ReactNode}) {
  return (
    <details className="dv-section" open>
      <summary>{title}</summary>
      {children}
    </details>
  );
}

export const Row = ({label, children}: {label?: string; children: ReactNode}) => (
  <div className="dv-row" role="group" aria-label={label}>
    {label && <span className="dv-label">{label}</span>}
    {children}
  </div>
);

interface ChoiceProps {
  on?: boolean;
  off?: boolean;
  do(): void;
  children: ReactNode;
}
export const Btn = ({on, off, do: act, children}: ChoiceProps) => (
  <button type="button" aria-pressed={on} disabled={off} onClick={act}>
    {children}
  </button>
);

/** says how the last trigger went */
export function useNote() {
  const [note, set] = useState('');
  return {note: note && <p className="dv-note">{note}</p>, say: set};
}

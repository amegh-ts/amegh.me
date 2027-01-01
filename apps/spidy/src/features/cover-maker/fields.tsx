import {useEffect, useRef} from 'react';
import {COVER, THUMB} from './thumbs';

interface WordsProps {
  label: string;
  id: string;
  value: string;
  set(value: string): void;
  /** longest text */ most: number;
  hint: string;
  /** printed on the cover at all */ on: boolean;
  turn(on: boolean): void;
}
/** a line of text with a switch to leave it off the cover */
export const Words = ({label, id, value, set, most, hint, on, turn}: WordsProps) => (
  <div>
    <div className="label">
      <label htmlFor={id}>{label}</label>
      {on && value.length >= most - 6 && (
        <span className="count" id={`${id}-count`}>
          {value.length}/{most}
        </span>
      )}
      <label className="show">
        <input
          type="checkbox"
          checked={on}
          aria-label={`Show ${label.toLowerCase()}`}
          onChange={e => turn(e.target.checked)}
        />
        Show
      </label>
    </div>
    <input
      id={id}
      type="text"
      value={value}
      maxLength={most}
      aria-describedby={on && value.length >= most - 6 ? `${id}-count` : undefined}
      disabled={!on}
      autoComplete="off"
      enterKeyHint="done"
      placeholder={on ? hint : 'Hidden'}
      onChange={e => set(e.target.value)}
    />
  </div>
);

interface PickProps {
  legend: string;
  names: readonly string[];
  /** a spot of colour in front of each name */ chips?: readonly string[];
  now: number;
  set(index: number): void;
  className?: string;
  /** nothing to choose for now. It keeps its place, so what is under it does not move */ off?: boolean;
}
export const Pick = ({legend, names, chips, now, set, className, off}: PickProps) => (
  <fieldset className={className} disabled={off}>
    <legend>{legend}</legend>
    <div className="row">
      {names.map((n, i) => (
        <button key={n} type="button" aria-pressed={i === now} onClick={() => set(i)}>
          {chips && <i style={{background: chips[i]}} aria-hidden="true" />}
          {n}
        </button>
      ))}
    </div>
  </fieldset>
);

interface TilesProps {
  legend: string;
  names: readonly string[];
  /** is this one picked */ on(index: number): boolean;
  pick(index: number): void;
  /** fills the small picture; undefined leaves the button plain */
  paint(index: number): ((to: HTMLCanvasElement) => Promise<void>) | undefined;
  /** pictures shaped like a cover */ covers?: boolean;
  /** the shuffle leaves this alone */ kept?: boolean;
  keep?(): void;
}
/** a grid of buttons, each with a picture of what it does */
export const Tiles = ({legend, names, on, pick, paint, covers, kept, keep}: TilesProps) => {
  const box = useRef<HTMLDivElement>(null);
  /* one after another, so the page stays quick while the first pictures are made */
  useEffect(() => {
    let gone = false;
    void (async () => {
      for (const [i, c] of [...box.current!.querySelectorAll('canvas')].entries()) {
        await new Promise(r => setTimeout(r, 8));
        if (gone) return;
        await paint(+(c.dataset.n ?? i))?.(c).catch(() => {});
      }
    })();
    return () => {
      gone = true;
    };
  }, []);
  const {w, h} = covers ? COVER : THUMB;
  return (
    <fieldset>
      <legend>{legend}</legend>
      {keep && (
        <label className="show keep">
          <input type="checkbox" checked={kept} onChange={keep} />
          Keep when shuffling
        </label>
      )}
      <div className={covers ? 'tiles covers' : 'tiles'} ref={box}>
        {names.map((n, i) => (
          <button key={n} type="button" aria-pressed={on(i)} onClick={() => pick(i)}>
            {paint(i) ? (
              <canvas data-n={i} width={w} height={h} aria-hidden="true" />
            ) : (
              <span className="none" aria-hidden="true" />
            )}
            {n}
          </button>
        ))}
      </div>
    </fieldset>
  );
};

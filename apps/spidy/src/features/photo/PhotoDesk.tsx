import {useEffect, useRef, useState} from 'react';
import {headlines, paper, photoCaptions, prices, stories, type Scoop} from '@/content/frontpage';
import {STOP_IDS} from '@/content/types';
import {takeSnapshot} from '@/engine/core/snapshot';
import {fonts, makePress, type Edition} from './compose';
import type {Look} from './picture';
import {PICTURE} from './sizes';
import {useSaving} from './useSaving';
import './desk.css';

const LOOKS: [Look, string][] = [
  ['news', 'Newsprint'],
  ['comic', 'Colour'],
  ['night', 'Night'],
];

const random = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

/** the photograph of the frame the city stopped on, and where he was */
function shoot() {
  try {
    const shot = takeSnapshot(PICTURE.w, PICTURE.h);
    if (!shot) return null;
    const scoop: Scoop = shot.at === null ? 'flight' : STOP_IDS[shot.at];
    return {scoop, print: makePress(shot.picture, shot.him)};
  } catch (e) {
    console.warn('The photograph could not be taken:', e);
    return null;
  }
}

function edition(scoop: Scoop): Edition {
  const now = new Date();
  return {
    headline: random(headlines[scoop]),
    kicker: random(paper.kickers),
    caption: random(photoCaptions[scoop]),
    story: stories[scoop],
    price: random(prices),
    date: now.toLocaleDateString('en-GB', {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'}),
    issue: Math.floor(1000 + Math.random() * 9000),
  };
}

export default function PhotoDesk({close}: {close: () => void}) {
  const [shot] = useState(shoot),
    [page, setPage] = useState(() => shot && edition(shot.scoop)),
    [look, setLook] = useState<Look>('news'),
    [ready, setReady] = useState(false),
    view = useRef<HTMLCanvasElement>(null),
    full = useRef<HTMLCanvasElement | null>(null);
  const {busy, problem, canShare, save, share} = useSaving(() => full.current);

  useEffect(() => {
    if (!shot || !page) return;
    let gone = false;
    const draw = () => {
      full.current ||= document.createElement('canvas');
      shot.print(full.current, look, page);
      const v = view.current!,
        /* as many pixels as the preview shows, drawn down smoothly so the print dots do not ripple */
        w = Math.min(1600, Math.round((v.clientWidth || 400) * Math.min(devicePixelRatio || 1, 2)));
      v.width = w;
      v.height = Math.round(w * 1.25);
      const g = v.getContext('2d')!;
      g.imageSmoothingQuality = 'high';
      g.drawImage(full.current, 0, 0, v.width, v.height);
      setReady(true);
    };
    /* the flash is on screen first, then the heavy part */
    const wait = fonts().then(() => new Promise(r => setTimeout(r, full.current ? 0 : 60)));
    void wait.then(() => !gone && draw());
    addEventListener('resize', draw);
    return () => {
      gone = true;
      removeEventListener('resize', draw);
    };
  }, [shot, page, look]);

  const another = () =>
    page &&
    shot &&
    setPage(p => {
      const list = headlines[shot.scoop];
      return {
        ...p!,
        headline: list[(list.indexOf(p!.headline) + 1) % list.length],
        caption: random(photoCaptions[shot.scoop]),
      };
    });

  return (
    <div className="desk">
      <div className="proof">
        {shot ? (
          <canvas
            ref={view}
            data-ready={ready || undefined}
            role="img"
            aria-label={page ? `Front page. ${page.headline}. ${page.caption}` : undefined}
          />
        ) : (
          <p role="alert">The camera could not take the picture. Close this window and try again.</p>
        )}
      </div>
      <div className="side">
        <h2>Hot off the press</h2>
        <div className="looks" role="group" aria-label="Look of the page">
          {LOOKS.map(([id, name]) => (
            <button key={id} type="button" aria-pressed={look === id} disabled={!shot} onClick={() => setLook(id)}>
              {name}
            </button>
          ))}
        </div>
        <button type="button" className="btn" disabled={!shot} onClick={another}>
          New headline
        </button>
        <div className="keep">
          <button type="button" className="btn main" autoFocus disabled={!ready || busy} onClick={save}>
            {busy ? 'Printing' : 'Save'}
          </button>
          {canShare && (
            <button type="button" className="btn" disabled={!ready || busy} onClick={share}>
              Share
            </button>
          )}
        </div>
        <p role="status">{problem}</p>
        <button type="button" className="btn back" onClick={close}>
          Back to the city
        </button>
      </div>
    </div>
  );
}

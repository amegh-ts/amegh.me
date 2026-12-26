import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import cutout from '@/assets/art/hero-cut.webp';
import {shuffled} from './choices';
import {cast, compose} from './compose';
import {ACTS, PLACES, SIZES} from './looks';
import {Options} from './Options';
import {front} from './print/front';
import {lineFor, VOICES, voiceOf} from './match';
import {behind, between, masthead, noise, press, type Layers} from './print/press';
import {RIVALS} from './rivals';
import {makeStudio, type Studio, type View} from './studio';
import {makeThumbs, type Thumbs} from './thumbs';
import {reduced} from '@/app/store';
import {clamp} from '@/engine/lib/math';
import {Pick, Words} from './fields';
import {usePicks} from './usePicks';
import {REST, usePosing} from './usePosing';
import {touch, useSaving} from './useSaving';

const picture = (src: string) =>
  new Promise<HTMLImageElement>((done, fail) => {
    const i = new Image();
    i.onload = () => done(i);
    i.onerror = fail;
    i.src = src;
  });
/* sharpness of the live picture and of the saved one, as a share of 1080 wide */
const LIVE = touch ? 0.8 : 1,
  SAVED = touch ? 1.5 : 2;

export default function CoverDesk({close}: {close(): void}) {
  const [name, setName] = useState(''),
    [line, setLine] = useState('');
  const [titled, setTitled] = useState(true),
    [spoken, setSpoken] = useState(true);
  const {choices, change, undo, undoable, keeps, toggle} = usePicks(),
    {act, place, print, title, size, rival, extras} = choices;
  const [art, setArt] = useState<HTMLImageElement | null>(null),
    [face, setFace] = useState<HTMLCanvasElement | null>(null);
  /* flat: no 3D here, so he keeps the one pose of the cut-out */
  const [flat, setFlat] = useState(false);
  const [ready, setReady] = useState(false),
    [thumbs, setThumbs] = useState<Thumbs | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const studio = useRef<Studio | null>(null),
    still = useRef<HTMLImageElement | null>(null),
    view = useRef({...REST});
  const loop = useRef({until: 0, last: 0, raf: 0, came: 0}),
    draw = useRef((_dt: number) => {});

  const {w, h} = SIZES[size],
    A = ACTS[act],
    P = PLACES[place];
  /* where everybody stands follows from the picks and the words */
  const made = useMemo(
      () =>
        compose(choices, {title: titled ? name : null, line: spoken ? line : null}, ready ? studio.current : null, {
          art,
          bomb: ready && extras.includes('Pumpkin bombs') ? (thumbs?.pumpkin() ?? null) : null,
          face,
        }),
      [choices, titled, name, spoken, line, ready, art, thumbs, face],
    ),
    bare = made.sheet,
    {ahead, view: seat} = made,
    who = bare.plan.meet && RIVALS[rival].who,
    where = JSON.stringify([bare.plan, rival, size]),
    loud = String(bare.shout);
  /* the villain stands still, so his picture is taken once for each place */
  const played = useMemo(() => cast(bare, ready ? studio.current : null, rival, LIVE), [ready, where, face]),
    paper = {...bare, rival: played.rival, closeups: played.closeups};

  /* each layer is redrawn only when something on it changes */
  const back = useMemo(
    () => (ready ? behind(paper, LIVE) : null),
    [ready, art, place, print, act, size, played, extras],
  );
  const top = useMemo(
    () => (ready ? masthead(paper, LIVE) : null),
    [ready, paper.name, title, paper.tint, size, extras],
  );
  const middle = useMemo(() => (ready ? between(paper, LIVE) : null), [ready, size, played, extras, paper.bomb]);
  const word = useMemo(() => (ready ? noise(paper, LIVE) : null), [ready, size, paper.sound, loud]);
  const over = useMemo(
    () => (ready ? front(paper, LIVE, face) : null),
    [ready, paper.name, paper.line, act, size, face, extras],
  );

  /* he walks to a new place on the sheet instead of jumping there */
  const stand = useRef({zoom: seat.zoom, x: seat.x, y: seat.y});
  const see = (come = 0, share = 1): View => {
    const at = stand.current;
    for (const n of ['zoom', 'x', 'y'] as const) at[n] += (seat[n] - at[n]) * share;
    const mine = view.current;
    return {
      act: A,
      place: P,
      turn: mine.turn,
      tilt: mine.tilt,
      zoom: mine.zoom * at.zoom,
      x: mine.x + at.x,
      y: mine.y + at.y - come,
    };
  };
  /** where his head is on a sheet this large */
  const headOn = (wide: number, tall: number): [number, number, number] | null => {
    const at = studio.current?.head();
    return at ? [at[0] * wide, at[1] * tall, at[2] * wide] : null;
  };
  draw.current = dt => {
    if (!canvas.current || !back || !top || !middle || !word || !over) return;
    /* the first time he drops in from above */
    const c = loop.current,
      t = c.came ? clamp((performance.now() - c.came) / 620, 0, 1) : 1,
      come = reduced ? 0 : (1 - t) ** 3 * 1.5;
    const layers: Layers = {back, title: top, middle, noise: word, front: over};
    const hero = studio.current
      ? studio.current.render(
          see(come, dt ? 1 - Math.exp(-dt * 9) : 1),
          Math.round(w * LIVE),
          Math.round(h * LIVE),
          dt,
          {live: true},
        )
      : still.current;
    press(canvas.current, paper, layers, hero, LIVE, ahead, headOn(w, h), view.current.turn);
  };
  const wake = useCallback((ms: number) => {
    const c = loop.current;
    c.until = Math.max(c.until, performance.now() + ms);
    if (c.raf) return;
    c.last = performance.now();
    const step = (now: number) => {
      const on = now < c.until;
      draw.current(on && !reduced ? clamp((now - c.last) / 1000, 0.001, 0.05) : 0);
      c.last = now;
      c.raf = on ? requestAnimationFrame(step) : 0;
    };
    c.raf = requestAnimationFrame(step);
  }, []);

  /* fonts and the 3D stage; without 3D a cut-out picture of him stands in */
  useEffect(() => {
    let gone = false;
    const fonts = Promise.allSettled([
      document.fonts.load('200px Bangers'),
      document.fonts.load('700 40px "Barlow Condensed"'),
    ]);
    const stage = makeStudio().then(
      s => {
        if (gone) s.stop();
        else studio.current = s;
      },
      async err => {
        console.warn('3D stage unavailable:', err);
        still.current = await picture(cutout).catch(() => null);
      },
    );
    Promise.all([fonts, stage]).then(() => {
      if (gone) return;
      const s = studio.current;
      if (s) {
        const f = document.createElement('canvas');
        f.width = f.height = 640;
        f.getContext('2d')!.drawImage(
          s.render({act: ACTS[6], place: PLACES[3], ...REST, turn: 22, tilt: 4}, 640, 640, 0, {face: true}),
          0,
          0,
        );
        setFace(f);
      }
      loop.current.came = performance.now();
      setThumbs(makeThumbs(s, picture));
      setFlat(!s);
      setReady(true);
    });
    return () => {
      gone = true;
      cancelAnimationFrame(loop.current.raf);
      loop.current.raf = 0;
      studio.current?.stop();
      studio.current = null;
    };
  }, []);

  useEffect(() => {
    let old = false;
    if (!P.art) {
      setArt(null);
      return;
    }
    picture(P.art).then(
      i => {
        if (!old) {
          setArt(i);
          setProblem('');
        }
      },
      () => {
        if (!old) setProblem('The backdrop did not load. Check your connection and pick it again.');
      },
    );
    return () => {
      old = true;
    };
  }, [P]);
  useEffect(() => {
    if (ready) wake(1500);
  }, [ready, act, place, where, wake]);
  useEffect(() => {
    if (ready) wake(30);
  }, [ready, back, top, middle, word, over, made, wake]);

  const {settle, moved, handlers} = usePosing(canvas, view, () => !!studio.current, wake);

  const shuffle = () => {
    change(c => shuffled(c, flat, keeps));
    settle();
  };

  /* the saved picture is printed again from scratch, larger than the one on screen */
  const printed = () => {
    const k = SAVED,
      out = document.createElement('canvas'),
      big = cast(bare, studio.current, rival, k),
      layers = {
        back: behind(big, k),
        title: masthead(big, k),
        middle: between(big, k),
        noise: noise(big, k),
        front: front(big, k, face),
      };
    const hero = studio.current ? studio.current.render(see(), Math.round(w * k), Math.round(h * k)) : still.current;
    press(out, big, layers, hero, k, ahead, headOn(w, h), view.current.turn);
    wake(30);
    return out;
  };
  const {busy, problem, setProblem, canShare, save, share} = useSaving(printed, paper.name, ready);
  return (
    <div className="maker">
      <div className="stage">
        <canvas
          ref={canvas}
          width={w * LIVE}
          height={h * LIVE}
          tabIndex={0}
          role="img"
          data-ready={ready || undefined}
          aria-label={`Comic cover ${titled ? `titled ${paper.name}` : 'without a title'}. ${A.name} pose, ${P.name.toLowerCase()} backdrop.${who ? ` ${RIVALS[rival].name} against him.` : ''}${flat ? '' : ' Arrow keys turn the hero, plus and minus zoom.'}`}
          {...handlers}
        />
        <p className="tip">
          {flat ? (
            'Pick a backdrop and a print'
          ) : moved ? (
            <button
              type="button"
              onClick={() => {
                settle();
                wake(60);
              }}
            >
              Put him back
            </button>
          ) : touch ? (
            'Drag to turn him, pinch to zoom'
          ) : (
            'Drag to turn him, scroll to zoom'
          )}
        </p>
      </div>
      <form
        onSubmit={e => {
          e.preventDefault();
          void save();
        }}
      >
        <div className="top">
          <h2 id="cover-title">Your comic cover</h2>
          <span className="row">
            <button
              className="shuffle back"
              type="button"
              disabled={!undoable}
              onClick={() => {
                undo();
                settle();
              }}
            >
              Undo
            </button>
            <button className="shuffle" type="button" onClick={shuffle}>
              Shuffle
            </button>
          </span>
        </div>
        <div className="words">
          <Words
            label="Title"
            id="cover-name"
            value={name}
            set={setName}
            most={24}
            hint={choices.called === 'You' ? 'Your name' : choices.called}
            on={titled}
            turn={setTitled}
          />
          <Words
            label="Line"
            id="cover-line"
            value={line}
            set={setLine}
            most={40}
            hint={lineFor(choices.voice, flat ? 0 : rival, act)}
            on={spoken}
            turn={setSpoken}
          />
        </div>
        {spoken && !flat && (
          <Pick
            className="who"
            legend="Who says it"
            names={rival ? VOICES : VOICES.slice(0, 2)}
            now={voiceOf(choices.voice, rival)}
            set={voice => change(c => ({...c, voice}))}
          />
        )}
        {thumbs && (
          <Options
            choices={choices}
            set={more => {
              change(c => ({...c, ...more}));
              if (more.act !== undefined) settle();
            }}
            thumbs={thumbs}
            face={face}
            flat={flat}
            titled={titled}
            keeps={keeps}
            toggle={toggle}
          />
        )}
        <div className="acts">
          <button className="btn main" type="submit" disabled={busy || !ready}>
            {busy ? 'Printing' : 'Save picture'}
          </button>
          {canShare && (
            <button className="btn" type="button" disabled={busy || !ready} onClick={() => void share()}>
              Share
            </button>
          )}
          <button className="btn" type="button" onClick={close}>
            Close
          </button>
        </div>
        <p role="status">{problem}</p>
      </form>
    </div>
  );
}

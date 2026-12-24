import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import cutout from '@/assets/art/hero-cut.webp';
import {FIRST, shuffled, type Choices} from './choices';
import {ACTS, PLACES, SIZES} from './looks';
import {Options} from './Options';
import {front} from './print/front';
import {twoRows} from './print/lettering';
import {behind, between, masthead, press, type Layers} from './print/press';
import type {Sheet} from './print/sheet';
import {RIVALS} from './rivals';
import {makeStudio, type Studio, type View} from './studio';
import {makeThumbs, type Thumbs} from './thumbs';
import {reduced} from '@/app/store';
import {clamp} from '@/engine/lib/math';
import {Words} from './fields';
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
  const [choices, setChoices] = useState<Choices>(FIRST),
    {act, place, print, title, tint, size, rival, sound, extras} = choices;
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
    P = PLACES[place],
    who = RIVALS[rival].who;
  /* the villain stands still, so his picture is taken once for each size */
  const foe = (k: number) => (who && studio.current?.rivals.shoot(rival, Math.round(w * k), Math.round(h * k))) || null,
    loomer = useMemo(() => (ready ? foe(LIVE) : null), [ready, rival, size]);
  const paper: Sheet = {
    w,
    h,
    name: titled ? name.trim() || 'You' : '',
    line: spoken ? line.trim() || A.line : '',
    place: P,
    art,
    print,
    title,
    tint,
    rival: loomer,
    glow: who?.glow,
    bomb: ready && extras.includes('Pumpkin bombs') ? (thumbs?.pumpkin() ?? null) : null,
    extras,
    sound,
    rush: A.rush,
  };

  /* under a two-row title, and on a wallpaper with a clock on top, he sits lower. Hanging feet would cover the second row */
  const tight = twoRows(paper.name),
    sink = (h > 1500 ? (titled ? 0.27 : 0.12) : titled ? 0 : -0.07) + (tight && !A.hang ? 0.05 : 0),
    shrink = (tight ? 0.92 : titled ? 1 : 1.1) * (who ? 0.84 : 1),
    /* with somebody behind him he makes room: smaller, lower, to the side */
    aside = who ? -0.11 : 0,
    under = who ? (h > 1500 ? (A.hang ? -0.17 : -0.05) : 0.07) : 0,
    ahead = tight && !!A.hang;

  /* each layer is redrawn only when something on it changes */
  const back = useMemo(
    () => (ready ? behind(paper, LIVE) : null),
    [ready, art, place, print, act, size, loomer, extras],
  );
  const top = useMemo(() => (ready ? masthead(paper, LIVE) : null), [ready, name, titled, title, tint, size, extras]);
  const middle = useMemo(() => (ready ? between(paper, LIVE) : null), [ready, size, sound, extras]);
  const over = useMemo(
    () => (ready ? front(paper, LIVE, face) : null),
    [ready, name, titled, line, spoken, act, size, face, extras],
  );

  const see = useCallback(
    (come = 0): View => ({
      act: A,
      place: P,
      ...view.current,
      zoom: view.current.zoom * shrink,
      x: view.current.x + aside,
      y: view.current.y + sink + under - come,
    }),
    [A, P, sink, shrink, aside, under],
  );
  /** where his head is on a sheet this large */
  const headOn = (wide: number, tall: number): [number, number, number] | null => {
    const at = studio.current?.head();
    return at ? [at[0] * wide, at[1] * tall, at[2] * wide] : null;
  };
  draw.current = dt => {
    if (!canvas.current || !back || !top || !middle || !over) return;
    /* the first time he drops in from above */
    const c = loop.current,
      t = c.came ? clamp((performance.now() - c.came) / 620, 0, 1) : 1,
      come = reduced ? 0 : (1 - t) ** 3 * 1.5;
    const layers: Layers = {back, title: top, middle, front: over};
    const hero = studio.current
      ? studio.current.render(see(come), Math.round(w * LIVE), Math.round(h * LIVE), dt)
      : still.current;
    press(canvas.current, paper, layers, hero, LIVE, ahead, headOn(w, h));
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
        f.width = f.height = 280;
        f.getContext('2d')!.drawImage(
          s.render({act: ACTS[6], place: PLACES[3], ...REST, turn: 22, tilt: 4}, 280, 280, 0, true),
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
  }, [ready, act, place, wake]);
  useEffect(() => {
    if (ready) wake(30);
  }, [ready, back, top, middle, over, wake]);

  const {settle, moved, handlers} = usePosing(canvas, view, () => !!studio.current, wake);

  const shuffle = () => {
    setChoices(c => shuffled(c, flat));
    settle();
  };

  /* the saved picture is printed again from scratch, larger than the one on screen */
  const printed = () => {
    const k = SAVED,
      out = document.createElement('canvas'),
      big = {...paper, rival: foe(k)},
      layers = {
        back: behind(big, k),
        title: masthead(big, k),
        middle: between(big, k),
        front: front(big, k, face),
      };
    const hero = studio.current ? studio.current.render(see(), Math.round(w * k), Math.round(h * k)) : still.current;
    press(out, paper, layers, hero, k, ahead, headOn(w, h));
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
          aria-label={`Comic cover ${titled ? `titled ${paper.name}` : 'without a title'}. ${A.name} pose, ${P.name.toLowerCase()} backdrop.${who ? ` ${RIVALS[rival].name} behind him.` : ''}${flat ? '' : ' Arrow keys turn the hero, plus and minus zoom.'}`}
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
          <button className="shuffle" type="button" onClick={shuffle}>
            Shuffle
          </button>
        </div>
        <div className="words">
          <Words
            label="Title"
            id="cover-name"
            value={name}
            set={setName}
            most={28}
            hint="Any words"
            on={titled}
            turn={setTitled}
          />
          <Words
            label="Caption"
            id="cover-line"
            value={line}
            set={setLine}
            most={48}
            hint={A.line}
            on={spoken}
            turn={setSpoken}
          />
        </div>
        {thumbs && (
          <Options
            choices={choices}
            set={more => {
              setChoices(c => ({...c, ...more}));
              if (more.act !== undefined) settle();
            }}
            thumbs={thumbs}
            face={face}
            flat={flat}
            titled={titled}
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

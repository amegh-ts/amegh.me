/* the sample page: the real Experience card over the realistic scene, and a small panel. Development only */
import '@fontsource/bangers/latin-400.css';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@/styles/index.css';
import './sample.css';
import {useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {reduced, store} from '@/app/store';
import Experience from '@/stops/experience/Card';
import {Nav} from '@/ui/Nav';
import type {Choice, Marks, Stage, Stats} from './stage';
import {type Level, LEVELS} from './levels';
import type {Hour, Sky} from './world';

const HOURS: Hour[] = ['noon', 'dusk', 'night'],
  SKIES: Sky[] = ['clear', 'overcast', 'drizzle', 'rain', 'heavy', 'storm'],
  KEPT = 'realistic-sample';

/** the scene as a picture, made by shoot.mjs: shown until the live one is up, and in its place when there is none */
const ART = import.meta.glob<string>('./art/*.webp', {eager: true, query: '?url', import: 'default'});
const still = (hour: Hour) => ART[`./art/${hour}-${innerWidth < innerHeight ? 'tall' : 'wide'}.webp`];

/** without either there is nothing to draw with: the picture stays and the three.js part is never fetched */
const canDraw = () => 'gpu' in navigator || !!document.createElement('canvas').getContext('webgl2');

function kept(): Choice {
  const first: Choice = {hour: 'night', sky: 'clear', sound: false, calm: reduced};
  try {
    return {...first, ...(JSON.parse(sessionStorage.getItem(KEPT) ?? '{}') as Partial<Choice>), sound: false};
  } catch {
    return first;
  }
}

declare global {
  interface Window {
    __sample?: {
      ready: boolean;
      setHour(h: Hour): void;
      setSky(s: Sky): void;
      stats(): Stats;
      marks(): Marks;
      hold(level: Level): void;
      lose(): void;
      /** wet through at once, for stills */ soak(): void;
      /** how many times faster it wets and dries */ pace(times: number): void;
      /** graphics-chip milliseconds a frame */ gpu(frames?: number): Promise<number | null>;
      renderer: Stage['renderer'];
      scene: Stage['scene'];
      camera: Stage['camera'];
    };
  }
}

function Sample() {
  const canvas = useRef<HTMLCanvasElement>(null),
    stage = useRef<Stage | null>(null),
    [choice, setChoice] = useState(kept),
    [stats, setStats] = useState<Stats | null>(null),
    [failed, setFailed] = useState(''),
    [open, setOpen] = useState(() => innerWidth > 820),
    latest = useRef(choice),
    [live, setLive] = useState(false),
    [level, setLevel] = useState<Level>(() => (canDraw() ? 'medium' : 'still')),
    /* how often the graphics context has gone: once is built again, twice stays a picture */
    [lost, setLost] = useState(0),
    picture = still(choice.hour),
    stuck = lost > 1 || !canDraw();

  useEffect(() => {
    latest.current = choice;
    stage.current?.set(choice);
    sessionStorage.setItem(KEPT, JSON.stringify(choice));
    document.documentElement.classList.toggle('anim', !choice.calm);
    document.documentElement.classList.toggle('calm', choice.calm);
  }, [choice]);

  useEffect(() => {
    if (stuck) return;
    let gone = false,
      timer = 0;
    store.set({shown: 0, current: 0, section: 'experience'});
    import('./stage')
      .then(m =>
        m.createStage(canvas.current!, latest.current, {
          first: () => setLive(true),
          level: setLevel,
          lost: () => {
            setLive(false);
            setLost(n => n + 1);
          },
        }),
      )
      .then(made => {
        if (gone) return made.dispose();
        stage.current = made;
        made.set(latest.current);
        window.__sample = {
          ready: true,
          setHour: hour => setChoice(c => ({...c, hour})),
          setSky: sky => setChoice(c => ({...c, sky})),
          stats: made.stats,
          marks: made.marks,
          hold: made.hold,
          lose: made.lose,
          soak: made.soak,
          pace: made.pace,
          gpu: made.gpu,
          renderer: made.renderer,
          scene: made.scene,
          camera: made.camera,
        };
        timer = window.setInterval(() => setStats(made.stats()), 500);
      })
      .catch((e: unknown) => {
        console.error(e);
        setFailed(String(e));
        setLevel('still');
      });
    return () => {
      gone = true;
      clearInterval(timer);
      stage.current?.dispose();
      stage.current = null;
      delete window.__sample;
    };
  }, [lost, stuck]);

  const button = (name: string, on: boolean, text: string, change: Partial<Choice>) => (
    <button
      key={name}
      type="button"
      data-dev={name}
      aria-pressed={on}
      onClick={() => setChoice(c => ({...c, ...change}))}
    >
      {text}
    </button>
  );

  return (
    <>
      {/* a lost context cannot be drawn on again, so each try has its own canvas */}
      {!stuck && <canvas key={lost} id="sky" ref={canvas} aria-hidden="true" />}
      {picture && <img className={live && level !== 'still' && !stuck ? 'still gone' : 'still'} src={picture} alt="" />}
      <Nav />
      <main>
        <Experience index={0} />
      </main>
      <aside className={open ? 'sample-panel' : 'sample-panel shut'} aria-label="Sample controls">
        <button type="button" data-dev="panel" onClick={() => setOpen(o => !o)}>
          {open ? 'Hide' : 'Sample'}
        </button>
        {open && (
          <>
            <div>{HOURS.map(h => button(`hour-${h}`, choice.hour === h, h, {hour: h}))}</div>
            <div>{SKIES.map(s => button(`sky-${s}`, choice.sky === s, s, {sky: s}))}</div>
            <div>
              {button('sound', choice.sound, choice.sound ? 'sound on' : 'sound off', {sound: !choice.sound})}
              {button('calm', choice.calm, 'less motion', {calm: !choice.calm})}
              <button
                type="button"
                data-dev="webgl"
                aria-pressed={sessionStorage.getItem('realistic-webgl') === '1'}
                onClick={() => {
                  sessionStorage.setItem(
                    'realistic-webgl',
                    sessionStorage.getItem('realistic-webgl') === '1' ? '0' : '1',
                  );
                  location.reload();
                }}
              >
                WebGL 2
              </button>
            </div>
            <div>
              {LEVELS.map(l => (
                <button
                  key={l}
                  type="button"
                  data-dev={`level-${l}`}
                  aria-pressed={(stuck ? 'still' : level) === l}
                  onClick={() => window.__sample?.hold(l)}
                >
                  {l}
                </button>
              ))}
            </div>
            <p data-dev="readout">
              {failed ||
                (stuck
                  ? 'still'
                  : stats
                    ? `${stats.level} · ${stats.backend} · ${stats.fps} fps · ${stats.ms} ms · ${stats.calls} calls · ${stats.triangles.toLocaleString('en')} tris`
                    : 'building…')}
            </p>
          </>
        )}
      </aside>
    </>
  );
}

document.documentElement.classList.add('gl');
document.documentElement.classList.toggle('anim', !reduced);
createRoot(document.getElementById('root')!).render(<Sample />);

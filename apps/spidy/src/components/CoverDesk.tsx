import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import cutout from '../assets/art/hero-cut.webp';
import {ACTS, PLACES, PRINTS, SIZES, TITLES} from '../cover/looks';
import {behind, front, masthead, press, twoRows, type Layers, type Sheet} from '../cover/print';
import {makeStudio, type Studio, type View} from '../cover/studio';
import {reduced} from '../store';

const picture = (src: string) => new Promise<HTMLImageElement>((done, fail) => { const i = new Image(); i.onload = () => done(i); i.onerror = fail; i.src = src; });
const touch = matchMedia('(pointer:coarse)').matches;
/* sharpness of the live picture and of the saved one, as a share of 1080 wide */
const LIVE = touch ? .8 : 1, SAVED = touch ? 1.5 : 2;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), any = (n: number, not: number) => (not + 1 + Math.floor(Math.random() * (n - 1))) % n;
const REST = {turn: 0, tilt: 0, zoom: 1, x: 0, y: 0};

export default function CoverDesk({close}: {close(): void}) {
  const [name, setName] = useState(''), [line, setLine] = useState('');
  const [titled, setTitled] = useState(true), [spoken, setSpoken] = useState(true);
  const [act, setAct] = useState(0), [place, setPlace] = useState(0), [print, setPrint] = useState(0), [title, setTitle] = useState(0), [size, setSize] = useState(0);
  const [art, setArt] = useState<HTMLImageElement | null>(null), [face, setFace] = useState<HTMLCanvasElement | null>(null);
  /* flat: no 3D here, so he keeps the one pose of the cut-out */
  const [flat, setFlat] = useState(false);
  const [ready, setReady] = useState(false), [moved, setMoved] = useState(false), [busy, setBusy] = useState(false), [problem, setProblem] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null), thumbs = useRef<(HTMLCanvasElement | null)[]>([]);
  const studio = useRef<Studio | null>(null), still = useRef<HTMLImageElement | null>(null), view = useRef({...REST});
  const loop = useRef({until: 0, last: 0, raf: 0, came: 0}), draw = useRef((_dt: number) => {});

  const {w, h} = SIZES[size], A = ACTS[act], P = PLACES[place];
  const paper: Sheet = {w, h, name: titled ? name.trim() || 'You' : '', line: spoken ? line.trim() || A.line : '', place: P, art, print, title, rush: A.rush};

  /* under a two-row title, and on a wallpaper with a clock on top, he sits lower. Hanging feet would cover the second row */
  const tight = twoRows(paper.name), sink = (h > 1500 ? titled ? .27 : .12 : titled ? 0 : -.07) + (tight && !A.hang ? .05 : 0), shrink = tight ? .92 : titled ? 1 : 1.1, ahead = tight && !!A.hang;

  /* each layer is redrawn only when something on it changes */
  const back = useMemo(() => ready ? behind(paper, LIVE) : null, [ready, art, place, print, act, size]);
  const top = useMemo(() => ready ? masthead(paper, LIVE) : null, [ready, name, titled, title, print, size]);
  const over = useMemo(() => ready ? front(paper, LIVE, face) : null, [ready, name, titled, line, spoken, act, size, face]);

  const see = useCallback((come = 0): View => ({act: A, place: P, ...view.current, zoom: view.current.zoom * shrink, y: view.current.y + sink - come}), [A, P, sink, shrink]);
  draw.current = dt => {
    if (!canvas.current || !back || !top || !over) return;
    /* the first time he drops in from above */
    const c = loop.current, t = c.came ? clamp((performance.now() - c.came) / 620, 0, 1) : 1, come = reduced ? 0 : (1 - t) ** 3 * 1.5;
    const layers: Layers = {back, title: top, front: over};
    const hero = studio.current ? studio.current.render(see(come), Math.round(w * LIVE), Math.round(h * LIVE), dt) : still.current;
    press(canvas.current, paper, layers, hero, LIVE, ahead);
  };
  const wake = useCallback((ms: number) => {
    const c = loop.current; c.until = Math.max(c.until, performance.now() + ms); if (c.raf) return; c.last = performance.now();
    const step = (now: number) => {
      const on = now < c.until; draw.current(on && !reduced ? clamp((now - c.last) / 1000, .001, .05) : 0); c.last = now; c.raf = on ? requestAnimationFrame(step) : 0;
    };
    c.raf = requestAnimationFrame(step);
  }, []);

  /* fonts and the 3D stage; without 3D a cut-out picture of him stands in */
  useEffect(() => {
    let gone = false;
    const fonts = Promise.allSettled([document.fonts.load('200px Bangers'), document.fonts.load('700 40px "Barlow Condensed"')]);
    const stage = makeStudio().then(s => { if (gone) s.stop(); else studio.current = s; }, async err => { console.warn('3D stage unavailable:', err); still.current = await picture(cutout).catch(() => null); });
    Promise.all([fonts, stage]).then(() => {
      if (gone) return;
      const s = studio.current;
      if (s) {
        const f = document.createElement('canvas'); f.width = f.height = 280; f.getContext('2d')!.drawImage(s.render({act: ACTS[6], place: PLACES[3], ...REST, turn: 22, tilt: 4}, 280, 280, 0, true), 0, 0); setFace(f);
        ACTS.forEach((a, i) => { const t = thumbs.current[i]; if (!t) return; const p = t.getContext('2d')!; p.clearRect(0, 0, 168, 168); p.drawImage(s.render({act: a, place: PLACES[3], ...REST, zoom: 1.02, y: -.03}, 168, 168), 0, 0); });
      }
      loop.current.came = performance.now(); setFlat(!s); setReady(true);
    });
    return () => { gone = true; cancelAnimationFrame(loop.current.raf); loop.current.raf = 0; studio.current?.stop(); studio.current = null; };
  }, []);

  useEffect(() => {
    let old = false; if (!P.art) { setArt(null); return; }
    picture(P.art).then(i => { if (!old) { setArt(i); setProblem(''); } }, () => { if (!old) setProblem('The backdrop did not load. Check your connection and pick it again.'); });
    return () => { old = true; };
  }, [P]);
  useEffect(() => { if (ready) wake(1500); }, [ready, act, place, wake]);
  useEffect(() => { if (ready) wake(30); }, [ready, back, top, over, wake]);

  const settle = () => { view.current = {...REST}; setMoved(false); };
  const nudge = (d: Partial<typeof REST>) => {
    if (!studio.current) return;
    const v = view.current; v.turn += d.turn || 0; v.tilt = clamp(v.tilt + (d.tilt || 0), -32, 38); v.zoom = clamp(v.zoom * (d.zoom || 1), .55, 2.4); v.x = clamp(v.x + (d.x || 0), -.5, .5); v.y = clamp(v.y + (d.y || 0), -.5, .5);
    setMoved(true); wake(120);
  };

  /* one finger turns him, two fingers zoom and move him, the wheel zooms */
  const fingers = useRef(new Map<number, [number, number]>());
  const drag = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const f = fingers.current, was = f.get(e.pointerId); if (!was) return;
    const wide = e.currentTarget.clientWidth, dx = e.clientX - was[0], dy = e.clientY - was[1];
    if (f.size === 1) { if (e.shiftKey) nudge({x: dx / wide, y: dy / wide}); else nudge({turn: dx / wide * 190, tilt: dy / wide * 80}); }
    else { const other = [...f].find(([id]) => id !== e.pointerId)![1], gap = Math.hypot(was[0] - other[0], was[1] - other[1]); nudge({x: dx / wide / 2, y: dy / wide / 2, zoom: Math.hypot(e.clientX - other[0], e.clientY - other[1]) / Math.max(20, gap)}); }
    f.set(e.pointerId, [e.clientX, e.clientY]);
  };
  useEffect(() => {
    const c = canvas.current!, wheel = (e: WheelEvent) => { e.preventDefault(); nudge({zoom: Math.exp(-clamp(e.deltaY, -60, 60) * .004)}); };
    c.addEventListener('wheel', wheel, {passive: false}); return () => c.removeEventListener('wheel', wheel);
  }, []);
  const keys = (e: React.KeyboardEvent) => {
    const d = ({ArrowLeft: {turn: -12}, ArrowRight: {turn: 12}, ArrowUp: {tilt: -5}, ArrowDown: {tilt: 5}, '+': {zoom: 1.1}, '=': {zoom: 1.1}, '-': {zoom: 1 / 1.1}} as Record<string, Partial<typeof REST>>)[e.key];
    if (d) { e.preventDefault(); nudge(d); }
  };

  const shuffle = () => {
    if (!flat) setAct(any(ACTS.length, act)); setPlace(any(PLACES.length, place)); setTitle(any(TITLES.length, title)); setPrint(Math.random() < .5 ? 0 : 1 + Math.floor(Math.random() * 3)); settle();
  };

  /* the saved picture is printed again from scratch, larger than the one on screen */
  const file = async () => {
    const k = SAVED, out = document.createElement('canvas'), layers = {back: behind(paper, k), title: masthead(paper, k), front: front(paper, k, face)};
    press(out, paper, layers, studio.current ? studio.current.render(see(), Math.round(w * k), Math.round(h * k)) : still.current, k, ahead); wake(30);
    const b = await new Promise<Blob | null>(done => out.toBlob(done, 'image/png')); if (!b) throw new Error('no picture');
    const slug = paper.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'my';
    return new File([b], `${slug}-comic-cover.png`, {type: 'image/png'});
  };
  const run = async (job: () => Promise<void>, sorry: string) => {
    if (busy || !ready) return; setBusy(true); setProblem('');
    /* let the button change before the heavy part starts */
    await new Promise(r => setTimeout(r, 40));
    try { await job(); } catch (e) { if ((e as Error).name !== 'AbortError') setProblem(sorry); } finally { setBusy(false); }
  };
  const save = () => run(async () => {
    const f = await file(), url = URL.createObjectURL(f), a = document.createElement('a');
    a.href = url; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  }, 'Your browser could not save the picture. Try a screenshot instead.');
  const canShare = touch && typeof navigator.canShare === 'function' && navigator.canShare({files: [new File([''], 'a.png', {type: 'image/png'})]});
  const share = () => run(async () => { await navigator.share({files: [await file()]}); }, 'Sharing did not work. Save the picture instead.');

  const words = (label: string, id: string, value: string, set: (v: string) => void, most: number, hint: string, on: boolean, turn: (on: boolean) => void) => (
    <div>
      <div className="label"><label htmlFor={id}>{label}</label><label className="show"><input type="checkbox" checked={on} aria-label={`Show ${label.toLowerCase()}`} onChange={e => turn(e.target.checked)} />Show</label></div>
      <input id={id} type="text" value={value} maxLength={most} disabled={!on} autoComplete="off" enterKeyHint="done" placeholder={on ? hint : 'Hidden'} onChange={e => set(e.target.value)} />
    </div>
  );
  const pick = (legend: string, names: readonly string[], now: number, set: (i: number) => void) => (
    <fieldset><legend>{legend}</legend><div className="row">{names.map((n, i) => <button key={n} type="button" aria-pressed={i === now} onClick={() => set(i)}>{n}</button>)}</div></fieldset>
  );

  return (
    <div className="maker">
      <div className="stage">
        <canvas ref={canvas} width={w * LIVE} height={h * LIVE} tabIndex={0} role="img" data-ready={ready || undefined}
          aria-label={`Comic cover ${titled ? `titled ${paper.name}` : 'without a title'}. ${A.name} pose, ${P.name.toLowerCase()} backdrop.${flat ? '' : ' Arrow keys turn the hero, plus and minus zoom.'}`}
          onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); fingers.current.set(e.pointerId, [e.clientX, e.clientY]); }}
          onPointerMove={drag} onPointerUp={e => fingers.current.delete(e.pointerId)} onPointerCancel={e => fingers.current.delete(e.pointerId)} onKeyDown={keys} />
        <p className="tip">{flat ? 'Pick a backdrop and a print' : moved ? <button type="button" onClick={() => { settle(); wake(60); }}>Put him back</button> : touch ? 'Drag to turn him, pinch to zoom' : 'Drag to turn him, scroll to zoom'}</p>
      </div>
      <form onSubmit={e => { e.preventDefault(); void save(); }}>
        <div className="top"><h2 id="cover-title">Your comic cover</h2><button className="shuffle" type="button" onClick={shuffle}>Shuffle</button></div>
        <div className="words">
          {words('Title', 'cover-name', name, setName, 28, 'Any words', titled, setTitled)}
          {words('Caption', 'cover-line', line, setLine, 48, A.line, spoken, setSpoken)}
        </div>
        {!flat && <fieldset><legend>Pose</legend><div className="poses">{ACTS.map((a, i) => (
          <button key={a.name} type="button" aria-pressed={i === act} onClick={() => { setAct(i); settle(); }}><canvas ref={c => { thumbs.current[i] = c; }} width={168} height={168} aria-hidden="true" />{a.name}</button>))}</div></fieldset>}
        <fieldset><legend>Backdrop</legend><div className="row">{PLACES.map((p, i) => <button key={p.name} type="button" aria-pressed={i === place} onClick={() => setPlace(i)}><i style={{background: p.chip}} aria-hidden="true" />{p.name}</button>)}</div></fieldset>
        {pick('Print', PRINTS, print, setPrint)}
        <div className="pair">{titled && pick('Title shape', TITLES, title, setTitle)}{pick('Size', SIZES.map(s => s.name), size, setSize)}</div>
        <div className="acts">
          <button className="btn main" type="submit" disabled={busy || !ready}>{busy ? 'Printing' : 'Save picture'}</button>
          {canShare && <button className="btn" type="button" disabled={busy || !ready} onClick={() => void share()}>Share</button>}
          <button className="btn" type="button" onClick={close}>Close</button>
        </div>
        <p role="status">{problem}</p>
      </form>
    </div>
  );
}

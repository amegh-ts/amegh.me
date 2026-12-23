import {useEffect, useRef, useState} from 'react';
import night from '../assets/art/night.webp';
import sunrise from '../assets/art/sunrise.webp';
import swing from '../assets/art/swing.webp';
import {store, useStore} from '../store';

const W = 1080, H = 1350, INK = '#0d0b1a', RED = '#d81f30', PAPER = '#fff5e1', HOT = '#ff5c52';
const scenes = [{name: 'Night', art: night}, {name: 'Swing', art: swing}, {name: 'Sunrise', art: sunrise}];

const picture = (src: string) => new Promise<HTMLImageElement>((done, fail) => { const i = new Image(); i.onload = () => done(i); i.onerror = fail; i.src = src; });

function draw(canvas: HTMLCanvasElement, art: HTMLImageElement, typed: string) {
  const g = canvas.getContext('2d')!, name = (typed.trim() || 'You').toUpperCase(), M = 34;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
  g.drawImage(art, M, M, W - M * 2, H - M * 2);
  g.save(); g.beginPath(); g.rect(M, M, W - M * 2, H - M * 2); g.clip();
  const shade = g.createLinearGradient(0, 0, 0, 520); shade.addColorStop(0, 'rgba(13,11,26,.75)'); shade.addColorStop(1, 'rgba(13,11,26,0)');
  g.fillStyle = shade; g.fillRect(0, 0, W, 520); g.restore();
  g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = 10; g.strokeRect(M, M, W - M * 2, H - M * 2);

  /* the visitor's name is the title, as big as it fits */
  g.save(); g.translate(W / 2, 262); g.rotate(-.035); g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = 270; do { size -= 4; g.font = `${size}px Bangers`; } while (size > 60 && g.measureText(name).width > W - 210);
  const k = size / 270;
  g.strokeStyle = INK; g.fillStyle = INK; g.lineWidth = 46 * k + 6; g.strokeText(name, 10 * k, 14 * k);
  g.strokeStyle = PAPER; g.lineWidth = 26 * k + 4; g.strokeText(name, 0, 0); g.fillStyle = RED; g.fillText(name, 0, 0); g.restore();

  const tag = (text: string, x: number, y: number, px: number, fill: string, color: string, turn: number, right = false) => {
    g.save(); g.font = `700 ${px}px "Barlow Condensed"`; const w = g.measureText(text).width + px * 1.1, h = px * 1.55;
    g.translate(right ? x - w : x, y); g.rotate(turn); g.fillStyle = INK; g.fillRect(7, 7, w, h); g.fillStyle = fill; g.fillRect(0, 0, w, h);
    g.strokeStyle = INK; g.lineWidth = 5; g.strokeRect(0, 0, w, h); g.fillStyle = color; g.textBaseline = 'middle'; g.fillText(text, px * .55, h * .53); g.restore();
  };
  tag(`Issue 1, ${new Date().toLocaleDateString('en-GB', {month: 'long', year: 'numeric'})}`, 64, 62, 36, PAPER, INK, -.012);
  tag('and the hero of the avenue', W - 66, 392, 46, HOT, INK, -.03, true);
  tag('Amegh T S, full-stack developer', 64, H - 178, 40, PAPER, INK, .008);
  tag('hey@amegh.me', 64, H - 112, 36, RED, PAPER, -.008);
}

/** A comic cover with the visitor's own name on it. Everything happens in the browser; nothing is sent anywhere. */
export function CoverMaker() {
  const open = useStore(s => s.cover), box = useRef<HTMLDialogElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const [name, setName] = useState(''), [scene, setScene] = useState(0), [problem, setProblem] = useState('');

  useEffect(() => {
    const d = box.current!;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let old = false;
    Promise.all([picture(scenes[scene].art), document.fonts.load('200px Bangers'), document.fonts.load('700 40px "Barlow Condensed"')])
      .then(([art]) => { if (!old && canvas.current) { draw(canvas.current, art, name); setProblem(''); } }, () => { if (!old) setProblem('The picture did not load. Check your connection and pick a scene again.'); });
    return () => { old = true; };
  }, [open, scene, name]);

  const file = () => new Promise<File>((done, fail) => canvas.current!.toBlob(b => b ? done(new File([b], 'my-comic-cover.png', {type: 'image/png'})) : fail(new Error('no picture')), 'image/png'));
  const save = async () => {
    try {
      const url = URL.createObjectURL(await file()), a = document.createElement('a');
      a.href = url; a.download = 'my-comic-cover.png'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch { setProblem('Your browser could not save the picture. Try a screenshot instead.'); }
  };
  const canShare = typeof navigator.canShare === 'function' && matchMedia('(pointer:coarse)').matches && navigator.canShare({files: [new File([''], 'a.png', {type: 'image/png'})]});
  const share = async () => {
    try { await navigator.share({files: [await file()]}); }
    catch (e) { if ((e as Error).name !== 'AbortError') setProblem('Sharing did not work. Save the picture instead.'); }
  };
  const close = () => store.set({cover: false});

  return (
    <dialog id="cover" ref={box} aria-labelledby="cover-title" onClose={close} onClick={e => { if (e.target === box.current) close(); }}>
      <div className="maker">
        <canvas ref={canvas} width={W} height={H} role="img" aria-label={`Comic cover titled ${name.trim() || 'You'}`} />
        <form onSubmit={e => { e.preventDefault(); void save(); }}>
          <h2 id="cover-title">Your comic cover</h2>
          <label htmlFor="cover-name">Your name</label>
          <input id="cover-name" value={name} maxLength={16} autoComplete="off" enterKeyHint="done" placeholder="You" onChange={e => setName(e.target.value)} />
          <fieldset>
            <legend>Scene</legend>
            {scenes.map((s, i) => <button key={s.name} type="button" aria-pressed={i === scene} onClick={() => setScene(i)}>{s.name}</button>)}
          </fieldset>
          <div className="acts">
            <button className="btn main" type="submit">Save picture</button>
            {canShare && <button className="btn" type="button" onClick={() => void share()}>Share</button>}
            <button className="btn" type="button" onClick={close}>Close</button>
          </div>
          <p role="status">{problem}</p>
        </form>
      </div>
    </dialog>
  );
}

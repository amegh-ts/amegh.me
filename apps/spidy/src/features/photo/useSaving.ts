/* saving and sharing the page, one job at a time. The same way as at the cover desk */
import {useState} from 'react';

const touch = matchMedia('(pointer:coarse)').matches;

export function useSaving(page: () => HTMLCanvasElement | null) {
  const [busy, setBusy] = useState(false),
    [problem, setProblem] = useState('');
  const file = async () => {
    const picture = page(),
      b = picture && (await new Promise<Blob | null>(done => picture.toBlob(done, 'image/png')));
    if (!b) throw new Error('no picture');
    const day = new Date().toLocaleDateString('en-CA');
    return new File([b], `daily-bugle-${day}.png`, {type: 'image/png'});
  };
  const run = async (job: () => Promise<void>, sorry: string) => {
    if (busy) return;
    setBusy(true);
    setProblem('');
    /* let the button change before the heavy part starts */
    await new Promise(r => setTimeout(r, 40));
    try {
      await job();
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setProblem(sorry);
    } finally {
      setBusy(false);
    }
  };
  const save = () =>
    run(async () => {
      const f = await file(),
        url = URL.createObjectURL(f),
        a = document.createElement('a');
      a.href = url;
      a.download = f.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }, 'Your browser could not save the page. Try a screenshot instead.');
  const canShare =
    touch &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({files: [new File([''], 'a.png', {type: 'image/png'})]});
  const share = () =>
    run(async () => {
      await navigator.share({files: [await file()]});
    }, 'Sharing did not work. Save the page instead.');
  return {busy, problem, canShare, save, share};
}

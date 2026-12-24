import {useState} from 'react';

export const touch = matchMedia('(pointer:coarse)').matches;

const toFile = async (picture: HTMLCanvasElement, title: string) => {
  const b = await new Promise<Blob | null>(done => picture.toBlob(done, 'image/png'));
  if (!b) throw new Error('no picture');
  const slug =
    title
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-|-$/g, '') || 'my';
  return new File([b], `${slug}-comic-cover.png`, {type: 'image/png'});
};

/** saving and sharing the finished picture, one job at a time */
export function useSaving(print: () => HTMLCanvasElement, title: string, ready: boolean) {
  const [busy, setBusy] = useState(false),
    [problem, setProblem] = useState('');
  const file = () => toFile(print(), title);
  const run = async (job: () => Promise<void>, sorry: string) => {
    if (busy || !ready) return;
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
    }, 'Your browser could not save the picture. Try a screenshot instead.');
  const canShare =
    touch &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({files: [new File([''], 'a.png', {type: 'image/png'})]});
  const share = () =>
    run(async () => {
      await navigator.share({files: [await file()]});
    }, 'Sharing did not work. Save the picture instead.');
  return {busy, problem, setProblem, canShare, save, share};
}

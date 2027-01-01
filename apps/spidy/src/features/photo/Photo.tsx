import {lazy, Suspense, useEffect, useLayoutEffect, useRef} from 'react';
import {store, useStore} from '@/app/store';
import {Loads} from '@/ui/Loads';
import {useLinger} from '@/ui/useLinger';
import {fullHero} from '@/engine/lib/heroFiles';
import {shutter} from '@/engine/audio/sound';
import './photo.css';

/* the printing press loads with the first photograph */
const PhotoDesk = lazy(() =>
  /* a large print: on a phone he first puts on his full-size pictures */
  Promise.all([import('./PhotoDesk'), fullHero().catch(() => {})]).then(([desk]) => desk),
);

/** A camera for the visitor. The instant he presses it is held still and printed as a front page. Nothing is sent. */
export function Photo() {
  const open = useStore(s => s.photo),
    {shown, leaving} = useLinger(open || null),
    box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = box.current!;
    if (open && !d.open) d.showModal();
  }, [open]);
  /* before the picture in which it is no longer leaving, or it would show once more */
  useLayoutEffect(() => {
    if (!shown && box.current!.open) box.current!.close();
  }, [shown]);
  const close = () => store.set({photo: false});
  return (
    <>
      <button
        className="snap"
        type="button"
        aria-label="Take a photo"
        aria-haspopup="dialog"
        onClick={() => {
          shutter();
          store.set({photo: true});
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 7.5h4L9 5h6l2 2.500h4V19H3z" />
          <circle cx="12" cy="13" r="3.600" />
        </svg>
        <span aria-hidden="true">Take a photo</span>
      </button>
      <dialog
        id="photo"
        ref={box}
        className={leaving}
        aria-label="Your front page"
        onCancel={e => {
          e.preventDefault();
          close();
        }}
        onClose={close}
      >
        {shown && (
          <>
            <Loads close={close}>
              <Suspense fallback={<p className="wait">Developing</p>}>
                <PhotoDesk close={close} />
              </Suspense>
            </Loads>
            <div className="flash" aria-hidden="true" />
          </>
        )}
      </dialog>
    </>
  );
}

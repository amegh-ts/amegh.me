import {lazy, Suspense, useEffect, useLayoutEffect, useRef} from 'react';
import {reduced, store, useStore} from '@/app/store';
import {Loads} from '@/ui/Loads';
import {useLinger} from '@/ui/useLinger';

/* the drawing desk brings its own 3D stage, so it only loads when somebody wants a cover */
const CoverDesk = lazy(() => import('./CoverDesk'));

/** A comic cover with the visitor's own name on it. Everything happens in the browser; nothing is sent anywhere. */
export function CoverMaker() {
  const open = useStore(s => s.cover),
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
  const close = () => store.set({cover: false});
  return (
    <dialog
      id="cover"
      ref={box}
      className={leaving || (reduced ? 'still' : '')}
      aria-labelledby="cover-title"
      onCancel={e => {
        e.preventDefault();
        close();
      }}
      onClose={close}
      onPointerDown={e => {
        if (e.target === box.current) close();
      }}
    >
      {shown && (
        <Loads close={close} id="cover-title">
          <Suspense
            fallback={
              /* the same desk, still empty: the window has its full size from the start */
              <div className="maker wait">
                <div className="stage">
                  <span />
                  <span className="tip" />
                </div>
                <p id="cover-title">Setting up the drawing desk</p>
              </div>
            }
          >
            <CoverDesk close={close} />
          </Suspense>
        </Loads>
      )}
    </dialog>
  );
}

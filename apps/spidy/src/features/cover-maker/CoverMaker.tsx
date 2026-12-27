import {lazy, Suspense, useEffect, useRef} from 'react';
import {store, useStore} from '@/app/store';
import {Loads} from '@/ui/Loads';

/* the drawing desk brings its own 3D stage, so it only loads when somebody wants a cover */
const CoverDesk = lazy(() => import('./CoverDesk'));

/** A comic cover with the visitor's own name on it. Everything happens in the browser; nothing is sent anywhere. */
export function CoverMaker() {
  const open = useStore(s => s.cover),
    box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = box.current!;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const close = () => store.set({cover: false});
  return (
    <dialog
      id="cover"
      ref={box}
      aria-labelledby="cover-title"
      onClose={close}
      onPointerDown={e => {
        if (e.target === box.current) close();
      }}
    >
      {open && (
        <Loads close={close} id="cover-title">
          <Suspense
            fallback={
              <p className="wait" id="cover-title">
                Setting up the drawing desk
              </p>
            }
          >
            <CoverDesk close={close} />
          </Suspense>
        </Loads>
      )}
    </dialog>
  );
}

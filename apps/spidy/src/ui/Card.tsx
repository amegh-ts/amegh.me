import gsap from 'gsap';
import {type ReactNode, useEffect, useRef} from 'react';
import {reduced, useStore} from '@/app/store';
import {gate} from './cardGate';
import {useGlide} from './useGlide';

export interface CardPlace {
  /** which stop on the trip */ index: number;
  right?: boolean;
}
interface Props extends CardPlace {
  id: string;
  label: string;
  cap: string;
  /** menu entry this stop belongs to, its own id if left out */ section?: string;
  extra?: string;
  children: ReactNode;
}

/** One stop on the page: a card that lands with the hero and leans toward the pointer. */
export function Card({index, id, section = id, label, cap, right = false, extra = '', children}: Props) {
  const shown = useStore(s => s.shown === index),
    copy = useRef<HTMLDivElement>(null),
    panel = useRef<HTMLDivElement>(null);

  useGlide(copy, shown);
  useEffect(() => gate(panel.current!, index), [index]);

  useEffect(() => {
    const el = copy.current;
    if (!shown || !el || reduced || !matchMedia('(pointer:fine) and (min-width:821px)').matches) return;
    gsap.set(el, {transformPerspective: 1000, rotation: right ? 0.8 : -0.8});
    const x = gsap.quickTo(el, 'rotationX', {duration: 0.6, ease: 'power3'}),
      y = gsap.quickTo(el, 'rotationY', {duration: 0.6, ease: 'power3'});
    const move = (e: PointerEvent) => {
      y((e.clientX / innerWidth - 0.5) * 9);
      x((0.5 - e.clientY / innerHeight) * 7);
    };
    addEventListener('pointermove', move, {passive: true});
    return () => {
      removeEventListener('pointermove', move);
      gsap.killTweensOf(el);
    };
  }, [shown, right]);

  return (
    <section
      className={`stop ${right ? 'right' : ''} ${extra} ${shown ? 'in' : ''}`}
      id={id}
      data-section={section}
      aria-label={label}
    >
      <div className="pin">
        <div className="panel" ref={panel}>
          <div className="copy" ref={copy}>
            <p className="cap">{cap}</p>
            {children}
          </div>
        </div>
      </div>
    </section>
  );
}

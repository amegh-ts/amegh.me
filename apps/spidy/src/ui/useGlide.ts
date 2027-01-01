import {type RefObject, useEffect, useLayoutEffect, useRef} from 'react';
import {reduced} from '@/app/store';

/** A card whose words change grows or shrinks to its new height instead of jumping there. The card is measured as it
    was last seen, so a turned phone or a late font is not taken for a change of words */
export function useGlide(card: RefObject<HTMLElement | null>, on: boolean) {
  const seen = useRef(0),
    glide = useRef<Animation | null>(null);

  useEffect(() => {
    const watch = new ResizeObserver(() => {
      if (!glide.current) seen.current = card.current!.offsetHeight;
    });
    watch.observe(card.current!, {box: 'border-box'});
    return () => {
      watch.disconnect();
      glide.current?.cancel();
    };
  }, [card]);

  useLayoutEffect(() => {
    const el = card.current!;
    /* halfway through an earlier change it goes on from where it is */
    const from = glide.current && glide.current.playState !== 'finished' ? el.offsetHeight : seen.current;
    glide.current?.cancel();
    glide.current = null;
    const to = el.offsetHeight;
    seen.current = to;
    /* a card that is hidden, or stands in the plain page, has nobody to glide for */
    if (!on || reduced || !from || Math.abs(to - from) < 3 || !document.documentElement.classList.contains('gl'))
      return;
    /* what does not fit yet stays behind the lower edge; the label above it and the shadow stay whole */
    const clipPath = 'inset(-40px -40px -9px -40px)';
    const made = el.animate(
      [
        {height: `${from}px`, clipPath},
        {height: `${to}px`, clipPath},
      ],
      {duration: 260, easing: 'cubic-bezier(0.25, 0.8, 0.35, 1)'},
    );
    glide.current = made;
    made.onfinish = () => {
      if (glide.current === made) glide.current = null;
    };
  });
}

/* keeps the city from answering what is meant for the panel, and holds the panel's two keys */
import {panel} from './state';

const KINDS = [
  'click',
  'contextmenu',
  'wheel',
  'keydown',
  'keyup',
  'focusin',
  'pointerdown',
  'pointermove',
  'pointerup',
  'pointerover',
  'pointerout',
  'touchstart',
  'touchmove',
  'touchend',
];

/** what a press of a key means to the panel, if anything */
export function keyMeans(e: {key: string; code: string; mods: boolean; typing: boolean}, open: boolean) {
  if (e.mods) return null;
  if (e.code === 'Backquote' && !e.typing) return 'toggle';
  return e.key === 'Escape' && open ? 'close' : null;
}

export function shield(host: HTMLElement) {
  for (const kind of KINDS) host.addEventListener(kind, e => e.stopPropagation(), {passive: true});
  /* first of all listeners, so that Escape closes the panel and nothing else */
  addEventListener(
    'keydown',
    e => {
      /* a window of the site lies over the panel: its keys are its own */
      if (document.querySelector('dialog[open]')) return;
      const means = keyMeans(
        {
          key: e.key,
          code: e.code,
          mods: e.metaKey || e.ctrlKey || e.altKey || e.shiftKey,
          typing: !!(e.target as Element).closest?.('input,textarea,select,[contenteditable]'),
        },
        panel.get().open,
      );
      if (!means) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (panel.get().open) {
        if (host.contains(document.activeElement)) host.querySelector<HTMLElement>('.dv-button')?.focus();
        panel.close();
      } else panel.set({open: true});
    },
    {capture: true},
  );
}

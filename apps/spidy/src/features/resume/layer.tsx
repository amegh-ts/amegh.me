/* The window the résumé is read in. A modal dialog, so it lies over any other window and the page behind is inert.
   The résumé is drawn in a shadow root: its stylesheet is written for a page of its own, and must neither reach the
   city nor be reached by the city's. No frame: the site forbids being framed (public/_headers) */
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import {reduced} from '@/app/store';
import {LEAVES} from '@/ui/useLinger';
import {Bugle} from '@/pages/bugle/Bugle';
import bugle from '@/pages/bugle/bugle.css?inline';
import cursors from '@/styles/cursors.css?inline';
import './resume.css';

/* what is said of the page is said of the window's content */
const scoped = (css: string) => css.replace(/(^|[\s,{}])(?:html|body|:root)(?=\s*[,{])/g, '$1:host');

interface Window {
  box: HTMLDialogElement;
  drawn: Promise<unknown>;
}
let made: Window | null = null,
  leave = () => {},
  wanted = () => false,
  going = 0;

function make(): Window {
  const box = document.createElement('dialog'),
    host = document.createElement('div'),
    shadow = host.attachShadow({mode: 'open'}),
    style = document.createElement('style'),
    page = document.createElement('div');
  box.id = 'resume';
  box.tabIndex = -1;
  box.setAttribute('aria-label', 'Résumé');
  style.textContent = `:host{all:initial;display:block}\n${scoped(cursors)}\n${scoped(bugle)}`;
  shadow.append(style, page);
  box.append(host);
  document.body.append(box);
  flushSync(() => createRoot(page).render(<Bugle />));

  shadow.addEventListener('click', e => {
    const m = e as MouseEvent,
      a = (m.target as Element).closest?.('a[href="/"]');
    if (!a || m.button || m.metaKey || m.ctrlKey || m.shiftKey || m.altKey) return;
    m.preventDefault();
    leave();
  });
  box.addEventListener('cancel', e => {
    e.preventDefault();
    leave();
  });
  /* a browser may close a dialog on a second Escape without asking */
  box.addEventListener('close', () => !box.open && wanted() && leave());

  /* a window in the top layer does not print whole: for the printing it is an ordinary part of the page, and the rest
     of the page is left off the paper (resume.css) */
  let top: number | null = null;
  const sheet = document.createElement('style');
  sheet.textContent = '@page { size: A4; margin: 9mm 11mm; }';
  addEventListener('beforeprint', () => {
    if (!box.open || top !== null) return;
    top = box.scrollTop;
    box.close();
    box.show();
    document.head.append(sheet);
    document.documentElement.classList.add('resume-print');
  });
  addEventListener('afterprint', () => {
    if (top === null) return;
    document.documentElement.classList.remove('resume-print');
    sheet.remove();
    if (wanted()) {
      box.close();
      box.showModal();
      box.scrollTop = top;
    }
    top = null;
  });

  /* shown once its picture is there to be seen, and no later than this */
  const picture = page.querySelector('img'),
    drawn = Promise.race([picture?.decode().catch(() => {}), new Promise(done => setTimeout(done, 600))]);
  return {box, drawn};
}

export const prepare = () => void (made ??= make());

export async function openLayer(close: () => void, stillWanted: () => boolean) {
  leave = close;
  wanted = stillWanted;
  const {box, drawn} = (made ??= make());
  await drawn;
  if (!wanted()) return;
  /* asked for again while it was on its way out */
  clearTimeout(going);
  box.classList.remove('leaving');
  if (box.open) return;
  box.classList.toggle('still', reduced);
  box.showModal();
  box.focus({preventScroll: true});
  box.scrollTop = 0;
}

/** it fades, and is closed then; without motion at once */
export function closeLayer() {
  const box = made?.box;
  if (!box?.open) return;
  clearTimeout(going);
  const gone = () => {
    box.classList.remove('leaving');
    box.close();
  };
  if (reduced) return gone();
  box.classList.add('leaving');
  going = window.setTimeout(gone, LEAVES);
}

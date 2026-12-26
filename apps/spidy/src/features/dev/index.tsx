/* the developer panel. Only reached from a development server: main.tsx asks for it behind import.meta.env.DEV.
   `?dev=0` leaves the page without it, for clean pictures */
import {createRoot} from 'react-dom/client';
import {DevTools} from './DevTools';
import {catchErrors} from './errors';
import {record} from './record';
import {shield} from './shield';

export function mountDevTools() {
  if (new URLSearchParams(location.search).get('dev') === '0') return;
  if (document.getElementById('spidy-dev')) return;
  catchErrors();
  record();
  const host = document.createElement('div'),
    inside = document.createElement('div');
  host.id = 'spidy-dev';
  host.append(inside);
  document.body.append(host);
  shield(host);
  createRoot(inside).render(<DevTools />);
}

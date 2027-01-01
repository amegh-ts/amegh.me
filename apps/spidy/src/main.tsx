import '@fontsource/bangers/latin-400.css';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import './styles/index.css';
import {createRoot} from 'react-dom/client';
import App from '@/app/App';
import {smallHero} from '@/app/smallHero';
import {preloadHero} from '@/engine/lib/heroFiles';
import {wallData} from '@/engine/lib/wallFiles';
import {wantsPlain} from '@/app/prefs';
import {howToBegin} from '@/app/begin';
import {reduced} from '@/app/store';
import {arrive} from '@/features/arrival';
import {watchResume} from '@/features/resume';

/* without WebGL, or when the visitor asked for it, the page is a plain, readable list of cards. Decided before
   anything 3D is asked for */
const plain = wantsPlain(),
  context = (demand: boolean) =>
    document.createElement('canvas').getContext('webgl2', {failIfMajorPerformanceCaveat: demand}),
  hard = !plain && !!context(true),
  webgl = hard || (!plain && !!context(false)),
  begin = howToBegin(webgl && !hard),
  {classList} = document.documentElement;
classList.toggle('gl', webgl);
classList.toggle('anim', webgl && !reduced);
classList.toggle('plain', plain);
classList.toggle('calm', reduced);

/* the city's code and the hero's files set off together, before the page is even drawn */
if (webgl && begin !== 'pictures') {
  preloadHero(smallHero());
  wallData().catch(() => {});
  import('@/app/startScene').catch(() => {});
}

/* development only: the build drops the whole feature */
if (import.meta.env.DEV) void import('@/features/dev').then(m => m.mountDevTools());

arrive(begin);
/* before the page's own listeners for the address are put up */
watchResume();
createRoot(document.getElementById('root')!).render(<App />);

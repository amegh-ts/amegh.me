import '@fontsource/bangers/latin-400.css';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import './styles/index.css';
import {createRoot} from 'react-dom/client';
import App from '@/app/App';
import {reduced} from '@/app/store';
import {arrive} from '@/features/arrival';

/* without WebGL the page is a plain, readable list of cards */
const webgl = !!document.createElement('canvas').getContext('webgl2');
document.documentElement.classList.toggle('gl', webgl);
document.documentElement.classList.toggle('anim', webgl && !reduced);

arrive();
createRoot(document.getElementById('root')!).render(<App />);

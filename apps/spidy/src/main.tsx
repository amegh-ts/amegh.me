import '@fontsource/bangers/latin-400.css';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import './styles.css';
import {createRoot} from 'react-dom/client';
import App from './App';
import {reduced} from './store';

/* without WebGL the page is a plain, readable list of cards */
const webgl = !!document.createElement('canvas').getContext('webgl2');
document.documentElement.classList.toggle('gl', webgl);
document.documentElement.classList.toggle('anim', webgl && !reduced);

createRoot(document.getElementById('root')!).render(<App />);

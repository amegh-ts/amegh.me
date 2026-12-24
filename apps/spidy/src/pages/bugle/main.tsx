import '@fontsource/bangers/latin-400.css';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@/styles/tokens.css';
import './bugle.css';
import {createRoot} from 'react-dom/client';
import {Bugle} from './Bugle';

createRoot(document.getElementById('root')!).render(<Bugle />);

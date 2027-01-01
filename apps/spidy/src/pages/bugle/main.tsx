import '@fontsource/bangers/latin-400.css';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@/styles/tokens.css';
import './bugle.css';
import {createRoot} from 'react-dom/client';
import {Bugle} from './Bugle';
import {markRead, watchBack} from '@/features/arrival/back';

/* the way back to the city from here plays no portal */
markRead();
watchBack();

createRoot(document.getElementById('root')!).render(<Bugle />);

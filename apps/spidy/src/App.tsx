import {useEffect, useRef} from 'react';
import {Nav, Rail} from './components/Hud';
import {CoverMaker} from './components/CoverMaker';
import {Stops} from './components/Stops';
import {createScroll} from './scroll';

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const scroll = createScroll([...document.querySelectorAll<HTMLElement>('.stop')]);
    let stopScene = () => {}, gone = false;
    if (document.documentElement.classList.contains('gl')) {
      import('./scene').then(({startScene}) => { if (!gone && canvas.current) stopScene = startScene(canvas.current, scroll); });
    }
    return () => { gone = true; stopScene(); scroll.destroy(); };
  }, []);

  return (
    <>
      <a className="skip" href="#oppam">Skip to the work</a>
      <canvas id="sky" ref={canvas} aria-hidden="true" />
      <Nav />
      <Stops />
      <Rail />
      <CoverMaker />
      <div id="load" aria-hidden="true" />
      <div id="name" aria-hidden="true"><b>Amegh T S</b><span>Full-stack developer</span></div>
    </>
  );
}

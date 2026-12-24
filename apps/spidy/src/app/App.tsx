import {useEffect, useRef} from 'react';
import {CoverMaker} from '@/features/cover-maker/CoverMaker';
import {Captions} from '@/features/captions/Captions';
import {Cards} from '@/stops/Cards';
import {Nav} from '@/ui/Nav';
import {Rail} from '@/ui/Rail';
import {createScroll} from './scroll';

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const scroll = createScroll([...document.querySelectorAll<HTMLElement>('.stop')]);
    let stopScene = () => {},
      gone = false;
    if (document.documentElement.classList.contains('gl')) {
      import('@/app/startScene').then(({startScene}) => {
        if (!gone && canvas.current) stopScene = startScene(canvas.current, scroll);
      });
    }
    return () => {
      gone = true;
      stopScene();
      scroll.destroy();
    };
  }, []);

  return (
    <>
      <a className="skip" href="#oppam">
        Skip to the work
      </a>
      <canvas id="sky" ref={canvas} aria-hidden="true" />
      <Nav />
      <Cards />
      <Rail />
      <Captions />
      <CoverMaker />
      <div id="load" aria-hidden="true" />
      <div id="name" aria-hidden="true">
        <b>Amegh T S</b>
        <span>Full-stack developer</span>
      </div>
    </>
  );
}

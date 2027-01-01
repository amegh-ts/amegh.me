import {useEffect, useRef} from 'react';
import {CoverMaker} from '@/features/cover-maker/CoverMaker';
import {Balloons} from '@/features/balloons/Balloons';
import {Issues} from '@/features/issues/Issues';
import {Captions} from '@/features/captions/Captions';
import {Credits} from '@/features/credits/Credits';
import {Photo} from '@/features/photo/Photo';
import {Live} from '@/features/weather/Live';
import {Options} from '@/features/options/Options';
import {Cards} from '@/stops/Cards';
import {Nav} from '@/ui/Nav';
import {Rail} from '@/ui/Rail';
import {showPictures} from '@/features/pictures/show';
import {howToBegin, setOff} from './begin';
import {noCity} from './noCity';
import {createScroll} from './scroll';

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const scroll = createScroll([...document.querySelectorAll<HTMLElement>('.stop')]);
    let stopScene = () => {},
      gone = false;
    const {classList} = document.documentElement;
    const begin = howToBegin();
    if (classList.contains('gl') && begin === 'pictures') showPictures('instead');
    else if (classList.contains('gl')) {
      const over = setOff(begin);
      import('@/app/startScene').then(
        ({startScene}) => {
          if (!gone && canvas.current) stopScene = startScene(canvas.current, scroll, begin, over);
        },
        () => !gone && showPictures('instead'),
      );
    } else if (!classList.contains('plain')) noCity();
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
      <Balloons />
      <CoverMaker />
      <Issues />
      <Credits />
      <Photo />
      <Live />
      <Options />
      <div id="load" aria-hidden="true" />
      <div id="name" aria-hidden="true">
        <b>Amegh T S</b>
        <span>Full-stack developer</span>
      </div>
    </>
  );
}

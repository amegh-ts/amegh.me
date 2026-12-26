/* the phone's motion sensor: asking for it, proving it works, and handing the camera two numbers */
import {useEffect, useRef, useState} from 'react';
import {save, wantsTilt} from '@/app/prefs';
import {reduced, useStore} from '@/app/store';
import {setTilt} from '@/engine/camera/tilt';
import {makeLook} from './angles';

type Sensor = typeof DeviceOrientationEvent & {requestPermission?: () => Promise<string>};
export type TiltState = 'off' | 'asking' | 'on';

const NOTES = {
  denied: 'Motion access was refused. Reload the page, or reopen the browser, to be asked again.',
  gesture: 'The browser did not allow it. Tap the switch once more.',
  none: 'Not available on this device.',
};

export const canTilt = () =>
  !reduced &&
  document.documentElement.classList.contains('gl') &&
  matchMedia('(pointer:coarse)').matches &&
  'DeviceOrientationEvent' in window;

const turned = () => screen.orientation?.angle ?? Number((window as {orientation?: number}).orientation ?? 0);

/** true once a real reading arrives, false if none does within a second */
function probe(signal: AbortSignal) {
  return new Promise<boolean>(done => {
    const end = (ok: boolean) => {
      clearTimeout(timer);
      removeEventListener('deviceorientation', heard);
      done(ok);
    };
    const heard = (e: DeviceOrientationEvent) => e.beta !== null && e.gamma !== null && end(true);
    const timer = window.setTimeout(end, 1000, false);
    addEventListener('deviceorientation', heard);
    signal.addEventListener('abort', () => end(false));
  });
}

export function useTilt() {
  const [state, setState] = useState<TiltState>('off'),
    [note, setNote] = useState(''),
    [hidden, setHidden] = useState(false),
    away = useStore(s => s.cover || s.photo || s.credits || s.options || !!s.issue),
    trying = useRef<AbortController>(null);

  async function prove() {
    trying.current?.abort();
    const life = (trying.current = new AbortController());
    setState('asking');
    const works = await probe(life.signal);
    if (life.signal.aborted) return false;
    setState(works ? 'on' : 'off');
    return works;
  }

  /* left on last time: listen, but never ask without a tap */
  useEffect(() => {
    if (canTilt() && wantsTilt()) {
      const life = (trying.current = new AbortController());
      void probe(life.signal).then(works => works && !life.signal.aborted && setState('on'));
    }
    const seen = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', seen);
    return () => {
      document.removeEventListener('visibilitychange', seen);
      trying.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (state !== 'on' || away || hidden) return;
    const look = makeLook();
    const move = (e: DeviceOrientationEvent) => {
      if (e.beta !== null && e.gamma !== null) setTilt(...look(e.beta, e.gamma, turned()));
    };
    addEventListener('deviceorientation', move);
    return () => {
      removeEventListener('deviceorientation', move);
      setTilt(0, 0);
    };
  }, [state, away, hidden]);

  /** call straight from the click: the browser only asks during a tap */
  function toggle() {
    setNote('');
    if (state !== 'off') {
      trying.current?.abort();
      setState('off');
      save('tilt', '0');
      return;
    }
    const sensor = window.DeviceOrientationEvent as Sensor;
    let answer: Promise<string>;
    try {
      answer = sensor.requestPermission ? sensor.requestPermission() : Promise.resolve('granted');
    } catch (error) {
      answer = Promise.reject(error);
    }
    setState('asking');
    answer.then(
      async said => {
        if (said !== 'granted') {
          setState('off');
          setNote(NOTES.denied);
        } else if (await prove()) save('tilt', '1');
        else setNote(NOTES.none);
      },
      () => {
        setState('off');
        setNote(NOTES.gesture);
      },
    );
  }

  return {state, note, toggle};
}

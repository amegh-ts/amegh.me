import {useEffect} from 'react';
import {devPort, warp} from '@/engine/core/devPort';
import {watchHero} from '@/engine/core/watch';
import {noteFlight, playPending} from './actions';
import {Drawing} from './Drawing';
import {Panel} from './Panel';
import {panel, usePanel} from './state';
import './dev.css';

export function DevTools() {
  const {open, paused, speed} = usePanel();

  /* a closed panel holds nothing back */
  useEffect(() => {
    warp.speed = open ? (paused ? 0 : speed) : 1;
  }, [open, paused, speed]);
  useEffect(() => watchHero(noteFlight), []);
  useEffect(playPending, []);
  useEffect(() => {
    const info = devPort()?.renderer.info;
    if (!open && info) info.autoReset = true;
  }, [open]);

  return (
    <>
      <button
        type="button"
        className="dv-button"
        aria-label="Developer tools"
        aria-expanded={open}
        title="Developer tools (`)"
        onClick={() => (open ? panel.close() : panel.open())}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 5l-4 14" />
        </svg>
        <span aria-hidden="true">DEV</span>
      </button>
      {open && <Drawing />}
      {open && <Panel />}
    </>
  );
}

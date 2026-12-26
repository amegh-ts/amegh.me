/* the live numbers. Frames are timed on every paint; the words are only put together a few times a second */
import {useEffect, useState} from 'react';
import {query, word} from '@/app/forced';
import {store} from '@/app/store';
import {festivalsOn, kozhikodeToday} from '@/content/festivals';
import {STOP_IDS} from '@/content/types';
import {isLive, loadWeather, pretend} from '@/content/weather';
import {devPort} from '@/engine/core/devPort';
import {frameStats, speedOf, trim} from './meter';

export type Readout = [string, string][];
const EVERY = 250;

export function useReadout() {
  const [rows, setRows] = useState<Readout>([]);
  useEffect(() => {
    const stamps: number[] = [],
      drawn = {calls: 0, triangles: 0};
    let raf = 0,
      told = 0,
      mood = '...',
      asked = 0,
      before = {x: 0, y: 0, z: 0, t: 0};
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      stamps.push(now);
      trim(stamps);
      /* the renderer adds up every pass of one frame until it is cleared here */
      const info = devPort()?.renderer.info;
      if (info) {
        info.autoReset = false;
        if (info.render.calls) {
          drawn.calls = info.render.calls;
          drawn.triangles = info.render.triangles;
          info.reset();
        }
      }
      if (now - told < EVERY) return;
      told = now;
      if (now - asked > 1000) {
        asked = now;
        loadWeather().then(w => (mood = w ? w.kind : 'none'));
      }
      const {fps, worst} = frameStats(stamps),
        out: Readout = [
          ['fps', String(fps)],
          ['worst frame', `${worst} ms`],
        ],
        port = devPort();
      if (port) {
        const {trip, motion, legs} = port.engine,
          {x, y, z} = motion.center,
          speed = before.t ? speedOf(before, motion.center, now - before.t) : 0;
        before = {x, y, z, t: now};
        out.push(
          ['draw calls', String(drawn.calls)],
          ['triangles', String(drawn.triangles)],
          ['geometries', String(info!.memory.geometries)],
          ['textures', String(info!.memory.textures)],
          ['pixel ratio', `${port.renderer.getPixelRatio().toFixed(2)} of ${devicePixelRatio}`],
          ['graphics', `${port.quality.mode}, level ${port.quality.level}${port.quality.extras ? ' + cine' : ''}`],
          ['stop', trip.at === null ? `in the air to ${STOP_IDS[trip.goal]}` : STOP_IDS[trip.at]],
          [
            'flight leg',
            trip.at === null ? `${trip.leg} (${Math.round((100 * trip.tau) / legs[trip.leg].T)}%)` : 'none',
          ],
          ['hero', `${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`],
          ['hero speed', `${speed.toFixed(2)} /s`],
        );
      } else out.push(['city', 'not running'], ['stop', STOP_IDS[store.get().current]]);
      const source = !isLive() ? 'switch off' : pretend(query()) ? 'forced' : 'live';
      out.push(
        ['viewport', `${innerWidth} x ${innerHeight}`],
        ['weather', `${isLive() ? mood : 'none'} (${source})`],
        ['festival', festivalsOn(kozhikodeToday(), word('festival')).join(', ') || 'none'],
      );
      setRows(out);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      const info = devPort()?.renderer.info;
      if (info) info.autoReset = true;
    };
  }, []);
  return rows;
}

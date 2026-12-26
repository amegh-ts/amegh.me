/* the live numbers. Frames are timed on every paint; the words are only put together a few times a second */
import {useEffect, useSyncExternalStore} from 'react';
import {query, word} from '@/app/forced';
import {store} from '@/app/store';
import {festivalsOn, kozhikodeToday} from '@/content/festivals';
import {seasonShown} from '@/content/seasons';
import {STOP_IDS} from '@/content/types';
import {isLive, loadWeather, pretend} from '@/content/weather';
import {devPort} from '@/engine/core/devPort';
import {frameStats, speedOf, trim} from './meter';
import {panel} from './state';
import {statusItems, type Item} from './strip';

export interface Readout {
  status: Item[];
  rows: [string, string][];
}
const EVERY = 250;

let latest: Readout = {status: [], rows: []};
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};
export const useReadout = () => useSyncExternalStore(subscribe, () => latest);

/* kept between openings, so the panel does not open on a blank */
let mood = '...';

/** measures while the panel is open; mounted once, by the panel */
export function useMeter() {
  useEffect(() => {
    const stamps: number[] = [],
      drawn = {calls: 0, triangles: 0};
    let raf = 0,
      told = 0,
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
        frameMs = fps ? 1000 / fps : 0,
        port = devPort(),
        today = kozhikodeToday(),
        festivals = festivalsOn(today, word('festival')),
        rows: Readout['rows'] = [
          ['frame time', frameMs ? `${frameMs.toFixed(1)} ms` : '...'],
          ['fps', String(fps)],
          ['worst frame', `${worst} ms`],
        ];
      let stop: string = STOP_IDS[store.get().current];
      if (port) {
        const {trip, motion, legs} = port.engine,
          {x, y, z} = motion.center,
          speed = before.t ? speedOf(before, motion.center, now - before.t) : 0;
        before = {x, y, z, t: now};
        stop = trip.at === null ? `to ${STOP_IDS[trip.goal]}` : STOP_IDS[trip.at];
        rows.push(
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
      } else rows.push(['city', 'not running'], ['stop', stop]);
      const source = !isLive() ? 'switch off' : pretend(query()) ? 'forced' : 'live';
      rows.push(
        ['viewport', `${innerWidth} x ${innerHeight}`],
        ['weather', `${isLive() ? mood : 'none'} (${source})`],
        ['festival', festivals.join(', ') || 'none'],
      );
      const {paused, speed, areas, markers, box} = panel.get();
      latest = {
        rows,
        status: statusItems({
          words: query(),
          stop,
          hour: today.hour,
          weather: isLive() ? mood : 'off',
          season: seasonShown(today.date, word('season')).main,
          festivals,
          graphics: port
            ? {
                mode: port.quality.mode,
                level: port.quality.level,
                extras: port.quality.extras,
                held: port.quality.held?.() ?? null,
              }
            : null,
          frameMs,
          paused,
          speed,
          overlays: [areas, markers, box].filter(Boolean).length,
        }),
      };
      listeners.forEach(f => f());
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      latest = {status: [], rows: []};
      const info = devPort()?.renderer.info;
      if (info) info.autoReset = true;
    };
  }, []);
}

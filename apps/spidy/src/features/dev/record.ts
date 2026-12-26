/* writes down what the city does. It only listens: after each drawn frame it looks at what changed */
import {devPort} from '@/engine/core/devPort';
import {watchDeeds, watchHero} from '@/engine/core/watch';
import {asked} from '@/engine/sky/mood';
import {STOP_IDS} from '@/content/types';
import {events} from './log';

export function record() {
  let at: number | null | undefined,
    leg = -1,
    trick = 0,
    level = -1,
    sky: string | undefined;
  const look = () => {
    const port = devPort();
    if (!port) return;
    const {trip} = port.engine;
    if (at !== undefined) {
      if (at !== null && trip.at === null) events.add(`flight start: leg ${trip.leg}, dir ${trip.dir}`);
      else if (at === null && trip.at !== null) {
        events.add('flight end');
        events.add(`stop reached: ${STOP_IDS[trip.at]}`);
      } else if (trip.at === null && trip.leg !== leg) events.add(`flight moves to leg ${trip.leg}`);
    }
    at = trip.at;
    leg = trip.leg;
    if (!trick && trip.trick) events.add('flip');
    trick = trip.trick;
    if (level >= 0 && port.quality.level !== level) events.add(`quality level ${level} to ${port.quality.level}`);
    level = port.quality.level;
    const m = asked.mood,
      now = m ? `rain ${m.rain.toFixed(2)}, cloud ${m.cloud.toFixed(2)}${m.storm ? ', storm' : ''}` : 'none';
    if (now !== sky && (sky !== undefined || m)) events.add(`weather change: ${now}`);
    sky = now;
  };
  watchHero(look);
  watchDeeds((deed, what) => {
    if (deed !== 'flip') events.add(what ? `${deed}: ${what}` : deed);
  });
}

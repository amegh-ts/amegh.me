import {useEffect, useState} from 'react';
import {reduced, store} from '@/app/store';
import {STOP_IDS, type StopId} from '@/content/types';
import {devPort} from '@/engine/core/devPort';
import {flip, playScene, sayLine, webShot} from './actions';
import {lineGroups, pickLine} from './lines';
import {Btn, Row, useNote} from './parts';

const SCENES: [StopId, string][] = [
  ['oppam', 'Doc Ock (Oppam)'],
  ['trace', 'Electro blast (Trace)'],
  ['travalet', 'Ferry (Travalet)'],
  ['unitide', 'Goblin blast (UniTide)'],
];

/** props arrive a moment after the city, so the list is read again now and then */
function useProps() {
  const [names, setNames] = useState('');
  useEffect(() => {
    const read = () => setNames(devPort()?.engine.pokes.names().join(' ') ?? '');
    read();
    const timer = window.setInterval(read, 1000);
    return () => clearInterval(timer);
  }, []);
  return names ? names.split(' ') : [];
}

export function ActionsTab() {
  const [group, setGroup] = useState(''),
    {note, say} = useNote(),
    props = useProps();
  const stop = () => STOP_IDS[store.get().current];
  const speak = () => {
    const line = pickLine(stop(), group);
    if (!line) return say('No lines of that kind at this stop.');
    sayLine(line);
    say(
      store.get().shown === null ? 'He only talks while he rests at a stop.' : `Said, if there is room: ${line.text}`,
    );
  };
  const web = (split: boolean) => {
    const e = devPort()?.engine;
    if (e?.settled() && e.webs.busy()) return say('No web: the last one is still out.');
    say(webShot(split) ? (split ? 'Split web shot.' : 'Web shot.') : 'No web: he has to be at rest at a stop.');
  };
  return (
    <>
      {/* first and kept in sight, so that the answer to a press is never off the screen */}
      <div className="dv-said">{note}</div>
      <Row label="Hero">
        <div className="dv-acts">
          <Btn id="web" do={() => web(false)}>
            Web shot
          </Btn>
          <Btn id="web-split" do={() => web(true)}>
            Split web
          </Btn>
          <Btn id="flip" do={() => say(flip() ? 'Flip.' : 'No flip here (hanging, moving or less motion).')}>
            Flip
          </Btn>
        </div>
      </Row>
      <Row label="Say a line" find="talk">
        <div className="dv-acts">
          <select aria-label="Line category" data-dev="line" value={group} onChange={e => setGroup(e.target.value)}>
            <option value="">random</option>
            {lineGroups(stop()).map(([name]) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <Btn id="say" primary do={speak}>
            Say it
          </Btn>
        </div>
      </Row>
      <Row label="Set off a prop">
        <div className="dv-acts">
          {props.length === 0 && <span>none yet</span>}
          {props.map(id => (
            <Btn
              key={id}
              id={`prop-${id}`}
              do={() => {
                const how = devPort()?.engine.pokes.fire(id);
                say(
                  how === 'seen'
                    ? `${id} played.`
                    : how === 'unseen'
                      ? `${id} played, out of sight.`
                      : `${id}: not now.`,
                );
              }}
            >
              {id}
            </Btn>
          ))}
        </div>
      </Row>
      <Row label="Villain scenes (loads the page again)" find="blast show replay">
        <div className="dv-pair">
          {SCENES.map(([id, name]) => (
            <Btn key={id} id={`scene-${id}`} off={reduced} do={() => playScene(id)}>
              {name}
            </Btn>
          ))}
        </div>
      </Row>
    </>
  );
}

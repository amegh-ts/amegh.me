import {reduced, store, useStore} from '@/app/store';
import {ISSUE_IDS} from '@/content/issues/types';
import {railLabels} from '@/content/rail';
import {STOP_IDS} from '@/content/types';
import {goTo, openIssue, replay, setPlain} from './actions';
import {Btn, Row, Seg} from './parts';

/* the pages the build makes (vite.config.ts) */
const PAGES: [string, string][] = [
  ['City', '/'],
  ['Résumé (/bugle)', '/bugle'],
  ['Lost page (404)', '/no-such-page'],
];

export function GoTab() {
  const current = useStore(s => s.current),
    city = document.documentElement.classList.contains('gl'),
    plain = document.documentElement.classList.contains('plain');
  return (
    <>
      <Row label="Stops" find="go to" kind="stops">
        <Seg cols={4}>
          {STOP_IDS.map((id, i) => (
            <Btn key={id} kind="choice" id={`stop-${id}`} on={i === current} do={() => goTo(i)}>
              <span className="dv-num">{i + 1}</span> <span>{railLabels[id]}</span>
            </Btn>
          ))}
        </Seg>
      </Row>
      <Row find="stops flight">
        <div className="dv-pair">
          <Btn id="previous" off={current === 0} do={() => goTo(current - 1)}>
            Previous
          </Btn>
          <Btn id="next" primary off={current === STOP_IDS.length - 1} do={() => goTo(current + 1)}>
            Next
          </Btn>
          <Btn id="replay" off={!city || reduced} do={replay}>
            Replay last flight
          </Btn>
        </div>
      </Row>
      <Row label="Case studies" find="open issues">
        <div className="dv-acts">
          {ISSUE_IDS.map(id => (
            <Btn key={id} id={`issue-${id}`} do={() => openIssue(id)}>
              {id}
            </Btn>
          ))}
        </div>
      </Row>
      <Row label="Windows" find="open">
        <div className="dv-acts">
          <Btn id="credits" do={() => store.set({credits: true})}>
            Credits
          </Btn>
          <Btn id="photo" do={() => store.set({photo: true})}>
            Photo desk
          </Btn>
          <Btn id="options" do={() => store.set({options: true})}>
            Options
          </Btn>
          <Btn id="cover-maker" do={() => store.set({cover: true})}>
            Cover maker
          </Btn>
        </div>
      </Row>
      <Row label="Pages" find="open">
        <div className="dv-acts">
          {PAGES.map(([name, href]) => (
            <a key={href} className="dv-action" href={href}>
              {name}
            </a>
          ))}
          <Btn
            id="portal"
            do={() => {
              /* read once, as the page loads */
              history.replaceState(null, '', location.pathname + location.search + '#portal');
              location.reload();
            }}
          >
            Arrive by portal
          </Btn>
          <Btn id="plain" kind="toggle" on={plain} do={() => setPlain(!plain)}>
            Plain version
          </Btn>
        </div>
      </Row>
    </>
  );
}

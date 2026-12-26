import {reduced, store, useStore} from '@/app/store';
import {ISSUE_IDS} from '@/content/issues/types';
import {railLabels} from '@/content/rail';
import {STOP_IDS} from '@/content/types';
import {goTo, openIssue, replay, setPlain} from './actions';
import {Btn, Row} from './parts';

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
      <Row label="Stops" find="go to" kind="grid">
        {STOP_IDS.map((id, i) => (
          <Btn key={id} id={`stop-${id}`} on={i === current} do={() => goTo(i)}>
            {i + 1}. {railLabels[id]}
          </Btn>
        ))}
      </Row>
      <Row find="stops flight">
        <Btn id="previous" off={current === 0} do={() => goTo(current - 1)}>
          Previous
        </Btn>
        <Btn id="next" off={current === STOP_IDS.length - 1} do={() => goTo(current + 1)}>
          Next
        </Btn>
        <Btn id="replay" off={!city || reduced} do={replay}>
          Replay last flight
        </Btn>
      </Row>
      <Row label="Case studies" find="open issues">
        {ISSUE_IDS.map(id => (
          <Btn key={id} id={`issue-${id}`} do={() => openIssue(id)}>
            {id}
          </Btn>
        ))}
      </Row>
      <Row label="Windows" find="open">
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
      </Row>
      <Row label="Pages" find="open">
        {PAGES.map(([name, href]) => (
          <a key={href} href={href}>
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
        <Btn id="plain" on={plain} do={() => setPlain(!plain)}>
          Plain version
        </Btn>
      </Row>
    </>
  );
}

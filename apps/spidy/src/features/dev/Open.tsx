import {store} from '@/app/store';
import {ISSUE_IDS} from '@/content/issues/types';
import {openIssue, setPlain} from './actions';
import {Btn, Row, Section} from './parts';

/* the pages the build makes (vite.config.ts) */
const PAGES: [string, string][] = [
  ['City', '/'],
  ['Résumé (/bugle)', '/bugle'],
  ['Lost page (404)', '/no-such-page'],
];

export function Open() {
  const plain = document.documentElement.classList.contains('plain');
  return (
    <Section title="Open">
      <Row label="Issues">
        {ISSUE_IDS.map(id => (
          <Btn key={id} do={() => openIssue(id)}>
            {id}
          </Btn>
        ))}
      </Row>
      <Row label="Windows">
        <Btn do={() => store.set({credits: true})}>Credits</Btn>
        <Btn do={() => store.set({photo: true})}>Photo desk</Btn>
        <Btn do={() => store.set({options: true})}>Options</Btn>
        <Btn do={() => store.set({cover: true})}>Cover maker</Btn>
        <Btn on={plain} do={() => setPlain(!plain)}>
          Plain version
        </Btn>
      </Row>
      <Row label="Pages">
        {PAGES.map(([name, href]) => (
          <a key={href} href={href}>
            {name}
          </a>
        ))}
        <Btn
          do={() => {
            /* read once, as the page loads */
            history.replaceState(null, '', location.pathname + location.search + '#portal');
            location.reload();
          }}
        >
          Arrive by portal
        </Btn>
      </Row>
    </Section>
  );
}

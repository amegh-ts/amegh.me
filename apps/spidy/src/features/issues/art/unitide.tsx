/* Issue 4: sunset over the roofs. Plum and crimson, a building with every light on, then its blueprint */
import {Icon, type IconName} from './icons';
import {Cap, type Comic, Endings, Hero, Noise, Panel, Say} from './parts';
import './unitide.css';

const Dusk = () => (
  <svg className="bg" viewBox="0 0 400 500" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <circle cx="200" cy="230" r="150" fill="#ff8a47" />
    <path d="M40 262h320M46 290h308M62 318h276M90 346h220" stroke="#8c1c30" strokeWidth="11" />
    <path fill="#4a0f2c" d="M0 500V300h40v-40h36v90h30v-60h44v80h30v-30h50v-20h30v50h34v-100h40v60h30v-30h36v200z" />
    <path fill="#1d0716" d="M0 500V384h64v-30h52v64h48v-44h70v36h44v-60h58v34h64v116z" />
    <path
      stroke="#ffb65c"
      strokeWidth="7"
      strokeDasharray="8 14"
      d="M14 402h38M14 426h38M76 376h30M76 398h30M176 396h46M290 372h36M290 394h36M352 408h40M128 440h24M250 436h24"
    />
  </svg>
);

const ROOMS: IconName[] = ['folder', 'tasks', 'team', 'chat', 'calendar', 'bell', 'sheet', 'log'];

export const comic: Comic = {
  shots: {
    cover: {act: 'Crouch', light: 1},
    think: {act: 'Lookout', light: 1},
    stop: {act: 'Thwip', light: 1},
    brace: {act: 'Swing', light: 1},
    here: {act: 'Leap', light: 1},
    bye: {act: 'Ledge', light: 1},
  },
  Cover: ({issue}) => (
    <div className="tower-cover">
      <div className="art">
        <Dusk />
        <Hero shot="cover" className="perched" />
      </div>
      <header className="mast">
        <h2>{issue.name}</h2>
        <p>{issue.cover.series}</p>
      </header>
      <ul className="spine">
        <li>
          <b>Issue #{issue.number}</b>
        </li>
        <li>{issue.cover.date}</li>
        <li className="price">{issue.cover.price}</li>
      </ul>
      <p className="blurb">{issue.cover.blurb}</p>
      <p className="tagline">{issue.cover.tagline}</p>
    </div>
  ),
  pages: [
    ({page}) => (
      <>
        <h3>{page.title}</h3>
        <Cap>{page.caps[0]}</Cap>
        <Panel className="storm cut-b" style={{flex: 0.85}}>
          <div className="notes" aria-hidden="true">
            {(['chat', 'tasks', 'calendar', 'mail', 'sheet', 'chat'] as const).map((n, i) => (
              <span key={i}>
                <Icon name={n} />
              </span>
            ))}
          </div>
          <Say tail="bl">{page.says[0]}</Say>
          <Hero shot="think" />
        </Panel>
        <Panel className="home cut-t" style={{flex: 1}}>
          <div className="house">
            <i />
            <ul>
              {page.items.map((s, i) => (
                <li key={s}>
                  <Icon name={(['folder', 'tasks', 'team', 'chart'] as const)[i]} />
                  {s}
                </li>
              ))}
            </ul>
          </div>
        </Panel>
        <Cap className="alt">{page.caps[1]}</Cap>
      </>
    ),
    ({page}) => (
      <>
        <h3>{page.title}</h3>
        <Cap>{page.caps[0]}</Cap>
        <Panel className="floors" style={{flex: 1}}>
          <i className="mast-pole" />
          <ul>
            {page.items.map((s, i) => (
              <li key={s}>
                <Icon name={ROOMS[i]} />
                <b>{s}</b>
              </li>
            ))}
          </ul>
        </Panel>
        <div className="aside">
          <Hero shot="here" />
          <Say tail="l">{page.says[0]}</Say>
        </div>
      </>
    ),
    ({page}) => (
      <>
        <h3>{page.title}</h3>
        <Cap>{page.caps[0]}</Cap>
        <div className="row doors" style={{flex: 0.9}}>
          <Panel className="cut-r admin">
            <span className="door">
              <Icon name="key" />
              {page.items[0]}
            </span>
          </Panel>
          <Panel className="cut-l user">
            <span className="door">
              <Icon name="badge" />
              {page.items[1]}
            </span>
          </Panel>
        </div>
        <Panel className="halt" style={{flex: 1}}>
          <Say tail="br" className="shout">
            {page.says[0]}
          </Say>
          <Icon name="lock" className="giant" />
          <Noise>{page.noise}</Noise>
          <Hero shot="stop" />
        </Panel>
        <Cap className="alt">{page.caps[1]}</Cap>
        <ul className="keys">
          <li>
            <Icon name="key" />
            {page.items[2]}
          </li>
          <li>
            <Icon name="mail" />
            {page.items[3]}
          </li>
        </ul>
      </>
    ),
    ({page}) => (
      <>
        <h3>{page.title}</h3>
        <Cap>{page.caps[0]}</Cap>
        <Panel className="gatehouse cut-b" style={{flex: 1.2}}>
          <Say tail="bl">{page.says[0]}</Say>
          <Noise>{page.noise}</Noise>
          <div className="ends">
            {[page.items[0], page.items[1]].map(s => (
              <div key={s}>
                <span className="shield">{page.items[2]}</span>
                <b>{s}</b>
              </div>
            ))}
          </div>
          <span className="badform" aria-hidden="true">
            <i />
            <i />
            <em>!</em>
          </span>
          <Hero shot="brace" />
        </Panel>
        <Panel className="drawers cut-t" style={{flex: 0.6}}>
          <b>{page.items[3]}</b>
          <span />
          <span />
          <span />
        </Panel>
        <Cap className="alt">{page.caps[1]}</Cap>
      </>
    ),
    ({page}) => (
      <>
        <h3>{page.title}</h3>
        <Cap>{page.caps[0]}</Cap>
        <Panel className="kanban" style={{flex: 1}}>
          {page.items.map((s, i) => (
            <div key={s} className={`col c${i}`}>
              <b>{s}</b>
              {Array.from({length: [3, 2, 2][i]}, (_, n) => (
                <span key={n}>
                  <i />
                  <i />
                </span>
              ))}
            </div>
          ))}
          <Noise>{page.noise}</Noise>
        </Panel>
        <div className="aside">
          <Say tail="r">{page.says[0]}</Say>
          <Hero shot="here" />
        </div>
      </>
    ),
    ({page, issue}) => (
      <>
        <h3>{page.title}</h3>
        <Panel className="blue" style={{flex: 'none'}}>
          <ul>
            {page.items.map(s => (
              <li key={s}>
                <b>{s.split(': ')[0]}</b>
                {s.split(': ')[1]}
              </li>
            ))}
          </ul>
        </Panel>
        <Panel className="bye" style={{flex: 1}}>
          <Dusk />
          <Hero shot="bye" />
          <Say tail="l">{page.says[0]}</Say>
        </Panel>
        <Cap>{page.caps[0]}</Cap>
        <Endings issue={issue} />
      </>
    ),
  ],
};

/* Issue 1: a bright morning. Round suns, a town below, money in pipes and clocks that disagree */
import {Icon, type IconName} from './icons';
import {Cap, type Comic, Endings, Hero, Masthead, Noise, Panel, Say, Screen} from './parts';
import screen from './oppam.webp';
import './oppam.css';

const Town = () => (
  <svg className="bg" viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <g fill="#7fb4ee">
      <path d="M0 200V96h34V70h30v50h26V84h40v116M250 200V92h24V62h38v52h30V80h30v30h28v90" />
    </g>
    <g fill="#2a56a8" stroke="#0d0b1a" strokeWidth="3">
      <path d="M-4 200v-64h46v-28h38v54h34v-20h44v58zM214 200v-52h36v-38h46v30h30v-22h44v34h36v48z" />
    </g>
    <path
      fill="none"
      stroke="#ffe27a"
      strokeWidth="6"
      strokeDasharray="7 12"
      d="M8 150h28M8 170h70M48 122h26M128 160h24M222 162h20M258 126h30M258 148h30M338 134h28M300 172h80"
    />
  </svg>
);

const Clock = ({h, m, ok}: {h: number; m: number; ok?: boolean}) => (
  <svg className="clock" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="46" fill={ok ? '#c9f4cf' : '#fff'} stroke="#0d0b1a" strokeWidth="6" />
    {Array.from({length: 12}, (_, i) => (
      <path key={i} d="M50 9v8" stroke="#0d0b1a" strokeWidth={i % 3 ? 2.5 : 5} transform={`rotate(${i * 30} 50 50)`} />
    ))}
    <path d="M50 50V28" stroke="#0d0b1a" strokeWidth="7" strokeLinecap="round" transform={`rotate(${h} 50 50)`} />
    <path d="M50 50V17" stroke="#c4142a" strokeWidth="4" strokeLinecap="round" transform={`rotate(${m} 50 50)`} />
    <circle cx="50" cy="50" r="5" fill="#0d0b1a" />
  </svg>
);

const Arch = ({name}: {name: string}) => (
  <div className="gate">
    <b>{name}</b>
  </div>
);

const Tile = ({icon, label}: {icon: IconName; label: string}) => (
  <Panel className="tile">
    <Icon name={icon} />
    <b>{label}</b>
  </Panel>
);

export const comic: Comic = {
  shots: {
    cover: {act: 'Swing', light: 3},
    hello: {act: 'Salute', light: 3},
    jump: {act: 'Leap', light: 2},
    look: {act: 'Lookout', light: 1},
    point: {act: 'Thwip', light: 3},
    sit: {act: 'Ledge', light: 2},
  },
  Cover: ({issue}) => (
    <Masthead issue={issue}>
      <div className="art">
        <i className="sun" />
        <Town />
        <Screen src={screen} alt="The Oppam home page" address="oppam.com" />
        <Hero shot="cover" className="flyer" />
      </div>
    </Masthead>
  ),
  pages: [
    ({page}) => (
      <>
        <h3>{page.title}</h3>
        <Cap>{page.caps[0]}</Cap>
        <Panel className="splash cut-b" style={{flex: 1.15}}>
          <Screen src={screen} alt="The Oppam home page" address="oppam.com" />
        </Panel>
        <div className="row" style={{flex: 1}}>
          <Panel className="cut-r client">
            <ol className="steps">
              {page.items.map((s, i) => (
                <li key={s}>
                  <i>{i + 1}</i>
                  {s}
                </li>
              ))}
            </ol>
          </Panel>
          <Panel className="cut-l team">
            <Say tail="br">{page.says[0]}</Say>
            <Hero shot="hello" />
          </Panel>
        </div>
        <Cap className="alt">{page.caps[1]}</Cap>
      </>
    ),
    ({page}) => (
      <>
        <h3>{page.title}</h3>
        <Cap>{page.caps[0]}</Cap>
        <Panel className="flow cut-b" style={{flex: 1.25}}>
          <div className="gates">
            <Arch name={page.items[0]} />
            <Arch name={page.items[1]} />
          </div>
          <svg className="pipes" viewBox="0 0 200 70" preserveAspectRatio="none" aria-hidden="true">
            <path d="M50 0C50 45 100 20 100 70M150 0C150 45 100 20 100 70" />
            <path className="money" d="M50 0C50 45 100 20 100 70M150 0C150 45 100 20 100 70" />
          </svg>
          <div className="drop">
            <span className="coin">₹</span>
            <Noise>{page.noise}</Noise>
            <span className="coin">$</span>
          </div>
        </Panel>
        <div className="row tiles" style={{flex: 0.75}}>
          <Tile icon="wallet" label={page.items[2]} />
          <Tile icon="ticket" label={page.items[3]} />
          <Tile icon="globe" label={page.items[4]} />
        </div>
        <Panel className="bill" style={{flex: 0.75}}>
          <Icon name="invoice" />
          <b>{page.items[5]}</b>
          <Say tail="r">{page.says[0]}</Say>
        </Panel>
      </>
    ),
    ({page}) => (
      <>
        <h3>{page.title}</h3>
        <Cap>{page.caps[0]}</Cap>
        <div className="quad" style={{flex: 1.3}}>
          <Tile icon="badge" label={page.items[0]} />
          <Tile icon="envelope" label={page.items[1]} />
          <Tile icon="leave" label={page.items[2]} />
          <Tile icon="calendar" label={page.items[3]} />
        </div>
        <div className="row" style={{flex: 1}}>
          <Panel className="door cut-r" style={{flex: 1.15}}>
            <Icon name="lock" />
            <b>{page.items[4]}</b>
            <Noise>{page.noise}</Noise>
          </Panel>
          <Panel className="says cut-l">
            <Say tail="bl">{page.says[0]}</Say>
            <Hero shot="point" />
          </Panel>
        </div>
        <Cap className="alt">{page.items[5]}.</Cap>
      </>
    ),
    ({page}) => (
      <>
        <h3>{page.title}</h3>
        <Cap>{page.caps[0]}</Cap>
        <Panel className="chaos cut-b" style={{flex: 1.3}}>
          <Say tail="br">{page.says[0]}</Say>
          <Noise>{page.noise}</Noise>
          <div className="clocks">
            {page.items.map((s, i) => (
              <figure key={s}>
                <Clock h={[300, 75, 190][i]} m={[40, 250, 130][i]} />
                <figcaption>{s}</figcaption>
              </figure>
            ))}
          </div>
          <Hero shot="look" />
        </Panel>
        <Cap className="alt">{page.caps[1]}</Cap>
        <Panel className="fixed cut-t" style={{flex: 0.55}}>
          <div className="clocks">
            {page.items.map(s => (
              <Clock key={s} h={305} m={60} ok />
            ))}
            <Icon name="tick" />
          </div>
        </Panel>
      </>
    ),
    ({page}) => (
      <>
        <h3>{page.title}</h3>
        <Cap>{page.caps[0]}</Cap>
        <Panel className="belt" style={{flex: 1.2}}>
          <div className="stamp">
            <i />
            <Icon name="tick" />
          </div>
          <Noise>{page.noise}</Noise>
          <div className="boxes">
            <span>{page.items[2]}</span>
            <span>{page.items[3]}</span>
          </div>
          <i className="rollers" />
        </Panel>
        <div className="row" style={{flex: 1}}>
          <Panel className="term cut-r">
            <b>{page.items[0]}</b>
            <i>✓</i>
            <i>✓</i>
            <i>✓</i>
          </Panel>
          <Panel className="robot cut-l">
            <b>{page.items[1]}</b>
            <span className="fake" />
            <svg className="cursor" viewBox="0 0 30 34" aria-hidden="true">
              <path d="M3 2l23 17-11 2 7 11-6 3-6-12-7 8z" fill="#fff" stroke="#0d0b1a" strokeWidth="3" />
            </svg>
            <Say tail="tl">{page.says[0]}</Say>
          </Panel>
        </div>
        <Cap className="alt">{page.caps[1]}</Cap>
      </>
    ),
    ({page, issue}) => (
      <>
        <h3>{page.title}</h3>
        <ul className="belt-list">
          {page.items.map(s => (
            <li key={s}>
              <b>{s.split(': ')[0]}</b>
              {s.split(': ')[1]}
            </li>
          ))}
        </ul>
        <Panel className="bye" style={{flex: 1}}>
          <i className="sun" />
          <Town />
          <Hero shot="sit" />
          <Say tail="l">{page.says[0]}</Say>
        </Panel>
        <Cap>{page.caps[0]}</Cap>
        <Endings issue={issue} />
      </>
    ),
  ],
};

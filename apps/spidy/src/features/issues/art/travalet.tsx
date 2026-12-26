/* Issue 3: golden hour. An old travel poster: low sun, backwaters, stamps, a route across a map */
import {Icon, type IconName} from './icons';
import {Cap, type Comic, Endings, Hero, Noise, Panel, Say, Screen} from './parts';
import screen from './travalet.webp';
import './travalet.css';

const Palm = ({x, y, s = 1, flip = false}: {x: number; y: number; s?: number; flip?: boolean}) => (
  <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`} fill="#3a1630">
    <path d="M-4 0C2-40 4-80 18-112l7 3C14-76 10-40 8 0z" />
    <path d="M21-112C0-138-28-132-44-108c22-12 42-10 60-2zM21-112c-8-30 8-48 32-52-12 14-22 28-26 52zM23-112c18-22 44-22 62-2-22-6-40-4-56 6zM22-110c24-4 40 10 44 34-14-18-28-24-46-28zM20-110c-24 0-40 16-42 38 12-18 24-26 44-32z" />
  </g>
);

/** sun, hills, water and a houseboat */
const Coast = ({boat = true}: {boat?: boolean}) => (
  <svg className="bg" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <circle cx="150" cy="190" r="86" fill="#ffd56a" />
    <circle cx="150" cy="190" r="112" fill="none" stroke="#ffd56a" strokeWidth="9" opacity=".55" />
    <path d="M0 214c50-34 90-28 130 0 60-40 150-44 270-6v20H0z" fill="#a4466a" />
    <path d="M0 214h400v86H0z" fill="#12606f" />
    <path
      d="M112 228h76M124 242h52M136 258h30M20 236h40M260 250h70M40 278h60M300 232h60M210 280h80"
      stroke="#ffd98a"
      strokeWidth="5"
      strokeLinecap="round"
    />
    {boat && (
      <g stroke="#0d0b1a" strokeWidth="3" strokeLinejoin="round">
        <path d="M212 250h140l-22 22h-98z" fill="#7a3b22" />
        <path d="M232 250v-14c10-26 80-26 94 0v14z" fill="#e8b45c" />
        <path d="M248 250v-14h16v14M278 250v-14h16v14" fill="#3a1630" />
      </g>
    )}
    <Palm x={36} y={300} s={1.5} />
    <Palm x={372} y={300} s={1.15} flip />
  </svg>
);

const Plane = () => (
  <svg className="plane" viewBox="0 0 60 40" aria-hidden="true">
    <path
      d="M3 20l8-2 8 5 13-4-11-15 8-2 20 13 9-2c5 0 5 7 0 8L19 31c-6 1-12-4-16-11z"
      fill="#fff5e1"
      stroke="#0d0b1a"
      strokeWidth="3"
      strokeLinejoin="round"
    />
  </svg>
);

const STAMPS: IconName[] = ['mountain', 'card', 'hotel', 'compass'];
const SIGNS: IconName[] = ['server', 'tag', 'code', 'map'];

export const comic: Comic = {
  shots: {
    cover: {act: 'Hang', light: 1},
    hello: {act: 'Lookout', light: 1},
    swing: {act: 'Dive', light: 1},
    up: {act: 'Leap', light: 1},
    sit: {act: 'Ledge', light: 1},
    bye: {act: 'Salute', light: 1},
  },
  Cover: ({issue}) => (
    <div className="poster">
      <div className="art">
        <Coast />
        <Hero shot="cover" className="dangle" />
        <Plane />
      </div>
      <div className="strip-top">
        <b>Issue #{issue.number}</b>
        <span>{issue.cover.date}</span>
      </div>
      <header className="mast">
        <p>{issue.cover.series}</p>
        <h2>
          <span>Club</span> <span>Travalet</span>
        </h2>
      </header>
      <p className="blurb">{issue.cover.blurb}</p>
      <div className="foot">
        <p className="price">{issue.cover.price}</p>
        <p className="tagline">{issue.cover.tagline}</p>
      </div>
    </div>
  ),
  pages: [
    ({page}) => (
      <>
        <h3>{page.title}</h3>
        <Cap>{page.caps[0]}</Cap>
        <Panel className="postcard" style={{flex: 1}}>
          <Coast />
          <span className="greet" aria-hidden="true">
            Greetings from Aluva
          </span>
          <Say tail="br">{page.says[0]}</Say>
          <Hero shot="hello" />
        </Panel>
        <ul className="stamps">
          {page.items.map((s, i) => (
            <li key={s}>
              <span>
                <Icon name={STAMPS[i]} />
                {s}
              </span>
            </li>
          ))}
        </ul>
        <Cap className="alt">{page.caps[1]}</Cap>
      </>
    ),
    ({page}) => (
      <>
        <h3>{page.title}</h3>
        <Cap>{page.caps[0]}</Cap>
        <Panel className="atlas cut-b" style={{flex: 1.2}}>
          <svg className="bg" viewBox="0 0 400 260" preserveAspectRatio="none" aria-hidden="true">
            <path
              d="M0 190c60-30 90 30 150 10s50-90 130-90 80-60 120-60v210H0z"
              fill="#7cc7c2"
              stroke="#0d0b1a"
              strokeWidth="3"
            />
            <path
              d="M80 72C180 40 110 190 220 170S270 90 330 190"
              fill="none"
              stroke="#c4142a"
              strokeWidth="6"
              strokeDasharray="12 10"
              strokeLinecap="round"
            />
          </svg>
          <span className="spot from">{page.items[0]}</span>
          <span className="spot to">{page.items[1]}</span>
          <Noise>{page.noise}</Noise>
          <Plane />
          <Say tail="tr">{page.says[0]}</Say>
        </Panel>
        <Cap className="alt">{page.caps[1]}</Cap>
        <Panel className="splash">
          <Screen src={screen} alt="The Club Travalet booking search" address="clubtravalet.com" />
        </Panel>
      </>
    ),
    ({page}) => (
      <>
        <h3>{page.title}</h3>
        <Cap>{page.caps[0]}</Cap>
        <Panel className="search cut-b" style={{flex: 1}}>
          <div className="bar-search" aria-hidden="true">
            <span>trip packages</span>
            <svg viewBox="0 0 30 30">
              <circle cx="12" cy="12" r="8" />
              <path d="M18 18l9 9" />
            </svg>
          </div>
          <div className="printout" aria-hidden="true">
            <b>&lt;html&gt;</b>
            <i />
            <i />
            <i />
            <b>&lt;/html&gt;</b>
          </div>
          <Say tail="r">{page.says[0]}</Say>
          <Noise>{page.noise}</Noise>
        </Panel>
        <ul className="signs">
          {page.items.map((s, i) => (
            <li key={s}>
              <Icon name={SIGNS[i]} />
              {s}
            </li>
          ))}
        </ul>
        <Cap className="alt">{page.caps[1]}</Cap>
      </>
    ),
    ({page}) => (
      <>
        <h3>{page.title}</h3>
        <Cap>{page.caps[0]}</Cap>
        <Panel className="climb" style={{flex: 1}}>
          <i className="rays" />
          <div className="stairs">
            <span className="low">{page.items[0]}</span>
            <span className="high">{page.items[1]}</span>
          </div>
          <Hero shot="up" />
          <Say tail="r">{page.says[0]}</Say>
          <Noise>{page.noise}</Noise>
        </Panel>
        <Cap className="alt">{page.caps[1]}</Cap>
      </>
    ),
    ({page}) => (
      <>
        <h3>{page.title}</h3>
        <Cap>{page.caps[0]}</Cap>
        <Panel className="luggage" style={{flex: 1}}>
          <div className="case">
            <i className="grip" />
            <ul>
              {page.items.map(s => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
          <Noise>{page.noise}</Noise>
        </Panel>
        <div className="aside">
          <Say tail="r">{page.says[0]}</Say>
          <Hero shot="swing" />
        </div>
      </>
    ),
    ({page, issue}) => (
      <>
        <h3>{page.title}</h3>
        <div className="pass">
          <ul>
            {page.items.map(s => (
              <li key={s}>
                <b>{s.split(': ')[0]}</b>
                {s.split(': ')[1]}
              </li>
            ))}
          </ul>
          <i aria-hidden="true" />
        </div>
        <Panel className="bye" style={{flex: 1}}>
          <Coast boat={false} />
          <Plane />
          <Hero shot="bye" />
          <Say tail="l">{page.says[0]}</Say>
        </Panel>
        <Cap>{page.caps[0]}</Cap>
        <Endings issue={issue} />
      </>
    ),
  ],
};

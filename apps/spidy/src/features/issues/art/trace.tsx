/* Issue 2: electric. Teal dark, acid yellow, receipts, a phone that keeps its mouth shut */
import {Icon, type IconName} from './icons';
import {Cap, type Comic, Endings, Hero, Masthead, Noise, Panel, Say, Screen} from './parts';
import screen from './trace.webp';
import './trace.css';

const Bolt = ({className = ''}: {className?: string}) => (
  <svg className={`bolt ${className}`} viewBox="0 0 100 220" preserveAspectRatio="none" aria-hidden="true">
    <path d="M62 0L8 122h36L22 220l72-134H56L92 0z" />
  </svg>
);

const Sms = ({className = '', text}: {className?: string; text: string}) => (
  <span className={`sms ${className}`} aria-hidden="true">
    <i />
    <i />
    {text}
  </span>
);

const ACCOUNTS: IconName[] = ['bank', 'cash', 'wallet', 'savings', 'chart', 'card'];
const SPENT: IconName[] = ['cup', 'auto', 'invoice', 'plate'];

export const comic: Comic = {
  shots: {
    cover: {act: 'Leap', light: 0},
    shoot: {act: 'Thwip', light: 0},
    small: {act: 'Swing', light: 3},
    sit: {act: 'Ledge', light: 0},
    bye: {act: 'Bangle', light: 3},
  },
  Cover: ({issue}) => (
    <Masthead issue={issue}>
      <div className="art">
        <Bolt />
        <Bolt className="small" />
        <div className="handset">
          <b>Bank SMS</b>
          <Sms text="₹" />
          <Sms text="₹" className="in" />
          <Sms text="₹" />
          <span className="logged">
            <Icon name="tick" />
            Logged
          </span>
        </div>
        <Hero shot="cover" className="flyer" />
      </div>
    </Masthead>
  ),
  pages: [
    ({page}) => (
      <>
        <h3>{page.title}</h3>
        <Cap>{page.caps[0]}</Cap>
        <Panel className="night cut-b" style={{flex: 1}}>
          <ul className="receipts">
            {page.items.map((s, i) => (
              <li key={s}>
                <Icon name={SPENT[i]} />
                <b>{s}</b>
                <i />
                <i />
              </li>
            ))}
          </ul>
          <Noise>{page.noise}</Noise>
          <Say tail="bl" className="think">
            {page.says[0]}
          </Say>
          <Hero shot="sit" />
        </Panel>
        <Cap className="alt">{page.caps[1]}</Cap>
      </>
    ),
    ({page}) => (
      <>
        <h3>{page.title}</h3>
        <Cap>{page.caps[0]}</Cap>
        <Panel className="incoming cut-b" style={{flex: 0.65}}>
          <Sms text={page.items[0]} />
          <Sms text="₹" className="in" />
          <Sms text={page.items[0]} />
          <Noise>{page.noise}</Noise>
        </Panel>
        <Panel className="inside cut-t" style={{flex: 1.35}}>
          <div className="vault">
            <div className="step">
              <Icon name="mail" />
              <b>{page.items[0]}</b>
            </div>
            <span className="arrow" />
            <div className="step lens">
              <Icon name="code" />
              <b>{page.items[1]}</b>
            </div>
            <span className="arrow" />
            <div className="step">
              <Icon name="invoice" />
              <b>{page.items[2]}</b>
            </div>
          </div>
          <Say tail="tl">{page.says[0]}</Say>
        </Panel>
        <Cap className="alt">{page.caps[1]}</Cap>
      </>
    ),
    ({page}) => (
      <>
        <h3>{page.title}</h3>
        <Cap>{page.caps[0]}</Cap>
        <Panel className="yes tall-b" style={{flex: 1}}>
          <div className="txn">
            <Icon name="cup" />
            <span />
            <b>₹</b>
          </div>
          <div className="rubber">{page.items[0]}</div>
          <Noise>{page.noise}</Noise>
        </Panel>
        <Panel className="maybe tall-t" style={{flex: 1.15}}>
          <div className="tray">
            <b>{page.items[1]}</b>
            <span className="slip">
              <Icon name="mail" />
              <i />
              <em>?</em>
            </span>
            <span className="slip">
              <Icon name="mail" />
              <i />
              <em>?</em>
            </span>
          </div>
          <Say tail="bl">{page.says[0]}</Say>
          <Hero shot="shoot" />
        </Panel>
        <Cap className="alt">{page.caps[1]}</Cap>
      </>
    ),
    ({page}) => (
      <>
        <h3>{page.title}</h3>
        <Cap>{page.caps[0]}</Cap>
        <div className="row twins" style={{flex: 1.05}}>
          <Panel className="cut-r one">
            <Say tail="bl">{page.says[0]}</Say>
            <Icon name="code" />
            <b>{page.items[0]}</b>
          </Panel>
          <Panel className="cut-l two">
            <Say tail="br">{page.says[1]}</Say>
            <Icon name="code" />
            <b>{page.items[1]}</b>
          </Panel>
          <span className="equals" aria-hidden="true">
            =
          </span>
        </div>
        <Panel className="gold" style={{flex: 1}}>
          <div className="cases" aria-hidden="true">
            {Array.from({length: 96}, (_, i) => (
              <i key={i} />
            ))}
          </div>
          <strong>{page.items[2]}</strong>
          <Noise>{page.noise}</Noise>
        </Panel>
        <Cap className="alt">{page.caps[1]}</Cap>
      </>
    ),
    ({page}) => (
      <>
        <h3>{page.title}</h3>
        <Cap>{page.caps[0]}</Cap>
        <Panel className="splash cut-b" style={{flex: 1}}>
          <Screen src={screen} alt="The Trace home page" address="app.trace-money.workers.dev" />
        </Panel>
        <ul className="accounts">
          {page.items.slice(0, 6).map((s, i) => (
            <li key={s}>
              <Icon name={ACCOUNTS[i]} />
              {s}
            </li>
          ))}
        </ul>
        <div className="chips">
          <span>{page.items[6]}</span>
          <span>{page.items[7]}</span>
        </div>
        <div className="aside">
          <Hero shot="small" />
          <Say tail="l">{page.says[0]}</Say>
        </div>
      </>
    ),
    ({page, issue}) => (
      <>
        <h3>{page.title}</h3>
        <Panel className="board" style={{flex: 'none'}}>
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
          <Bolt />
          <Hero shot="bye" />
          <Say tail="l">{page.says[0]}</Say>
        </Panel>
        <Cap>{page.caps[0]}</Cap>
        <Endings issue={issue} />
      </>
    ),
  ],
};

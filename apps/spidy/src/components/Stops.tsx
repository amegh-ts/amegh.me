import {email, missions, origin, powers, socials, type Action, type Mission} from '../content';
import {store, useStore} from '../store';
import {Card} from './Card';
import {OriginArt} from './OriginArt';

const Buttons = ({actions, plain = false}: {actions: Action[]; plain?: boolean}) => (
  <div className="acts">{actions.map((a, i) => <a key={a.href} className={i || plain ? 'btn' : 'btn main'} href={a.href}>{a.label}</a>)}</div>
);

const Cover = () => (
  <Card index={0} id="top" label="Cover" cap="Full-stack developer, swinging in" extra="cover">
    <h1><span>Amegh</span> <span>T S</span></h1>
    <p className="lead">I build products from the database to the interface.</p>
    <Buttons actions={[{label: 'See the work', href: '#oppam'}, {label: 'Email me', href: `mailto:${email}`}]} />
    <p className="hint"><span className="mouse">Scroll to swing. Click the city to shoot a web, hold to split it with his bangle. Click the hero for a flip.</span><span className="touch">Swipe to swing. Tap the city to shoot a web, hold to split it with his bangle. Tap the hero for a flip.</span></p>
  </Card>
);

const MissionCard = ({mission: m, index}: {mission: Mission; index: number}) => (
  <Card index={index} id={m.id} label={m.label} cap={m.cap} right={index % 2 === 1}>
    <p className="where">{m.where}</p>
    <h2>{m.title}</h2>
    <p>{m.text}</p>
    <ul className="stack" aria-label="Stack">{m.stack.map(s => <li key={s}>{s}</li>)}</ul>
    <Buttons actions={m.actions} />
  </Card>
);

function Powers() {
  const power = useStore(s => s.power);
  return (
    <Card index={5} id="skills" label="Skills" cap="Powers, fully charged" right>
      <h2>Powers</h2>
      <dl>
        {powers.map(([name, list], i) => (
          <div key={name} className={power === i ? 'hot' : undefined} onPointerEnter={() => store.set({power: i})} onPointerLeave={() => store.set({power: null})}>
            <dt>{name}</dt><dd>{list}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

const Origin = () => (
  <Card index={6} id="experience" label="Experience" cap="Origin story, in order" extra="wide">
    <h2>Origin story</h2>
    <ol>
      {origin.map((o, i) => (
        <li key={o.place}><OriginArt scene={i} /><p className="when">{o.when}</p><h3>{o.place}</h3><p>{o.text}</p></li>
      ))}
    </ol>
  </Card>
);

const Contact = () => (
  <Card index={7} id="contact" label="Contact" cap="End of the avenue" right extra="last">
    <h2>Let's build something</h2>
    <p className="lead">I am open to full-stack roles and interesting projects.</p>
    <div className="acts"><a className="btn main" href={`mailto:${email}`}>{email}</a><button className="btn" type="button" onClick={() => store.set({cover: true})}>Make your comic cover</button></div>
    <Buttons actions={socials} plain />
    <footer>© 2026 Amegh T S, Kozhikode, Kerala, India</footer>
  </Card>
);

export const Stops = () => (
  <main>
    <Cover />
    {missions.map((m, i) => <MissionCard key={m.id} mission={m} index={i + 1} />)}
    <Powers /><Origin /><Contact />
  </main>
);

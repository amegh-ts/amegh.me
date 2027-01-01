/* everything that is read, in the order it scrolls past */
import {outside} from '@/ui/outside';
import cutout from '@/assets/art/hero-cut.webp';
import {cast, extras, gags, maker, special, star, tools, thanksTo, tribute} from '@/content/credits';
import {Auto, Chai, Clapper, Reel, Tower} from './Vignettes';

const Card = ({title, note}: {title: string; note: string}) => (
  <header className="card">
    <p>{note}</p>
    <h2>{title}</h2>
  </header>
);

export function Roll() {
  return (
    <>
      <section className="group left">
        <Reel />
        <div className="text">
          <p className="small">{maker.by}</p>
          <p className="big">{maker.name}</p>
          <p className="small">{maker.from}</p>
        </div>
      </section>

      <Card title="Cast" note="Meet the neighbours" />
      <section className="group right">
        <div className="text">
          <figure className="star">
            <img src={cutout} alt="The masked hero swinging on a thread" draggable={false} />
          </figure>
          <p className="small">{star.role}</p>
          <p className="big">{star.actor}</p>
          <p className="small">{star.note}</p>
        </div>
        <Tower />
      </section>
      <section className="group left">
        <Clapper />
        <dl className="text">
          {Object.entries(cast).map(([id, c]) => (
            <div key={id}>
              <dt>{c.role}</dt>
              <dd>{c.actor}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="group right">
        <div className="text">
          <p className="small">Also appearing</p>
          {extras.map(e => (
            <p className="line" key={e}>
              {e}
            </p>
          ))}
        </div>
        <Auto />
      </section>

      <Card title="Built with" note="Behind the mask" />
      <section className="group left">
        <Chai />
        <dl className="text tools">
          {tools.map(t => (
            <div key={t.name}>
              <dt>{t.name}</dt>
              <dd>{t.job}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="group">
        <div className="text fine">
          <p>{thanksTo.body}</p>
          <p>
            {thanksTo.fonts.map(f => (
              <span key={f}>{f}</span>
            ))}
          </p>
          <p>
            {thanksTo.sounds.text}
            {thanksTo.sounds.links.map(l => (
              <span key={l.href}>
                <a href={l.href} {...outside(l.href)}>
                  {l.name}
                </a>
              </span>
            ))}
          </p>
          <p>
            <a href={thanksTo.weather.href} {...outside(thanksTo.weather.href)}>
              {thanksTo.weather.text}
            </a>
          </p>
        </div>
      </section>

      <Card title="The small print" note="Read by nobody" />
      <section className="group">
        <ul className="text gags">
          {gags.map(g => (
            <li key={g}>{g}</li>
          ))}
        </ul>
      </section>

      <Card title="Special thanks" note="Last, not least" />
      <section className="last">
        <p className="big">{special.who}</p>
        <p className="line">{special.why}</p>
        <p className="tribute">{tribute}</p>
      </section>
    </>
  );
}

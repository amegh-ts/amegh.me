import cutout from '@/assets/art/hero-cut.webp';
import {bugle} from '@/content/bugle';
import {email, socials} from '@/content/contact';
import {origin} from '@/content/experience';
import {oppam} from '@/content/oppam';
import {powers} from '@/content/skills';
import {trace} from '@/content/trace';
import {travalet} from '@/content/travalet';
import {unitide} from '@/content/unitide';

const bare = (href: string) => href.replace(/^https:\/\/(www\.)?|\/$/g, '');

const today = new Date().toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric'});

/* newest job first, his own projects last */
const jobs = origin.slice(0, -1),
  history = [...jobs.reverse(), ...origin.slice(-1)];

/** the résumé as a front page. It prints on one sheet of A4 */
export const Bugle = () => (
  <>
    <div className="tools">
      <a href="/">Back to the city</a>
      <button type="button" onClick={() => print()}>
        Print or save as PDF
      </button>
    </div>
    <main className="paper">
      <header>
        <p className="strip">
          <span>{bugle.edition}</span>
          <span>{today}</span>
          <span>{bugle.price}</span>
        </p>
        <p className="mast">{bugle.title}</p>
      </header>
      <section className="front">
        <div>
          <p className="shout">{bugle.headline}</p>
          <h1>Amegh T S, full-stack developer</h1>
          <p className="deck">{bugle.deck}</p>
          <p className="lead">{bugle.lead}</p>
          <p className="reach">
            <a href={`mailto:${email}`}>{email}</a>
            {socials.map(s => (
              <a key={s.href} href={s.href}>
                {bare(s.href)}
              </a>
            ))}
            <a href="https://amegh.me">amegh.me</a>
          </p>
        </div>
        <figure>
          <img src={cutout} alt="A masked hero in a red and black suit" />
          <figcaption>{bugle.photo}</figcaption>
        </figure>
      </section>
      <div className="columns">
        <section className="work">
          <h2>Selected work</h2>
          {[oppam, trace, travalet, unitide].map(m => (
            <article key={m.id}>
              <h3>{m.title}</h3>
              <p className="by">{m.where}</p>
              <p>{m.text}</p>
              <p className="stack">{m.stack.join(', ')}</p>
              <p className="more">
                {m.actions.map(a => (
                  <a key={a.href} href={a.href}>
                    {bare(a.href)}
                  </a>
                ))}
              </p>
            </article>
          ))}
        </section>
        <div>
          <section>
            <h2>Experience</h2>
            {history.map(o => (
              <article key={o.place}>
                <h3>{o.place}</h3>
                <p className="by">{o.when}</p>
                <p>{o.text}</p>
              </article>
            ))}
          </section>
          <section>
            <h2>Powers</h2>
            <dl>
              {powers.map(([name, what]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{what}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>
      <footer>
        An unofficial fan tribute, not connected to Marvel or Sony. The facts about the developer are real.
      </footer>
    </main>
  </>
);

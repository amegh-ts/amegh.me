import {useEffect, useState} from 'react';
import {outside} from '@/ui/outside';
import cutout from '@/assets/art/hero-cut.webp';
import {bugle} from '@/content/bugle';
import {email, socials} from '@/content/contact';
import {loadActivity, profile, type Item} from '@/content/github';
import {origin} from '@/content/experience';
import {oppam} from '@/content/oppam';
import {powers} from '@/content/skills';
import {trace} from '@/content/trace';
import {travalet} from '@/content/travalet';
import {unitide} from '@/content/unitide';
import {loadWeather, skyWords, type Sky, type Weather} from '@/content/weather';

const bare = (href: string) => href.replace(/^https:\/\/(www\.)?|\/$/g, '');

const today = new Date().toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric'});

/* newest job first, his own projects last */
const jobs = origin.slice(0, -1),
  history = [...jobs.reverse(), ...origin.slice(-1)];

/* the little picture in the weather corner: sun, moon, cloud, or cloud with something falling */
const SkyMark = ({sky}: {sky: Sky}) => {
  const wet = sky === 'rain' || sky === 'heavyRain' || sky === 'storm';
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      {sky === 'clearDay' || sky === 'hot' ? (
        <>
          <circle cx="16" cy="16" r="6.5" />
          <path d="M16 2v5M16 25v5M2 16h5M25 16h5M6 6l3.500 3.500M22.500 22.500L26 26M26 6l-3.500 3.500M9.500 22.500L6 26" />
        </>
      ) : sky === 'clearNight' ? (
        <path d="M20 4a12 12 0 1 0 8 18A10 10 0 0 1 20 4z" />
      ) : (
        <>
          <path d="M8 20a5.500 5.500 0 0 1 1-10.900A8 8 0 0 1 24 10a5 5 0 0 1-1 10z" />
          {wet && <path d="M10 23l-2 6M17 23l-2 6M24 23l-2 6" />}
          {sky === 'mist' && <path d="M4 25h22M9 29h20" />}
        </>
      )}
    </svg>
  );
};

/** the weather ear beside the paper's name; nothing at all until it is known */
function useWeather() {
  const [weather, setWeather] = useState<Weather | null>(null);
  useEffect(() => void loadWeather().then(setWeather), []);
  return weather;
}

/** recent public work; no box at all without it, and none on paper */
const StopPress = () => {
  const [items, setItems] = useState<Item[]>([]);
  useEffect(() => void loadActivity().then(setItems), []);
  if (!items.length) return null;
  return (
    <section className="press">
      <h2>Stop press</h2>
      <p className="by">Recent public activity on GitHub</p>
      <ul>
        {items.map(({repo, verb, when}) => (
          <li key={`${repo} ${verb}`}>
            {verb[0].toUpperCase() + verb.slice(1)} {repo}, {when}
          </li>
        ))}
      </ul>
      <p className="more">
        <a href={profile} {...outside(profile)}>
          {bare(profile)}
        </a>
      </p>
    </section>
  );
};

/** the résumé as a front page. It prints on one sheet of A4 */
export const Bugle = () => {
  const weather = useWeather();
  return (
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
          <div className={weather ? 'mast eared' : 'mast'}>
            <p>{bugle.title}</p>
            {weather && (
              <aside className="ear" aria-label="Weather in Kozhikode">
                <b>Kozhikode</b>
                <span>
                  <SkyMark sky={weather.sky} />
                  {weather.degrees}°
                </span>
                <i>{skyWords[weather.sky]}</i>
                <a href="https://open-meteo.com/" {...outside('https://open-meteo.com/')}>
                  Open-Meteo.com
                </a>
              </aside>
            )}
          </div>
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
                <a key={s.href} href={s.href} {...outside(s.href)}>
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
                    <a key={a.href} href={a.href} {...outside(a.href)}>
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
            <StopPress />
          </div>
        </div>
        <footer>
          An unofficial fan tribute, not connected to Marvel or Sony. The facts about the developer are real.
        </footer>
      </main>
    </>
  );
};

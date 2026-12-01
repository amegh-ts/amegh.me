import { Nav } from "../components/Nav";
import { Footer } from "../components/Footer";
import { SkipLink } from "../components/SkipLink";

const route = "/";

export default function Home() {
  return (
    <div className="home">
        <SkipLink to="#work" label="Skip to work" />

        <header className="hero" id="top">
          <Nav route={route} />
          <h1 id="word" aria-label="I build products end-to-end, from database to interface."><span className="ln" aria-hidden="true">I build products</span> <span className="ln" aria-hidden="true">end-to-end,</span> <span className="ln" aria-hidden="true">from database</span> <span className="ln" aria-hidden="true">to interface.</span></h1>
          <div className="g">
            <div className="about">
              <img className="me" src="/amegh-ts-144.webp" srcSet="/amegh-ts-144.webp 144w, /amegh-ts.webp 600w" sizes="72px" alt="Amegh T S, full-stack developer in Kerala" width="600" height="600" decoding="async" />
              <h2 className="col-h">About</h2>
              <p>Hi, I'm Amegh. I write the database, the API and the screen, mostly for products where people book and pay. <a className="u" href="/about">More about Amegh</a></p>
            </div>
            <div className="c">
              <h2 className="col-h">Connect</h2>
              <ul>
                <li><a className="u" href="mailto:hey@amegh.me">Email</a></li>
                <li><a className="u" href="https://www.linkedin.com/in/amegh-ts/" target="_blank" rel="noopener">LinkedIn</a></li>
                <li><a className="u" href="https://github.com/amegh-ts" target="_blank" rel="noopener">GitHub</a></li>
              </ul>
            </div>
            <div className="c">
              <h2 className="col-h">Based</h2>
              <ul><li>Kozhikode, Kerala</li></ul>
            </div>
            <div className="c">
              <h2 className="col-h">Companies</h2>
              <ul><li>Oppam</li><li>Club Travalet</li><li>Webeaz</li><li>Futura Labs</li></ul>
            </div>
          </div>
        </header>

        <main>
          <section id="work" aria-labelledby="work-title">
            <div className="work-head"><h2 className="sec" id="work-title">Selected work</h2><p><a className="u" href="/work">See all four case studies</a></p></div>

            <article className="proj g">
              <h3>Oppam</h3>
              <div className="meta"><b>At work</b>Software Developer<br />Dec 2025 to now</div>
              <p className="desc">Counselling sessions, booked and paid for online.</p>
              <div className="more">
                <p>I built the money side: two payment gateways, a wallet and pricing that changes by country, plus admin tools for the team.</p>
                <div className="acts"><a className="u" href="/work/oppam">Read the Oppam case study</a></div>
              </div>
            </article>

            <article className="proj alt g">
              <h3>Club Travalet</h3>
              <div className="meta"><b>At work</b>Web Developer, then Software Developer<br />Jun 2024 to Dec 2025</div>
              <p className="desc">A travel portal for packages, memberships and holidays.</p>
              <div className="more">
                <p>I built its Next.js frontend and made it findable on Google, and was promoted within six months.</p>
                <div className="acts"><a className="u" href="/work/club-travalet">Read the Club Travalet case study</a></div>
              </div>
            </article>

            <article className="proj g">
              <h3>Finance App</h3>
              <div className="meta"><b>Personal project</b>Web, PWA and Android</div>
              <p className="desc">An expense tracker that fills itself in from bank SMS.</p>
              <div className="more">
                <p>A phone app, an n8n workflow and a review inbox for anything it can't match, so nothing gets guessed.</p>
                <div className="acts"><a className="u" href="/work/finance-app">Read the Finance App case study</a></div>
              </div>
            </article>

            <article className="proj alt g">
              <h3>UniTide</h3>
              <div className="meta"><b>Personal project</b>Live demo</div>
              <p className="desc">One workspace for a team's projects, tasks and chat.</p>
              <div className="more">
                <p>Built with Next.js 16 and MongoDB, with roles, a calendar and timesheet reports.</p>
                <div className="acts"><a className="u" href="/work/unitide">Read the UniTide case study</a></div>
              </div>
            </article>
          </section>

          <section id="experience" className="sec-pad g" aria-labelledby="exp-title">
            <h2 className="sec" id="exp-title">Experience</h2>
            <div className="lead">
              <p>Since 2023 I've worked at four places, from an internship to my current role at Oppam. Most of it is Next.js and Node.js, on PostgreSQL or MongoDB.</p>
              <div className="acts"><a className="u" href="/about#experience">See my full experience</a></div>
            </div>
            <div className="side">
              <b>Now</b>Software Developer at Oppam, Kozhikode
            </div>
          </section>

          <section id="contact" className="contact g" aria-labelledby="contact-title">
            <h2 className="sec" id="contact-title">Have a product that needs building?</h2>
            <p>I'm open to full-stack roles and interesting projects.</p>
            <a className="mail" href="mailto:hey@amegh.me">hey@amegh.me</a>
            <div className="more">
              <a className="u" href="https://www.linkedin.com/in/amegh-ts/" target="_blank" rel="noopener">Message me on LinkedIn</a>
              <a className="u" href="https://github.com/amegh-ts" target="_blank" rel="noopener">See my GitHub</a>
            </div>
          </section>
        </main>

        <Footer route={route} />
    </div>
  );
}

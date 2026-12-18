import { Nav } from "../components/Nav";
import { Footer } from "../components/Footer";
import { SkipLink } from "../components/SkipLink";

const route = "/";

const work: { key: string; name: string; href: string; what: string; when: string }[] = [
  { key: "oppam", name: "Oppam", href: "/work/oppam", what: "Online counselling platform", when: "Software Developer, Dec 2025 to now" },
  { key: "travalet", name: "Club Travalet", href: "/work/club-travalet", what: "Travel booking portal", when: "Web, then Software Developer, Jun 2024 to Dec 2025" },
  { key: "trace", name: "Trace", href: "/work/trace", what: "Personal finance app", when: "Personal project" },
  { key: "unitide", name: "UniTide", href: "/work/unitide", what: "Team workspace", when: "Personal project" },
];

export default function Home() {
  return (
    <div className="home">
      <SkipLink to="#work" label="Skip to work" />
      <div className="kasavu" aria-hidden="true"></div>

      <header className="hero" id="top">
        <Nav route={route} />
        <h1 aria-label="I build products end-to-end, from database to interface.">
          <span className="mask" aria-hidden="true"><span className="ln">I build products</span></span>
          <span className="mask" aria-hidden="true"><span className="ln">end-to-end,</span></span>
          <span className="mask" aria-hidden="true"><span className="ln">from database</span></span>
          <span className="mask" aria-hidden="true"><span className="ln">to interface.</span></span>
        </h1>
        <div className="g hero-meta">
          <div className="intro">
            <img className="me" src="/amegh-ts-144.webp" srcSet="/amegh-ts-144.webp 144w, /amegh-ts.webp 600w" sizes="72px" alt="Amegh T S, full-stack developer in Kerala" width="72" height="72" decoding="async" />
            <p>Hi, I'm Amegh. I write the database, the API and the screen, mostly for products where people book and pay.</p>
          </div>
          <div>
            <h2>Based</h2>
            <ul><li>Kozhikode, Kerala</li><li>India</li></ul>
          </div>
          <div>
            <h2>Connect</h2>
            <ul>
              <li><a className="u" href="mailto:hey@amegh.me">Email</a></li>
              <li><a className="u" href="https://www.linkedin.com/in/amegh-ts/" target="_blank" rel="noopener">LinkedIn</a></li>
              <li><a className="u" href="https://github.com/amegh-ts" target="_blank" rel="noopener">GitHub</a></li>
            </ul>
          </div>
          <div>
            <h2>Companies</h2>
            <ul><li>Oppam</li><li>Club Travalet</li><li>Webeaz</li><li>Futura Labs</li></ul>
          </div>
        </div>
      </header>

      <main>
        <section className="how" aria-labelledby="how-title">
          <div className="g">
            <h2 id="how-title" className="how-label">How I work</h2>
            <p className="statement" id="statement">I own a feature from the stored row to the pressed button: schema, API, screen and the tests that guard them.</p>
            <div className="lede"><p>I'm a full-stack developer in Kozhikode, Kerala, and I work as a Software Developer at Oppam. Most of my work so far is booking, payment and admin software, built with Next.js and Node.js on PostgreSQL or MongoDB.</p><p>Outside work I build my own products: Trace, a finance app that reads bank messages on the phone, and UniTide, a workspace for team projects and tasks.</p></div>
          </div>
          <div className="g habits">
            <div><h3>Money, time and data first</h3><p>Payments, bookings and reminders are where a small bug costs a real person, so those get the most care and the most tests.</p></div>
            <div><h3>Built to be found</h3><p>Pages are rendered on the server, with metadata, schema and sitemaps from the start. This site follows the same rules.</p></div>
            <div><h3>Automate the boring part</h3><p>Anything a program can enter, it should. Anything it can't match goes to a person to check.</p></div>
          </div>
        </section>

        <section className="work" id="work" aria-labelledby="work-title">
          <div className="g work-head">
            <h2 id="work-title">Selected work</h2>
          </div>
          <ul className="index">
            {work.map((w) => (
              <li key={w.key}>
                <a className="item" href={w.href} data-pv={w.key}>
                  <h3 className="title" style={{ viewTransitionName: `t-${w.key}` } as React.CSSProperties}>{w.name}</h3>
                  <span className="meta"><b>{w.what}</b>{w.when}</span>
                </a>
              </li>
            ))}
          </ul>

          <div className="pv-layer" aria-hidden="true">
            <div className="pv" data-for="oppam"><img src="/work/oppam.webp" alt="Oppam home page" width="840" height="455" loading="lazy" decoding="async" /></div>
            <div className="pv" data-for="travalet"><img src="/work/travalet.webp" alt="Club Travalet home page" width="840" height="467" loading="lazy" decoding="async" /></div>
            <div className="pv" data-for="trace"><img src="/work/trace.webp" alt="Trace landing page" width="840" height="513" loading="lazy" decoding="async" /></div>
          </div>
        </section>

        <section className="home-exp g" id="experience" aria-labelledby="exp-title">
          <div className="exp-side">
            <h2 id="exp-title">Four places since 2023</h2>
            <p>From an internship to a product team, mostly Next.js and Node.js.</p>
            <p><a className="u" href="/about#experience">Full experience</a></p>
          </div>
          <div className="exp-list">
            <div className="exp-line" aria-hidden="true"></div>
            <div className="xp"><span className="when">Dec 2025 to now</span><div><h3>Software Developer, Oppam</h3><p>Payments, pricing and admin tools for a counselling platform.</p></div></div>
            <div className="xp"><span className="when">Jun 2024 to Dec 2025</span><div><h3>Club Travalet</h3><p>Web Developer, then Software Developer. Frontend and SEO for a travel portal.</p></div></div>
            <div className="xp"><span className="when">Mar to Jun 2024</span><div><h3>Webeaz Technologies</h3><p>Software Engineer on MERN stack features.</p></div></div>
            <div className="xp"><span className="when">Jul 2023 to Mar 2024</span><div><h3>Futura Labs</h3><p>Full Stack Developer Intern, building MERN apps.</p></div></div>
          </div>
        </section>

        <section className="home-skills g" aria-labelledby="skills-title">
          <h2 id="skills-title">What I work with</h2>
          <div className="skills">
            <div><h3>Frontend</h3><ul><li>Next.js</li><li>React</li><li>TypeScript</li><li>Tailwind CSS</li></ul></div>
            <div><h3>Backend</h3><ul><li>Node.js</li><li>Express</li><li>REST APIs</li><li>Stripe, Razorpay</li></ul></div>
            <div><h3>Data and cloud</h3><ul><li>PostgreSQL</li><li>MongoDB</li><li>Redis</li><li>AWS, Cloudflare</li></ul></div>
            <div><h3>Quality</h3><ul><li>Vitest</li><li>Playwright</li><li>Role-based access</li><li>SEO</li></ul></div>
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

import { Nav } from "../components/Nav";
import { Crumbs } from "../components/Crumbs";
import { Footer } from "../components/Footer";
import { SkipLink } from "../components/SkipLink";

const route = "/about";

export default function About() {
  return (
    <>
      <SkipLink />

      <header className="hero" id="top">
        <Nav route={route} />
        <Crumbs route={route} />
        <h1>About Amegh</h1>
        <div className="g">
          <div className="about pic">
            <img className="me" src="/amegh-ts-144.webp" srcSet="/amegh-ts-144.webp 144w, /amegh-ts.webp 600w" sizes="72px" alt="Amegh T S, full-stack developer in Kerala" width="600" height="600" decoding="async" />
            <h2 className="col-h">Hi</h2>
            <p>I'm Amegh, full name Amegh T S. I'm a full-stack developer, and I live and work in Kozhikode, Kerala.</p>
          </div>
          <div className="c">
            <h2 className="col-h">Role</h2>
            <ul><li>Software Developer</li><li>Oppam</li></ul>
          </div>
          <div className="c">
            <h2 className="col-h">Based</h2>
            <ul><li>Kozhikode, Kerala</li><li>India</li></ul>
          </div>
          <div className="c">
            <h2 className="col-h">Studied</h2>
            <ul><li>BSc Computer Science</li><li>University of Calicut</li></ul>
          </div>
        </div>
      </header>

      <main id="content">
        <section className="blk g" aria-labelledby="short">
          <h2 className="sec" id="short">The short version</h2>
          <div className="meta"><b>Full-stack</b>Database to interface</div>
          <div className="body">
            <p>Full-stack, for me, means owning a feature from the table it's stored in to the button someone presses: the schema, the API, the screen and the tests that keep it working.</p>
            <p>Most of what I've built so far are products where people book something and pay for it: counselling sessions at Oppam, tour packages and holidays at Club Travalet. That work has made me careful about three things that are easy to get wrong: money, time and data.</p>
            <p>Day to day I work in Next.js and Node.js, with PostgreSQL or MongoDB underneath.</p>
          </div>
        </section>

        <section className="blk g alt" aria-labelledby="now">
          <h2 className="sec" id="now">What I do now</h2>
          <div className="meta"><b>Since Dec 2025</b>Oppam, Kozhikode</div>
          <div className="body">
            <p>I'm a Software Developer at <a className="u" href="https://oppam.com" target="_blank" rel="noopener">Oppam</a>, an online counselling platform. Clients use it to find a counsellor, book a session and pay; the Oppam team runs everything else from an internal admin panel.</p>
            <p>I work on both sides of that. On the client side, payments and pricing. On the team side, HR tools, permissions and the admin screens. Across the platform, I led an audit of how dates and times are handled, and I write end-to-end tests for the flows that matter most.</p>
            <div className="acts"><a className="u" href="/work/oppam">Read the Oppam case study</a></div>
          </div>
        </section>

        <section className="blk g" aria-labelledby="how">
          <h2 className="sec" id="how">How I work</h2>
          <div className="meta"><b>Habits</b>Learned on real products</div>
          <div className="body">
            <ul>
              <li><b>Money, time and data first.</b> Payments, bookings and reminders are where a small bug costs a real person. At Oppam that meant a platform-wide timezone audit, and Vitest and Playwright tests around critical flows.</li>
              <li><b>Built to be found.</b> At <a className="u" href="/work/club-travalet">Club Travalet</a> I set up server-side rendering, metadata, schema markup and sitemaps for the portal. This site follows the same rules.</li>
              <li><b>Automate the boring part, review the rest.</b> Trace, my finance app, books bank SMS on its own, but anything it can't match goes to a review inbox instead of being guessed.</li>
              <li><b>Learn by shipping.</b> I learned Flutter while building the Android app for my own expense tracker.</li>
            </ul>
          </div>
        </section>

        <section id="experience" className="blk g alt" aria-labelledby="exp-title">
          <h2 className="sec" id="exp-title">Experience</h2>
          <div className="xp"><span className="when">Dec 2025 to now</span><div className="what"><h3>Software Developer, Oppam</h3><p>Payments and pricing, HR modules, role-based permissions, a timezone audit and end-to-end tests on an online counselling platform. Kozhikode.</p></div></div>
          <div className="xp"><span className="when">Jun 2024 to Dec 2025</span><div className="what"><h3>Web Developer, then Software Developer, Club Travalet</h3><p>Joined to build responsive pages in Next.js and Tailwind CSS. Promoted within six months, then owned the travel portal's frontend and its SEO. Aluva.</p></div></div>
          <div className="xp"><span className="when">Mar 2024 to Jun 2024</span><div className="what"><h3>Software Engineer, Webeaz Technologies</h3><p>MERN stack features: React frontends, REST APIs and state management.</p></div></div>
          <div className="xp"><span className="when">Jul 2023 to Mar 2024</span><div className="what"><h3>Full Stack Developer Intern, Futura Labs</h3><p>My first full-stack work: MERN apps, including Jobio, a job portal.</p></div></div>
          <div className="xp"><span className="when">2020 to 2023</span><div className="what"><h3>BSc Computer Science, University of Calicut</h3><p>Three-year degree, finished in 2023, the same year I started at Futura Labs.</p></div></div>
        </section>

        <section className="blk g" aria-labelledby="side">
          <h2 className="sec" id="side">Built on my own time</h2>
          <div className="meta"><b>Personal</b>Outside work</div>
          <div className="body">
            <ul>
              <li><a className="u" href="/work/trace">Trace</a>: my own personal finance app for India. A Flutter and Kotlin Android app reads bank SMS on my phone and a parser there turns them into transactions.</li>
              <li><a className="u" href="/work/unitide">UniTide</a>: a team workspace for projects, tasks, chat and timesheets, with a public demo.</li>
              <li>amegh.me: this site. Static HTML built with Vite and served from Cloudflare Workers.</li>
            </ul>
          </div>
        </section>

        <section className="blk g alt" aria-labelledby="skills-title">
          <h2 className="sec" id="skills-title">What I work with</h2>
          <div className="skills">
            <div><h3>Frontend</h3><ul><li>Next.js</li><li>React</li><li>TypeScript</li><li>Tailwind CSS</li><li>TanStack Query</li><li>React Hook Form, Zod</li></ul></div>
            <div><h3>Backend</h3><ul><li>Node.js</li><li>Express</li><li>REST APIs</li><li>Socket.IO</li><li>Stripe, Razorpay</li><li>n8n workflows</li></ul></div>
            <div><h3>Data and cloud</h3><ul><li>PostgreSQL</li><li>MongoDB</li><li>Redis</li><li>AWS S3, SES</li><li>Vercel</li><li>Docker</li></ul></div>
            <div><h3>Quality</h3><ul><li>Vitest</li><li>Playwright</li><li>Role-based access</li><li>Timezone-safe dates</li><li>SEO</li><li>Git, GitHub</li></ul></div>
          </div>
        </section>

        <section className="blk g" aria-labelledby="name">
          <h2 className="sec" id="name">Amegh or Amegh T S?</h2>
          <div className="meta"><b>Same person</b>Names and handles</div>
          <div className="body">
            <p>Both. Amegh is the name I go by; Amegh T S is my full name. Online I'm usually <b>ameghts</b> or <b>amegh-ts</b>.</p>
            <ul>
              <li>LinkedIn: <a className="u" href="https://www.linkedin.com/in/amegh-ts/" target="_blank" rel="noopener me">amegh-ts</a></li>
              <li>GitHub: <a className="u" href="https://github.com/amegh-ts" target="_blank" rel="noopener me">amegh-ts</a></li>
              <li>X: <a className="u" href="https://x.com/amegh_t" target="_blank" rel="noopener me">@amegh_t</a></li>
              <li>Peerlist, Dev.to and Hashnode: <a className="u" href="https://peerlist.io/ameghts" target="_blank" rel="noopener me">ameghts</a>, <a className="u" href="https://dev.to/ameghts" target="_blank" rel="noopener me">ameghts</a>, <a className="u" href="https://hashnode.com/@ameghts" target="_blank" rel="noopener me">@ameghts</a></li>
              <li>Instagram: <a className="u" href="https://www.instagram.com/_._amegh/" target="_blank" rel="noopener me">_._amegh</a></li>
            </ul>
          </div>
        </section>

        <section id="contact" className="contact g" aria-labelledby="close-title">
          <h2 className="sec" id="close-title">Want to work together?</h2>
          <p>I'm open to full-stack roles and interesting projects.</p>
          <a className="big" href="mailto:hey@amegh.me">hey@amegh.me</a>
          <div className="more">
            <a className="u" href="/work">See my work</a>
            <a className="u" href="/">Back to home</a>
          </div>
        </section>
      </main>

      <Footer route={route} />
    </>
  );
}

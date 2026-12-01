import { Nav } from "../../components/Nav";
import { Crumbs } from "../../components/Crumbs";
import { Footer } from "../../components/Footer";
import { SkipLink } from "../../components/SkipLink";

const route = "/work/oppam";

export default function Oppam() {
  return (
    <>
      <SkipLink />

      <header className="hero" id="top">
        <Nav route={route} />
        <Crumbs route={route} />
        <h1>Oppam</h1>
        <div className="g">
          <div className="about">
            <h2 className="col-h">Overview</h2>
            <p>Payments, pricing and internal tools for an online counselling platform, and the tests that keep them honest.</p>
          </div>
          <div className="c">
            <h2 className="col-h">Role</h2>
            <ul><li>Software Developer</li></ul>
          </div>
          <div className="c">
            <h2 className="col-h">When</h2>
            <ul><li>Dec 2025 to now</li></ul>
          </div>
          <div className="c">
            <h2 className="col-h">Written by</h2>
            <ul><li><a className="u" href="/about" rel="author">Amegh</a></li><li>Updated 24 Nov 2026</li></ul>
          </div>
        </div>
      </header>

      <main id="content">
        <section className="blk g" aria-labelledby="s0">
          <h2 className="sec" id="s0">The product</h2>
          <div className="meta"><b>Context</b>Two sides of one platform</div>
          <div className="body">
            <p><a className="u" href="https://oppam.com" target="_blank" rel="noopener">Oppam</a> is an online counselling platform. Clients find a counsellor, book a session and pay online. Behind that, the Oppam team runs the business from an internal admin panel.</p>
            <p>I joined as a Software Developer in December 2025 and work across the stack: PostgreSQL models with Sequelize, Express APIs on Node.js, and the Next.js screens on top.</p>
          </div>
        </section>

        <section className="blk g alt" aria-labelledby="s1">
          <h2 className="sec" id="s1">Payments and pricing</h2>
          <div className="meta"><b>Billing</b>Stripe, Razorpay, wallet</div>
          <div className="body">
            <p>A booking isn't done until it's paid for, so this is where mistakes cost the most. I built the payment and pricing systems end to end:</p>
            <ul>
              <li><b>Two gateways.</b> Stripe and Razorpay, behind one payment flow.</li>
              <li><b>A wallet</b> on the platform.</li>
              <li><b>Coupons</b> for discounts.</li>
              <li><b>Country-specific pricing.</b></li>
              <li><b>Invoicing.</b></li>
            </ul>
          </div>
        </section>

        <section className="blk g" aria-labelledby="s2">
          <h2 className="sec" id="s2">Admin and HR tools</h2>
          <div className="meta"><b>Internal</b>For the Oppam team</div>
          <div className="body">
            <p>The admin panel is where the team works every day, so it gets the same care as the client side.</p>
            <ul>
              <li><b>HR modules</b> for employee onboarding, payroll, leave and holidays.</li>
              <li><b>Role-based permissions</b> across the admin panel, so each person sees and changes only what their role allows.</li>
              <li><b>A redesign</b> of key admin screens.</li>
            </ul>
          </div>
        </section>

        <section className="blk g alt" aria-labelledby="s3">
          <h2 className="sec" id="s3">The timezone audit</h2>
          <div className="meta"><b>Reliability</b>Platform-wide</div>
          <div className="body">
            <p>Bookings and reminders only work if every part of the system agrees on what time it is. I led a platform-wide audit of how dates and times are handled, and fixed the booking and reminder bugs it turned up.</p>
            <p className="note">A longer write-up of this audit is planned for the blog.</p>
          </div>
        </section>

        <section className="blk g" aria-labelledby="s4">
          <h2 className="sec" id="s4">Testing</h2>
          <div className="meta"><b>Quality</b>Critical flows</div>
          <div className="body">
            <p>Payment and booking changes are risky to ship by eye. I wrote Vitest tests and Playwright end-to-end tests for the critical flows, so they're checked automatically instead of by hand.</p>
          </div>
        </section>

        <section className="blk g alt" aria-labelledby="stack">
          <h2 className="sec" id="stack">Built with</h2>
          <div className="meta"><b>Stack</b>Tools and services</div>
          <div className="body">
            <table className="stack-t">
              <tr><th scope="row">Frontend</th><td>Next.js, React Query, Tailwind CSS</td></tr>
              <tr><th scope="row">Backend</th><td>Node.js, Express, Socket.IO</td></tr>
              <tr><th scope="row">Data</th><td>PostgreSQL, Sequelize</td></tr>
              <tr><th scope="row">Cloud</th><td>AWS S3, SES and Scheduler</td></tr>
              <tr><th scope="row">Payments</th><td>Stripe, Razorpay</td></tr>
              <tr><th scope="row">Testing</th><td>Vitest, Playwright</td></tr>
            </table>
            <div className="acts"><a className="u" href="https://oppam.com" target="_blank" rel="noopener">Visit oppam.com</a></div>
          </div>
        </section>

        <section id="contact" className="contact g" aria-labelledby="close-title">
          <h2 className="sec" id="close-title">Read next</h2>
          <p>Before Oppam, I built a travel portal.</p>
          <a className="big" href="/work/club-travalet">Club Travalet</a>
          <div className="more">
            <a className="u" href="/work/finance-app">Finance App case study</a>
            <a className="u" href="/work/unitide">UniTide case study</a>
            <a className="u" href="/work">All work</a>
            <a className="u" href="/about">About Amegh</a>
            <a className="u" href="mailto:hey@amegh.me">Email hey@amegh.me</a>
          </div>
        </section>
      </main>

      <Footer route={route} />
    </>
  );
}

import { Nav } from "../components/Nav";
import { Crumbs } from "../components/Crumbs";
import { Footer } from "../components/Footer";
import { SkipLink } from "../components/SkipLink";

const route = "/work";

export default function Work() {
  return (
    <>
      <SkipLink />

      <header className="hero" id="top">
        <Nav route={route} />
        <Crumbs route={route} />
        <h1>Work</h1>
        <div className="g">
          <div className="about">
            <h2 className="col-h">Overview</h2>
            <p>Four case studies: two from jobs, two from my own time. Each one covers what the product does, the parts I built and what I took from it.</p>
          </div>
          <div className="c">
            <h2 className="col-h">At work</h2>
            <ul><li>Oppam</li><li>Club Travalet</li></ul>
          </div>
          <div className="c">
            <h2 className="col-h">Personal</h2>
            <ul><li>Finance App</li><li>UniTide</li></ul>
          </div>
          <div className="c">
            <h2 className="col-h">Written by</h2>
            <ul><li><a className="u" href="/about" rel="author">Amegh</a></li></ul>
          </div>
        </div>
      </header>

      <main id="content">
        <section className="blk g" aria-labelledby="w0">
          <h2 className="sec" id="w0">Oppam</h2>
          <div className="meta"><b>At work, Dec 2025 to now</b>Online counselling platform</div>
          <div className="body">
            <p>The most money-sensitive work I've done. Stripe and Razorpay sit behind a wallet, coupons and country-specific prices, and every booking and reminder depends on times being right.</p>
            <p className="note">Next.js, Node.js, Express, PostgreSQL, Sequelize, AWS</p>
            <div className="acts"><a className="u" href="/work/oppam">Read the Oppam case study</a></div>
          </div>
        </section>

        <section className="blk g alt" aria-labelledby="w1">
          <h2 className="sec" id="w1">Club Travalet</h2>
          <div className="meta"><b>At work, Jun 2024 to Dec 2025</b>Travel booking portal</div>
          <div className="body">
            <p>Where I learned to build for search engines as well as people. A package page only sells if Google can read it, so server rendering, metadata, schema and sitemaps were part of the frontend from the start.</p>
            <p className="note">Next.js, Tailwind CSS, server-side rendering</p>
            <div className="acts"><a className="u" href="/work/club-travalet">Read the Club Travalet case study</a></div>
          </div>
        </section>

        <section className="blk g" aria-labelledby="w2">
          <h2 className="sec" id="w2">Finance App</h2>
          <div className="meta"><b>Personal project</b>Web, PWA and Android</div>
          <div className="body">
            <p>A lesson in automation that knows when to stop. Bank messages flow from my phone through n8n to the server, which only creates a transaction when it's sure, and deduplicates the same SMS arriving twice.</p>
            <p className="note">Next.js 15, MongoDB, Redis, Socket.IO, n8n, Flutter, Kotlin</p>
            <div className="acts"><a className="u" href="/work/finance-app">Read the Finance App case study</a></div>
          </div>
        </section>

        <section className="blk g alt" aria-labelledby="w3">
          <h2 className="sec" id="w3">UniTide</h2>
          <div className="meta"><b>Personal project</b>Team workspace, live demo</div>
          <div className="body">
            <p>A full product surface in one codebase: projects, tasks, teams, chat, a calendar, notifications and timesheet reports, with admin and user roles throughout.</p>
            <p className="note">Next.js 16, TanStack Query, MongoDB, Mongoose</p>
            <div className="acts"><a className="u" href="/work/unitide">Read the UniTide case study</a></div>
          </div>
        </section>

        <section id="contact" className="contact g" aria-labelledby="close-title">
          <h2 className="sec" id="close-title">Want something like this built?</h2>
          <p>I'm open to full-stack roles and interesting projects.</p>
          <a className="big" href="mailto:hey@amegh.me">hey@amegh.me</a>
          <div className="more">
            <a className="u" href="/about">About Amegh</a>
            <a className="u" href="/">Back to home</a>
          </div>
        </section>
      </main>

      <Footer route={route} />
    </>
  );
}

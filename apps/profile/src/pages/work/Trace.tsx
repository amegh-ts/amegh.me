import { Nav } from "../../components/Nav";
import { Crumbs } from "../../components/Crumbs";
import { Footer } from "../../components/Footer";
import { SkipLink } from "../../components/SkipLink";

const route = "/work/trace";

export default function Trace() {
  return (
    <>
      <SkipLink />

      <header className="hero" id="top">
        <Nav route={route} />
        <Crumbs route={route} />
        <h1 style={{ viewTransitionName: "t-trace" } as React.CSSProperties}>Trace</h1>
        <div className="g">
          <div className="about">
            <h2 className="col-h">Overview</h2>
            <p>A personal finance app for India that reads bank SMS on the phone, so payments log themselves.</p>
          </div>
          <div className="c">
            <h2 className="col-h">Type</h2>
            <ul><li>Personal project</li></ul>
          </div>
          <div className="c">
            <h2 className="col-h">Where</h2>
            <ul><li>Web and Android</li></ul>
          </div>
          <div className="c">
            <h2 className="col-h">Written by</h2>
            <ul><li><a className="u" href="/about" rel="author">Amegh</a></li><li>Updated 18 Dec 2026</li></ul>
          </div>
        </div>
      </header>

      <main id="content">
        <section className="blk g" aria-labelledby="s0">
          <h2 className="sec" id="s0">The product</h2>
          <div className="meta"><b>Context</b>Every rupee leaves a trace</div>
          <div className="body">
            <p><a className="u" href="https://app.trace-money.workers.dev" target="_blank" rel="noopener">Trace</a> tracks accounts, transactions and budgets on the web and on Android. It is free to use in India, with no ads and no bank logins.</p>
            <p>It is a faster, leaner rebuild of my earlier expense tracker, started in November 2026. Most expense apps fail because people stop typing entries in, so Trace is built around not typing them at all.</p>
          </div>
        </section>

        <section className="blk g" aria-labelledby="s1">
          <h2 className="sec" id="s1">Capture from bank SMS</h2>
          <div className="meta"><b>Android</b>On the phone</div>
          <div className="body">
            <p>The Android app captures bank SMS and bank-app notifications. A parser on the phone turns each message into a transaction, and the text of the message never leaves the phone.</p>
            <ul>
              <li><b>Confident payments</b> are created by themselves.</li>
              <li><b>Everything else</b> waits in a Review inbox, with the original message shown on the phone, so nothing is guessed.</li>
              <li><b>One set of rules, written twice.</b> The parser exists in TypeScript and in Kotlin, and both are checked against more than 2,800 golden cases so they give the same answer.</li>
            </ul>
          </div>
        </section>

        <section className="blk g" aria-labelledby="s2">
          <h2 className="sec" id="s2">What it does</h2>
          <div className="meta"><b>Features</b>Web and Android</div>
          <div className="body">
            <ul>
              <li>Accounts of six kinds: bank, cash, wallet, savings, investment and credit card.</li>
              <li>Transactions with categories, and budgets for each month.</li>
              <li>An overview that says what is left to spend today.</li>
              <li>Bills and recurring payments.</li>
              <li>In-app updates on Android, and an admin area on the web.</li>
            </ul>
          </div>
        </section>

        <section className="blk g" aria-labelledby="stack">
          <h2 className="sec" id="stack">Built with</h2>
          <div className="meta"><b>Stack</b>Tools and services</div>
          <div className="body">
            <table className="stack-t">
              <tr><th scope="row">API</th><td>Hono on Cloudflare Workers, D1, Drizzle ORM, Better Auth, Zod</td></tr>
              <tr><th scope="row">Web</th><td>React, Vite, Tailwind CSS, shadcn/ui, TanStack Query and Router</td></tr>
              <tr><th scope="row">Android</th><td>Flutter, with native Kotlin for capture and upload</td></tr>
              <tr><th scope="row">Parser</th><td>TypeScript and Kotlin, from one set of rules</td></tr>
              <tr><th scope="row">Tooling</th><td>pnpm workspaces, Turborepo, Vitest, GitHub Actions, Sentry</td></tr>
            </table>
            <div className="acts"><a className="u" href="https://app.trace-money.workers.dev" target="_blank" rel="noopener">Open Trace</a></div>
          </div>
        </section>

        <section id="contact" className="contact g" aria-labelledby="close-title">
          <h2 className="sec" id="close-title">Read next</h2>
          <p>Another project I built on my own.</p>
          <a className="big" href="/work/unitide">UniTide</a>
          <div className="more">
            <a className="u" href="/work/oppam">Oppam case study</a>
            <a className="u" href="/work/club-travalet">Club Travalet case study</a>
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

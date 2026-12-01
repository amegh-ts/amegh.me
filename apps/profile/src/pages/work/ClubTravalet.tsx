import { Nav } from "../../components/Nav";
import { Crumbs } from "../../components/Crumbs";
import { Footer } from "../../components/Footer";
import { SkipLink } from "../../components/SkipLink";

const route = "/work/club-travalet";

export default function ClubTravalet() {
  return (
    <>
      <SkipLink />

      <header className="hero" id="top">
        <Nav route={route} />
        <Crumbs route={route} />
        <h1>Club Travalet</h1>
        <div className="g">
          <div className="about">
            <h2 className="col-h">Overview</h2>
            <p>Eighteen months on a travel portal: from building pages to owning the frontend and how it shows up on Google.</p>
          </div>
          <div className="c">
            <h2 className="col-h">Role</h2>
            <ul><li>Web Developer,</li><li>then Software Developer</li></ul>
          </div>
          <div className="c">
            <h2 className="col-h">When</h2>
            <ul><li>Jun 2024 to Dec 2025</li></ul>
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
          <div className="meta"><b>Context</b>Travel booking, Aluva</div>
          <div className="body">
            <p><a className="u" href="https://www.clubtravalet.com/" target="_blank" rel="noopener">Club Travalet</a> sells travel online: tour packages, memberships, hotel stays and custom holidays. The portal is where people discover a trip and book it.</p>
            <p>I joined in June 2024 as a Web Developer and stayed until December 2025, when I moved to Oppam.</p>
          </div>
        </section>

        <section className="blk g alt" aria-labelledby="s1">
          <h2 className="sec" id="s1">The portal frontend</h2>
          <div className="meta"><b>Frontend</b>Discovery to booking</div>
          <div className="body">
            <p>I started by building responsive pages in Next.js and Tailwind CSS. As I took on more, I owned the portal's frontend as a whole: the path from finding a package to booking it.</p>
          </div>
        </section>

        <section className="blk g" aria-labelledby="s2">
          <h2 className="sec" id="s2">SEO, built in</h2>
          <div className="meta"><b>Search</b>From the start</div>
          <div className="body">
            <p>People look for trips on Google, so a package page only works if search engines can read it. I set up the portal's SEO as part of the frontend rather than as an afterthought:</p>
            <ul>
              <li><b>Server-side rendering,</b> so every page reaches search engines as complete HTML.</li>
              <li><b>Page metadata:</b> titles, descriptions and social previews for each page.</li>
              <li><b>Schema markup,</b> so search engines understand what a page describes.</li>
              <li><b>Sitemaps,</b> so crawlers can find every page.</li>
            </ul>
            <p className="note">The same habits run through this site. A post on Next.js SEO lessons from Club Travalet is planned for the blog.</p>
          </div>
        </section>

        <section className="blk g alt" aria-labelledby="s3">
          <h2 className="sec" id="s3">Growth</h2>
          <div className="meta"><b>Role</b>Six months</div>
          <div className="body">
            <p>Within six months I was promoted from Web Developer to Software Developer, and the frontend and its SEO became mine to run.</p>
          </div>
        </section>

        <section className="blk g" aria-labelledby="stack">
          <h2 className="sec" id="stack">Built with</h2>
          <div className="meta"><b>Stack</b>Tools and techniques</div>
          <div className="body">
            <table className="stack-t">
              <tr><th scope="row">Framework</th><td>Next.js</td></tr>
              <tr><th scope="row">Styling</th><td>Tailwind CSS</td></tr>
              <tr><th scope="row">Rendering</th><td>Server-side rendering</td></tr>
              <tr><th scope="row">Search</th><td>Metadata, schema markup, sitemaps</td></tr>
            </table>
            <div className="acts"><a className="u" href="https://www.clubtravalet.com/" target="_blank" rel="noopener">Visit clubtravalet.com</a></div>
          </div>
        </section>

        <section id="contact" className="contact g" aria-labelledby="close-title">
          <h2 className="sec" id="close-title">Read next</h2>
          <p>Something I built for myself.</p>
          <a className="big" href="/work/finance-app">Finance App</a>
          <div className="more">
            <a className="u" href="/work/oppam">Oppam case study</a>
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

import { Nav } from "../components/Nav";
import { Crumbs } from "../components/Crumbs";
import { Footer } from "../components/Footer";
import { SkipLink } from "../components/SkipLink";

const route = "/404";

export default function NotFound() {
  return (
    <>
      <SkipLink />

      <header className="hero" id="top">
        <Nav route={route} />
        <Crumbs route={route} />
        <h1>Page not found</h1>
        <div className="g">
          <div className="about">
            <h2 className="col-h">Sorry</h2>
            <p>This page doesn't exist or has moved.</p>
          </div>
        </div>
      </header>

      <main id="content">
        <section id="contact" className="contact g" aria-labelledby="close-title">
          <h2 className="sec" id="close-title">Try one of these</h2>
          <p>Or email me if something looks broken.</p>
          <a className="big" href="/">Go to the home page</a>
          <div className="more">
            <a className="u" href="/about">About Amegh</a>
            <a className="u" href="/work">Work</a>
            <a className="u" href="mailto:hey@amegh.me">hey@amegh.me</a>
          </div>
        </section>
      </main>

      <Footer route={route} />
    </>
  );
}

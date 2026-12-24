// Browser entry. Pages are plain HTML rendered at build time; the stylesheet is inlined.
// Scripts: the deferred Google Tag Manager loader (every page) and, on the home page
// only, the GSAP motion chunk.
import "./styles/site.css";
import "./lib/analytics";

if (document.querySelector(".home")) {
  void import("./lib/motion").then((m) => m.start());
}

// The portal to spidy.amegh.me waits in the footer; its script loads when the reader gets near.
const portal = document.querySelector<HTMLAnchorElement>(".portal");
if (portal) {
  const near = new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting) return;
      near.disconnect();
      void import("./lib/portal").then((m) => m.openPortal(portal));
    },
    { rootMargin: "200px" },
  );
  near.observe(portal);
}

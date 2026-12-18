// Browser entry. Pages are plain HTML rendered at build time; the stylesheet is inlined.
// Scripts: the deferred Google Tag Manager loader (every page) and, on the home page
// only, the GSAP motion chunk.
import "./styles/site.css";
import "./lib/analytics";

if (document.querySelector(".home")) {
  void import("./lib/motion").then((m) => m.start());
}

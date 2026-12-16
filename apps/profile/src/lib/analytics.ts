// Google Tag Manager (GTM-MM765TTT). The container already holds the Google tag for
// GA4 (G-5M2HGPH9BK), so nothing else is loaded here: a second direct gtag would
// count every visit twice. Loaded from the browser, never from the HTML, so pages
// stay free of third-party tags and the first paint is untouched. It starts on the
// first interaction (touch, key, scroll, click) or 6 seconds after load.
const GTM = "GTM-MM765TTT";

let started = false;

function start(): void {
  if (started) return;
  started = true;
  for (const e of EVENTS) window.removeEventListener(e, start);

  const w = window as unknown as { dataLayer: unknown[] };
  w.dataLayer = w.dataLayer || [];
  w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });

  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtm.js?id=${GTM}`;
  document.head.appendChild(s);
}

const EVENTS = ["pointerdown", "keydown", "scroll", "touchstart"] as const;

if (typeof window !== "undefined") {
  for (const e of EVENTS) window.addEventListener(e, start, { once: true, passive: true });
  window.addEventListener("load", () => window.setTimeout(start, 6000), { once: true });
}

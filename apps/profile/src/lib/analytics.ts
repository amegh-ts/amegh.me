// Google Analytics 4 and Google Tag Manager. Loaded from the browser, never from the HTML, so pages stay
// free of third-party tags and the first paint is untouched. The script starts on
// the first interaction (touch, key, scroll, click) or 6 seconds after load.
const ID = "G-5M2HGPH9BK";
const GTM = "GTM-MM765TTT";

let started = false;

function start(): void {
  if (started) return;
  started = true;
  for (const e of EVENTS) window.removeEventListener(e, start);

  const w = window as unknown as { dataLayer: unknown[]; gtag: (...args: unknown[]) => void };
  w.dataLayer = w.dataLayer || [];
  w.gtag = function () {
    // gtag.js reads the `arguments` object, so this must not be a rest-args function.
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer.push(arguments);
  };
  w.gtag("js", new Date());
  w.gtag("config", ID);

  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${ID}`;
  document.head.appendChild(s);

  const t = document.createElement("script");
  t.async = true;
  t.src = `https://www.googletagmanager.com/gtm.js?id=${GTM}`;
  document.head.appendChild(t);
}

const EVENTS = ["pointerdown", "keydown", "scroll", "touchstart"] as const;

if (typeof window !== "undefined") {
  for (const e of EVENTS) window.addEventListener(e, start, { once: true, passive: true });
  window.addEventListener("load", () => window.setTimeout(start, 6000), { once: true });
}

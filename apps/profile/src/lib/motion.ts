// Home page motion. Everything here is enhancement: the page reads fully without it.
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

export function start() {
  if (reduce) return;
  gsap.registerPlugin(ScrollTrigger);
  weightFollowsPointer();
  statement();
  workPreview();
  experienceLine();
}

// Letters near the pointer get heavier. Split on first move so first paint is untouched.
function weightFollowsPointer() {
  const h1 = document.querySelector<HTMLElement>(".hero h1");
  const hero = h1?.closest<HTMLElement>(".hero");
  if (!h1 || !hero || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  let chars: { el: HTMLElement; w: number }[] | null = null;
  let mx = -999, my = -999, running = false;

  const split = () => {
    chars = [];
    h1.querySelectorAll<HTMLElement>(".ln").forEach((line) => {
      const text = line.textContent ?? "";
      line.textContent = "";
      for (const ch of text) {
        const s = document.createElement("span");
        s.style.cssText = "display:inline-block;white-space:pre";
        s.textContent = ch;
        line.appendChild(s);
        if (ch.trim()) chars!.push({ el: s, w: 600 });
      }
    });
  };
  const tick = () => {
    let moving = false;
    for (const c of chars!) {
      const r = c.el.getBoundingClientRect();
      const d = Math.hypot(r.left + r.width / 2 - mx, r.top + r.height / 2 - my);
      const target = 600 + 200 * Math.max(0, 1 - d / 220);
      c.w += (target - c.w) * 0.14;
      if (Math.abs(target - c.w) > 1) moving = true;
      c.el.style.fontWeight = String(Math.round(c.w));
    }
    if (!moving) { gsap.ticker.remove(tick); running = false; }
  };
  const run = () => { if (!running) { running = true; gsap.ticker.add(tick); } };
  hero.addEventListener("pointermove", (e) => { if (!chars) split(); mx = e.clientX; my = e.clientY; run(); });
  hero.addEventListener("pointerleave", () => { mx = -999; my = -999; if (chars) run(); });
}

// Words fill from faint to full as you read down. Spans stay readable to screen readers.
function statement() {
  const st = document.getElementById("statement");
  if (!st) return;
  const words = (st.textContent ?? "").trim().split(/\s+/);
  st.textContent = "";
  const spans = words.map((w) => {
    const s = document.createElement("span");
    s.textContent = w + " ";
    st.appendChild(s);
    return s;
  });
  gsap.fromTo(spans, { opacity: 0.4 }, {
    opacity: 1, ease: "none", stagger: 0.1,
    scrollTrigger: { trigger: st, start: "top 82%", end: "bottom 45%", scrub: true },
  });
}

// A preview of each project follows the cursor and tilts with its speed.
function workPreview() {
  const layer = document.querySelector<HTMLElement>(".pv-layer");
  if (!layer || !matchMedia("(hover: hover)").matches) return;
  const pvs: Record<string, HTMLElement> = {};
  layer.querySelectorAll<HTMLElement>(".pv").forEach((p) => { pvs[p.dataset.for ?? ""] = p; });
  gsap.set(Object.values(pvs), { scale: 0.94 });
  const x = () => Math.round(innerWidth * 0.55);
  const xTo = gsap.quickTo(layer, "x", { duration: 0.55, ease: "power3" });
  const yTo = gsap.quickTo(layer, "y", { duration: 0.55, ease: "power3" });
  const rTo = gsap.quickTo(layer, "rotation", { duration: 0.5, ease: "power3" });
  let lastY = 0;
  let current: HTMLElement | null = null;

  const show = (key: string) => {
    if (current && current !== pvs[key]) gsap.to(current, { opacity: 0, duration: 0.15 });
    current = pvs[key] ?? null;
    if (!current) return;
    gsap.to(current, { opacity: 1, scale: 1, duration: 0.3, ease: "power2.out", overwrite: true });
    gsap.to(layer, { opacity: 1, duration: 0.2 });
  };
  const hide = () => {
    gsap.to(layer, { opacity: 0, duration: 0.2 });
    if (current) gsap.to(current, { opacity: 0, duration: 0.15 });
  };

  document.querySelectorAll<HTMLElement>(".index .item").forEach((it) => {
    const key = it.dataset.pv ?? "";
    it.addEventListener("pointerenter", (e) => {
      gsap.set(layer, { x: x(), y: e.clientY - 130 });
      lastY = e.clientY;
      show(key);
    });
    it.addEventListener("pointermove", (e) => {
      xTo(x());
      yTo(Math.max(72, Math.min(e.clientY - 130, innerHeight - 440)));
      rTo(gsap.utils.clamp(-5, 5, (e.clientY - lastY) * 0.3));
      lastY = e.clientY;
    });
    it.addEventListener("pointerleave", () => { rTo(0); hide(); });
    it.addEventListener("focus", () => {
      const r = it.getBoundingClientRect();
      gsap.set(layer, { x: x(), y: Math.max(80, r.top - 60), rotation: 0 });
      show(key);
    });
    it.addEventListener("blur", hide);
  });
}

// The gold line grows down the experience timeline.
function experienceLine() {
  const line = document.querySelector(".exp-line");
  if (!line) return;
  gsap.to(line, { scaleY: 1, ease: "none", scrollTrigger: { trigger: ".exp-list", start: "top 70%", end: "bottom 70%", scrub: true } });
}

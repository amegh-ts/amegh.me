// The portal in the footer: a hole into spidy.amegh.me with its hero crouching on the rim.
// It opens once and then keeps still. Pointed at, it moves twelve times a second and he
// shoots webs; a click lets the portal swallow the page before the other site opens.
import { dots, loop, noise, OPEN, rift, type G } from "./rift";

const STEP = 1000 / 12;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

const picture = (src: string) =>
  new Promise<HTMLImageElement>((done, fail) => {
    const i = new Image();
    i.onload = () => done(i);
    i.onerror = fail;
    i.src = src;
  });

/** Calls `draw` on every step until it returns false. */
function onSteps(draw: () => boolean | void): void {
  let last = -STEP;
  const tick = (now: number) => {
    if (now - last >= STEP - 4) {
      last = now;
      if (draw() === false) return;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

export async function openPortal(link: HTMLAnchorElement): Promise<void> {
  const canvas = link.querySelector("canvas")!;
  const g = canvas.getContext("2d");
  if (!g) return;
  // In development the other site runs on its own port.
  if (import.meta.env.DEV) link.href = `http://${location.hostname}:8766/`;
  const [city, crouch, thwip] = await Promise.all(["city", "crouch", "thwip"].map((n) => picture(`/portal/${n}.webp`)));

  const S = 600;
  const C = S / 2;
  const R = S * 0.415;
  let step = 0;
  let open = calm ? 1 : 0;
  let lean = [0, 0];
  let want = [0, 0];
  let near = false;
  let since = -9;
  let seen = false;
  let leaving = false;

  const hero = (r: number) => {
    const k = r / R;
    // after a change of pose he is misprinted for two drawings
    const slip = !calm && step - since < 3 ? 9 : 0;
    const [img, w, x, y] = near
      ? ([thwip, 178 * 1.18, C - 100 + lean[0] * 12, C - 172 + lean[1] * 8] as const)
      : ([crouch, 300, C - 148 + lean[0] * 9, C - 112 + (calm ? 0 : Math.sin(step / 5) * 2.5)] as const);
    const h = (w * img.height) / img.width;
    const put = (dx: number) => g.drawImage(img, C + (x + dx - C) * k, C + (y - C) * k, w * k, h * k);
    g.save();
    if (near) {
      // only his hands may leave the opening: his legs stay inside
      const p = loop(C, C, r * OPEN, 0, 0);
      p.rect(0, 0, S, C + r * 0.3);
      g.clip(p);
    }
    if (slip) {
      g.globalAlpha = 0.6;
      put(-slip);
      put(slip);
      g.globalAlpha = 1;
    }
    put(0);
    g.restore();
    // one web after another flies past the reader; between them his hand is free to see
    if (near && !calm) web(g, x + 158 * 1.18 * 0.9, y + 262, (step - since - 2) % 26);
  };

  const draw = () => {
    step++;
    if (open < 1) open = Math.min(1, open + 0.12);
    lean = lean.map((v, i) => v + (want[i] - v) * 0.35);
    // springs a little too far open, then settles
    const pop = open < 1 ? open * (1 + 0.28 * Math.sin(open * Math.PI)) : 1 + (near ? 0.05 : 0) + (calm ? 0 : Math.sin(step / 7) * 0.01);
    const r = R * pop;
    g.clearRect(0, 0, S, S);
    rift(g, C, C, r, calm ? 0 : step);
    g.save();
    g.clip(loop(C, C, r * OPEN, calm ? 0 : (Math.floor(step / 3) % 4) * 17, 0.045));
    const w = r * 1.9;
    g.drawImage(city, C - w / 2 - lean[0] * 22, C - w / 2 - lean[1] * 16, w, w);
    rays(g, C, r, step);
    dots(g, C, C, r * OPEN * 1.04, "rgba(13,11,26,.7)");
    g.restore();
    if (open > 0.6) hero(r);
    if (!calm && step - since < 3) tear(g, canvas, step);
  };
  draw();
  link.classList.add("drawn");

  let running = false;
  // moves while it opens, while somebody points at it, and a moment longer
  const run = () => {
    if (calm || running || !seen) return;
    running = true;
    onSteps(() => {
      if (!seen || leaving || (open === 1 && !near && step - since > 5)) return (running = false);
      draw();
    });
  };
  new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    run();
  }).observe(link);
  link.addEventListener("pointermove", (e) => {
    const b = canvas.getBoundingClientRect();
    want = [(e.clientX - b.left) / b.width - 0.5, (e.clientY - b.top) / b.height - 0.5];
  });

  const turn = (on: boolean) => () => {
    if (near === on) return;
    near = on;
    since = step;
    if (!on) want = [0, 0];
    run();
    if (on) greet(link.origin);
    if (calm) draw();
  };
  link.addEventListener("pointerenter", turn(true));
  link.addEventListener("pointerleave", turn(false));
  link.addEventListener("focus", () => link.matches(":focus-visible") && turn(true)());
  link.addEventListener("blur", turn(false));

  link.addEventListener("click", (e) => {
    // new tabs and windows stay the browser's business
    if (calm || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (leaving) return;
    leaving = true;
    const b = canvas.getBoundingClientRect();
    const x = b.left + b.width / 2;
    const y = b.top + b.height / 2;
    swallow(
      x,
      y,
      (b.width / S) * R,
      step,
      (last) => {
        // where the rings are and how far they got: the other site carries on from there
        location.href = `${link.href}#portal=${(x / innerWidth).toFixed(4)},${(y / innerHeight).toFixed(4)},${last}`;
      },
      // the other site never answered: this page works again
      wake,
    );
  });
  // the portal is open for another go
  const wake = () => {
    leaving = false;
    near = false;
    since = step;
    run();
  };
  // coming back with the back button: the page must not still be swallowed
  addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    document.querySelector(".swallow")?.remove();
    document.documentElement.classList.remove("pulled");
    wake();
  });
}

/** Opens the connection early, so that the other side is there when he is. */
function greet(origin: string): void {
  if (document.querySelector(`link[href="${origin}"]`)) return;
  const l = document.createElement("link");
  l.rel = "preconnect";
  l.href = origin;
  document.head.append(l);
}

function rays(g: G, c: number, r: number, step: number): void {
  for (let i = 0; i < 26; i++) {
    const s = i + (Math.floor(step / 2) % 3) * 40;
    const a = ((i + noise(s)) / 26) * Math.PI * 2;
    const t = 0.012 + noise(s + 9) * 0.02;
    const from = r * (0.42 + noise(s + 5) * 0.16);
    g.fillStyle = i % 3 ? "rgba(255,245,225,.55)" : "rgba(13,11,26,.5)";
    g.beginPath();
    g.moveTo(c + Math.cos(a) * from, c + Math.sin(a) * from);
    g.lineTo(c + Math.cos(a - t) * r, c + Math.sin(a - t) * r);
    g.lineTo(c + Math.cos(a + t) * r, c + Math.sin(a + t) * r);
    g.fill();
  }
}

/** A web that flies at the reader and out of the picture. */
function web(g: G, x: number, y: number, age: number): void {
  if (age < 0 || age > 8) return;
  const r = 24 + age ** 1.7 * 9;
  const n = 11;
  const p = new Path2D();
  const at = (i: number, k: number): [number, number] => {
    const a = ((i % n) / n) * Math.PI * 2 + noise((i % n) + 3) * 0.3;
    const q = r * k * (0.75 + noise((i % n) + 20) * 0.4);
    return [x + Math.cos(a) * q, y + Math.sin(a) * q];
  };
  for (let i = 0; i < n; i++) {
    p.moveTo(x, y);
    p.lineTo(...at(i, 1));
    for (const k of [0.32, 0.6, 0.88]) {
      const [ax, ay] = at(i, k);
      const [bx, by] = at(i + 1, k);
      p.moveTo(ax, ay);
      p.quadraticCurveTo((ax + bx) / 2 + (x - (ax + bx) / 2) * 0.22, (ay + by) / 2 + (y - (ay + by) / 2) * 0.22, bx, by);
    }
  }
  const thick = 1 + age / 5;
  g.lineCap = "round";
  g.strokeStyle = "#0d0b1a";
  g.lineWidth = 8 * thick;
  g.stroke(p);
  g.strokeStyle = "#fff";
  g.lineWidth = 3.5 * thick;
  g.stroke(p);
}

/** Bands of the picture slide sideways for a moment. */
function tear(g: G, from: HTMLCanvasElement, step: number): void {
  const { width: w, height: h } = from;
  for (let i = 0; i < 5; i++) {
    const y = Math.floor(noise(step + i * 9) * h * 0.9);
    const tall = 8 + Math.floor(noise(step + i * 5) * 34);
    const by = Math.round((noise(step * 3 + i) - 0.5) * 60);
    const band = document.createElement("canvas");
    band.width = w;
    band.height = tall;
    band.getContext("2d")!.drawImage(from, 0, y, w, tall, 0, 0, w, tall);
    g.clearRect(0, y, w, tall);
    g.drawImage(band, by, y);
  }
}

/** The opening grows over the whole window, then `then`. `gaveUp` if the page is still here long after. */
function swallow(
  x: number,
  y: number,
  r: number,
  step: number,
  then: (last: number) => void,
  gaveUp: () => void,
): void {
  const c = document.createElement("canvas");
  c.className = "swallow";
  c.setAttribute("aria-hidden", "true");
  const k = Math.min(1, 1400 / Math.max(innerWidth, innerHeight));
  c.width = Math.round(innerWidth * k);
  c.height = Math.round(innerHeight * k);
  document.body.append(c);
  const root = document.documentElement;
  root.style.setProperty("--pull", `${x}px ${y + scrollY}px`);
  root.classList.add("pulled");
  const g = c.getContext("2d")!;
  g.scale(k, k);
  const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const LAST = 9;
  let i = 0;
  onSteps(() => {
    i++;
    const t = Math.min(1, i / LAST);
    const size = r + (far * 1.6 - r) * t ** 2.2;
    g.clearRect(0, 0, innerWidth, innerHeight);
    rift(g, x, y, size, step + i);
    g.fillStyle = "#0d0b1a";
    g.fill(loop(x, y, size * OPEN, i * 17, 0.05));
    // rings keep coming out of the dark
    for (let n = 0; n < 4; n++) {
      const q = ((i * 0.09 + n / 4) % 1) ** 1.6 * size * OPEN;
      g.strokeStyle = ["#ff2e88", "#22c7ff", "#ffd23f", "#7a2cf0"][n];
      g.lineWidth = 3 + q * 0.035;
      g.stroke(loop(x, y, q, n * 30 + i * 3, 0.09, n));
    }
    if (i === LAST) then(i);
    // keeps moving while the other site loads, but not forever
    if (i > 120) {
      // already taken away: coming back with the back button has set the page right
      if (!c.isConnected) return false;
      c.remove();
      root.classList.remove("pulled");
      gaveUp();
      return false;
    }
    return c.isConnected;
  });
}

/* runs the portal's shader on a canvas, the page's own or one handed to a worker */
import {type Cross, drawingAt, REACH} from './cross';
import {FRAGMENT, PIECES, VERTEX} from './shader';

export type Size = {w: number; h: number; dpr: number};
export type Stats = {frames: number; gap: number};
export type Tell = {first(): void; done(stats: Stats): void; fail(): void};
export type Portal = {open(): void; size(to: Size): void; stop(): void};

/** how long it takes to break open, ms */
export const OPENING = 600;
/** how long the tunnel takes to grow out of the crossing's rings, and its far end to glide to its place, ms */
const GROW = 700,
  GLIDE = 900;
const MOVES = 3;
/** seconds into the fall where an ordinary visit comes in. The stills the page shows first are this very moment:
    `src/assets/loader`, made again with `loader-build/still.mjs` after a change to the shader or this */
export const ENTRY = 5;
const PIXELS = 1.3e6,
  /** beside a city on a phone: fewer of them, and half as often, so that the card has time for the city */
  LIGHT = 0.5e6,
  /** a light one is judged twice, after so many ms: fewer frames a second than `SLOW`, and it is drawn smaller the first
      time and given up the second */
  JUDGED = 800,
  SLOW = 14,
  TAU = Math.PI * 2;
const hash = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** null: this canvas cannot do it, and something else has to */
export function startPortal(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  size: Size,
  tell: Tell,
  cross: Cross,
  light = false,
  /** he came by the crossing: the tunnel grows out of its rings */ through = false,
): Portal | null {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    /* drawn in software it would crawl, and take the city's time: the flat drawing is better then */
    failIfMajorPerformanceCaveat: true,
  }) as WebGLRenderingContext | null;
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  const release = () => gl.getExtension('WEBGL_lose_context')?.loseContext();
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    release();
    return null;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name),
    u = {
      res: at('u_res'),
      unit: at('u_unit'),
      css: at('u_css'),
      far: at('u_far'),
      t: at('u_t'),
      step: at('u_step'),
      grow: at('u_grow'),
      edge: at('u_edge'),
      mouth: at('u_mouth'),
      from: at('u_from'),
      radii: at('u_radii'),
      open: at('u_open'),
      fall: at('u_fall'),
      core: at('u_core'),
      glitch: at('u_glitch'),
      whip: at('u_whip'),
      whipAt: at('u_whipAt'),
      p: at('u_p'),
      q: at('u_q'),
    };
  const places = new Float32Array(PIECES * 4),
    looks = new Float32Array(PIECES * 4);
  /* the corners of the crossing's rings, worked out here: the card's own arithmetic is too coarse to agree */
  const corners = new Uint8Array(22 * 4 * 4),
    radii = [0, 0, 0, 0];
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [name, value] of [
    [gl.TEXTURE_MIN_FILTER, gl.NEAREST],
    [gl.TEXTURE_MAG_FILTER, gl.NEAREST],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ] as const)
    gl.texParameteri(gl.TEXTURE_2D, name, value);
  let far = 1.4,
    /* where the crossing is, and the way from there to the furthest corner */
    fx = 0,
    fy = 0,
    away = 1.4,
    drawn = -1,
    pixels = light ? LIGHT : PIXELS;
  const fit = ({w, h, dpr}: Size) => {
    const k = Math.min(dpr, 1.75, Math.sqrt(pixels / (w * h)));
    canvas.width = Math.max(1, Math.round(w * k));
    canvas.height = Math.max(1, Math.round(h * k));
    const unit = Math.sqrt(canvas.width * canvas.height) / 2;
    far = Math.hypot(canvas.width, canvas.height) / 2 / unit;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.res, canvas.width, canvas.height);
    gl.uniform1f(u.unit, unit);
    /* canvas pixels in one of the page's */
    gl.uniform1f(u.css, k);
    gl.uniform1f(u.far, far);
    fx = ((cross.x - 0.5) * canvas.width) / unit;
    fy = ((0.5 - cross.y) * canvas.height) / unit;
    away =
      Math.hypot(Math.max(cross.x, 1 - cross.x) * canvas.width, Math.max(cross.y, 1 - cross.y) * canvas.height) / unit;
    gl.uniform2f(u.from, fx, fy);
    drawn = -1;
  };
  fit(size);

  const ringsAt = (i: number) => {
    if (i === drawn) return;
    drawn = i;
    for (let n = 0; n < 4; n++) {
      radii[n] = ((i * 0.09 + n / 4) % 1) ** 1.6 * away * REACH;
      for (let j = 0; j < 22; j++) {
        const seed = n * 30 + i * 3;
        corners.set([hash(seed + j * 3) * 255 + 0.5, hash(seed + j * 7) * 255 + 0.5, 0, 255], (n * 22 + j) * 4);
      }
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 22, 4, 0, gl.RGBA, gl.UNSIGNED_BYTE, corners);
    gl.uniform4f(u.radii, radii[0], radii[1], radii[2], radii[3]);
  };

  /* the splinters and comb cells: where each is now, the furthest first. All come out of the far end, one after
     another, fast at the start */
  const tumble = (t: number, step: number, open: number, cx: number, cy: number, mx: number, my: number) => {
    const list = Array.from({length: PIECES}, (_, i) => {
      const run = (t + 4.5 * (1 - Math.exp(-t * 1.8))) * (0.1 + 0.13 * hash(i + 40)) - 0.35 * hash(i + 3),
        round = Math.max(0, Math.floor(run)),
        z = Math.max(0, run - round),
        seed = i * 17 + round * 131,
        r = 0.05 / (1.04 - z) - 0.02 + z * z * 0.55 + open * open * (0.7 + z) * 2.2,
        a = hash(seed) * TAU + t * 0.12 + z * 0.9,
        big = i % 4 === 0 ? 0.6 : i % 4 === 1 ? 0.06 : 0.14 + 0.24 * hash(seed + 1) ** 2,
        pull = Math.max(0, 1 - r / 1.2);
      return {
        r,
        x: cx * pull + mx * (1 - pull) + Math.cos(a) * r,
        y: cy * pull + my * (1 - pull) + Math.sin(a) * r,
        size: (big * Math.min(r, 1.3) + 0.008) * (round ? 1 : smooth(0, 0.22, z)),
        turn: hash(seed + 2) * TAU + step * (hash(seed + 4) - 0.5) * 0.3,
        hex: hash(seed + 5) > 0.76 ? 1 : 0,
        ink: Math.floor(hash(seed + 6) * 5),
        blur: smooth(0.75, 1.4, r) * (big > 0.4 ? 1 : 0.3),
        alpha: run < 0 ? 0 : smooth(0.035, 0.09, r) * smooth(1, 0.82, open),
      };
    }).sort((a, b) => a.r - b.r);
    list.forEach((s, i) => {
      places.set([s.x, s.y, s.size, s.turn], i * 4);
      looks.set([s.hex, s.ink, s.blur, s.alpha], i * 4);
    });
    gl.uniform4fv(u.p, places);
    gl.uniform4fv(u.q, looks);
  };

  const later = (run: (now: number) => void) =>
    typeof requestAnimationFrame === 'function'
      ? requestAnimationFrame(run)
      : (setTimeout(() => run(performance.now()), 16) as unknown as number);
  let born = NaN,
    last = -1e3,
    asked = false,
    opened = -1,
    stopped = false,
    frames = 0,
    gap = 0,
    /* the stretch being judged: when it began, and the frames drawn by then */
    since = 0,
    before = 0,
    judged = 0;
  /* false: too slow even when small */
  const bearable = (now: number) => {
    if (judged > 1 || now - since < JUDGED) return true;
    const rate = ((frames - before) * 1000) / (now - since);
    since = now;
    before = frames;
    judged++;
    if (rate >= SLOW) return true;
    if (judged > 1) return false;
    pixels /= 3;
    fit(size);
    return true;
  };
  /* the next glitch and the next web shot, in seconds */
  const entry = through ? 0 : ENTRY;
  let glitch = entry + 1.5,
    glitches = 0,
    whip = entry + 1.3,
    whips = 0;

  const draw = (now: number) => {
    const t = (now - born) / 1000,
      step = Math.floor(t * 12),
      open = opened < 0 ? 0 : Math.min(1, (now - opened) / OPENING),
      grow = Math.min(1, (now - born) / GROW),
      glide = smooth(0, GLIDE, now - born),
      cx = fx + (0.3 + 0.14 * Math.sin(t * 0.83) + 0.04 * Math.sin(t * 2.9) - fx) * glide,
      cy = fy + (0.14 + 0.13 * Math.cos(t * 0.67) + 0.03 * Math.sin(t * 3.7) - fy) * glide,
      mx = fx * (1 - glide),
      my = fy * (1 - glide);
    if (grow < 1) ringsAt(drawingAt(cross, performance.timeOrigin + performance.now()));
    const inner = Math.max(0.05, Math.min(...radii) * 0.9);
    gl.uniform1f(u.t, t);
    gl.uniform1f(u.step, step);
    gl.uniform1f(u.grow, grow);
    gl.uniform1f(u.edge, inner + (away * 1.3 - inner) * grow * grow * (2 - grow));
    gl.uniform2f(u.mouth, mx, my);
    gl.uniform1f(u.open, open);
    /* kept small, for the shader's arithmetic: the fall starts over unseen after a long wait */
    gl.uniform1f(u.fall, t * 0.75 + open * open * 5);
    gl.uniform2f(u.core, cx, cy);

    if (t > glitch + 0.17) glitch += 0.7 + 0.6 * hash(++glitches + 9);
    const on = !open && t >= glitch;
    gl.uniform3f(u.glitch, on ? 1 + (glitches % 3) : 0, hash(glitches + 1) + (step % 2) * 0.13, 1);

    if (t > whip + 0.5) whip += 1.4 + 1.2 * hash(++whips + 21);
    const shot = (t - whip) / 0.5,
      a = hash(whips + 5) * TAU,
      b = a + Math.PI + (hash(whips + 6) - 0.5) * 1.4;
    gl.uniform4f(u.whip, Math.cos(a) * far, Math.sin(a) * far, Math.cos(b) * far, Math.sin(b) * far);
    if (shot > 0 && !open) gl.uniform2f(u.whipAt, Math.min(1, shot * 2.2), Math.max(0, shot * 2 - 1));
    else gl.uniform2f(u.whipAt, 0, 0);

    tumble(t, step, open, cx, cy, mx, my);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return open;
  };

  const stop = () => {
    if (stopped) return;
    stopped = true;
    release();
  };
  const tick = (now: number) => {
    if (stopped) return;
    /* sixty a second at most, also on a faster screen */
    if (now - last < 1000 / (light ? 30 : 60) - 4) return void later(tick);
    try {
      if (gl.isContextLost()) throw new Error('portal: context lost');
      if (Number.isNaN(born)) {
        since = now;
        born = now - entry * 1000;
      } else gap = Math.max(gap, now - last);
      last = now;
      if (light && opened < 0 && !bearable(now)) throw new Error('portal: too slow');
      /* not before the page has had time to take away what lay under this canvas */
      if (asked && opened < 0 && frames > 6) opened = now;
      if (draw(now) >= 1) {
        stop();
        return tell.done({frames, gap: Math.round(gap)});
      }
      /* shown once it moves: a first picture that stands is what lies under it already */
      if (++frames === MOVES) tell.first();
    } catch {
      stop();
      return tell.fail();
    }
    later(tick);
  };
  later(tick);
  return {
    open: () => void (asked = true),
    size: to => {
      size = to;
      if (!stopped) fit(to);
    },
    stop,
  };
}

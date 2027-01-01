/* takes the loader's two stills, tall and wide, from the portal's own shader at the moment an ordinary visit comes in
   (`ENTRY` in src/features/arrival/portal.ts). `pnpm dev` first, then: node loader-build/still.mjs
   Needs Playwright with its Chromium.
   A still reaches 0.9 by 1.6 of the shader's units from the middle, more than any window: index.html lays it so that a
   unit in it is a unit in the tunnel */
import {writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';

const {chromium} = createRequire(import.meta.url)('playwright');
const SITE = process.env.SITE ?? 'http://localhost:8766';
const STILLS = [
  /* a phone of 390 by 844, small: it is there for a moment, and has to come fast */
  {name: 'tall', x: 0.9, y: 1.6, window: [390, 844], pixels: 860, quality: 0.3},
  {name: 'wide', x: 1.6, y: 0.9, window: [1440, 900], pixels: 1200, quality: 0.3},
];
const made = [],
  browser = await chromium.launch({args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}),
  page = await browser.newPage();
await page.goto(`${SITE}/404.html`);
for (const still of STILLS) {
  const url = await page.evaluate(async ({x, y, window: [w, h], pixels, quality}) => {
    const {startPortal} = await import('/src/features/arrival/portal.ts'),
      unit = Math.sqrt(w * h) / 2,
      k = pixels / (2 * Math.max(x, y) * unit),
      canvas = document.createElement('canvas'),
      get = canvas.getContext.bind(canvas);
    canvas.getContext = (kind, options) => {
      const gl = get(kind, {...options, failIfMajorPerformanceCaveat: false}),
        {getUniformLocation, uniform1f} = gl,
        names = new Map();
      gl.getUniformLocation = (program, name) => {
        const at = getUniformLocation.call(gl, program, name);
        names.set(at, name);
        return at;
      };
      /* the window's own unit and corner, for a picture that shows more than the window */
      const own = {u_unit: unit * k, u_far: Math.hypot(w, h) / 2 / unit, u_css: k};
      gl.uniform1f = (at, value) => uniform1f.call(gl, at, own[names.get(at)] ?? value);
      return gl;
    };
    return new Promise((done, fail) => {
      const portal = startPortal(
        canvas,
        {w: 2 * x * unit * k, h: 2 * y * unit * k, dpr: 1},
        {
          first() {
            done(canvas.toDataURL('image/webp', quality));
            setTimeout(() => portal.stop());
          },
          done() {},
          fail: () => fail(new Error('the portal failed')),
        },
        {x: 0.5, y: 0.5, i: 9, at: 0},
      );
    });
  }, still);
  made.push([still.name, Buffer.from(url.split(',')[1], 'base64')]);
}
await browser.close();
/* all at the end: the site loads itself again when a file of its changes */
for (const [name, bytes] of made) {
  writeFileSync(new URL(`../src/assets/loader/${name}.webp`, import.meta.url), bytes);
  console.log(name, Math.round(bytes.length / 1024), 'KB');
}

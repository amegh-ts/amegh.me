/* node run.mjs desktop|phone script.mjs : server and one headless browser, both closed within 40 s */
import {createRequire} from 'node:module';
import {execSync} from 'node:child_process';
const require = createRequire('/Users/ameghts/Documents/GitHub/amegh.me/apps/spidy/package.json');
const {createServer} = await import(require.resolve('vite').replace(/index\.cjs$/, 'dist/node/index.js'));
const {chromium} = createRequire(import.meta.url)('/Users/ameghts/.npm/_npx/9833c18b2d85bc59/node_modules/playwright-core');
const out = import.meta.dirname + '/out/';
const [mode, file] = process.argv.slice(2);
const free = () => { const n = +execSync('pgrep -f "Google Chrome for Testing.app/Contents/MacOS" | wc -l').toString(), m = +execSync('memory_pressure | tail -1').toString().match(/(\d+)%/)[1]; return n === 0 && m >= 35; };
for (let i = 0; !free(); i++) { if (i > 100) { console.log('never free'); process.exit(1); } await new Promise(r => setTimeout(r, 4000)); }
const server = await createServer({configFile: out + 'vite.mjs'}); await server.listen();
const t0 = Date.now();
const browser = await chromium.launch({headless: true, channel: 'chromium', args: ['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-webgpu','--enable-features=WebGPU']});
const kill = setTimeout(async () => { console.log('TIME'); await browser.close(); await server.close(); process.exit(); }, 40000);
const page = await browser.newPage(mode === 'phone' ? {viewport: {width: 390, height: 844}, deviceScaleFactor: 1, isMobile: true, hasTouch: true} : {viewport: {width: 1280, height: 760}, deviceScaleFactor: 1, reducedMotion: mode === 'reduced' ? 'reduce' : 'no-preference'});
const seen = new Set();
const note = t => { const k = t.slice(0, 120); if (!seen.has(k) && seen.size < 10) { seen.add(k); console.log(t.slice(0, 700)); } };
page.on('pageerror', e => note('PAGE ' + e.stack?.slice(0, 500)));
page.on('console', m => (m.type() === 'error' || m.type() === 'warning') && !m.text().includes('"uv"') && note(m.type() + ' ' + m.text()));
await page.addInitScript(() => localStorage.setItem('spidy-entrance', String(Date.now())));
await page.goto('http://localhost:8802/#test', {waitUntil: 'load'});
await page.waitForFunction(() => window.__test && document.documentElement.classList.contains('ready'), null, {timeout: 30000}).catch(() => note('not ready'));
console.log('ready', Date.now() - t0);
await page.keyboard.press('Backquote'); await page.waitForSelector('[data-dev="tab-world"]', {timeout: 5000});
await page.addStyleTag({content: '#spidy-dev{opacity:0!important;pointer-events:none!important}'});
const press = id => page.evaluate(i => { const e = document.querySelector(`[data-dev="${i}"]`); e?.click(); return !!e; }, id);
const sheets = [];
const api = {page, press, wait: ms => page.waitForTimeout(ms), left: () => 37000 - (Date.now() - t0),
  ev: (f, a) => page.evaluate(f, a),
  async world(weather, hour) { await press('tab-world'); await page.waitForTimeout(60); await press('weather-' + weather); await press('hour-' + hour); await page.waitForTimeout(60); },
  async go(stop, ms = 3000) { await press('tab-go'); await page.waitForTimeout(60); await press('stop-' + stop); await page.waitForTimeout(ms); },
  /* a strip: after each entry of `steps` frames, one picture */
  async strip(name, steps, clip, cols = 4, width = 480) {
    const shots = [];
    for (const n of steps) {
      if (api.left() < 1500) break;
      await page.evaluate(k => window.__test.step(k), n);
      shots.push((await page.screenshot({type: 'jpeg', quality: 88, ...(clip ? {clip: {x: clip[0], y: clip[1], width: clip[2], height: clip[3]}} : {})})).toString('base64'));
    }
    sheets.push({name, shots, cols, width, steps});
  },
};
await (await import(out + file)).default(api).catch(e => console.log('ERR', e.message.slice(0, 500)));
console.log('ran', Date.now() - t0);
clearTimeout(kill);
await browser.close(); await server.close();
/* the sheets are put together afterwards, in a second short-lived page with no city */
if (sheets.length) {
  const b = await chromium.launch({headless: true, channel: 'chromium'});
  const p = await b.newPage({viewport: {width: 200, height: 200}});
  for (const s of sheets) {
    await p.setContent(`<body style="margin:0;background:#000;display:grid;grid-template-columns:repeat(${s.cols},${s.width}px);gap:4px;width:max-content;font:14px monospace;color:#ff0">${s.shots.map((d, i) => `<div style="position:relative"><img style="display:block;width:100%" src="data:image/jpeg;base64,${d}"><span style="position:absolute;left:4px;top:2px">${i}:+${s.steps[i]}</span></div>`).join('')}</body>`);
    await p.screenshot({path: out + s.name + '.jpg', type: 'jpeg', quality: 85, fullPage: true});
    console.log('sheet', s.name, s.shots.length);
  }
  await b.close();
}

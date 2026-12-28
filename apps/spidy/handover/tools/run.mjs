/* node run.mjs desktop|phone script.js : one headless browser, one page, closed under 60 s */
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const require = createRequire(import.meta.url);
const {chromium} = require('/Users/ameghts/.npm/_npx/9833c18b2d85bc59/node_modules/playwright-core');
const out = import.meta.dirname + '/out/';
const [mode, file] = process.argv.slice(2), t0 = Date.now();
const browser = await chromium.launch({headless:true, channel:'chromium', args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-webgpu','--enable-features=WebGPU']});
const kill = setTimeout(() => { console.log('TIME'); browser.close().then(() => process.exit()); }, 39000);
const page = await browser.newPage(mode === 'phone' ? {viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true} : {viewport:{width:1280,height:760},deviceScaleFactor:1});
const seen = new Set();
const note = t => { const k = t.slice(0, 120); if (!seen.has(k) && seen.size < 10) { seen.add(k); console.log(t.slice(0, 600)); } };
page.on('pageerror', e => note('PAGE ' + e.stack?.slice(0,500)));
page.on('console', m => (m.type() === 'error' || m.type() === 'warning') && !m.text().includes('"uv"') && note(m.type() + ' ' + m.text()));
await page.addInitScript(() => localStorage.setItem('spidy-entrance', String(Date.now())));
await page.goto('http://localhost:8801/#test', {waitUntil: 'load'});
await page.waitForFunction(() => window.__test && document.documentElement.classList.contains('ready'), null, {timeout: 40000}).catch(() => note('not ready'));
console.log('ready', Date.now() - t0);
await page.keyboard.press('Backquote'); await page.waitForSelector('[data-dev="tab-world"]', {timeout: 5000});
await page.addStyleTag({content: '#spidy-dev{opacity:0!important;pointer-events:none!important}'});
const press = id => page.evaluate(i => { const e = document.querySelector(`[data-dev="${i}"]`); e?.click(); return !!e; }, id);
const api = {page, press, t0, shot: (name, o = {}) => page.screenshot({path: `${out}${name}.jpg`, type: 'jpeg', quality: 86, ...o}),
  wait: ms => page.waitForTimeout(ms), left: () => 36000 - (Date.now() - t0),
  async world(weather, hour) { await press('tab-world'); await page.waitForTimeout(80); await press('weather-' + weather); await press('hour-' + hour); await page.waitForTimeout(80); },
  async go(stop, ms = 5000) { await press('tab-go'); await page.waitForTimeout(80); await press('stop-' + stop); await page.waitForTimeout(ms); }};
const mod = await import(file);
await mod.default(api).catch(e => console.log('ERR', e.message.slice(0, 500)));
console.log('done', Date.now() - t0);
clearTimeout(kill);
await browser.close();

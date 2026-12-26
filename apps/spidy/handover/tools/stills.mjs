/* takes the pictures of the cover that show while the city loads: run against the dev server on 8794 */
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const {chromium} = require('/Users/ameghts/.npm/_npx/9833c18b2d85bc59/node_modules/playwright-core');
const out = '/Users/ameghts/Documents/GitHub/amegh.me/apps/spidy/src/realistic/swap/engine/core/stills/';
const browser = await chromium.launch({headless:true, channel:'chromium', args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-webgpu','--enable-features=WebGPU']});
for (const [shape, opts] of [['wide', {viewport:{width:1280,height:760}}], ['tall', {viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true}]].filter(s => s[0] === process.argv[2])) {
  const page = await browser.newPage(opts);
  await page.addInitScript(() => localStorage.setItem('spidy-entrance', String(Date.now())));
  await page.goto('http://localhost:8797/#test');
  await page.waitForFunction(() => window.__test && document.documentElement.classList.contains('ready'), null, {timeout: 40000});
  await page.waitForTimeout(3000);
  await page.keyboard.press('Backquote'); await page.waitForTimeout(400);
  const press = id => page.evaluate(i => document.querySelector(`[data-dev="${i}"]`)?.click(), id);
  await press('tab-world'); await page.waitForTimeout(150);
  await press('weather-clear');
  for (const hour of ['noon', 'dusk', 'night']) {
    await press(`hour-${hour}`);
    await page.waitForTimeout(hour === 'noon' ? 11000 : 6500);
    const style = await page.addStyleTag({content: 'body *{visibility:hidden!important} #sky{visibility:visible!important}'});
    await page.waitForTimeout(150);
    await page.screenshot({path: `${out}${shape}-${hour}.jpg`, type: 'jpeg', quality: shape === 'wide' ? 62 : 66});
    await style.evaluate(e => e.remove());
  }
  await page.close();
}
await browser.close();

/* turns the drawings of art.py into pictures: node draw.mjs in.json out-folder */
import {createRequire} from 'node:module';
import {mkdirSync, readFileSync} from 'node:fs';
const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const [from, to] = process.argv.slice(2);
mkdirSync(to, {recursive: true});
const browser = await chromium.launch(),
  page = await browser.newPage();
for (const {name, svg, w, h} of JSON.parse(readFileSync(from, 'utf8'))) {
  await page.setViewportSize({width: w, height: h});
  await page.setContent(`<body style="margin:0;overflow:hidden">${svg}`);
  await page.screenshot({path: `${to}/${name}.png`, omitBackground: true});
}
await browser.close();

/* makes art/*.webp: the live scene itself, bare of the page, for the still picture. Run with the built page served:
   node src/realistic/shoot.mjs http://localhost:8791/realistic.html /path/to/playwright-core/index.mjs */
import {mkdirSync, writeFileSync} from 'node:fs';

const [url, playwright] = process.argv.slice(2),
  {chromium} = await import(playwright),
  out = new URL('./art/', import.meta.url);
mkdirSync(out, {recursive: true});
const browser = await chromium.launch({
  headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu'],
});
for (const [shape, options] of [
  ['wide', {viewport: {width: 1280, height: 760}}],
  ['tall', {viewport: {width: 390, height: 844}, deviceScaleFactor: 2, isMobile: true, hasTouch: true}],
]) {
  const page = await (await browser.newContext(options)).newPage();
  await page.goto(url);
  await page.waitForFunction(() => window.__sample?.marks().all > 0, null, {timeout: 90000});
  for (const hour of ['noon', 'dusk', 'night']) {
    await page.evaluate(h => (window.__sample.setHour(h), window.__sample.setSky('clear')), hour);
    await page.waitForTimeout(4500);
    /* only the canvas: the card and the panel are laid over the picture by the page */
    await page.addStyleTag({
      content: 'body * { visibility: hidden !important } #sky { visibility: visible !important }',
    });
    const png = (await page.screenshot()).toString('base64');
    for (let quality = 0.82; ; quality -= 0.08) {
      const webp = await page.evaluate(
        async ([data, q]) => {
          const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob()),
            canvas = new OffscreenCanvas(picture.width, picture.height);
          canvas.getContext('2d').drawImage(picture, 0, 0);
          const blob = await canvas.convertToBlob({type: 'image/webp', quality: q});
          return Array.from(new Uint8Array(await blob.arrayBuffer()));
        },
        [png, quality],
      );
      if (webp.length > 118000 && quality > 0.3) continue;
      writeFileSync(new URL(`${hour}-${shape}.webp`, out), Buffer.from(webp));
      console.log(hour, shape, Math.round(webp.length / 1024), 'KB, quality', quality.toFixed(2));
      break;
    }
    await page.evaluate(() => document.head.lastElementChild.remove());
  }
  await page.context().close();
}
await browser.close();

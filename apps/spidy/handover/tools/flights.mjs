export default async ({page, press, wait, left, world, go}) => {
  const from = +(process.env.FROM || 0), to = +(process.env.TO || 4), tag = page.viewportSize().width < 800 ? 'p' : 'd';
  await wait(800);
  await world('clear', 'noon'); await wait(700);
  if (from) await go(['cover','oppam','trace','travalet','unitide','skills','experience','contact'][from], 3000);
  await press('tab-go');
  const cdp = await page.context().newCDPSession(page);
  const sheetPage = await page.context().browser().newPage({viewport: {width: 1600, height: 900}});
  await page.bringToFront();
  for (let leg = from; leg < to && left() > 7000; leg++) {
    const frames = [];
    let last = 0;
    const onFrame = f => { const t = f.metadata.timestamp; if (t - last >= 0.12) { last = t; frames.push(f.data); } cdp.send('Page.screencastFrameAck', {sessionId: f.sessionId}).catch(() => {}); };
    cdp.on('Page.screencastFrame', onFrame);
    await page.evaluate(() => { const g = window.__gap = {worst: 0, over: 0, at: 0, go: true}; let last = performance.now(), t0 = last; const beat = t => { const d = t - last; last = t; if (d > g.worst) { g.worst = d; g.at = t - t0; } if (d > 50) g.over++; if (g.go) requestAnimationFrame(beat); }; requestAnimationFrame(beat); });
    await cdp.send('Page.startScreencast', {format: 'jpeg', quality: 60, maxWidth: 400, maxHeight: 400});
    await press('next');
    await wait(4200);
    await cdp.send('Page.stopScreencast'); cdp.off('Page.screencastFrame', onFrame);
    const g = await page.evaluate(() => { window.__gap.go = false; return window.__gap; });
    console.log(tag, 'leg', leg, 'worst', Math.round(g.worst), '@', Math.round(g.at), 'over50', g.over, 'frames', frames.length);
    const cols = tag === 'p' ? 8 : 5, w = 1600 / cols;
    await sheetPage.setContent(`<body style="margin:0;background:#f0f;display:flex;flex-wrap:wrap;align-content:flex-start">${frames.slice(0, tag === 'p' ? 24 : 35).map(f => `<img src="data:image/jpeg;base64,${f}" style="width:${w - 2}px;margin:1px">`).join('')}</body>`);
    await sheetPage.screenshot({path: `${import.meta.dirname}/out/f-${tag}${leg}.jpg`, type: 'jpeg', quality: 80, fullPage: true});
    await page.bringToFront();
  }
};

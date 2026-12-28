export default async ({page, press, wait, left}) => {
  const ids = ['cover','oppam','trace','travalet','unitide','skills','experience','contact'];
  const n = 8, from = +(process.env.FROM || 0), to = +(process.env.TO || 8);
  await wait(3000);
  for (let i = from; i < to && left() > 6000; i++) {
    if (i) { await press('tab-go'); await wait(80); await press('stop-' + ids[i]); await wait(4200); }
    console.log(await page.evaluate(i => {
      const T = window.__test, r = window.__renderer, scene = T.hero.root.parent;
      T.stop();
      r.info.autoReset = false;
      const count = () => { r.info.reset(); T.shot(() => {}); return [r.info.render.drawCalls, r.info.render.triangles]; };
      T.step(1); count(); const all = count();
      const rows = {};
      scene.children.forEach((c, k) => {
        if (!c.visible || c.isLight) return;
        c.visible = false; const w = count(); c.visible = true;
        const still = w;
        const name = (c.name || c.type) + (c.userData.far ? '*' : '') + (c.isBatchedMesh ? ':far' : '') + (c.name ? '' : '#' + k);
        const d = [all[0] - still[0], all[1] - still[1]];
        if (d[1] > 3000 || d[0] > 2) { const e = rows[name] ||= [0, 0]; e[0] += d[0]; e[1] += d[1]; }
      });
      r.info.autoReset = true; T.start();
      const list = Object.entries(rows).sort((a, b) => b[1][1] - a[1][1]).slice(0, 16).map(([k, v]) => `${k} ${v[0]}c ${Math.round(v[1] / 1000)}k`);
      return `STOP ${i}: ${all[0]} calls ${Math.round(all[1] / 1000)}k | ` + list.join(' | ');
    }, i));
  }
};

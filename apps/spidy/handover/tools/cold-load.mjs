/* node load.mjs desktop|phone [dump] : cold load of the built site, every WGSL function salted */
import {writeFileSync, mkdirSync} from 'node:fs';
import {chromium} from '/Users/ameghts/.npm/_npx/9833c18b2d85bc59/node_modules/playwright-core/index.mjs';
import {ARGS, phoneCtx, deskCtx} from './cold.mjs';
const [mode, dump] = process.argv.slice(2), P = import.meta.dirname;
const b = await chromium.launch({headless: true, channel: 'chromium', args: ARGS});
const kill = setTimeout(() => { console.log('TIME'); b.close().then(() => process.exit()); }, 36000);
const c = await b.newContext(mode === 'phone' ? phoneCtx : deskCtx);
await c.addInitScript(({salt, dump}) => {
  localStorage.setItem('spidy-entrance', String(Date.now()));
  const R = window.__r = {mods: 0, chars: 0, pipes: [], long: [], still: 0, ready: 0, gap: 0, gapAt: 0};
  let last = 0;
  const beat = t => { const root = document.documentElement;
    if (!R.still) { const i = document.querySelector('img[data-still]'); if (i && i.style.opacity === '1') R.still = Math.round(t); }
    if (!R.ready && root?.classList.contains('ready')) R.ready = Math.round(t);
    if (last && t - last > R.gap) { R.gap = Math.round(t - last); R.gapAt = Math.round(last); }
    last = t; requestAnimationFrame(beat); };
  requestAnimationFrame(beat);
  new PerformanceObserver(l => { for (const e of l.getEntries()) R.long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({type: 'longtask', buffered: true});
  const D = GPUDevice.prototype, m = D.createShaderModule, codes = new WeakMap();
  D.createShaderModule = function (d) { let k = 0; const code = d.code.replace(/(@(?:vertex|fragment|compute)[^{]*?fn\s+\w+\s*\([^{]*\{)/g, a => { k++; return a + '\nvar salt_' + k + ' : f32 = ' + (salt + k * 1e-6).toFixed(7) + ';\nif (salt_' + k + ' > 2.0) { salt_' + k + ' = 0.0; }\n'; });
    R.mods++; R.chars += code.length; const h = m.call(this, {...d, code}); codes.set(h, d.code); return h; };
  for (const n of ['createRenderPipeline', 'createRenderPipelineAsync', 'createComputePipeline', 'createComputePipelineAsync']) {
    const f = D[n];
    D[n] = function (d) { const code = codes.get(d.fragment?.module) || '', t0 = performance.now(), out = f.call(this, d);
      const row = {label: d.label, at: Math.round(t0), ms: -1, len: code.length, vlen: (codes.get(d.vertex?.module) || '').length, fmt: d.fragment?.targets?.[0]?.format, ms4: d.multisample?.count || 1, sync: !n.endsWith('Async')};
      if (dump) row.code = code;
      R.pipes.push(row);
      if (out?.then) out.then(() => row.ms = Math.round(performance.now() - t0)); return out; };
  }
}, {salt: Math.random() * 0.5 + 0.1, dump: !!dump});
const p = await c.newPage(), errors = [];
p.on('pageerror', e => errors.push(e.message.slice(0, 200)));
p.on('console', m => ['error', 'warning'].includes(m.type()) && !m.text().includes('"uv"') && errors.push(m.text().slice(0, 200)));
const cdp = process.env.PROF ? await c.newCDPSession(p) : null;
if (cdp) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', {interval: 1000}); await cdp.send('Profiler.start'); }
await p.goto('http://localhost:8801/');
await p.waitForFunction(() => window.__r.ready, null, {timeout: 30000}).catch(() => errors.push('never ready'));
await p.waitForTimeout(6000);
const r = await p.evaluate(() => window.__r);
if (cdp) writeFileSync(P + '/prof.json', JSON.stringify((await cdp.send('Profiler.stop')).profile));
const full = Math.max(...r.pipes.map(x => x.at + Math.max(0, x.ms)));
console.log(mode, 'still', r.still, 'ready', r.ready, 'last pipeline done', full, 'pipelines', r.pipes.length, 'modules', r.mods, 'kchars', Math.round(r.chars / 1000), 'longest task', Math.max(0, ...r.long.map(l => l[1])), 'long>200', JSON.stringify(r.long.filter(l => l[1] > 200)), 'longest frame gap', r.gap, '@', r.gapAt);
console.log(errors.slice(0, 5).join('\n'));
if (dump) {
  mkdirSync(P + '/sh', {recursive: true});
  const seen = new Map();
  r.pipes.forEach((x, i) => { if (!seen.has(x.code)) { seen.set(x.code, i); writeFileSync(P + `/sh/${x.len}-${i}.wgsl`, x.code); } });
  r.pipes.forEach(x => delete x.code);
}
writeFileSync(P + `/load-${mode}${dump ? '-dump' : ''}.json`, JSON.stringify(r.pipes));
if (!dump) await p.screenshot({path: P + `/load-${mode}.png`});
clearTimeout(kill);
await b.close();

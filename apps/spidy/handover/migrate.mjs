/* Puts the realistic version in the place of the old one. Run it from apps/spidy: node handover/migrate.mjs
   It moves files only; it commits nothing. What it does is written in handover/HANDOVER.md, step 2 */
import {existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {dirname, join, relative, resolve} from 'node:path';

const root = process.cwd(),
  src = join(root, 'src'),
  swap = join(src, 'realistic/swap');
if (!existsSync(swap)) throw new Error('Run it from apps/spidy, before src/realistic/swap is gone.');

const walk = dir =>
  readdirSync(dir, {withFileTypes: true}).flatMap(e => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
const isCode = f => /\.tsx?$/.test(f),
  bare = f => f.replace(/\.tsx?$/, '');

/* the two helpers at the top of swap/ get a home in the engine */
const home = rel => ({'shared.ts': 'engine/core/shared.ts', 'points.ts': 'engine/lib/points.ts'})[rel] ?? rel;
/** imports written the way the lint rules want them: by @/ from elsewhere, by a short path inside one stop */
function tidy(text, from, rel) {
  const stop = /^stops\/[^/]+\//.exec(rel)?.[0];
  return text.replace(/(from|import)(\s*\(?\s*)'(\.{1,2}\/[^']+|@\/[^']+)'/g, (all, word, gap, name) => {
    let to = name.startsWith('@/') ? name.slice(2) : relative(swap, resolve(dirname(from), name));
    to = home(to + '.ts') === to + '.ts' ? to : bare(home(to + '.ts'));
    if (stop && to.startsWith(stop)) {
      const near = relative(dirname(rel), to);
      return `${word}${gap}'${near.startsWith('.') ? near : './' + near}'`;
    }
    if (name.startsWith('./') && dirname(home(rel)) === dirname(to)) return all;
    return `${word}${gap}'@/${to}'`;
  });
}

const kept = [],
  replaced = [],
  added = [];
for (const from of walk(swap)) {
  const rel = relative(swap, from),
    to = join(src, home(rel));
  let text = isCode(from) ? readFileSync(from, 'utf8') : null;
  if (text !== null) {
    text = text.replaceAll('@/realistic/swap/', '@/');
    /* a swap that builds on the file it replaces: that file stays beside it as X.base.ts */
    const own = '@/' + bare(rel),
      names = [own, own.replace(/\/index$/, '')],
      uses = names.filter(n => text.includes(`'${n}'`));
    if (existsSync(to) && uses.length) {
      const base = bare(to) + '.base' + to.slice(bare(to).length);
      renameSync(to, base);
      for (const n of uses) text = text.replaceAll(`'${n}'`, `'${own}.base'`);
      kept.push(rel);
    } else (existsSync(to) ? replaced : added).push(rel);
    text = tidy(text, from, rel);
    /* tests run without a window */
    if (rel === 'engine/core/quality.ts') text = text.replace('Object.assign(window,', 'Object.assign(globalThis,');
  } else (existsSync(to) ? replaced : added).push(rel);
  mkdirSync(dirname(to), {recursive: true});
  if (text === null) renameSync(from, to);
  else writeFileSync(to, text);
}
rmSync(swap, {recursive: true});
/* the materials are node materials now, so one old cast needs a step between */
const stage = join(src, 'features/festivals/stage.base.ts');
if (existsSync(stage))
  writeFileSync(
    stage,
    readFileSync(stage, 'utf8').replace(
      'stars.body.material as THREE.MeshBasicMaterial;',
      'stars.body.material as unknown as THREE.MeshBasicMaterial;',
    ),
  );

/* what is left in src/realistic and still used by the site stays; the one-stop sample goes */
const find = (importer, name) => {
  const at = name.startsWith('@/') ? join(src, name.slice(2)) : name.startsWith('.') ? resolve(dirname(importer), name) : null;
  if (!at) return null;
  return [at, at + '.ts', at + '.tsx', join(at, 'index.ts'), join(at, 'index.tsx')].find(f => existsSync(f) && statSync(f).isFile()) ?? null;
};
const seen = new Set(),
  todo = walk(src).filter(f => isCode(f) && !f.startsWith(join(src, 'realistic')));
while (todo.length) {
  const f = todo.pop();
  if (seen.has(f)) continue;
  seen.add(f);
  if (!isCode(f)) continue;
  for (const [, name] of readFileSync(f, 'utf8').matchAll(/(?:from|import)\s*\(?\s*'([^']+)'/g)) {
    const to = find(f, name.split('?')[0]);
    if (to) todo.push(to);
  }
}
const gone = walk(join(src, 'realistic')).filter(f => !seen.has(f) && !f.endsWith('.d.ts'));
gone.forEach(f => rmSync(f));
for (const f of ['realistic.html', 'rain-lab.html', 'vite.realistic.config.ts']) rmSync(join(root, f), {force: true});

/* one copy of three for the site and for its add-ons: the one with the new renderer */
const config = join(root, 'vite.config.ts'),
  old = "resolve: {alias: {'@': fileURLToPath(new URL('./src', import.meta.url))}},",
  text = readFileSync(config, 'utf8');
if (!text.includes(old)) throw new Error('vite.config.ts has changed: set the two aliases by hand, see HANDOVER.md');
writeFileSync(
  config,
  text.replace(
    old,
    `resolve: {
    /* one copy of three for the site and for its add-ons: the one with WebGPURenderer */
    alias: [
      {find: /^three$/, replacement: 'three/webgpu'},
      {find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url))},
    ],
  },
  optimizeDeps: {include: ['three/webgpu', 'three/tsl']},`,
  ),
);
console.log(`replaced ${replaced.length}, added ${added.length}, kept as .base ${kept.length}, sample files removed ${gone.length}`);
console.log('kept as .base:\n  ' + kept.join('\n  '));

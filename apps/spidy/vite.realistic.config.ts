/* the whole site on three's WebGPURenderer, without editing a file of it. See src/realistic/README.md */
import {existsSync} from 'node:fs';
import {join, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import type {Plugin} from 'vite';
import {defineConfig} from 'vite';
import base from './vite.config';

const src = fileURLToPath(new URL('./src', import.meta.url)),
  swaps = join(src, 'realistic', 'swap');

/** an import that lands on src/X gets src/realistic/swap/X when that file exists. The swap itself may import the
    original, so it can keep most of it */
const overlay = (): Plugin => ({
  name: 'realistic-overlay',
  enforce: 'pre',
  async resolveId(source, importer, options) {
    if (!importer || source.startsWith('\0') || source.includes('?')) return null;
    const found = await this.resolve(source, importer, {...options, skipSelf: true});
    if (!found || found.external || found.id.includes('?')) return null;
    const rel = relative(src, found.id);
    if (rel.startsWith('..') || rel.startsWith('realistic')) return null;
    const swap = resolve(swaps, rel);
    if (!existsSync(swap) || importer.split('?')[0] === swap) return null;
    return swap;
  },
});

export default defineConfig({
  ...base,
  plugins: [overlay(), ...(base.plugins ?? [])],
  cacheDir: 'node_modules/.vite-realistic',
  resolve: {
    /* one copy of three for the site and for examples/jsm alike */
    alias: [
      {find: /^three$/, replacement: 'three/webgpu'},
      {find: '@', replacement: src},
    ],
  },
  optimizeDeps: {include: ['three/webgpu', 'three/tsl']},
  /* a test run asks for a server that does not reload the page under it when a file is saved */
  server: {port: 8794, strictPort: true, host: true, ...(process.env.STILL_SERVER ? {hmr: false, watch: null} : {})},
  preview: {port: 8794, strictPort: true, host: true},
  build: {...base.build, rollupOptions: {input: ['index.html']}},
});

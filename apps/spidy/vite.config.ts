import {existsSync, readFileSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import react from '@vitejs/plugin-react';
import type {Plugin} from 'vite';
import {defineConfig} from 'vitest/config';
import {pack} from './src/engine/lib/heroPack.ts';

/** Tags that need the full public address are left out while VITE_SITE_URL is empty. */
const addressTags = (): Plugin => {
  let site = '';
  return {
    name: 'address-tags',
    configResolved(config) {
      site = config.env.VITE_SITE_URL ?? '';
    },
    transformIndexHtml: {
      order: 'pre',
      handler: html =>
        site
          ? html
          : html
              .split('\n')
              .filter(line => !line.includes('%VITE_SITE_URL%') && !line.includes('og:image:'))
              .join('\n'),
    },
  };
};

/** `file?gz` is the address of a gzip copy. Servers do not compress unknown kinds of file (hero.bin) themselves, so the
    build does, and the browser unpacks it. `hero.bin?packed` is put in a better order first (heroPack.ts). Development
    serves the file as it is */
const gzipFile = (): Plugin => {
  let build = false;
  return {
    name: 'gzip-file',
    enforce: 'pre',
    configResolved(config) {
      build = config.command === 'build';
    },
    load(id) {
      const [file, how] = id.split('?') as [string, string?];
      if (how !== 'gz' && how !== 'packed') return;
      if (!build) return `export {default} from ${JSON.stringify(file + '?url')};`;
      this.addWatchFile(file);
      /* not named .gz: some servers would then decode it for us, and others not */
      const name = file.slice(file.lastIndexOf('/') + 1).replace(/\.(\w+)$/, how === 'gz' ? '.$1z' : '-packed.$1z'),
        source = readFileSync(file),
        ref = this.emitFile({type: 'asset', name, source: gzipSync(how === 'gz' ? source : pack(source), {level: 9})});
      return `export default import.meta.ROLLUP_FILE_URL_${ref};`;
    },
  };
};

/** `%TUNNEL%` in index.html: the address of the worker that draws the loader, which starts it before any other code */
const tunnel = (): Plugin => ({
  name: 'tunnel',
  transformIndexHtml: {
    order: 'post',
    handler(html, {bundle}) {
      if (!html.includes('%TUNNEL%')) return;
      const built = Object.keys(bundle ?? {}).find(name => /portal\.worker-.*\.js$/.test(name));
      if (bundle && !built) throw new Error('the worker of the loader is not in the build');
      return html.replace('%TUNNEL%', built ? `/${built}` : '/src/features/arrival/portal.worker.ts');
    },
  },
});

/** In development a wrong address gets 404.html with status 404, as Cloudflare does in production. */
const lostPage = (): Plugin => ({
  name: 'lost-page',
  apply: 'serve',
  configureServer(server) {
    const {root, publicDir} = server.config;
    const isFile = (path: string) => existsSync(path) && statSync(path).isFile();
    server.middlewares.use((req, res, next) => {
      const path = (req.url ?? '/').split(/[?#]/)[0]!;
      /* pages, and what Vite serves under names of its own */
      if (req.method !== 'GET' || /^\/($|bugle$|@|__|node_modules\/)/.test(path)) return next();
      let name = path;
      try {
        name = decodeURIComponent(path);
      } catch {
        /* not a real escape: no file has such a name */
      }
      if (!name.includes('\0') && [root, publicDir].some(dir => isFile(join(dir, name)))) return next();
      server
        .transformIndexHtml('/404.html', readFileSync(join(root, '404.html'), 'utf8'))
        .then(html => {
          res.writeHead(404, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache'});
          res.end(html);
        })
        .catch(next);
    });
  },
});

export default defineConfig({
  plugins: [addressTags(), gzipFile(), tunnel(), lostPage(), react()],
  resolve: {
    /* one copy of three for the site and for its add-ons: the one with WebGPURenderer */
    alias: [
      {find: /^three$/, replacement: 'three/webgpu'},
      {find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url))},
    ],
  },
  optimizeDeps: {include: ['three/webgpu', 'three/tsl']},
  server: {port: 8766, host: true},
  preview: {port: 8766, host: true},
  test: {setupFiles: './src/test-setup.ts'},
  build: {
    chunkSizeWarningLimit: 800,
    /* the city, the résumé as a newspaper, and the page for wrong addresses */
    rollupOptions: {input: ['index.html', 'bugle.html', '404.html']},
  },
});

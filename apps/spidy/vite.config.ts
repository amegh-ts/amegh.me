import {fileURLToPath} from 'node:url';
import react from '@vitejs/plugin-react';
import type {Plugin} from 'vite';
import {defineConfig} from 'vitest/config';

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

export default defineConfig({
  plugins: [addressTags(), react()],
  resolve: {alias: {'@': fileURLToPath(new URL('./src', import.meta.url))}},
  server: {port: 8766, host: true},
  preview: {port: 8766, host: true},
  test: {setupFiles: './src/test-setup.ts'},
  build: {
    chunkSizeWarningLimit: 800,
    /* the city, the résumé as a newspaper, and the page for wrong addresses */
    rollupOptions: {input: ['index.html', 'bugle.html', '404.html']},
  },
});

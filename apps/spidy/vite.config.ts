import react from '@vitejs/plugin-react';
import {defineConfig, type Plugin} from 'vite';

/** Tags that need the full public address are left out while VITE_SITE_URL is empty. */
const addressTags = (): Plugin => {
  let site = '';
  return {
    name: 'address-tags',
    configResolved(config) { site = config.env.VITE_SITE_URL ?? ''; },
    transformIndexHtml: {
      order: 'pre',
      handler: html => site ? html : html.split('\n').filter(line => !line.includes('%VITE_SITE_URL%') && !line.includes('og:image:')).join('\n'),
    },
  };
};

export default defineConfig({
  plugins: [addressTags(), react()],
  server: {port: 8766, host: true},
  preview: {port: 8766, host: true},
  build: {chunkSizeWarningLimit: 800},
});

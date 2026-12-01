// Vite build for lobby.amegh.me: one page that mounts the canvas game.
//
//   pnpm dev           page only, demo mode with simulated visitors (no server)
//   pnpm dev:worker    build + wrangler dev: real multiplayer on http://localhost:8787
//   pnpm build         dist/, served by the Worker's static assets
import { defineConfig } from "vite";

export default defineConfig({
  build: { outDir: "dist", emptyOutDir: true },
  server: { port: 5174, host: true },
  preview: { port: 5174, host: true },
});

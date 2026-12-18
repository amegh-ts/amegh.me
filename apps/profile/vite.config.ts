// Vite build for amegh.me, a static site written in React and TypeScript.
//
// Pages are React components in src/pages. At build time they are rendered to
// plain HTML (see scripts/prerender.mjs), so every page reaches browsers and
// search engines as complete HTML and only a small script ships.
//
//   npm run dev      dev server that renders pages on request
//   npm run build    client build -> dist/, server build -> dist-ssr/, then prerender
import { defineConfig, type Plugin } from "vite";
import fs from "node:fs";
import path from "node:path";

// Serves pages in dev by rendering the same components used at build time.
function pagesDev(): Plugin {
  return {
    name: "amegh-pages-dev",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.method !== "GET" && req.method !== "HEAD") return next();
        const raw = (req.url ?? "/").split("?")[0];
        if (path.extname(raw) || raw.startsWith("/@") || raw.startsWith("/node_modules/")) return next();
        const route = raw.length > 1 ? raw.replace(/\/$/, "") : "/";
        try {
          const mod = await server.ssrLoadModule("/src/entry-server.tsx");
          const known = (mod.routes as string[]).includes(route);
          const { head, body } = mod.render(known ? route : "/404");
          let html = fs.readFileSync(path.resolve("index.html"), "utf8");
          html = await server.transformIndexHtml(raw, html);
          html = html.replace("<!--app-head-->", () => head).replace("<!--app-html-->", () => body);
          res.statusCode = known ? 200 : 404;
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          res.end(html);
        } catch (e) {
          server.ssrFixStacktrace(e as Error);
          next(e);
        }
      });
    },
  };
}

// Serves clean URLs (/about, /work/oppam) from dist/ in preview, like Cloudflare does.
function cleanUrlsPreview(): Plugin {
  return {
    name: "amegh-clean-urls",
    configurePreviewServer(server) {
      server.middlewares.use((req, _res, next) => {
        const [p, q = ""] = (req.url ?? "/").split("?");
        if (p !== "/" && !path.extname(p)) {
          const clean = p.replace(/\/$/, "");
          if (fs.existsSync(path.resolve("dist", "." + clean + ".html"))) req.url = clean + ".html" + (q ? "?" + q : "");
        }
        next();
      });
    },
  };
}

export default defineConfig(({ isSsrBuild }) => ({
  appType: "custom",
  plugins: [pagesDev(), cleanUrlsPreview()],
  build: {
    outDir: isSsrBuild ? "dist-ssr" : "dist",
    emptyOutDir: true,
    copyPublicDir: !isSsrBuild,
    assetsInlineLimit: 0,
  },
  server: { port: 8765, host: true },
  preview: { port: 8765, host: true },
}));

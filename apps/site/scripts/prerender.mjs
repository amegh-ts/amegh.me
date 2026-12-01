// Last build step. Renders every page with the server bundle (dist-ssr), fills the
// HTML template Vite built (dist/index.html), inlines the stylesheet so there is no
// render-blocking CSS request, and writes sitemap.xml from src/data/pages.ts.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const dist = path.resolve("dist");
const { render, routes, pages, SITE } = await import(pathToFileURL(path.resolve("dist-ssr/entry-server.js")).href);

let template = fs.readFileSync(path.join(dist, "index.html"), "utf8");

for (const [tag, href] of template.matchAll(/<link rel="stylesheet"[^>]*href="\/([^"]+\.css)"[^>]*>/g).map((m) => [m[0], m[1]])) {
  const file = path.join(dist, href);
  const css = fs.readFileSync(file, "utf8").trim();
  template = template.replace(tag, () => `<style>${css}</style>`);
  fs.rmSync(file);
}

for (const route of routes) {
  const { head, body } = render(route);
  const html = template.replace("<!--app-head-->", () => head).replace("<!--app-html-->", () => body);
  const out = path.join(dist, route === "/" ? "index.html" : route.slice(1) + ".html");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
}

const urls = Object.entries(pages)
  .filter(([, p]) => !p.noindex)
  .map(([route, p]) => `  <url>\n    <loc>${SITE}${route === "/" ? "/" : route}</loc>\n    <lastmod>${p.modified.slice(0, 10)}</lastmod>\n  </url>`)
  .join("\n");
fs.writeFileSync(
  path.join(dist, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
);

console.log(`prerendered ${routes.length} pages`);

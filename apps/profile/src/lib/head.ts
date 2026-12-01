// Builds each page's <head> contents: meta, Open Graph, Twitter, icons, JSON-LD.
// The stylesheet and script tags are added by Vite in index.html.
import { SITE } from "../data/site";
import { jsonLd, url, OG_IMAGE } from "./jsonld";
import type { Page } from "../types";

const OG_ALT = "Amegh T S, Full-Stack Developer: I build products end-to-end, from database to interface.";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

export function head(route: string, p: Page): string {
  const ogType = p.kind === "home" || p.kind === "about" ? "profile" : p.kind === "case" ? "article" : "website";
  const ogTitle = p.ogTitle || p.title;
  const ogDesc = p.ogDescription || p.description;
  const lines = [
    `<title>${esc(p.title)}</title>`,
    `<meta name="description" content="${esc(p.description)}">`,
    `<meta name="author" content="Amegh T S">`,
    `<meta name="robots" content="${p.noindex ? "noindex, follow" : "index, follow, max-image-preview:large"}">`,
    p.noindex ? "" : `<link rel="canonical" href="${url(route)}">`,
    ``,
    `<meta property="og:type" content="${ogType}">`,
    p.kind === "case" ? `<meta property="article:published_time" content="${p.created}">` : "",
    p.kind === "case" ? `<meta property="article:modified_time" content="${p.modified}">` : "",
    p.kind === "case" ? `<meta property="article:author" content="${SITE}/about">` : "",
    `<meta property="og:site_name" content="Amegh">`,
    `<meta property="og:locale" content="en_IN">`,
    p.noindex ? "" : `<meta property="og:url" content="${url(route)}">`,
    `<meta property="og:title" content="${esc(ogTitle)}">`,
    `<meta property="og:description" content="${esc(ogDesc)}">`,
    `<meta property="og:image" content="${OG_IMAGE}">`,
    `<meta property="og:image:type" content="image/png">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${esc(OG_ALT)}">`,
    p.kind === "home" ? `<meta property="profile:first_name" content="Amegh">\n<meta property="profile:last_name" content="T S">` : "",
    ``,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${esc(ogTitle)}">`,
    `<meta name="twitter:description" content="${esc(p.twitterDescription || ogDesc)}">`,
    `<meta name="twitter:image" content="${OG_IMAGE}">`,
    `<meta name="twitter:image:alt" content="${esc(OG_ALT)}">`,
    ``,
    `<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">`,
    `<meta name="theme-color" content="#000000" media="(prefers-color-scheme: dark)">`,
    `<link rel="icon" href="/favicon.ico" sizes="any">`,
    `<link rel="icon" href="/favicon.svg" type="image/svg+xml">`,
    `<link rel="apple-touch-icon" href="/apple-touch-icon.png">`,
    `<link rel="manifest" href="/site.webmanifest">`,
    ``,
    jsonLd(route, p),
    `<link rel="preload" href="/fonts/bricolage-grotesque-latin.woff2" as="font" type="font/woff2" crossorigin>`,
    `<script type="speculationrules">{"prerender":[{"where":{"and":[{"href_matches":"/*"},{"not":{"href_matches":"/*.*"}}]},"eagerness":"moderate"}]}</script>`,
  ];
  return lines.filter((l) => l !== "").join("\n");
}

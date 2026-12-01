// Build-time entry: turns a route into the page's <head> tags and body HTML.
// Used by scripts/prerender.mjs for the build and by the dev server in vite.config.ts.
import { renderToStaticMarkup } from "react-dom/server";
import type { ComponentType } from "react";
import { pages } from "./data/pages";
import { head } from "./lib/head";
import Home from "./pages/Home";
import About from "./pages/About";
import Work from "./pages/Work";
import NotFound from "./pages/NotFound";
import Oppam from "./pages/work/Oppam";
import ClubTravalet from "./pages/work/ClubTravalet";
import FinanceApp from "./pages/work/FinanceApp";
import UniTide from "./pages/work/UniTide";

export { pages } from "./data/pages";
export { person } from "./data/person";
export { SITE } from "./data/site";

const components: Record<string, ComponentType> = {
  "/": Home,
  "/about": About,
  "/work": Work,
  "/work/oppam": Oppam,
  "/work/club-travalet": ClubTravalet,
  "/work/finance-app": FinanceApp,
  "/work/unitide": UniTide,
  "/404": NotFound,
};

export const routes = Object.keys(components);

export function render(route: string): { head: string; body: string } {
  const Page = components[route];
  const page = pages[route];
  if (!Page || !page) throw new Error(`No page for ${route}`);
  const body = renderToStaticMarkup(<Page />)
    // React hoists a preload link for images with srcSet; the stylesheet and markup already cover it.
    .replace(/<link rel="preload" as="image"[^>]*>/g, "")
    .replace(/ srcSet=/g, " srcset=")
    // Keep apostrophes readable in the HTML source.
    .replace(/&#x27;/g, "'");
  return { head: head(route, page), body };
}

// Structured data (JSON-LD) for each page kind.
import { SITE } from "../data/site";
import { person } from "../data/person";
import { pages } from "../data/pages";
import type { Crumb, Page } from "../types";

// Change ?v= whenever og-image.png changes, so LinkedIn, WhatsApp and caches fetch the new one.
export const OG_IMAGE = `${SITE}/og-image.png?v=2`;

export const url = (route: string) => (route === "/" ? `${SITE}/` : SITE + route);

const authorRef = { "@type": "Person", "@id": person["@id"], name: person.name, url: person.url };

function breadcrumbLd(crumbs: Crumb[], route: string) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map(([name, href], i) => ({
      "@type": "ListItem",
      position: i + 1,
      name,
      item: href ? url(href) : url(route),
    })),
  };
}

export function jsonLd(route: string, p: Page): string {
  const graph: object[] = [];
  const crumbs = p.crumbs ?? [];
  if (p.kind === "home") {
    graph.push(
      {
        "@type": "WebSite",
        "@id": `${SITE}/#website`,
        url: `${SITE}/`,
        name: "Amegh",
        alternateName: person.alternateName,
        inLanguage: "en",
        publisher: { "@id": person["@id"] },
      },
      {
        "@type": "WebPage",
        "@id": `${SITE}/#webpage`,
        url: `${SITE}/`,
        name: p.title,
        dateModified: p.modified,
        isPartOf: { "@id": `${SITE}/#website` },
        about: { "@id": person["@id"] },
        primaryImageOfPage: person.image,
      },
      person
    );
  } else if (p.kind === "about") {
    graph.push(
      {
        "@type": "ProfilePage",
        "@id": `${url(route)}#profilepage`,
        url: url(route),
        name: p.title,
        dateCreated: p.created,
        dateModified: p.modified,
        isPartOf: { "@id": `${SITE}/#website` },
        mainEntity: person,
      },
      breadcrumbLd(crumbs, route)
    );
  } else if (p.kind === "work") {
    const cases = Object.entries(pages).filter(([, c]) => c.kind === "case");
    graph.push(
      {
        "@type": "CollectionPage",
        "@id": `${url(route)}#page`,
        url: url(route),
        name: p.title,
        dateModified: p.modified,
        isPartOf: { "@id": `${SITE}/#website` },
        author: authorRef,
        mainEntity: {
          "@type": "ItemList",
          itemListElement: cases.map(([r, c], i) => ({ "@type": "ListItem", position: i + 1, url: url(r), name: c.name })),
        },
      },
      breadcrumbLd(crumbs, route)
    );
  } else if (p.kind === "case") {
    graph.push(
      {
        "@type": "Article",
        "@id": `${url(route)}#article`,
        headline: p.title,
        description: p.description,
        url: url(route),
        mainEntityOfPage: url(route),
        datePublished: p.created,
        dateModified: p.modified,
        image: OG_IMAGE,
        author: authorRef,
        publisher: authorRef,
        isPartOf: { "@id": `${SITE}/#website` },
      },
      breadcrumbLd(crumbs, route)
    );
  }
  if (!graph.length) return "";
  const data = JSON.stringify({ "@context": "https://schema.org", "@graph": graph }, null, 2);
  return `<script type="application/ld+json">\n${data}\n</script>`;
}

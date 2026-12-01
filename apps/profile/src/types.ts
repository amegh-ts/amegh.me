export type Crumb = [name: string, href?: string];

export type PageKind = "home" | "about" | "work" | "case" | "404";

export interface Page {
  kind: PageKind;
  title: string;
  description: string;
  /** Short name, used for case studies in the work list. */
  name?: string;
  ogTitle?: string;
  ogDescription?: string;
  twitterDescription?: string;
  crumbs?: Crumb[];
  /** ISO 8601 with time zone. */
  created?: string;
  /** ISO 8601 with time zone. Feeds dateModified, article:modified_time and sitemap lastmod. */
  modified: string;
  noindex?: boolean;
}

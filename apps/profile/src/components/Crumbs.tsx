import { pages } from "../data/pages";

export function Crumbs({ route }: { route: string }) {
  const crumbs = pages[route]?.crumbs;
  if (!crumbs) return null;
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <ol>
        {crumbs.map(([name, href]) =>
          href ? (
            <li key={name}>
              <a href={href}>{name}</a>
            </li>
          ) : (
            <li key={name} aria-current="page">
              {name}
            </li>
          )
        )}
      </ol>
    </nav>
  );
}

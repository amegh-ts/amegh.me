export function Nav({ route }: { route: string }) {
  const home = route === "/";
  const items: [string, string][] = [
    ["About", "/about"],
    ["Work", home ? "#work" : "/work"],
    ["Experience", home ? "#experience" : "/about#experience"],
  ];
  return (
    <div className="nav">
      <a className="brand" href="/">Amegh</a>
      <nav aria-label="Main">
        {items.map(([label, href]) => (
          <a key={label} href={href} aria-current={href === route ? "page" : undefined}>
            {label}
          </a>
        ))}
        <a className="btn" href="mailto:hey@amegh.me">Email me</a>
      </nav>
    </div>
  );
}

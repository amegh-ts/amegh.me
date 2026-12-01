const items = (home: boolean): [string, string][] => [
  ["About", "/about"],
  ["Work", home ? "#work" : "/work"],
  ["Experience", home ? "#experience" : "/about#experience"],
  ["Contact", "#contact"],
];

export function Nav({ route }: { route: string }) {
  const home = route === "/";
  return (
    <div className="nav">
      <a href="/">Amegh</a>
      <nav aria-label="Main">
        {items(home).map(([label, href]) => (
          <a key={label} href={href} aria-current={href === route ? "page" : undefined}>
            {label}
          </a>
        ))}
      </nav>
    </div>
  );
}

export function Footer({ route }: { route: string }) {
  return (
    <footer>
      <span>Amegh T S, Kozhikode, Kerala</span>
      {route === "/" ? <a href="/about">About Amegh</a> : <a href="/">amegh.me</a>}
    </footer>
  );
}

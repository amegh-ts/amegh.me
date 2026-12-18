export function Footer({ route }: { route: string }) {
  return (
    <footer>
      <div className="fcols">
        <div>
          <p className="fh">Pages</p>
          <ul>
            <li><a href="/">Home</a></li>
            <li><a href="/about">About</a></li>
            <li><a href="/work">Work</a></li>
            <li><a href="/work/oppam">Oppam</a></li>
          </ul>
        </div>
        <div>
          <p className="fh">Elsewhere</p>
          <ul>
            <li><a href="https://www.linkedin.com/in/amegh-ts/" target="_blank" rel="noopener me">LinkedIn</a></li>
            <li><a href="https://github.com/amegh-ts" target="_blank" rel="noopener me">GitHub</a></li>
            <li><a href="https://x.com/amegh_t" target="_blank" rel="noopener me">X</a></li>
            <li><a href="https://dev.to/ameghts" target="_blank" rel="noopener me">Dev.to</a></li>
          </ul>
        </div>
        <div>
          <p className="fh">Also known as</p>
          <ul><li>Amegh T S</li><li>ameghts</li><li>amegh-ts</li></ul>
        </div>
        <div>
          <p className="fh">Based in</p>
          <ul><li>Kozhikode, Kerala</li><li>India</li></ul>
        </div>
      </div>
      <p className="fine">{route === "/" ? "Amegh T S, full-stack developer." : <a href="/">amegh.me</a>}</p>
    </footer>
  );
}

/* legs are split in two sets so they can step in turn */
export const SpiderMark = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <g className="a">
      <path d="M11 14 5 9 2 12" />
      <path d="M11 20l-5 4v4" />
      <path d="M22 17h6l2 4" />
    </g>
    <g className="b">
      <path d="M10 17H4l-2 4" />
      <path d="M21 14l6-5 3 3" />
      <path d="M21 20l5 4v4" />
    </g>
    <ellipse cx="16" cy="18" rx="7" ry="7.5" />
    <circle className="e" cx="13.4" cy="16.4" r="1.9" />
    <circle className="e" cx="18.6" cy="16.4" r="1.9" />
  </svg>
);

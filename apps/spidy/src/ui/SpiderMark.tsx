const SET_A = (
  <>
    <path d="M11 14 5 9 2 12" />
    <path d="M11 20l-5 4v4" />
    <path d="M22 17h6l2 4" />
  </>
);
const SET_B = (
  <>
    <path d="M10 17H4l-2 4" />
    <path d="M21 14l6-5 3 3" />
    <path d="M21 20l5 4v4" />
  </>
);
const BODY = (
  <>
    <ellipse cx="16" cy="18" rx="7" ry="7.5" />
    <circle className="e" cx="13.4" cy="16.4" r="1.9" />
    <circle className="e" cx="18.6" cy="16.4" r="1.9" />
  </>
);

/* legs are split in two sets so they can step in turn */
export const SpiderMark = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <g className="a">{SET_A}</g>
    <g className="b">{SET_B}</g>
    {BODY}
  </svg>
);

/** The same spider in three layers. Browsers move whole pictures without the page's help, but not parts of one: this one
    keeps stepping while the page is busy */
export const WalkingSpider = () => (
  <>
    <svg className="a" viewBox="0 0 32 32" aria-hidden="true">
      {SET_A}
    </svg>
    <svg className="b" viewBox="0 0 32 32" aria-hidden="true">
      {SET_B}
    </svg>
    <svg viewBox="0 0 32 32" aria-hidden="true">
      {BODY}
    </svg>
  </>
);

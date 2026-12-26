/* the little drawings that pass beside the names. Flat colour, thick ink, all drawn here */
import type {ReactNode} from 'react';

const INK = '#0d0b1a',
  PAPER = '#fff5e1',
  RED = '#c4142a',
  HOT = '#ff5c52',
  GOLD = '#ffc53d',
  BLUE = '#38d8ff';

const Panel = ({name, sky, label, children}: {name: string; sky: string; label: string; children: ReactNode}) => (
  <figure className={`vig ${name}`}>
    <svg viewBox="0 0 200 180" aria-hidden="true">
      <rect width="200" height="180" fill={sky} />
      <rect width="200" height="180" fill="url(#cr-dots)" />
      <g stroke={INK} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
        {children}
      </g>
    </svg>
    <figcaption>{label}</figcaption>
  </figure>
);

/** the halftone every drawing shares; put once on the page */
export const Dots = () => (
  <svg width="0" height="0" aria-hidden="true" style={{position: 'absolute'}}>
    <pattern id="cr-dots" width="8" height="8" patternUnits="userSpaceOnUse">
      <circle cx="3" cy="3" r="1.5" fill={INK} opacity="0.22" />
    </pattern>
  </svg>
);

export const Reel = () => (
  <Panel name="reel" sky={HOT} label="Reel one of one">
    {/* the film runs off the reel and out of the panel */}
    <path d="M92 152C130 170 160 134 204 142v30c-40-8-74 28-122 4z" fill={INK} />
    <path d="M104 160l12 2m10 0l12-3m10-4l11-4m12-2l12 0" stroke={PAPER} strokeWidth="6" strokeDasharray="6 9" />
    <g className="spin">
      <circle cx="90" cy="88" r="68" fill={PAPER} />
      <circle cx="90" cy="88" r="58" fill="none" strokeWidth="3" />
      {[0, 72, 144, 216, 288].map(a => (
        <circle key={a} cx="90" cy="52" r="17" fill={INK} transform={`rotate(${a} 90 88)`} />
      ))}
      <circle cx="90" cy="88" r="13" fill={RED} />
      <circle cx="90" cy="88" r="4" fill={INK} />
    </g>
  </Panel>
);

export const Clapper = () => (
  <Panel name="clapper" sky={BLUE} label="Quiet on the rooftop">
    <path d="M32 82h140v78H32z" fill={INK} />
    <path d="M44 108h116M44 134h116M104 108v42" stroke={PAPER} strokeWidth="2.5" />
    <g fill={PAPER} stroke="none" style={{font: '19px var(--fx)', letterSpacing: '0.04em'}}>
      <text x="48" y="102">
        THE AVENUE
      </text>
      <text x="44" y="128">
        SCENE 8
      </text>
      <text x="114" y="128">
        TAKE 1
      </text>
    </g>
    <path d="M32 62h140v20H32z" fill={PAPER} />
    <path d="M46 64l18 16h18L64 64zM84 64l18 16h18l-18-16zM122 64l18 16h18l-18-16z" fill={INK} stroke="none" />
    <g className="arm">
      <path d="M32 42h140v19H32z" fill={PAPER} />
      <path d="M64 44L46 59h18l18-15zM102 44L84 59h18l18-15zM140 44l-18 15h18l18-15z" fill={INK} stroke="none" />
      <circle cx="38" cy="60" r="6" fill={RED} />
    </g>
  </Panel>
);

export const Tower = () => (
  <Panel name="tower" sky="#5a2a78" label="The tower, unpaid">
    <circle cx="152" cy="46" r="27" fill={PAPER} stroke="none" />
    <path d="M0 180v-36h24v-20h26v30h22v26zM134 180v-34h20v-24h28v18h18v40z" fill={INK} />
    <path d="M70 122l-14 58M130 122l14 58M88 124v56M112 124v56" fill="none" strokeWidth="6" />
    <path d="M66 138l74 30M134 138l-74 30" fill="none" strokeWidth="3" />
    <path d="M58 58h84l-4 66H62z" fill="#b4583a" />
    <path d="M78 60v62M100 60v62M122 60v62" strokeWidth="2.5" />
    <path d="M60 76h80M62 108h76" strokeWidth="6" />
    <path d="M52 60l48-38 48 38z" fill={RED} />
    <path d="M100 22V10" />
    <path d="M140 64l12 116M150 64l12 116M143 90h10M145 112h10M147 134h10M149 156h10" fill="none" strokeWidth="3" />
  </Panel>
);

export const Auto = () => (
  <Panel name="auto" sky="#7fd0c4" label="Meter optional">
    <path d="M0 148h200v32H0z" fill="#4a4658" />
    <path d="M10 166h34m24 0h34m24 0h34" stroke={PAPER} strokeWidth="4" />
    <path d="M6 82h24M2 102h20M8 122h18" stroke={PAPER} strokeWidth="5" />
    <g className="bob">
      {/* three wheels, open sides, yellow hood: the small wheel out in front is what makes it an auto */}
      <circle cx="166" cy="145" r="15" fill={INK} stroke={PAPER} strokeWidth="3" />
      <circle cx="166" cy="145" r="5" fill={PAPER} />
      <path d="M166 143l-14-35" strokeWidth="6" />
      <path d="M30 124V74c0-22 14-34 38-34h44c18 0 26 8 30 24l6 22z" fill={GOLD} />
      <path d="M62 62h46v64H62z" fill="#3b3450" />
      <path d="M118 62h18l9 36h-27z" fill={BLUE} />
      <circle cx="127" cy="80" r="8" fill="#a86b45" />
      <path d="M117 112c-2-26 20-26 22-4l-6 6z" fill={RED} />
      <path d="M62 62v64M108 62v64" />
      <path d="M62 104h22v22H62z" fill={RED} />
      <path d="M30 92h32v34h46v-22h38c14 2 26 16 30 34-16-8-32-8-40 2v4H30c-6-14-6-36 0-52z" fill={INK} />
      <path d="M32 100h28M112 112h36" stroke={GOLD} strokeWidth="5" />
      <circle cx="163" cy="113" r="7" fill={PAPER} />
      <path d="M34 114v10" stroke={RED} strokeWidth="7" />
      <circle cx="56" cy="140" r="20" fill={INK} stroke={PAPER} strokeWidth="3" />
      <circle cx="56" cy="140" r="7" fill={PAPER} />
    </g>
  </Panel>
);

export const Chai = () => (
  <Panel name="chai" sky={GOLD} label="Chai, for morale">
    <path d="M0 142h200v38H0z" fill="#8a4a32" />
    <path d="M0 156h200M46 156v24M140 156v24" strokeWidth="3" />
    <g className="steam" fill="none" stroke={PAPER} strokeWidth="6">
      <path d="M80 52c-14-12 12-20-2-36" />
      <path d="M101 46c-14-12 12-20-2-36" />
      <path d="M122 52c-14-12 12-20-2-36" />
    </g>
    <path d="M64 62h72l-12 90c-1 6-6 8-12 8H88c-6 0-11-2-12-8z" fill="#eaf6f4" />
    <path d="M69 82h62l-9 68c-1 4-4 5-8 5H86c-4 0-7-1-8-5z" fill="#b5652f" stroke="none" />
    <path d="M69 82h62l-2 12H71z" fill="#e8b98a" stroke="none" />
    <path d="M84 98l5 54M100 98v56M116 98l-5 54" stroke={PAPER} strokeWidth="3" opacity="0.6" />
    <path d="M64 62h72l-12 90c-1 6-6 8-12 8H88c-6 0-11-2-12-8z" fill="none" />
    <path d="M62 62h76" strokeWidth="6" />
    <ellipse cx="160" cy="150" rx="22" ry="9" fill="#e8b063" />
    <path d="M152 149h2m7 3h2m3-5h2" strokeWidth="3" />
  </Panel>
);

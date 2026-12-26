/* the pieces every comic page is put together from: panels, captions, balloons, sound words */
import {createContext, type CSSProperties, type ReactNode, useContext} from 'react';
import type {Issue, IssueId, IssuePage} from '@/content/issues/types';
import type {HeroPictures, Shot} from './hero';

export const HeroShots = createContext<HeroPictures>({pictures: {}, waiting: false});
export const SwapIssue = createContext<{next: IssueId; swap(id: IssueId): void}>({next: 'oppam', swap: () => {}});

export interface Comic {
  Cover: (p: {issue: Issue}) => ReactNode;
  pages: ((p: {page: IssuePage; issue: Issue}) => ReactNode)[];
  shots: Record<string, Shot>;
}

export const Sheet = ({
  index,
  total,
  label,
  children,
}: {
  index: number;
  total: number;
  label: string;
  children: ReactNode;
}) => (
  <section className={`sheet ${index ? '' : 'front-cover'}`} aria-label={label}>
    <div className={`pg p${index}`}>
      {children}
      {index > 0 && (
        <span className="folio" aria-label={`Page ${index + 1} of ${total}`}>
          {index + 1}
        </span>
      )}
    </div>
  </section>
);

type Box = {className?: string; style?: CSSProperties; children?: ReactNode};

/** an inked panel; its shape comes from a class that sets --shape */
export const Panel = ({className = '', style, children}: Box) => (
  <div className={`pn ${className}`} style={style}>
    <div className="in">{children}</div>
  </div>
);

export const Cap = ({className = '', style, children}: Box) => (
  <p className={`cp ${className}`} style={style}>
    {children}
  </p>
);

/** a balloon; `tail` says where its point is: bl, br, tl, tr, l or r */
export const Say = ({className = '', tail = 'bl', style, children}: Box & {tail?: string}) => (
  <p className={`say ${className}`} style={style}>
    {children}
    <svg className={`tail ${tail}`} viewBox="0 0 26 26" aria-hidden="true">
      <path className="fill" d="M2 0H22L5 24Z" />
      <path className="line" d="M2 2L5 24L22 2" />
    </svg>
  </p>
);

export const Noise = ({className = '', style, children}: Box) => (
  <span className={`noise ${className}`} style={style} aria-hidden="true">
    {children}
  </span>
);

/** the picture of him, or a patch of ink where it is about to develop. Both take the same box, so nothing moves */
export const Hero = ({shot, className = '', style}: {shot: string; className?: string; style?: CSSProperties}) => {
  const {pictures, waiting} = useContext(HeroShots),
    src = pictures[shot];
  if (src) return <img className={`hero ${className}`} style={style} src={src} alt="" draggable={false} />;
  return waiting ? <span className={`hero ghost ${className}`} style={style} aria-hidden="true" /> : null;
};

/** a real product screenshot in a window of its own */
export const Screen = ({
  src,
  alt,
  address,
  className = '',
}: {
  src: string;
  alt: string;
  address: string;
  className?: string;
}) => (
  <figure className={`screen ${className}`}>
    <figcaption aria-hidden="true">
      <i />
      <i />
      <i />
      <span>{address}</span>
    </figcaption>
    <img src={src} alt={alt} draggable={false} />
  </figure>
);

/** where the story goes next: the live thing, the written version, the next issue */
export function Endings({issue}: {issue: Issue}) {
  const {next, swap} = useContext(SwapIssue);
  return (
    <div className="endings" role="group" aria-label="Where to go next">
      {issue.links.map(l => (
        <a key={l.href} className="btn main" href={l.href} target="_blank" rel="noopener noreferrer">
          {l.label}
        </a>
      ))}
      <a className="btn" href={issue.plain}>
        Read as plain text
      </a>
      <button type="button" className="btn next" onClick={() => swap(next)}>
        Next issue
      </button>
    </div>
  );
}

export const Masthead = ({issue, children}: {issue: Issue; children?: ReactNode}) => (
  <>
    <div className="strip-top">
      <b>Issue #{issue.number}</b>
      <span>{issue.cover.date}</span>
    </div>
    <header className="mast">
      <p>{issue.cover.series}</p>
      <h2>{issue.name}</h2>
    </header>
    {children}
    <p className="price">{issue.cover.price}</p>
    <p className="tagline">{issue.cover.tagline}</p>
    <p className="blurb">{issue.cover.blurb}</p>
  </>
);

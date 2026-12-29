import {type KeyboardEvent, useEffect, useRef, useSyncExternalStore} from 'react';
import {useStore} from '@/app/store';
import {origin} from '@/content/experience';
import {stories} from '@/content/stories';
import * as sound from '@/engine/audio/sound';
import {Card, type CardPlace} from '@/ui/Card';
import {flyTo} from '@/ui/flyTo';
import {job} from './choice';
import {OriginArt} from './OriginArt';
import './card.css';

/* a comic panel for each job; his own projects take one line beneath */
const jobs = origin.slice(0, -1),
  solo = origin[origin.length - 1],
  wrap = (i: number) => (i + jobs.length) % jobs.length;

const pick = (i: number | null) => {
  if (i !== null) sound.tick();
  job.choose(i);
};

export default function Experience(place: CardPlace) {
  const {chosen, pointed} = useSyncExternalStore(job.subscribe, job.get),
    open = chosen !== null,
    here = useStore(s => s.current === place.index),
    panels = useRef<(HTMLButtonElement | null)[]>([]),
    story = chosen === null ? null : stories[chosen];

  useEffect(() => {
    if (!here) job.choose(null);
  }, [here]);
  useEffect(() => {
    if (!open) return;
    const keys = (e: globalThis.KeyboardEvent) => {
      const now = job.get().chosen;
      if (now === null || e.altKey || e.ctrlKey || e.metaKey) return;
      const panel = panels.current[now],
        inside = panel?.closest('#experience')?.contains(document.activeElement);
      if (e.key === 'Escape') {
        job.choose(null);
        if (inside) panel?.focus({preventScroll: true});
        return;
      }
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      pick(wrap(now + d));
      if (inside) panels.current[wrap(now + d)]?.focus({preventScroll: true});
    };
    addEventListener('keydown', keys);
    return () => removeEventListener('keydown', keys);
  }, [open]);

  /* on the panels up and down step through the jobs too, instead of leaving the stop */
  const arrows = (e: KeyboardEvent, i: number) => {
    const across = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0,
      down = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    /* left and right on an open story are taken care of for the whole page */
    if ((!across && !down) || (open && across)) return;
    e.preventDefault();
    e.stopPropagation();
    const next = wrap(i + across + down * (open ? 1 : 2));
    if (open) pick(next);
    panels.current[next]?.focus({preventScroll: true});
  };

  return (
    <Card {...place} id="experience" label="Experience" cap="Origin story, in order" extra="wide">
      <h2 className={story ? 'small' : undefined}>Origin story</h2>
      <ol className={story ? 'jobs open' : 'jobs'}>
        {jobs.map((o, i) => (
          <li key={o.place} className={chosen === i ? 'on' : pointed === i ? 'hot' : undefined}>
            <button
              type="button"
              ref={el => void (panels.current[i] = el)}
              aria-pressed={chosen === i}
              onPointerEnter={() => job.point(i)}
              onPointerLeave={() => job.point(null)}
              onClick={() => pick(chosen === i ? null : i)}
              onKeyDown={e => arrows(e, i)}
            >
              <OriginArt scene={i} />
              <span className="when">{o.when}</span>
              <b className="place">{o.place}</b>
              <b className="short">{stories[i].short}</b>
              <span className="brief">{o.text}</span>
            </button>
          </li>
        ))}
      </ol>
      <div aria-live="polite">
        {story && chosen !== null && (
          <article className="story" key={chosen} aria-label={origin[chosen].place}>
            <figure>
              <OriginArt scene={chosen} />
              <figcaption>{origin[chosen].when}</figcaption>
              <button
                type="button"
                className="shut"
                aria-label="Close the story"
                onClick={() => {
                  job.choose(null);
                  panels.current[chosen]?.focus({preventScroll: true});
                }}
              >
                ×
              </button>
            </figure>
            <h3>{origin[chosen].place}</h3>
            <p className="role">{story.role}</p>
            <ul>
              {story.lines.map(line => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <p className="last">{story.last}</p>
            {story.caseStudy && (
              <button
                type="button"
                className="btn main"
                onClick={() => {
                  sound.swish();
                  flyTo(story.caseStudy!);
                }}
              >
                Read the case study
              </button>
            )}
          </article>
        )}
      </div>
      {!story && (
        <p className="side">
          <b>
            {solo.when}: {solo.place}.
          </b>{' '}
          <span>{solo.text}</span>
        </p>
      )}
    </Card>
  );
}

/* the choices beside the cover, one group at a time */
import {useState} from 'react';
import {MEETS} from './arrange';
import type {Choices, Keep} from './choices';
import {Pick, Tiles} from './fields';
import {ACTS, PLACES, PRINTS, SIZES, TINTS, TITLES} from './looks';
import {tintsFor} from './match';
import {RIVALS} from './rivals';
import {EXTRAS} from './stickers';
import {SOUNDS} from './stickers/sounds';
import {STORIES} from './stories';
import type {Thumbs} from './thumbs';

const GROUPS = ['Stories', 'Hero', 'Villain', 'Scene', 'Extras', 'Print'] as const;

interface OptionsProps {
  choices: Choices;
  set(more: Partial<Choices>): void;
  thumbs: Thumbs;
  face: HTMLCanvasElement | null;
  /** no 3D here: one pose and nobody behind him */ flat: boolean;
  titled: boolean;
  keeps: readonly Keep[];
  toggle(k: Keep): void;
}
export function Options({choices, set, thumbs, face, flat, titled, keeps, toggle}: OptionsProps) {
  const groups = GROUPS.filter(g => !flat || (g !== 'Stories' && g !== 'Hero' && g !== 'Villain')),
    [open, setOpen] = useState<(typeof GROUPS)[number]>(groups[0]);
  const {extras} = choices,
    suits = TINTS[tintsFor(flat ? 0 : choices.rival, choices.place)[0]],
    keeping = (k: Keep) => ({kept: keeps.includes(k), keep: () => toggle(k)});
  return (
    <>
      <div className="groups" role="group" aria-label="What to change">
        {groups.map(g => (
          <button key={g} type="button" aria-pressed={g === open} onClick={() => setOpen(g)}>
            {g}
          </button>
        ))}
      </div>
      <div className="group">
        {open === 'Stories' && (
          <Tiles
            covers
            legend="Pick one, then make it yours"
            names={STORIES.map(s => s.called)}
            on={i => STORIES[i].called === choices.called}
            pick={i => set({...STORIES[i], size: choices.size})}
            paint={i => thumbs.story(i, face)}
          />
        )}
        {open === 'Hero' && (
          <Tiles
            legend="Pose"
            names={ACTS.map(a => a.name)}
            on={i => i === choices.act}
            pick={act => set({act})}
            paint={thumbs.act}
            {...keeping('act')}
          />
        )}
        {open === 'Villain' && (
          <>
            {choices.rival > 0 && (
              <Pick
                legend="How they meet"
                names={MEETS.map(m => m.name)}
                now={choices.meet}
                set={meet => set({meet})}
              />
            )}
            <Tiles
              legend="Against"
              names={RIVALS.map(r => r.name)}
              on={i => i === choices.rival}
              pick={rival => set({rival})}
              paint={i => (RIVALS[i].who ? thumbs.rival(i) : undefined)}
              {...keeping('rival')}
            />
          </>
        )}
        {open === 'Scene' && (
          <Tiles
            legend="Backdrop"
            names={PLACES.map(p => p.name)}
            on={i => i === choices.place}
            pick={place => set({place})}
            paint={thumbs.place}
            {...keeping('place')}
          />
        )}
        {open === 'Extras' && (
          <>
            <Tiles
              legend="Add as many as you like"
              names={EXTRAS.map(e => e.name)}
              on={i => extras.includes(EXTRAS[i].name)}
              pick={i => {
                const {name} = EXTRAS[i];
                set({extras: extras.includes(name) ? extras.filter(n => n !== name) : [...extras, name]});
              }}
              paint={i => thumbs.extra(i, face)}
            />
            <Tiles
              legend="Sound"
              names={SOUNDS.map(s => s?.name ?? 'Silence')}
              on={i => i === choices.sound}
              pick={sound => set({sound})}
              paint={i => (SOUNDS[i] ? thumbs.sound(i) : undefined)}
            />
          </>
        )}
        {open === 'Print' && (
          <>
            <Pick legend="Print" names={PRINTS} now={choices.print} set={print => set({print})} />
            {titled && (
              <>
                <Pick
                  legend="Title colour"
                  names={['Match', ...TINTS.map(t => t.name)]}
                  chips={[suits.fill, ...TINTS.map(t => t.fill)]}
                  now={choices.tint === null ? 0 : choices.tint + 1}
                  set={i => set({tint: i ? i - 1 : null})}
                />
                <Pick legend="Title shape" names={TITLES} now={choices.title} set={title => set({title})} />
              </>
            )}
            <Pick legend="Size" names={SIZES.map(s => s.name)} now={choices.size} set={size => set({size})} />
          </>
        )}
      </div>
    </>
  );
}

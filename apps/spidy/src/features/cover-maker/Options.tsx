/* the choices beside the cover, one group at a time */
import {useState} from 'react';
import type {Choices} from './choices';
import {Pick, Tiles} from './fields';
import {ACTS, PLACES, PRINTS, SIZES, TINTS, TITLES} from './looks';
import {RIVALS} from './rivals';
import {EXTRAS} from './stickers';
import {SOUNDS} from './stickers/sounds';
import type {Thumbs} from './thumbs';

const GROUPS = ['Hero', 'Villain', 'Scene', 'Extras', 'Print'] as const;

interface OptionsProps {
  choices: Choices;
  set(more: Partial<Choices>): void;
  thumbs: Thumbs;
  face: HTMLCanvasElement | null;
  /** no 3D here: one pose and nobody behind him */ flat: boolean;
  titled: boolean;
}
export function Options({choices, set, thumbs, face, flat, titled}: OptionsProps) {
  const groups = GROUPS.filter(g => !flat || (g !== 'Hero' && g !== 'Villain')),
    [open, setOpen] = useState<(typeof GROUPS)[number]>(groups[0]);
  const {extras} = choices;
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
        {open === 'Hero' && (
          <Tiles
            legend="Pose"
            names={ACTS.map(a => a.name)}
            on={i => i === choices.act}
            pick={act => set({act})}
            paint={thumbs.act}
          />
        )}
        {open === 'Villain' && (
          <Tiles
            legend="Behind him"
            names={RIVALS.map(r => r.name)}
            on={i => i === choices.rival}
            pick={rival => set({rival})}
            paint={i => (RIVALS[i].who ? thumbs.rival(i) : undefined)}
          />
        )}
        {open === 'Scene' && (
          <Tiles
            legend="Backdrop"
            names={PLACES.map(p => p.name)}
            on={i => i === choices.place}
            pick={place => set({place})}
            paint={thumbs.place}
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
                  names={TINTS.map(t => t.name)}
                  chips={TINTS.map(t => t.fill)}
                  now={choices.tint}
                  set={tint => set({tint})}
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

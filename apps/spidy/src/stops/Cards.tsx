/* the readable half of every stop. Kept apart from scenes.ts, so the page shows before any 3D code loads */
import type {ComponentType} from 'react';
import {STOP_IDS, type StopId} from '@/content/types';
import type {CardPlace} from '@/ui/Card';
import Contact from './contact/Card';
import Cover from './cover/Card';
import Experience from './experience/Card';
import Oppam from './oppam/Card';
import Skills from './skills/Card';
import Trace from './trace/Card';
import Travalet from './travalet/Card';
import UniTide from './unitide/Card';

const CARDS: Record<StopId, ComponentType<CardPlace>> = {
  cover: Cover,
  oppam: Oppam,
  trace: Trace,
  travalet: Travalet,
  unitide: UniTide,
  skills: Skills,
  experience: Experience,
  contact: Contact,
};

export const Cards = () => (
  <main>
    {STOP_IDS.map((id, i) => {
      const Card = CARDS[id];
      return <Card key={id} index={i} right={i % 2 === 1} />;
    })}
  </main>
);

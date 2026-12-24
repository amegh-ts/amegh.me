import type {Mission} from '@/content/types';
import {Buttons} from './Buttons';
import {Card, type CardPlace} from './Card';

/** a project, told as a mission */
export const MissionCard = ({mission: m, ...place}: {mission: Mission} & CardPlace) => (
  <Card {...place} id={m.id} section="oppam" label={m.label} cap={m.cap}>
    <p className="where">{m.where}</p>
    <h2>{m.title}</h2>
    <p>{m.text}</p>
    <ul className="stack" aria-label="Stack">
      {m.stack.map(s => (
        <li key={s}>{s}</li>
      ))}
    </ul>
    <Buttons actions={m.actions} />
  </Card>
);

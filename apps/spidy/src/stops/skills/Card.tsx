import {store, useStore} from '@/app/store';
import {powers} from '@/content/skills';
import {Card, type CardPlace} from '@/ui/Card';

export default function Powers(place: CardPlace) {
  const power = useStore(s => s.power);
  return (
    <Card {...place} id="skills" label="Skills" cap="Powers, fully charged">
      <h2>Powers</h2>
      <dl>
        {powers.map(([name, list], i) => (
          <div
            key={name}
            className={power === i ? 'hot' : undefined}
            onPointerEnter={() => store.set({power: i})}
            onPointerLeave={() => store.set({power: null})}
          >
            <dt>{name}</dt>
            <dd>{list}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

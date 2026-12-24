import {origin} from '@/content/experience';
import {Card, type CardPlace} from '@/ui/Card';
import {OriginArt} from './OriginArt';

export default (place: CardPlace) => (
  <Card {...place} id="experience" label="Experience" cap="Origin story, in order" extra="wide">
    <h2>Origin story</h2>
    <ol>
      {origin.map((o, i) => (
        <li key={o.place}>
          <OriginArt scene={i} />
          <p className="when">{o.when}</p>
          <h3>{o.place}</h3>
          <p>{o.text}</p>
        </li>
      ))}
    </ol>
  </Card>
);

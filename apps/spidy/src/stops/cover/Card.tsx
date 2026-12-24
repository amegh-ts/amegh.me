import {email} from '@/content/contact';
import {Buttons} from '@/ui/Buttons';
import {Card, type CardPlace} from '@/ui/Card';
import {SpiderMark} from '@/ui/SpiderMark';

/** a spider on a thread from the end of the name: under the H when the name takes two lines, beside the S on one */
const Hanger = () => (
  <i className="hanger" aria-hidden="true">
    <SpiderMark />
  </i>
);

export default (place: CardPlace) => (
  <Card {...place} id="top" label="Cover" cap="Full-stack developer, swinging in" extra="cover">
    <h1>
      <span>
        Amegh
        <Hanger />
      </span>{' '}
      <span>
        T S
        <Hanger />
      </span>
    </h1>
    <p className="lead">I build products from the database to the interface.</p>
    <Buttons
      actions={[
        {label: 'See the work', href: '#oppam'},
        {label: 'Email me', href: `mailto:${email}`},
      ]}
    />
    <p className="hint">
      <span className="mouse">
        Scroll to swing. Click the city to shoot a web, hold to split it with his bangle. Click the hero for a flip.
      </span>
      <span className="touch">
        Swipe to swing. Tap the city to shoot a web, hold to split it with his bangle. Tap the hero for a flip.
      </span>
    </p>
  </Card>
);

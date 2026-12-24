import {store} from '@/app/store';
import {email, socials} from '@/content/contact';
import {Buttons} from '@/ui/Buttons';
import {Card, type CardPlace} from '@/ui/Card';

export default (place: CardPlace) => (
  <Card {...place} id="contact" label="Contact" cap="End of the avenue" extra="last">
    <h2>Let's build something</h2>
    <p className="lead">I am open to full-stack roles and interesting projects.</p>
    <div className="acts">
      <a className="btn main" href={`mailto:${email}`}>
        {email}
      </a>
      <button className="btn" type="button" onClick={() => store.set({cover: true})}>
        Make your comic cover
      </button>
    </div>
    <Buttons
      actions={[...socials, {label: 'Résumé', href: '/bugle'}, {label: 'amegh.me', href: 'https://amegh.me/'}]}
      plain
    />
    <footer>
      © 2026 Amegh T S, Kozhikode, Kerala, India. An unofficial fan tribute, not connected to Marvel or Sony.
    </footer>
  </Card>
);

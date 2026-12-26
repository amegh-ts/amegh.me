import {store} from '@/app/store';
import {email, socials} from '@/content/contact';
import {tribute} from '@/content/credits';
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
      <button className="btn cover-open" type="button" onClick={() => store.set({cover: true})}>
        Make your comic cover
      </button>
      <button className="btn" type="button" onClick={() => store.set({credits: true})}>
        Roll the credits
      </button>
    </div>
    <Buttons
      actions={[...socials, {label: 'Résumé', href: '/bugle'}, {label: 'amegh.me', href: 'https://amegh.me/'}]}
      plain
    />
    <footer>{tribute}</footer>
  </Card>
);

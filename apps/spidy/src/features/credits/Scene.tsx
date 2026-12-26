/* the page after the credits: one panel, a few words, and where to go from here */
import cutout from '@/assets/art/hero-cut.webp';
import night from '@/assets/art/city-night.webp';
import {tease} from '@/content/credits';
import {email} from '@/content/contact';

export const Scene = ({again, close}: {again?: () => void; close: () => void}) => (
  <div className="scene">
    <div className="page">
      <img className="town" src={night} alt="" draggable={false} />
      <img className="hero" src={cutout} alt="The masked hero swinging over the city at night" draggable={false} />
      <p className="narrator">{tease.caption}</p>
      <div className="talk">
        {tease.lines.map(l => (
          <p className="balloon" key={l}>
            {l}
          </p>
        ))}
      </div>
    </div>
    <div className="after">
      <h2>{tease.end}</h2>
      <div className="acts">
        <a className="btn main" href={`mailto:${email}`}>
          Email
        </a>
        <a className="btn" href="/bugle">
          Résumé
        </a>
        {again && (
          <button className="btn" type="button" onClick={again}>
            Watch again
          </button>
        )}
        <button className="btn" type="button" onClick={close}>
          Back to the city
        </button>
      </div>
    </div>
  </div>
);

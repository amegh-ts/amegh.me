import type {Action} from '@/content/types';

/** the first one is the main one, unless `plain` */
export const Buttons = ({actions, plain = false}: {actions: Action[]; plain?: boolean}) => (
  <div className="acts">
    {actions.map((a, i) => (
      <a key={a.href} className={i || plain ? 'btn' : 'btn main'} href={a.href}>
        {a.label}
      </a>
    ))}
  </div>
);

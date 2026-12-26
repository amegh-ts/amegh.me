import type {Action} from '@/content/types';
import {outside} from './outside';

/** the first one is the main one, unless `plain` */
export const Buttons = ({actions, plain = false}: {actions: Action[]; plain?: boolean}) => (
  <div className="acts">
    {actions.map((a, i) => (
      <a
        key={a.href}
        className={i || plain ? 'btn' : 'btn main'}
        href={a.href}
        data-issue={a.issue}
        {...outside(a.href)}
      >
        {a.label}
      </a>
    ))}
  </div>
);

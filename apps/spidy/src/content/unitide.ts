import type {Mission} from './types';

export const unitide: Mission = {
  id: 'unitide',
  label: 'UniTide',
  cap: 'Mission 4: one roof for the team',
  where: 'Built solo',
  title: 'UniTide team workspace',
  text: 'Projects, tasks, chat, calendar and timesheets in a single Next.js codebase, with admin and user roles.',
  stack: ['Next.js 16', 'TypeScript', 'MongoDB', 'TanStack Query', 'Zod'],
  actions: [
    {label: 'Try the demo', href: 'https://teamsync-one.vercel.app'},
    {label: 'View code', href: 'https://github.com/TVRCloud/unitide'},
    {label: 'Read the issue', href: 'https://amegh.me/work/unitide', issue: 'unitide'},
  ],
};

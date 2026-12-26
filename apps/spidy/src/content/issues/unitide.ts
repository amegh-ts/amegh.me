import type {Issue} from './types';

export const unitide: Issue = {
  id: 'unitide',
  number: 4,
  name: 'UniTide',
  cover: {
    series: 'The team workspace',
    date: 'Personal project',
    price: 'Price: one stand-up',
    tagline: 'Projects, tasks and talk under one roof',
    blurb: 'Live demo inside!',
  },
  pages: [
    {
      title: 'One roof',
      caps: [
        'Create projects, break them into tasks, assign people, track progress.',
        'And talk about the work in the same place it happens.',
      ],
      says: ['Where was that message again?'],
      items: ['Projects', 'Tasks', 'People', 'Progress'],
    },
    {
      title: 'Every floor',
      caps: ['A full product surface in one Next.js codebase.'],
      says: ['Lights on everywhere.'],
      items: [
        'Projects',
        'Tasks',
        'Teams',
        'Comments and chat',
        'Calendar',
        'Notifications',
        'Timesheet reports',
        'Activity log',
      ],
    },
    {
      title: 'Who goes there?',
      caps: [
        'Two roles, admin and user, control what each person can see and do.',
        'Passwords are hashed with bcrypt.',
      ],
      says: ['Forbidden!'],
      items: ['Admin', 'User', 'Token sign-in', 'Forgot password: a reset link'],
      noise: 'Clang!',
    },
    {
      title: 'Same rules, both ends',
      caps: [
        'React Hook Form and Zod check every form, in the browser and on the server.',
        'MongoDB holds the data, and TanStack Query keeps the lists fresh.',
      ],
      says: ['You shall not save!'],
      items: ['Browser', 'Server', 'Zod', 'MongoDB'],
      noise: 'Bonk!',
    },
    {
      title: 'On the board',
      caps: ['Tasks move from pending to in progress to completed, with due dates and priority.'],
      says: ['Try it. It is live.'],
      items: ['Pending', 'In progress', 'Completed'],
      noise: 'Done!',
    },
    {
      title: 'The blueprints',
      caps: ['End of issue. The demo and the code are open.'],
      says: ['Come on in.'],
      items: [
        'Frontend: Next.js 16 (App Router), TypeScript, shadcn/ui, Tailwind CSS, Lucide icons',
        'State and forms: TanStack Query, React Hook Form, Zod',
        'Backend: Next.js API routes, JWT, bcrypt',
        'Data: MongoDB, Mongoose',
      ],
    },
  ],
  links: [
    {label: 'Open the live demo', href: 'https://teamsync-one.vercel.app'},
    {label: 'View the code', href: 'https://github.com/TVRCloud/unitide'},
  ],
  plain: 'https://amegh.me/work/unitide',
};

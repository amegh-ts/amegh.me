import type {Issue} from './types';

export const trace: Issue = {
  id: 'trace',
  number: 2,
  name: 'Trace',
  cover: {
    series: 'Every rupee leaves a trace',
    date: 'Started Nov 2026',
    price: 'Free. No ads.',
    tagline: 'The payments that log themselves',
    blurb: 'No bank logins!',
  },
  pages: [
    {
      title: 'Nobody types',
      caps: [
        'Most expense apps fail because people stop typing entries in.',
        'So Trace is built around not typing them at all.',
      ],
      says: ['I’ll add it tomorrow...'],
      items: ['Chai', 'Auto fare', 'Bill', 'Dinner'],
      noise: 'Yawn',
    },
    {
      title: 'The phone listens',
      caps: [
        'The Android app captures bank SMS and bank-app notifications.',
        'A parser on the phone does the reading.',
      ],
      says: ['The message never leaves this phone.'],
      items: ['Bank SMS', 'Parser', 'Transaction'],
      noise: 'Bzzt!',
    },
    {
      title: 'No guessing',
      caps: [
        'Confident payments are created by themselves.',
        'Everything else waits, with the message shown on the phone.',
      ],
      says: ['Sure? Logged. Not sure? Ask.'],
      items: ['Created', 'Review inbox'],
      noise: 'Stamp!',
    },
    {
      title: 'Written twice',
      caps: [
        'One set of rules, in TypeScript and in Kotlin.',
        'Both are checked against more than 2,800 golden cases.',
      ],
      says: ['Same answer?', 'Same answer.'],
      items: ['TypeScript', 'Kotlin', '2,800+ golden cases'],
      noise: 'Match!',
    },
    {
      title: 'What is left today',
      caps: ['Web and Android. Free to use in India.'],
      says: ['A lighter rebuild of my old expense tracker.'],
      items: [
        'Bank',
        'Cash',
        'Wallet',
        'Savings',
        'Investment',
        'Credit card',
        'Monthly budgets',
        'Bills and recurring payments',
      ],
    },
    {
      title: 'Under the hood',
      caps: ['End of issue. Go on, try it.'],
      says: ['No typing. Promise.'],
      items: [
        'API: Hono on Cloudflare Workers, D1, Drizzle ORM, Better Auth, Zod',
        'Web: React, Vite, Tailwind CSS, shadcn/ui, TanStack Query and Router',
        'Android: Flutter, native Kotlin for capture and upload',
        'Tooling: pnpm, Turborepo, Vitest, GitHub Actions, Sentry',
      ],
    },
  ],
  links: [{label: 'Open Trace', href: 'https://app.trace-money.workers.dev'}],
  plain: 'https://amegh.me/work/trace',
};

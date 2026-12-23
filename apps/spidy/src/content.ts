export interface Action {label: string; href: string}
export interface Mission {
  id: string; label: string; cap: string; where: string; title: string; text: string; stack: string[]; actions: Action[];
}

export const missions: Mission[] = [
  {
    id: 'oppam', label: 'Work at Oppam', cap: 'Mission 1: the whole platform', where: 'Software Developer at Oppam',
    title: 'An online counselling platform',
    text: 'I work across the web app and backend: session booking, country pricing, invoices, support tickets, and the staff side, from onboarding to leave and payroll.',
    stack: ['Next.js', 'Node.js', 'PostgreSQL', 'Socket.IO', 'AWS', 'Playwright'],
    actions: [{label: 'Read the case study', href: 'https://amegh.me/work/oppam'}],
  },
  {
    id: 'trace', label: 'Trace', cap: 'Mission 2: catch every signal', where: 'Personal project',
    title: 'Trace, personal finance from bank SMS',
    text: 'For India, on web and Android. It reads bank SMS on the phone, and the message text stays there. Free, with no ads and no bank logins. The parser is checked against 2,800+ golden test cases.',
    stack: ['Hono', 'Cloudflare Workers', 'D1', 'React', 'Flutter', 'Kotlin'],
    actions: [{label: 'Open Trace', href: 'https://app.trace-money.workers.dev'}, {label: "How it's built", href: 'https://amegh.me/work/trace'}],
  },
  {
    id: 'travalet', label: 'Club Travalet', cap: 'Mission 3: chart the skyline', where: 'Web Developer, then Software Developer',
    title: 'Club Travalet travel portal',
    text: 'I owned the frontend of a booking portal, from finding a package to booking it, with server-side rendering, schema markup and sitemaps.',
    stack: ['Next.js', 'Tailwind CSS', 'SSR', 'SEO'],
    actions: [{label: 'Read the case study', href: 'https://amegh.me/work/club-travalet'}],
  },
  {
    id: 'unitide', label: 'UniTide', cap: 'Mission 4: one roof for the team', where: 'Built solo',
    title: 'UniTide team workspace',
    text: 'Projects, tasks, chat, calendar and timesheets in a single Next.js codebase, with admin and user roles.',
    stack: ['Next.js 16', 'TypeScript', 'MongoDB', 'TanStack Query', 'Zod'],
    actions: [{label: 'Try the demo', href: 'https://teamsync-one.vercel.app'}, {label: 'View code', href: 'https://github.com/TVRCloud/unitide'}],
  },
];

/** same order as the orbs in scene/sets.ts */
export const powers: [string, string][] = [
  ['Frontend', 'Next.js, React, TypeScript, Tailwind CSS'],
  ['Backend', 'Node.js, Express, REST APIs, role-based access'],
  ['Mobile', 'Flutter, Kotlin'],
  ['Data', 'PostgreSQL, MongoDB, Redis'],
  ['Cloud', 'AWS, Cloudflare'],
  ['Payments', 'Checkout, wallets, invoicing'],
  ['Quality', 'Vitest, Playwright, SEO'],
];

export const origin = [
  {when: 'Jul 2023 to Mar 2024', place: 'Futura Labs', text: 'Full Stack Developer Intern, building MERN apps.'},
  {when: 'Mar to Jun 2024', place: 'Webeaz Technologies', text: 'Software Engineer on MERN stack features and APIs.'},
  {when: 'Since Jun 2024', place: 'Oppam', text: 'Software Developer on booking, pricing and staff tools.'},
  {when: 'Side quests', place: 'Trace & UniTide', text: 'Solo-built finance and team tools, from idea to production.'},
];

export const email = 'hey@amegh.me';
export const socials: Action[] = [
  {label: 'GitHub', href: 'https://github.com/amegh-ts'},
  {label: 'LinkedIn', href: 'https://www.linkedin.com/in/amegh-ts/'},
  {label: 'X', href: 'https://x.com/amegh_t'},
  {label: 'Dev.to', href: 'https://dev.to/ameghts'},
];

export const railLabels = ['Start', ...missions.map(m => m.id === 'oppam' ? 'Oppam' : m.label), 'Skills', 'Experience', 'Contact'];

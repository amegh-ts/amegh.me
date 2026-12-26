/** where each power was used. Only what the project files here and the work pages on amegh.me state */
import {powers} from './skills';

export type ProjectId = 'oppam' | 'trace' | 'travalet' | 'unitide';
export type Power = 'Frontend' | 'Backend' | 'Mobile' | 'Data' | 'Cloud' | 'Payments' | 'Quality';

export const projects: {id: ProjectId; name: string; uses: Partial<Record<Power, string[]>>}[] = [
  {
    id: 'oppam',
    name: 'Oppam',
    uses: {
      Frontend: ['Next.js', 'React Query', 'Tailwind CSS'],
      Backend: ['Node.js', 'Express', 'Socket.IO', 'role-based permissions'],
      Data: ['PostgreSQL', 'Sequelize'],
      Cloud: ['AWS S3', 'SES', 'Scheduler'],
      Payments: ['Stripe', 'Razorpay', 'wallet', 'invoicing'],
      Quality: ['Vitest', 'Playwright'],
    },
  },
  {
    id: 'trace',
    name: 'Trace',
    uses: {
      Frontend: ['React', 'Vite', 'Tailwind CSS', 'shadcn/ui', 'TanStack Query'],
      Backend: ['Hono', 'Drizzle ORM', 'Better Auth', 'Zod'],
      Mobile: ['Flutter', 'Kotlin'],
      Data: ['D1'],
      Cloud: ['Cloudflare Workers', 'D1'],
      Quality: ['Vitest', 'golden cases'],
    },
  },
  {
    id: 'travalet',
    name: 'Club Travalet',
    uses: {
      Frontend: ['Next.js', 'Tailwind CSS', 'server-side rendering'],
      Quality: ['SEO', 'schema markup', 'sitemaps'],
    },
  },
  {
    id: 'unitide',
    name: 'UniTide',
    uses: {
      Frontend: ['Next.js 16', 'TypeScript', 'shadcn/ui', 'Tailwind CSS', 'TanStack Query', 'React Hook Form'],
      Backend: ['Next.js API routes', 'JWT', 'bcrypt'],
      Data: ['MongoDB', 'Mongoose'],
    },
  },
];

/** for each power, in the order of the list: the projects that used it, and the tools used there */
export const usedIn = powers.map(([power]) =>
  projects.flatMap(({id, name, uses}) => {
    const tools = uses[power as Power];
    return tools ? [{id, name, tools: tools.join(', ')}] : [];
  }),
);

export const inProjects = (n: number) => `${n} project${n === 1 ? '' : 's'}`;

/** what a screen reader hears, such as "Mobile: used in Trace" */
export const usedLine = (i: number) => `${powers[i][0]}: used in ${usedIn[i].map(p => p.name).join(', ')}`;

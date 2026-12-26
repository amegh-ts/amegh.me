/** a short story for each job in experience.ts, same order. Only what the About page and the work pages state */
export interface Story {
  /** name on the tab */ short: string;
  role: string;
  lines: string[];
  /** the closing line, with a dry touch */ last: string;
  /** the project stop that tells the rest */ caseStudy?: 'travalet' | 'oppam';
}

export const stories: Story[] = [
  {
    short: 'Futura',
    role: 'Full Stack Developer Intern',
    lines: [
      'My first full-stack work, the same year I finished my BSc in Computer Science.',
      'I built MERN apps.',
      'One of them was Jobio, a job portal.',
    ],
    last: 'Yes, I built a job portal before my second job.',
  },
  {
    short: 'Webeaz',
    role: 'Software Engineer',
    lines: ['I shipped MERN stack features.', 'React frontends on one side, REST APIs on the other.'],
    last: 'In between, state management. It was managed.',
  },
  {
    short: 'Travalet',
    role: 'Web Developer, then Software Developer',
    lines: [
      'I joined to build responsive pages in Next.js and Tailwind CSS.',
      'Promoted within six months, then I owned the travel portal’s frontend and its SEO.',
      'Server-side rendering, metadata, schema markup and sitemaps.',
    ],
    last: 'The holidays were for other people. I made sure Google found them.',
    caseStudy: 'travalet',
  },
  {
    short: 'Oppam',
    role: 'Software Developer',
    lines: [
      'I built payments and pricing: Stripe, Razorpay, a wallet, coupons, country pricing, invoices.',
      'HR modules and role-based permissions for the team’s admin panel.',
      'I led a timezone audit and wrote Vitest and Playwright tests for critical flows.',
    ],
    last: 'Turns out "what time is it?" is a team effort.',
    caseStudy: 'oppam',
  },
];

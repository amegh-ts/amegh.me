import type {Mission} from './types';

export const trace: Mission = {
  id: 'trace',
  label: 'Trace',
  cap: 'Mission 2: catch every signal',
  where: 'Personal project',
  title: 'Trace, personal finance from bank SMS',
  text: 'For India, on web and Android. It reads bank SMS on the phone, and the message text stays there. Free, with no ads and no bank logins. The parser is checked against 2,800+ golden test cases.',
  stack: ['Hono', 'Cloudflare Workers', 'D1', 'React', 'Flutter', 'Kotlin'],
  actions: [
    {label: 'Open Trace', href: 'https://app.trace-money.workers.dev'},
    {label: "How it's built", href: 'https://amegh.me/work/trace', issue: 'trace'},
  ],
};

/** what the hero says in his balloons. Every fact about work comes from the other content files and the case studies */
import type {StopId} from './types';

/** speech, a thought, a shout, or something said under his breath */
export type Voice = 'say' | 'think' | 'shout' | 'whisper';
export interface Quip {
  voice: Voice;
  text: string;
}

const say = (text: string): Quip => ({voice: 'say', text});
const think = (text: string): Quip => ({voice: 'think', text});
const shout = (text: string): Quip => ({voice: 'shout', text});
const hush = (text: string): Quip => ({voice: 'whisper', text});

/** on arriving: a different one each visit */
export const arrivals: Record<StopId, Quip[]> = {
  cover: [
    say('Oh, hi! You caught me mid-swing.'),
    say('Welcome. I build things, then swing between them.'),
    say('Amegh, from Kozhikode. The mask is for dramatic effect.'),
    shout('New visitor! Act natural.'),
    say('Scroll when ready. I do the heavy lifting.'),
  ],
  oppam: [
    say('Oppam: counselling sessions, booked and paid online. My day job.'),
    say('Two payment gateways, one payment flow. Stripe and Razorpay.'),
    say('I once audited every clock on this platform. Time zones!'),
    say('Booking here, payroll there. I work both sides.'),
    hush('Payment code. I test it before I trust it.'),
  ],
  trace: [
    say('Trace reads bank SMS, so you never type an expense.'),
    hush('Your messages stay on your phone. Promise kept in code.'),
    say('Same parser, written twice: TypeScript and Kotlin. They agree.'),
    shout('2,800+ golden test cases!'),
    say('Free, no ads, no bank logins. I built it solo.'),
  ],
  travalet: [
    say('A travel portal. I owned the frontend, search to booking.'),
    say('Server rendered, so Google could actually read the packages.'),
    say('All those holiday pages, and I stayed at my desk.'),
    say('Schema markup and sitemaps. Unglamorous, and they matter.'),
    think('Those packages did look like a nice holiday...'),
  ],
  unitide: [
    say('UniTide: tasks, chat and timesheets under one roof.'),
    say('Built this one solo. One Next.js codebase, many modules.'),
    say('Admins see more than users. Roles, all the way down.'),
    say("There's a live demo. Go on, poke it."),
    hush('Yes, even timesheets. Someone had to.'),
  ],
  skills: [
    shout('Full charge!'),
    say('Database to interface. These are the tools along the way.'),
    say('Point at a power. I will explain myself.'),
    say('No radioactive spider. Just a lot of building.'),
    think('Should push-ups be on this list?'),
  ],
  experience: [
    say('Every hero has an origin story. Mine has MERN.'),
    say('Started as an intern at Futura Labs. Look at me now.'),
    say('Read it left to right. No flashbacks, promise.'),
    say('Side quests count too: Trace and UniTide.'),
    hush('The early code is not on display. Mercifully.'),
  ],
  contact: [
    say('End of the avenue. Nice of you to come along.'),
    say('Home stretch. The email button works, I checked.'),
    say('Before you go: make yourself a comic cover.'),
    say('Kozhikode says hello. Also, try the halwa.'),
    think('Now, where did I leave my chai?'),
  ],
};

/** a while into a stop, about the one that follows */
export const nexts: Partial<Record<StopId, Quip[]>> = {
  cover: [think('First stop: the day job. Look sharp.'), think('Scroll, and we go to Oppam.')],
  oppam: [think('Next: the app that reads bank SMS.'), think('Trace is up next. Keep your receipts.')],
  trace: [think('Next stop, the waterfront. Travel booking.'), think('I smell the sea from here.')],
  travalet: [think('Next: a workspace I built on my own.'), think('UniTide next. Bring your to-do list.')],
  unitide: [think('Next up, the powers. Stretch first.'), think('Soon: every tool I swing with.')],
  skills: [think('Next, how all this started.'), think('Origin story next. Try not to cry.')],
  experience: [think('One more swing, then home.'), think('Last stop next. I hope someone made chai.')],
};

/** tech chips and skill rows, by the words on them. A key with a stop in front wins there */
export const chips: Record<string, Quip[]> = {
  'oppam:Next.js': [say('Next.js: the screens clients and staff actually touch.')],
  'Node.js': [say('Node.js and Express run the APIs behind it.')],
  PostgreSQL: [say('PostgreSQL holds the data. Sequelize does the talking.')],
  'Socket.IO': [say('Socket.IO, for when a refresh button is too slow.')],
  AWS: [say('AWS: S3 for files, SES for mail, Scheduler for timing.')],
  Playwright: [say('Playwright clicks through the critical flows, so nobody has to.')],
  Hono: [say('Hono: the small, quick API behind Trace.')],
  'Cloudflare Workers': [say('The whole API runs on Cloudflare Workers.')],
  D1: [say("D1 is Trace's database, right next door to the API.")],
  React: [say('React runs the Trace web app.')],
  Flutter: [say('Flutter draws the Android app.')],
  Kotlin: [say('Native Kotlin catches the bank SMS on Android.')],
  'travalet:Next.js': [say('Next.js built the whole portal frontend.')],
  'Tailwind CSS': [say('Tailwind CSS. Responsive pages, my first task there.')],
  SSR: [say('SSR: search engines get complete pages, not blank ones.')],
  SEO: [say('SEO, built in from the start, not sprinkled later.')],
  'Next.js 16': [say('Next.js 16, App Router. Pages and API in one place.')],
  TypeScript: [say('TypeScript catches my typos before you can.')],
  MongoDB: [say('MongoDB, with Mongoose models for tasks, teams and chats.')],
  'TanStack Query': [say('TanStack Query keeps the lists fresh when data changes.')],
  Zod: [say('Zod: same form rules in the browser and server.')],
  Frontend: [say('Frontend: where a pixel off keeps me up.')],
  Backend: [say('Backend: APIs and role checks. The quiet, serious part.')],
  Mobile: [say('Flutter and Kotlin. Trace taught them to behave.')],
  Data: [say('Data: the one place I never improvise.')],
  Cloud: [say('AWS and Cloudflare. I swing between clouds.')],
  Payments: [say('Checkout, wallets, invoices. Money code gets extra care.')],
  Quality: [say('Write the tests first, sleep well after.')],
};

/** links and buttons on a card, by the words on them */
export const buttons: Record<string, Quip[]> = {
  'See the work': [say("Good choice. Hold on, we're swinging.")],
  'Email me': [say('That one lands in my real inbox.')],
  'Read the case study': [say('The long version. No mask, more detail.')],
  'Open Trace': [say('That opens the real app, not a mock-up.')],
  "How it's built": [say('Under the hood: API, app and both parsers.')],
  'Try the demo': [say('Live demo. Move some tasks around.')],
  'Read the issue': [say('That story as a comic. You read, I pose.')],
  'Roll the credits': [say('Credits! Stay till the end, naturally.')],
  'View code': [say('The code is on GitHub. Be gentle.')],
  'Make your comic cover': [shout('Ooh, do the cover!'), say('Your own issue. I even pose for it.')],
  'hey@amegh.me': [say('Say hello. I reply without the mask.')],
  GitHub: [say('Commits and all. Even the late ones.')],
  LinkedIn: [say('The version of me that wears a collar.')],
  X: [say('Short thoughts, fewer webs.')],
  'Dev.to': [say('Where I write things down.')],
  Résumé: [say('My résumé, printed by a rather unfriendly newspaper.')],
  'amegh.me': [say('The tidy version of all this. No rooftops.')],
};
export const otherButton: Quip[] = [say("Go on, press it. I'm curious too."), hush('I did not wire a trap. Probably.')];

export const idle: Quip[] = [
  say("Still there? I've run out of poses."),
  think('They are reading. Or they went for chai.'),
  hush("Psst. There's more down the avenue."),
  think('I could really go for Kozhikode biryani.'),
  think('Did I push that last commit?'),
  say("Take your time. I'm paid in scrolls."),
];
export const back: Quip[] = [
  say('Going back? Missed something good, huh.'),
  say('Again? Happy to. My arms are fine.'),
  say('Rewind! Comics allow that.'),
  hush('We have been here. I recognise the pigeons.'),
  say('Second look. I respect a careful reader.'),
];
export const flips: Quip[] = [
  shout('Ta-da!'),
  say('You clicked, I flipped. Fair deal.'),
  shout('Careful, ticklish!'),
  say('That was a ten. I will not take questions.'),
  hush("Please don't make me do that after lunch."),
];
export const manyWebs: Quip[] = [
  shout('Easy! Web fluid is not free.'),
  say("Lovely. Now who's cleaning those walls?"),
  say("You're good at this. Suspiciously good."),
  think('The city council will have words with me.'),
];
export const tabBack: Quip[] = [
  say("Oh, you're back. I held the pose."),
  say('How was the other tab? Be honest.'),
  hush("I didn't move. Much."),
  say('Welcome back. Nothing fell while you were gone.'),
];
/** another day, same visitor */
export const again: Quip[] = [
  say('Back again? I saved your rooftop.'),
  shout('Hey, I know you!'),
  say('Twice in this city? You must like it here.'),
  say('You returned. The pigeons told me you might.'),
];
export const night: Quip[] = [
  hush('Up this late? Deploy nothing. Trust me.'),
  hush('Quiet hours. The bugs come out now.'),
  say('Night shift too? Drink some water.'),
];
export const morning: Quip[] = [
  say('Early one! Chai first, then we swing.'),
  think('Morning already? I only just hung up.'),
  say('Good morning. The city is still stretching.'),
];
export const phone: Quip[] = [
  say('Pocket-sized today. I fit, barely.'),
  say('On your phone? Swipe, and hold on tight.'),
  say('Small screen, same big city.'),
];
/** something in the city was touched, by the name it goes by */
export const pokes: Record<string, Quip[]> = {
  chai: [
    say('One strong chai, please. Less sugar.'),
    say('The higher the pour, the better the froth.'),
    shout('That kettle heard you!'),
    think('Chai break. I earned this. Probably.'),
  ],
  auto: [
    say('Autos here: black body, yellow roof. Very dapper.'),
    shout('Easy with the horn!'),
    say('No, he will not go by meter from here.'),
    say('One wheel in front, and still that confident.'),
  ],
  pizza: [
    say('Ring ring. Hot food, move aside.'),
    say('Twenty-one blocks, eight minutes. No pressure.'),
    say('He rings. I swing. We both deliver.'),
    think('Was one of those mine?'),
  ],
  pumpkin: [
    say('Somebody left these here. I am not asking.'),
    say('He grins like a passing build.'),
    hush('Candle still lit. Somebody cares.'),
    shout('Gently! Pumpkins have feelings.'),
  ],
  lighthouse: [
    say("Kozhikode's beach has a lighthouse. This one waves back."),
    say('You woke the lighthouse keeper.'),
    think('Ships must be very confused now.'),
    say('Big lamp. My torch is jealous.'),
  ],
  news: [
    say('Fresh headline. Still not about my good side.'),
    shout('Stop the presses!'),
    say('The Bugle never checks with me first.'),
    think('Could they print one nice thing?'),
  ],
  lamps: [
    say('Festival lights. Kozhikode likes a bit of sparkle.'),
    say('Lovely. Do that again at night.'),
    hush('I swing under those very carefully.'),
    say('One string, many bulbs. Good teamwork.'),
  ],
  tiffin: [
    say('My lunch! Three tiers of planning ahead.'),
    say('Rice below, curry middle, hope on top.'),
    hush('Never open a tiffin over the avenue.'),
    think('Is it lunch time yet?'),
  ],
};

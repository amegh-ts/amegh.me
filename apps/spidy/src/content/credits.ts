/** the end credits and the scene after them. Facts come from this folder and from the case studies on amegh.me */
import type {StopId} from './types';

export const tribute =
  '© 2026 Amegh T S, Kozhikode, Kerala, India. An unofficial fan tribute, not connected to Marvel or Sony.';

export const titleCard = {
  over: 'End of the avenue',
  title: 'The Credits',
  under: 'Stay till the end. There is one more page.',
};

export const maker = {by: 'Written, drawn and coded by', name: 'Amegh T S', from: 'in Kozhikode, Kerala'};

export const star = {role: 'The hero', actor: 'Himself', note: 'did all his own stunts'};

/** who turned up at each stop, in the order of the trip */
export const cast: Record<StopId, {role: string; actor: string}> = {
  cover: {role: 'Opening shot', actor: 'A water tower, holding still'},
  oppam: {role: 'At the office', actor: 'Four steel arms with views on the schedule'},
  trace: {role: 'At the ledger', actor: 'A very charged reader of bank messages'},
  travalet: {role: 'On the water', actor: 'A ferry, briefly in two halves'},
  unitide: {role: 'At the task board', actor: 'A man on a glider with one pumpkin'},
  skills: {role: 'In the big web', actor: 'Something black that tries on every skill'},
  experience: {role: 'In the rain', actor: 'A train, one carriage for every job'},
  contact: {role: 'At sunrise', actor: 'A small tiled house, as Home'},
};

export const extras = ['Auto-rickshaws, mostly keeping to the kerb', 'One chai stall', 'A lighthouse across the bay'];

export const tools: {name: string; job: string}[] = [
  {name: 'Three.js', job: 'the city'},
  {name: 'React', job: 'the words on it'},
  {name: 'GSAP', job: 'one gesture, one stop'},
  {name: 'TypeScript', job: 'most of the arguing'},
  {name: 'Vite', job: 'the build'},
  {name: 'Cloudflare Workers', job: 'delivery'},
];

export const thanksTo = {
  body: 'Hero body: made from the MakeHuman base mesh and “Superhero Male” by Quaternius (both CC0), reshaped and repainted.',
  /* the names are the ones the licence files of the fonts give */
  fonts: [
    'Bangers, by The Bangers Project Authors',
    'Barlow and Barlow Condensed, by The Barlow Project Authors',
    'Both under the SIL Open Font License',
  ],
  sounds: {
    text: 'Wind and rain: “Oculus Audio Pack 01” by Oculus VR, LLC, licensed under CC BY 4.0, shortened and levelled. The other sounds are CC0.',
    links: [
      {name: 'The pack', href: 'https://developers.meta.com/vr/downloads/package/oculus-audio-pack-1/'},
      {name: 'Its licence', href: 'https://creativecommons.org/licenses/by/4.0/'},
    ],
  },
  weather: {text: 'Weather data by Open-Meteo.com', href: 'https://open-meteo.com/'},
};

export const gags = [
  'No web was harmed. A few were stretched.',
  'The villains were paid in draw calls.',
  'Stunts done by maths. Please try the maths at home.',
  'The rain is drawn again every single frame.',
];

export const special = {who: 'You', why: 'for scrolling this far'};

/** the one page after the credits: a narrator, then three balloons */
export const tease = {
  caption: 'Meanwhile, in Kozhikode...',
  lines: [
    'Trace started in November 2026. I am still building it.',
    'Two write-ups are planned: a timezone audit, and SEO lessons from a travel portal.',
    'The issue after that has a blank cover. It could be your project.',
  ],
  end: 'Amegh swings again',
};

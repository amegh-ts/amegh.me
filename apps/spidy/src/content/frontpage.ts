/** what the front page says about the visitor's photograph. Headlines stay at seven words or fewer */
import {email} from './contact';
import {origin} from './experience';
import {oppam} from './oppam';
import {powers} from './skills';
import {trace} from './trace';
import {travalet} from './travalet';
import type {StopId} from './types';
import {unitide} from './unitide';

/** a stop, or anywhere between two of them */
export type Scoop = StopId | 'flight';

export const headlines: Record<Scoop, readonly string[]> = {
  cover: [
    'Masked stranger poses, refuses to smile',
    'Hero seen before morning coffee',
    'City wakes to suspicious red legs',
    'Rooftop loiterer claims to be working',
    'He was here the whole time',
    'Neighbours report excellent squatting form',
    'New in town, already on roofs',
  ],
  oppam: [
    'Masked man files a support ticket',
    'Booking confirmed: one hero, one rooftop',
    'Spider found between two counselling sessions',
    'Hero takes a breather, nobody minds',
    'Invoice sent to local web slinger',
    'Staff leave request: fighting crime, Tuesday',
    'Calm restored, hero still booked solid',
  ],
  trace: [
    'Hero checks bank balance, stays masked',
    'Web fluid purchase traced to hero',
    'Every rupee accounted for, says spider',
    'Masked saver spotted near his money',
    'No ads, no logins, one hero',
    'Suit repairs blow this month’s budget',
    'Spider senses a suspicious transaction',
  ],
  travalet: [
    'Hero on holiday, skyline not consulted',
    'Tourist in full mask causes stir',
    'Package deal includes free rooftop hero',
    'Spider seen comparing hotel views',
    'Local man travels without any luggage',
    'Best view in town already taken',
    'Booking portal fails to book spider',
  ],
  unitide: [
    'Hero late for stand-up, blames traffic',
    'Task overdue: save city, medium priority',
    'Masked colleague refuses to fill timesheet',
    'Whole team sees him on calendar',
    'Spider assigns ticket to himself',
    'Meeting moved to nearest rooftop',
    'Sprint ends, hero keeps swinging anyway',
  ],
  skills: [
    'Hero shows off, orbs unimpressed',
    'Seven powers, one very tight suit',
    'Spider caught juggling the whole stack',
    'Backend strength surprises passing pigeons',
    'Local talent refuses to specialise',
    'Mysterious glowing balls follow masked man',
    'Frontend and backend, same red hands',
  ],
  experience: [
    'Masked man revisits his origin story',
    'Intern years: the untold rooftop chapter',
    'Résumé spotted hanging in mid air',
    'Hero reads own past, nods politely',
    'Career ladder ignored, webs preferred',
    'Side quests now outnumber arch enemies',
    'Still shipping, say sources on roof',
  ],
  contact: [
    'Hero waits by phone, looks hopeful',
    'Wanted: your message, reward unclear',
    'Masked man now accepting emails',
    'Say hello before he swings off',
    'Spider signal replaced by inbox',
    'He reads every message, mostly upright',
    'Editor urges readers to write him',
  ],
  flight: [
    'Blur over city confirmed to be him',
    'Man flies, forgets to wave',
    'Gravity files complaint against local hero',
    'Commuter skips bus, takes the sky',
    'Pigeons demand right of way',
    'Photographer barely catches red streak',
    'No brakes, no worries, says spider',
    'Upside down again, sources confirm',
  ],
};

export const photoCaptions: Record<Scoop, readonly string[]> = {
  cover: [
    'The suspect, moments before the day began.',
    'He held still for almost a second.',
    'Seen on a rooftop, looking pleased.',
  ],
  oppam: [
    'Seen at the Oppam stop, clearly on a break.',
    'The hero, between one ticket and the next.',
    'Witnesses say he was thinking about pricing.',
  ],
  trace: [
    'Seen at the Trace stop, counting something.',
    'The suspect, keeping an eye on expenses.',
    'He would not say what the suit cost.',
  ],
  travalet: [
    'Seen at the Travalet stop, admiring the skyline.',
    'Sightseeing, or looking for his next swing.',
    'The tourist who never buys a ticket.',
  ],
  unitide: [
    'Seen at the UniTide stop, avoiding a meeting.',
    'He says this counts as remote work.',
    'The team has been told he is busy.',
  ],
  skills: [
    'The hero and his collection of round things.',
    'A rare sight: every power at once.',
    'Practising in public, again.',
  ],
  experience: [
    'Looking back, without looking down.',
    'The hero among chapters of his own past.',
    'He insists all of this really happened.',
  ],
  contact: [
    'Waiting for somebody to say hello.',
    'The last stop, and he is still here.',
    'Seen looking straight at the reader, probably.',
  ],
  flight: [
    'Caught between two places, at full speed.',
    'This paper does not know how he stays up.',
    'One frame before he was gone.',
  ],
};

export interface Story {
  title: string;
  /** a fact, in the words the rest of the site already uses */
  body: string;
}
const [intern, webeaz, travel, now, solo] = origin;
export const stories: Record<Scoop, Story> = {
  cover: {title: 'Developer behind mask', body: `${intern.place}, ${intern.when}: ${intern.text}`},
  oppam: {title: 'By day, a day job', body: oppam.text},
  trace: {title: 'Money matters', body: `${trace.title}. ${solo.text}`},
  travalet: {title: 'Travel desk', body: travalet.text},
  unitide: {title: 'Built alone', body: unitide.text},
  skills: {
    title: 'Powers listed',
    body: powers
      .slice(0, 4)
      .map(([name, what]) => `${name}: ${what}.`)
      .join(' '),
  },
  experience: {
    title: 'The record shows',
    body: `${webeaz.place}, ${webeaz.when}: ${webeaz.text} ${travel.place}, ${travel.when}.`,
  },
  contact: {title: 'Letters welcome', body: `The developer answers to ${email}. ${solo.text}`},
  flight: {title: 'Meanwhile at the desk', body: `${now.place}, ${now.when}: ${now.text}`},
};

export const prices = [
  'One web cartridge',
  'Free, like the webs',
  'Two samosas',
  'A kind word',
  'Exact change only',
] as const;

export const paper = {
  kickers: ['Exclusive', 'Late news', 'Reader’s photo', 'Just in'],
  city: 'Kozhikode',
  credit: 'Photo: you',
  site: 'spidy.amegh.me',
  small: 'An unofficial fan tribute, not connected to Marvel or Sony. The facts about the developer are real.',
};

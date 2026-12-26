/* the festival days of Kozhikode: which dressing the city wears, and the one line it says about it.
 *
 * update each year from the Kerala government holiday list
 */

export const FESTIVAL_IDS = [
  'christmas',
  'newyear',
  'republic',
  'independence',
  'piravi',
  'vishu',
  'onam',
  'eid',
  'bakrid',
  'deepavali',
  'karthika',
  'litfest',
  'cityoflit',
] as const;
export type FestivalId = (typeof FESTIVAL_IDS)[number];

/** dates are Asia/Kolkata. `YYYY-MM-DD` happens once, `MM-DD` every year */
interface Span {
  id: FestivalId;
  from: string;
  to: string;
  /** on the first day, only from this hour: the evening before */ fromHour?: number;
  /** depends on the sighting of the moon, may move by a day */ moon?: boolean;
  /** Onam only: the day of Thiruvonam, when the flower carpet is full */ full?: string;
  /** the feast day itself, where the season is longer than it */ day?: string;
}

const EVENING = 17;

/* in the order they take precedence: the shorter occasion first */
export const SPANS: Span[] = [
  {id: 'newyear', from: '12-31', to: '01-01'},
  {id: 'republic', from: '01-26', to: '01-26'},
  {id: 'independence', from: '08-15', to: '08-15'},
  {id: 'piravi', from: '11-01', to: '11-01'},
  {id: 'eid', from: '2026-03-19', to: '2026-03-21', fromHour: EVENING, day: '2026-03-20'},
  {id: 'eid', from: '2027-03-09', to: '2027-03-11', fromHour: EVENING, moon: true, day: '2027-03-10'},
  {id: 'bakrid', from: '2026-05-27', to: '2026-05-29', fromHour: EVENING, day: '2026-05-28'},
  {id: 'bakrid', from: '2027-05-16', to: '2027-05-18', fromHour: EVENING, moon: true, day: '2027-05-17'},
  {id: 'vishu', from: '2026-04-08', to: '2026-04-16', day: '2026-04-15'},
  {id: 'vishu', from: '2027-04-08', to: '2027-04-16', day: '2027-04-15'},
  {id: 'onam', from: '2026-08-16', to: '2026-08-28', full: '2026-08-26'},
  /* the 2027 start is not official */
  {id: 'onam', from: '2027-09-03', to: '2027-09-14', full: '2027-09-12'},
  {id: 'deepavali', from: '2026-11-08', to: '2026-11-08'},
  {id: 'deepavali', from: '2027-10-28', to: '2027-10-28'},
  {id: 'karthika', from: '2026-11-24', to: '2026-11-24'},
  /* a forecast (one source, from the Malayalam calendar): confirm against the Kerala holiday list */
  {id: 'karthika', from: '2027-12-12', to: '2027-12-12'},
  {id: 'litfest', from: '2027-01-21', to: '2027-01-24'},
  {id: 'cityoflit', from: '06-23', to: '06-23'},
  {id: 'christmas', from: '12-01', to: '01-06', day: '12-25'},
];

/** rings of the flower carpet when it is full */
export const RINGS = 6;

export interface Today {
  /** YYYY-MM-DD */ date: string;
  /** 0 to 23 */ hour: number;
}

/** the day and hour in Kozhikode, wherever the visitor is */
export function kozhikodeToday(now = new Date()): Today {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map(p => [p.type, p.value]),
  );
  return {date: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour)};
}

function covers({from, to, fromHour}: Span, {date, hour}: Today) {
  const day = from.length === 5 ? date.slice(5) : date;
  /* a yearly season may run over New Year */
  const inside = from <= to ? day >= from && day <= to : day >= from || day <= to;
  return inside && !(fromHour && day === from && hour < fromHour);
}

const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 864e5;

/** one ring on Atham, one more as the days pass, all of them from Thiruvonam */
export function ringsOn(date: string) {
  const span = SPANS.find(s => s.id === 'onam' && date >= s.from && date <= s.to);
  if (!span) return RINGS;
  return 1 + Math.round((RINGS - 1) * Math.min(1, days(span.from, date) / days(span.from, span.full!)));
}

/** at most two dressings at once. `asked` is the `?festival=` of the address */
export function festivalsOn(today: Today, asked?: string | null): FestivalId[] {
  if (asked === 'none') return [];
  const forced = (asked ?? '').split(',').filter((id): id is FestivalId => FESTIVAL_IDS.includes(id as FestivalId));
  const found = forced.length ? forced : SPANS.filter(s => covers(s, today)).map(s => s.id);
  return [...new Set(found)].slice(0, 2);
}

/** where a day falls in its festival */
export type Phase = 'before' | 'eve' | 'day' | 'after';

export function phaseOn(id: FestivalId, {date, hour}: Today): Phase {
  const span = SPANS.find(s => s.id === id && covers(s, {date, hour}));
  /* asked for out of season: the day itself */
  if (!span) return 'day';
  const feast = span.day ?? span.full ?? span.from,
    today = feast.length === 5 ? date.slice(5) : date;
  if (today === feast) return 'day';
  /* a yearly season may run over New Year: January comes after December */
  const passed = feast.length === 5 && span.from > span.to ? today > feast || today <= span.to : today > feast;
  if (passed) return 'after';
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  const tomorrow = next.toISOString().slice(0, 10);
  return (feast.length === 5 ? tomorrow.slice(5) : tomorrow) === feast ? 'eve' : 'before';
}

/** the hour from which a line may speak of tonight */
const DUSK = 18;

/** the sign says one of these: at most nine words, no greeting formulas, nothing the day cannot show */
const SAY: Record<FestivalId, (phase: Phase, night: boolean, today: Today) => string> = {
  christmas: (phase, night) =>
    phase === 'day'
      ? 'Christmas Day in Kozhikode'
      : phase === 'eve'
        ? night
          ? 'Christmas Eve in Kozhikode: the stars are lit'
          : 'Christmas is tomorrow: the paper stars are up'
        : phase === 'after'
          ? 'Christmas days: the stars stay up till January'
          : 'Christmas is coming: paper stars are up in Kozhikode',
  /* two days: the last of one year and the first of the next */
  newyear: (_, night, {date}) =>
    date.endsWith('01-01')
      ? "New Year's Day in Kozhikode"
      : night
        ? 'Last night of the year in Kozhikode'
        : 'The last day of the year in Kozhikode',
  republic: (_, night) => (night ? 'Republic Day evening in Kozhikode' : '26 January: Republic Day in Kozhikode'),
  independence: (_, night) =>
    night ? 'Independence Day evening in Kozhikode' : '15 August: Independence Day in Kozhikode',
  /* Kerala's formation day: a day of the language and of kasavu dress, with no decorations of its own */
  piravi: (_, night) =>
    night ? 'Kerala Piravi evening in Kozhikode' : "Kerala Piravi: Kerala's own day, Malayalam and kasavu",
  vishu: (phase, night) =>
    phase === 'day'
      ? 'Vishu in Kozhikode: the konna is out'
      : phase === 'eve'
        ? night
          ? 'Vishu is tomorrow: kani at first light'
          : 'Vishu is tomorrow: yellow konna all over'
        : phase === 'after'
          ? 'Vishu days: the konna is still out'
          : 'Vishu is coming: the konna is out',
  onam: phase =>
    phase === 'day'
      ? 'Thiruvonam in Kozhikode: the pookalam is full'
      : phase === 'eve'
        ? 'Uthradam: Thiruvonam is tomorrow'
        : phase === 'after'
          ? 'Onam days go on in Kozhikode'
          : 'Onam days: the pookalam grows each morning',
  eid: (phase, night) =>
    phase === 'eve'
      ? 'Eid is tomorrow: Kozhikode is up late'
      : phase === 'after'
        ? 'Eid days in Kozhikode'
        : night
          ? 'Eid evening in Kozhikode'
          : 'Eid in Kozhikode: new clothes, full plates',
  bakrid: (phase, night) =>
    phase === 'eve'
      ? 'Bakrid is tomorrow in Kozhikode'
      : phase === 'after'
        ? 'Bakrid days in Kozhikode'
        : night
          ? 'Bakrid evening in Kozhikode'
          : 'Bakrid in Kozhikode today',
  deepavali: (_, night) =>
    night ? 'Deepavali: a few lamps and some sweets' : 'Deepavali in Kozhikode: a few lamps tonight',
  karthika: (_, night) =>
    night ? 'Thrikkarthika: small lamps on every ledge tonight' : 'Thrikkarthika: the lamps are lit at dusk',
  litfest: (_, __, {date}) => {
    const span = SPANS.find(s => s.id === 'litfest' && date >= s.from && date <= s.to);
    return date === span?.from
      ? 'The literature festival opens on Kozhikode beach'
      : date === span?.to
        ? 'Last day of the literature festival in Kozhikode'
        : 'Literature festival days on Kozhikode beach';
  },
  cityoflit: () => '23 June: City of Literature Day in Kozhikode',
};

export const lineFor = (id: FestivalId, today: Today) =>
  SAY[id](phaseOn(id, today), today.hour >= DUSK || today.hour < 4, today);

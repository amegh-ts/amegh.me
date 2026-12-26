/* The year as Kozhikode lives it. The date in India decides the season; the live weather decides the rain.
 * winter      Dec to Feb   dry season, mist at dawn, mango trees in flower
 * summer      Mar to May   pre-monsoon heat, kanikonna and gulmohar in bloom
 * monsoon     Jun to Sep   Edavappathi, the southwest monsoon (normal onset 1 June)
 * thulavarsham Oct to Nov  the northeast monsoon: clear mornings, afternoon storms */

export const SEASON_IDS = ['winter', 'summer', 'monsoon', 'thulavarsham'] as const;
export type SeasonId = (typeof SEASON_IDS)[number];
/** how much of each season the day has; they add up to 1 */
export type Weights = Partial<Record<SeasonId, number>>;

export const SEASON_LINES: Record<SeasonId, string> = {
  winter: 'Dry season in Kozhikode',
  summer: 'Summer in Kozhikode',
  monsoon: 'Monsoon in Kozhikode',
  thulavarsham: 'Thulavarsham in Kozhikode',
};

/** month and day each one begins */
const STARTS: [SeasonId, number, number][] = [
  ['winter', 12, 1],
  ['summer', 3, 1],
  ['monsoon', 6, 1],
  ['thulavarsham', 10, 1],
];

/** days on each side of a boundary over which one season turns into the next */
export const BLEND_DAYS = 5;

const DAY = 86_400_000;

/** `2026-12-25`: today in India (UTC+5:30, no summer time) */
export const dateThere = (now = new Date()) => new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);

/** every boundary of the years around a date, oldest first */
const boundaries = (year: number) =>
  [year - 1, year, year + 1]
    .flatMap(y => STARTS.map(([id, m, d]) => ({id, at: Date.UTC(y, m - 1, d)})))
    .sort((a, b) => a.at - b.at);

const at = (date: string) => Date.parse(`${date}T00:00:00Z`);

export function seasonOn(date: string): SeasonId {
  const t = at(date);
  return boundaries(Number(date.slice(0, 4))).findLast(b => b.at <= t)!.id;
}

/** near a boundary two seasons share the day, turning gently over `BLEND_DAYS` on each side */
export function weightsOn(date: string): Weights {
  const t = at(date),
    list = boundaries(Number(date.slice(0, 4))),
    near = list.findIndex(b => Math.abs(t - b.at) / DAY < BLEND_DAYS);
  if (near < 1) return {[seasonOn(date)]: 1};
  const q = (t - list[near].at) / DAY / (2 * BLEND_DAYS) + 0.5,
    k = q * q * (3 - 2 * q);
  return {[list[near - 1].id]: 1 - k, [list[near].id]: k};
}

/** the yearly ban on trawling in Kerala: 9 June to 31 July. The boats stay ashore */
export const boatsAshore = (date: string) => date.slice(5) >= '06-09' && date.slice(5) <= '07-31';

const isSeason = (word: string | null): word is SeasonId => (SEASON_IDS as readonly string[]).includes(word ?? '');

/** what the city shows. a forced `monsoon` or the like is that one, `off` is the city without any; anything else
    goes by the date */
export function seasonShown(date: string, asked: string | null): {weights: Weights; main: SeasonId; ashore: boolean} {
  if (asked === 'off') return {weights: {}, main: seasonOn(date), ashore: false};
  if (isSeason(asked)) return {weights: {[asked]: 1}, main: asked, ashore: asked === 'monsoon'};
  const weights = weightsOn(date),
    main = (Object.keys(weights) as SeasonId[]).reduce((a, b) => (weights[b]! > weights[a]! ? b : a));
  return {weights, main, ashore: boatsAshore(date)};
}

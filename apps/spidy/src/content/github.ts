/** recent public work, from GitHub's own list of events. Asked once a visit, silent when it fails */
import {word} from '@/app/forced';
import {socials} from './contact';

export type Verb =
  | 'pushed to'
  | 'started'
  | 'released'
  | 'opened a pull request on'
  | 'merged into'
  | 'closed a pull request on'
  | 'opened up';

export interface Item {
  /** the short name, without the account */ repo: string;
  verb: Verb;
  when: string;
}

/** all that is read of an event: no branches, hashes, messages, titles or people */
export interface Deed {
  repo: string;
  verb: Verb;
  /** ms since 1970 */ at: number;
}

export const profile = socials.find(s => s.label === 'GitHub')!.href;
/* the account is the first part of the site's own link to it */
export const account = new URL(profile).pathname.split('/')[1];

const URL_ = `https://api.github.com/users/${account}/events/public?per_page=30`;

type Fields = Record<string, unknown>;
const fields = (v: unknown): Fields => (typeof v === 'object' && v !== null ? (v as Fields) : {});

function verbOf(type: unknown, payload: Fields): Verb | null {
  if (type === 'PushEvent') return 'pushed to';
  if (type === 'ReleaseEvent') return 'released';
  if (type === 'PublicEvent') return 'opened up';
  if (type === 'CreateEvent')
    return payload.ref_type === 'repository' ? 'started' : payload.ref_type === 'tag' ? 'released' : null;
  if (type !== 'PullRequestEvent') return null;
  if (payload.action === 'opened') return 'opened a pull request on';
  if (payload.action === 'merged') return 'merged into';
  if (payload.action !== 'closed') return null;
  return fields(payload.pull_request).merged === true ? 'merged into' : 'closed a pull request on';
}

/** only the account's own repositories get through: nobody else's, no organisation's */
export function parse(data: unknown): Deed[] | null {
  if (!Array.isArray(data)) return null;
  return data.flatMap((entry: unknown) => {
    const event = fields(entry),
      name = fields(event.repo).name,
      at = typeof event.created_at === 'string' ? Date.parse(event.created_at) : NaN,
      verb = verbOf(event.type, fields(event.payload));
    if (typeof name !== 'string' || !name.startsWith(`${account}/`) || !verb || !Number.isFinite(at)) return [];
    const repo = name.slice(account.length + 1);
    return /^[\w.-]+$/.test(repo) ? [{repo, verb, at}] : [];
  });
}

const HOUR = 3_600_000,
  DAY = 24 * HOUR;

export function ago(ms: number) {
  if (ms < HOUR) return 'just now';
  if (ms < DAY) return ms < 2 * HOUR ? '1 hour ago' : `${Math.floor(ms / HOUR)} hours ago`;
  const days = Math.floor(ms / DAY);
  if (days === 1) return 'yesterday';
  return days < 14 ? `${days} days ago` : `${Math.floor(days / 7)} weeks ago`;
}

/** the three newest, each repository and verb once, nothing older than 30 days */
export function newsOf(deeds: readonly Deed[], now: number): Item[] {
  const seen = new Set<string>();
  return deeds
    .filter(d => now - d.at <= 30 * DAY)
    .sort((a, b) => b.at - a.at)
    .filter(d => !seen.has(`${d.repo} ${d.verb}`) && !!seen.add(`${d.repo} ${d.verb}`))
    .slice(0, 3)
    .map(({repo, verb, at}) => ({repo, verb, when: ago(now - at)}));
}

/** `demo` in the developer panel: made-up repositories, to look at without asking anybody */
export function sample(now: number) {
  const event = (type: string, repo: string, hours: number, payload = {}) => ({
    type,
    repo: {name: `${account}/${repo}`},
    created_at: new Date(now - hours * HOUR).toISOString(),
    payload,
  });
  return [
    event('PushEvent', 'example-app', 2),
    event('CreateEvent', 'sample-toolkit', 30, {ref_type: 'repository'}),
    event('ReleaseEvent', 'demo-widgets', 24 * 5),
  ];
}

const KEY = 'spidy-github',
  /** how long an answer is kept */ KEPT = 15 * 60_000;
let asked: Promise<Deed[]> | undefined;

async function ask(): Promise<Deed[]> {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    if (kept && Array.isArray(kept.deeds) && Date.now() - kept.when < KEPT) return kept.deeds;
  } catch {
    /* private mode asks again on the next page */
  }
  let deeds: Deed[] = [];
  try {
    const answer = await fetch(URL_, {signal: AbortSignal.timeout(3000)});
    if (answer.ok) deeds = parse(await answer.json()) ?? [];
  } catch {
    /* offline, slow or blocked: the paper does without */
  }
  try {
    /* a refusal (403, 429) is kept too, so it is not asked again at once */
    sessionStorage.setItem(KEY, JSON.stringify({when: Date.now(), deeds}));
  } catch {
    /* as above */
  }
  return deeds;
}

/** never rejects; an empty list means there is nothing to show */
export function loadActivity(): Promise<Item[]> {
  const forced = word('github');
  if (forced === 'off') return Promise.resolve([]);
  const deeds = forced === 'demo' ? Promise.resolve(parse(sample(Date.now())) ?? []) : (asked ??= ask());
  return deeds.then(d => newsOf(d, Date.now()));
}

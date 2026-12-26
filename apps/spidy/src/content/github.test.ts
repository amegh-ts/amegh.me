import {afterEach, expect, test, vi} from 'vitest';
import {account, ago, newsOf, parse, profile, sample} from './github';
import {activityHeadline, activityHeadlines} from './headlines';

const now = Date.parse('2026-12-25T12:00:00Z'),
  hour = 3_600_000;
const event = (type: string, name: string, hours: number, payload: object = {}) => ({
  id: '1',
  type,
  repo: {name},
  created_at: new Date(now - hours * hour).toISOString(),
  payload,
});
const mine = (type: string, repo: string, hours = 1, payload: object = {}) =>
  event(type, `${account}/${repo}`, hours, payload);
const news = (data: unknown) => newsOf(parse(data) ?? [], now);

test('the account comes from the link on the site', () => {
  expect(profile).toContain(`github.com/${account}`);
});

test('other people, organisations and look-alike names are dropped', () => {
  const names = [`someone/app`, `Some-Org/work`, `${account}-work/app`, account, `${account}/`, `${account}/a/b`];
  expect(news(names.map(n => event('PushEvent', n, 1)))).toEqual([]);
});

test('nothing but the short name, a verb and a time comes out', () => {
  const [item] = news([
    mine('PushEvent', 'app', 2, {ref: 'refs/heads/secret', head: 'abc123', commits: [{message: 'private words'}]}),
  ]);
  expect(item).toEqual({repo: 'app', verb: 'pushed to', when: '2 hours ago'});
});

test('each kind of event has its verb, and the rest are ignored', () => {
  const verb = (type: string, payload?: object) => news([mine(type, 'app', 1, payload)])[0]?.verb;
  expect(verb('CreateEvent', {ref_type: 'repository'})).toBe('started');
  expect(verb('CreateEvent', {ref_type: 'tag'})).toBe('released');
  expect(verb('CreateEvent', {ref_type: 'branch'})).toBeUndefined();
  expect(verb('ReleaseEvent')).toBe('released');
  expect(verb('PublicEvent')).toBe('opened up');
  expect(verb('PullRequestEvent', {action: 'opened'})).toBe('opened a pull request on');
  expect(verb('PullRequestEvent', {action: 'merged'})).toBe('merged into');
  expect(verb('PullRequestEvent', {action: 'closed', pull_request: {merged: true}})).toBe('merged into');
  expect(verb('PullRequestEvent', {action: 'closed'})).toBe('closed a pull request on');
  expect(verb('PullRequestEvent', {action: 'labeled'})).toBeUndefined();
  for (const type of ['IssuesEvent', 'IssueCommentEvent', 'WatchEvent', 'ForkEvent', 'DeleteEvent'])
    expect(verb(type)).toBeUndefined();
});

test('repeats become one with the newest time, three at most, newest first', () => {
  const found = news([
    mine('PushEvent', 'a', 50),
    mine('PushEvent', 'a', 3),
    mine('PushEvent', 'b', 5),
    mine('PushEvent', 'c', 30),
    mine('PushEvent', 'd', 100),
  ]);
  expect(found.map(i => `${i.repo} ${i.when}`)).toEqual(['a 3 hours ago', 'b 5 hours ago', 'c yesterday']);
});

test('time in plain words, nothing past 30 days', () => {
  expect([0.5, 1, 2, 24, 24 * 5, 24 * 21].map(h => ago(h * hour))).toEqual([
    'just now',
    '1 hour ago',
    '2 hours ago',
    'yesterday',
    '5 days ago',
    '3 weeks ago',
  ]);
  expect(news([mine('PushEvent', 'old', 24 * 31)])).toEqual([]);
});

test('a strange answer is no answer', () => {
  expect(parse(null)).toBeNull();
  expect(parse({message: 'API rate limit exceeded'})).toBeNull();
  expect(parse([null, 4, {}, {type: 'PushEvent', repo: {name: 7}}])).toEqual([]);
  expect(parse([{...mine('PushEvent', 'app'), created_at: 'soon'}])).toEqual([]);
});

test('the sample gives three items', () => {
  expect(news(sample(now))).toHaveLength(3);
});

test('every headline names the repository, the verb and the time', () => {
  const item = {repo: 'example-app', verb: 'pushed to', when: '2 hours ago'} as const;
  expect(activityHeadlines.length).toBeGreaterThanOrEqual(6);
  activityHeadlines.forEach((_, i) => {
    for (const word of Object.values(item)) expect(activityHeadline(item, i)).toContain(word);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

test('asks once a visit, and a refusal is silent', async () => {
  const fetched = vi.fn(async () => new Response('{}', {status: 403}));
  vi.stubGlobal('fetch', fetched);
  const {loadActivity} = await import('./github');
  expect(await loadActivity()).toEqual([]);
  expect(await loadActivity()).toEqual([]);
  expect(fetched).toHaveBeenCalledTimes(1);
});

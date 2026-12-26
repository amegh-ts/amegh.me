import {expect, test} from 'vitest';
import {origin} from './experience';
import {stories} from './stories';

const pages = Object.values(
  import.meta.glob<string>(
    [
      '../../../profile/src/pages/About.tsx',
      '../../../profile/src/pages/work/Oppam.tsx',
      '../../../profile/src/pages/work/ClubTravalet.tsx',
    ],
    {query: '?raw', import: 'default', eager: true},
  ),
).join(' ');

test('tells one short story for each job, not for the side quests', () => {
  expect(stories).toHaveLength(origin.length - 1);
  stories.forEach((s, i) => {
    expect(origin[i].place).toContain(s.short);
    expect(s.lines.length + 1).toBeGreaterThanOrEqual(3);
    expect(s.lines.length + 1).toBeLessThanOrEqual(4);
  });
});

test('names nothing and counts nothing the pages do not', () => {
  const told = stories.flatMap(s => [...s.lines, s.last]).join(' ');
  const facts = ['Jobio', 'BSc', 'MERN', 'REST APIs', 'state management', 'six months', 'SEO', 'Stripe', 'Razorpay'];
  for (const fact of [...facts, 'wallet', 'HR modules', 'timezone', 'Vitest', 'Playwright', 'sitemaps']) {
    expect(told.toLowerCase()).toContain(fact.toLowerCase());
    expect(pages.toLowerCase(), fact).toContain(fact.toLowerCase());
  }
  expect(told).not.toMatch(/\d/);
});

test('leads to the case study only where there is a project stop', () => {
  expect(stories.map(s => s.caseStudy)).toEqual([undefined, undefined, 'travalet', 'oppam']);
});

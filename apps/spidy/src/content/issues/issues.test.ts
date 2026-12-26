import {expect, test} from 'vitest';
import {issues} from '.';
import {ISSUE_IDS} from './types';

test.each(ISSUE_IDS)('issue %s has a cover, pages and links', id => {
  const issue = issues[id];
  expect(issue.id).toBe(id);
  expect(issue.number).toBe(ISSUE_IDS.indexOf(id) + 1);
  for (const words of Object.values(issue.cover)) expect(words).not.toBe('');
  expect(issue.pages).toHaveLength(6);
  for (const page of issue.pages) {
    expect(page.title).not.toBe('');
    expect(page.caps.length).toBeGreaterThan(0);
  }
  expect(issue.links.length).toBeGreaterThan(0);
  for (const {href} of issue.links) expect(href).toMatch(/^https:\/\//);
  expect(issue.plain).toMatch(/^https:\/\/amegh\.me\/work\//);
});

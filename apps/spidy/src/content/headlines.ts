import type {Item} from './github';

/** what the paper has to say about him, on the big screens and on its own page */
export const headlines = [
  'Hero or full-stack menace?',
  'Masked man ships on a Friday',
  'Wanted: photos of his commits',
  'Bug count falls, spiders suspected',
];

/** for his recent public work on GitHub (github.ts), in the same voice */
export const activityHeadlines: ((item: Item) => string)[] = [
  i => `Stop press: masked man ${i.verb} ${i.repo}, ${i.when}`,
  i => `Witnesses say he ${i.verb} ${i.repo} ${i.when}`,
  i => `Suspect ${i.verb} ${i.repo} ${i.when}, sources say`,
  i => `Police confirm he ${i.verb} ${i.repo} ${i.when}`,
  i => `Developer ${i.verb} ${i.repo} ${i.when}. City unmoved`,
  i => `Masked man ${i.verb} ${i.repo} ${i.when}. No comment`,
  i => `Neighbours report he ${i.verb} ${i.repo} ${i.when}`,
];

export const activityHeadline = (item: Item, n: number) => activityHeadlines[n % activityHeadlines.length](item);

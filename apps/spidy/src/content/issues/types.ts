import type {Action} from '../types';

export const ISSUE_IDS = ['oppam', 'trace', 'travalet', 'unitide'] as const;
export type IssueId = (typeof ISSUE_IDS)[number];

/** the words of one page. The layout of the issue decides where each one lands */
export interface IssuePage {
  title: string;
  /** caption boxes: the narrator, plain facts */ caps: string[];
  /** speech balloons */ says: string[];
  /** short labels drawn into the panels */ items: string[];
  noise?: string;
}
export interface Issue {
  id: IssueId;
  number: number;
  name: string;
  cover: {series: string; date: string; price: string; tagline: string; blurb: string};
  pages: IssuePage[];
  links: Action[];
  /** the written case study on the main site */ plain: string;
}

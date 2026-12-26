import {oppam} from './oppam';
import {trace} from './trace';
import {travalet} from './travalet';
import type {Issue, IssueId} from './types';
import {unitide} from './unitide';

export const issues: Record<IssueId, Issue> = {oppam, trace, travalet, unitide};

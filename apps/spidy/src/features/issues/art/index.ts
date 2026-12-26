import type {IssueId} from '@/content/issues/types';
import {comic as oppam} from './oppam';
import type {Comic} from './parts';
import {comic as trace} from './trace';
import {comic as travalet} from './travalet';
import {comic as unitide} from './unitide';

export const comics: Record<IssueId, Comic> = {oppam, trace, travalet, unitide};

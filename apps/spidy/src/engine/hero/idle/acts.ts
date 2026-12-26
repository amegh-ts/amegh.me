import type {Act} from './act';
import {aloft} from './aloft';
import {pushUps} from './exercise';
import {fidgets} from './fidgets';
import {standing} from './standing';

/** everything he can do while he waits. A stop names its own in `place.acts` */
export const ACTS = {...standing, pushUps, ...aloft, ...fidgets} satisfies Record<string, Act>;
export type ActName = keyof typeof ACTS;

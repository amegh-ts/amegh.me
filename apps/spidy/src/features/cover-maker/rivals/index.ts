/* everybody he can meet on a cover. New one: a file here, a line in this list */
import {boss} from './boss';
import {doctor} from './doctor';
import {goblin} from './goblin';
import {illusionist} from './illusionist';
import {storm} from './storm';
import {venom} from './venom';
import type {Rival} from './rival';

export const RIVALS: {name: string; who: Rival | null}[] = [
  {name: 'Nobody', who: null},
  {name: 'The doctor', who: doctor},
  {name: 'The goblin', who: goblin},
  {name: 'The black suit', who: venom},
  {name: 'The storm', who: storm},
  {name: 'The illusionist', who: illusionist},
  {name: 'The boss', who: boss},
];

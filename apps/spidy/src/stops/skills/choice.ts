import {makeChoice} from '@/engine/lib/choice';

/** the power picked out: the orbs and the list show the same one */
export const skill = makeChoice();

/** the row left open by a press: it closes the one that is open, but not one that focus has only just opened */
export const afterPress = (was: number | null, row: number, justFocused: boolean) =>
  was === row && !justFocused ? null : row;

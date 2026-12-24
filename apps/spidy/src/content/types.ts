/** the trip in order. Adding a stop starts here; the compiler then asks for its text, card and scene */
export const STOP_IDS = ['cover', 'oppam', 'trace', 'travalet', 'unitide', 'skills', 'experience', 'contact'] as const;
export type StopId = (typeof STOP_IDS)[number];

export interface Action {
  label: string;
  href: string;
}
export interface Mission {
  id: StopId;
  label: string;
  cap: string;
  where: string;
  title: string;
  text: string;
  stack: string[];
  actions: Action[];
}

/* the weather asked of the city, in plain numbers. No Three here: the page sets it before the city has loaded */
export interface Mood {
  /** 0 to 1 */ rain: number;
  cloud: number;
  /** multiplies how far one sees, 0.45 to 1 */ fogNear: number;
  wet: number;
  storm: boolean;
  /** 0.1 to 1 */ wind: number;
  gust: number;
  /** degrees it blows from */ windFrom: number;
  /** how far into night, 0 to 1 */ dusk: number;
  /** minutes after midnight there, from a live reading */ sunrise?: number;
  sunset?: number;
}

export const asked: {mood: Mood | null; version: number; atOnce: boolean} = {mood: null, version: 0, atOnce: false};

/** `null` gives every stop back its own look */
export function setMood(mood: Mood | null, atOnce = false) {
  asked.mood = mood;
  asked.atOnce = atOnce;
  asked.version++;
}

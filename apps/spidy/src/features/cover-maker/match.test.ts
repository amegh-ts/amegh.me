import {describe, expect, it, vi} from 'vitest';
import {FIRST, shuffled} from './choices';
import {ACTS, PLACES, TINTS} from './looks';
import {placesFor, soundsFor, tintsFor} from './match';
import {RIVALS} from './rivals';
import {STORIES} from './stories';

const hue = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  return (Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180) / Math.PI;
};

describe('what goes with what', () => {
  it('knows every name it is given', () => {
    RIVALS.forEach((_, r) => {
      expect(placesFor(r)).not.toContain(-1);
      PLACES.forEach((_, p) => expect(tintsFor(r, p)).not.toContain(-1));
      ACTS.forEach((_, a) => expect(soundsFor(r, a)).not.toContain(-1));
    });
  });
  it('never prints the title in the colour of the light behind it', () => {
    RIVALS.forEach(({who}, r) => {
      if (!who) return;
      const d = Math.abs(hue(TINTS[tintsFor(r, 0)[0]].fill) - hue(who.glow));
      expect(Math.min(d, 360 - d), RIVALS[r].name).toBeGreaterThan(40);
    });
  });
  it('has a different layout, pose and name for each story', () => {
    expect(new Set(STORIES.map(s => s.called)).size).toBe(STORIES.length);
    expect(new Set(STORIES.map(s => s.act)).size).toBe(STORIES.length);
  });
});

describe('shuffle', () => {
  it('brings only what suits the villain and leaves alone what is kept', () => {
    let c = {...FIRST, act: 3};
    for (let i = 0; i < 300; i++) {
      c = shuffled(c, false, ['act']);
      expect(c.act).toBe(3);
      expect(placesFor(c.rival)).toContain(c.place);
      if (c.sound) expect(soundsFor(c.rival, c.act)).toContain(c.sound);
      if (c.extras.includes('Pumpkin bombs')) expect(RIVALS[c.rival].name).toBe('The goblin');
      expect(c.voice === 2 && !RIVALS[c.rival].who).toBe(false);
    }
  });
  it('has no villain where there is no 3D', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.9);
    expect(shuffled(FIRST, true).rival).toBe(0);
    vi.restoreAllMocks();
  });
});

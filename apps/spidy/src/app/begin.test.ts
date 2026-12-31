import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {firstLevel, judge, setOff} from './begin';

describe('how the site begins', () => {
  it('gives a phone the light city and a desktop the whole one', () => {
    expect(judge({phone: true, cores: 8, memory: 8}, null, false)).toBe('light');
    expect(judge({phone: false, cores: 8, memory: 8}, null, false)).toBe('full');
    /* Safari and Firefox say nothing about memory */
    expect(judge({phone: false, cores: 8}, null, false)).toBe('full');
  });
  it('starts a modest desktop light', () => {
    expect(judge({phone: false, cores: 4, memory: 4}, null, false)).toBe('light');
  });
  it.each([
    ['very little memory', {phone: true, cores: 8, memory: 1}],
    ['two cores', {phone: true, cores: 2, memory: 4}],
    ['data saver', {phone: true, cores: 8, memory: 8, saving: true}],
    ['a 2G network', {phone: true, cores: 8, memory: 8, network: 'slow-2g'}],
    ['3D drawn by the processor', {phone: false, cores: 8, memory: 8, software: true}],
  ])('shows pictures for %s', (_, device) => {
    expect(judge(device, null, false)).toBe('pictures');
  });
  it('begins one step lower after a visit that never got to the city', () => {
    expect(judge({phone: false, cores: 8, memory: 8}, 'full', false)).toBe('light');
    expect(judge({phone: true, cores: 8, memory: 8}, 'light', false)).toBe('pictures');
  });
  it('tries 3D when the visitor asks, whatever was found out', () => {
    expect(judge({phone: true, cores: 2, memory: 1, saving: true}, 'light', true)).toBe('light');
  });
  it('starts light where Low was picked, and not for the other picks', () => {
    const strong = {phone: false, cores: 8, memory: 8};
    expect(judge(strong, null, false, 'low')).toBe('light');
    expect(judge(strong, null, false, 'medium')).toBe('full');
  });
  it.each([
    ['a phone with 4 GB', {phone: true, cores: 8, memory: 4}, 'low'],
    ['a phone with four cores', {phone: true, cores: 4, memory: 8}, 'low'],
    ['a cheap phone with plenty of memory', {phone: true, cores: 8, memory: 8, gpu: 'Mali-G52 MC2'}, 'low'],
    ['an iPhone, which says 4 cores and nothing of memory', {phone: true, cores: 4, gpu: 'Apple GPU'}, 'medium'],
    ['a newer iPhone', {phone: true, cores: 4, gpu: 'Apple GPU', webgpu: true}, 'high'],
    ['a phone whose chip is not known', {phone: true, cores: 8, memory: 8}, 'medium'],
    ['a phone in the middle', {phone: true, cores: 8, memory: 8, gpu: 'Adreno (TM) 660'}, 'medium'],
    ['a strong phone', {phone: true, cores: 8, memory: 8, gpu: 'ANGLE (Qualcomm, Adreno (TM) 750, OpenGL ES 3.2)'}, 'high'],
    ['another strong phone', {phone: true, cores: 8, memory: 8, gpu: 'Mali-G715'}, 'high'],
    ['a modest computer', {phone: false, cores: 4, memory: 4}, 'medium'],
    ['an office computer', {phone: false, cores: 8, gpu: 'ANGLE (Intel, Intel(R) UHD Graphics 620)'}, 'medium'],
    ['a computer', {phone: false, cores: 8, gpu: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified)'}, 'high'],
    ['a strong computer', {phone: false, cores: 16, gpu: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3070)'}, 'cine'],
    ['a strong laptop', {phone: false, cores: 10, gpu: 'ANGLE Metal Renderer: Apple M3 Pro'}, 'cine'],
  ] as const)('picks the first level on %s', (_, device, level) => {
    expect(firstLevel(device, null, false)).toBe(level);
    expect(firstLevel(device, 'full', false)).toBe('low');
  });
});

describe('what a visit leaves for the next', () => {
  let kept: Record<string, string>, heard: Record<string, () => void>, doc: {hidden: boolean}, now: number;
  beforeEach(() => {
    kept = {};
    heard = {};
    now = 0;
    const listen = (name: string, run: () => void) => (heard[name] = run);
    doc = Object.assign({hidden: false}, {addEventListener: listen});
    vi.stubGlobal('document', doc);
    vi.stubGlobal('addEventListener', listen);
    vi.stubGlobal('performance', {now: () => now});
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => kept[k] ?? null,
      setItem: (k: string, v: string) => (kept[k] = v),
      removeItem: (k: string) => delete kept[k],
    });
  });
  afterEach(() => vi.unstubAllGlobals());
  const mark = () => kept['spidy-start'];

  it('leaves a mark while it loads, which the finished city wipes', () => {
    const over = setOff('light');
    expect(mark()).toContain('light');
    over(true);
    expect(mark()).toBeUndefined();
  });
  it('keeps the mark when the city is given up', () => {
    setOff('light')(false);
    expect(mark()).toContain('light');
  });
  it('blames nobody for a page that was hidden or left at once', () => {
    setOff('light');
    doc.hidden = true;
    heard.visibilitychange!();
    expect(mark()).toBeUndefined();
    doc.hidden = false;
    heard.visibilitychange!();
    expect(mark()).toContain('light');
    now = 3000;
    heard.pagehide!();
    expect(mark()).toBeUndefined();
  });
  it('counts a visitor who waited long and left', () => {
    setOff('light');
    now = 12_000;
    heard.pagehide!();
    expect(mark()).toContain('light');
  });
});

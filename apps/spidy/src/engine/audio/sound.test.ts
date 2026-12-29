import {beforeEach, expect, it, vi} from 'vitest';

const started: {rate: number; loop: boolean}[] = [];
const node = () => ({connect: (to: unknown) => to});
const param = () => ({value: 1, setTargetAtTime: () => {}});
class FakeContext {
  currentTime = 0;
  destination = node();
  createDynamicsCompressor = () => ({...node(), threshold: param(), ratio: param()});
  createGain = () => ({...node(), gain: param()});
  createBufferSource = () => {
    const s = {...node(), playbackRate: param(), loop: false, start: () => {}};
    s.start = () => started.push({rate: s.playbackRate.value, loop: s.loop});
    return s;
  };
  decodeAudioData = async () => ({});
  resume = async () => {};
  suspend = async () => {};
}
const get = vi.fn(async (file: string) => ({ok: file !== '', arrayBuffer: async () => new ArrayBuffer(1)}));
const settle = () => new Promise(r => setTimeout(r));

beforeEach(() => {
  started.length = 0;
  get.mockClear();
  vi.resetModules();
  vi.stubGlobal('AudioContext', FakeContext);
  vi.stubGlobal('fetch', get);
  vi.stubGlobal('document', {addEventListener: () => {}, hidden: false});
});

it('asks for nothing and plays nothing until sound is turned on', async () => {
  const sound = await import('./sound');
  sound.zip();
  sound.setWind(20);
  sound.setRain(1);
  sound.beep();
  await settle();
  expect(get).not.toHaveBeenCalled();
  expect(started).toEqual([]);
});

it('fetches each file once, and the rain only when it rains', async () => {
  const sound = await import('./sound');
  sound.toggle();
  sound.setRain(0);
  await settle();
  const files = get.mock.calls.map(c => c[0]);
  expect(new Set(files).size).toBe(files.length);
  expect(files.some(f => f.includes('rain'))).toBe(false);
  sound.setRain(0.5);
  await settle();
  sound.setRain(0.5);
  expect(get.mock.calls.filter(c => c[0].includes('rain'))).toHaveLength(1);
  expect(started).toEqual([{rate: 1, loop: true}]);
});

it('hears two shots in one moment as one, and is silent once turned off', async () => {
  const sound = await import('./sound');
  sound.toggle();
  await settle();
  sound.zip();
  sound.zip();
  expect(started).toHaveLength(1);
  sound.toggle();
  sound.thump();
  expect(started).toHaveLength(1);
});

it('asks again for a file that did not arrive', async () => {
  const sound = await import('./sound');
  get.mockRejectedValueOnce(new Error('offline'));
  sound.toggle();
  await settle();
  const first = get.mock.calls.length;
  sound.toggle();
  sound.toggle();
  await settle();
  expect(get.mock.calls.length).toBe(first + 1);
});

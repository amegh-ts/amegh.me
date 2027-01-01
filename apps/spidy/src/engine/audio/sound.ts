/* what the city sounds like: recordings, off until the visitor turns them on. Nothing is asked for before that.
   Where each one comes from is in files/SOURCES.md */
import bellFile from './files/bell.mp3?url&no-inline';
import chimeFile from './files/chime.mp3?url&no-inline';
import clinkFile from './files/clink.mp3?url&no-inline';
import hitFile from './files/hit.mp3?url&no-inline';
import landFile from './files/land.mp3?url&no-inline';
import pageFile from './files/page.mp3?url&no-inline';
import rainFile from './files/rain.mp3?url&no-inline';
import shutterFile from './files/shutter.mp3?url&no-inline';
import steamFile from './files/steam.mp3?url&no-inline';
import swingFile from './files/swing.mp3?url&no-inline';
import swishFile from './files/swish.mp3?url&no-inline';
import tickFile from './files/tick.mp3?url&no-inline';
import webFile from './files/web.mp3?url&no-inline';
import windFile from './files/wind.mp3?url&no-inline';
import zapFile from './files/zap.mp3?url&no-inline';

/** each file and how loud it plays */
const SHOTS = {
  web: [webFile, 0.5],
  swing: [swingFile, 0.4],
  land: [landFile, 0.6],
  hit: [hitFile, 0.6],
  zap: [zapFile, 0.35],
  tick: [tickFile, 0.16],
  swish: [swishFile, 0.35],
  page: [pageFile, 0.5],
  bell: [bellFile, 0.3],
  chime: [chimeFile, 0.35],
  clink: [clinkFile, 0.35],
  steam: [steamFile, 0.35],
  shutter: [shutterFile, 0.5],
} as const;
type Shot = keyof typeof SHOTS;

/** a loop's file runs on a little past its length, so the join never falls on the silence an MP3 begins and ends with */
const LENGTH = 12,
  JOIN = 0.2;

let ctx: AudioContext | null = null,
  master: AudioNode,
  on = false;
const heard = new Map<string, AudioBuffer>(),
  asked = new Set<string>(),
  last = new Map<Shot, number>();

/** asks for a file once; one that never arrives is asked for again the next time sound is turned on */
async function fetchSound(file: string) {
  if (!ctx || asked.has(file)) return;
  asked.add(file);
  try {
    const got = await fetch(file);
    if (!got.ok) throw new Error(String(got.status));
    heard.set(file, await ctx.decodeAudioData(await got.arrayBuffer()));
  } catch {
    asked.delete(file);
  }
}

function boot() {
  ctx = new AudioContext();
  /* several at once must not crackle */
  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -10;
  limit.ratio.value = 8;
  limit.connect(ctx.destination);
  master = limit;
  /* a tab out of sight is quiet */
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void ctx!.suspend();
    else if (on) void ctx!.resume();
  });
}

export function toggle() {
  on = !on;
  if (on) {
    if (!ctx) boot();
    void ctx!.resume();
    for (const [file] of Object.values(SHOTS)) void fetchSound(file);
    void fetchSound(windFile);
  } else void ctx?.suspend();
  return on;
}

function play(name: Shot, loud = 1) {
  const [file, level] = SHOTS[name],
    buffer = heard.get(file);
  if (!on || !ctx || !buffer) return;
  const t = ctx.currentTime;
  /* two causes of the same sound in one moment are heard as one */
  if (t - (last.get(name) ?? -1) < 0.07) return;
  last.set(name, t);
  const s = ctx.createBufferSource(),
    g = ctx.createGain();
  s.buffer = buffer;
  /* never quite the same twice; what has a note keeps it */
  if (name !== 'bell' && name !== 'chime') s.playbackRate.value = 0.94 + Math.random() * 0.12;
  g.gain.value = level * loud;
  s.connect(g).connect(master);
  s.start();
}

/** a sound that goes on and on, its loudness set every frame. It starts when its file is there */
function makeLoop(file: string) {
  let g: GainNode | null = null;
  return (loud: number, ease: number) => {
    if (!on || !ctx) return;
    if (!g) {
      if (loud <= 0) return;
      void fetchSound(file);
      const buffer = heard.get(file);
      if (!buffer) return;
      const s = ctx.createBufferSource();
      g = ctx.createGain();
      g.gain.value = 0;
      s.buffer = buffer;
      s.loop = true;
      s.loopStart = JOIN;
      s.loopEnd = JOIN + LENGTH;
      s.connect(g).connect(master);
      s.start(0, JOIN);
    }
    g.gain.setTargetAtTime(loud, ctx.currentTime, ease);
  };
}
const windLoop = makeLoop(windFile),
  rainLoop = makeLoop(rainFile);

/** the wind, by how fast he goes */
export function setWind(speed: number) {
  const k = Math.min(1, speed / 30);
  windLoop(0.03 + k * k * 0.5, 0.12);
}
/** steady rain, 0 to 1. Its file is asked for with the first rain */
export function setRain(k: number) {
  rainLoop(k * 0.9, 0.5);
}

/** a web leaves his wrist */
export const zip = () => play('web');
/** he rushes through the lowest part of a swing */
export const swing = () => play('swing');
export const thump = () => play('land');
export const boom = () => play('hit');
export const crackle = () => play('zap');
export const swish = () => play('swish');
export const page = () => play('page');
export const shutter = () => play('shutter');
export const tick = () => play('tick');
/** one tooth of a film projector: many a second, so hardly there */
export const sprocket = () => play('tick', 0.35);
/* what the things in the city say when touched */
export const bell = () => play('bell');
export const chime = () => play('chime');
export const clink = () => play('clink');
export const steam = () => play('steam');

/** the horn of an auto-rickshaw, the one sound still made here: two short notes, twice */
export function beep() {
  if (!on || !ctx) return;
  for (const after of [0, 0.17])
    for (const [f, loud] of [
      [415, 0.07],
      [523, 0.05],
    ]) {
      const t = ctx.currentTime + after,
        o = ctx.createOscillator(),
        g = ctx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.976, t + 0.12);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(loud, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      o.connect(g).connect(master);
      o.start(t);
      o.stop(t + 0.14);
    }
}

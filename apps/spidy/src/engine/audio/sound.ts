/* synthesized sound, off until the visitor turns it on */
let ctx: AudioContext,
  wind: {f: BiquadFilterNode; g: GainNode},
  noise: AudioBuffer,
  on = false;
function boot() {
  ctx = new (
    window.AudioContext || (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext
  )();
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(),
    f = ctx.createBiquadFilter(),
    g = ctx.createGain();
  s.buffer = noise;
  s.loop = true;
  f.type = 'bandpass';
  f.frequency.value = 300;
  f.Q.value = 0.7;
  g.gain.value = 0;
  s.connect(f).connect(g).connect(ctx.destination);
  s.start();
  wind = {f, g};
}
let rain: GainNode;
/* steady rain, from the same noise as the wind */
export function setRain(k: number) {
  if (!on) return;
  if (!rain) {
    const s = ctx.createBufferSource(),
      f = ctx.createBiquadFilter();
    rain = ctx.createGain();
    rain.gain.value = 0;
    s.buffer = noise;
    s.loop = true;
    s.playbackRate.value = 1.3;
    f.type = 'highpass';
    f.frequency.value = 1900;
    s.connect(f).connect(rain).connect(ctx.destination);
    s.start();
  }
  rain.gain.setTargetAtTime(k * 0.045, ctx.currentTime, 0.5);
}
export function toggle() {
  on = !on;
  if (on) {
    if (!ctx) boot();
    ctx.resume();
  } else if (ctx) ctx.suspend();
  return on;
}
export function setWind(speed: number) {
  if (!on) return;
  const k = Math.min(1, speed / 30),
    t = ctx.currentTime;
  wind.g.gain.setTargetAtTime(0.012 + k * k * 0.16, t, 0.12);
  wind.f.frequency.setTargetAtTime(240 + k * 760, t, 0.12);
}
function burst(type: BiquadFilterType, f0: number, f1: number, q: number, vol: number, len: number) {
  const t = ctx.currentTime,
    s = ctx.createBufferSource(),
    f = ctx.createBiquadFilter(),
    g = ctx.createGain();
  s.buffer = noise;
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  s.connect(f).connect(g).connect(ctx.destination);
  s.start(t, Math.random());
  s.stop(t + len);
}
export function zip() {
  if (on) burst('bandpass', 900, 5200, 3, 0.3, 0.17);
}
export function thump() {
  if (!on) return;
  burst('lowpass', 900, 90, 1, 0.4, 0.22);
  const t = ctx.currentTime,
    o = ctx.createOscillator(),
    g = ctx.createGain();
  o.frequency.setValueAtTime(120, t);
  o.frequency.exponentialRampToValueAtTime(38, t + 0.2);
  g.gain.setValueAtTime(0.5, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + 0.27);
}
export function crackle() {
  if (on) burst('highpass', 5200, 1500, 5, 0.12, 0.3);
}
export function boom() {
  if (!on) return;
  thump();
  burst('lowpass', 2600, 60, 0.8, 0.5, 0.7);
}

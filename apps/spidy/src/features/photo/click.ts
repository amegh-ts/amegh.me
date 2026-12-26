/* the shutter: two short clacks of noise. Only played while the visitor has sound on */
let ctx: AudioContext | null = null;

export function shutter() {
  ctx ||= new AudioContext();
  void ctx.resume();
  const length = Math.round(ctx.sampleRate * 0.035),
    buffer = ctx.createBuffer(1, length, ctx.sampleRate),
    d = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  for (const [after, pitch, loud] of [
    [0, 3200, 0.55],
    [0.09, 1900, 0.4],
  ]) {
    const s = ctx.createBufferSource(),
      f = ctx.createBiquadFilter(),
      g = ctx.createGain();
    s.buffer = buffer;
    f.type = 'bandpass';
    f.frequency.value = pitch;
    f.Q.value = 0.9;
    g.gain.value = loud;
    s.connect(f).connect(g).connect(ctx.destination);
    s.start(ctx.currentTime + after);
  }
}

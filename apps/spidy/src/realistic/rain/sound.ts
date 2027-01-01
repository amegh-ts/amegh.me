/* the sound of it, all synthesized. Nothing is made until it is first turned on */
import {LIVE} from '../world';

export function makeSound() {
  let ctx: AudioContext | null = null,
    master: GainNode,
    noise: AudioBuffer,
    bed: GainNode,
    patter: GainNode,
    street: GainNode,
    wash: BiquadFilterNode,
    on = false,
    wasFlash = 0,
    nextDrip = 0,
    clock = 0,
    tail = 0;
  const timers = new Set<number>();

  function loop(buffer: AudioBuffer, rate: number, ...chain: AudioNode[]) {
    const s = ctx!.createBufferSource();
    s.buffer = buffer;
    s.loop = true;
    s.playbackRate.value = rate;
    let last: AudioNode = s;
    for (const n of chain) last = last.connect(n);
    last.connect(master);
    s.start(0, Math.random() * buffer.duration);
  }
  const filter = (type: BiquadFilterType, f: number, q = 0.6) => {
    const n = ctx!.createBiquadFilter();
    n.type = type;
    n.frequency.value = f;
    n.Q.value = q;
    return n;
  };
  const gain = () => {
    const n = ctx!.createGain();
    n.gain.value = 0;
    return n;
  };

  function boot() {
    ctx = new AudioContext();
    const rate = ctx.sampleRate;
    master = ctx.createGain();
    master.gain.value = 0.8;
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, rate * 3, rate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    /* close drops on a hard floor: thousands of tiny clicks, each dying fast */
    const clicks = ctx.createBuffer(1, rate * 4, rate);
    const c = clicks.getChannelData(0);
    for (let n = 0; n < 900; n++) {
      const at = Math.floor(Math.random() * c.length),
        loud = Math.random() ** 3,
        die = rate * (0.0006 + Math.random() * 0.0025);
      for (let i = 0; i < die * 6 && at + i < c.length; i++)
        c[at + i] = c[at + i]! + (Math.random() * 2 - 1) * loud * Math.exp(-i / die);
    }
    bed = gain();
    loop(noise, 1, filter('highpass', 350), filter('lowpass', 6500), bed);
    patter = gain();
    loop(clicks, 1, filter('bandpass', 2400, 0.5), patter);
    loop(clicks, 0.63, filter('bandpass', 1300, 0.7), patter);
    street = gain();
    wash = filter('lowpass', 520);
    loop(noise, 0.5, wash, street);
  }

  function drip() {
    const t = ctx!.currentTime,
      o = ctx!.createOscillator(),
      g = ctx!.createGain(),
      f = 700 + Math.random() * 900;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 1.8, t + 0.05);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.018 + Math.random() * 0.02, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + 0.08);
  }

  function thunder() {
    if (!ctx || !on) return;
    const t = ctx.currentTime;
    for (const [delay, peak, len] of [
      [0, 0.22, 4.5],
      [0.7, 0.3, 5.5],
      [1.9, 0.14, 4],
    ] as const) {
      const s = ctx.createBufferSource(),
        f = filter('lowpass', 190, 0.5),
        g = ctx.createGain();
      s.buffer = noise;
      s.loop = true;
      s.playbackRate.value = 0.45 + Math.random() * 0.2;
      f.frequency.setValueAtTime(220, t + delay);
      f.frequency.exponentialRampToValueAtTime(60, t + delay + len);
      /* it swells, never cracks */
      g.gain.setValueAtTime(0.0001, t + delay);
      g.gain.exponentialRampToValueAtTime(peak, t + delay + 0.7);
      g.gain.exponentialRampToValueAtTime(0.0001, t + delay + len);
      s.connect(f).connect(g).connect(master);
      s.start(t + delay, Math.random() * 2);
      s.stop(t + delay + len + 0.1);
    }
  }

  return {
    set(want: boolean) {
      on = want;
      if (on) {
        if (!ctx) boot();
        void ctx!.resume();
      } else if (ctx) void ctx.suspend();
    },
    update(dt: number) {
      const flash = LIVE.flash.value,
        struck = flash > 0.25 && wasFlash <= 0.25;
      wasFlash = flash;
      if (!ctx || !on) return;
      clock += dt;
      if (struck && clock > tail) {
        tail = clock + 3;
        const id = window.setTimeout(
          () => {
            timers.delete(id);
            thunder();
          },
          1000 + Math.random() * 3000,
        );
        timers.add(id);
      }
      const rain = LIVE.rain.value,
        t = ctx.currentTime;
      bed.gain.setTargetAtTime(rain ** 1.3 * 0.085, t, 0.6);
      patter.gain.setTargetAtTime(Math.min(1, rain * 2.2) * 0.16, t, 0.5);
      street.gain.setTargetAtTime(rain * 0.1, t, 1);
      wash.frequency.setTargetAtTime(480 + Math.sin(clock * 0.4) * 160 + Math.sin(clock * 1.1) * 70, t, 0.5);
      nextDrip -= dt;
      if (nextDrip < 0 && LIVE.film.value > 0.2) {
        drip();
        nextDrip = 0.15 + Math.random() * (rain > 0.02 ? 0.7 : 2.2);
      }
    },
    dispose() {
      for (const id of timers) clearTimeout(id);
      timers.clear();
      void ctx?.close();
      ctx = null;
    },
  };
}

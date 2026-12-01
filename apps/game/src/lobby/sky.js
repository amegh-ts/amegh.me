// sky.js
// Time of day (Kerala time, IST) and weather, drawn over the world.
// Everything here is presentation: the server only shares the weather kind.

const KEYS = [
  [0, [70, 85, 140]], [4.5, [75, 90, 150]], [5.5, [190, 150, 170]], [6.5, [255, 205, 170]], [8, [255, 240, 225]],
  [11, [255, 255, 255]], [15, [255, 250, 240]], [17, [255, 225, 180]], [18.2, [255, 175, 120]], [19, [150, 110, 150]],
  [20, [90, 95, 150]], [24, [70, 85, 140]],
];

// How much each weather darkens and cools the light (multiplied into the time-of-day colour).
const WEATHER_MUL = { clear: [1, 1, 1], cloudy: [0.88, 0.9, 0.94], rain: [0.74, 0.79, 0.86], storm: [0.58, 0.62, 0.74], fog: [0.9, 0.91, 0.93] };

export function istHour(now = new Date()) {
  const utc = now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600;
  return (utc + 5.5) % 24;
}

export function partOfDay(h) {
  if (h < 5) return 'Night';
  if (h < 7) return 'Dawn';
  if (h < 11) return 'Morning';
  if (h < 14) return 'Noon';
  if (h < 17) return 'Afternoon';
  if (h < 19.5) return 'Evening';
  return 'Night';
}

export function weatherLabel(w) {
  if (!w) return 'Clear';
  if (w.kind === 'rain') return ['Light rain', 'Light rain', 'Rain', 'Heavy rain'][w.rain] || 'Rain';
  return { clear: 'Clear', cloudy: 'Cloudy', storm: 'Thunderstorm', fog: 'Fog' }[w.kind] || 'Clear';
}

// Colour to multiply the world by, plus how strongly lights should glow.
export function skyAt(hour, weather) {
  let a = KEYS[0], b = KEYS[KEYS.length - 1];
  for (let i = 0; i < KEYS.length - 1; i++) if (hour >= KEYS[i][0] && hour <= KEYS[i + 1][0]) { a = KEYS[i]; b = KEYS[i + 1]; break; }
  const f = (hour - a[0]) / (b[0] - a[0] || 1);
  const mul = WEATHER_MUL[weather?.kind] || WEATHER_MUL.clear;
  const rgb = [0, 1, 2].map((k) => Math.round((a[1][k] + (b[1][k] - a[1][k]) * f) * mul[k]));
  const lum = (0.3 * rgb[0] + 0.59 * rgb[1] + 0.11 * rgb[2]) / 255;
  return { rgb, lum, glow: Math.max(0, Math.min(1, (0.82 - lum) / 0.3)) };
}

export function drawTint(ctx, canvas, sky) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = `rgb(${sky.rgb[0]},${sky.rgb[1]},${sky.rgb[2]})`;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
}

// How dark it is, 0 (day) to 0.36 (deep night or a heavy storm): a moonlit blue you can still see in. Lamps and doors cut brighter areas out of it.
export function darkness(sky) { return Math.max(0, Math.min(0.36, (0.74 - sky.lum) / 0.8)); }

// ---- night lighting ---------------------------------------------------------------
// The night itself is just a moonlit tint over the whole map (see drawTint). This adds warm light around lamps, doors
// and the lighthouse. There is no dark layer: dark patches between the lights looked bad.
export function createNightFx() {
  return function drawNight(ctx, dark, t, view, lights) {
    if (dark < 0.02) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const k = Math.min(1, dark * 3);
    for (const l of lights) {
      if (l.x < view.x0 - l.r || l.x > view.x1 + l.r || l.y < view.y0 - l.r || l.y > view.y1 + l.r) continue;
      const flick = 0.96 + Math.sin(t * 6 + l.x * 0.13) * 0.04, a = Math.min(0.5, (l.a ?? 0.5) * 0.8) * k * flick;
      const gr = ctx.createRadialGradient(l.x, l.y, 4, l.x, l.y, l.r);
      gr.addColorStop(0, `rgba(255,205,125,${a})`); gr.addColorStop(0.3, `rgba(255,190,105,${a * 0.7})`); gr.addColorStop(0.65, `rgba(255,170,90,${a * 0.28})`); gr.addColorStop(1, 'rgba(255,160,80,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(l.x, l.y, l.r, 0, 7); ctx.fill();
      if (l.beam) {
        const ang = t * 0.7;
        for (const dir of [0, Math.PI]) {
          const bg = ctx.createRadialGradient(l.x, l.y, 4, l.x, l.y, 760);
          bg.addColorStop(0, `rgba(255,240,180,${0.45 * k})`); bg.addColorStop(1, 'rgba(255,240,180,0)');
          ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.arc(l.x, l.y, 760, ang + dir - 0.07, ang + dir + 0.07); ctx.closePath(); ctx.fill();
        }
      }
    }
    ctx.restore();
  };
}

// Fireflies drifting around the trees on dry nights. Each tree gets a few, blinking out of step.
export function createFireflies() {
  return function drawFireflies(ctx, t, dark, view, trees, weather) {
    const kind = weather?.kind || 'clear';
    if (dark < 0.12 || kind === 'rain' || kind === 'storm') return;
    const strength = Math.min(1, (dark - 0.1) / 0.25) * (kind === 'fog' ? 0.7 : 1);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const tr of trees) {
      if (tr.x < view.x0 - 80 || tr.x > view.x1 + 80 || tr.y < view.y0 - 40 || tr.y > view.y1 + 140) continue;
      const cnt = tr.kind === 'mango' ? 3 : tr.kind === 'banana' ? 2 : 1;
      for (let k = 0; k < cnt; k++) {
        const ph = tr.x * 0.013 + tr.y * 0.007 + k * 2.1;
        const ang = t * (0.35 + 0.1 * k) + ph * 3, rad = 28 + ((ph * 37) % 26);
        const x = tr.x + Math.cos(ang) * rad + Math.sin(t * 0.9 + ph) * 6;
        const y = tr.y - 38 + Math.sin(ang * 1.3) * rad * 0.55 + Math.cos(t * 0.7 + ph) * 5;
        const blink = Math.max(0, Math.sin(t * (1.1 + 0.3 * k) + ph * 5));
        const a = (0.15 + 0.85 * blink * blink) * strength;
        const gr = ctx.createRadialGradient(x, y, 0, x, y, 15);
        gr.addColorStop(0, `rgba(215,255,110,${a * 0.6})`); gr.addColorStop(1, 'rgba(215,255,110,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, 15, 0, 7); ctx.fill();
        ctx.fillStyle = `rgba(245,255,180,${Math.min(1, a * 1.2)})`; ctx.beginPath(); ctx.arc(x, y, 1.9, 0, 7); ctx.fill();
      }
    }
    ctx.restore();
  };
}

// Fireworks (vedikettu) over the temple while the pooram is on, once it is dark. Sparks live in world coordinates.
export function createFireworks() {
  const sparks = [];
  let next = 0;
  return function drawFireworks(ctx, dt, t, view, active, dark, ax, ay) {
    if (active && dark > 0.1 && t > next) {
      next = t + 0.9 + Math.random() * 1.2;
      const x = ax + (Math.random() - 0.5) * 760, y = ay - 230 - Math.random() * 230, hue = Math.floor(Math.random() * 360);
      for (let i = 0; i < 34; i++) { const a = (i / 34) * Math.PI * 2, sp = 70 + Math.random() * 90; sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.7, max: 1.7, hue }); }
    }
    if (!sparks.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= dt;
      if (s.life <= 0) { sparks.splice(i, 1); continue; }
      s.vx *= 0.985; s.vy = s.vy * 0.985 + 60 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.x < view.x0 - 60 || s.x > view.x1 + 60 || s.y < view.y0 - 60 || s.y > view.y1 + 60) continue;
      const a = s.life / s.max;
      ctx.fillStyle = `hsla(${s.hue},100%,80%,${a * 0.3})`; ctx.beginPath(); ctx.arc(s.x, s.y, 6, 0, 7); ctx.fill();
      ctx.fillStyle = `hsla(${s.hue},95%,62%,${a})`; ctx.beginPath(); ctx.arc(s.x, s.y, 2.2, 0, 7); ctx.fill();
    }
    ctx.restore();
  };
}

// Rain, clouds, fog and lightning in screen space.
export function createWeatherFx() {
  const drops = [];
  const ripples = [];
  let flash = 0, nextFlash = 6, clock = 0;

  return function drawWeather(ctx, canvas, weather, dt, dpr) {
    clock += dt;
    const W = canvas.width, H = canvas.height, kind = weather?.kind || 'clear', cloud = weather?.cloud ?? 0;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    // fog
    if (kind === 'fog') {
      const fg = ctx.createLinearGradient(0, 0, 0, H); fg.addColorStop(0, 'rgba(226,232,238,.24)'); fg.addColorStop(1, 'rgba(226,232,238,.14)');
      ctx.fillStyle = fg; ctx.fillRect(0, 0, W, H);
    }

    // rain
    const want = kind === 'storm' ? 420 : kind === 'rain' ? [0, 140, 250, 380][weather.rain] || 250 : 0;
    while (drops.length < want) drops.push({ x: Math.random(), y: Math.random(), s: 0.8 + Math.random() * 0.8 });
    drops.length = want;
    if (want) {
      ctx.strokeStyle = kind === 'storm' ? 'rgba(210,225,245,.5)' : 'rgba(215,230,245,.42)';
      ctx.lineWidth = Math.max(1, dpr * 1.1);
      ctx.beginPath();
      const slant = kind === 'storm' ? 0.34 : 0.2;
      for (const d of drops) {
        d.y += dt * (1.3 + d.s * 0.9);
        if (d.y > 1) { d.y -= 1; d.x = Math.random(); if (Math.random() < 0.18 && ripples.length < 40) ripples.push({ x: Math.random() * W, y: (0.25 + Math.random() * 0.75) * H, age: 0 }); }
        const px = d.x * W + d.y * H * slant * 0.2, py = d.y * H, len = (14 + d.s * 12) * dpr;
        ctx.moveTo(px, py); ctx.lineTo(px - len * slant, py + len);
      }
      ctx.stroke();
      ctx.lineWidth = Math.max(1, dpr);
      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i]; r.age += dt * 2.2;
        if (r.age >= 1) { ripples.splice(i, 1); continue; }
        ctx.strokeStyle = `rgba(225,238,250,${0.35 * (1 - r.age)})`;
        ctx.beginPath(); ctx.ellipse(r.x, r.y, (4 + r.age * 12) * dpr, (2 + r.age * 5) * dpr, 0, 0, 7); ctx.stroke();
      }
    } else ripples.length = 0;

    // lightning
    if (kind === 'storm') {
      nextFlash -= dt;
      if (nextFlash <= 0) { flash = 1; nextFlash = 5 + Math.random() * 10; if (Math.random() < 0.5) setTimeout(() => { flash = Math.max(flash, 0.8); }, 140); }
    }
    if (flash > 0.01) {
      ctx.fillStyle = `rgba(225,235,255,${flash * 0.55})`; ctx.fillRect(0, 0, W, H);
      flash *= Math.pow(0.0006, dt);
    }
    ctx.restore();
  };
}

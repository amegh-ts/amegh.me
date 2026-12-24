/* the collector's print: bands of colour and glitter that move when the hero is turned */
import {noise, type G} from './sheet';

const BANDS = ['#ff3d7f', '#ffb52e', '#f4ff6b', '#3dffb0', '#38b6ff', '#a45bff'];

export function foil(g: G, [x, y, w, h]: readonly [number, number, number, number], turn: number) {
  const go = turn * 9,
    span = 620;
  g.save();
  const paint = g.createLinearGradient(x + go, y, x + go + w * 0.9, y + h);
  for (let i = 0; i <= 18; i++) paint.addColorStop(i / 18, BANDS[i % BANDS.length]);
  g.globalCompositeOperation = 'overlay';
  g.globalAlpha = 0.42;
  g.fillStyle = paint;
  g.fillRect(x, y, w, h);
  /* hard streaks of light, slanted */
  g.globalCompositeOperation = 'screen';
  g.globalAlpha = 1;
  for (let i = -3; i < 5; i++) {
    const at = x + i * span * 0.5 + (go % (span * 0.5)),
      wide = 26 + noise(i + 40) * 70;
    g.fillStyle = `rgba(255,255,255,${0.07 + noise(i + 9) * 0.1})`;
    g.beginPath();
    g.moveTo(at + h * 0.35, y);
    g.lineTo(at + h * 0.35 + wide, y);
    g.lineTo(at + wide, y + h);
    g.lineTo(at, y + h);
    g.fill();
  }
  /* glitter: each grain shines only in its own angle */
  for (let i = 0; i < 170; i++) {
    const lit = Math.max(0, Math.cos(noise(i + 700) * 6.28 + turn * 0.09)) ** 3;
    if (lit < 0.08) continue;
    const px = x + noise(i) * w,
      py = y + noise(i + 200) * h,
      r = (3 + noise(i + 400) * 13) * lit;
    g.fillStyle = `rgba(255,255,255,${0.35 + lit * 0.6})`;
    g.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4,
        q = k % 2 ? r * 0.2 : r;
      g.lineTo(px + Math.cos(a) * q, py + Math.sin(a) * q);
    }
    g.fill();
  }
  g.restore();
}

import {noise, type G, type Sheet} from './sheet';

/* a copy that has been read a lot: yellow sheet, soft folds, rubbed corners */
export function worn(g: G, s: Sheet) {
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = '#f6e3bb';
  g.fillRect(0, 0, s.w, s.h);
  const v = g.createRadialGradient(s.w / 2, s.h / 2, s.w * 0.5, s.w / 2, s.h / 2, s.h * 0.72);
  v.addColorStop(0, 'rgba(150,96,40,0)');
  v.addColorStop(1, 'rgba(120,70,30,.5)');
  g.fillStyle = v;
  g.fillRect(0, 0, s.w, s.h);
  g.globalCompositeOperation = 'source-over';
  g.lineCap = 'round';
  /* the ink has come off along the folds */
  const fold = (x0: number, y0: number, x1: number, y1: number, n: number, seed: number) => {
    const L = Math.hypot(x1 - x0, y1 - y0),
      nx = -(y1 - y0) / L,
      ny = (x1 - x0) / L;
    g.strokeStyle = 'rgba(60,34,16,.2)';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(x0 + nx * 5, y0 + ny * 5);
    g.lineTo(x1 + nx * 5, y1 + ny * 5);
    g.stroke();
    g.fillStyle = 'rgba(250,236,204,.6)';
    for (let i = 0; i < n; i++) {
      const t = noise(i + seed),
        o = (noise(i + seed + 500) - 0.5) * 7,
        r = 0.6 + noise(i + seed + 900) ** 3 * 3.4;
      g.beginPath();
      g.ellipse(
        x0 + (x1 - x0) * t + nx * o,
        y0 + (y1 - y0) * t + ny * o,
        r * 2.2,
        r * 0.8,
        Math.atan2(y1 - y0, x1 - x0) + noise(i) - 0.5,
        0,
        7,
      );
      g.fill();
    }
  };
  fold(0, s.h * 0.5, s.w, s.h * 0.503, 330, 1);
  fold(s.w * 0.5, 0, s.w * 0.497, s.h, 260, 2000);
  fold(s.w - 150, 0, s.w, 170, 160, 4000);
  fold(0, s.h - 120, 105, s.h, 120, 5000);
  g.fillStyle = 'rgba(250,236,204,.8)';
  for (let i = 0; i < 420; i++) {
    const e = Math.floor(noise(i + 9000) * 4),
      t = noise(i + 9500),
      d = noise(i + 9900) ** 3 * 26,
      r = 1 + noise(i + 9700) * 3.4,
      px = e < 2 ? t * s.w : e === 2 ? d : s.w - d,
      py = e === 0 ? d : e === 1 ? s.h - d : t * s.h;
    g.beginPath();
    g.arc(px, py, r, 0, 7);
    g.fill();
  }
  g.restore();
}

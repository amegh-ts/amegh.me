/* everything behind the title: the city or a drawn scene, whoever looms over it, and the shade on top */
import {stick} from '../stickers';
import {tall, frame, noise, dots, type G, type Sheet} from './sheet';
import {villain} from './meeting';
import {SCENES} from './scenes';

export function backdrop(g: G, s: Sheet) {
  const [x, y, w, h] = frame(s);
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  if (s.art) {
    const k = w / s.art.width,
      ah = s.art.height * k;
    g.drawImage(s.art, x, y - Math.max(0, ah - h) * (tall(s) ? 0.5 : s.place.cut), w, ah);
  } else if (s.place.scene) {
    /* drawn larger than the sheet when its middle is not the middle of the page: the rings close round whoever counts */
    const fx = s.plan.focus[0] * s.w,
      fy = s.plan.focus[1] * s.h,
      sw = 2 * Math.max(fx - x, x + w - fx),
      sh = Math.max((fy - y) / 0.55, (y + h - fy) / 0.45);
    SCENES[s.place.scene](g, fx - sw / 2, fy - sh * 0.55, sw, sh);
  }
  stick(g, s, 'sky');
  villain(g, s);
  if (s.print === 1) {
    /* no colour but his own */
    g.globalCompositeOperation = 'saturation';
    g.fillStyle = '#808080';
    g.fillRect(x, y, w, h);
    g.globalCompositeOperation = 'soft-light';
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fillRect(x, y, w, h);
    g.globalCompositeOperation = 'source-over';
  }
  const cx = s.rival ? (0.5 + s.plan.seat.x) * s.w : x + w * 0.5,
    cy = y + h * 0.6,
    shade = tall(s) ? 900 : 470;
  if (s.rush && s.plan.meet !== 'split') {
    /* hard wedges toward him, kept clear of the middle, and thinner when somebody stands there */
    const n = s.rush === 'burst' ? 60 : 84,
      far = Math.hypot(w, h);
    g.globalAlpha = s.rival ? 0.55 : 1;
    for (let i = 0; i < n; i++) {
      const a = ((i + noise(i) * 0.8) / n) * Math.PI * 2,
        r = (s.rush === 'burst' ? 0.36 : 0.44) * w * (1 + noise(i + 50) * 0.7) * (s.rival ? 1.3 : 1),
        t = (s.rush === 'burst' ? 0.013 : 0.006) * (0.4 + noise(i + 90)),
        light = noise(i + 7) < 0.62;
      g.fillStyle = light ? 'rgba(255,245,225,.8)' : 'rgba(13,11,26,.72)';
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      g.lineTo(cx + Math.cos(a - t) * far, cy + Math.sin(a - t) * far);
      g.lineTo(cx + Math.cos(a + t) * far, cy + Math.sin(a + t) * far);
      g.fill();
    }
    g.globalAlpha = 1;
  }
  /* shade above and below, as print dots */
  const top = g.createLinearGradient(0, y, 0, y + shade);
  top.addColorStop(0, 'rgba(13,11,26,.62)');
  top.addColorStop(1, 'rgba(13,11,26,0)');
  g.fillStyle = top;
  g.fillRect(x, y, w, shade);
  dots(g, x, y, w, shade - 50, 13, 'rgba(13,11,26,.5)', (_, v) => 1 - v);
  dots(g, x, y + h - 420, w, 420, 13, 'rgba(13,11,26,.62)', (_, v) => v * 1.1);
  stick(g, s, 'back');
  g.restore();
}

/* the overlays themselves: one see-through sheet over the page, drawn anew on every paint */
import {useEffect, useRef} from 'react';
import {devPort} from '@/engine/core/devPort';
import {watchHero, type Sight} from '@/engine/core/watch';
import {V} from '@/engine/lib/math';
import {KEEP} from '@/features/balloons/run';
import {usePanel} from './state';

function outline(g: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number, name = '') {
  g.strokeStyle = g.fillStyle = color;
  g.strokeRect(x, y, w, h);
  if (name) g.fillText(name, x + 3, y + 11);
}

export function Drawing() {
  const {areas, markers, box} = usePanel(),
    sheet = useRef<HTMLCanvasElement>(null),
    on = areas || markers || box;

  useEffect(() => {
    if (!on) return;
    const canvas = sheet.current!,
      g = canvas.getContext('2d')!,
      at = V();
    let raf = 0,
      sight: Sight | null = null;
    const unwatch = watchHero(s => (sight = s));
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const {clientWidth: w, clientHeight: h} = canvas;
      if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, {width: w, height: h});
      g.clearRect(0, 0, w, h);
      g.lineWidth = 2;
      g.font = '11px monospace';
      const port = devPort();
      if (areas) {
        g.setLineDash([6, 4]);
        for (const el of document.querySelectorAll(KEEP)) {
          const r = el.getBoundingClientRect();
          if (r.width && r.height) outline(g, '#ff2d95', r.x, r.y, r.width, r.height);
        }
        if (sight) {
          g.beginPath();
          g.arc(sight.head[0], sight.head[1], sight.radius, 0, Math.PI * 2);
          g.stroke();
        }
        g.setLineDash([]);
      }
      if (markers && port)
        for (const p of port.engine.pokes.inSight())
          outline(g, '#00e5ff', p.x - p.rx, p.y - p.ry, p.rx * 2, p.ry * 2, p.id);
      if (box && port) {
        const {hero, toScreen} = port.engine,
          spots = Object.values(hero.bones).map(b => toScreen(b.getWorldPosition(at))),
          xs = spots.map(s => s[0]),
          ys = spots.map(s => s[1]),
          x = Math.min(...xs),
          y = Math.min(...ys);
        outline(g, '#7dff5a', x, y, Math.max(...xs) - x, Math.max(...ys) - y, 'hero');
      }
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      unwatch();
    };
  }, [on, areas, markers, box]);

  return on ? <canvas ref={sheet} className="dv-sheet" aria-hidden="true" /> : null;
}

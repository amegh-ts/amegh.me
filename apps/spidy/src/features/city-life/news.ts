import * as THREE from 'three';
import type {CityExtra, Engine} from '@/engine/core/engine';
import {headlines} from '@/content/headlines';
import {canvasTex} from '@/engine/lib/canvas';
import {flat} from '@/engine/lib/materials';
import {box} from '@/engine/lib/props';
import {mesh, shaded} from '@/engine/lib/shapes';

/** seconds per headline */
const TURN = 5;
/* on brackets at the side of the avenue, facing whoever comes down it: x, y, z */
const SPOTS = [
  [10.4, 41, -60],
  [-10.4, 38, -345],
];

const page = (headline: string, i: number) =>
  canvasTex(768, 512, (g, w, h) => {
    g.fillStyle = '#f4ecd8';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#14101c';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '96px Bangers, Impact, sans-serif';
    g.fillText('THE DAILY BUGLE', w / 2, 62, w - 60);
    g.fillRect(24, 116, w - 48, 6);
    g.font = '700 30px "Barlow Condensed", sans-serif';
    g.fillText('LATE CITY EDITION', w / 2, 144);
    g.fillRect(24, 166, w - 48, 3);
    /* the headline over as many rows as it needs */
    g.font = '86px Bangers, Impact, sans-serif';
    const rows: string[] = [];
    for (const word of headline.toUpperCase().split(' ')) {
      const last = rows.at(-1);
      if (last && g.measureText(`${last} ${word}`).width < w - 90) rows[rows.length - 1] = `${last} ${word}`;
      else rows.push(word);
    }
    g.fillStyle = i % 2 ? '#14101c' : '#b3121f';
    rows.forEach((r, k) => g.fillText(r, w / 2, 262 + (k - (rows.length - 1) / 2) * 88 + 34, w - 60));
    g.fillStyle = '#14101c';
    for (let k = 0; k < 3; k++) g.fillRect(40, 440 + k * 20, w - 80 - k * 90, 7);
  });

export function makeNews({scene, trip}: Engine): CityExtra {
  const pages = headlines.map(page),
    look = flat(0xffffff, {map: pages[0]});
  for (const [x, y, z] of SPOTS) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    scene.add(g);
    box(7, 4.9, 0.4, 0x1b1820, 0, 0, 0, g, 1.4);
    mesh(new THREE.PlaneGeometry(6.6, 4.4), look, 0, 0, 0.22, g);
    for (const s of [-1.4, 1.4]) box(4.2, 0.22, 0.22, 0x4a4a58, Math.sign(x) * 3, s, -0.3, g, 0.8);
    shaded(g);
  }
  return {
    update() {
      look.map = pages[Math.floor(trip.time / TURN) % pages.length];
    },
  };
}

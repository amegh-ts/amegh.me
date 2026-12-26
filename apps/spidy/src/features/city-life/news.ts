import * as THREE from 'three';
import type {CityExtra, Engine} from '@/engine/core/engine';
import {loadActivity} from '@/content/github';
import {activityHeadline, headlines} from '@/content/headlines';
import {headlineFor, loadWeather} from '@/content/weather';
import * as sound from '@/engine/audio/sound';
import {canvasTex} from '@/engine/lib/canvas';
import {arc, prop} from '@/engine/lib/poke';
import {flat} from '@/engine/lib/materials';
import {box, NARROW} from '@/engine/lib/props';
import {mesh, shaded} from '@/engine/lib/shapes';

/** seconds per headline */
const TURN = 5;
/* on brackets at the side of the avenue, facing whoever comes down it: x, y, z */
const SPOTS = [
  /* clear of his head at the first stop; lower on an upright phone, whose controls have the top of the picture */
  [10.4, NARROW ? 32 : 38, -44],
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
    /* a long one is set smaller: three rows at most, clear of the rules above and below */
    let size = 90,
      rows: string[];
    do {
      size -= 4;
      g.font = `${size}px Bangers, Impact, sans-serif`;
      rows = [];
      for (const word of headline.toUpperCase().split(' ')) {
        const last = rows.at(-1);
        if (last && g.measureText(`${last} ${word}`).width < w - 90) rows[rows.length - 1] = `${last} ${word}`;
        else rows.push(word);
      }
    } while ((rows.length > 3 && size > 50) || (rows.length === 3 && size > 78));
    g.fillStyle = i % 2 ? '#14101c' : '#b3121f';
    rows.forEach((r, k) => g.fillText(r, w / 2, 302 + (k - (rows.length - 1) / 2) * (size + 2), w - 60));
    g.fillStyle = '#14101c';
    for (let k = 0; k < 3; k++) g.fillRect(40, 440 + k * 20, w - 80 - k * 90, 7);
  });

export function makeNews({scene, trip, pokes}: Engine): CityExtra {
  const pages = headlines.map(page),
    look = flat(0xffffff, {map: pages[0]});
  /* today's weather joins the rotation, if it can be had */
  loadWeather().then(w => w && pages.push(page(headlineFor(w), pages.length)));
  /* and up to two pieces of his recent work on GitHub, worded differently from visit to visit */
  const first = Math.floor(Math.random() * 7);
  loadActivity().then(items =>
    items.slice(0, 2).forEach((item, k) => pages.push(page(activityHeadline(item, first + k), pages.length))),
  );
  /* pages turned by hand, on top of the ones the clock turns */
  let turned = 0;
  for (const [x, y, z] of SPOTS) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    scene.add(g);
    const screen = prop(g),
      {body} = screen;
    box(7, 4.9, 0.4, 0x1b1820, 0, 0, 0, body, 1.4);
    mesh(new THREE.PlaneGeometry(6.6, 4.4), look, 0, 0, 0.22, body);
    let flipped = false;
    /* the next headline, once, at the moment the old one is out of sight */
    const turnAt = (k: number, when: number) => {
      if (k >= when && !flipped) turned++;
      flipped = k >= when && k < 1;
    };
    pokes.add({
      id: 'news',
      spot(out) {
        out.set(x, y, z);
        return g.position.distanceTo(out) < 1;
      },
      r: 3,
      light: screen.light,
      web: true,
      moves: [
        {
          /* the screen goes dark for a blink and comes back with the next headline */
          time: 0.6,
          sound: sound.tick,
          step(k) {
            look.color.setScalar(1 - 0.75 * arc(k));
            turnAt(k, 0.5);
          },
        },
      ],
    });
    shaded(g);
  }
  return {
    update() {
      look.map = pages[(Math.floor(trip.time / TURN) + turned) % pages.length];
    },
  };
}

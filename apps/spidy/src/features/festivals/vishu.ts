/* Vishu: the kanikonna in full bloom along the avenue, a sprig of it at the door and the stall fronts, and the kani
 * laid out indoors, seen through the open door at home. It is meant to be seen first thing, before the sun is up */
import * as THREE from 'three';
import {canvasTex} from '@/engine/lib/canvas';
import {NARROW} from '@/engine/lib/props';
import {hourNow, place, type Placed} from './bits';
import {konnas, racemes, YELLOWS} from './konna';
import {ball, box, cyl, lathe, merge, paint, v} from './shapes';
import {sandbank} from './beach';
import {balcony, spotsOf} from './first';
import {frameOf, picks, seenAt} from './frame';
import {CHAI, chaiFrame, CONTACT, TRAVALET} from './spots';
import {softDot, type Dress, type Stage} from './stage';

const BRONZE = 0xb8812e,
  BRASS = 0xf0b436,
  WOOD = 0x5a3324;

/* two ahead of the first stop, one further on, one near home: x, z, height in units (11 to 14 m) */
const TREES = [
  {x: 11.2, z: -58, high: 22},
  /* none on the left near the first stop: its crown filled the corner of the first flight */
  {x: 11.2, z: -126, high: 22},
  {x: 11.2, z: -154, high: 24},
  {x: 11.2, z: -762, high: 21},
];

/** an oval thing: a fruit or a gourd */
const oval = (r: number, sx: number, sy: number, x: number, y: number, z: number, c: number, turn = 0) =>
  ball(r, 0, 0, 0, c, 1).scale(sx, sy, 1).rotateY(turn).translate(x, y, z);

/** where the door's left half is, in the house's own frame; the kani is seen in it, as through an open door */
const DOORWAY = {x: 0.61, w: 0.68, from: 0.32, to: 2.82, z: 1.84};

/** shades a shape by the way it faces, leans it so that its top shows, and presses it flat against the doorway */
function pressed(parts: THREE.BufferGeometry[]) {
  const geo = merge(parts).applyMatrix4(new THREE.Matrix4().makeRotationX(0.45));
  geo.computeVertexNormals();
  const n = geo.attributes.normal,
    c = geo.attributes.color;
  for (let i = 0; i < n.count; i++) {
    const k = 0.55 + 0.6 * Math.max(0, n.getX(i) * 0.3 + n.getY(i) * 0.55 + n.getZ(i) * 0.75);
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
  }
  return geo.scale(1, 1, 0.012);
}

/** what is laid out for the first look of the year: a bronze uruli filled, a mirror, a lit five-wick lamp */
function kani(stage: Stage, house: THREE.Matrix4) {
  /* heights above the floor of the room */
  const ux = 0.54,
    uy = 0.3,
    lx = 0.83,
    parts = [
      box(0.56, 0.08, 0.34, ux, uy - 0.05, 0, WOOD),
      box(0.06, 0.2, 0.3, ux - 0.22, uy - 0.18, 0, WOOD),
      box(0.06, 0.2, 0.3, ux + 0.22, uy - 0.18, 0, WOOD),
      /* the uruli: wide, shallow, a rolled rim */
      lathe(
        [
          [0.01, 0],
          [0.14, 0],
          [0.23, 0.06],
          [0.25, 0.13],
          [0.27, 0.15],
          [0.24, 0.16],
          [0.22, 0.11],
          [0.01, 0.1],
        ],
        BRONZE,
        18,
      ).translate(ux, uy, 0),
      /* rice, then what lies on it */
      cyl(0.215, 0.215, 0.02, ux, uy + 0.12, 0, 0xf4ecd2, 14),
      oval(0.062, 2.3, 1, ux - 0.02, uy + 0.19, 0.1, 0xf7c11d, 0.2),
      /* half a coconut, white up */
      oval(0.085, 1, 0.75, ux - 0.13, uy + 0.17, -0.02, 0x6b4424),
      cyl(0.074, 0.074, 0.015, ux - 0.13, uy + 0.236, -0.02, 0xfffdf4, 10),
      oval(0.068, 1.2, 1, ux + 0.11, uy + 0.18, 0, 0xf08a1f, -0.5),
      oval(0.056, 1, 1, ux + 0.02, uy + 0.2, -0.09, 0x8fc23a),
      /* the folded new cloth with its gold edge, over the rim */
      box(0.17, 0.035, 0.14, ux + 0.18, uy + 0.165, 0.14, 0xfbf6e6),
      box(0.17, 0.038, 0.04, ux + 0.18, uy + 0.165, 0.19, 0xc9992f),
      /* the hand mirror, stood at the back */
      cyl(0.13, 0.13, 0.025, 0, 0, 0, BRASS, 18)
        .rotateX(Math.PI / 2)
        .translate(ux - 0.04, uy + 0.43, -0.16),
      cyl(0.095, 0.095, 0.03, 0, 0, 0, 0xdff3f6, 18)
        .rotateX(Math.PI / 2)
        .translate(ux - 0.04, uy + 0.43, -0.15),
      box(0.04, 0.2, 0.025, ux - 0.04, uy + 0.23, -0.16, BRASS),
      /* the lamp */
      lathe(
        [
          [0.01, 0],
          [0.13, 0],
          [0.14, 0.04],
          [0.06, 0.08],
          [0.03, 0.15],
          [0.05, 0.21],
          [0.022, 0.26],
          [0.027, 0.62],
          [0.045, 0.66],
          [0.135, 0.7],
          [0.15, 0.75],
          [0.04, 0.74],
          [0.022, 0.84],
          [0.05, 0.9],
          [0.01, 1.02],
        ],
        BRASS,
        14,
      ).translate(lx, 0.04, 0),
    ];
  for (let i = 0; i < 4; i++)
    parts.push(
      paint(new THREE.TorusGeometry(0.11, 0.024, 5, 8, 2.1), 0xffe03a)
        .rotateX(-1.2)
        .rotateY(1.7 + i * 0.2)
        .translate(ux + 0.02 + i * 0.012, uy + 0.18 + i * 0.012, 0.01 - i * 0.02),
    );
  /* five wicks, one to each way and one more */
  const wick = v(lx, 0.79, 0);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    parts.push(
      paint(new THREE.ConeGeometry(0.028, 0.11, 6), 0xfff0a0).translate(
        wick.x + Math.sin(a) * 0.13,
        wick.y + 0.055,
        Math.cos(a) * 0.13,
      ),
    );
  }
  const laid = new THREE.Mesh(pressed(parts), new THREE.MeshBasicMaterial({vertexColors: true}));
  laid.position.set(DOORWAY.x - DOORWAY.w / 2 + 0.01 - 0.27, DOORWAY.from + 0.14, DOORWAY.z + 0.008);
  stage.mesh(CONTACT, laid, house);

  /* the room behind: dim, the lamp's warmth on the floor and wall */
  const high = DOORWAY.to - DOORWAY.from,
    room = new THREE.Mesh(
      new THREE.PlaneGeometry(DOORWAY.w, high),
      new THREE.MeshBasicMaterial({
        map: canvasTex(128, 512, (g, w, h) => {
          g.fillStyle = '#2b120c';
          g.fillRect(0, 0, w, h);
          const r = g.createRadialGradient(w * 0.75, h * 0.72, 4, w * 0.6, h * 0.72, h * 0.42);
          r.addColorStop(0, '#d98a3c');
          r.addColorStop(0.45, 'rgba(150,72,30,.6)');
          r.addColorStop(1, 'rgba(50,22,14,0)');
          g.fillStyle = r;
          g.fillRect(0, 0, w, h);
          g.fillStyle = 'rgba(20,8,6,.45)';
          g.fillRect(0, h * 0.86, w, h * 0.14);
          g.strokeStyle = '#3a1e12';
          g.lineWidth = 9;
          g.strokeRect(0, 0, w, h);
        }),
      }),
    );
  room.position.set(DOORWAY.x, DOORWAY.from + high / 2, DOORWAY.z);
  stage.mesh(CONTACT, room, house);

  const at = v(laid.position.x + wick.x, laid.position.y + wick.y, DOORWAY.z + 0.12).applyMatrix4(house),
    glow = new THREE.PointsMaterial({
      map: softDot(),
      color: 0xffa640,
      size: 1.4,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
  stage.mesh(CONTACT, new THREE.Points(new THREE.BufferGeometry().setFromPoints([at]), glow));
  /* strongest in the dark hours before sunrise, when the kani is seen */
  const morning = hourNow() < 12;
  stage.tick(() => (glow.opacity = 0.25 + (morning ? 0.75 : 0.45) * stage.sky.lit));
}

/** a window at night on Vishu: a warm room with the kani laid on a tray, the lamp, the mirror and konna */
function paintKani(g: CanvasRenderingContext2D, w: number, h: number) {
  const room = g.createRadialGradient(w * 0.62, h * 0.62, 6, w / 2, h * 0.6, h * 0.62);
  room.addColorStop(0, '#ffd27a');
  room.addColorStop(0.45, '#c8701f');
  room.addColorStop(1, '#4a2110');
  g.fillStyle = room;
  g.fillRect(0, 0, w, h);
  const oval = (x: number, y: number, rx: number, ry: number, color: string) => {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x * w, y * h, rx * w, ry * h, 0, 0, 7);
    g.fill();
  };
  /* konna hung over it all */
  for (let i = 0; i < 46; i++)
    oval(
      0.14 + ((i * 0.37) % 0.72),
      0.1 + ((i * 0.23) % 0.26) * (1 - ((i * 0.37) % 0.72) * 0.4),
      0.035,
      0.025,
      i % 3 ? '#ffd90f' : '#ffee55',
    );
  oval(0.34, 0.55, 0.13, 0.11, '#b8812e');
  oval(0.34, 0.55, 0.09, 0.075, '#e8fbff');
  /* the uruli and what lies in it */
  oval(0.46, 0.78, 0.34, 0.09, '#8a5a1c');
  oval(0.46, 0.755, 0.3, 0.065, '#f4ecd2');
  oval(0.36, 0.72, 0.14, 0.04, '#f7c11d');
  oval(0.56, 0.71, 0.08, 0.055, '#f08a1f');
  oval(0.68, 0.73, 0.06, 0.045, '#7ab52f');
  /* the lamp and its flame */
  g.fillStyle = '#f0b436';
  g.fillRect(w * 0.8, h * 0.52, w * 0.035, h * 0.32);
  oval(0.817, 0.84, 0.09, 0.025, '#f0b436');
  oval(0.817, 0.52, 0.085, 0.022, '#f0b436');
  oval(0.817, 0.47, 0.03, 0.05, '#fff6c0');
  g.fillStyle = '#5a3324';
  g.fillRect(0, h * 0.86, w, h * 0.14);
  g.strokeStyle = '#2a150c';
  g.lineWidth = w * 0.09;
  g.strokeRect(0, 0, w, h);
  g.lineWidth = w * 0.035;
  g.beginPath();
  g.moveTo(w / 2, 0);
  g.lineTo(w / 2, h * 0.14);
  g.stroke();
}

/** a few windows in each stop's picture with the kani lit inside, and two clay lamps on each sill */
function kaniWindows(stage: Stage) {
  const faces: THREE.BufferGeometry[] = [],
    [z, y] = spotsOf(0)[0],
    shop = balcony(stage, z, y);
  /* a large one in an open front across the avenue, where the first stop looks */
  faces.push(new THREE.PlaneGeometry(4.4, 5.2).translate(0, 2.7, 0.14).applyMatrix4(shop));
  for (const x of [-3, -2.3, 2.3, 3]) stage.lamp(v(x, 0.05, 2).applyMatrix4(shop), 2.6, false);
  for (let stop = 0; stop < stage.engine.places.length; stop++) {
    /* only behind him: a lit window between him and the camera covers what the stop shows, above all on a phone */
    const near = (stage.engine.view.shots[stop]?.offset.length() ?? 6) + 10;
    for (const seen of seenAt(stage, stop, 3, ...picks(stage, stop), 'wall', {near, far: 95, apart: 6})) {
      const frame = frameOf(stage, stop, seen);
      faces.push(new THREE.PlaneGeometry(1.9, 2.3).translate(0, 0, 0.14).applyMatrix4(frame));
      stage.soft('city', box(2.3, 0.14, 0.55, 0, -1.22, 0.24, 0xb9a48e), frame);
      for (const x of [-0.75, 0.75]) stage.lamp(v(x, -1.15, 0.38).applyMatrix4(frame), 1.5, false);
    }
  }
  if (!faces.length) return;
  const mat = new THREE.MeshBasicMaterial({map: canvasTex(160, 192, paintKani)});
  stage.mesh('city', new THREE.Mesh(merge(faces), mat));
  /* dark glass by day, the lit room after dark and before dawn */
  stage.tick(() => mat.color.setScalar(0.34 + 0.76 * stage.sky.lit));
}

export const vishu: Dress = stage => {
  kaniWindows(stage);
  const house = stage.houseFrame(),
    shore = stage.stopFrame(TRAVALET),
    /* a young tree on the sand beyond the jetty, to the left of him: the ferry and the card have the right */
    by = v(NARROW ? -5 : -9, 0, -22),
    at = by.clone().applyMatrix4(shore);
  sandbank(stage, TRAVALET, shore, by.x, by.z, 4, 3);
  konnas(stage, [...TREES, {x: at.x, z: at.z, high: 10}]);
  kani(stage, house);

  /* sprigs: hung about the mirror of the kani, and tucked at the two top corners of the door */
  const sprigs: Placed[] = [],
    tuck = (p: THREE.Vector3, long: number, frame: THREE.Matrix4, tilt = 0) =>
      sprigs.push({
        at: place(p.applyMatrix4(frame), 0, sprigs.length * 2.1, tilt, long),
        color: YELLOWS[sprigs.length % 3],
      });
  tuck(v(0.36, 1.42, 1.9), 0.42, house, -0.5);
  tuck(v(0.52, 1.5, 1.9), 0.5, house, 0.1);
  tuck(v(0.72, 1.4, 1.9), 0.34, house, 0.6);
  for (const x of [0.2, 1.72])
    for (const [dx, long] of [
      [-0.07, 0.75],
      [0.07, 0.55],
    ])
      tuck(v(x + dx, 2.96, 1.86), long, house, dx * 2);
  racemes(stage, CONTACT, sprigs.splice(0), stage.mobile ? 8 : 10);

  const fronts: Placed[] = [];
  for (const spot of CHAI) {
    const frame = chaiFrame(spot);
    for (const x of [-1.3, 1.3])
      for (const [dx, long] of [
        [-0.09, 0.62],
        [0.09, 0.44],
      ])
        fronts.push({
          at: place(v(x + dx, 2.9, 1.16).applyMatrix4(frame), 0, x * 3 + dx * 20, 0, long * 1.5),
          color: YELLOWS[fronts.length % 3],
        });
  }
  racemes(stage, 'city', fronts, 8);

  /* the twig the sprigs hang from */
  for (const x of [0.2, 1.72]) stage.add(CONTACT, box(0.2, 0.06, 0.05, x, 2.98, 1.83, 0x4f9a35), house);
};

import * as THREE from 'three';
import {canvasTex} from '@/engine/lib/canvas';
import {flat, toon} from '@/engine/lib/materials';
import {smoothstep, V} from '@/engine/lib/math';
import {ink} from '@/engine/lib/shapes';

/* His bangles: spool-shaped, two gold drums joined by a pinched, ribbed waist, hollow for the wrist.
   The one he wears is the very one he throws, same shape and same size. On a thread the web is looped across
   its waist, so it lies crosswise */

const UP = V(0, 1, 0);
let ribs: THREE.Texture;
const paint = (draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) => {
  const t = canvasTex(1024, 128, draw);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
};

/** size: the hero's scale */
export function makeBangle(scene: THREE.Object3D, size: number) {
  /* ribs fan out from the pinch toward both drums, rose and slate in turn */
  ribs ||= paint((g, w, h) => {
    g.fillStyle = '#9a5f14';
    g.fillRect(0, 0, w, h);
    const n = 30;
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) * w) / n,
        b = (w / n) * 0.42;
      g.fillStyle = '#d8952b';
      g.beginPath();
      g.ellipse(x, h / 2, b, h * 0.36, 0, 0, 7);
      g.fill();
      g.fillStyle = '#ffd873';
      g.beginPath();
      g.ellipse(x - 1.5, h / 2, b * 0.62, h * 0.31, 0, 0, 7);
      g.fill();
      g.fillStyle = '#ffe9a6';
      g.fillRect(x - 3.5, h * 0.3, 2.6, h * 0.36);
    }
    g.fillStyle = '#b3152a';
    g.fillRect(0, 0, w, 11);
    g.fillRect(0, h - 11, w, 11);
  });
  const root = new THREE.Group();
  root.scale.setScalar(size);
  scene.add(root);
  const gold = toon(0xf0ae35, {rim: 0.5, rimColor: 0xfff0c0}),
    hollow = toon(0x7a5220, {side: THREE.BackSide});
  const turned = (p: number[][], m: THREE.Material, to: THREE.Object3D, line = 0.7) => {
    const o = new THREE.Mesh(
      new THREE.LatheGeometry(
        p.map(([r, y]) => new THREE.Vector2(r, y)),
        56,
      ),
      m,
    );
    to.add(o);
    if (line) ink(o, line);
    return o;
  };
  /* two short gold drums with rolled rims, the ribbed waist between them, and a hole right through for the wrist */
  /* rolled rim, a carved band, a red inlay, a second roll by the waist */
  const drum = [
    [0.0505, 0.0285],
    [0.0548, 0.029],
    [0.057, 0.0312],
    [0.057, 0.0338],
    [0.0548, 0.0356],
    [0.0552, 0.0372],
    [0.0572, 0.0386],
    [0.0588, 0.056],
    [0.058, 0.0578],
    [0.0596, 0.0594],
    [0.0626, 0.0606],
    [0.0642, 0.0645],
    [0.0642, 0.07],
    [0.0622, 0.0742],
    [0.059, 0.0752],
  ];
  turned(drum, gold, root, 0.6);
  turned(drum.map(([r, y]) => [r, -y]).reverse(), gold, root, 0.6);
  for (const e of [-1, 1]) {
    const p = [
      [0.0581, 0.0412],
      [0.0598, 0.0424],
      [0.0608, 0.0522],
      [0.0594, 0.0536],
    ];
    turned(e > 0 ? p : p.map(([r, y]) => [r, -y]).reverse(), toon(0xffffff, {map: ribs}), root, 0);
  }
  turned(
    [
      [0.052, -0.029],
      [0.0498, -0.02],
      [0.0478, -0.008],
      [0.0474, 0],
      [0.0478, 0.008],
      [0.0498, 0.02],
      [0.052, 0.029],
    ],
    toon(0xffffff, {map: ribs}),
    root,
    0.5,
  );
  turned(
    [
      [0.0585, -0.075],
      [0.052, -0.05],
      [0.044, 0],
      [0.052, 0.05],
      [0.0585, 0.075],
    ],
    hollow,
    root,
    0,
  );
  /* the loop of web round the waist */
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.049, 0.0026, 6, 32).rotateX(Math.PI / 2), flat(0xffffff));
  root.add(loop);

  const dir = V(0, 1, 0),
    axis = V(1, 0, 0),
    at = V(),
    q = new THREE.Quaternion(),
    turn = new THREE.Quaternion();
  let along = 0,
    spin = 0,
    speed = 0;
  /** out: 0 on the wrist, 1 on the thread */
  function place(
    dt: number,
    wrist: THREE.Vector3,
    wristQ: THREE.Quaternion,
    out: number,
    cross: THREE.Vector3,
    turns: number,
  ) {
    root.position.lerpVectors(wrist, at, out);
    axis.copy(cross).addScaledVector(dir, -cross.dot(dir));
    if (axis.lengthSq() < 1e-3) axis.set(1, 0, 0);
    q.setFromUnitVectors(UP, axis.normalize());
    speed += (turns - speed) * (1 - Math.exp(-dt * (turns > 0 ? 8 : 14)));
    spin += speed * dt;
    root.quaternion.copy(wristQ).slerp(q, out).multiply(turn.setFromAxisAngle(UP, spin));
    loop.visible = out > 0.3;
  }
  return {
    root,
    /** wrist: where it is worn. from/to: the thread, when there is one. want: how far out on it, in metres.
        cross: which way the spool should point, made square to the thread. dip: how far it weighs the thread down */
    update(
      dt: number,
      wrist: THREE.Vector3,
      wristQ: THREE.Quaternion,
      from: THREE.Vector3,
      to: THREE.Vector3 | null,
      want: number,
      pace: number,
      cross: THREE.Vector3,
      dip = 0,
      still = false,
    ) {
      if (to && to.distanceToSquared(from) > 1e-4) dir.subVectors(to, from).normalize();
      else want = 0;
      const step = pace * dt;
      along = still ? 0 : along + Math.max(-step, Math.min(step, want - along));
      const out = Math.min(1, along / 0.2),
        open = out > 0.3;
      at.copy(from).addScaledVector(dir, along);
      at.y -= dip * out;
      place(dt, wrist, wristQ, out, cross, open ? 19 : 0);
    },
    /** on a thread that somebody else moves. at: where it is, arm: the same seen from the palm, turns: radians a second */
    hang(
      dt: number,
      wrist: THREE.Vector3,
      wristQ: THREE.Quaternion,
      where: THREE.Vector3,
      arm: THREE.Vector3,
      cross: THREE.Vector3,
      turns: number,
    ) {
      along = 0;
      at.copy(where);
      const far = arm.length();
      if (far > 0.02) dir.copy(arm).divideScalar(far);
      const out = smoothstep(0, 0.3, far);
      place(dt, wrist, wristQ, out, cross, turns * out);
    },
    get out() {
      return along;
    },
  };
}

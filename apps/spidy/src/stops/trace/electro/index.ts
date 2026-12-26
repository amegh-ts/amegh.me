/* lightning strikes the ledger and Electro stands on it. He pulls bank messages down with his bolts and charges up
   for more; the hero ties his hands together with one web, and all that power blows his own fuses */
import {GRAVITY} from '@/engine/sky/wind';
import * as THREE from 'three';
import type {StopScene} from '@/engine/core/types';
import {splat, woundTex} from '@/engine/lib/webbing';
import {makeDelta} from '@/engine/core/show';
import {makeBlast, makeTrail} from '@/engine/lib/blast';
import {makeBolt} from '@/engine/lib/bolt';
import {glow} from '@/engine/lib/canvas';
import {keys} from '@/engine/lib/keys';
import {flat} from '@/engine/lib/materials';
import {clamp, smoothstep as ss, V} from '@/engine/lib/math';
import {NARROW, strand} from '@/engine/lib/props';
import {im, mesh, shaded} from '@/engine/lib/shapes';
import type {Ledger} from '../ledger';
import {CUE, makeAct} from './act';
import {makeElectro} from '@/engine/villains/spark';

/* on the ledger's own board: he stands on its top edge, beside the right cable */
/* the phone's board is smaller: he is made up for it, as far as the menu above lets him */
const SIZE = NARROW ? 1.32 : 1.2,
  TOP = 2.5,
  AT = V(NARROW ? 1.18 : 1.1, TOP, -0.14),
  CABLE = 2;
/** changes of a bolt's shape per second: a crackle, never a strobe */
const CRACKLE = 9,
  /** a still of the scene for visitors who want no motion */ STILL = 2;

/* his right hand, seen from his own chest */
const RIGHT = keys([
  [CUE.land, [-0.62, 0.75, 0.1]],
  [CUE.steal, [-0.45, 0.3, 0.42]],
  [CUE.charge, [-0.45, 0.3, 0.42]],
  [CUE.charge + 0.4, [-0.1, 0.3, 0.36]],
]);

/** lightning drawn like in a comic: ink, amber, white-hot core */
function makeLightning(parent: THREE.Object3D, width: number, points: number) {
  const layers = [
    makeBolt(parent, 0x1a1020, points, width * 2.3),
    makeBolt(parent, 0xffb400, points, width * 1.6),
    makeBolt(parent, 0xfffbe0, points, width * 0.7),
  ];
  layers.forEach((l, i) => (l.renderOrder = 2 + i));
  return (on: boolean, from: THREE.Vector3, to: THREE.Vector3, jag = 0.1, seed = 0) =>
    layers.forEach(l => {
      l.visible = on;
      if (on) l.set(from, to, jag, seed);
    });
}

export function electro(ledger: Ledger): StopScene {
  const board = ledger.wall,
    stage = new THREE.Group();
  board.add(stage);
  stage.position.copy(AT);
  stage.scale.setScalar(SIZE);
  const act = makeAct(),
    man = makeElectro(stage),
    halo = glow(0xffc23a, 3.6, 0.5, stage, 0, 1.1, -0.35),
    ball = mesh(new THREE.SphereGeometry(0.1, 16, 12), flat(0xfffbe0), 0, 0, 0, board),
    shine = glow(0xffd040, 1.6, 0.55, board),
    strike = makeLightning(board, 0.05, 22),
    steal = makeLightning(board, 0.026, 16),
    arcs = [0, 1, 2, 3].map(() => makeLightning(board, 0.015, 8)),
    arrival = makeBlast(board, {outer: '#ffc21e', inner: '#fff08a', smoke: 0xfff0c0, size: 1.05 * SIZE}),
    blown = makeBlast(board, {
      outer: '#ffb400',
      inner: '#fff08a',
      smoke: 0x847d8e,
      size: 0.95 * SIZE,
      shards: [0xf7f9ff, 0xffc21e],
    }),
    smoke = makeTrail(board, 10, 0.07, 0x847d8e),
    web = strand(board, 0xffffff, 18, 0.036),
    knot = new THREE.Group();
  board.add(knot);
  /* both fists wound up in silk, and a web that burst open over them */
  im(new THREE.SphereGeometry(0.17, 20, 14), flat(0xffffff, {map: woundTex()}), 0, 0, 0, knot, 0.8).scale.set(
    1.3,
    0.85,
    0.9,
  );
  const burst = splat(0.3, 0.62, 0.44, 8);
  burst.position.z = -0.1;
  knot.add(burst);
  shaded(stage);

  const delta = makeDelta(),
    a = V(),
    b = V(),
    hand = V(),
    left = V(),
    fists = V(),
    prey = V(),
    chest = V(),
    pole = V(),
    foot = V();
  let lean = 0,
    reach = 0;

  return {
    performer: act.performer,
    update({time, hero, calm, near}) {
      const s = calm ? STILL : act.clock,
        t = calm ? 0 : time,
        beat = Math.floor(t * CRACKLE),
        dt = delta(time);

      /* he arrives as lightning, down the cable */
      const drop = ss(0.08, CUE.land - 0.05, s);
      strike(
        !calm && s > 0.08 && s < CUE.land + 0.1,
        a.set(CABLE, TOP + 9, 0.05),
        b.set(CABLE + (AT.x - CABLE) * ss(0.7, 1, drop), TOP + 9 * (1 - drop) + 0.6 * drop, 0.05),
        0.05,
        beat,
      );
      arrival.set(calm ? -1 : s - CUE.land + 0.05, a.set(AT.x, TOP + 1.05 * SIZE, 0.25));

      const here = s > CUE.land && s < CUE.gone;
      stage.visible = here;
      ball.visible = shine.visible = knot.visible = web.visible = false;
      if (!here) {
        steal(false, a, b);
        arcs.forEach(arc => arc(false, a, b));
        smoke(0, () => false);
        blown.set(-1);
        return;
      }

      const charge = ss(CUE.charge, CUE.shoot, s),
        tied = ss(CUE.tied - 0.02, CUE.tied + 0.06, s),
        panic = ss(CUE.tied + 0.1, CUE.short, s) * (s < CUE.short ? 1 : 0),
        burnt = ss(CUE.short, CUE.short + 0.08, s),
        after = Math.max(0, s - CUE.short),
        fall = Math.max(0, s - CUE.fall),
        shake = panic * (0.5 + panic) + burnt * Math.exp(-after * 7) * 1.5,
        jx = 0.022 * shake * Math.sin(t * 57),
        jy = 0.016 * shake * Math.sin(t * 49 + 1),
        /* he lands deep in his knees and comes up, settling without a bounce */
        since = s - CUE.land,
        dip = 0.34 * (1 + 8 * since) * Math.exp(-8 * since);

      /* the message on its way: he leans into every one and comes back up between two */
      const taking = s > CUE.steal && s < CUE.charge,
        k = !calm && taking ? ledger.carried(t, prey) : null;
      lean += ((k === null ? 0 : clamp((prey.x - AT.x) / 2.4, -1, 1)) - lean) * (1 - Math.exp(-dt * 7));
      reach += ((k === null ? 0 : 1) - reach) * (1 - Math.exp(-dt * 9));

      stage.scale.setScalar(SIZE);
      stage.position.copy(AT);
      /* dazed he sways on his heels, then tips over backwards */
      const sway = burnt * Math.sin(after * 6.5) * 0.12 * (1 - ss(0.6, 0.9, after)),
        tip = ss(CUE.fall - 0.3, CUE.fall + 0.45, s);
      stage.rotation.set(-1.75 * tip - 0.9 * fall, 0.1, sway);
      stage.position.y -= 0.5 * GRAVITY * fall * fall;
      stage.position.z -= 0.9 * tip + 0.6 * fall;

      const crouch =
        0.3 + dip + 0.08 * Math.sin(t * 1.9) * (1 - burnt) + 0.1 * reach + 0.1 * charge * (1 - burnt) - 0.2 * burnt;
      man.root.position.set(-0.05 + jx + 0.1 * lean, 0.97 - crouch + jy, 0.02 - 0.1 * charge);
      man.root.rotation.set(0.16 + 0.14 * reach - 0.1 * burnt, 0.22 * (1 - burnt), -0.1 * lean);
      man.chest.rotation.set(
        0.2 + 0.22 * reach + 0.16 * charge * (1 - burnt) - 0.34 * panic - 0.25 * burnt,
        -0.12 + 0.35 * lean,
        0.05 * Math.sin(t * 1.3) - 0.12 * lean + jx * 4,
      );
      man.head.rotation.set(
        -0.18 + 0.2 * reach - 0.1 * charge - 0.25 * panic + 0.2 * burnt * Math.sin(after * 5),
        0.2 + 0.4 * lean - 0.25 * charge,
        0.08 * Math.sin(t * 1.1) + 0.25 * burnt * Math.sin(after * 6.5 + 1),
      );
      man.legL.plant(foot.set(0.27, 0.07, 0.05), pole.set(0.6, 0, 1), 0.45);
      man.legR.plant(foot.set(-0.3, 0.07, 0), pole.set(-0.7, 0, 1), -0.5);
      if (fall > 0) {
        man.legL.to(foot.set(0.2, -0.6, 0.45), pole.set(0.3, 0.4, 1));
        man.legR.to(foot.set(-0.22, -0.75, 0.2 + 0.2 * Math.sin(s * 11)), pole.set(-0.3, 0.4, 1));
      }

      /* right hand on the message, left one on the cable; charging up, both in front of the chest */
      const loose = ss(CUE.short + 0.1, CUE.short + 0.5, s);
      RIGHT(s, hand);
      hand.x += 0.14 * lean * (1 - charge);
      hand.y += 0.05 * Math.sin(t * 2.3) * (1 - charge) + 0.12 * panic * Math.sin(t * 31);
      hand.z += 0.08 * reach;
      hand.lerp(a.set(-0.42, 0.02 + 0.5 * tip, 0.12), loose);
      man.armR.to(hand, pole.set(-0.8, -0.4, -0.4));
      stage.updateWorldMatrix(true, true);
      board.localToWorld(left.set(CABLE - 0.06, TOP + 1.18 * SIZE, 0));
      man.chest.worldToLocal(left);
      left.lerp(a.set(0.1, 0.3 + 0.12 * panic * Math.sin(t * 31), 0.36), ss(CUE.charge, CUE.charge + 0.4, s));
      left.lerp(a.set(0.42, 0.02 + 0.5 * tip, 0.12), loose);
      man.armL.to(left, pole.set(0.8, -0.5, -0.3));
      man.armR.curl(0.15 + 0.5 * charge * (1 - loose));
      man.armL.curl(0.95 - 0.35 * charge * (1 - loose) - 0.8 * loose);
      man.power(0.3 * reach + charge + panic, burnt);
      halo.material.opacity = (1 - burnt) * (0.3 + 0.08 * Math.sin(t * 5) + 0.12 * charge + 0.12 * panic);

      stage.updateWorldMatrix(true, true);
      const grip = (limb: typeof man.armR, out: THREE.Vector3) =>
        board.worldToLocal(limb.end.localToWorld(out.set(0, -0.1, 0.04)));
      grip(man.armR, hand);
      grip(man.armL, left);
      fists.lerpVectors(hand, left, 0.5);
      board.worldToLocal(man.chest.localToWorld(chest.set(0, 0.35, 0.1)));

      steal(k !== null && near, hand, b.copy(prey).setZ(prey.z + 0.16), 0.12, beat);
      /* small arcs jump over him; the more he holds back, the more there are */
      arcs.forEach((arc, i) => {
        const turn = beat * 1.7 + i * 1.9,
          far = (0.45 + 0.3 * panic) * SIZE,
          on = burnt < 0.5 && i < 2 + Math.round(2 * Math.max(charge, panic));
        a.set(Math.sin(turn) * far * 0.6, Math.cos(turn * 1.3) * far, 0.25).add(chest);
        b.set(Math.sin(turn + 1.1) * far * 1.3, Math.cos(turn * 1.3 + 0.8) * far * 1.2, 0.25).add(chest);
        arc(on, a, b, 0.3, beat + i * 5);
      });

      /* the ball between his hands, then the web around them */
      ball.visible = shine.visible = charge > 0.02 && burnt < 0.5;
      ball.position.copy(fists).setZ(fists.z + 0.1);
      ball.scale.setScalar(Math.max(0.01, charge * (1.25 + 0.12 * Math.sin(t * 27)) * SIZE * (1 - 0.6 * tied)));
      shine.position.copy(ball.position);
      shine.scale.setScalar(SIZE * (0.4 + 0.8 * charge + 0.7 * panic));

      const his = !calm && act.part > 0.9;
      knot.visible = !calm && tied > 0 && burnt < 0.5;
      knot.position.copy(fists).setZ(fists.z + 0.1);
      knot.scale.setScalar(Math.max(0.01, SIZE * tied * (1 + 0.35 * panic + 0.06 * shake * Math.sin(t * 44))));
      act.knot.copy(fists);
      board.localToWorld(act.knot);
      web.visible = his && s > CUE.shoot && s < CUE.short + 0.04;
      if (web.visible) {
        board.worldToLocal(a.copy(hero.handL));
        web.set(a, b.lerpVectors(a, knot.position, ss(CUE.shoot, CUE.tied, s)));
      }

      blown.set(calm ? -1 : after, a.set(AT.x, TOP + 0.85 * SIZE, 0.45));
      smoke(after > 0.35 && !calm ? 0.17 * SIZE : 0, (ago, out) => {
        if (after - ago < 0.25) return false;
        out.copy(chest).setY(chest.y + 0.45 * SIZE + 0.5 * ago + 3 * fall * ago);
        out.x += 0.08 * Math.sin(ago * 9 + t);
        return true;
      });
    },
  };
}

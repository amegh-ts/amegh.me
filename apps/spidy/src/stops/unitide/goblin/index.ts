/* the Goblin roars in over the task board, laughs, and throws a pumpkin bomb. The hero catches it on a web,
   whirls it round once and sends it back. The rest is smoke */
import {GRAVITY} from '@/engine/sky/wind';
import * as THREE from 'three';
import {boom, zip} from '@/engine/audio/sound';
import {makeDelta, makeShow} from '@/engine/core/show';
import type {StopScene} from '@/engine/core/types';
import {makeBlast, makeTrail} from '@/engine/lib/blast';
import {glow} from '@/engine/lib/canvas';
import {keys} from '@/engine/lib/keys';
import {clamp, rad, smoothstep as ss, V} from '@/engine/lib/math';
import {NARROW, strand} from '@/engine/lib/props';
import {shaded} from '@/engine/lib/shapes';
import {BOARD} from '../board';
import {WORK, type Work} from '../work';
import {makeGlider} from '@/engine/villains/glider';
import {makePumpkin, makeRider} from '@/engine/villains/rider';

/** seconds: he hovers, winds up, throws; the web leaves the hero's hand, holds the bomb, lets it go; it hits; he is gone */
const CUE = {hover: 1.55, wind: 2.45, toss: 2.85, shoot: 2.93, hold: 3.12, sling: 3.92, hit: 4.16, gone: 6.1, end: 6.6};
/** how far above the straight line a thing is, `q` of the way through `time` seconds of free flight */
const arch = (time: number, q: number) => 0.5 * GRAVITY * time * time * q * (1 - q),
  /** his juggling, throws a second */ TOSSES = 1.85;
/** a still of the scene for visitors who want no motion */
const STILL = 2.2;
const SIZE = NARROW ? 0.86 : 1.12,
  /** where he hovers: in front of the board's top, clear of the hero and far enough out for his wings */
  HOVER = V(BOARD.x + (NARROW ? 0.5 : 0.25), BOARD.size * 3.15, BOARD.z + 1.6),
  /** the bomb goes round the hero's left shoulder, on a circle beside him */
  HUB = V(-0.15, 2.45, 0.85),
  ROPE = NARROW ? 1.35 : 1.6;

/* he crosses the board's plane above its header, and the star line behind it from higher still */
const OVER = BOARD.size * 6.2,
  comeIn = new THREE.CatmullRomCurve3([
    V(9, 15, -52),
    V(4, 10, -22),
    V(HOVER.x + 0.8, 6.8, HOVER.z - 4),
    V(HOVER.x + 0.3, OVER, HOVER.z - 0.6),
    HOVER,
  ]),
  flyOff = new THREE.CatmullRomCurve3([
    HOVER,
    V(HOVER.x - 0.3, OVER, HOVER.z - 1.5),
    V(HOVER.x + 1.2, 6.8, HOVER.z - 4.5),
    V(3.5, 11, -30),
    V(6.5, 17, -58),
  ]);

/* his hands, in front of his own chest: [second, [x, y, z]] */
const RIGHT = keys([
    [0, [-0.62, 0.62, 0.05]],
    [1.3, [-0.62, 0.62, 0.05]],
    [1.8, [-0.5, 0.62, 0.32]],
    [CUE.wind, [-0.5, 0.62, 0.32]],
    [CUE.wind + 0.27, [-0.5, 0.88, -0.32]],
    [CUE.toss - 0.02, [-0.24, 0.98, 0.32]],
    [CUE.toss + 0.12, [0.02, 0.35, 0.52]],
    [3.3, [0.02, 0.35, 0.46]],
    [3.8, [-0.45, 0.55, 0.38]],
    [CUE.hit, [-0.3, 0.75, 0.42]],
  ]),
  LEFT = keys([
    [0, [0.66, 0.6, 0.1]],
    [1.3, [0.66, 0.6, 0.1]],
    [1.8, [0.42, 0.14, 0.12]],
    [CUE.wind, [0.42, 0.14, 0.12]],
    [CUE.wind + 0.27, [0.4, 0.72, 0.42]],
    [CUE.toss + 0.12, [0.55, 0.3, -0.2]],
    [3.5, [0.55, 0.3, 0]],
    [CUE.hit, [0.3, 0.75, 0.42]],
  ]);

export function goblin(group: THREE.Group, work: Work): StopScene {
  const flyer = new THREE.Group();
  group.add(flyer);
  flyer.rotation.order = 'YXZ';
  flyer.scale.setScalar(SIZE);
  const glider = makeGlider(flyer),
    man = makeRider(flyer),
    bomb = makePumpkin(group, 0.24 * SIZE),
    fuse = glow(0xffb040, 0.9, 0.7, group),
    trail = makeTrail(group, 14, 0.055, 0x8d7480),
    blast = makeBlast(group, {
      outer: '#ff7a1e',
      inner: '#ffd23f',
      smoke: 0xa07a80,
      size: 1.15 * SIZE,
      shards: [0xff8a1e, 0x3f6b2a],
    }),
    star = glow(0xffffff, 1, 1, group),
    line = strand(group, 0xffffff, 16, 0.036);
  shaded(flyer);
  shaded(bomb);

  const show = makeShow(CUE.end, [
      [0.7, zip],
      [CUE.toss, zip],
      [CUE.shoot, zip],
      [CUE.sling, zip],
      [CUE.hit, boom],
    ]),
    delta = makeDelta(),
    a = V(),
    b = V(),
    palm = V(),
    held = V(),
    thrown = V(),
    caught = V(),
    slung = V(),
    struck = V(),
    hand = V(),
    elbow = V(),
    foot = V();
  let thrownAt = false,
    here = false;

  /** his place at a second of the scene */
  const where = (s: number, out: THREE.Vector3) => {
    if (s < CUE.hover) {
      const f = clamp(s / CUE.hover);
      return comeIn.getPoint(1 - (1 - f) ** 1.9, out);
    }
    if (s < CUE.hit) return out.copy(HOVER);
    const f = clamp((s - CUE.hit) / (CUE.gone - CUE.hit));
    flyOff.getPoint(0.55 * f + 0.45 * f * f, out);
    /* the blast throws him up first, so that his spinning wings miss the board */
    out.y += 1.3 * ss(0, 0.16, f) * (1 - f);
    return out;
  };
  /** the bomb on its circle: from the front, down, behind him, and up again over his shoulder */
  const round = (f: number, out: THREE.Vector3) => {
    const angle = rad(162 + 246 * (0.45 * f + 0.55 * f * f));
    return out.set(HUB.x + ROPE * Math.cos(angle), HUB.y + ROPE * Math.sin(angle), HUB.z);
  };

  function ride(s: number, t: number) {
    where(s, flyer.position);
    where(s - 0.04, a);
    b.copy(flyer.position).sub(a);
    const near = ss(CUE.hover - 0.55, CUE.hover + 0.1, s) * (1 - ss(CUE.hit, CUE.hit + 0.1, s)),
      after = Math.max(0, s - CUE.hit),
      bob = near * (1 - after);
    flyer.position.y += bob * 0.09 * Math.sin(t * 2.6);
    flyer.position.x += bob * 0.07 * Math.sin(t * 1.7);
    /* flying he follows his nose; hovering he faces the hero, half turned to the reader; hit, he spins */
    const home = rad(NARROW ? 38 : 44),
      ahead = Math.atan2(b.x, b.z),
      brake = ss(CUE.hover - 0.75, CUE.hover - 0.25, s) * (1 - ss(CUE.hover - 0.1, CUE.hover + 0.45, s)),
      recoil = Math.exp(-Math.max(0, s - CUE.toss) * 5) * ss(CUE.toss - 0.1, CUE.toss, s);
    flyer.rotation.set(
      -0.55 * brake + 0.12 * near * Math.sin(t * 1.9) - 0.16 * recoil + (after ? 0.5 - after * 5.5 : 0),
      s < CUE.hit ? ahead + (home - ahead) * near : home + after * 4.2,
      s < CUE.hit
        ? /* level again before he is over the board */
          0.75 * Math.sin(Math.PI * clamp(s / CUE.hover)) * (1 - ss(CUE.hover - 1, CUE.hover - 0.6, s)) +
            0.07 * near * Math.sin(t * 1.3)
        : after * 7.5,
    );
    const far = s < CUE.hit ? 1 : 1 - ss(CUE.gone - 0.7, CUE.gone, s);
    flyer.scale.setScalar(Math.max(0.001, SIZE * far));

    const thrust = s < CUE.hit ? 0.25 + 0.75 * (1 - near) : 0.5 + 0.5 * Math.sin(t * 23);
    glider.burn(t, thrust);
    glider.flap(0.06 * Math.sin(t * 3.4) + 0.22 * brake);

    /* the rider: side-on like a surfer, knees soft */
    const laugh = ss(1.6, 1.85, s) * (1 - ss(CUE.wind - 0.1, CUE.wind + 0.1, s)),
      wind = ss(CUE.wind, CUE.wind + 0.27, s) * (1 - ss(CUE.toss - 0.12, CUE.toss + 0.04, s)),
      fling = ss(CUE.toss - 0.12, CUE.toss + 0.06, s) * (1 - ss(3.25, 3.7, s)),
      gulp = ss(CUE.sling - 0.35, CUE.sling, s),
      shake = laugh * Math.sin(t * 21),
      low = 0.74 - 0.12 * (1 - near) - 0.08 * wind - 0.05 * fling - 0.1 * gulp * (1 - clamp(after * 4));
    man.root.position.set(0, 0.17 + low + 0.012 * shake, -0.02 - 0.06 * wind + 0.08 * fling);
    man.root.rotation.set(0.1 + 0.2 * (1 - near) + 0.12 * fling, -0.5 - 0.25 * wind + 0.35 * fling, 0);
    man.chest.rotation.set(
      0.14 * (1 - laugh) - 0.2 * laugh + 0.26 * fling - 0.14 * wind - 0.22 * gulp,
      0.25 - 0.6 * wind + 0.6 * fling,
      0.03 * shake,
    );
    man.head.rotation.set(
      -0.02 - 0.32 * laugh + 0.05 * shake + 0.1 * fling,
      0.2 + 0.3 * wind - 0.4 * fling,
      0.1 * laugh,
    );
    man.face(laugh * (0.6 + 0.4 * Math.abs(Math.sin(t * 10.5))), gulp);
    man.cap(t, 1 - near);
    if (after < 0.05) {
      RIGHT(s, hand);
      hand.y += 0.02 * shake;
      man.armR.to(hand, elbow.set(-0.7, -0.6, -0.5));
      LEFT(s, hand);
      man.armL.to(hand, elbow.set(0.8, -0.3, -0.6));
    } else {
      /* arms and legs go everywhere */
      const w = s * 17;
      man.armR.to(hand.set(-0.55, 0.62 + 0.4 * Math.sin(w), 0.35 * Math.cos(w)), elbow.set(-1, 0, -0.3));
      man.armL.to(hand.set(0.55, 0.62 + 0.4 * Math.sin(w + 2), 0.35 * Math.cos(w + 2)), elbow.set(1, 0, -0.3));
    }
    man.armR.curl(s < CUE.toss - 0.02 ? 0.35 : 0.1);
    man.armL.curl(after ? 0.05 : 0.85);
    man.legL.plant(foot.set(0.06, 0.17, 0.33), elbow.set(0.75, 0.1, 1), 0.5);
    man.legR.plant(foot.set(-0.06, 0.17, -0.33), elbow.set(-0.75, 0.1, 0.8), -0.75);
  }

  return {
    /* runs wherever the visitor is: whoever leaves in the middle never finds the Goblin back over the board */
    always(away, time) {
      if (away > 0.5) {
        here = false;
        show.finish();
      }
      /* he lets go of nothing he holds: the Goblin waits for the pause between two moves */
      const gap = work.clock % WORK.length > 3.1 || show.clock < CUE.end;
      show.step(delta(time), here && work.active && gap);
      if (show.clock >= CUE.end) work.rescue.on = false;
    },
    update({time, hero, calm, near}) {
      here = near && !calm;
      const s = calm ? STILL : show.clock,
        t = calm ? 0 : time,
        flying = s < CUE.gone,
        {rescue} = work;
      flyer.visible = flying;
      if (flying) ride(s, t);

      /* the bomb: tossed up and down in his palm, thrown, caught, whirled, sent back */
      bomb.visible = s < CUE.hit;
      fuse.visible = bomb.visible;
      if (bomb.visible) {
        group.updateWorldMatrix(true, false);
        flyer.updateWorldMatrix(true, true);
        const spin = Math.max(0, s - CUE.toss);
        if (s < CUE.toss) {
          man.armR.end.localToWorld(held.set(0, -0.1, 0.12));
          group.worldToLocal(held);
          const play = ss(1.85, 1.95, s) * (1 - ss(CUE.wind - 0.05, CUE.wind, s));
          /* tossed and caught: each throw is the parabola its time in the air allows */
          const q = ((((s - 1.9) * TOSSES) % 1) + 1) % 1;
          held.y += 0.12 * SIZE + play * arch(1 / TOSSES, q);
          bomb.position.copy(held);
          thrownAt = false;
        } else {
          if (!thrownAt) {
            thrown.copy(bomb.position);
            thrownAt = true;
          }
          round(0, caught);
          if (s < CUE.hold) {
            const f = (s - CUE.toss) / (CUE.hold - CUE.toss);
            bomb.position.lerpVectors(thrown, caught, f);
            bomb.position.y += arch(CUE.hold - CUE.toss, f);
          } else if (s < CUE.sling) round((s - CUE.hold) / (CUE.sling - CUE.hold), bomb.position);
          else {
            const f = (s - CUE.sling) / (CUE.hit - CUE.sling);
            struck.copy(HOVER).setY(HOVER.y + 0.9 * SIZE);
            bomb.position.lerpVectors(round(1, slung), struck, f);
            bomb.position.y += arch(CUE.hit - CUE.sling, f);
          }
        }
        /* its face looks at the reader until it flies */
        bomb.rotation.set(spin * 7, 0.45 + spin * 3, spin * 4);
        fuse.position.copy(bomb.position);
        fuse.material.opacity = 0.45 + 0.2 * Math.sin(t * 9);
      }

      const boomAt = s - CUE.hit;
      struck.copy(HOVER);
      struck.y += 0.75 * SIZE;
      struck.z += 0.3;
      blast.set(calm ? -1 : boomAt, struck);
      trail(boomAt > 0.05 && s < CUE.gone + 0.5 ? 0.42 * SIZE : 0, (ago, out) => {
        if (s - ago < CUE.hit + 0.05 || s - ago > CUE.gone - 0.25) return false;
        where(s - ago, out);
        return true;
      });
      /* one last twinkle where he vanished */
      const wink = (s - CUE.gone + 0.12) / 0.45;
      star.visible = wink > 0 && wink < 1;
      if (star.visible) {
        flyOff.getPoint(1, star.position);
        star.scale.setScalar(5.5 * Math.sin(Math.PI * wink));
      }

      /* what the hero does about it */
      const on = calm ? 0 : 1,
        swing = clamp((s - CUE.hold) / (CUE.sling - CUE.hold));
      rescue.on = !calm && s < CUE.end;
      rescue.look = on * ss(0.5, 1, s) * (1 - ss(CUE.gone - 0.1, CUE.end, s));
      rescue.wind =
        on *
        (ss(CUE.toss - 0.3, CUE.toss, s) * (1 - ss(CUE.shoot, CUE.hold, s)) +
          1.5 * ss(0.35, 0.75, swing) * (1 - ss(CUE.sling - 0.08, CUE.sling + 0.12, s)));
      rescue.pull = on * ss(CUE.hold, CUE.hold + 0.15, s) * (1 - ss(CUE.sling - 0.05, CUE.sling + 0.05, s));
      rescue.w = on * ss(CUE.shoot - 0.25, CUE.shoot - 0.03, s) * (1 - ss(CUE.hit + 0.1, CUE.hit + 0.55, s));
      if (rescue.w > 0) {
        /* his arm follows the bomb, then points after it */
        if (s < CUE.toss) a.copy(HOVER);
        else a.copy(s < CUE.hit ? bomb.position : struck);
        group.localToWorld(rescue.to.copy(a));
      }
      line.visible = !calm && near && work.active && s > CUE.shoot && s < CUE.sling + 0.05;
      if (line.visible) {
        group.worldToLocal(palm.copy(hero.handL));
        line.set(palm, a.lerpVectors(palm, bomb.position, ss(CUE.shoot, CUE.hold, s)));
      }
    },
  };
}

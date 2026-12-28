import * as THREE from 'three';
import * as sound from '@/engine/audio/sound';
import type {CityExtra, Engine} from '@/engine/core/engine';
import {drive, spaceOut, type Mover} from '@/engine/city/following';
import {glow} from '@/engine/lib/canvas';
import {inkMat, toon} from '@/engine/lib/materials';
import {arc, part} from '@/engine/lib/poke';
import {makeRandom} from '@/engine/lib/random';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const paint = (g: THREE.BufferGeometry, color: number) => {
  const flat = g.index ? g.toNonIndexed() : g,
    c = new THREE.Color(color),
    n = flat.attributes.position.count;
  flat.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(Array.from({length: n}, () => [c.r, c.g, c.b]).flat(), 3),
  );
  flat.deleteAttribute('uv');
  return flat;
};
const block = (w: number, h: number, d: number, x: number, y: number, z: number, c: number) =>
  paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);

/** black body, yellow roof, one wheel in front; nose along +z */
const auto = () =>
  mergeGeometries([
    block(1.3, 0.62, 2.1, 0, 0.62, -0.2, 0x1a1720),
    block(0.8, 0.7, 0.6, 0, 0.62, 1.0, 0x1a1720),
    block(1.24, 0.75, 0.1, 0, 1.3, -1.15, 0x1a1720),
    block(1.34, 0.16, 2.2, 0, 1.75, -0.15, 0xffc61a),
    block(1.1, 0.62, 0.06, 0, 1.32, 0.86, 0xa8d4e6),
    block(1.32, 0.12, 2.12, 0, 0.98, -0.2, 0xffc61a),
    block(0.22, 0.18, 0.06, 0, 0.8, 1.32, 0xfff3c4),
    ...[
      [-0.6, -0.8],
      [0.6, -0.8],
      [0, 1.05],
    ].map(([x, z]) =>
      paint(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 10).rotateZ(Math.PI / 2).translate(x, 0.28, z), 0x0f0d14),
    ),
  ]);

/* one waits at the kerb by the chai stall, the size of any other: x, z, which way its nose points */
const STAND = {x: -9.3, z: -644, yaw: 0.12, size: 1.15};

interface Auto extends Mover {
  /** which way down the street, 0 for the one that waits */ side: number;
  /** what it cruises at; `cruise` is higher while a touch hurries it */ usual: number;
  z: number;
  beat: number;
  size: number;
  at: THREE.Vector3;
}

/** they keep to the kerb, a little faster than is good for anybody */
export function makeAutos({scene, trip, mobile, pokes, camera}: Engine): CityExtra {
  const rnd = makeRandom(77),
    count = mobile ? 14 : 30,
    list: Auto[] = Array.from({length: count}, (_, i) => {
      const side = i % 2 ? 1 : -1,
        z = -900 + (i * 1000) / count + rnd(0, 20),
        usual = i % 2 ? 9 : 8;
      /* side 1 drives toward -z */
      return {
        side,
        s: (((-side * (z + 900)) % 1000) + 1000) % 1000,
        v: usual,
        cruise: usual,
        usual,
        long: 3,
        z,
        beat: rnd(6),
        size: 1.15,
        at: new THREE.Vector3(),
      };
    });
  const lanes = [-1, 1].map(side => list.filter(a => a.side === side));
  lanes.forEach(lane => spaceOut(lane, 1000));
  list.push({
    side: 0,
    s: 0,
    v: 0,
    cruise: 0,
    usual: 0,
    long: 3,
    z: STAND.z,
    beat: 0,
    size: STAND.size,
    at: new THREE.Vector3(),
  });
  const shape = auto(),
    body = new THREE.InstancedMesh(shape, toon(0xffffff, {vertexColors: true}), list.length),
    edge = new THREE.InstancedMesh(shape, inkMat(0.9), list.length);
  edge.instanceMatrix = body.instanceMatrix;
  body.frustumCulled = edge.frustumCulled = false;
  const white = new THREE.Color(1, 1, 1),
    tint = new THREE.Color();
  list.forEach((_, i) => body.setColorAt(i, white));
  body.name = 'autos';
  scene.add(body, edge);
  /* one headlight flash, lent to whichever auto is asking for room */
  const flash = glow(0xfff0b0, 1, 0, scene);

  list.forEach((a, i) => {
    /** two short flashes of the headlight, at its nose wherever that now is */
    const lamp = (k: number) => {
      const yaw = a.side ? (a.side > 0 ? Math.PI : 0) : STAND.yaw;
      flash.position.set(
        a.at.x + Math.sin(yaw) * 1.6 * a.size,
        a.at.y + 0.8 * a.size,
        a.at.z + Math.cos(yaw) * 1.6 * a.size,
      );
      const on = arc(part(k, 0.05, 0.35)) + arc(part(k, 0.5, 0.8));
      flash.material.opacity = on;
      flash.scale.setScalar(a.size * (0.8 + 1.8 * on));
    };
    const horn = {time: 0.8, sound: sound.beep, step: lamp};
    pokes.add({
      id: 'auto',
      spot(out) {
        out.copy(a.at);
        out.y += a.size;
        /* far down the street there is nothing to hit */
        return camera.position.distanceTo(out) < 130;
      },
      r: a.size * 1.35,
      web: !a.side,
      light(k) {
        body.setColorAt(i, tint.setScalar(1 + 0.5 * k));
        body.instanceColor!.needsUpdate = true;
      },
      /* the horn, and on the move it may simply step on it */
      moves: a.side
        ? [
            horn,
            {
              /* it pulls harder for as long as this lasts, then eases back; never into the one ahead */
              time: 1.6,
              sound: sound.tick,
              step(k) {
                a.cruise = a.usual + (k < 1 ? 5 : 0);
              },
            },
          ]
        : [horn],
    });
  });

  const turn = new THREE.Quaternion(),
    size = new THREE.Vector3(),
    place = new THREE.Matrix4(),
    up = new THREE.Vector3(0, 1, 0);
  return {
    update() {
      const {time, dt} = trip;
      for (const lane of lanes) drive(lane, 1000, dt, 4);
      list.forEach((a, i) => {
        if (a.side) {
          /* 1000 units of street, driven in a loop */
          const run = (((-a.side * a.s) % 1000) + 1000) % 1000;
          a.at.set(
            a.side * 4.9 + 0.35 * Math.sin(time * 0.7 + a.beat),
            0.5 + 0.025 * Math.sin(time * 19 + a.beat),
            run - 900,
          );
        } else a.at.set(STAND.x, 0.5, STAND.z);
        turn.setFromAxisAngle(up, a.side ? (a.side > 0 ? Math.PI : 0) : STAND.yaw);
        body.setMatrixAt(i, place.compose(a.at, turn, size.setScalar(a.size)));
      });
      body.instanceMatrix.needsUpdate = true;
    },
  };
}

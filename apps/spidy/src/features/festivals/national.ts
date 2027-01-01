/* Republic Day and Independence Day. The national flag flies from two masts, on the home roof and on a public roof
 * by the avenue, and is used for nothing else. Along the streets there is only plain saffron, white and green
 * bunting, without the wheel */
import {query} from '@/app/forced';
import * as THREE from 'three/webgpu';
import {attribute, cos, positionGeometry, pow, sin, texture as texture_, uniform, varying, vec3, vec4} from 'three/tsl';
import {makeDelta} from '@/engine/core/show';
import {AVE} from '@/engine/city/layout';
import {canvasTex} from '@/engine/lib/canvas';
import {NARROW} from '@/engine/lib/props';
import {wind} from '@/engine/sky/wind';
import {kozhikodeToday} from '@/content/festivals';
import {swayed, swayOf} from '@/features/festivals/craft';
import {balcony, claim, headline} from '@/features/festivals/first';
import {homeWall, streetLine, STREET_LINES, tankRim} from '@/features/festivals/props';
import {ball, box, cyl, rod, v} from '@/features/festivals/shapes';
import {CONTACT, makeWalls, teamLine, TRAVALET, UNITIDE} from '@/features/festivals/spots';
import type {Dress, Stage} from '@/features/festivals/stage';
import republicWords from '@/features/festivals/letters/republic';
import independenceWords from '@/features/festivals/letters/independence';

/* India saffron, white, India green and the navy of the wheel */
const SAFFRON = '#ff671f',
  WHITE = '#ffffff',
  GREEN = '#046a38',
  NAVY = '#06038d';

/** saffron on top, white, green; a navy wheel of 24 spokes in the middle of the white. Three to two */
const cloth = () =>
  canvasTex(900, 600, (g, w, h) => {
    [SAFFRON, WHITE, GREEN].forEach((c, i) => {
      g.fillStyle = c;
      g.fillRect(0, (i * h) / 3, w, h / 3 + 1);
    });
    const x = w / 2,
      y = h / 2,
      /* the wheel is three quarters of the white band across */
      r = (h / 3) * 0.375;
    g.strokeStyle = g.fillStyle = NAVY;
    g.lineWidth = r * 0.14;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.stroke();
    g.beginPath();
    g.arc(x, y, r * 0.18, 0, 7);
    g.fill();
    g.lineWidth = r * 0.06;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      g.stroke();
    }
  });

function flagCloth(width: number, texture: THREE.Texture) {
  const height = width / 1.5,
    shape = new THREE.PlaneGeometry(width, height, 30, 8).translate(width / 2, 0, 0),
    uniforms = {uPhase: uniform(0), uAmp: uniform(0.1), uDroop: uniform(0)},
    material = new THREE.MeshStandardNodeMaterial({side: THREE.DoubleSide, roughness: 0.75});
  /* the cloth hangs from its hoist: it ripples toward the fly, shaded by the slope of each fold, and sags down the
     mast when there is little wind */
  const {uPhase, uAmp, uDroop} = uniforms,
    p0 = positionGeometry,
    u = p0.x.div(width),
    a = uAmp.mul(pow(u, 1.3)),
    p = u.mul(7).sub(uPhase).add(p0.y.mul(1.4)),
    q = u.mul(13).sub(uPhase.mul(1.7)).sub(p0.y.mul(2.1)),
    fold = sin(u.mul(15).add(p0.y)).mul(uDroop).mul(0.11).mul(u);
  material.positionNode = vec3(
    p0.x.mul(cos(uDroop.mul(0.9))),
    p0.y.sub(p0.x.mul(sin(uDroop.mul(0.9)))),
    a.mul(sin(p).add(sin(q).mul(0.45))).add(fold),
  );
  const shade = varying(
    a
      .mul(cos(p).mul(2.1).add(cos(q).mul(1.75)))
      .div(width)
      .mul(1.3)
      .add(1)
      .add(fold.mul(1.6))
      .clamp(0.62, 1.14),
  );
  material.colorNode = texture_(texture).mul(vec4(vec3(shade), 1));
  const mesh = new THREE.Mesh(shape, material);
  mesh.frustumCulled = false;
  return {mesh, uniforms, material, height};
}

/** a mast with its base, ball, halyard and cleat, and the flag at the top of it. `at`: the foot */
function mast(stage: Stage, key: number | 'city', at: THREE.Vector3, tall: number, width: number, turn: number) {
  const frame = new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), turn), v(1, 1, 1)),
    thick = 0.04 + tall * 0.004,
    flag = flagCloth(width, texture());
  stage.add(key, cyl(thick * 0.75, thick, tall, 0, tall / 2, 0, 0xd8d2c4, 10), frame);
  stage.add(key, ball(thick * 1.7, 0, tall + thick * 1.4, 0, 0xf0b436, 1), frame);
  stage.add(key, cyl(0.42, 0.55, 0.3, 0, 0.15, 0, 0xd9c6a4, 14), frame);
  stage.shadow(at, 0.9);
  /* the halyard runs from the head of the mast to a cleat at chest height */
  const front = thick + 0.03;
  for (const dx of [-0.035, 0.035])
    stage.add(key, rod(v(dx, tall, front), v(dx, 2.2, front), 0.012, 0xf2ead8, 4), frame);
  stage.add(key, box(0.26, 0.07, 0.09, 0, 2.2, front, 0x6b4a2a), frame);
  flag.mesh.position.set(thick + 0.01, tall - flag.height / 2 - 0.04, 0);
  const holder = new THREE.Group();
  holder.applyMatrix4(frame);
  holder.add(flag.mesh);
  stage.mesh(key, holder);

  const since = makeDelta();
  let phase = 0,
    droop = -1;
  stage.tick(t => {
    const dt = since(t),
      {wet, lit} = stage.sky,
      /* a light breeze holds it half out; a fresh wind, straight out; wet cloth hangs heavy */
      out = THREE.MathUtils.smoothstep(wind.strength, 0.06, 0.55) * (1 - 0.6 * wet),
      want = (1 - out) * 1.15;
    droop = droop < 0 ? want : droop + (want - droop) * Math.min(1, dt * 0.8);
    phase += stage.calm ? 0 : dt * (2.5 + 7 * wind.strength) * (1 - 0.5 * wet);
    flag.uniforms.uPhase.value = phase;
    flag.uniforms.uAmp.value = width * (0.02 + 0.05 * wind.strength) * (1 - 0.5 * wet);
    flag.uniforms.uDroop.value = droop;
    /* by night a lamp is kept on it */
    flag.material.color.setScalar((1 - 0.12 * lit) * (1 - 0.15 * wet));
  });
}

let drawn: THREE.Texture | undefined;
const texture = () => (drawn ||= cloth());

/** little paper pennants, 20 by 30 cm, on a string: one triangle each, all the strings in one drawing call */
export function bunting(
  stage: Stage,
  strings: [line: THREE.Vector3[], sag: number][],
  shades: string[] = [SAFFRON, WHITE, GREEN],
  /** times the size of a real one, for strings seen from far */ big = 1,
) {
  const pos: number[] = [],
    col: number[] = [],
    sway: number[] = [],
    wire: THREE.Vector3[] = [],
    wireSway: number[] = [],
    colors = shades.map(c => new THREE.Color(c)),
    gap = (stage.mobile ? 0.66 : 0.55) * big;
  let n = 0;
  for (const [line, sag] of strings)
    for (let s = 1; s < line.length; s++) {
      const a = line[s - 1],
        b = line[s],
        count = Math.max(2, Math.round(a.distanceTo(b) / gap)),
        across = v(a.z - b.z, 0, b.x - a.x).normalize(),
        along = b.clone().sub(a).setY(0).normalize(),
        phase = (a.x + b.z) % 6.28,
        drop = (f: number) => sag * 4 * f * (1 - f),
        at = (f: number) =>
          a
            .clone()
            .lerp(b, f)
            .add(v(0, -drop(f), 0));
      for (let i = 0; i < count; i++) {
        const f = (i + 0.5) / count,
          p = at(f),
          bow = Math.sin(i * 2.7 + phase) > 0 ? 1 : -0.7,
          corners = [
            /* thin paper: its middle bellies out, one way or the other, and its tip curls */
            p.clone().addScaledVector(along, -0.17 * big),
            p.clone().addScaledVector(along, 0.17 * big),
            p
              .clone()
              .addScaledVector(along, -0.085 * big)
              .addScaledVector(across, bow * 0.05 * big)
              .add(v(0, -0.25 * big, 0)),
            p
              .clone()
              .addScaledVector(along, 0.085 * big)
              .addScaledVector(across, bow * 0.075 * big)
              .add(v(0, -0.25 * big, 0)),
            p
              .clone()
              .addScaledVector(across, bow * -0.05 * big)
              .add(v(0, -0.5 * big, 0)),
            /* folded over the string and pasted down */
            p
              .clone()
              .addScaledVector(along, -0.155 * big)
              .addScaledVector(across, 0.012)
              .add(v(0, -0.045 * big, 0)),
            p
              .clone()
              .addScaledVector(along, 0.155 * big)
              .addScaledVector(across, 0.012)
              .add(v(0, -0.045 * big, 0)),
          ],
          c = colors[n++ % colors.length];
        for (const [k, tone] of [
          [0, 1],
          [2, 1],
          [1, 1],
          [1, 1],
          [2, 1],
          [3, 1],
          [2, 1],
          [4, 0.94],
          [3, 1],
          [0, 0.86],
          [5, 0.8],
          [1, 0.86],
          [1, 0.86],
          [5, 0.8],
          [6, 0.8],
        ]) {
          const q = corners[k],
            /* the free tip flutters more than the edge pasted to the string */
            free = k === 4 ? 0.22 : k === 2 || k === 3 ? 0.08 : 0;
          pos.push(q.x, q.y, q.z);
          col.push(c.r * tone, c.g * tone, c.b * tone);
          sway.push(...swayOf(across, drop(f) + free, sag, phase + (free ? i * 0.9 : 0)));
        }
        wire.push(at(i / count), at((i + 1) / count));
        wireSway.push(
          ...swayOf(across, drop(i / count), sag, phase),
          ...swayOf(across, drop((i + 1) / count), sag, phase),
        );
      }
    }
  const flags = new THREE.BufferGeometry();
  flags.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  flags.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  flags.setAttribute('aSway', new THREE.Float32BufferAttribute(sway, 4));
  /* thin cloth: lit as a surface, and a little of the light behind comes through */
  flags.computeVertexNormals();
  const thin = new THREE.MeshStandardNodeMaterial({vertexColors: true, side: THREE.DoubleSide, roughness: 0.82});
  thin.emissiveNode = attribute<'vec3'>('color', 'vec3').mul(0.16);
  const paper = swayed(thin, stage.sky),
    mesh = new THREE.Mesh(flags, paper),
    string = new THREE.BufferGeometry().setFromPoints(wire);
  string.setAttribute('aSway', new THREE.Float32BufferAttribute(wireSway, 4));
  const thread = new THREE.LineSegments(string, swayed(new THREE.LineBasicMaterial({color: 0x15101c}), stage.sky));
  mesh.frustumCulled = thread.frustumCulled = false;
  stage.root.add(mesh, thread);
  stage.tick(() => paper.color.setScalar(1 - 0.3 * stage.sky.lit));
}

/** what the first stop sees: the flag on a terrace beside him, tricolour paper down the fronts, the day's name */
function firstStop(stage: Stage, slot: number, id: 'republic' | 'independence') {
  const lines = [id === 'republic' ? '26 JANUARY' : '15 AUGUST'],
    words = id === 'republic' ? republicWords : independenceWords;
  headline(stage, slot, lines, {bg: WHITE, fg: NAVY, trim: GREEN, words}, false);
  /* a public roof: a terrace out from the front, the mast at its outer corner */
  const z = -44 - slot * 24,
    y = 12.5;
  balcony(stage, z, y, 7);
  mast(stage, 'city', v(AVE - 2, y, z + 0.5), 10.5, 4.2, 0);
  const wall = makeWalls(stage),
    strings: [THREE.Vector3[], number][] = [];
  for (const [from, long, high] of [
    [-38, 14, 31],
    [-54, 12, 28],
    [-84, 18, 19],
    [-102, 20, 15],
  ])
    if (wall(1, high, from)) strings.push([[v(AVE - 0.3, high, from), v(AVE - 0.3, high - 1, from - long)], 2]);
  bunting(stage, strings, [SAFFRON, WHITE, GREEN], 1.9);
}

export const national: Dress = stage => {
  const asked = new URLSearchParams(query()).get('festival'),
    month = kozhikodeToday().date.slice(5, 7);
  const slot = claim(stage);
  firstStop(stage, slot, asked?.includes('republic') || (!asked && month === '01') ? 'republic' : 'independence');
  /* on a phone the picture ends lower and the buttons have the top right corner: nearer the house, and shorter */
  const home = v(NARROW ? 0.2 : 1.15, -0.5, NARROW ? -2.6 : -5.4).applyMatrix4(stage.stopFrame(CONTACT)),
    azimuth = (stage.engine.places[CONTACT].azimuth * Math.PI) / 180;
  mast(stage, CONTACT, home, NARROW ? 3.6 : 5.9, NARROW ? 1.35 : 2.4, azimuth);
  /* a public roof by the avenue, seen from the middle of the trip */
  mast(stage, 'city', v(-22, 27.5, -207), 13.5, 3.1, 0);

  const at = (stop: number, x: number, y: number, z: number) => v(x, y, z).applyMatrix4(stage.stopFrame(stop));
  /* high behind the task board, on two bamboo poles */
  const team = teamLine(stage);
  team.feet.forEach((foot, i) => stage.add(UNITIDE, rod(foot, team.tops[i], 0.08, 0xb08a4a)));
  /* every string in one go, so all of them are one drawing call */
  bunting(stage, [
    /* the tank is the first dressing's when two share the day */
    ...(slot ? [] : ([[tankRim(stage, -0.16, 1.66, 6), 0.08]] as [THREE.Vector3[], number][])),
    ...STREET_LINES.map((line, i): [THREE.Vector3[], number] => [streetLine(line, i), 0.9]),
    [homeWall(stage), 0.3],
    [[team.tops[0], team.at(-7.2, 5.5), team.tops[1]], 0.5],
    /* low along the jetty's side, so nothing hangs across the water */
    [[at(TRAVALET, -2.45, 0.8, -2.25), at(TRAVALET, -2.6, 0.8, 1.6)], 0.3],
  ]);
};

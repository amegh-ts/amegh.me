/* the harbour ferry in painted steel: plates and rust streaks, framed windows that light up after dark, real rails,
   and the haze that keeps her hull a dark shape. Same plan and same heights as the original */
import * as THREE from 'three/webgpu';
import {
  exp,
  float,
  length,
  cameraPosition,
  materialEmissive,
  mix,
  output,
  positionWorld,
  uniform,
  vec3,
  vec4,
} from 'three/tsl';
import {canvasTex} from '@/engine/lib/canvas';
import {makeRandom} from '@/engine/lib/random';
import {LONG, WIDE} from './hull.base';
import {live, look} from '@/engine/core/shared';
import {fused, rounded, SKY, worn, type Worn} from '@/engine/villains/kit';

export {LONG, WIDE, HULL, CABINS, hullLine} from './hull.base';
const HULL_HIGH = 1.1;

const SLATE = 0x10253c,
  BOOT = 0x7c2c22,
  WHITE = 0xd8d2c2,
  ROOF = 0x767d81,
  RUST = 0x6e3f28;

/* the air between takes only a part of her, so that she stays a dark shape in a bright morning or noon */
const haze = uniform(new THREE.Color()),
  thick = uniform(0);
live.before.add(() => {
  haze.value.copy(look.haze);
  const fog = live.scene?.fog as THREE.FogExp2 | null | undefined;
  thick.value = fog?.density ?? 0.0046;
});

const made = new Map<string, THREE.MeshStandardNodeMaterial>();
function steel(color: number, o: Worn = {}) {
  const key = `${color} ${o.side ?? 0}`;
  let m = made.get(key) as ReturnType<typeof worn> | undefined;
  if (!m) {
    /* streaks that run down from the seams */
    m = worn(color, {
      grain: [2.1, 0.3, 2.1],
      bump: 0.09,
      vary: 0.2,
      roughness: 0.44,
      metalness: 0.15,
      wear: color === WHITE ? 0.2 : 0.3,
      wearColor: color === BOOT ? 0x3b2014 : RUST,
      porous: 0.25,
      ...o,
    });
    made.set(key, m);
  }
  return m;
}

const plan = (s: number, inset: number, long = LONG) => {
  const w = WIDE - inset,
    shape = new THREE.Shape();
  shape.moveTo(0, -w);
  shape.lineTo(s * long * 0.6, -w);
  shape.bezierCurveTo(s * long * 0.8, -w, s * long * 0.93, -w * 0.45, s * (long - inset), 0);
  shape.bezierCurveTo(s * long * 0.93, w * 0.45, s * long * 0.8, w, s * long * 0.6, w);
  shape.lineTo(0, w);
  return shape;
};

function sheer(geo: THREE.BufferGeometry, y: number) {
  const p = geo.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const u = Math.min(1, Math.abs(p.getX(i)) / LONG),
      high = y + p.getY(i);
    p.setZ(i, p.getZ(i) * (1 - 0.6 * u ** 4 * (1 - Math.min(1, Math.max(0, high / HULL_HIGH)))));
    if (high > 0.5) p.setY(i, p.getY(i) + 0.5 * u ** 4);
  }
  geo.computeVertexNormals();
  return geo;
}

/** one half of a harbour ferry; the broken side is at x 0, the ship runs along `s` */
export function half(parent: THREE.Object3D, s: number) {
  const g = new THREE.Group(),
    rnd = makeRandom(s > 0 ? 91 : 73),
    /* everything that never moves against the rest, gathered by paint and joined at the end */
    parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  g.userData.mirrored = true;
  parent.add(g);
  const add = (mat: THREE.Material, geo: THREE.BufferGeometry) => {
    let list = parts.get(mat);
    if (!list) parts.set(mat, (list = []));
    list.push(geo);
  };
  const slab = (shape: THREE.Shape, y: number, h: number, c: THREE.Material, bent = false) => {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: h - 0.02,
      bevelEnabled: true,
      bevelSize: 0.01,
      bevelThickness: 0.01,
      bevelSegments: 1,
      curveSegments: 20,
    })
      .rotateX(-Math.PI / 2)
      .translate(0, 0.01, 0);
    add(c, (bent ? sheer(geo, y) : geo).translate(0, y, 0));
  };
  const box = (w: number, h: number, d: number, c: THREE.Material, x: number, y: number, z: number) =>
    add(c, rounded(w, h, d, Math.min(w, h, d) * 0.18, 1).translate(x, y, z));
  const cyl = (r0: number, r1: number, h: number, c: THREE.Material, x: number, y: number, z: number, n = 16) =>
    add(c, new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z));

  const white = steel(WHITE),
    roof = steel(ROOF, {roughness: 0.7}),
    boot = steel(BOOT),
    glassDark = steel(0x17262f, {roughness: 0.12, wear: 0, grain: [1, 1, 1], bump: 0.02, metalness: 0.4});
  const slate = steel(SLATE, {roughness: 0.38});
  slate.fog = false;
  const far = length(cameraPosition.sub(positionWorld)).mul(thick),
    amount = float(1)
      .sub(exp(far.mul(far).negate()))
      .mul(0.34);
  slate.outputNode = vec4(mix(output.rgb, vec3(haze as unknown as THREE.Node<'vec3'>), amount), output.a);

  slab(plan(s, 0.14), -0.8, 0.58, boot, true);
  slab(plan(s, 0.02), -0.22, 0.42, boot, true);
  slab(plan(s, 0), 0.2, 0.74, slate, true);
  slab(plan(s, -0.04), 0.94, 0.12, white, true);
  slab(plan(s, 0.04), 1.06, 0.04, roof, true);
  /* a rubbing strake, and the seams of the plating */
  slab(plan(s, -0.025), 0.56, 0.035, slate, true);

  /* windows: frames and mullions painted, the glass dark by day; some rooms are lit */
  const panes = (n: number, wide: number, tall: number) => {
    const lit = Array.from({length: n}, () => rnd() < 0.55),
      weep = Array.from({length: n}, () => (rnd() < 0.3 ? rnd(0.2, 0.7) : 0));
    const draw = (night: boolean) =>
      canvasTex(1024, 96, (c, w, h) => {
        c.clearRect(0, 0, w, h);
        if (night) {
          c.fillStyle = '#000000';
          c.fillRect(0, 0, w, h);
        }
        const step = w / n;
        for (let i = 0; i < n; i++) {
          const x = i * step + (step * (1 - wide)) / 2,
            y = (h * (1 - tall)) / 2,
            ww = step * wide,
            hh = h * tall;
          if (night) {
            if (!lit[i]) continue;
            const room = c.createLinearGradient(0, y, 0, y + hh);
            room.addColorStop(0, '#ffd590');
            room.addColorStop(1, '#a8561c');
            c.fillStyle = room;
            c.fillRect(x, y, ww, hh);
            c.fillStyle = '#3a1c08';
            c.fillRect(x + ww / 2 - 1.5, y, 3, hh);
            continue;
          }
          c.fillStyle = '#8b9296';
          c.fillRect(x - 3, y - 3, ww + 6, hh + 6);
          const glass = c.createLinearGradient(x, y, x + ww * 0.6, y + hh);
          glass.addColorStop(0, '#5f7f92');
          glass.addColorStop(0.45, '#1d303c');
          glass.addColorStop(1, '#0f1c26');
          c.fillStyle = glass;
          c.fillRect(x, y, ww, hh);
          c.fillStyle = '#d8d2c2';
          c.fillRect(x + ww / 2 - 1.5, y, 3, hh);
          if (weep[i]) {
            const run = c.createLinearGradient(0, y + hh, 0, h);
            run.addColorStop(0, 'rgba(116,62,30,.85)');
            run.addColorStop(1, 'rgba(116,62,30,0)');
            c.fillStyle = run;
            c.fillRect(x + ww * weep[i]!, y + hh + 2, 3, h - y - hh - 2);
          }
        }
      });
    return [draw(false), draw(true)] as const;
  };
  const shining = vec3(materialEmissive as unknown as THREE.Node<'vec3'>).mul(SKY.night.mul(3.2).add(0.06));
  const glazed = (day: THREE.Texture, night: THREE.Texture) => {
    const m = new THREE.MeshStandardNodeMaterial({
      map: day,
      transparent: true,
      alphaTest: 0.05,
      roughness: 0.16,
      metalness: 0.2,
    });
    /* on the material and not in the nodes: they are the same for every sign, and so is the program */
    m.emissive.set(0xffffff);
    m.emissiveMap = night;
    m.emissiveNode = shining;
    return m;
  };
  const sides = (mat: THREE.Material, long: number, h: number, x: number, y: number, z: number) => {
    for (const side of [-1, 1]) {
      const geo = new THREE.PlaneGeometry(long, h);
      if (side < 0) geo.rotateY(Math.PI);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, side * (z + 0.016));
      g.add(m);
    }
  };
  /* portholes, their brass rims and the rust below them */
  const holes = (night: boolean) => {
    const own = makeRandom(s > 0 ? 17 : 29);
    return canvasTex(1024, 96, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      if (night) {
        c.fillStyle = '#000';
        c.fillRect(0, 0, w, h);
      }
      for (let i = 0; i < 12; i++) {
        const x = (i + 0.5) * (w / 12),
          on = own() < 0.45,
          run = own() < 0.6,
          at = own(-6, 6),
          down = own(20, 52);
        if (night) {
          if (!on) continue;
          c.fillStyle = '#ffc070';
          c.beginPath();
          c.arc(x, h * 0.34, 7, 0, 7);
          c.fill();
          continue;
        }
        c.fillStyle = '#a89468';
        c.beginPath();
        c.arc(x, h * 0.34, 11, 0, 7);
        c.fill();
        c.fillStyle = '#10222d';
        c.beginPath();
        c.arc(x, h * 0.34, 7.5, 0, 7);
        c.fill();
        if (run) {
          const g2 = c.createLinearGradient(0, h * 0.44, 0, h * 0.44 + down);
          g2.addColorStop(0, 'rgba(142,76,40,.85)');
          g2.addColorStop(1, 'rgba(142,76,40,0)');
          c.fillStyle = g2;
          c.fillRect(x - 3 + at, h * 0.44, 4, down);
        }
      }
      if (!night) {
        c.fillStyle = 'rgba(8,18,28,.5)';
        for (let i = 1; i < 14; i++) c.fillRect(i * (w / 14), 0, 1.5, h);
      }
    });
  };
  sides(glazed(holes(false), holes(true)), LONG * 0.6, 0.74, s * LONG * 0.3, 0.57, WIDE);
  const cabin = (y: number, h: number, long: number, inset: number, n: number) => {
    slab(plan(s, inset, long), y, h, white);
    sides(glazed(...panes(n, 0.56, 0.48)), long * 0.6, h, s * long * 0.3, y + h / 2, WIDE - inset);
  };
  cabin(1.1, 1.15, 6.6, 0.22, 13);
  slab(plan(s, 0.04, 6.9), 2.25, 0.08, roof);
  cabin(2.33, 1.05, 5.0, 0.36, 10);
  slab(plan(s, 0.22, 5.4), 3.38, 0.07, roof);

  /* rails: stanchions, a top rail and a middle one */
  const rail = (y: number, long: number, inset: number, lift: boolean) => {
    const pts = plan(s, inset, long)
      .getSpacedPoints(48)
      .map(p => new THREE.Vector3(p.x, y + (lift ? 0.5 * Math.min(1, Math.abs(p.x) / LONG) ** 4 : 0), -p.y));
    for (const [k, r] of [
      [0.22, 0.01],
      [0.43, 0.018],
    ] as const)
      add(
        white,
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(
            pts.map(p => p.clone().setY(p.y + k)),
            false,
            'catmullrom',
            0,
          ),
          64,
          r,
          3,
        ),
      );
    for (const p of pts) cyl(0.012, 0.012, 0.43, white, p.x, p.y + 0.215, p.z, 4);
  };
  rail(1.1, 7.9, 0.04, true);
  rail(2.33, 6.8, 0.08, false);
  rail(3.45, 5.3, 0.24, false);

  if (s > 0) {
    box(1.5, 0.82, 1.5, white, 3.9, 3.86, 0);
    box(1.53, 0.3, 1.53, glassDark, 3.9, 3.98, 0);
    for (let i = -2; i <= 2; i++) box(0.04, 0.3, 1.55, white, 3.9 + i * 0.3, 3.98, 0);
    box(1.85, 0.09, 1.85, roof, 3.95, 4.32, 0);
    cyl(0.025, 0.04, 2.1, white, 3.5, 5.35, 0, 8);
    box(0.04, 0.04, 1.1, white, 3.5, 5.7, 0);
    box(0.5, 0.08, 0.12, white, 3.5, 6.1, 0);
    cyl(0.015, 0.02, 1.4, white, LONG - 0.7, 2.0, 0, 6);
  } else {
    add(boot, new THREE.CylinderGeometry(0.34, 0.4, 1.15, 28).scale(1, 1, 0.8).translate(-2.6, 4.0, 0));
    const soot = steel(0x1a1a20, {roughness: 0.7});
    add(soot, new THREE.CylinderGeometry(0.355, 0.355, 0.28, 28).scale(1, 1, 0.8).translate(-2.6, 4.72, 0));
    add(
      white,
      new THREE.TorusGeometry(0.375, 0.022, 6, 28)
        .rotateX(Math.PI / 2)
        .scale(1, 1, 0.8)
        .translate(-2.6, 4.2, 0),
    );
    cyl(0.015, 0.02, 1.5, white, -LONG + 0.6, 2.1, 0, 6);
  }
  const ring = steel(0xb83c24, {roughness: 0.6}),
    skiff = steel(0xb75a22);
  for (const side of [-1, 1]) {
    for (const x of [1.3, 4.6])
      add(ring, new THREE.TorusGeometry(0.15, 0.045, 10, 22).translate(s * x, 1.45, side * (WIDE + 0.01)));
    add(
      skiff,
      new THREE.CapsuleGeometry(0.2, 1.1, 6, 16)
        .rotateZ(Math.PI / 2)
        .scale(1, 0.75, 1)
        .translate(s * 1.5, 3.72, side * 0.72),
    );
    for (const x of [0.9, 2.1]) box(0.05, 0.45, 0.05, white, s * x, 3.62, side * 0.72);
  }

  /* the break: dark rooms between the decks, torn plates */
  const hole = steel(0x140e11, {roughness: 0.9, wear: 0, side: THREE.DoubleSide});
  for (const [y, h, w] of [
    [0.1, 0.9, 2.3],
    [1.14, 1.05, 2.0],
    [2.36, 0.98, 1.7],
  ] as const)
    add(hole, new THREE.PlaneGeometry(w, h).rotateY(Math.PI / 2).translate(s * -0.012, y + h / 2, 0));
  for (let i = 0; i < 26; i++) {
    const y = rnd(0, 3.4),
      z = rnd(-1.15, 1.15) * (y > 2.3 ? 0.75 : 1),
      plate = new THREE.BufferGeometry(),
      a = rnd(0.1, 0.34);
    plate.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [0, -a * 0.6, -a * 0.5, 0, a * 0.5, -a * 0.2, -s * rnd(0.15, 0.5), rnd(-0.1, 0.1), a * 0.3],
        3,
      ),
    );
    plate.computeVertexNormals();
    add(steel([SLATE, WHITE, RUST][i % 3]!, {side: THREE.DoubleSide}), plate.translate(0, y, z));
  }
  for (const [mat, list] of parts) {
    const whole = new THREE.Mesh(fused(list), mat);
    whole.castShadow = whole.receiveShadow = true;
    g.add(whole);
  }
  return g;
}

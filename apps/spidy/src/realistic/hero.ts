/* the site's own hero, unchanged in shape, dressed in physical materials */
import * as THREE from 'three/webgpu';
import {attribute, color, float, fwidth, mix, normalWorld, positionGeometry, sin, texture, uv, vec2} from 'three/tsl';
import {bumpNormal} from 'three/examples/jsm/generators/city/CityGeneratorUtils.js';
import {makeRunner} from '@/engine/hero/skeleton';
import {loadKit} from '@/engine/hero/suit';
import {mix as blend} from '@/engine/hero/poseBlend';
import {POSES, type Pose} from '@/engine/hero/poses';
import type {Holds} from '@/engine/core/types';
import {LIVE} from './world';
import {wetten} from './rain/wet';
import {NOISE} from './rain/noise';

type F = THREE.Node<'float'>;

/** the outline of one lens of his mask, as suit.ts draws it */
function lens() {
  const a = [0.0225, 1.69],
    b = [0.0715, 1.7435],
    out: [number, number][] = [];
  const curve = (from: number[], by: number[], to: number[]) => {
    for (let i = 0; i < 8; i++) {
      const t = i / 8,
        q = (k: number) => (1 - t) ** 2 * from[k] + 2 * t * (1 - t) * by[k] + t * t * to[k];
      out.push([q(0), q(1)]);
    }
  };
  curve(a, [0.057, 1.6945], b);
  curve(b, [0.045, 1.7195], a);
  return out;
}

/* that signed distance, worked out once for the patch of face round one eye: in the shader the outline's sixteen
   sides would be written out twice */
const FROM = [0, 1.64],
  SPAN = [0.1, 0.14],
  REACH = 0.02;
let field: THREE.DataTexture | null = null;
function eyeField() {
  const size = 256,
    rim = lens(),
    data = new Uint8Array(size * size);
  for (let iy = 0; iy < size; iy++)
    for (let ix = 0; ix < size; ix++) {
      const px = FROM[0] + ((ix + 0.5) / size) * SPAN[0],
        py = FROM[1] + ((iy + 0.5) / size) * SPAN[1];
      let d = Infinity,
        inside = false;
      rim.forEach(([x, y], i) => {
        const [bx, by] = rim[(i + rim.length - 1) % rim.length],
          ex = bx - x,
          ey = by - y,
          t = Math.max(0, Math.min(1, ((px - x) * ex + (py - y) * ey) / (ex * ex + ey * ey)));
        d = Math.min(d, Math.hypot(px - x - ex * t, py - y - ey * t));
        if (y > py !== by > py && px < ((py - y) * ex) / ey + x) inside = !inside;
      });
      const signed = (inside ? -d : d) - 0.0012;
      data[iy * size + ix] = Math.max(0, Math.min(255, Math.round((signed / REACH + 0.5) * 255)));
    }
  const t = new THREE.DataTexture(data, size, size, THREE.RedFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
const eye = (p: THREE.Node<'vec2'>): F => {
  field ??= eyeField();
  return texture(field, p.sub(vec2(FROM[0], FROM[1])).div(vec2(SPAN[0], SPAN[1])))
    .level(float(0))
    .r.sub(0.5)
    .mul(REACH);
};

/** a woven surface: fine threads, fading out before they get smaller than a pixel */
function weave(scale: number, height: number) {
  const p = positionGeometry.mul(scale),
    far = fwidth(positionGeometry.x.add(positionGeometry.y)).mul(scale).smoothstep(0.6, 2.2).oneMinus();
  return bumpNormal(sin(p.x.add(p.z)).mul(sin(p.y)).mul(height).mul(far));
}

export const loadHero = () => loadKit(matchMedia('(max-width:820px),(pointer:coarse)').matches);

export function makeHero(kit: Awaited<ReturnType<typeof loadHero>>) {
  for (const t of [kit.skin, kit.cloth, kit.mask]) t.colorSpace = THREE.SRGBColorSpace;
  const runner = makeRunner(kit as Parameters<typeof makeRunner>[0]);

  /* cloth takes less light where it folds under, and its dye is never flat */
  const dye = (scale: number, part: 'r' | 'g') => {
    const at = vec2(positionGeometry.x.add(positionGeometry.z.mul(0.7)), positionGeometry.y.add(positionGeometry.z));
    return texture(NOISE, at.mul(scale))[part];
  };
  const worn = () =>
    normalWorld.y
      .smoothstep(-0.8, 0.5)
      .mul(0.34)
      .add(0.66)
      .mul(dye(0.6, 'r').mul(0.3).add(0.85))
      .mul(dye(3.4, 'g').mul(0.24).add(0.88));
  const fabric = (map: THREE.Texture, side: THREE.Side = THREE.FrontSide) => {
    const m = new THREE.MeshPhysicalNodeMaterial({side});
    m.colorNode = texture(map).rgb.pow(1.18).mul(worn());
    /* dry it is a matt weave with a soft edge of light; rain makes it dark and glossy */
    m.roughness = 0.8;
    m.sheen = 0.55;
    m.sheenRoughness = 0.55;
    m.sheenColor = new THREE.Color(0x8a3c3a);
    m.specularIntensity = 0.28;
    m.normalNode = weave(720, 0.0014);
    return m;
  };

  const mood = {value: 0},
    moodNode = THREE.TSL.uniform(0);
  const mask = fabric(kit.mask as unknown as THREE.Texture);
  {
    const face = attribute<'vec3'>('face', 'vec3'),
      q = vec2(face.x.abs(), face.y),
      c = vec2(0.043, 1.7105),
      a = vec2(0.72, 0.69).normalize(),
      b = vec2(a.y.negate(), a.x),
      d = q.sub(c),
      k = moodNode.lessThan(0).select(moodNode.mul(0.5).add(1), moodNode.mul(0.2).add(1)),
      open = c.add(a.mul(d.dot(a))).add(b.mul(d.dot(b).div(k))),
      o = eye(q),
      e = eye(open),
      w = fwidth(o).max(0.0002),
      on = face.z.greaterThan(0.5).and(face.y.greaterThan(1.64)).and(face.y.lessThan(1.78)).select(1, 0),
      black = color(new THREE.Color().setRGB(0.045, 0.035, 0.055, THREE.SRGBColorSpace)),
      white = color(0xdfe4ea),
      ring = o.sub(0.0022).smoothstep(w.negate(), w).oneMinus().mul(on),
      glass = e.smoothstep(w.negate(), w).oneMinus().mul(on);
    mask.colorNode = mix(
      mix(
        texture(kit.mask as unknown as THREE.Texture)
          .rgb.pow(1.18)
          .mul(worn()),
        black,
        ring,
      ),
      white,
      glass,
    );
    mask.roughnessNode = mix(float(0.78), float(0.14), glass);
    /* the lenses catch a little light of their own after dark */
    mask.emissiveNode = white.mul(glass).mul(LIVE.dark).mul(0.12);
  }

  const gold = new THREE.MeshPhysicalNodeMaterial({color: 0xe0a640, metalness: 1, roughness: 0.28});
  const hair = new THREE.MeshPhysicalNodeMaterial({color: 0x120d10, roughness: 0.55, side: THREE.DoubleSide});

  const mats: Record<string, THREE.MeshPhysicalNodeMaterial> = {
    mask,
    body: fabric(kit.skin as unknown as THREE.Texture),
    cloth: fabric(kit.cloth as unknown as THREE.Texture, THREE.DoubleSide),
    gold,
    hair,
  };
  for (const m of Object.values(mats)) if (m !== gold) wetten(m, {porosity: 0.6});

  /* suit.ts adds each part followed by its ink outline, in the order of the parts */
  const skinned = runner.body.children.filter(o => (o as THREE.Object3D & {isSkinnedMesh?: boolean}).isSkinnedMesh),
    names = Object.keys(kit.parts);
  skinned.forEach((o, i) => {
    if (i % 2) return runner.body.remove(o);
    const mesh = o as unknown as THREE.SkinnedMesh;
    mesh.material = mats[names[i / 2]];
    mesh.castShadow = mesh.receiveShadow = true;
    /* or the rain's map keeps a dry patch of his shape */
    mesh.userData.noRainMap = true;
  });

  const out = {} as Pose,
    holds = {L: {w: 0, dir: new THREE.Vector3()}, R: {w: 0, dir: new THREE.Vector3()}} as unknown as Holds,
    look = {x: 0, y: 0};
  const ends = ['handL', 'handR', 'footL', 'footR', 'buttL'].map(n => runner.bones[n]),
    drips = ends.map(() => new THREE.Vector3());

  /* a small dark patch where each hand and foot presses the ledge */
  const touch = ['handL', 'handR', 'footL', 'footR'].map((n, i) => {
    const m = new THREE.MeshBasicNodeMaterial({transparent: true, depthWrite: false, color: 0x000000});
    m.opacityNode = uv().sub(0.5).length().mul(2).smoothstep(0.15, 1).oneMinus().mul(0.6);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m);
    mesh.scale.setScalar(i < 2 ? 0.55 : 0.7);
    mesh.userData.noRainMap = true;
    return {bone: runner.bones[n], mesh, hand: i < 2};
  });
  const where = new THREE.Vector3();

  return {
    root: runner.root as unknown as THREE.Group,
    touch: touch.map(t => t.mesh),
    /** keeps the patches under him, on a ledge whose top is at `top` */
    press(top: number) {
      for (const {bone, mesh, hand} of touch) {
        bone.getWorldPosition(where as never);
        mesh.position.set(where.x, top + 0.012, where.z + (hand ? 0.08 : 0.12));
        mesh.visible = where.y - top < (hand ? 0.55 : 0.4);
      }
    },
    /** the low wet points on him, for a few drips */
    drips: () => drips.map((v, i) => ends[i].getWorldPosition(v as never) as unknown as THREE.Vector3),
    /** the stop's ledge pose, breathing, with a slow shift of weight */
    pose(t: number, dt: number, calm: boolean) {
      const shift = calm ? 0 : Math.max(0, Math.sin(t * 0.17)) ** 3 * 0.45;
      blend(POSES.ledge, POSES.ledgeB, shift, out);
      /* here both hands rest on the stone: the near one does not hover by the knee */
      out.lh = [out.lh[0], 0.12, out.lh[2] - 0.06];
      if (!calm) out.hd = [out.hd[0] + Math.sin(t * 0.31) * 3, out.hd[1] + Math.sin(t * 0.23) * 14, out.hd[2]];
      mood.value = !calm && t % 4.7 < 0.11 ? -0.75 : 0;
      moodNode.value = mood.value;
      runner.pose(out, t, look, holds, calm ? 0 : 1, dt);
    },
  };
}

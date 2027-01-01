/* the ledger as in the original: it sways, fills and hauls itself up the same; it is now cloth, steel and lamps */
import * as THREE from 'three/webgpu';
import {
  abs,
  float,
  length,
  materialColor,
  normalView,
  positionLocal,
  positionViewDirection,
  texture,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import {NOISE} from '@/engine/core/shared';
import type {SceneFrame} from '@/engine/core/types';
import {canvasTex} from '@/engine/lib/canvas';
import {V} from '@/engine/lib/math';
import {NARROW, label} from '@/engine/lib/props';
import {makeRandom, rnd} from '@/engine/lib/random';
import {mesh} from '@/engine/lib/shapes';
import {hung, windIn} from '@/engine/sky/wind';
import {fused, put, rope, rounded, sparkLight, worn} from '@/engine/villains/kit';

/* messages drop into the ledger and become rows, clear of the hero */
export type Ledger = ReturnType<typeof ledger>;
export function ledger(g: THREE.Group) {
  const wall = new THREE.Group();
  /* an upright phone sees far less to his left: smaller and nearer to him, so the whole board is in, and lower, so
     that whoever stands on it is under the menu */
  wall.position.set(NARROW ? -1.75 : -3.9, NARROW ? 0.55 : 1.45, -4.4);
  wall.rotation.y = 0.24;
  wall.scale.setScalar(NARROW ? 0.64 : 0.84);
  wall.name = 'ledgerWall';
  g.add(wall);
  /* nothing joins it to him or to his thread, so only the wind moves it: a small swing on its two long cables */
  const home = wall.position.clone(),
    /** from the middle of the board up to where the cables are tied */ drop = 42.4 * wall.scale.x,
    tied = V(),
    sway = (time: number, calm: boolean) => {
      const wind = windIn(g.rotation.y + wall.rotation.y);
      wall.rotation.x = calm ? 0 : -hung(drop, time, 1.7, wind.z, 0.004, 0.003);
      wall.rotation.z = calm ? 0 : hung(drop, time, 0, wind.x, 0.004, 0.003);
      /* turned about the ties at the top, not about its own middle */
      tied.set(0, drop, 0).applyQuaternion(wall.quaternion).negate();
      wall.position.copy(home).add(tied);
      wall.position.y += drop;
    };
  const inks = new Map<number, THREE.MeshStandardNodeMaterial>();
  /* ink on cloth is never even: it takes better on the high threads, and gathers at its rim. The same nodes for every
     colour, so that it is one program */
  const spot = positionLocal.xy,
    grain = texture(NOISE, spot.mul(2.3)).g.sub(0.5),
    patch = texture(NOISE, spot.mul(0.55).add(0.37)).a.sub(0.5),
    tone = vec3(materialColor as unknown as THREE.Node<'vec3'>).mul(grain.mul(0.9).add(patch.mul(0.5)).add(1)),
    dull = grain.add(0.55),
    glow = tone.mul(sparkLight().add(0.12));
  /* printing ink: lit as the cloth is, with enough of itself to be read after dark */
  function ink(c: number) {
    let m = inks.get(c);
    if (!m) {
      m = new THREE.MeshStandardNodeMaterial({color: c, roughness: 0.55});
      m.colorNode = tone;
      m.roughnessNode = dull;
      m.emissiveNode = glow;
      inks.set(c, m);
    }
    return m;
  }
  /* a printed banner laced into a steel frame, hung on two braided cables */
  const iron = worn(0x3a3c46, {
      grain: [6, 6, 6],
      bump: 0.3,
      roughness: 0.45,
      metalness: 0.85,
      wear: 0.4,
      wearColor: 0x4c2a18,
    }),
    cord = worn(0x2a2830, {grain: [8, 8, 8], roughness: 0.5, metalness: 0.7}),
    brass = worn(0xb8a070, {grain: [8, 8, 8], roughness: 0.32, metalness: 0.9});
  put(rounded(4.62, 5.02, 0.14, 0.03), iron, wall, 0, 0, -0.18);
  const frame: THREE.BufferGeometry[] = [],
    eyes: THREE.BufferGeometry[] = [],
    lacing: THREE.BufferGeometry[] = [];
  for (const y of [-2.52, 2.52]) frame.push(rounded(4.74, 0.11, 0.2, 0.03).translate(0, y, -0.13));
  for (const x of [-2.32, 2.32]) frame.push(rounded(0.11, 5.14, 0.2, 0.03).translate(x, 0, -0.13));
  for (const x of [-2.32, 2.32])
    for (const y of [-2.52, 2.52])
      frame.push(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 6).rotateX(Math.PI / 2).translate(x, y, -0.01));
  const tie = (x: number, y: number, ox: number, oy: number) => {
    eyes.push(new THREE.TorusGeometry(0.036, 0.012, 6, 14).translate(x, y, -0.036));
    lacing.push(new THREE.TubeGeometry(new THREE.LineCurve3(V(x, y, -0.036), V(x + ox, y + oy, -0.05)), 1, 0.009, 5));
  };
  for (let x = -2.05; x <= 2.06; x += 0.41) {
    tie(x, -2.36, 0, -0.13);
    tie(x, 2.39, 0, 0.11);
  }
  for (let y = -1.96; y <= 2; y += 0.49) {
    tie(-2.17, y, -0.12, 0);
    tie(2.17, y, 0.12, 0);
  }
  put(fused(frame), iron, wall);
  put(fused(eyes), brass, wall).castShadow = false;
  put(fused(lacing), cord, wall).castShadow = false;

  /* the cloth hangs a little slack between its ties */
  const sheet = (w: number, h: number, y: number, z: number) => {
    const geo = new THREE.PlaneGeometry(w, h, 48, Math.max(4, Math.round(h * 11))),
      p = geo.attributes.position!;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / w + 0.5,
        v = p.getY(i) / h + 0.5,
        held = Math.min(1, Math.min(u, 1 - u, v, 1 - v) * 9);
      p.setZ(i, z + held * (0.011 * Math.sin(u * 19 + v * 4) + 0.008 * Math.sin(v * 13 - u * 7)));
    }
    geo.computeVertexNormals();
    return geo.translate(0, y, 0);
  };
  const stain = makeRandom(41),
    cloth = (base: string, weave: string) =>
      canvasTex(512, 512, (c, w, h) => {
        c.fillStyle = base;
        c.fillRect(0, 0, w, h);
        c.fillStyle = weave;
        for (let i = 0; i < w; i += 3) {
          c.globalAlpha = stain(0.05, 0.3);
          c.fillRect(i, 0, 1, h);
          c.globalAlpha = stain(0.05, 0.3);
          c.fillRect(0, i, w, 1);
        }
        /* creases from having been folded, and grime toward the hems */
        c.globalAlpha = 0.14;
        for (const at of [0.34, 0.67]) {
          c.fillRect(at * w, 0, 2, h);
          c.fillRect(0, at * h, w, 2);
        }
        for (let i = 0; i < 90; i++) {
          const x = stain() < 0.5 ? stain(0, 40) + (stain() < 0.5 ? 0 : w - 40) : stain(w),
            y = stain(h),
            r = stain(6, 34),
            g = c.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, 'rgba(90,70,48,.5)');
          g.addColorStop(1, 'rgba(90,70,48,0)');
          c.globalAlpha = stain(0.05, 0.2);
          c.fillStyle = g;
          c.fillRect(x - r, y - r, r * 2, r * 2);
        }
        c.globalAlpha = 1;
      });
  const banner = (color: number, map: THREE.Texture) => {
    const m = worn(color, {
      map,
      grain: [10, 10, 10],
      bump: 0.35,
      vary: 0.1,
      patchy: 0.14,
      roughness: 0.78,
      porous: 0.45,
    });
    m.emissiveNode = vec3(materialColor as unknown as THREE.Node<'vec3'>).mul(sparkLight().add(0.07));
    return m;
  };
  put(sheet(4.5, 4.9, 0, -0.038), banner(0xe6dac0, cloth('#ffffff', '#8a7a60')), wall).castShadow = false;
  put(sheet(4.5, 0.68, 2.12, -0.014), banner(0xc8202c, cloth('#ffffff', '#701018')), wall).castShadow = false;
  for (const x of [-2, 2]) {
    put(rope(new THREE.LineCurve3(V(x, 2.45, -0.14), V(x, 42.4, -0.14)), 0.055, 1.5, 260), cord, wall);
    /* shackle and clamp */
    put(new THREE.TorusGeometry(0.085, 0.024, 8, 20), brass, wall, x, 2.62, -0.14);
    put(rounded(0.13, 0.17, 0.13, 0.03), iron, wall, x, 2.78, -0.14);
  }
  const head = label('THE LEDGER', 2.6, '#1b1820', '#fff5e1');
  head.position.set(0, 2.15, 0.04);
  wall.add(head);
  /* a sheet of clear acrylic stands off the print on four studs: nearly nothing from the front, a gleam where the
     sky lies across it, and light let into its edge */
  const acrylic = new THREE.MeshStandardNodeMaterial({
    color: 0xbfd4e0,
    roughness: 0.06,
    metalness: 0,
    transparent: true,
    depthWrite: false,
  });
  const slant = uv().x.mul(0.8).add(uv().y),
    band = slant.sub(1.15).mul(7).pow(2).negate().exp().add(slant.sub(0.82).mul(16).pow(2).negate().exp().mul(0.6)),
    grazing = float(1).sub(abs(normalView.dot(positionViewDirection))),
    rim = uv().sub(0.5).abs().mul(2),
    nearEdge = rim.x.pow(60).add(rim.y.pow(60)).clamp(0, 1);
  acrylic.opacityNode = band.mul(0.07).add(grazing.pow(3).mul(0.25)).add(nearEdge.mul(0.5)).add(0.015);
  acrylic.emissiveNode = vec3(0.25, 0.6, 0.75).mul(nearEdge.mul(0.6));
  put(new THREE.PlaneGeometry(4.46, 4.2), acrylic, wall, 0, -0.33, 0.115).castShadow = false;
  const studs: THREE.BufferGeometry[] = [];
  for (const x of [-2.12, 2.12])
    for (const y of [-2.3, 1.66])
      studs.push(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 16).rotateX(Math.PI / 2).translate(x, y, 0.05));
  put(fused(studs), brass, wall);
  const cols = [0xc8202c, 0x1b1820, 0xff5c52, 0x8a8088];
  const slot = (i: number) => V(0, 1.4 - i * 0.55, 0.06);
  for (let i = 0; i < 7; i++) {
    const p = slot(i);
    mesh(new THREE.BoxGeometry(4.1, 0.018, 0.012), ink(0x9c8c70), 0, p.y - 0.27, -0.014, wall);
  }
  const casing = worn(0x23415a, {grain: [8, 8, 8], roughness: 0.32, metalness: 0.75}),
    lamp = new THREE.MeshStandardNodeMaterial({color: 0x9adcf2, roughness: 0.14, metalness: 0});
  /* tubes behind the face: brightest in the middle. The glass over it is grained, and throws the sky back */
  lamp.colorNode = vec3(materialColor as unknown as THREE.Node<'vec3'>).mul(
    texture(NOISE, positionLocal.xy.mul(3.1)).g.mul(0.3).add(0.8),
  );
  lamp.emissiveNode = vec3(0.14, 0.52, 0.72)
    .mul(texture(NOISE, positionLocal.xy.mul(1.3)).a.mul(0.5).add(0.72))
    .add(vec3(0.5).mul(positionLocal.x.mul(0.8).add(positionLocal.y).sub(0.12).mul(11).pow(2).negate().exp()))
    .mul(
      length(positionLocal.xy.mul(vec2(1.05, 2)))
        .oneMinus()
        .clamp(0, 1)
        .mul(0.75)
        .add(0.3),
    );
  const bubble = (c: number) => {
    const s = new THREE.Shape(),
      w = 0.62,
      h = 0.36,
      r = 0.16;
    s.moveTo(-w + r, h);
    s.lineTo(w - r, h);
    s.quadraticCurveTo(w, h, w, h - r);
    s.lineTo(w, -h + r);
    s.quadraticCurveTo(w, -h, w - r, -h);
    s.lineTo(-w * 0.25, -h);
    s.lineTo(-w * 0.62, -h - 0.24);
    s.lineTo(-w * 0.55, -h);
    s.lineTo(-w + r, -h);
    s.quadraticCurveTo(-w, -h, -w, -h + r);
    s.lineTo(-w, h - r);
    s.quadraticCurveTo(-w, h, -w + r, h);
    /* a lit sign: a pressed steel case with a glowing front let into it */
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.1,
      bevelEnabled: true,
      bevelSize: 0.028,
      bevelThickness: 0.02,
      bevelSegments: 3,
      curveSegments: 10,
    });
    geo.translate(0, 0, -0.07);
    const m = put(geo, casing, g),
      face = new THREE.ShapeGeometry(s, 10).scale(0.95, 0.91, 1);
    put(face, lamp, m, 0, 0, 0.054).castShadow = false;
    for (let k = 0; k < 2; k++)
      mesh(
        new THREE.BoxGeometry(k ? 0.5 : 0.82, 0.085, 0.02),
        ink(k ? c : 0x1b1820),
        k ? -0.16 : 0,
        0.11 - k * 0.22,
        0.063,
        m,
      );
    return m;
  };
  /* print with a body to it: rounded at the ends where the ink has spread, and standing a little off the cloth */
  const dot = new THREE.CylinderGeometry(0.17, 0.178, 0.034, 32).rotateX(Math.PI / 2),
    bar = (w: number, h: number) => rounded(w, h, 0.034, h * 0.42);
  const row = (c: number) => {
    const r = new THREE.Group();
    put(dot, ink(c), r, -1.7, 0, -0.012).castShadow = true;
    put(bar(1.7, 0.11), ink(0x1b1820), r, -0.45, 0.08, -0.012);
    put(bar(1.1, 0.08), ink(0x9a8fb8), r, -0.75, -0.11, -0.012);
    put(bar(0.7, 0.2), ink(c), r, 1.45, 0, -0.012);
    wall.add(r);
    return r;
  };
  const items = Array.from({length: 7}, (_, i) => ({
    b: bubble(cols[i % 4]),
    r: row(cols[i % 4]),
    x: rnd(-1.3, 1.3),
    s: rnd(-0.2, 0.2),
  }));
  items.forEach(it => {
    g.remove(it.b);
    it.b.userData.airy = true;
    wall.add(it.b);
  });
  const off = V();
  let lift = 0,
    seen = 0;
  const update = ({time: t, calm, near, hero}: SceneFrame) => {
    sway(t, calm);
    /* on an upright phone the board would fill the picture behind him as he leaves: it is hauled up out of the way */
    if (NARROW) {
      g.worldToLocal(off.copy(hero.chest));
      /* not for the swing he comes to rest with on his thread: that carries him as far, but he is staying */
      const gone = near ? 0 : Math.min(1, Math.max(0, (Math.hypot(off.x, off.z) - 0.8) / 2.2)),
        dt = Math.min(0.1, Math.max(0, t - seen));
      seen = t;
      lift += (gone * gone * (3 - 2 * gone) - lift) * (calm ? 1 : 1 - Math.exp(-dt * 14));
      wall.position.y += 7 * lift;
    }
    items.forEach((it, i) => {
      const q = calm ? (i < 5 ? 0.9 : 0) : (t * 0.12 + i / 7) % 1,
        p = slot(i),
        done = q > 0.42;
      it.r.position.copy(p);
      it.r.visible = done && q < 0.985;
      it.b.visible = near && q < 0.45 && !calm;
      if (done) {
        const k = Math.min(1, (q - 0.42) * 16);
        it.r.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.12);
      }
      const k = Math.min(1, q / 0.42),
        e = k * k * (3 - 2 * k),
        out = Math.max(0, (q - 0.42) / 0.03);
      /* down past the side of the board, then in under the title */
      {
        const z = 1 - e;
        it.b.position.set(
          (NARROW ? -1 : 1) * (z * z * (3 + it.x * 0.3) + 2 * z * e * 3.1) - 0.2 * e * e,
          z * z * 8 + 2 * z * e * (p.y + 0.2) + p.y * e * e,
          0.55 - 0.2 * e,
        );
      }
      it.b.rotation.set(0, 0, it.s * (1 - e) + Math.sin(t * 2.4 + i) * 0.06 * (1 - e));
      it.b.scale.setScalar(Math.max(0.001, (0.95 - 0.3 * e) * (1 - out)));
    });
  };
  /** `carried`: the message on its way right now, 0 to 1, if there is one, and where it is on the board */
  const carried = (t: number, out: THREE.Vector3) => {
    for (const [i, it] of items.entries()) {
      const q = (t * 0.12 + i / 7) % 1;
      if (q > 0.24 && q < 0.4) {
        out.copy(it.b.position);
        return (q - 0.24) / 0.16;
      }
    }
    return null;
  };
  return {wall, update, carried};
}

import * as THREE from 'three';
import {canvasTex} from '@/engine/lib/canvas';
import {NARROW} from '@/engine/lib/props';
import {makeRandom} from '@/engine/lib/random';
import {WATER} from '@/engine/sky/water';
import {fused, put, rope, rounded, tinted, worn} from '@/engine/villains/kit';

/* salt-bleached planks, no two alike */
const WOODS = [0x9a7b60, 0x87674d, 0xa68a6c, 0x7d604a, 0x948069, 0x8d6c4e];
const WATERLINE = -0.4;

/** an old wooden jetty: weathered boards on piles, rope, a traveller's bags */
/** the water runs shallow round the jetty, from the first picture on: the bay is in view long before the jetty is put up,
    and a bank rising out of it would be seen */
export function shallows([x, , z]: readonly number[], azimuth: number) {
  const a = THREE.MathUtils.degToRad(azimuth);
  WATER.uShoal.value.set(x! + 2 * Math.sin(a), z! + 2 * Math.cos(a), 3, 0);
}

export function dock(g: THREE.Group, py: number) {
  const jetty = new THREE.Group();
  jetty.userData.mirrored = true;
  g.add(jetty);
  const rnd = makeRandom(31);

  /* grain along the board, worn pale in patches */
  const plank = worn(0xffffff, {
      vertexColors: true,
      grain: [0.34, 3.4, 3.4],
      bump: 0.5,
      vary: 0.5,
      roughness: 0.82,
      wear: 0.34,
      wearColor: 0x4a3b30,
      porous: 0.9,
    }),
    timber = worn(0x6b4c36, {
      grain: [3.2, 0.5, 3.2],
      bump: 0.6,
      vary: 0.45,
      roughness: 0.86,
      porous: 0.9,
      wear: 0.3,
      wearColor: 0x2e241c,
      tide: WATERLINE,
    }),
    cord = worn(0xb29b74, {
      grain: [6, 6, 6],
      bump: 0.3,
      vary: 0.35,
      roughness: 0.95,
      wear: 0.3,
      wearColor: 0x6e5c42,
      porous: 0.9,
    }),
    iron = worn(0x2c2724, {grain: [8, 8, 8], roughness: 0.55, metalness: 0.7, wear: 0.5, wearColor: 0x5c3018});

  const boards: THREE.BufferGeometry[] = [],
    nails: THREE.BufferGeometry[] = [];
  const lay = (x: number, z0: number, z1: number, wide: number) => {
    for (let z = z0; z < z1 - 0.1; z += 0.3) {
      const w = wide + rnd(-0.07, 0.11),
        cx = x + rnd(-0.03, 0.03),
        top = -rnd(0.012),
        turn = rnd(-0.008, 0.008),
        geo = tinted(rounded(w, 0.1, 0.262, 0.016), WOODS[Math.floor(rnd(WOODS.length))]!);
      boards.push(geo.rotateY(turn).translate(cx, top - 0.05, z + 0.15));
      for (const s of [-1, 1])
        for (const d of [-0.07, 0.07])
          nails.push(
            new THREE.CylinderGeometry(0.013, 0.013, 0.012, 7).translate(
              cx + s * (w / 2 - 0.11),
              top + 0.001,
              z + 0.15 + d,
            ),
          );
    }
  };
  lay(0, -2.4, 1.8, 5);
  lay(-1.5, 1.8, 10.8, 1.8);
  put(fused(boards), plank, jetty);
  put(fused(nails), iron, jetty).castShadow = false;

  const beams: THREE.BufferGeometry[] = [];
  for (const x of [-2.1, 0, 2.1]) beams.push(rounded(0.2, 0.26, 4.2, 0.03).translate(x, -0.24, -0.3));
  for (const x of [-2.1, -0.9]) beams.push(rounded(0.18, 0.24, 9, 0.03).translate(x, -0.23, 6.3));
  put(fused(beams), timber, jetty);

  /* the water knows where the four posts stand */
  g.updateMatrixWorld();
  const at = new THREE.Vector3();
  const posts: THREE.BufferGeometry[] = [],
    lashed: THREE.BufferGeometry[] = [];
  for (const [i, [x, z]] of (
    [
      [-2.45, -2.25],
      [2.45, -2.25],
      [2.45, 1.6],
      [-2.6, 1.6],
    ] as const
  ).entries()) {
    g.localToWorld(at.set(x, 0.72, z));
    WATER.uPosts.value[i]!.set(at.x, at.z, 0.2, at.y);
    const tall = py + 2 + 0.72,
      post = new THREE.CylinderGeometry(0.15, 0.19, tall, 18, 12, true),
      p = post.attributes.position!;
    /* a trunk, not a pipe: furrowed and a little crooked */
    for (let k = 0; k < p.count; k++) {
      const a = Math.atan2(p.getX(k), p.getZ(k)),
        f = 1 + 0.05 * Math.sin(a * 7 + p.getY(k) * 1.3 + i) + 0.03 * Math.sin(a * 13 - p.getY(k) * 4);
      p.setXYZ(k, p.getX(k) * f, p.getY(k), p.getZ(k) * f);
    }
    post.computeVertexNormals();
    post.rotateZ(Math.sin(x * 7 + z) * 0.02).translate(x, (0.72 - py - 2) / 2, z);
    posts.push(post);
    /* a weathered cap with its edge broken off */
    posts.push(new THREE.CylinderGeometry(0.135, 0.175, 0.07, 18).translate(x, 0.75, z));
    for (let k = 0; k < 4; k++) {
      const y = 0.34 + k * 0.056,
        turn = new THREE.CatmullRomCurve3(
          Array.from({length: 12}, (_, j) => {
            const a = (j / 12) * Math.PI * 2;
            return new THREE.Vector3(x + Math.sin(a) * 0.182, y + Math.sin(a + k) * 0.006, z + Math.cos(a) * 0.182);
          }),
          true,
        );
      lashed.push(rope(turn, 0.028, 9, 40));
    }
  }
  put(fused(posts), timber, jetty);
  /* slack rope between the piles on the far side and the right */
  const slack = (a: [number, number], b: [number, number]) => {
    const from = new THREE.Vector3(a[0], 0.44, a[1]),
      to = new THREE.Vector3(b[0], 0.44, b[1]),
      mid = from.clone().lerp(to, 0.5).setY(0.02);
    lashed.push(rope(new THREE.QuadraticBezierCurve3(from, mid, to), 0.034, 7, 110));
  };
  slack([2.45, -2.25], [2.45, 1.6]);
  slack([-2.45, -2.25], [-2.6, 1.6]);
  put(fused(lashed), cord, jetty).castShadow = false;

  /* finger post, painted by hand on driftwood */
  const post = new THREE.Group();
  post.position.set(NARROW ? 1.6 : -1.75, 0, -2);
  jetty.add(post);
  put(new THREE.CylinderGeometry(0.055, 0.075, 2.7, 12), timber, post, 0, 1.35, 0).rotation.z = 0.02;
  (
    [
      ['BEACH', 2.42, -1, 0.05],
      ['HILLS', 2.06, 1, -0.06],
      ['CITY', 1.72, -1, 0.03],
    ] as const
  ).forEach(([text, y, s, tilt], i) => {
    const w = 1.02,
      h = 0.27,
      wear = makeRandom(71 + i),
      tex = canvasTex(512, 138, (c, W, H) => {
        c.fillStyle = ['#c2a176', '#ac8660', '#c9ab80'][i]!;
        c.fillRect(0, 0, W, H);
        /* grain running the length of it, knots */
        for (let k = 0; k < 150; k++) {
          c.fillStyle = `rgba(74,45,24,${wear(0.06, 0.3)})`;
          c.fillRect(wear(-60, W), wear(H), wear(30, 260), wear(0.8, 2.4));
        }
        for (let k = 0; k < 4; k++) {
          c.fillStyle = 'rgba(70,40,22,.55)';
          c.beginPath();
          c.ellipse(wear(W), wear(H), wear(6, 13), wear(2.5, 5), 0, 0, 7);
          c.fill();
        }
        c.fillStyle = '#541a17';
        c.font = '700 96px "Barlow Condensed", sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(text, W / 2 - s * 16, H / 2 + 5);
        /* the paint has flaked, and the ends are silvered */
        for (let k = 0; k < 700; k++) {
          c.fillStyle = `rgba(196,170,132,${wear(0.25, 0.8)})`;
          c.fillRect(wear(W), wear(H), wear(1, 5), wear(1, 2.5));
        }
        const ends = c.createLinearGradient(0, 0, W, 0);
        ends.addColorStop(0, 'rgba(120,112,100,.6)');
        ends.addColorStop(0.18, 'rgba(120,112,100,0)');
        ends.addColorStop(0.82, 'rgba(120,112,100,0)');
        ends.addColorStop(1, 'rgba(120,112,100,.6)');
        c.fillStyle = ends;
        c.fillRect(0, 0, W, H);
        for (const nx of [W / 2 - 18, W / 2 + 18]) {
          c.fillStyle = '#2a1c14';
          c.beginPath();
          c.arc(nx - s * 190, H / 2, 6, 0, 7);
          c.fill();
        }
      }),
      shape = new THREE.Shape();
    shape.moveTo((-s * w) / 2, -h / 2);
    shape.lineTo((s * w) / 2, -h / 2);
    shape.lineTo(s * (w / 2 + 0.16), 0);
    shape.lineTo((s * w) / 2, h / 2);
    shape.lineTo((-s * w) / 2, h / 2);
    const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.034,
        bevelEnabled: true,
        bevelSize: 0.008,
        bevelThickness: 0.008,
        bevelSegments: 2,
      }),
      uv = geo.attributes.uv!,
      p = geo.attributes.position!;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, p.getX(k) / w + 0.5, p.getY(k) / h + 0.5);
    put(
      geo,
      worn(0xffffff, {map: tex, grain: [0.8, 6, 6], bump: 0.3, vary: 0.25, roughness: 0.85, porous: 0.8}),
      post,
      s * 0.34,
      y,
      0.05,
    ).rotation.z = tilt;
  });

  /* two leather cases and a rolled mat */
  const brass = worn(0xb08a46, {roughness: 0.34, metalness: 0.9, grain: [7, 7, 7], wear: 0.3, wearColor: 0x4a3418}),
    strap = worn(0x3d2415, {grain: [9, 9, 9], bump: 0.4, vary: 0.4, roughness: 0.55, wear: 0.25, wearColor: 0x8a6440});
  const bag = (w: number, h: number, d: number, c: number, x: number, y: number, z: number, r: number) => {
    const b = new THREE.Group();
    b.position.set(x, y, z);
    b.rotation.y = r;
    jetty.add(b);
    const hide = worn(c, {
      grain: [6.5, 6.5, 6.5],
      bump: 0.42,
      vary: 0.3,
      patchy: 0.3,
      roughness: 0.55,
      wear: 0.18,
      wearColor: 0x8a6444,
      wearRough: 0.75,
      porous: 0.4,
    });
    put(rounded(w, h, d, 0.055, 4), hide, b, 0, h / 2, 0);
    put(rounded(w + 0.014, 0.028, d + 0.014, 0.008), strap, b, 0, h * 0.62, 0);
    const straps: THREE.BufferGeometry[] = [],
      metal: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      straps.push(rounded(0.066, h + 0.016, d + 0.024, 0.02).translate(s * w * 0.27, h / 2, 0));
      metal.push(rounded(0.086, 0.064, 0.026, 0.008).translate(s * w * 0.27, h * 0.62, d / 2 + 0.018));
      metal.push(new THREE.TorusGeometry(0.02, 0.006, 6, 12).translate(s * w * 0.27, h * 0.62, d / 2 + 0.035));
      /* a metal shoe on every corner */
      for (const sy of [0, 1])
        for (const sz of [-1, 1])
          metal.push(
            rounded(0.085, 0.085, 0.085, 0.032).translate(
              s * (w / 2 - 0.035),
              sy ? h - 0.035 : 0.035,
              sz * (d / 2 - 0.035),
            ),
          );
    }
    put(fused(straps), strap, b);
    put(fused(metal), brass, b);
    put(new THREE.TorusGeometry(0.1, 0.022, 8, 24, Math.PI), strap, b, 0, h, 0);
  };
  /* back, clear of where he does his push-ups: his feet are behind and left of where he stands */
  const bz = -1.5;
  bag(1.02, 0.6, 0.36, 0x7a4426, -1.85, 0, bz, 0.28);
  bag(0.8, 0.46, 0.32, 0x8c241e, -1.8, 0.61, bz, 0.1);
  const mat = put(
    new THREE.CapsuleGeometry(0.11, 0.6, 6, 22).rotateZ(Math.PI / 2),
    worn(0x3d6a66, {grain: [14, 14, 14], bump: 0.55, vary: 0.45, roughness: 0.95, porous: 0.9}),
    jetty,
    -1.8,
    1.19,
    bz,
  );
  mat.rotation.y = 0.15;
  for (const s of [-0.18, 0.18])
    put(new THREE.TorusGeometry(0.113, 0.012, 6, 24).rotateY(Math.PI / 2), strap, mat, s, 0, 0);
}

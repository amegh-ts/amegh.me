import * as THREE from 'three';
import {PAL, flat} from '@/engine/lib/materials';
import {UP, V} from '@/engine/lib/math';
import {mesh} from '@/engine/lib/shapes';

/* web threads */
/* how much the lens magnifies, so far threads keep their drawn width in close-ups */
export const lens = {value: 1};

/** how near him, in world units at his distance, a loose line starts to go out */
const CLEAR = 1.3;

/* one axis of a Catmull-Rom curve, `f` of the way from q to r */
const spline = (p: number, q: number, r: number, z: number, f: number) =>
  q + 0.5 * f * (r - p + f * (2 * p - 5 * q + 4 * r - z + f * (3 * (q - r) + z - p)));
const PLAIN = {} as const;

/* view-facing ribbon with an ink edge, used for thread lines */
/** `thin`: a line nobody holds. It can fade, and it is never drawn wider than a held one */
export function makeLine(scene: THREE.Scene, color = 0xfff6dc, thin = false) {
  const N = 24,
    mk = (c: number, o: number) => {
      const g = new THREE.BufferGeometry(),
        p = new Float32Array((N + 1) * 6),
        ix: number[] = [];
      for (let i = 0; i < N; i++) {
        const a = i * 2;
        ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      g.setIndex(ix);
      const m = mesh(g, flat(c, {side: THREE.DoubleSide, transparent: thin, depthWrite: !thin}), 0, 0, 0, scene);
      m.frustumCulled = false;
      m.visible = false;
      m.renderOrder = o;
      return {g, p, m};
    };
  const edge = mk(PAL.ink, 1),
    core = mk(color, 2),
    pts = Array.from({length: N + 1}, () => V()),
    t = V(),
    s = V(),
    e = V(),
    x = V(),
    hero = V(),
    ray = V();
  let clear: THREE.Vector3 | null = null;

  /** the ribbon along `pts`, facing the eye */
  function ribbon(cam: THREE.Vector3, width: number, fade: number, edging: number) {
    edge.m.visible = core.m.visible = true;
    for (let i = 0; i <= N; i++) {
      t.subVectors(pts[Math.min(N, i + 1)], pts[Math.max(0, i - 1)]);
      e.subVectors(cam, pts[i]);
      const d = e.length();
      e.divideScalar(d);
      x.crossVectors(t, e).normalize();
      const taper = i || edging < 1 ? 1 : 0.35,
        shown = clear ? open(cam, pts[i]) : 1,
        w =
          (thin ? Math.min(width, d * 0.001 * lens.value) : Math.max(width * 0.5, d * 0.0012 * lens.value * fade)) *
          taper *
          shown;
      side(edge.p, i, w + d * 0.0022 * lens.value * fade * taper * edging * shown, -0.03);
      side(core.p, i, w, 0);
    }
    edge.g.attributes.position.needsUpdate = core.g.attributes.position.needsUpdate = true;
  }
  /* 0 where the line would be drawn across `clear`, 1 well away from it */
  function open(cam: THREE.Vector3, p: THREE.Vector3) {
    hero.subVectors(clear!, cam);
    ray.subVectors(p, cam);
    const far = hero.length(),
      along = ray.dot(hero) / far;
    if (along > far + 1) return 1;
    /* how far off him it passes, at his distance */
    const off = ray.multiplyScalar(far / Math.max(0.1, along)).distanceTo(hero),
      q = Math.max(0, Math.min(1, (off - CLEAR) / CLEAR));
    return q * q * (3 - 2 * q);
  }
  /* the two corners at point `i`, `k` to each side and `z` toward the eye */
  function side(p: Float32Array, i: number, k: number, z: number) {
    const q = pts[i];
    let o = i * 6;
    p[o++] = q.x + x.x * k + e.x * z;
    p[o++] = q.y + x.y * k + e.y * z;
    p[o++] = q.z + x.z * k + e.z * z;
    p[o++] = q.x - x.x * k + e.x * z;
    p[o++] = q.y - x.y * k + e.y * z;
    p[o] = q.z - x.z * k + e.z * z;
  }

  return {
    hide() {
      edge.m.visible = core.m.visible = false;
    },
    set(
      a: THREE.Vector3,
      b: THREE.Vector3,
      cam: THREE.Vector3,
      look: {sag?: number; wave?: number; width?: number; phase?: number; fade?: number; edging?: number} = PLAIN,
    ) {
      const {sag = 0, wave = 0, width = 0.05, phase = 0, fade = 1, edging = 1} = look;
      s.subVectors(b, a).cross(UP);
      if (s.lengthSq() < 1e-4) s.set(1, 0, 0);
      s.normalize();
      for (let i = 0; i <= N; i++) {
        const p = pts[i],
          f = i / N,
          bow = Math.sin(f * Math.PI);
        p.lerpVectors(a, b, f);
        p.y -= sag * bow;
        if (wave) p.addScaledVector(s, Math.sin(f * 19 - phase) * wave * bow);
      }
      clear = null;
      ribbon(cam, width, fade, edging);
    },
    /** a smooth line through the first `count` of `points`, for one that hangs or falls */
    path(
      points: THREE.Vector3[],
      count: number,
      cam: THREE.Vector3,
      {width = 0.05, fade = 1, edging = 1, alpha = 1, behind = null as THREE.Vector3 | null} = {},
    ) {
      const last = count - 1;
      clear = behind;
      if (thin)
        (core.m.material as THREE.MeshBasicMaterial).opacity = (edge.m.material as THREE.MeshBasicMaterial).opacity =
          alpha;
      for (let i = 0; i <= N; i++) {
        const u = (i / N) * last,
          k = Math.min(last - 1, Math.floor(u)),
          f = u - k,
          a = points[Math.max(0, k - 1)],
          b = points[k],
          c = points[k + 1],
          d = points[Math.min(last, k + 2)];
        pts[i].set(spline(a.x, b.x, c.x, d.x, f), spline(a.y, b.y, c.y, d.y, f), spline(a.z, b.z, c.z, d.z, f));
      }
      ribbon(cam, width, fade, edging);
    },
  };
}

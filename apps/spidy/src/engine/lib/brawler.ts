/* a strong, fully jointed body for the hero's opponents: about 1.95 high, origin at the hips, facing +z.
   The head is left empty, every opponent brings his own face */
import * as THREE from 'three';
import {clamp, V} from '@/engine/lib/math';
import {im, loft, mesh} from '@/engine/lib/shapes';

const UPPER = 0.31,
  FORE = 0.29,
  THIGH = 0.45,
  SHIN = 0.45;

export interface BrawlerPaint {
  chest: THREE.Material;
  hips: THREE.Material;
  shoulder: THREE.Material;
  arm: THREE.Material;
  glove: THREE.Material;
  leg: THREE.Material;
  boot: THREE.Material;
}

/** a patch painted on a lofted body: corners as [angle from the front, height], pressed onto its surface */
export function patch(
  body: THREE.BufferGeometry,
  corners: [number, number][],
  paint: THREE.Material,
  parent: THREE.Object3D,
  lift = 0.006,
) {
  const geo = new THREE.ShapeGeometry(new THREE.Shape(corners.map(([t, y]) => new THREE.Vector2(t, y)))),
    p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const at: THREE.Vector3 = body.userData.at(p.getX(i), p.getY(i), lift);
    p.setXYZ(i, at.x, at.y, at.z);
  }
  geo.computeVertexNormals();
  return mesh(geo, paint, 0, 0, 0, parent);
}

/** two bones that reach for a point. `bend` -1: folds forward like an arm, 1: backward like a leg */
function makeLimb(parent: THREE.Object3D, root: THREE.Vector3, a: number, b: number, bend: 1 | -1) {
  const upper = new THREE.Group(),
    lower = new THREE.Group(),
    end = new THREE.Group();
  upper.position.copy(root);
  lower.position.y = -a;
  end.position.y = -b;
  parent.add(upper);
  upper.add(lower);
  lower.add(end);
  const u = V(),
    q = V(),
    x = V(),
    y = V(),
    z = V(),
    basis = new THREE.Matrix4();
  return {
    upper,
    lower,
    end,
    /** `point` in the frame of the body part it hangs from; `pole` is where the elbow or knee points */
    to(point: THREE.Vector3, pole: THREE.Vector3) {
      u.copy(point).sub(root);
      const far = clamp(u.length(), Math.abs(a - b) + 0.05, a + b - 0.003);
      u.normalize();
      q.copy(pole).addScaledVector(u, -pole.dot(u)).normalize();
      const angle = Math.acos(clamp((a * a + far * far - b * b) / (2 * a * far), -1, 1));
      y.copy(u).multiplyScalar(-Math.cos(angle)).addScaledVector(q, -Math.sin(angle));
      z.copy(u)
        .multiplyScalar(-bend * Math.sin(angle))
        .addScaledVector(q, bend * Math.cos(angle));
      x.crossVectors(y, z);
      upper.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, z));
      lower.rotation.x = bend * Math.acos(clamp((far * far - a * a - b * b) / (2 * a * b), -1, 1));
    },
  };
}

/** a gloved hand; `curl` 0 is open, 1 a fist */
function makeHand(parent: THREE.Object3D, side: number, paint: THREE.Material) {
  im(new THREE.SphereGeometry(0.07, 12, 9), paint, 0, -0.06, 0.005, parent, 0.7).scale.set(0.95, 1.1, 0.6);
  const joints: [THREE.Object3D, THREE.Object3D][] = [];
  for (let i = 0; i < 4; i++) {
    const near = new THREE.Group(),
      tip = new THREE.Group(),
      long = 0.058 - 0.006 * Math.abs(i - 1.3);
    near.position.set((i - 1.5) * 0.033, -0.115, 0.005);
    near.rotation.z = (i - 1.5) * 0.13;
    parent.add(near);
    im(new THREE.CapsuleGeometry(0.0175, long, 3, 7), paint, 0, -long * 0.6, 0, near, 0.5);
    tip.position.y = -long * 1.25;
    near.add(tip);
    im(new THREE.CapsuleGeometry(0.0155, long * 0.8, 3, 7), paint, 0, -long * 0.5, 0, tip, 0.5);
    joints.push([near, tip]);
  }
  const thumb = new THREE.Group();
  thumb.position.set(-side * 0.055, -0.045, 0.02);
  parent.add(thumb);
  im(new THREE.CapsuleGeometry(0.019, 0.06, 3, 7), paint, 0, -0.045, 0, thumb, 0.5);
  return (curl: number) => {
    for (const [near, tip] of joints) {
      near.rotation.x = -0.12 - 1.35 * curl;
      tip.rotation.x = -0.18 - 1.5 * curl;
    }
    thumb.rotation.set(-0.35 - 0.75 * curl, 0, -side * (0.85 - 0.75 * curl));
  };
}

export function makeBrawler(parent: THREE.Object3D, paint: BrawlerPaint) {
  const root = new THREE.Group(),
    chest = new THREE.Group(),
    head = new THREE.Group();
  parent.add(root);
  root.add(chest);
  chest.position.y = 0.06;
  im(
    loft([
      [-0.17, 0.12, 0.11],
      [-0.08, 0.185, 0.14],
      [0.02, 0.18, 0.13],
      [0.12, 0.16, 0.12],
    ]),
    paint.hips,
    0,
    0,
    0,
    root,
    0.9,
  );
  /* narrow waist, broad back, sloping neck muscles */
  const torso = loft(
    [
      [-0.06, 0.165, 0.12],
      [0.06, 0.165, 0.125],
      [0.2, 0.2, 0.145],
      [0.34, 0.25, 0.17, 0, 0.005],
      [0.45, 0.265, 0.165, 0, 0.005],
      [0.53, 0.22, 0.13],
      [0.59, 0.115, 0.095],
      [0.66, 0.068, 0.072, 0, 0.01],
    ],
    {pow: 2.25, n: 32},
  );
  im(torso, paint.chest, 0, 0, 0, chest, 1);
  for (const s of [-1, 1]) {
    const pec = mesh(new THREE.SphereGeometry(0.12, 16, 12), paint.chest, s * 0.108, 0.4, 0.098, chest);
    pec.scale.set(1.08, 0.78, 0.6);
    pec.rotation.z = s * 0.18;
  }
  head.position.set(0, 0.66, 0.02);
  chest.add(head);

  const arm = (s: number) => {
    const limb = makeLimb(chest, V(s * 0.285, 0.475, 0), UPPER, FORE, -1);
    im(new THREE.SphereGeometry(0.105, 14, 10), paint.shoulder, 0, -0.01, 0, limb.upper, 0.8).scale.set(1, 1.15, 1);
    im(
      loft([
        [-UPPER - 0.01, 0.052, 0.055],
        [-0.22, 0.064, 0.07],
        [-0.12, 0.076, 0.088, 0, 0.008],
        [0, 0.072, 0.076],
      ]),
      paint.arm,
      0,
      0,
      0,
      limb.upper,
      0.8,
    );
    im(
      loft([
        [-FORE, 0.04, 0.04],
        [-0.18, 0.056, 0.056],
        [-0.07, 0.066, 0.068],
        [0.03, 0.05, 0.054],
      ]),
      paint.arm,
      0,
      0,
      0,
      limb.lower,
      0.8,
    );
    /* gauntlet with a flared cuff */
    im(
      loft([
        [-FORE - 0.02, 0.05, 0.05],
        [-0.2, 0.066, 0.066],
        [-0.125, 0.09, 0.09],
      ]),
      paint.glove,
      0,
      0,
      0,
      limb.lower,
      0.8,
    );
    return {...limb, curl: makeHand(limb.end, s, paint.glove)};
  };
  const turn = new THREE.Quaternion(),
    away = new THREE.Quaternion(),
    spot = V();
  const leg = (s: number) => {
    const limb = makeLimb(root, V(s * 0.105, -0.07, 0), THIGH, SHIN, 1);
    im(
      loft([
        [-THIGH - 0.01, 0.07, 0.078],
        [-0.3, 0.09, 0.1, 0, 0.005],
        [-0.12, 0.112, 0.122, 0, 0.005],
        [0.03, 0.1, 0.11],
      ]),
      paint.leg,
      0,
      0,
      0,
      limb.upper,
      0.8,
    );
    im(
      loft([
        [-SHIN, 0.045, 0.052],
        [-0.3, 0.062, 0.072, 0, -0.012],
        [-0.15, 0.08, 0.092, 0, -0.016],
        [0.03, 0.068, 0.074],
      ]),
      paint.leg,
      0,
      0,
      0,
      limb.lower,
      0.8,
    );
    im(
      loft([
        [-SHIN - 0.02, 0.055, 0.062],
        [-0.3, 0.074, 0.084, 0, -0.01],
        [-0.17, 0.1, 0.112, 0, -0.012],
      ]),
      paint.boot,
      0,
      0,
      0,
      limb.lower,
      0.8,
    );
    im(new THREE.SphereGeometry(0.075, 14, 9), paint.boot, 0, -0.035, 0.065, limb.end, 0.8).scale.set(0.9, 0.68, 1.95);
    return {
      ...limb,
      /** the ankle goes to a point in the frame the whole body stands in, the sole lies flat, toes turned by `yaw` */
      plant(point: THREE.Vector3, pole: THREE.Vector3, yaw = 0) {
        away.copy(root.quaternion).invert();
        limb.to(spot.copy(point).sub(root.position).applyQuaternion(away), pole);
        limb.end.quaternion
          .copy(limb.upper.quaternion)
          .multiply(limb.lower.quaternion)
          .invert()
          .multiply(away)
          .multiply(turn.setFromAxisAngle(V(0, 1, 0), yaw));
      },
    };
  };
  return {root, chest, head, torso, armL: arm(1), armR: arm(-1), legL: leg(1), legR: leg(-1)};
}

/* the steel arms as in the original, in brushed segments with dark joints */
import {fine} from './fine';
import * as THREE from 'three';
import {glow} from '@/engine/lib/canvas';
import {inkMat, flat} from '@/engine/lib/materials';
import {UP, V} from '@/engine/lib/math';
import {im, mesh} from '@/engine/lib/shapes';
import {makeArc} from '@/engine/villains/arc';
import {makeSteer} from '@/engine/solids/steer';
import {capsule, type Shape} from '@/engine/solids/shapes';
import {steel as metalwork} from './stuff';
import {copies, weld} from './weld';

const STEEL = 0xb4bccd,
  SHADE = 0x6d7488,
  DARK = 0x343848,
  BRASS = 0xe0a040;
/* the same, dulled by use */
const DULL = {[STEEL]: 0x858b98, [BRASS]: 0x8f7038};

/** one talon seen from the side: bows outward, comes back in to a point */
const talon = (() => {
  let geo: THREE.BufferGeometry | null = null;
  return () => {
    if (geo) return geo;
    const s = new THREE.Shape();
    s.moveTo(-0.055, 0);
    s.lineTo(0.055, 0);
    s.quadraticCurveTo(0.33, 0.3, 0.13, 0.6);
    s.quadraticCurveTo(0.05, 0.74, -0.12, 0.82);
    s.quadraticCurveTo(0.02, 0.62, 0.05, 0.48);
    s.quadraticCurveTo(0.12, 0.28, -0.055, 0);
    geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.07,
      bevelEnabled: true,
      bevelSize: 0.016,
      bevelThickness: 0.022,
      bevelSegments: 4,
      curveSegments: fine(20),
    });
    /* outward is +z, as seen from the hinge */
    geo.translate(0, 0, -0.035).rotateY(-Math.PI / 2);
    return geo;
  };
})();

/** a mechanical arm: ribbed steel strung along a curve, four talons round a red eye at the end */
export function makeTentacle(parent: THREE.Object3D, rings: number) {
  /* one segment: a machined collar of brushed steel, and the dark ribbed joint at each end of it */
  const rib = new THREE.LatheGeometry(
    [
      [0.07, -0.102],
      [0.088, -0.09],
      [0.07, -0.078],
      [0.074, -0.07],
      [0.102, -0.068],
      [0.119, -0.05],
      [0.12, -0.02],
      [0.106, -0.014],
      [0.106, 0.0],
      [0.12, 0.006],
      [0.119, 0.05],
      [0.102, 0.068],
      [0.074, 0.07],
      [0.07, 0.078],
      [0.088, 0.09],
      [0.07, 0.102],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    fine(32),
  );
  const shade: number[] = [];
  for (let i = 0; i < rib.attributes.position.count; i++) {
    const r = Math.hypot(rib.attributes.position.getX(i), rib.attributes.position.getZ(i)),
      k = r < 0.09 ? 0.07 : r < 0.11 ? 0.45 : 1;
    shade.push(k, k, k);
  }
  rib.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
  /* brushed steel gone dull in places, scratched bright where it rubs */
  const metal = {
      grain: [34, 3, 34] as [number, number, number],
      bump: 0.2,
      vary: 0.4,
      patchy: 0.5,
      roughness: 0.34,
      metalness: 0.94,
    },
    links = new THREE.InstancedMesh(rib, metalwork(0xffffff, {...metal, real: 0xb4b4b4, vertexColors: true}), rings),
    edge = new THREE.InstancedMesh(rib, inkMat(0.8), rings),
    paint = new THREE.Color();
  for (let i = 0; i < rings; i++) links.setColorAt(i, paint.set(i % 6 === 5 ? BRASS : i % 2 ? SHADE : STEEL));
  edge.instanceMatrix = links.instanceMatrix;
  links.frustumCulled = edge.frustumCulled = false;
  links.castShadow = links.receiveShadow = true;
  parent.add(links, edge);

  const claw = new THREE.Group();
  parent.add(claw);
  im(
    new THREE.CylinderGeometry(0.19, 0.11, 0.2, fine(40)),
    metalwork(DARK, {...metal, roughness: 0.45}),
    0,
    0,
    0,
    claw,
    1,
  );
  im(
    new THREE.CylinderGeometry(0.205, 0.205, 0.06, fine(40)),
    metalwork(BRASS, {...metal, real: DULL[BRASS]}),
    0,
    0.09,
    0,
    claw,
    0.8,
  );
  mesh(new THREE.SphereGeometry(0.1, fine(28), fine(20)), flat(0xff4a3a), 0, 0.12, 0, claw);
  mesh(new THREE.SphereGeometry(0.045, fine(10), fine(8)), flat(0xffe0c0), 0, 0.195, 0, claw);
  glow(0xff3020, 0.62, 0.6, claw, 0, 0.2, 0);
  weld(claw);

  /* the four talons are one shape, drawn four times: talon and pin welded, each copy swung about its own hinge */
  const blade = new THREE.Group();
  im(talon(), metalwork(STEEL, {real: DULL[STEEL], ...metal, roughness: 0.5, metalness: 0.85}), 0, 0, 0, blade, 0.9);
  im(new THREE.CylinderGeometry(0.052, 0.052, 0.15, fine(24)), metalwork(DARK, metal), 0, 0, 0, blade, 0.6).rotation.z =
    Math.PI / 2;
  const talons = copies(weld(blade), 4);
  claw.add(...talons.meshes);
  const hinges = [0, 1, 2, 3].map(i =>
      new THREE.Matrix4()
        .makeRotationY(((i + 0.5) / 4) * Math.PI * 2)
        .multiply(new THREE.Matrix4().makeTranslation(0, 0.09, 0.17)),
    ),
    swung = new THREE.Matrix4(),
    swing = new THREE.Matrix4();
  let spread = NaN;
  function open4(angle: number) {
    if (angle === spread) return;
    spread = angle;
    swing.makeRotationX(angle);
    for (let i = 0; i < 4; i++) {
      swung.multiplyMatrices(hinges[i], swing).toArray(talons.matrices.array, i * 16);
    }
    talons.matrices.needsUpdate = true;
  }
  open4(0);

  const curve = new THREE.CubicBezierCurve3(V(), V(), V(), V()),
    at = V(),
    tangent = V(),
    turn = new THREE.Quaternion(),
    size = V(1, 1, 1),
    place = new THREE.Matrix4(),
    arc = makeArc(curve, 40),
    /* the curve and girth the ribs were last laid along */
    laid = [V(), V(), V(), V()];
  let girth = 1,
    laidGirth = NaN;
  const steer = makeSteer(),
    heading = V(),
    thickness = (t: number) => 0.12 * (1.3 - 0.45 * t) * girth;

  /** the ribs stay where they are while the arm has moved less than 2 mm */
  function moved() {
    const {v0, v1, v2, v3} = curve;
    if (
      girth === laidGirth &&
      v0.distanceToSquared(laid[0]) < 4e-6 &&
      v1.distanceToSquared(laid[1]) < 4e-6 &&
      v2.distanceToSquared(laid[2]) < 4e-6 &&
      v3.distanceToSquared(laid[3]) < 4e-6
    )
      return false;
    laid[0].copy(v0);
    laid[1].copy(v1);
    laid[2].copy(v2);
    laid[3].copy(v3);
    laidGirth = girth;
    return true;
  }
  return {
    /** the claw, fist or open, for whatever must not pass through it */
    shape: capsule(V(0, 0.05, 0), V(0, 0.6, 0), 0.3, {on: claw}) as Shape,
    curve,
    /** share of the full thickness */
    thick(k: number) {
      girth = k;
      claw.scale.setScalar(k);
    },
    /** the claw's palm goes to `tip` and looks along `into`; `open` runs from 0, a fist, to 1 */
    set(
      base: THREE.Vector3,
      out: THREE.Vector3,
      tip: THREE.Vector3,
      into: THREE.Vector3,
      open: number,
      /** what it keeps clear of, settled in its own space, and the seconds since it was last set */
      clear?: readonly (readonly Shape[])[],
      dt = 0,
    ) {
      const far = base.distanceTo(tip);
      curve.v0.copy(base);
      curve.v1.copy(base).addScaledVector(out, Math.max(0.9, far * 0.6));
      curve.v3.copy(tip).addScaledVector(into, -0.55 * girth);
      curve.v2.copy(curve.v3).addScaledVector(into, -far * 0.42);
      if (clear) steer.apply(curve, thickness, heading.copy(into).normalize(), 0.42 * girth, clear, dt);
      if (moved()) {
        const long = arc.measure();
        for (let i = 0; i < rings; i++) {
          const t = i / (rings - 1);
          arc.at(t, at, tangent);
          turn.setFromUnitVectors(UP, tangent);
          /* thick at his back, slim at the claw; the ribs stretch with the arm, so no gaps open between them */
          const r = (1.3 - 0.45 * t) * girth;
          size.set(r, long / (rings - 1) / 0.185, r);
          links.setMatrixAt(i, place.compose(at, turn, size));
        }
        links.instanceMatrix.needsUpdate = true;
      }
      claw.position.copy(curve.v3);
      claw.quaternion.setFromUnitVectors(UP, tangent.copy(into).normalize());
      open4(-0.2 + open * 0.75);
    },
    dispose() {
      links.dispose();
      edge.dispose();
      talons.meshes.forEach(m => m.dispose());
    },
  };
}

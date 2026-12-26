import {fine} from './fine';
import * as THREE from 'three';
import {glow} from '@/engine/lib/canvas';
import {flat} from '@/engine/lib/materials';
import {im, mesh} from '@/engine/lib/shapes';
import {soft, steel as metal} from './stuff';

const outline = (points: number[][], s: number) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(s * x, y)));

/** a steel bat with two burners, nose toward +z, its back at y = 0.1 */
export function makeGlider(parent: THREE.Object3D) {
  const g = new THREE.Group();
  parent.add(g);
  /* a war machine that has flown: brushed, scratched and smoked */
  const worn = {grain: [34, 6, 3] as [number, number, number], vary: 0.35, patchy: 0.6, mottle: 0.55, plates: 2.3},
    steel = metal(0xa9bccb, {real: 0x6f7c88, ...worn, roughness: 0.32}),
    plate = metal(0x66788c, {real: 0x56616d, ...worn, roughness: 0.42, metalness: 0.85}),
    dark = metal(0x2a3040, {real: 0x23272f, ...worn, roughness: 0.55, metalness: 0.7});
  im(
    soft([
      [-0.75, 0.13, 0.07],
      [-0.45, 0.2, 0.11],
      [0.1, 0.23, 0.12],
      [0.55, 0.15, 0.1],
      [0.85, 0.1, 0.08],
    ]).rotateX(Math.PI / 2),
    plate,
    0,
    0,
    0,
    g,
    1.1,
  );
  const wings = [-1, 1].map(s => {
    const wing = new THREE.Group();
    wing.position.x = s * 0.14;
    g.add(wing);
    const slab = (points: number[][], thick: number, paint: THREE.Material, y: number) => {
      const geo = new THREE.ExtrudeGeometry(outline(points, s), {
        depth: thick,
        bevelEnabled: true,
        bevelSize: 0.018,
        bevelThickness: 0.018,
        bevelSegments: 4,
      });
      geo.rotateX(Math.PI / 2);
      return im(geo, paint, 0, y, 0, wing, 1.1);
    };
    slab(
      [
        [0, 0.6],
        [0.45, 0.5],
        [0.95, 0.62],
        [1.55, 0.18],
        [1.72, -0.42],
        [1.4, -0.2],
        [1.2, -0.62],
        [0.92, -0.3],
        [0.66, -0.78],
        [0.42, -0.4],
        [0, -0.55],
      ],
      0.05,
      steel,
      0.03,
    );
    /* raised ribs, like the fingers of a bat's wing */
    for (const [x, y] of [
      [1.6, -0.3],
      [1.16, -0.5],
      [0.64, -0.62],
    ]) {
      const from = new THREE.Vector3(s * 0.86, 0.06, 0.52),
        to = new THREE.Vector3(s * x, 0.05, y),
        rib = im(new THREE.CylinderGeometry(0.014, 0.03, from.distanceTo(to), fine(16)), dark, 0, 0, 0, wing, 0.6);
      rib.position.lerpVectors(from, to, 0.5);
      rib.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), to.sub(from).normalize());
    }
    return wing;
  });
  /* the bat's head */
  const head = new THREE.Group();
  head.position.set(0, 0.03, 0.92);
  g.add(head);
  im(new THREE.SphereGeometry(0.15, fine(36), fine(26)), plate, 0, 0, 0, head, 1).scale.set(1, 0.8, 1.25);
  for (const s of [-1, 1]) {
    im(new THREE.ConeGeometry(0.06, 0.24, fine(24)), steel, s * 0.09, 0.16, -0.05, head, 0.8).rotation.z = -s * 0.35;
    const eye = mesh(
      new THREE.SphereGeometry(0.035, fine(20), fine(16)),
      flat(0xff3b2a),
      s * 0.075,
      0.035,
      0.145,
      head,
    );
    eye.scale.set(1.3, 0.7, 0.7);
    eye.rotation.z = s * 0.4;
    im(new THREE.ConeGeometry(0.02, 0.08, fine(16)), steel, s * 0.05, -0.1, 0.13, head, 0.5).rotation.x = Math.PI;
    /* foot straps */
    im(new THREE.TorusGeometry(0.1, 0.02, fine(14), fine(32), Math.PI), dark, 0, 0.1, s * 0.3, g, 0.6).rotation.y = 0.9;
  }
  const flames = [-1, 1].map(s => {
    const burner = new THREE.Group();
    burner.position.set(s * 0.21, -0.07, -0.55);
    g.add(burner);
    im(new THREE.CylinderGeometry(0.085, 0.11, 0.42, fine(36)), dark, 0, 0, 0.05, burner, 0.9).rotation.x = Math.PI / 2;
    im(new THREE.TorusGeometry(0.105, 0.02, fine(14), fine(40)), steel, 0, 0, -0.17, burner, 0.6);
    const flame = new THREE.Group();
    flame.position.z = -0.17;
    burner.add(flame);
    for (const [r, l, c] of [
      [0.1, 0.8, 0xff7a1e],
      [0.066, 0.55, 0xffc93c],
      [0.035, 0.32, 0xfffbe0],
    ])
      mesh(
        new THREE.ConeGeometry(r, l, fine(10)).rotateX(-Math.PI / 2).translate(0, 0, -l / 2),
        flat(c),
        0,
        0,
        0,
        flame,
      );
    glow(0xff8a30, 0.9, 0.6, flame, 0, 0, -0.15);
    return flame;
  });
  return {
    g,
    /** `thrust` 0 to 1 */
    burn(time: number, thrust: number) {
      flames.forEach((f, i) => {
        f.visible = thrust > 0.02;
        const k = 0.35 + 0.95 * thrust;
        f.scale.set(0.8 + 0.25 * thrust, 0.8 + 0.25 * thrust, k * (1 + 0.16 * Math.sin(time * 41 + i * 2)));
      });
    },
    /** wings beat a little, like something alive */
    flap(angle: number) {
      wings.forEach((w, i) => (w.rotation.z = (i ? 1 : -1) * (0.16 + angle)));
    },
  };
}

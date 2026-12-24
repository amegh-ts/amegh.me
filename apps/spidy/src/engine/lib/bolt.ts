import * as THREE from 'three';

/* a ribbon between two points: straight as a thread or jagged as lightning */
export type Bolt = THREE.Mesh & {
  set(a: THREE.Vector3, b: THREE.Vector3, jag?: number, seed?: number, w?: number): void;
};
export function makeBolt(parent: THREE.Object3D, color: number, n = 18, width = 0.12) {
  const g = new THREE.BufferGeometry(),
    pos = new Float32Array(n * 2 * 3),
    idx: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(
    g,
    new THREE.MeshBasicMaterial({color, side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: false}),
  ) as unknown as Bolt;
  m.frustumCulled = false;
  parent && parent.add(m);
  const p = new THREE.Vector3(),
    d = new THREE.Vector3(),
    s = new THREE.Vector3(),
    pts = Array.from({length: n}, () => new THREE.Vector3());
  m.set = (a, b, jag = 0, seed = 1, w = width) => {
    const h = (k: number) => {
      const v = Math.sin(seed * 91.7 + k * 47.3) * 43758.5;
      return v - Math.floor(v) - 0.5;
    };
    d.copy(b).sub(a);
    const len = d.length();
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1),
        e = Math.sin(t * Math.PI) * jag * len;
      pts[i].copy(a).addScaledVector(d, t);
      pts[i].x += h(i) * e;
      pts[i].y += h(i + 40) * e;
      pts[i].z += h(i + 80) * e * 0.5;
    }
    d.normalize();
    s.set(d.y, -d.x, 0);
    if (s.lengthSq() < 0.01) s.set(1, 0, 0);
    s.normalize();
    for (let i = 0; i < n; i++) {
      const k = w * (0.35 + 0.65 * Math.sin((i / (n - 1)) * Math.PI * 0.9 + 0.25));
      p.copy(pts[i]).addScaledVector(s, k);
      p.toArray(pos, i * 6);
      p.copy(pts[i]).addScaledVector(s, -k);
      p.toArray(pos, i * 6 + 3);
    }
    g.attributes.position.needsUpdate = true;
  };
  return m;
}

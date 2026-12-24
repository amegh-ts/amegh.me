/* one great orb web he clings to, spun between the houses: spokes, a spiral that sags between them, frame threads and
   rain drops. It breathes in the wind and shivers when something touches it */
import * as THREE from 'three';
import {rad, smoothstep, V} from '@/engine/lib/math';
import {NARROW} from '@/engine/lib/props';
import {makeRandom} from '@/engine/lib/random';

/** middle of the web in the stop's own frame, right at his back, and how far out the skills sit */
export const HUB = V(0, 1.85, -0.3),
  WIDE = NARROW ? 1.8 : 2.95,
  TALL = NARROW ? 2.3 : 2.35;
/* degrees clockwise from the top; the skills sit on every spoke named in orbs.ts */
const SPOKES = [-164, -146, -128, -109, -90, -71, -52, -29, -9, 13, 35, 53, 72, 90, 108, 126, 145, 171];
/** the spiral, as a share of the way out to the skills */
const FIRST = 0.36,
  STEP = 0.088,
  EDGE = 1.72,
  FAR = 5;

/** a point of the web, seen from its middle */
export const onWeb = (angle: number, out: number, to = V()) =>
  to.set(Math.sin(rad(angle)) * WIDE * out, Math.cos(rad(angle)) * TALL * out, 0);

/** flat ribbons, all in one geometry */
function ribbons() {
  const at: number[] = [],
    index: number[] = [];
  return {
    line(points: THREE.Vector3[], width: number) {
      const start = at.length / 3;
      points.forEach((p, i) => {
        const a = points[Math.max(0, i - 1)],
          b = points[Math.min(points.length - 1, i + 1)],
          long = Math.hypot(b.x - a.x, b.y - a.y) || 1,
          x = (-(b.y - a.y) / long) * width,
          y = ((b.x - a.x) / long) * width;
        at.push(p.x + x, p.y + y, p.z, p.x - x, p.y - y, p.z);
        if (i) {
          const k = start + i * 2;
          index.push(k - 2, k - 1, k, k - 1, k + 1, k);
        }
      });
    },
    done() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
      g.setIndex(index);
      return g;
    },
  };
}

export function makeWeb(parent: THREE.Object3D) {
  const rnd = makeRandom(17),
    group = new THREE.Group(),
    thread = ribbons(),
    beads: THREE.Vector3[] = [],
    n = SPOKES.length;
  group.position.copy(HUB);
  parent.add(group);

  /* spokes, a little uneven; every third one runs on to the houses */
  const reach = SPOKES.map((_, i) => EDGE + rnd(-0.1, 0.14) + (i % 3 ? 0 : 0.12));
  SPOKES.forEach((a, i) => {
    thread.line([onWeb(a, 0.02), onWeb(a, reach[i] / 2), onWeb(a, reach[i])], 0.014);
    if (i % 3 === 0) thread.line([onWeb(a, reach[i]), onWeb(a, FAR)], 0.019);
  });
  /* a thread from spoke to spoke hangs in toward the middle */
  const span = (i: number, from: number, to: number, sag: number, width: number, wet: boolean) => {
    const a = onWeb(SPOKES[i % n], from),
      b = onWeb(SPOKES[(i + 1) % n], to),
      points = Array.from({length: 7}, (_, k) => {
        const f = k / 6,
          p = V().lerpVectors(a, b, f);
        return p.multiplyScalar(1 - sag * 4 * f * (1 - f));
      });
    thread.line(points, width);
    if (wet && rnd(0, 1) > 0.45) {
      const p = points[2 + Math.floor(rnd(0, 3))];
      if (Math.hypot(p.x / 1.3, p.y / 1.9) > 1) beads.push(p);
    }
  };
  for (let i = 0; i < n; i++) span(i, reach[i], reach[(i + 1) % n], 0.07, 0.018, false);
  for (let r = 0.05; r < 0.24; r += 0.045) for (let i = 0; i < n; i++) span(i, r, r, 0.01, 0.009, false);
  const turns = Math.floor((EDGE - 0.12 - FIRST) / STEP);
  for (let k = 0; k < turns * n; k++) {
    const out = (j: number) => FIRST + (j / n) * STEP + 0.012 * Math.sin(j * 2.7);
    span(k % n, out(k), out(k + 1), 0.045 + 0.02 * Math.sin(k * 1.9), 0.0105, k % 2 === 0);
  }

  const uniforms = {uTime: {value: 0}, uTouch: {value: new THREE.Vector3(0, 0, -1)}};
  const move = `uniform float uTime;uniform vec3 uTouch;
    float sway(vec2 p){
      float z=.09*sin(uTime*.9+p.x*.45)*min(1.,length(p)/1.5)+.05*sin(uTime*1.6+p.y*.8);
      if(uTouch.z>=0.){float d=distance(p,uTouch.xy);z+=.2*exp(-uTouch.z*2.4-d*.5)*sin(d*3.-uTouch.z*19.);}
      /* his weight keeps the middle still */
      return z*smoothstep(.7,2.1,length(p));}`;
  const silk = new THREE.Mesh(
    thread.done(),
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      vertexShader: `${move}varying float vOut;varying float vHim;
        void main(){vec3 p=position;p.z+=sway(p.xy);vOut=length(p.xy);
          /* faint right behind him, so his outline stays clear */
          vHim=smoothstep(.5,1.,length(p.xy/vec2(.75,1.5)));
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying float vOut;varying float vHim;
        void main(){gl_FragColor=vec4(vec3(1.,.97,.93),mix(.92,.5,smoothstep(3.,9.,vOut))*mix(.4,1.,vHim));}`,
    }),
  );
  silk.frustumCulled = false;
  group.add(silk);

  /* drops of rain that caught the light */
  const drops = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 1),
      new THREE.MeshBasicMaterial({color: 0xffffff}),
      beads.length,
    ),
    place = new THREE.Matrix4(),
    still = new THREE.Quaternion(),
    at = V(),
    size = V(),
    touch = {x: 0, y: 0, since: -1};
  drops.frustumCulled = false;
  group.add(drops);

  /** the same movement as in the shader, for what sticks to the web */
  function sway(x: number, y: number) {
    const t = uniforms.uTime.value;
    let z =
      0.09 * Math.sin(t * 0.9 + x * 0.45) * Math.min(1, Math.hypot(x, y) / 1.5) + 0.05 * Math.sin(t * 1.6 + y * 0.8);
    if (touch.since >= 0) {
      const d = Math.hypot(x - touch.x, y - touch.y);
      z += 0.2 * Math.exp(-touch.since * 2.4 - d * 0.5) * Math.sin(d * 3 - touch.since * 19);
    }
    return z * smoothstep(0.7, 2.1, Math.hypot(x, y));
  }
  let last = 0;
  return {
    sway,
    /** something touches the web here, seen from its middle */
    pluck(x: number, y: number) {
      Object.assign(touch, {x, y, since: 0});
    },
    update(time: number, calm: boolean) {
      if (touch.since >= 0)
        touch.since = touch.since > 2.5 ? -1 : touch.since + Math.min(0.1, Math.max(0, time - last));
      last = time;
      uniforms.uTime.value = calm ? 0 : time;
      uniforms.uTouch.value.set(touch.x, touch.y, calm ? -1 : touch.since);
      beads.forEach((p, i) => {
        const r = 0.02 + 0.012 * Math.sin(i * 5.1);
        drops.setMatrixAt(i, place.compose(at.copy(p).setZ(sway(p.x, p.y) + 0.01), still, size.set(r, r * 1.25, r)));
      });
      drops.instanceMatrix.needsUpdate = true;
    },
    dispose: () => drops.dispose(),
  };
}

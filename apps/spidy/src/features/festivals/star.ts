/* the paper star that hangs outside homes and shops in Kerala in December: five points, hollow, lit from inside */
import * as THREE from 'three';
import {canvasTex} from '@/engine/lib/canvas';
import {inkMat} from '@/engine/lib/materials';
import {merge, v} from './shapes';

const R = 1,
  INNER = 0.44,
  DEPTH = 0.34;
/** a short loop: its middle hangs this many sizes below where it is tied */
export const HANG = 1.3;

const rim = Array.from({length: 10}, (_, i) => {
  const a = Math.PI / 2 + (i * Math.PI) / 5,
    r = i % 2 ? INNER : R;
  return v(Math.cos(a) * r, Math.sin(a) * r, 0);
});

/** cut-out paper: red says how much light the paper passes (bright middle, dark folds), green where it is pricked
 * through */
const paper = () =>
  canvasTex(256, 256, g => {
    const c = 128,
      to = (x: number, y: number) => [c + x * c, c - y * c] as const;
    const shade = g.createRadialGradient(c, c, 6, c, c, c);
    shade.addColorStop(0, '#ff0000');
    shade.addColorStop(0.32, '#e60000');
    shade.addColorStop(1, '#a00000');
    g.fillStyle = shade;
    g.fillRect(0, 0, 256, 256);
    const hole = '#ffff00';
    const dot = (x: number, y: number, r: number) => {
      g.beginPath();
      g.arc(...to(x, y), r, 0, 7);
      g.fillStyle = hole;
      g.fill();
    };
    for (let k = 0; k < 5; k++) {
      const a = Math.PI / 2 + (k * 2 * Math.PI) / 5,
        p = (d: number, side = 0): [number, number] => [
          Math.cos(a) * d - Math.sin(a) * side,
          Math.sin(a) * d + Math.cos(a) * side,
        ];
      for (let i = 0; i < 4; i++) {
        const d = 0.38 + i * 0.14;
        dot(...p(d), 9 - i * 1.6);
        for (const s of [-1, 1]) dot(...p(d + 0.05, s * (0.1 - i * 0.022)), 4);
      }
      /* the fold down each valley and the split cane along each point */
      const b = a + Math.PI / 5;
      g.strokeStyle = 'rgba(0,0,0,.5)';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(c, c);
      g.lineTo(...to(Math.cos(b) * INNER, Math.sin(b) * INNER));
      g.stroke();
    }
    g.strokeStyle = 'rgba(0,0,0,.34)';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(c, c, 34, 0, 7);
    g.stroke();
    for (let i = 0; i < 10; i++) dot(Math.cos((i * Math.PI) / 5) * 0.19, Math.sin((i * Math.PI) / 5) * 0.19, 4);
    dot(0, 0, 14);
  });

/* by day the paper is matt and takes the light; lit from inside its middle burns pale, its folds stay deep and the
   pricked holes are the brightest of all */
const LIT = /* glsl */ `
  vec4 t=texture2D(map,vMapUv);
  float from=length(vMapUv-.5)*2.,core=smoothstep(.6,0.,from);
  vec3 tint=diffuseColor.rgb;
  vec3 day=tint*(.42+.5*t.r)*(1.-.22*t.g);
  vec3 night=mix(tint*t.r*(1.55-.9*from),vec3(1.,.86,.55),core*core*.75);
  night=mix(night,vec3(1.,.93,.72),t.g);
  /* the cord takes neither */
  diffuseColor.rgb=mix(day,night,uLit)*step(.001,tint.r+tint.g+tint.b);`;

/** facets of two faces each, every other one a little darker, so it reads as folded paper; a thread on top */
function shape() {
  const pos: number[] = [],
    uv: number[] = [],
    col: number[] = [];
  const tri = (points: THREE.Vector3[], tone: number) => {
    for (const p of points) {
      pos.push(p.x, p.y, p.z);
      uv.push(0.5 + p.x / 2, 0.5 + p.y / 2);
      col.push(tone, tone, tone);
    }
  };
  for (const s of [1, -1]) {
    const apex = v(0, 0, s * DEPTH);
    for (let i = 0; i < 10; i++) {
      const a = rim[i],
        b = rim[(i + 1) % 10];
      tri(s > 0 ? [apex, a, b] : [apex, b, a], i % 2 ? 1 : 0.76);
    }
  }
  const star = new THREE.BufferGeometry();
  star.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  star.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  star.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  star.computeVertexNormals();
  const thread = new THREE.BoxGeometry(0.035, HANG - R + 0.04, 0.035).translate(0, (R + HANG) / 2, 0).toNonIndexed();
  thread.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(new Float32Array(thread.attributes.position.count * 3), 3),
  );
  return merge([star, thread]);
}

export function makeStar(count: number) {
  const geo = shape(),
    lit = {value: 0},
    material = new THREE.MeshBasicMaterial({map: paper(), vertexColors: true, toneMapped: false});
  material.onBeforeCompile = shader => {
    shader.uniforms.uLit = lit;
    shader.fragmentShader =
      'uniform float uLit;\n' +
      shader.fragmentShader
        .replace('#include <map_fragment>', '')
        .replace('#include <color_fragment>', `#include <color_fragment>${LIT}`);
  };
  material.customProgramCacheKey = () => 'paper-star';
  const body = new THREE.InstancedMesh(geo, material, count),
    edge = new THREE.InstancedMesh(geo, inkMat(0.8), count);
  edge.instanceMatrix = body.instanceMatrix;
  body.frustumCulled = edge.frustumCulled = false;
  return {body, edge, lit};
}

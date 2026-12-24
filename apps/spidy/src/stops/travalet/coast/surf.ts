import * as THREE from 'three';
import {FOG, NOISE} from '@/engine/shaders';
import {U} from '@/engine/sky/uniforms';

const look = new THREE.ShaderMaterial({
  uniforms: U,
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  vertexShader: `attribute vec2 way;varying vec2 vWay;varying vec3 vW;varying float vD;
  void main(){vWay=way;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 mv=viewMatrix*w;vD=-mv.z;gl_Position=projectionMatrix*mv;}`,
  /* way.x runs from the land (0) out to sea (1): clear shallows, then two rows of breakers that roll in */
  fragmentShader: `uniform float uTime,uNight;uniform vec3 uHor;varying vec2 vWay;varying vec3 vW;${FOG}${NOISE}
  void main(){float o=vWay.x,n=n2(vW.xz*.9)*.6+n2(vW.xz*2.7)*.4;
    vec3 c=mix(vec3(.36,.72,.68),vec3(.10,.42,.50),o)*mix(vec3(1.),uHor,.35);float a=(1.-o)*(1.-o)*.75;
    float roll=fract(o*2.2+uTime*.09+n*.25),crest=smoothstep(.0,.06,roll)*smoothstep(.34,.08,roll)*smoothstep(.95,.25,o);
    float lace=smoothstep(.42,.6,n+crest*.35)*crest,edge=smoothstep(.12+.06*sin(uTime*.8+n*6.),.0,o);
    float white=max(lace,edge*smoothstep(.25,.5,n+.2));
    c=mix(c,vec3(1.,.97,.92)*(1.-uNight*.5),white);gl_FragColor=vec4(fogged(c),max(a,white*.95));}`,
});

/** shallows and breakers round a coast or a hull. `line`: angle and distance of the waterline, `wide`: how far out they reach */
export function surf(parent: THREE.Object3D, line: number[][], wide: number, y: number) {
  const pos: number[] = [],
    way: number[] = [],
    idx: number[] = [],
    rows = 5;
  line.concat([line[0]]).forEach(([a, r], i) => {
    for (let k = 0; k < rows; k++) {
      const o = k / (rows - 1),
        d = r - 0.35 + o * wide;
      pos.push(Math.sin(a) * d, 0, Math.cos(a) * d);
      way.push(o, i);
      if (i < line.length && k < rows - 1) {
        const p = i * rows + k;
        idx.push(p, p + 1, p + rows, p + 1, p + rows + 1, p + rows);
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('way', new THREE.Float32BufferAttribute(way, 2));
  geo.setIndex(idx);
  const m = new THREE.Mesh(geo, look);
  m.position.y = y;
  m.renderOrder = 1;
  parent.add(m);
  return m;
}

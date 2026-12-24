import * as THREE from 'three';

/* cel-shaded paint and the ink outline around it */
export const PAL = {
  ink: 0x0d0b1a,
  red: 0xe8690f,
  redD: 0x8f3a06,
  blue: 0x4a2a66,
  blueD: 0x2c1840,
  yellow: 0xffd23f,
  paper: 0xfff5e1,
  web: 0xf7f9ff,
  sense: 0x38d8ff,
};
const ramp = new THREE.DataTexture(
  new Uint8Array([92, 92, 92, 255, 150, 150, 150, 255, 214, 214, 214, 255, 255, 255, 255, 255]),
  4,
  1,
);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;

/* outlines of light get stronger after dark, so shapes stay readable */
export const NIGHT_RIM = {value: 0};
export interface ToonLook extends THREE.MeshToonMaterialParameters {
  /** light along the outline, 0 to 1 */ rim?: number;
  rimColor?: THREE.ColorRepresentation;
}
export function toon(color: THREE.ColorRepresentation, o: ToonLook = {}) {
  const {rim = 0, rimColor = 0x9fdfff, ...rest} = o;
  const m = new THREE.MeshToonMaterial({color, gradientMap: ramp, ...rest});
  if (rim) {
    m.userData.rim = {uRimUp: NIGHT_RIM, uRim: {value: rim}, uRimC: {value: new THREE.Color(rimColor)}};
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, m.userData.rim);
      s.fragmentShader =
        'uniform float uRim,uRimUp;uniform vec3 uRimC;\n' +
        s.fragmentShader.replace(
          '#include <opaque_fragment>',
          `{vec3 V=normalize(vViewPosition);float f=1.-clamp(abs(dot(normal,V)),0.,1.);
        float side=smoothstep(-.15,.35,normal.x+normal.y*.6);
        float r=smoothstep(.56,.64,f);
        outgoingLight=mix(outgoingLight,mix(vec3(1.,.24,.5),uRimC,side),r*min(1.,uRim*(1.+uRimUp*1.3))*(.45+.55*side+uRimUp*.25));}
      #include <opaque_fragment>`,
        );
    };
    m.customProgramCacheKey = () => 'rim';
  }
  return m;
}
export const flat = (color: number, o = {}) => new THREE.MeshBasicMaterial({color, ...o});

export const inkK = {value: 0.0025};
const inks = new Map();
export function inkMat(width = 1, color = PAL.ink) {
  const key = width + '_' + color;
  if (!inks.has(key))
    inks.set(
      key,
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: {uK: inkK, uW: {value: width}, uC: {value: new THREE.Color(color)}},
        vertexShader: `uniform float uK,uW;
    #include <skinning_pars_vertex>
    void main(){vec4 p=vec4(position,1.);vec3 n=normal;
      #ifdef USE_SKINNING
      vec3 objectNormal=normal,transformed=position;
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <skinning_vertex>
      p.xyz=transformed;n=objectNormal;
      #endif
      #ifdef USE_INSTANCING
      p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
      #endif
      vec4 mv=modelViewMatrix*p;vec3 vn=normalize(normalMatrix*n);
      mv.xyz+=vn*uW*uK*min(-mv.z,60.);gl_Position=projectionMatrix*mv;}`,
        fragmentShader: `uniform vec3 uC;void main(){gl_FragColor=vec4(uC,1.);}`,
      }),
    );
  return inks.get(key);
}

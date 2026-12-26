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
/* what night leaves of the light on things that stand about. The hero is left out: he is the one skinned mesh */
export const DIM = {value: new THREE.Color(1, 1, 1)};
function dimmed(s: THREE.WebGLProgramParametersWithUniforms) {
  s.uniforms.uDim = DIM;
  s.fragmentShader =
    'uniform vec3 uDim;\n' +
    s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `#ifndef USE_SKINNING
      outgoingLight*=uDim;
      #endif
      #include <opaque_fragment>`,
    );
}
export function toon(color: THREE.ColorRepresentation, o: ToonLook = {}) {
  const {rim = 0, rimColor = 0x9fdfff, ...rest} = o;
  const m = new THREE.MeshToonMaterial({color, gradientMap: ramp, ...rest});
  if (rim) m.userData.rim = {uRimUp: NIGHT_RIM, uRim: {value: rim}, uRimC: {value: new THREE.Color(rimColor)}};
  m.onBeforeCompile = s => {
    dimmed(s);
    if (!rim) return;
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
  m.customProgramCacheKey = () => (rim ? 'rim' : 'toon');
  return m;
}
/* what the season does to leaves, set by engine/sky/season */
export const LEAF = {uLeaf: {value: new THREE.Color(0x3f8f52)}, uLeafMix: {value: 0}, uBloom: {value: 0}};
/** green parts of a vertex or instance coloured material turn with the season; wood and stone stay. Of the street's
    trees, which are many copies of one toon shape, some come out red or yellow in summer */
export function foliage<M extends THREE.Material>(m: M) {
  const before = m.onBeforeCompile.bind(m),
    street = m.type === 'MeshToonMaterial';
  m.onBeforeCompile = (s, renderer) => {
    before(s, renderer);
    /* toon() has dimmed its own already */
    if (!street) dimmed(s);
    Object.assign(s.uniforms, LEAF);
    if (street)
      s.vertexShader =
        'varying float vKind;varying vec3 vLeaf;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vKind=1.;vLeaf=position;
          #ifdef USE_INSTANCING
          vKind=fract(sin(instanceMatrix[3].z*78.23+instanceMatrix[3].x*12.99)*43758.5);
          #endif`,
        );
    s.fragmentShader =
      'uniform vec3 uLeaf;uniform float uLeafMix,uBloom;\n' +
      (street ? 'varying float vKind;varying vec3 vLeaf;\n' : '') +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      if(diffuseColor.g>diffuseColor.r*1.08){float k=clamp(dot(diffuseColor.rgb,vec3(.3,.56,.14))/max(dot(uLeaf,vec3(.3,.56,.14)),.01),.55,1.6);
        diffuseColor.rgb=mix(diffuseColor.rgb,uLeaf*k,uLeafMix);
        ${
          street
            ? `float clump=step(.35,fract(sin(dot(floor(vLeaf*2.6),vec3(12.9,78.2,37.7)))*43758.5));
        if(vKind<.7)diffuseColor.rgb=mix(diffuseColor.rgb,(vKind<.4?vec3(.82,.1,.04):vec3(1.,.74,.03))*(.8+.4*k*.5),uBloom*(.35+.65*clump));`
            : ''
        }}`,
      );
  };
  m.customProgramCacheKey = () => (street ? 'foliage-street' : 'foliage');
  return m;
}
export const flat = (color: number, o = {}) => new THREE.MeshBasicMaterial({color, ...o});

export const inkK = {value: 0.0025};
/* outlines take no fog of their own; when live weather thickens the air, far ones must sink with what they outline */
export const INK_HAZE = {uHaze: {value: new THREE.Color()}, uHazeD: {value: 0}};
const inks = new Map();
export function inkMat(width = 1, color = PAL.ink) {
  const key = width + '_' + color;
  if (!inks.has(key))
    inks.set(
      key,
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: {uK: inkK, uW: {value: width}, uC: {value: new THREE.Color(color)}, ...INK_HAZE},
        vertexShader: `uniform float uK,uW;varying float vD;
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
      vD=-mv.z;mv.xyz+=vn*uW*uK*min(-mv.z,60.);gl_Position=projectionMatrix*mv;}`,
        fragmentShader: `uniform vec3 uC,uHaze;uniform float uHazeD;varying float vD;void main(){gl_FragColor=vec4(mix(uC,uHaze,1.-exp(-uHazeD*uHazeD*vD*vD)),1.);}`,
      }),
    );
  return inks.get(key);
}

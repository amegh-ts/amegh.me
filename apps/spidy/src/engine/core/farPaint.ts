/* the few paints every far copy is drawn with. What differs from part to part rides on the points: colour, glow,
   light along the outline, ink width, and how it takes the light */
import * as THREE from 'three';
import {DIM, inkMat, LEAF, NIGHT_RIM, toon} from '@/engine/lib/materials';

/** the outlines of inkMat, width and colour taken from each point */
export function farInk() {
  const base = inkMat(1) as THREE.ShaderMaterial;
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: base.uniforms,
    vertexShader:
      'attribute float aW;attribute vec3 aC;varying vec3 vC;\n' +
      base.vertexShader.replace('uW*uK', 'aW*uK').replace('void main(){', 'void main(){vC=aC;'),
    fragmentShader: base.fragmentShader
      .replace('uniform vec3 uC,uHaze;', 'varying vec3 vC;uniform vec3 uHaze;')
      .replace('mix(uC,', 'mix(vC,'),
  });
}

/** one paint for everything else. `aLook`: lit (0 flat, 1 cel, 2 smooth), dimmed at night, turns with the season,
    takes haze. `aOff` turns a point into the corner of a sprite (w 1) or the side of a thin line (w 2, -2) */
export function farPaint(sheet: THREE.Texture, o: THREE.MeshToonMaterialParameters) {
  const gradientMap = (toon(0xffffff) as THREE.MeshToonMaterial).gradientMap,
    size = {value: new THREE.Vector2(1, 1)},
    m = new THREE.MeshToonMaterial({gradientMap, map: sheet, vertexColors: true, ...o});
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, {uDim: DIM, uRimUp: NIGHT_RIM, uSize: size, ...LEAF});
    s.vertexShader =
      'attribute vec3 aEmit;attribute vec4 aRim,aLook,aOff;varying vec3 vEmit;varying vec4 vRim,vLook;' +
      'uniform vec2 uSize;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vEmit=aEmit;vRim=aRim;vLook=aLook;
        if(aOff.w==1.){mvPosition.xy+=aOff.xy;gl_Position=projectionMatrix*mvPosition;}
        else if(aOff.w!=0.){vec4 to=projectionMatrix*modelViewMatrix*vec4(aOff.xyz,1.);
          vec2 d=normalize((to.xy/to.w-gl_Position.xy/gl_Position.w)*uSize);
          gl_Position.xy+=vec2(-d.y,d.x)*sign(aOff.w)/uSize*gl_Position.w;}`,
      );
    s.fragmentShader =
      'varying vec3 vEmit;varying vec4 vRim,vLook;uniform vec3 uDim,uRimC,uLeaf;uniform float uRimUp,uLeafMix;\n' +
      s.fragmentShader
        .replace(
          '#include <lights_toon_pars_fragment>',
          THREE.ShaderChunk.lights_toon_pars_fragment.replace(
            'getGradientIrradiance( geometryNormal, directLight.direction )',
            '(vLook.x>1.5?vec3(saturate(dot(geometryNormal,directLight.direction))):getGradientIrradiance(geometryNormal,directLight.direction))',
          ),
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          if(vLook.z>.5&&diffuseColor.g>diffuseColor.r*1.08){
            float k=clamp(dot(diffuseColor.rgb,vec3(.3,.56,.14))/max(dot(uLeaf,vec3(.3,.56,.14)),.01),.55,1.6);
            diffuseColor.rgb=mix(diffuseColor.rgb,uLeaf*k,uLeafMix);}`,
        )
        .replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = vEmit;')
        .replace(
          '#include <opaque_fragment>',
          `if(vLook.x<.5)outgoingLight=diffuseColor.rgb;
          if(vLook.y>.5)outgoingLight*=uDim;
          if(vRim.a>0.){vec3 V=normalize(vViewPosition);float f=1.-clamp(abs(dot(normal,V)),0.,1.);
            float side=smoothstep(-.15,.35,normal.x+normal.y*.6);float r=smoothstep(.56,.64,f);
            outgoingLight=mix(outgoingLight,mix(vec3(1.,.24,.5),vRim.rgb,side),r*min(1.,vRim.a*(1.+uRimUp*1.3))*(.45+.55*side+uRimUp*.25));}
          #include <opaque_fragment>`,
        )
        .replace(
          '#include <fog_fragment>',
          `vec3 clear=gl_FragColor.rgb;
          #include <fog_fragment>
          if(vLook.w<.5)gl_FragColor.rgb=clear;`,
        );
  };
  m.customProgramCacheKey = () => 'far';
  /* thin lines are a pixel wide whatever is being drawn into */
  m.onBeforeRender = renderer => {
    const into = renderer.getRenderTarget();
    if (into) size.value.set(into.width, into.height);
    else renderer.getDrawingBufferSize(size.value);
  };
  return m;
}

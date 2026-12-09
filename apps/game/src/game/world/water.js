// water.js: the water material shared by the sea, rivers and tanks: swell in the vertex shader, sky reflection, sun glints and shore foam.
import * as THREE from 'three';

export function createWaterMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: {
      uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3) }, uSun: { value: new THREE.Color('#fff4d6') }, uSunI: { value: 1 },
      uSky: { value: new THREE.Color('#5aa0e6') }, uHorizon: { value: new THREE.Color('#cfe6f7') },
      uShallow: { value: new THREE.Color('#58c6c0') }, uDeep: { value: new THREE.Color('#0f4f86') }, uNight: { value: 0 }, ...THREE.UniformsLib.fog,
    },
    vertexShader: `
      attribute float depth; attribute float river; attribute vec2 flow; varying float vRiver; varying vec2 vFlow; varying float vDepth; varying vec3 vW; varying vec3 vN; varying float vCrest;
      uniform float uTime;
      #include <fog_pars_vertex>
      void wave(vec2 p, vec2 d, float wl, float amp, float q, float sp, float k, inout vec3 disp, inout vec2 grad, inout float crest){
        d = normalize(d); float w = 6.2831853 / wl; float ph = dot(d, p) * w + uTime * sp * w;
        float s = sin(ph), c = cos(ph);
        disp.xz += d * q * amp * c * k; disp.y += amp * s * k;
        grad += d * amp * w * c * k; crest += max(s, 0.) * amp * k;
      }
      void main(){
        vDepth = depth; vec3 p = position; vec3 disp = vec3(0.); vec2 grad = vec2(0.); float crest = 0.;
        vRiver = river; vFlow = flow;
        float k = smoothstep(0.05, 2.6, depth) * (1. - 0.93 * river); // a river has ripples, not swell
        wave(p.xz, vec2(1.0, 0.25), 78., 0.42, 0.55, 9.0, k, disp, grad, crest);
        wave(p.xz, vec2(0.8, -0.6), 46., 0.26, 0.5, 7.0, k, disp, grad, crest);
        wave(p.xz, vec2(-0.3, 1.0), 27., 0.14, 0.45, 5.5, k, disp, grad, crest);
        wave(p.xz, vec2(1.0, 0.9), 15., 0.07, 0.4, 4.2, k, disp, grad, crest);
        p += disp; vCrest = crest;
        vN = normalize(vec3(-grad.x, 1.0, -grad.y));
        vW = (modelMatrix * vec4(p, 1.)).xyz; vec4 mvPosition = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      varying float vRiver; varying vec2 vFlow; varying float vDepth; varying vec3 vW; varying vec3 vN; varying float vCrest;
      uniform float uTime; uniform vec3 uSunDir; uniform vec3 uSun; uniform float uSunI; uniform vec3 uSky; uniform vec3 uHorizon; uniform vec3 uShallow; uniform vec3 uDeep; uniform float uNight;
      #include <fog_pars_fragment>
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
      void main(){
        vec3 V = normalize(cameraPosition - vW);
        vec2 q = vW.xz;
        vec2 r1 = vec2(vnoise(q*1.3 + vec2(uTime*0.6, uTime*0.35)), vnoise(q*1.3 + vec2(-uTime*0.4, uTime*0.5) + 7.3)) - 0.5;
        vec2 r2 = vec2(vnoise(q*3.1 + vec2(-uTime*0.9, uTime*0.7)), vnoise(q*3.1 + vec2(uTime*0.8, -uTime*0.6) + 3.1)) - 0.5;
        float calm = smoothstep(0.05, 1.2, vDepth);
        vec3 N = normalize(vN + vec3(r1.x + r2.x*0.5, 0., r1.y + r2.y*0.5) * (0.28 + 0.2*calm));
        float ndv = max(dot(N, V), 0.);
        float fres = (0.04 + 0.96 * pow(1. - ndv, 4.5)) * (1. - 0.45 * vRiver);
        vec3 refl = mix(uHorizon, uSky, clamp(reflect(-V, N).y * 1.6, 0., 1.));
        float rv = vRiver;
        vec2 fl = normalize(vFlow + vec2(1e-4)), ac = vec2(-fl.y, fl.x);
        vec2 qr = vec2(dot(q, fl) - uTime * 1.5, dot(q, ac)); // moves with the current
        float st1 = vnoise(vec2(qr.x * 0.22, qr.y * 2.2)), st2 = vnoise(vec2(qr.x * 0.6 + 9., qr.y * 4.6)), strk = st1 * st2; // streaks stretched along the current
        N = normalize(N + vec3(ac.x, 0., ac.y) * (st1 - 0.5) * 0.35 * rv);
        float dn = clamp(vDepth / 3.6, 0., 1.);
        vec3 bodyRiver = mix(vec3(0.33, 0.42, 0.28), vec3(0.16, 0.26, 0.22), clamp(vDepth / 0.9, 0., 1.)) * (0.9 + 0.2 * st1); // murky green-brown
        vec3 body = mix(mix(uShallow, uDeep, pow(dn, 0.6)), bodyRiver, rv);
        vec3 col = mix(body, refl, clamp(fres * 1.1, 0., 0.92));
        vec3 L = normalize(uSunDir); vec3 Hh = normalize(L + V);
        float spec = pow(max(dot(N, Hh), 0.), 260.) * 2.2 + pow(max(dot(N, Hh), 0.), 28.) * 0.22;
        col += uSun * spec * uSunI * (1. - uNight * 0.85) * (1. - 0.6 * vRiver);
        float breaker = smoothstep(0.55, 0.9, vCrest) * smoothstep(1.0, 3.0, vDepth) * (0.4 + 0.6 * vnoise(q * 0.9 + uTime * 0.3));
        float shore = smoothstep(0.9, 0.0, vDepth);
        float lines = smoothstep(0.55, 0.95, sin(vDepth * 7.0 - uTime * 1.7 + vnoise(q * 0.5) * 3.0) * 0.5 + 0.5) * smoothstep(1.0, 0.1, vDepth);
        float lace = vnoise(q * 2.4 + uTime * 0.25);
        float foam = clamp(breaker * 0.8 + (shore * 0.55 + lines * 0.55) * (0.55 + 0.6 * lace), 0., 1.);
        foam *= 1. - 0.9 * rv;
        float flowFoam = smoothstep(0.7, 0.95, strk * 1.9) * rv * (0.15 + 0.35 * (1. - smoothstep(0., 0.6, vDepth))); // pale streaks along the current, more at the banks
        col = mix(col, vec3(0.96, 0.98, 1.0), clamp(foam + flowFoam * 0.55, 0., 1.));
        col *= mix(1., 0.3, uNight);
        float alpha = mix(mix(0.5, 0.97, pow(dn, 0.5)), mix(0.82, 0.96, clamp(vDepth / 0.5, 0., 1.)), rv) + fres * 0.15 + foam * 0.3;
        gl_FragColor = vec4(col, clamp(alpha, 0., 1.));
        #include <fog_fragment>
      }`,
  });
}

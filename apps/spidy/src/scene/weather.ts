/* night weather: rain around the camera, and his own light thrown on the clouds */
import * as THREE from 'three';
import {canvasTex, rnd} from './toon';

export function makeRain(scene: THREE.Scene, mobile: boolean) {
  const n = mobile ? 420 : 900, seed = new Float32Array(n * 6), end = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const p = [rnd(), rnd(), rnd()]; seed.set(p, i * 6); seed.set(p, i * 6 + 3); end[i * 2 + 1] = 1; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(seed, 3)); g.setAttribute('end', new THREE.BufferAttribute(end, 1));
  const m = new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {uT: {value: 0}, uCam: {value: new THREE.Vector3()}, uAmount: {value: 0}, uSlant: {value: new THREE.Vector3()}},
    /* every drop lives in a box that travels with the camera and wraps around */
    vertexShader: `attribute float end;uniform float uT;uniform vec3 uCam,uSlant;varying float vA;
      void main(){vec3 box=vec3(26.,22.,26.);float speed=26.+8.*fract(position.x*17.);vec3 p=position*box;p.y-=uT*speed;p.x-=uT*3.;
        p=mod(p-uCam,box)-box*.5+uCam;p+=end*(vec3(.09,.75,0.)*(1.+.6*fract(position.z*13.))+uSlant);
        vec4 mv=viewMatrix*vec4(p,1.);float d=-mv.z;vA=smoothstep(1.2,3.5,d)*(1.-smoothstep(9.,13.,d))*(.35+.65*end);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float uAmount;varying float vA;void main(){gl_FragColor=vec4(1.,.86,.86,vA*uAmount*.62);}`});
  const lines = new THREE.LineSegments(g, m); lines.frustumCulled = false; lines.renderOrder = 4; scene.add(lines);
  return (amount: number, time: number, camera: THREE.Camera, speed: THREE.Vector3) => {
    lines.visible = amount > .02; if (!lines.visible) return;
    m.uniforms.uT.value = time; m.uniforms.uAmount.value = amount; m.uniforms.uCam.value.copy(camera.position);
    m.uniforms.uSlant.value.copy(speed).multiplyScalar(-.018);
  };
}

/* the round light with his spider in it, and the beam that carries it up from a far roof */
export function makeSignal(scene: THREE.Scene, stop: number[]) {
  const tex = canvasTex(512, 512, g => {
    g.translate(256, 256);
    const r = g.createRadialGradient(0, 0, 60, 0, 0, 250); r.addColorStop(0, 'rgba(255,240,222,1)'); r.addColorStop(.72, 'rgba(255,196,170,.96)'); r.addColorStop(.8, 'rgba(255,120,104,.5)'); r.addColorStop(1, 'rgba(255,60,60,0)');
    g.fillStyle = r; g.fillRect(-256, -256, 512, 512);
    g.fillStyle = g.strokeStyle = '#000'; g.lineCap = g.lineJoin = 'round';
    g.beginPath(); g.ellipse(0, 34, 34, 56, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(0, -36, 25, 27, 0, 0, 7); g.fill();
    g.lineWidth = 13;
    for (const s of [-1, 1]) for (const [ax, ay, bx, by, cx, cy] of [[14, -40, 62, -92, 74, -150], [20, -22, 96, -58, 142, -92], [22, 4, 98, 22, 146, 74], [18, 22, 66, 76, 80, 146]]) { g.beginPath(); g.moveTo(s * ax, ay); g.lineTo(s * bx, by); g.lineTo(s * cx, cy); g.stroke(); }
  });
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(36, 34), new THREE.MeshBasicMaterial({map: tex, transparent: true, depthWrite: false, fog: false, opacity: 0, blending: THREE.AdditiveBlending}));
  const from = new THREE.Vector3(stop[0] - 9, stop[1] - 14, stop[2] - 150), to = new THREE.Vector3(stop[0] - 15, stop[1] + 40, stop[2] - 218);
  disc.position.copy(to); disc.renderOrder = -1; scene.add(disc);
  const way = to.clone().sub(from), cone = new THREE.CylinderGeometry(14, .8, way.length(), 40, 1, true); cone.translate(0, way.length() / 2, 0);
  const light = new THREE.Mesh(cone, new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: {uA: {value: 0}},
    vertexShader: 'varying vec2 vUv;varying float vF;void main(){vUv=uv;vec4 p=modelViewMatrix*vec4(position,1.);vF=abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz)));gl_Position=projectionMatrix*p;}',
    fragmentShader: 'uniform float uA;varying vec2 vUv;varying float vF;void main(){float a=(1.-vUv.y*.8)*smoothstep(0.,.55,vF);gl_FragColor=vec4(vec3(1.,.42,.36)*a*uA,1.);}'}));
  light.position.copy(from); light.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()); light.renderOrder = -1; scene.add(light);
  return (shown: number, time: number) => {
    const near = Math.max(0, 1 - Math.abs(shown - 6) * 1.5), on = near * near * (3 - 2 * near);
    disc.visible = light.visible = on > .01; if (!disc.visible) return;
    /* an old lamp: steady, with a small shiver */
    const shiver = 1 - .05 * Math.max(0, Math.sin(time * 9) * Math.sin(time * 2.7));
    disc.lookAt(stop[0], stop[1], stop[2] + 12); disc.rotateZ(Math.sin(time * .35) * .05);
    disc.material.opacity = on * .9 * shiver; light.material.uniforms.uA.value = on * .3 * shiver;
  };
}

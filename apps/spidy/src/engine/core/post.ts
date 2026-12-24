/* the finished picture goes through one more pass: print dots, speed lines, and the two transitions */
import * as THREE from 'three';
import postShader from '@/engine/shaders/post.frag.glsl?raw';

export type Post = ReturnType<typeof makePost>;

export function makePost(renderer: THREE.WebGLRenderer, mobile: boolean) {
  const now = new THREE.WebGLRenderTarget(4, 4, {samples: mobile ? 2 : 4}),
    old = new THREE.WebGLRenderTarget(4, 4, {depthBuffer: false});
  const uniforms = {
    tD: {value: now.texture},
    tOld: {value: old.texture as THREE.Texture | null},
    uRes: {value: new THREE.Vector2()},
    uR: {value: 1},
    uSpeed: {value: 0},
    uTime: {value: 0},
    uWipe: {value: 0},
    uPull: {value: 0},
    uPortal: {value: 0},
    uSide: {value: 1},
    uSplit: {value: 0},
    uFocus: {value: new THREE.Vector2(0.5, 0.5)},
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: postShader,
    depthTest: false,
    depthWrite: false,
  });
  const sheet = new THREE.Scene(),
    eye = new THREE.Camera();
  sheet.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

  const draw = (scene: THREE.Scene, camera: THREE.Camera, target: THREE.WebGLRenderTarget | null = null) => {
    renderer.setRenderTarget(now);
    renderer.render(scene, camera);
    renderer.setRenderTarget(target);
    renderer.render(sheet, eye);
    renderer.setRenderTarget(null);
  };
  return {
    uniforms,
    draw,
    /** keeps the picture on screen as it is, for the spider to carry off */
    keep(scene: THREE.Scene, camera: THREE.Camera) {
      uniforms.uPull.value = uniforms.uWipe.value = 0;
      uniforms.tOld.value = null;
      draw(scene, camera, old);
      uniforms.tOld.value = old.texture;
    },
    resize(width: number, height: number, ratio: number) {
      now.setSize(Math.round(width * ratio), Math.round(height * ratio));
      old.setSize(now.width, now.height);
      uniforms.uRes.value.set(width * ratio, height * ratio);
      uniforms.uR.value = ratio;
    },
    dispose() {
      now.dispose();
      old.dispose();
      material.dispose();
    },
  };
}

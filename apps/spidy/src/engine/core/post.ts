/* the finished picture goes through one more pass: print dots, speed lines, and the two transitions */
import * as THREE from 'three';
import postShader from '@/engine/shaders/post.frag.glsl?raw';
import {U} from '@/engine/sky/uniforms';
import {compiled} from './warm';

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
    /* the season's tone, set by engine/sky */
    uGradeLow: U.uGradeLow,
    uGradeHigh: U.uGradeHigh,
    uGrade: U.uGrade,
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
    /** the print pass's own program, made ready ahead of the first picture */
    warm: () => compiled(renderer, sheet, eye),
    /** one finished picture of its own size, handed back as pixels, transitions left out. The screen is not touched */
    read(scene: THREE.Scene, camera: THREE.Camera, width: number, height: number) {
      const flat = new THREE.WebGLRenderTarget(width, height, {samples: mobile ? 2 : 4}),
        done = new THREE.WebGLRenderTarget(width, height, {depthBuffer: false}),
        kept = Object.fromEntries(Object.entries(uniforms).map(([k, u]) => [k, u.value]));
      uniforms.tD.value = flat.texture;
      uniforms.uRes.value = new THREE.Vector2(width, height);
      uniforms.uR.value = height / 900;
      uniforms.uWipe.value = uniforms.uPull.value = uniforms.uSplit.value = 0;
      renderer.setRenderTarget(flat);
      renderer.render(scene, camera);
      renderer.setRenderTarget(done);
      renderer.render(sheet, eye);
      const raw = new Uint8Array(width * height * 4);
      renderer.readRenderTargetPixels(done, 0, 0, width, height, raw);
      renderer.setRenderTarget(null);
      for (const [k, u] of Object.entries(uniforms)) u.value = kept[k] as never;
      flat.dispose();
      done.dispose();
      /* the card counts rows from below */
      const out = new ImageData(width, height),
        row = width * 4;
      for (let y = 0; y < height; y++) out.data.set(raw.subarray((height - 1 - y) * row, (height - y) * row), y * row);
      return out;
    },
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

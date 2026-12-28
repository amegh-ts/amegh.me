/* the finished picture goes through one more pass: print dots, speed lines, and the two transitions */
import * as THREE from 'three';
import {MOON} from '@/engine/sky/day';
import postShader from '@/engine/shaders/post.frag.glsl?raw';
import {U} from '@/engine/sky/uniforms';
import {compiled} from './warm';

/** off: it softened the things that stand at the foot of the picture (stars, ladders) */
const TILT = 0;

export type Post = ReturnType<typeof makePost>;
/** `lite`: grade, vignette and halftone alone. `cine`: everything, and what the picture's depth allows */
export type Finish = 'full' | 'lite' | 'cine';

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
    /* tilt-shift: 0 off, 1 the soft picture alone at the top and foot */
    uTilt: {value: TILT},
    uFocus: {value: new THREE.Vector2(0.5, 0.5)},
    /* the shafts of light: the sun's or the moon's place on screen and how strong, and their colour */
    uShaft: {value: new THREE.Vector3()},
    uShaftC: {value: new THREE.Color()},
    /* the top tier alone reads these: depth, the camera's planes, pixels a unit covers at a distance of one, where his
       head is (and how large, in screen heights), and the colour of the air */
    tDepth: {value: null as THREE.Texture | null},
    uClip: {value: new THREE.Vector2(0.3, 1500)},
    uProj: {value: 1},
    uHead: {value: new THREE.Vector3()},
    uAir: U.uFog,
    /* the season's tone, set by engine/sky */
    uGradeLow: U.uGradeLow,
    uGradeHigh: U.uGradeHigh,
    uGrade: U.uGrade,
  };
  const quad = new THREE.PlaneGeometry(2, 2),
    eye = new THREE.Camera();
  const pass = (defines: Record<string, string>) => {
    const material = new THREE.ShaderMaterial({
      uniforms,
      defines,
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: postShader,
      depthTest: false,
      depthWrite: false,
    });
    const sheet = new THREE.Scene();
    sheet.add(new THREE.Mesh(quad, material));
    return {sheet, material};
  };
  const passes = {full: pass({}), lite: pass({LITE: ''}), cine: pass({CINE: ''})},
    {sheet} = passes.full;
  /* each of the other two has a target of its own, made at its first picture and given back when its tier is left.
     Lite smooths no edges, as the machine did without this pass; only the top tier keeps the depth */
  const own: Partial<Record<Finish, THREE.WebGLRenderTarget>> = {};
  const target = (kind: Finish) => {
    if (kind === 'full') return now;
    return (own[kind] ||= new THREE.WebGLRenderTarget(
      now.width,
      now.height,
      kind === 'lite' ? {} : {samples: now.samples, depthTexture: new THREE.DepthTexture(now.width, now.height)},
    ));
  };
  const drop = (kind: 'lite' | 'cine') => {
    own[kind]?.depthTexture?.dispose();
    own[kind]?.dispose();
    delete own[kind];
  };

  const way = new THREE.Vector3(),
    ahead = new THREE.Vector3();
  /** where the light in the sky stands in this picture; no strength when it is out of it or clouded over */
  const shafts = (camera: THREE.Camera) => {
    const moon = U.uMoon.value,
      at = uniforms.uShaft.value;
    if (moon > 0) way.set(...MOON).normalize();
    else way.copy(U.uSun.value);
    const inFront = way.dot(camera.getWorldDirection(ahead)) > 0;
    way.multiplyScalar(500).add(camera.position).project(camera);
    const off = Math.max(Math.abs(way.x), Math.abs(way.y)),
      seen = inFront ? 1 - THREE.MathUtils.smoothstep(off, 0.9, 1.15) : 0,
      /* the sun is up all day; its shafts are strong only when it is warm and low, or in mist */
      low = Math.abs(U.uRake.value),
      power = moon > 0 ? 0.35 * moon : U.uShine.value * (0.18 + 0.32 * low + 0.5 * U.uMist.value);
    at.set((way.x + 1) / 2, (way.y + 1) / 2, seen * Math.min(0.42, power) * (1 - U.uCover.value));
    if (moon > 0) uniforms.uShaftC.value.setRGB(0.55, 0.62, 0.95);
    else uniforms.uShaftC.value.copy(U.uGlow.value);
  };

  const draw = (
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    into: THREE.WebGLRenderTarget | null = null,
    kind: Finish = 'full',
  ) => {
    const from = target(kind);
    uniforms.tD.value = from.texture;
    uniforms.tDepth.value = from.depthTexture;
    uniforms.uClip.value.set(camera.near, camera.far);
    uniforms.uProj.value = from.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    renderer.setRenderTarget(from);
    renderer.render(scene, camera);
    if (kind !== 'lite') shafts(camera);
    renderer.setRenderTarget(into);
    renderer.render(passes[kind].sheet, eye);
    renderer.setRenderTarget(null);
  };
  return {
    uniforms,
    draw,
    /** the print pass's own programs, made ready ahead of the first picture */
    warm: () =>
      Promise.all(
        (mobile ? [passes.full, passes.lite] : Object.values(passes)).map(p => compiled(renderer, p.sheet, eye)),
      ),
    /** gives back what the tiers not in use were drawing into */
    keepOnly(kind: Finish) {
      if (kind !== 'lite') drop('lite');
      if (kind !== 'cine') drop('cine');
    },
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
      shafts(camera);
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
    keep(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
      uniforms.uPull.value = uniforms.uWipe.value = 0;
      uniforms.tOld.value = null;
      draw(scene, camera, old);
      uniforms.tOld.value = old.texture;
    },
    resize(width: number, height: number, ratio: number) {
      now.setSize(Math.round(width * ratio), Math.round(height * ratio));
      old.setSize(now.width, now.height);
      Object.values(own).forEach(t => t.setSize(now.width, now.height));
      uniforms.uRes.value.set(width * ratio, height * ratio);
      uniforms.uR.value = ratio;
    },
    dispose() {
      now.dispose();
      old.dispose();
      drop('lite');
      drop('cine');
      quad.dispose();
      Object.values(passes).forEach(p => p.material.dispose());
    },
  };
}

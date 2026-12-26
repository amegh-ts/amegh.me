/* what happens to the picture after the scene is drawn. One plain pass serves the low and medium levels and the first
   picture; the full level's pass, with its extra outputs, is made and compiled later */
import * as THREE from 'three/webgpu';
import {
  float,
  hash,
  mix,
  mrt,
  normalView,
  output,
  pass,
  renderOutput,
  screenCoordinate,
  screenUV,
  uniform,
  vec2,
  vec3,
  vec4,
  velocity,
  metalness,
  roughness,
  sample,
  packNormalToRGB,
  unpackRGBToNormal,
} from 'three/tsl';
import {ao} from 'three/examples/jsm/tsl/display/GTAONode.js';
import {ssr} from 'three/examples/jsm/tsl/display/SSRNode.js';
import {traa} from 'three/examples/jsm/tsl/display/TRAANode.js';
import {bloom} from 'three/examples/jsm/tsl/display/BloomNode.js';
import {gaussianBlur} from 'three/examples/jsm/tsl/display/GaussianBlurNode.js';
import {LIVE, type World} from './world';

export type Drawn = 'full' | 'medium' | 'low';
/** draws once without waiting on any program the drawing still lacks, and resolves when they are all made */
export type Warm = (draw: () => void) => Promise<void>;

export function makePost(world: World) {
  const {renderer, scene, camera} = world,
    time = uniform(0),
    upView = uniform(new THREE.Vector3(0, 1, 0)),
    /* what arrives after the first picture comes in gradually */
    glow = uniform(0),
    extra = uniform(0);

  /* tone map, then the lens: darker corners and a little grain */
  const finish = (hdr: THREE.Node<'vec3'>) => {
    const flat = renderOutput(vec4(hdr, 1)).rgb,
      /* AgX is soft: give back some contrast and colour, as a film grade does */
      curved = mix(flat, flat.mul(flat).mul(vec3(3).sub(flat.mul(2))), 0.3),
      graded = mix(vec3(curved.dot(vec3(0.2126, 0.7152, 0.0722))), curved, 1.2).clamp(0, 1),
      edge = screenUV.sub(0.5).mul(vec2(1, 0.9)).length(),
      vignette = edge.smoothstep(0.38, 0.82).mul(0.34).oneMinus(),
      noise = hash(screenCoordinate.x.add(screenCoordinate.y.mul(4096)).add(time.mul(61).floor().mul(7919))).sub(0.5),
      pipeline = new THREE.RenderPipeline(renderer);
    pipeline.outputColorTransform = false;
    pipeline.outputNode = vec4(graded.mul(vignette).add(vec3(noise.mul(0.022))), 1);
    return pipeline;
  };

  const plain = pass(scene, camera, {samples: world.bare ? 0 : 4}),
    seen = plain.getTextureNode('output');
  const made: Partial<Record<Drawn, THREE.RenderPipeline>> = {low: finish(seen.rgb)};

  function fullPass() {
    const scenePass = pass(scene, camera, {samples: 0});
    scenePass.setMRT(mrt({output, normal: packNormalToRGB(normalView), velocity, surface: vec2(metalness, roughness)}));
    scenePass.getTexture('normal').type = THREE.UnsignedByteType;
    scenePass.getTexture('surface').type = THREE.UnsignedByteType;
    return scenePass;
  }
  function full(scenePass: ReturnType<typeof fullPass>) {
    const beauty = scenePass.getTextureNode('output'),
      depth = scenePass.getTextureNode('depth'),
      surface = scenePass.getTextureNode('surface'),
      packed = scenePass.getTextureNode('normal'),
      normal = sample(at => unpackRGBToNormal(packed.sample(at))),
      speed = scenePass.getTextureNode('velocity');
    const occlusion = ao(depth, normal, camera);
    occlusion.resolutionScale = 0.5;
    occlusion.radius.value = 0.55;
    occlusion.thickness.value = 0.8;
    occlusion.samples.value = 8;
    const mirror = ssr(beauty, depth, normal, {
      metalnessNode: surface.r,
      roughnessNode: surface.g,
      reflectNonMetals: true,
      camera,
    });
    mirror.resolutionScale = 0.5;
    mirror.maxDistance.value = 7;
    mirror.thickness.value = 0.12;
    mirror.quality.value = 0.6;
    /* only level water and polished flats mirror the scene: on walls, steps and rough ground a screen march tears
       into blocks, and the environment map already serves them */
    const level = normal.sample(screenUV).dot(upView).smoothstep(0.93, 0.985),
      gloss = surface.g.smoothstep(0.035, 0.14).oneMinus(),
      weight = gloss.mul(level).mul(0.55).mul(extra),
      shade = mix(float(1), occlusion.getTextureNode().r, extra.mul(0.85)),
      lit = vec4(beauty.rgb.mul(shade).add(mirror.rgb.mul(weight)), 1);
    const steady = traa(lit, depth, speed, camera);
    /* only the far city goes a little soft */
    const soft = gaussianBlur(steady, null, 3, {resolutionScale: 0.5}),
      far = scenePass.getViewZNode().negate().smoothstep(110, 520).mul(0.85).mul(extra),
      deep = depth.r.lessThan(0.999999).select(far, 0),
      shown = mix(steady.rgb, soft.rgb, deep);
    return finish(shown.add(bloom(vec4(shown, 1), 0.34, 0.55, 1.0).rgb));
  }

  const making: Partial<Record<Drawn, Promise<void>>> = {};
  return {
    /** the scene's programs for the plain pass, compiled aside without holding the page */
    compile: () => plain.compileAsync(renderer),
    /** makes a level's pipeline with all its programs, aside; only then does `has` say it can be drawn */
    prepare(level: Drawn, warm: Warm): Promise<void> {
      if (made[level]) return Promise.resolve();
      return (making[level] ??= (async () => {
        let pipeline;
        if (level === 'medium') pipeline = finish(seen.rgb.add(bloom(seen, 0.32, 0.5, 1.0).rgb.mul(glow)));
        else {
          const scenePass = fullPass();
          await scenePass.compileAsync(renderer);
          performance.mark('sample:mrt');
          pipeline = full(scenePass);
        }
        await warm(() => pipeline.render());
        made[level] = pipeline;
      })());
    },
    has: (level: Drawn) => !!made[level],
    render(level: Drawn, dt: number) {
      time.value = LIVE.time.value;
      upView.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);
      if (level !== 'low') glow.value = Math.min(1, glow.value + dt / 1.2);
      if (level === 'full') extra.value = Math.min(1, extra.value + dt / 1.2);
      made[level]!.render();
    },
    dispose: () => Object.values(made).forEach(p => p.dispose()),
  };
}

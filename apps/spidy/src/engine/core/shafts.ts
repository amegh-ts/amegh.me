/* shafts of sunlight and shade in the air, for the desktop's finishing pass alone. Each pixel's line of sight is walked
   through the sun's own shadow map at a third of the size, smoothed, and laid back over the picture by depth */
import * as THREE from 'three/webgpu';
import {
  abs,
  cameraFar,
  cameraNear,
  dot,
  exp,
  float,
  floor,
  Fn,
  getViewPosition,
  interleavedGradientNoise,
  length,
  Loop,
  max,
  min,
  mix,
  perspectiveDepthToViewZ,
  pow,
  reference,
  screenCoordinate,
  screenUV,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec4,
} from 'three/tsl';
import type {Node} from 'three/webgpu';
import {U} from '@/engine/sky/uniforms';
import {CINE} from '@/engine/core/grade';
import {look} from '@/engine/core/shared';
import {sample} from '@/engine/look/sample';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;

const SCALE = 1 / 3,
  STEPS = 14,
  /** how far down a line of sight the air is looked at */ REACH = 60,
  /** the share of the air taken to be in the sun: more than this brightens, less darkens, so the picture as a whole
      keeps its brightness */
  USUAL = 0.62,
  GLOW = 0.02,
  SHADE = 0.03,
  DEEPEST = 0.3,
  /* the lighting sample's: further, and only what the sun lights in the air is added, so that the beams keep their
     shape */
  LONG = {steps: 16, reach: 150, glow: 0.0022, sharp: 3};

/** `still`: the lighting sample's shadow node for what is beyond the near map */
export function makeShafts(
  sun: THREE.DirectionalLight,
  depth: THREE.DepthTexture,
  camera: THREE.PerspectiveCamera,
  still?: unknown,
) {
  type Still = {shadow: THREE.DirectionalLightShadow; shadowMap: THREE.RenderTarget};
  const wide = still as {maps: [Still, Still]; turn: Node<'float'>} | undefined,
    reach = wide ? LONG.reach : REACH,
    steps = wide ? LONG.steps : STEPS,
    glow = uniform(wide ? LONG.glow : GLOW),
    /** for tests: the beams' own term alone */
    only = uniform(0),
    /* above 1, thin air adds little and a beam's heart a lot, so beams stand apart */
    sharp = uniform(wide ? LONG.sharp : 1);
  const options = {type: THREE.HalfFloatType, depthBuffer: false},
    marched = new THREE.RenderTarget(1, 1, options),
    smoothed = new THREE.RenderTarget(1, 1, options);

  const uStrength = uniform(0),
    uColour = uniform(new THREE.Color()),
    uTexel = uniform(new THREE.Vector2(1, 1)),
    uSize = uniform(new THREE.Vector2(1, 1)),
    uProjInv = uniform(camera.projectionMatrixInverse),
    uWorld = uniform(camera.matrixWorld),
    uEye = uniform(new THREE.Vector3()),
    uToSun = uniform(new THREE.Vector3(0, 1, 0)),
    uShadow = uniform(sun.shadow.matrix),
    uBias = reference('bias', 'float', sun.shadow);
  const sunMap = texture(sun.shadow.map!.depthTexture!),
    sceneDepth = texture(depth),
    farMaps = wide?.maps.map(m => ({
      depth: texture(m.shadowMap.depthTexture!),
      to: uniform(m.shadow.matrix),
    }));
  /* how far ahead of the camera the thing drawn at a place is. The planes are read from uniforms of the scene's camera:
     in these passes the camera that draws is the flat one of the sheet */
  const near = reference('near', 'float', camera) as unknown as typeof cameraNear,
    far = reference('far', 'float', camera) as unknown as typeof cameraFar;
  const ahead = (at: V2): F => perspectiveDepthToViewZ(sceneDepth.sample(at).r, near, far).negate();

  const march = Fn(() => {
    const view = getViewPosition(screenUV, sceneDepth.sample(screenUV).r, uProjInv) as V3,
      whole = length(view),
      way = uWorld.mul(vec4(view, 1)).xyz.sub(uEye).div(whole),
      len = min(whole, reach),
      /* each pixel starts its walk elsewhere: fewer steps, and the grain is smoothed away after */
      offset = interleavedGradientNoise(screenCoordinate.xy),
      sum = float(0).toVar();
    Loop(steps, ({i}: {i: Node<'int'>}) => {
      const t = float(i).add(offset).div(steps).mul(len),
        p = uEye.add(way.mul(t)),
        s = uShadow.mul(vec4(p, 1)).xyz,
        at = vec2(s.x, s.y.oneMinus()),
        z = s.z.add(uBias),
        edge = min(min(at.x, at.x.oneMinus()), min(at.y, at.y.oneMinus())),
        /* fades to nothing at the map's edge, so its box is never seen */
        inside = smoothstep(0, wide ? 0.05 : 0.2, edge).mul(smoothstep(0.92, 1, z).oneMinus()),
        air = smoothstep(2, 10, t)
          .mul(smoothstep(reach * 0.65, reach, t).oneMinus())
          .mul(exp(max(p.y, 0).mul(wide ? -0.012 : -0.022)));
      if (wide) {
        /* lit only where neither map has something in the way */
        const [one, two] = farMaps!.map(map => {
            const q = map.to.mul(vec4(p, 1)).xyz,
              to = vec2(q.x, q.y.oneMinus()),
              rim = min(min(to.x, to.x.oneMinus()), min(to.y, to.y.oneMinus()));
            return {held: smoothstep(0, 0.05, rim), open: map.depth.sample(to).compare(q.z.sub(0.0006)).r};
          }),
          held = mix(one!.held, two!.held, wide.turn),
          open = mix(one!.open, two!.open, wide.turn),
          close = mix(float(1), sunMap.sample(at).compare(z).r, inside),
          lit = min(close, mix(float(1), open, held));
        sum.addAssign(lit.mul(held).mul(air));
      } else {
        const lit = sunMap.sample(at).compare(z).r;
        sum.addAssign(lit.sub(USUAL).mul(inside).mul(air));
      }
    });
    /* a little more when looked at toward the sun */
    const toward = pow(max(dot(way, uToSun), 0), wide ? 4 : 3)
      .mul(wide ? 2.4 : 0.9)
      .add(wide ? 0.25 : 0.85);
    return vec4(sum.mul(len).div(steps).mul(toward), ahead(screenUV), 0, 1);
  });

  /* nine taps that do not cross an edge in depth */
  const small = texture(marched.texture);
  const blur = Fn(() => {
    const mid = small.sample(screenUV),
      sum = float(0).toVar(),
      share = float(0).toVar();
    for (let y = -1; y <= 1; y++)
      for (let x = -1; x <= 1; x++) {
        const tap = small.sample(screenUV.add(vec2(x, y).mul(uTexel).mul(1.6))),
          w = exp(abs(tap.g.sub(mid.g)).div(mid.g.mul(0.06).add(0.2)).negate()).mul(x || y ? 0.7 : 1);
        sum.addAssign(tap.r.mul(w));
        share.addAssign(w);
      }
    return vec4(sum.div(share), mid.g, 0, 1);
  });

  const material = (of: Node) => {
    const m = new THREE.NodeMaterial();
    m.fragmentNode = of as Node<'vec4'>;
    return m;
  };
  const marching = material(march()),
    blurring = material(blur()),
    sheet = new THREE.QuadMesh(marching);

  const soft = texture(smoothed.texture);
  /* the four small pixels round a full one, weighted toward those at its own depth: nothing bleeds round his outline */
  const apply = (hdr: V3): V3 =>
    Fn(() => {
      const here = ahead(screenUV),
        cell = screenUV.mul(uSize).sub(0.5),
        base = floor(cell),
        part = cell.sub(base),
        sum = float(0).toVar(),
        share = float(0).toVar();
      for (let y = 0; y <= 1; y++)
        for (let x = 0; x <= 1; x++) {
          const tap = soft.sample(base.add(vec2(x + 0.5, y + 0.5)).mul(uTexel)),
            w = (x ? part.x : part.x.oneMinus())
              .mul(y ? part.y : part.y.oneMinus())
              .add(0.02)
              .div(abs(tap.g.sub(here)).div(here.mul(0.05).add(0.1)).add(0.05));
          sum.addAssign(tap.r.mul(w));
          share.addAssign(w);
        }
      const v = sum.div(share).mul(uStrength),
        shade = min(max(v.negate(), 0).mul(SHADE), DEEPEST);
      /* the open sky is bright already */
      const open = wide ? smoothstep(150, 400, here).mul(0.5).oneMinus() : float(1),
        air = uColour.mul(pow(max(v, 0).mul(glow), sharp)).mul(open);
      return mix(hdr.mul(shade.oneMinus()).add(air), air, only);
    })() as unknown as V3;

  const ramp = THREE.MathUtils.smoothstep,
    size = new THREE.Vector2();
  /** for tests: scales the strength */
  const test = {scale: 1, strength: 0, glow, only, sharp};
  if (import.meta.env.DEV) Object.assign(window, {__shafts: test});

  /** 0 under cloud, in heavy rain and by night; more when the sun stands low, and in mist */
  const strength = () =>
    Math.min(1, look.sunPower / 5) *
    /* a high sun fills the air evenly, which only looks like milk: the beams belong to the low one */
    THREE.MathUtils.lerp(0.35 + 1.15 * look.golden, (0.06 + 3 * look.golden) * sample.beams, wide ? sample.weight : 0) *
    (1 + 0.5 * U.uMist.value) *
    (1 - ramp(U.uCover.value, 0.3, 0.7)) *
    (1 - ramp(U.uRain.value, 0.1, 0.5)) *
    (1 - ramp(U.uDarkness.value, 0.62, 0.78)) *
    (CINE ? 1.6 : 1) *
    test.scale;

  return {
    apply,
    /** `always`: draw even with nothing to show, so that the programs are made before they are needed */
    render(renderer: THREE.WebGPURenderer, width: number, height: number, always: boolean) {
      const map = sun.shadow.map?.depthTexture;
      const s = map ? strength() : 0;
      uStrength.value = test.strength = s;
      if (!map || (s < 0.01 && !always)) return;
      size.set(Math.max(1, Math.round(width * SCALE)), Math.max(1, Math.round(height * SCALE)));
      if (size.x !== marched.width || size.y !== marched.height) {
        marched.setSize(size.x, size.y);
        smoothed.setSize(size.x, size.y);
        uSize.value.copy(size);
        uTexel.value.set(1 / size.x, 1 / size.y);
      }
      sunMap.value = map;
      uColour.value.copy(look.sun);
      uEye.value.setFromMatrixPosition(camera.matrixWorld);
      uToSun.value.copy(sun.position).sub(sun.target.position).normalize();
      sheet.material = marching;
      renderer.setRenderTarget(marched);
      sheet.render(renderer);
      sheet.material = blurring;
      renderer.setRenderTarget(smoothed);
      sheet.render(renderer);
    },
    dispose() {
      marched.dispose();
      smoothed.dispose();
      marching.dispose();
      blurring.dispose();
    },
  };
}

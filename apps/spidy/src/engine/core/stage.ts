/* renderer, camera and light on three's WebGPURenderer, which falls back to WebGL 2 by itself.
   The site keeps writing its colours into `soft`, `key` and `fog` as before. Those two lights are not in the scene:
   once a frame the physical lights are worked out from them (see `post.ts`) */
import * as THREE from 'three/webgpu';
import {cameraPosition, exp, float, fog as fogOf, positionWorld, uniform} from 'three/tsl';
import {phaseNow} from '@/engine/sky/day';
import {U} from '@/engine/sky/uniforms';
import {CINE, DEEP} from '@/engine/core/grade';
import {live, look, setLook} from '@/engine/core/shared';
import {sample, turnSun} from '@/engine/look/sample';
import {drawPoints} from '@/engine/lib/points';
import {showStill} from './still';

/* this module is in the first of the app's code to run, well before the city is made */
showStill();

export function makeStage(canvas: HTMLCanvasElement, mobile: boolean) {
  THREE.ColorManagement.enabled = true;
  const renderer = new THREE.WebGPURenderer({canvas, antialias: false, powerPreference: 'high-performance'});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.info.autoReset = false;
  /* the city asks for this before the engine has started */
  const initTexture = renderer.initTexture.bind(renderer);
  renderer.initTexture = (t: THREE.Texture) => {
    if (renderer.hasInitialized()) initTexture(t);
  };
  /* a lost device is told to the page as a lost context is */
  /* this engine has no 'given back' for a lost device: the page is loaded again, once it has run a while, so a device
     that cannot be had never makes it loop */
  const since = performance.now();
  renderer.onDeviceLost = () => {
    /* on the WebGL 2 fallback the canvas says so itself, and says when it has it back */
    if (!(renderer.backend as {isWebGPUBackend?: boolean}).isWebGPUBackend) return;
    canvas.dispatchEvent(new Event('webglcontextlost', {cancelable: true}));
    if (performance.now() - since > 30_000) setTimeout(() => location.reload(), 1500);
  };

  const scene = new THREE.Scene(),
    fog = new THREE.FogExp2(0x6fa3e8, 0.0046),
    camera = new THREE.PerspectiveCamera(40, 1, 0.3, 1500),
    soft = new THREE.HemisphereLight(0xd8e8ff, 0x354375, 1.8),
    key = new THREE.DirectionalLight(0xfff4df, 2.1);
  scene.fog = fog;

  const sun = new THREE.DirectionalLight(0xffffff, 1),
    fill = new THREE.HemisphereLight(0xffffff, 0x444444, 0.4),
    rim = new THREE.PointLight(0x8fb4ff, 0, 16, 1.8),
    under = new THREE.PointLight(0xffb27a, 0, 14, 1.8),
    /* the warm key of the sample: the lamp over the stair hut's door, at whichever hut is near him */
    door = new THREE.PointLight(0xffb46a, 0, 16, 1.5);
  scene.add(sun, sun.target, fill, rim, under, door);
  renderer.shadowMap.enabled = sun.castShadow = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const {shadow} = sun;
  shadow.mapSize.setScalar((CINE ? 4096 : DEEP ? 2048 : 1024) / (CINE && mobile ? 2 : 1));
  shadow.bias = -0.0005;
  shadow.radius = 1.2;
  shadow.normalBias = 0.035;
  Object.assign(shadow.camera, {left: -30, right: 30, bottom: -30, top: 30, near: 10, far: 220});
  shadow.camera.updateProjectionMatrix();

  /* haze that lies thicker in the street than at roof level */
  const color = uniform(new THREE.Color()),
    thickness = uniform(0.0002);
  const away = positionWorld.sub(cameraPosition).length(),
    low = exp(positionWorld.y.max(0).mul(-0.028)).mul(1.9).add(0.45),
    amount = float(1).sub(exp(away.sub(14).max(0).mul(thickness).mul(low).negate()));
  scene.fogNode = fogOf(color, amount.clamp(0, 0.97));

  /* the city's lighting: warm sun and blue shade at noon, a golden edge on him at dusk */
  const warm = new THREE.Color(0xffd9a6),
    blue = new THREE.Color(0x8fb0f0),
    cool = rim.color.clone(),
    gold = new THREE.Color(0xffad4f);
  const side = new THREE.Vector3(),
    way = new THREE.Vector3(),
    towards = new THREE.Vector3();
  let golden = 0,
    asked = 0;
  live.before.add(() => {
    const now = performance.now(),
      dark = U.uDarkness.value,
      flash = U.uFlash.value;
    if (now - asked > 1000) {
      asked = now;
      golden = phaseNow().golden;
    }
    setLook({
      darkness: dark,
      golden,
      cover: U.uCover.value,
      rain: U.uRain.value,
      storm: U.uStorm.value,
      mist: U.uMist.value,
      haze: fog.density,
      top: U.uTop.value,
      horizon: U.uHor.value,
    });
    turnSun();
    color.value.copy(look.haze);
    thickness.value = look.thickness;
    sun.color.copy(look.sun);
    sun.color.lerp(warm, 0.6 * sample.noon);
    sun.color.lerp(gold, sample.gold);
    sun.intensity = look.sunPower * (1 + 0.3 * sample.noon) * (1 + sample.gain);
    fill.color.copy(look.fillUp).lerp(blue, 0.6 * sample.noon);
    fill.color.lerp(warm, sample.gold);
    fill.groundColor.copy(look.fillDown);
    /* where the bounce is baked, the plain fill gives up its share, or light would be counted twice */
    fill.intensity = look.fill * (1 - 0.45 * sample.noon) * (1 - 0.12 * sample.dusk) * (1 + sample.lift) + flash * 3.5;
    live.focus.copy(key.target.position);
    sun.target.position.copy(live.focus);
    camera.getWorldDirection(side).setY(0).normalize();
    /* by day the sun comes from over the camera's left shoulder, whichever way the stop looks, so the fronts he is
       seen against are lit and not left in their own shade. The moon stays where the sky has it */
    towards
      .set(-side.z * -0.55 - side.x * 0.68, look.sunDir.y, side.x * -0.55 - side.z * 0.68)
      .lerp(look.sunDir, THREE.MathUtils.smoothstep(dark, 0.7, 1))
      .lerp(sample.dir, sample.sun)
      .normalize();
    sun.position.copy(live.focus).addScaledVector(towards, 100);
    /* a film crew's lamps after dark: a cool edge from behind him, warm thrown up from the street */
    rim.position
      .copy(live.focus)
      .addScaledVector(side, 3)
      .add(way.set(-side.z * 2, 3, side.x * 2));
    under.position
      .copy(live.focus)
      .addScaledVector(side, -3)
      .add(way.set(side.z * 3, -0.6, -side.x * 3));
    /* on a wet ledge the cool edge lamp lays a broad grey glare: it is held back in rain */
    rim.color.copy(cool).lerp(gold, sample.dusk);
    rim.intensity = (2 + dark * 55 + 200 * sample.dusk * sample.edge) * (1 - 0.55 * U.uRain.value);
    /* against a sun from ahead his near side is lifted */
    under.intensity = 1 + dark * 38 + 4 * sample.noon + 20 * sample.dusk;
    let near = 900;
    for (const hut of live.huts) {
      const d = hut.distanceToSquared(live.focus);
      if (d < near) {
        near = d;
        door.position.copy(hut);
      }
    }
    door.intensity = near < 900 ? dark * 46 : 0;
    renderer.toneMappingExposure = look.exposure;
    /* the low level throws no shadows: nothing needs building again for it. The map is neither drawn nor read, or the
       last shadow would stay printed on the ground */
    shadow.autoUpdate = live.tier === 'full' || live.tier === 'medium';
    shadow.intensity = shadow.autoUpdate ? 1 : 0;
    scene.environmentIntensity = look.env * (1 - 0.35 * sample.noon) * (1 + 0.5 * sample.lift);
  });
  live.renderer = renderer;
  /* for measuring from the console or a test */
  if (import.meta.env.DEV) Object.assign(window, {__renderer: renderer, __GPUTimer: THREE.GPUTimer});
  live.scene = scene;
  live.camera = camera;
  drawPoints(scene);
  return {
    renderer: renderer as unknown as import('three').WebGLRenderer,
    scene,
    fog,
    camera,
    soft,
    key,
  };
}

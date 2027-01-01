/* the rain of the realistic sample, driven by the site's own weather and following him. It rains only when the site
   says so */
import * as THREE from 'three/webgpu';
import {makeRandom, rnd} from '@/engine/lib/random';
import {lampPosts} from '@/engine/sky/night';
import {U} from '@/engine/sky/uniforms';
import {makeRain as sample, type Rain} from '@/realistic/rain';
import {LIVE, type World} from '@/realistic/world';
import {dripEdges, live} from '@/engine/core/shared';

export function makeRain(scene: THREE.Scene, mobile: boolean) {
  /* the city's one row of random numbers runs on past here: take from it exactly what was always taken */
  for (let i = (mobile ? 420 : 900) * 3; i > 0; i--) rnd();
  makeRandom(311);
  const posts = lampPosts(),
    world: World = {
      renderer: live.renderer!,
      scene,
      camera: live.camera!,
      light: mobile,
      bare: false,
      calm: false,
      focus: live.focus,
      lamps: Array.from({length: 8}, () => ({at: new THREE.Vector3(0, -1000, 0), color: new THREE.Color(0, 0, 0)})),
      edges: dripEdges,
    };
  let rain: Rain | null = null,
    shown = false,
    since = 0,
    picked = 0,
    before = 0,
    wind = {x: 0, z: 0},
    calm = false;
  /** what is still to be compiled, and what is being */
  let parts: THREE.Object3D[] = [],
    begun = false,
    beat = 0;
  const works: Promise<unknown>[] = [];
  /* built at the first rain. Where rain is known to wait at a stop it is made ready before, while he rests: built in the
     middle of the flight there it held up a dozen frames. A dry day pays nothing for it */
  const build = () => {
    world.calm = calm;
    rain = sample(world);
    parts = [...rain.prepare().children];
  };
  const compileNext = () => {
    const part = parts.shift()!,
      renderer = live.renderer!,
      was = renderer.getRenderTarget();
    renderer.setRenderTarget(live.target);
    works.push(renderer.compileAsync(part, live.camera!, scene).catch(() => {}));
    renderer.setRenderTarget(was);
  };
  const finish = () => {
    begun = true;
    void Promise.all(works).then(() => {
      rain!.show();
      shown = true;
    });
  };
  /** one piece of it now and then while he rests, the map of what lies dry last */
  const ahead = () => {
    if (++beat % 8) return;
    if (!rain) build();
    else if (parts.length) compileNext();
    else {
      withoutHaze(() => rain!.warm());
      finish();
    }
  };
  /* the rain map is heights written as colour: the haze must not be mixed into them, or every roof reads as
     covered and stays dry */
  const withoutHaze = (draw: () => void) => {
    const of = scene as unknown as {fogNode: unknown},
      haze = of.fogNode;
    of.fogNode = null;
    draw();
    of.fogNode = haze;
  };
  live.before.add(() => {
    const amount = Math.min(1, U.uRain.value * 1.25),
      now = performance.now(),
      dt = Math.min(0.1, (now - (before || now)) / 1000);
    before = now;
    LIVE.rain.value = amount;
    LIVE.time.value = calm ? 0 : U.uTime.value;
    LIVE.windX.value = wind.x;
    LIVE.windZ.value = wind.z;
    LIVE.dark.value = U.uDarkness.value;
    LIVE.flash.value = U.uFlash.value;
    const falls = amount > 0.03;
    if (!begun && live.renderer!.hasInitialized()) {
      if (falls) {
        if (!rain) build();
        while (parts.length) compileNext();
        finish();
      } else if (live.rainAhead) ahead();
    }
    if (!begun) return;
    if (now - picked > 1000) {
      picked = now;
      const near = [...posts].sort((a, b) => a.distanceToSquared(live.focus) - b.distanceToSquared(live.focus));
      const on = U.uDarkness.value;
      world.lamps.forEach((l, i) => {
        /* two by him, so the rain shows where he is; the rest on the street */
        if (i < 2) {
          l.at.copy(live.focus);
          l.at.x += i ? 3 : -3;
          l.at.y += i ? 3.5 : 0.5;
          l.color.setRGB(0.5 + 0.4 * i, 0.6, 0.9 - 0.3 * (1 - i)).multiplyScalar(0.35 + 0.65 * on);
        } else {
          l.at.copy(near[i]!);
          l.color.setRGB(on, 0.5 * on, 0.15 * on);
        }
      });
    }
    withoutHaze(() => rain!.update(dt));
    /* the weather is still coming up to its strength for the first moments: the ground keeps pace with it, as if it
       had been raining all along */
    if (shown && falls && !since) since = now;
    if (since && now - since < 4000) rain!.soak();
  });

  /* the city thins the drops of the last thing added here: something to thin */
  const stand = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({visible: false}));
  scene.add(stand);
  return (
    _amount: number,
    _time: number,
    _camera: THREE.Camera,
    _speed: THREE.Vector3,
    gale: THREE.Vector3,
    still = false,
  ) => {
    wind = {x: gale.x, z: gale.z};
    calm = still;
    if (rain && shown) rain.less(stand.geometry.drawRange.count < 1e5);
  };
}

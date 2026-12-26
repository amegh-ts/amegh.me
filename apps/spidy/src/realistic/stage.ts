/* renderer, camera and the loop: puts the parts of the sample together and drives LIVE */
import * as THREE from 'three/webgpu';
import GPUTimer from 'three/src/renderers/common/GPUTimer.js';
import {frameStops, makeView, measure, TALL} from '@/engine/camera/framing';
import {lightning} from '@/engine/sky/weather';
import type {StopPlace} from '@/engine/core/types';
import experience from '@/stops/experience/scene';
import {type Hour, LIVE, type Sky, type World} from './world';
import {makeEnv} from './env';
import {makeCity, pause} from './city';
import {makeRoof} from './roof';
import {loadHero, makeHero} from './hero';
import {type Level, makeLevels} from './levels';
import {modest} from '@/engine/core/quality';
import {makeSignal, makeTrain} from './extras';
import {type Drawn, makePost, type Warm} from './post';
import {makeRain, setLight} from './rain';

export interface Choice {
  hour: Hour;
  sky: Sky;
  sound: boolean;
  calm: boolean;
}
export interface Stats {
  backend: string;
  fps: number;
  ms: number;
  calls: number;
  triangles: number;
  level: Level;
}
/** milliseconds since the page was asked for */
export interface Marks {
  /** the first live picture is on the screen */ first: number;
  /** everything the start level wants has arrived */ all: number;
}
export interface Hooks {
  first(): void;
  level(level: Level): void;
  lost(): void;
}

export async function createStage(canvas: HTMLCanvasElement, first: Choice, on: Hooks) {
  const phone = matchMedia('(max-width:820px),(pointer:coarse)').matches;
  const renderer = new THREE.WebGPURenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
    /* the panel's switch for trying the fallback */
    forceWebGL: sessionStorage.getItem('realistic-webgl') === '1',
  });
  /* the pictures are wanted in any case: fetched while the rest is built */
  const kit = loadHero();
  const step = (name: string) => performance.mark(`sample:${name}`);
  step('start');
  await renderer.init();
  step('init');
  const webgpu = (renderer.backend as unknown as {isWebGPUBackend?: boolean}).isWebGPUBackend === true,
    light = phone || !webgpu;
  THREE.ColorManagement.enabled = true;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = false;

  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(40, 1, 0.3, 1500),
    place: StopPlace = experience.place,
    focus = new THREE.Vector3(...place.position);
  const nav = navigator as Parameters<typeof modest>[0] & {connection?: {saveData?: boolean}},
    weak = !webgpu || !!nav.connection?.saveData || (nav.deviceMemory ?? 8) <= 2 || (nav.hardwareConcurrency ?? 8) <= 3,
    start: Level = weak ? 'low' : phone || modest(nav) ? 'medium' : 'full';
  const world: World = {
    renderer,
    scene,
    camera,
    light,
    bare: start === 'low',
    calm: first.calm,
    focus,
    lamps: [],
    edges: [],
  };
  let soft = false,
    level: Level = start;

  /* the camera stands where the site's own framing puts it for this stop */
  const view = makeView(),
    at = new THREE.Vector3(focus.x, focus.y + (place.middle ?? TALL * 0.5), focus.z),
    stand = new THREE.Vector3();
  function layout() {
    measure(view, canvas);
    /* every pixel is paid for several times over, so a large or dense screen is drawn to a budget and scaled up */
    const low = level === 'low',
      pixels = (phone ? 0.55e6 : 1.3e6) * (low ? 0.6 : 1) * (soft ? 0.65 : 1),
      budget = Math.sqrt(pixels / (view.width * view.height));
    renderer.setPixelRatio(Math.max(0.6, Math.min(devicePixelRatio || 1, phone ? 1.25 : 1.75, budget)));
    renderer.setSize(view.width, view.height, false);
    camera.aspect = view.width / view.height;
    camera.fov = view.fov;
    frameStops(view, [place]);
    const shot = view.shots[0];
    stand.copy(at).add(shot.offset);
    camera.position.copy(stand);
    camera.lookAt(at);
    camera.setViewOffset(
      view.width,
      view.height,
      (-shot.x * view.width) / 2,
      (shot.y * view.height) / 2,
      view.width,
      view.height,
    );
    camera.updateMatrixWorld();
  }
  await document.fonts.ready;
  layout();

  setLight(light);
  const env = makeEnv(renderer, scene, light, focus);
  env.set(first.hour, first.sky, 1);
  env.update(0, true);
  if (start === 'low') env.sun.shadow.mapSize.setScalar(512);
  step('env');
  await pause();
  const city = await makeCity(world);
  step('city');
  await pause();
  const roof = makeRoof(world, city.own);
  await pause();
  const signal = makeSignal(world, city.roofs),
    train = makeTrain(world);
  step('roof');
  await pause();
  const hero = makeHero(await kit);
  step('hero');
  await pause();
  hero.root.position.copy(focus);
  hero.root.rotation.y = THREE.MathUtils.degToRad(place.azimuth + place.turn);
  hero.root.scale.setScalar(1.7);
  scene.add(hero.root, ...hero.touch);

  /* a film crew's lamps: warm thrown up from the street and a cool edge from behind. Two only: each is written into
     every shader */
  const lamp = (hex: number, x: number, y: number, z: number, reach: number) => {
    const l = new THREE.PointLight(hex, 0, reach, 1.8);
    l.position.set(focus.x + x, focus.y + y, focus.z + z);
    scene.add(l);
    return l;
  };
  const up = lamp(0xffb27a, -3, 0.2, 5, 18),
    rim = lamp(0x8fb4ff, 2.6, 4.2, -3.2, 16);

  /* the rain lights its drops from the first eight lamps: the nearest ones */
  world.lamps.sort((a, b) => a.at.distanceToSquared(focus) - b.at.distanceToSquared(focus));
  const post = makePost(world),
    rain = makeRain(world, hero.drips);
  const levels = makeLevels(start, phone ? 'medium' : 'full', () => apply());
  /* what draws now: the best pipeline that is ready and no better than the level */
  let drawing: Drawn = 'low';

  let choice = {...first},
    before = performance.now(),
    time = 0,
    raf = 0,
    frames = 0,
    clock = 0,
    storm = 0,
    wait = 3,
    age = 9;
  const stats: Stats = {backend: webgpu ? 'WebGPU' : 'WebGL 2', fps: 0, ms: 0, calls: 0, triangles: 0, level};
  const marks: Marks = {first: 0, all: 0};

  /* programs wanted by a pipeline not yet drawn: asked for during a frame, ahead of the picture that covers it */
  const jobs: (() => void)[] = [];
  type Backend = {
    createRenderPipeline(object: {pipeline: object}, waits: Promise<unknown>[] | null): void;
    draw(object: {pipeline: object}, info: unknown): void;
    get(of: object): {pipeline?: unknown};
  };
  const warm: Warm = draw =>
    new Promise(done => {
      jobs.push(() => {
        if (!webgpu) return (draw(), done());
        const backend = renderer.backend as unknown as Backend,
          {createRenderPipeline: make, draw: paint} = backend,
          waits: Promise<unknown>[] = [];
        backend.createRenderPipeline = (object, given) => make.call(backend, object, given ?? waits);
        backend.draw = (object, info) => {
          if (backend.get(object.pipeline).pipeline) paint.call(backend, object, info);
        };
        try {
          draw();
        } finally {
          backend.createRenderPipeline = make;
          backend.draw = paint;
        }
        void Promise.all(waits).then(() => done());
      });
    });

  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    /* the low level draws 30 a second */
    if (level === 'low' && now - before < 31) return;
    const raw = now - before,
      dt = Math.min(0.1, Math.max(0, raw / 1000));
    before = now;
    if (!world.calm) time += dt;
    env.update(dt, world.calm);
    const {dark, rain: fall, wind} = env.state;
    LIVE.time.value = time;
    LIVE.rain.value = fall;
    LIVE.windX.value = wind * 0.9;
    LIVE.windZ.value = wind * 0.35;
    LIVE.dark.value = dark;
    /* lightning: a short double flash, never two within six seconds, none for visitors who want calm */
    storm += ((choice.sky === 'storm' ? 1 : 0) - storm) * Math.min(1, dt);
    let flash = 0;
    if (storm > 0.5 && !world.calm) {
      wait -= dt;
      age += dt;
      if (wait <= 0) {
        wait = 6 + Math.random() * 9;
        age = 0;
      }
      flash = Math.min(1, lightning(age) * storm);
    }
    LIVE.flash.value = flash;
    env.strike(flash);
    rim.intensity = 2 + dark * 60;
    up.intensity = 2 + dark * 44;

    hero.pose(time, world.calm ? 0 : dt, world.calm);
    city.traffic(world.calm ? 0 : dt);
    roof.update(time, wind * 0.4);
    hero.press(focus.y);
    signal(time, env.state.cover);
    train(dt);
    rain.update(dt);
    for (const job of jobs.splice(0)) job();
    renderer.info.reset();
    const want = level === 'still' ? drawing : level;
    if (post.has(want)) drawing = want;
    post.render(drawing, dt);
    levels.measure(raw);
    frames++;
    clock += raw;
    if (clock > 500) {
      stats.fps = Math.round((frames * 1000) / clock);
      stats.ms = Math.round((clock / frames) * 10) / 10;
      frames = clock = 0;
    }
    stats.calls = renderer.info.render.drawCalls;
    stats.triangles = Math.round(renderer.info.render.triangles);
  }
  const run = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (level === 'still' || document.hidden) return;
      before = performance.now();
      raf = requestAnimationFrame(frame);
    },
    shown = () => {
      levels.pause();
      run();
    },
    resize = () => {
      layout();
      levels.pause();
    };
  /** puts a level in force. Nothing here needs a new shader that is not first compiled aside */
  function apply() {
    level = levels.level;
    soft = levels.soft;
    stats.level = level;
    on.level(level);
    if (level !== 'still') {
      const low = level === 'low';
      city.less(low);
      roof.less(low);
      rain.less(low);
      layout();
      void post.prepare(level, warm);
    }
    run();
  }

  /* what the card covers and the framing are settled: compile, draw once, and only then say so */
  city.twins.visible = true;
  const compiled = post.compile();
  city.twins.visible = world.bare;
  await compiled;
  step('compiled');
  if (start === 'low') {
    city.less(true);
    roof.less(true);
    rain.less(true);
    layout();
  }
  /* the rain map first, so a wet sky shows a wet roof from the start */
  rain.update(0);
  rain.soak();
  frame(performance.now());
  cancelAnimationFrame(raf);
  step('frame');
  const done = () => {
    const device = (renderer.backend as unknown as {device?: {queue: {onSubmittedWorkDone(): Promise<void>}}}).device;
    return device ? device.queue.onSubmittedWorkDone() : new Promise<void>(r => requestAnimationFrame(() => r()));
  };
  await done();
  marks.first = Math.round(performance.now());
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', shown);
  renderer.onDeviceLost = () => {
    cancelAnimationFrame(raf);
    on.lost();
  };
  on.level(level);
  on.first();
  run();

  /* the rest, aside: rain, then what the level adds to the picture */
  let gone = false;
  void (async () => {
    const drops = rain.prepare();
    drops.visible = true;
    const soon = renderer.compileAsync(drops, camera, scene);
    drops.visible = false;
    await soon.catch(() => {});
    if (gone) return;
    rain.show();
    step('rain');
    await pause();
    if (start !== 'low') {
      await post.prepare('medium', warm);
      step('medium');
      await post.prepare(start, warm);
      step('full');
    }
    await done();
    marks.all = Math.round(performance.now());
    levels.pause();
  })();

  return {
    renderer,
    scene,
    camera,
    stats: () => ({...stats}),
    marks: () => ({...marks}),
    hold: (next: Level) => levels.hold(next),
    /** drops the graphics context, for the test of what happens then */
    lose() {
      const gl = (renderer.backend as unknown as {gl?: WebGL2RenderingContext}).gl;
      if (gl) gl.getExtension('WEBGL_lose_context')?.loseContext();
      else renderer.onDeviceLost({api: 'WebGPU', message: 'lost by the test', reason: null} as never);
    },
    soak: () => rain.soak(),
    /** milliseconds the graphics chip spends on each of the next frames; null where it cannot say */
    async gpu(frames = 40) {
      const timer = new GPUTimer(renderer),
        times: number[] = [];
      const next = () => new Promise(requestAnimationFrame);
      /* two waits each side: the low level draws every other frame of the screen */
      for (let i = 0; i < frames; i++) {
        await next();
        timer.begin();
        await next();
        if (level === 'low') await next();
        const result = await timer.end();
        if (result?.delta) times.push(result.delta);
      }
      times.sort((a, b) => a - b);
      return times.length ? Math.round(times[times.length >> 1] * 10) / 10 : null;
    },
    pace: (times: number) => void (rain.pace = times),
    set(next: Choice) {
      if (next.hour !== choice.hour || next.sky !== choice.sky) env.set(next.hour, next.sky, 0);
      if (next.sound !== choice.sound) rain.sound(next.sound);
      world.calm = next.calm;
      choice = {...next};
    },
    dispose() {
      gone = true;
      cancelAnimationFrame(raf);
      removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', shown);
      rain.dispose();
      post.dispose();
      renderer.dispose();
    },
  };
}
export type Stage = Awaited<ReturnType<typeof createStage>>;

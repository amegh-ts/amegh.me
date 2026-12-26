/* a small night roof to judge the rain on: rain-lab.html only */
import * as THREE from 'three/webgpu';
import {
  color,
  float,
  mix,
  mx_noise_float,
  positionWorld,
  smoothstep,
  uniform,
  vec2,
  vec3,
  fract,
  min,
  floor,
  step,
  mod,
} from 'three/tsl';
import {LIVE, type Lamp, type World} from '../world';
import {makeRain, setLight, wetGlass, wetten} from '.';

export interface Lab {
  ready: boolean;
  backend: string;
  set(weather: string): void;
  hour(night: boolean): void;
  soak(): void;
  view(name: string): void;
  sound(on: boolean): void;
  flash(): void;
  time(frames: number): Promise<number>;
  errors: string[];
}

const RAIN: Record<string, number> = {dry: 0, drizzle: 0.18, rain: 0.55, heavy: 0.85, storm: 1};

export async function startLab(canvas: HTMLCanvasElement, forceWebGL: boolean, calm = false): Promise<Lab> {
  const renderer = new THREE.WebGPURenderer({canvas, antialias: true, forceWebGL});
  await renderer.init();
  renderer.setPixelRatio(1);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const webgl = !(renderer.backend as {isWebGPUBackend?: boolean}).isWebGPUBackend;
  setLight(webgl);

  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 300);

  /* a plain sky for the background and the reflections */
  const pmrem = new THREE.PMREMGenerator(renderer);
  const sky = (top: number, mid: number, low: number) => {
    const s = new THREE.Scene();
    const m = new THREE.MeshBasicNodeMaterial({side: THREE.BackSide});
    const y = positionWorld.normalize().y;
    m.colorNode = mix(mix(color(low), color(mid), smoothstep(-0.2, 0.02, y)), color(top), smoothstep(0.02, 0.7, y)).add(
      vec3(mx_noise_float(positionWorld.normalize().mul(3)).mul(0.012)),
    );
    const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), m);
    s.add(dome);
    const made = pmrem.fromScene(s, 0, 0.1, 100);
    dome.geometry.dispose();
    m.dispose();
    return made.texture;
  };
  const night = sky(0x070b16, 0x2a2f45, 0x0b0b10),
    day = sky(0x6f8199, 0xb9c2cc, 0x54555a);

  const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = false;
    scene.add(o);
    return o;
  };
  const std = (hex: number, roughness: number, metalness = 0) =>
    new THREE.MeshStandardNodeMaterial({color: hex, roughness, metalness});

  /* floor slabs with joints */
  const slab = positionWorld.xz.div(2.6);
  const edge = min(min(fract(slab.x), float(1).sub(fract(slab.x))), min(fract(slab.y), float(1).sub(fract(slab.y))));
  const joint = smoothstep(0.006, 0.018, edge);
  const concrete = std(0x8a857c, 0.88);
  concrete.colorNode = color(0x8a857c)
    .mul(mx_noise_float(positionWorld.mul(2.3)).mul(0.16).add(1))
    .mul(mx_noise_float(positionWorld.mul(11)).mul(0.12).add(1))
    .mul(joint.mul(0.45).add(0.55));
  wetten(concrete, {porosity: 0.85, pools: true, height: joint});
  add(new THREE.PlaneGeometry(26, 22).rotateX(-Math.PI / 2), concrete, 0, 0, 0);

  /* brick wall at the back */
  const bx = positionWorld.x.add(positionWorld.z),
    row = floor(positionWorld.y.div(0.22)),
    brickAt = vec2(bx.div(0.55).add(mod(row, 2).mul(0.5)), positionWorld.y.div(0.22)),
    mortar = step(0.05, fract(brickAt.x)).mul(step(0.12, fract(brickAt.y)));
  const brick = std(0x9a4f38, 0.92);
  brick.colorNode = mix(
    color(0x8d877c),
    color(0x9a4f38).mul(
      fract(floor(brickAt.x).mul(0.37).add(row.mul(0.61)))
        .mul(0.45)
        .add(0.75),
    ),
    mortar,
  );
  wetten(brick, {porosity: 0.9, runs: true});
  add(new THREE.BoxGeometry(16, 5, 0.5), brick, 0, 2.5, -6);

  const paint = std(0x3d6b66, 0.45, 0.7);
  wetten(paint, {porosity: 0.05, runs: true});
  add(new THREE.BoxGeometry(2.2, 1.6, 1.6), paint, -4.2, 0.8, -2.6);

  const ball = new THREE.MeshPhysicalNodeMaterial({color: 0xb08a2e, roughness: 0.55, metalness: 0});
  wetten(ball, {porosity: 0.4, runs: true});
  add(new THREE.SphereGeometry(0.8, 48, 32), ball, -1.2, 0.8, -1.4);

  const glass = new THREE.MeshPhysicalNodeMaterial({
    color: 0x9fc4d0,
    roughness: 0.03,
    metalness: 0,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
  });
  wetGlass(glass);
  add(new THREE.BoxGeometry(2.2, 2.2, 0.04), glass, 1.9, 1.5, 1.2);
  const frame = std(0x14161a, 0.5, 0.8);
  wetten(frame, {porosity: 0});
  for (const x of [0.75, 3.05]) add(new THREE.BoxGeometry(0.1, 2.7, 0.1), frame, x, 1.35, 1.2);
  for (const y of [0.4, 2.65]) add(new THREE.BoxGeometry(2.4, 0.1, 0.1), frame, 1.9, y, 1.2);

  /* canopy to shelter under */
  const tin = std(0x5a6068, 0.55, 0.6);
  wetten(tin, {porosity: 0.1, runs: true});
  add(new THREE.BoxGeometry(4.4, 0.14, 3.2), tin, 5.4, 3, -3.6);
  for (const x of [3.4, 7.4]) add(new THREE.CylinderGeometry(0.07, 0.07, 3, 10), tin, x, 1.5, -2.2);

  const lamps: Lamp[] = [
    {at: new THREE.Vector3(-3.4, 3.4, -4.6), color: new THREE.Color(1, 0.55, 0.22)},
    {at: new THREE.Vector3(3.4, 3.7, -4.4), color: new THREE.Color(0.3, 0.62, 1)},
  ];
  const lampPower = uniform(1);
  const lights = lamps.map(l => {
    const light = new THREE.PointLight(l.color, 40, 0, 2);
    light.position.copy(l.at);
    scene.add(light);
    const bulb = new THREE.MeshBasicNodeMaterial();
    bulb.colorNode = color(l.color).mul(lampPower.mul(7));
    add(new THREE.SphereGeometry(0.11, 16, 12), bulb, l.at.x, l.at.y, l.at.z);
    return light;
  });
  const sun = new THREE.DirectionalLight(0xdfe8f5, 1);
  sun.position.set(4, 10, 6);
  scene.add(sun);

  const world: World = {
    renderer,
    scene,
    camera,
    light: webgl,
    bare: false,
    calm,
    focus: new THREE.Vector3(0, 0, -1),
    lamps,
    edges: [
      {from: new THREE.Vector3(3.2, 2.93, -2), to: new THREE.Vector3(7.6, 2.93, -2)},
      {from: new THREE.Vector3(-8, 4.98, -5.73), to: new THREE.Vector3(8, 4.98, -5.73)},
      {from: new THREE.Vector3(0.7, 0.36, 1.27), to: new THREE.Vector3(3.1, 0.36, 1.27)},
    ],
  };
  const rain = makeRain(world);

  const views: Record<string, [number[], number[]]> = {
    wide: [
      [-0.5, 3.1, 9.5],
      [0, 1.3, -2],
    ],
    puddle: [
      [-1.5, 1.5, 4.2],
      [-2.2, 0, -0.5],
    ],
    glass: [
      [1.4, 1.7, 3.4],
      [2, 1.45, 1.2],
    ],
    shelter: [
      [6, 1.8, 4.5],
      [4.8, 1.4, -3],
    ],
    wall: [
      [-2.5, 2.2, 0],
      [-4, 1.6, -5.7],
    ],
    top: [
      [0, 17, 3],
      [0, 0, -1],
    ],
  };
  const view = (name: string) => {
    const v = views[name] ?? views.wide!;
    camera.position.fromArray(v[0]);
    camera.lookAt(new THREE.Vector3().fromArray(v[1]));
  };
  view('wide');

  const hour = (dark: boolean) => {
    LIVE.dark.value = dark ? 1 : 0;
    scene.environment = dark ? night : day;
    scene.background = dark ? night : day;
    sun.intensity = dark ? 0.12 : 1.6;
    sun.color.set(dark ? 0x7d8fc0 : 0xdfe8f5);
    for (const l of lights) l.intensity = dark ? 38 : 4;
    lampPower.value = dark ? 1 : 0.25;
  };
  hour(true);
  const set = (w: string) => {
    LIVE.rain.value = RAIN[w] ?? 0;
    LIVE.windX.value = w === 'storm' ? 6 : LIVE.rain.value * 1.6;
    LIVE.windZ.value = LIVE.rain.value * 0.5;
  };
  set('dry');

  let last = performance.now();
  const frame_ = () => {
    const now = performance.now(),
      dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!calm) LIVE.time.value += dt;
    LIVE.flash.value *= Math.exp(-dt * 9);
    rain.update(dt);
    renderer.render(scene, camera);
  };
  void renderer.setAnimationLoop(frame_);

  const lab: Lab = {
    ready: true,
    backend: webgl ? 'webgl2' : 'webgpu',
    errors: [],
    set,
    hour,
    soak: () => rain.soak(),
    view,
    sound: on => rain.sound(on),
    flash: () => (LIVE.flash.value = 1),
    /* milliseconds a frame, waiting for the GPU to finish each */
    async time(frames) {
      await renderer.setAnimationLoop(null);
      const gl = webgl ? (renderer.backend as unknown as {gl: WebGL2RenderingContext}).gl : null;
      const device = (renderer.backend as unknown as {device?: {queue: {onSubmittedWorkDone(): Promise<void>}}}).device;
      const done = async () => {
        if (gl) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
        else await device!.queue.onSubmittedWorkDone();
      };
      for (let i = 0; i < 10; i++) frame_();
      await done();
      const from = performance.now();
      for (let i = 0; i < frames; i++) {
        frame_();
        await done();
      }
      const ms = (performance.now() - from) / frames;
      void renderer.setAnimationLoop(frame_);
      return ms;
    },
  };
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-dev]'))
    b.addEventListener('click', () => {
      const k = b.dataset.dev!;
      if (k in RAIN) set(k);
      else if (k === 'noon') hour(false);
      else if (k === 'night') hour(true);
      else if (k === 'dryfast') {
        set('dry');
        rain.pace = 8;
      } else if (k === 'soak') rain.soak();
      else if (k === 'view') view(b.textContent ?? 'wide');
      if (k in RAIN) rain.pace = 1;
    });
  return lab;
}

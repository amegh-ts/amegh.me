/* the searchlight that throws his spider onto the clouds, and the train that crosses behind */
import * as THREE from 'three/webgpu';
import {cameraPosition, color, normalWorld, positionLocal, positionWorld, texture, uniform, uv, vec2} from 'three/tsl';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {origin} from '@/content/experience';
import {job} from '@/stops/experience/choice';
import {arrive, roll} from '@/stops/experience/train/drive';
import {LIVE, type World} from './world';
import {stone} from './noise';
import {NOISE} from './rain/noise';

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** the round light with his spider in it, as signal.ts draws it, with a softer rim */
const emblem = () =>
  canvas(512, 512, g => {
    g.translate(256, 256);
    const r = g.createRadialGradient(0, 0, 40, 0, 0, 250);
    r.addColorStop(0, 'rgb(255,244,230)');
    r.addColorStop(0.42, 'rgb(220,208,196)');
    r.addColorStop(0.7, 'rgb(110,100,96)');
    r.addColorStop(0.9, 'rgb(20,18,18)');
    r.addColorStop(1, 'rgb(0,0,0)');
    g.fillStyle = r;
    g.fillRect(-256, -256, 512, 512);
    g.filter = 'blur(7px)';
    g.fillStyle = g.strokeStyle = '#000';
    g.lineCap = g.lineJoin = 'round';
    for (const [y, rx, ry] of [
      [34, 34, 56],
      [-36, 25, 27],
    ]) {
      g.beginPath();
      g.ellipse(0, y, rx, ry, 0, 0, 7);
      g.fill();
    }
    g.lineWidth = 13;
    for (const s of [-1, 1])
      for (const [ax, ay, bx, by, cx, cy] of [
        [14, -40, 62, -92, 74, -150],
        [20, -22, 96, -58, 142, -92],
        [22, 4, 98, 22, 146, 74],
        [18, 22, 66, 76, 80, 146],
      ]) {
        g.beginPath();
        g.moveTo(s * ax, ay);
        g.lineTo(s * bx, by);
        g.lineTo(s * cx, cy);
        g.stroke();
      }
  });

export function makeSignal(world: World, roofs: {x: number; z: number; w: number; d: number; h: number}[]) {
  const {scene, focus} = world,
    narrow = matchMedia('(max-width:820px)').matches,
    under = roofs
      .filter(r => r.x < 0 && r.x > -30 && r.z < focus.z - 160 && r.z > focus.z - 235 && r.h < 38)
      .sort((a, b) => b.h - a.h)[0] ?? {x: -22, z: focus.z - 200, w: 16, d: 14, h: 30},
    foot = new THREE.Vector3(under.x + under.w / 2 - 4, under.h, under.z + under.d / 2 - 4),
    to = new THREE.Vector3(focus.x - (narrow ? 5 : 15), focus.y + (narrow ? 32 : 40), under.z - 16),
    way = to.clone().sub(foot),
    length = way.length(),
    dir = way.clone().normalize(),
    on = uniform(0);
  const additive = () => {
    const m = new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
    });
    return m;
  };
  /* the patch of light on the cloud base, broken by the cloud it lies on */
  const sheet = (at: number, speed: number) =>
      texture(NOISE, positionWorld.xy.mul(at).add(vec2(LIVE.time.mul(speed), 0)))
        .r.sub(0.5)
        .mul(2.2),
    mist = sheet(0.018, 0.016),
    patch = additive();
  const cloud = uniform(1),
    broken = sheet(0.034, 0.022),
    torn = texture(emblem(), uv().add(vec2(broken, mist).mul(0.022))).rgb;
  patch.colorNode = torn
    .mul(color(0xffd9c4))
    .mul(broken.mul(1.1).add(mist.mul(0.5)).add(0.8).clamp(0.15, 1.6))
    .mul(on)
    .mul(cloud)
    .mul(0.8);
  const size = narrow ? 18 : 33,
    disc = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 0.93), patch);
  disc.position.copy(to);
  disc.lookAt(focus.x, focus.y, focus.z + 12);
  disc.userData.noRainMap = true;
  scene.add(disc);
  /* the shaft of light in the wet air: brightest along its middle, fading up */
  const shaft = additive(),
    cone = new THREE.CylinderGeometry(narrow ? 6 : 12, 1.3, length, 48, 1, true).translate(0, length / 2, 0),
    facing = normalWorld.dot(cameraPosition.sub(positionWorld).normalize()).abs().pow(2.2),
    fade = uv().y.mul(0.82).oneMinus().mul(uv().y.smoothstep(0.86, 1).oneMinus());
  shaft.colorNode = color(0xcfd8ff)
    .mul(facing)
    .mul(fade)
    .mul(mist.mul(0.4).add(0.8))
    .mul(on)
    .mul(LIVE.rain.mul(0.8).add(0.16));
  const beam = new THREE.Mesh(cone, shaft);
  beam.position.copy(foot).addScaledVector(dir, 1.6);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  beam.userData.noRainMap = true;
  scene.add(beam);
  /* the lamp itself */
  const steel = stone({base: 0x2b2e34, rough: 0.4, metal: 0.8}),
    drum = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.3, 2.4, 32), steel),
    glass = new THREE.MeshStandardNodeMaterial({color: 0x333333, roughness: 0.1});
  glass.emissiveNode = color(0xfff2e6).mul(on).mul(12);
  drum.position.copy(foot).addScaledVector(dir, 0.4);
  drum.quaternion.copy(beam.quaternion);
  const face = new THREE.Mesh(new THREE.CircleGeometry(1.55, 32).rotateX(-Math.PI / 2), glass);
  face.position.y = 1.22;
  drum.add(face);
  scene.add(drum);
  return (t: number, cover: number) => {
    /* with no cloud there is little to land on */
    cloud.value = THREE.MathUtils.smoothstep(cover, 0.3, 0.85) * 0.93 + 0.07;
    const shiver = 1 - 0.05 * Math.max(0, Math.sin(t * 9) * Math.sin(t * 2.7));
    on.value = LIVE.dark.value ** 2 * shiver;
    disc.visible = beam.visible = on.value > 0.02;
  };
}

const Z = -642,
  DECK = 9,
  LONG = 15,
  GAP = 0.7,
  SPEED = 9;

export function makeTrain(world: World) {
  const {scene, camera} = world,
    root = new THREE.Group();
  root.position.set(0, 0, Z);
  scene.add(root);
  const girder = stone({base: 0x39443f, dirt: 0x3a241a, rough: 0.55, metal: 0.6}),
    skin = new THREE.MeshStandardNodeMaterial({color: 0xb4bac2, metalness: 0.85, roughness: 0.34}),
    dark = new THREE.MeshStandardNodeMaterial({color: 0x17181c, roughness: 0.6, metalness: 0.4});
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, into: THREE.Object3D) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    into.add(mesh);
    return mesh;
  };
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  const iron: THREE.BufferGeometry[] = [-1.5, 1.5].map(z => box(120, 1.1, 0.35).translate(0, DECK - 0.6, z));
  for (let x = -36; x <= 60; x += 24) {
    for (const z of [-1.4, 1.4]) iron.push(new THREE.CylinderGeometry(0.3, 0.38, DECK, 10).translate(x, DECK / 2, z));
    iron.push(box(0.5, 0.6, 3.6).translate(x, DECK - 3, 0));
  }
  add(mergeGeometries(iron), girder, 0, 0, 0, root);
  add(box(120, 0.2, 3.6), dark, 0, DECK, 0, root);
  const cars = new THREE.Group();
  root.add(cars);
  const lit = new THREE.MeshStandardNodeMaterial({color: 0x0f151c, roughness: 0.08, metalness: 0.3});
  lit.emissiveNode = color(0xffd9a0)
    .mul(texture(NOISE, positionLocal.xy.mul(0.18)).r.add(0.3))
    .mul(LIVE.dark.mul(2.4).add(0.12));
  /* every name on one sheet */
  const names = canvas(1024, 128 * origin.length, g => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '700 76px "Barlow Condensed", "Arial Narrow", sans-serif';
    origin.forEach(({place}, i) => {
      g.fillStyle = '#e9ebee';
      g.fillRect(0, i * 128, 1024, 128);
      g.fillStyle = '#9b1220';
      g.fillRect(0, i * 128, 1024, 12);
      g.fillRect(0, i * 128 + 116, 1024, 12);
      g.fillStyle = '#14161c';
      g.fillText(place.toUpperCase(), 512, i * 128 + 68, 960);
    });
  });
  const plate = new THREE.MeshStandardNodeMaterial({roughness: 0.35, metalness: 0.2});
  plate.colorNode = texture(names);
  /* lit well enough to read after dark */
  plate.emissiveNode = texture(names).rgb.mul(LIVE.dark).mul(0.35);
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const part = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z = 0) => {
    const list = parts.get(m) ?? [];
    list.push((g.index ? g.toNonIndexed() : g).translate(x, y, z));
    parts.set(m, list);
  };
  origin.forEach((_, i) => {
    const x = -i * (LONG + GAP);
    part(new RoundedBoxGeometry(LONG, 3.9, 2.7, 2, 0.5), skin, x, DECK + 2.65);
    part(new RoundedBoxGeometry(LONG - 1, 0.5, 2.2, 1, 0.2), dark, x, DECK + 4.75);
    for (let w = 0; w < 7; w++) part(box(1.45, 1.25, 2.76), lit, x - 5.4 + w * 1.8, DECK + 3.3);
    for (const end of [-5, 5]) part(box(2.8, 0.7, 2.3), dark, x + end, DECK + 0.45);
    const face = new THREE.PlaneGeometry(LONG - 2.4, 1.3),
      at = face.attributes.uv;
    for (let v = 0; v < at.count; v++) at.setY(v, 1 - (i + 1 - at.getY(v)) / origin.length);
    part(face, plate, x, DECK + 1.85, 1.39);
  });
  for (const [material, list] of parts) add(mergeGeometries(list), material, 0, 0, 0, cars);
  const train = {x: -26, v: SPEED},
    whole = origin.length * (LONG + GAP),
    spot = new THREE.Vector3();
  const stopAt = () => {
    const card = document.querySelector('#experience .copy')?.getBoundingClientRect(),
      want = innerWidth > 820 && card ? card.right + innerWidth * 0.07 : innerWidth * 0.2,
      at = (x: number) => ((spot.set(x, DECK + 2.6, Z + 1.4).project(camera).x + 1) / 2) * innerWidth,
      a = at(-10),
      b = at(10);
    return Math.max(-45, Math.min(45, -10 + (20 * (want - a)) / (b - a || 1)));
  };
  return (dt: number) => {
    const {chosen, pointed} = job.get();
    if (world.calm) {
      train.x = chosen === null ? LONG * 1.4 : stopAt() + chosen * (LONG + GAP);
    } else if (chosen !== null) arrive(train, stopAt() + chosen * (LONG + GAP), dt);
    else {
      roll(train, pointed === null ? SPEED : 0, dt);
      if (train.x > whole + 60) train.x = -60;
    }
    cars.position.x = train.x;
  };
}

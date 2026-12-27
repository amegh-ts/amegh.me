/* the hero alone in front of a camera, on glass: whatever is behind him on the cover shows through */
import * as THREE from 'three/webgpu';
import {makeBangle} from '@/engine/hero/bangle';
import {springs} from '@/engine/hero/motion';
import {makeRunner} from '@/engine/hero/skeleton';
import {lens, makeLine} from '@/engine/lib/line';
import {loadKit, type Kit} from '@/engine/hero/suit';
import {canvasTex} from '@/engine/lib/canvas';
import {inkK, NIGHT_RIM, toon} from '@/engine/lib/materials';
import {im} from '@/engine/lib/shapes';
import type {Pose} from '@/engine/hero/poses';
import {DROP, type Shape} from '@/features/cover-maker/arrange';
import {ACTS, PLACES, type Act, type Place} from '@/features/cover-maker/looks';
import {makeRivalStage} from '@/features/cover-maker/rivals/stage';
import {setMood, shoot, type Cel} from './cel';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  rad = (d: number) => (d * Math.PI) / 180;

export interface View {
  act: Act;
  place: Place;
  /** the visitor's own turn and tilt on top of the pose, in degrees, zoom as a factor, and a shift in cover widths */
  turn: number;
  tilt: number;
  zoom: number;
  x: number;
  y: number;
}
export type Studio = Awaited<ReturnType<typeof build>>;
let kit: Promise<Kit> | null = null;

/* One studio serves the cover maker and the comic reader: a second WebGL context costs a fresh upload and every program
   compiled again, so it is kept for a while after the last one leaves, and given back at once when the page is hidden */
const KEPT = 120_000;
let shared: Promise<Studio> | null = null,
  users = 0,
  later = 0;

/** gives the studio back to the machine, unless somebody is using it */
function release() {
  clearTimeout(later);
  if (users || !shared) return;
  const gone = shared;
  shared = null;
  void gone.then(s => s.stop());
}

/** the studio, built if there is none. `stop` says this caller is done with it */
export async function makeStudio(): Promise<Studio> {
  users++;
  clearTimeout(later);
  try {
    let studio = await (shared ||= build());
    /* a phone may take a resting context away */
    if (studio.lost()) studio = await (shared = build());
    let held = true;
    return {
      ...studio,
      stop() {
        if (!held) return;
        held = false;
        if (--users) return;
        if (document.hidden) release();
        else later = window.setTimeout(release, KEPT);
      },
    };
  } catch (error) {
    users--;
    shared = null;
    throw error;
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => document.hidden && release());
  addEventListener('pagehide', release);
}

async function build() {
  kit ||= loadKit();
  kit.catch(() => {
    kit = null;
  });
  const suit = await kit;
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGPURenderer({canvas, antialias: true, alpha: true, forceWebGL: true});
  await renderer.init();
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(40, 0.8, 0.05, 60);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x404060, 1.7),
    key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(1536);
  key.shadow.bias = -0.0012;
  key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, {left: -2, right: 2, bottom: -2, top: 2, near: 0.5, far: 12});
  key.shadow.camera.updateProjectionMatrix();
  scene.add(hemi, key, key.target);

  /* turntable: he, the roof and the threads turn together, camera and light stay */
  const table = new THREE.Group();
  scene.add(table);
  const hero = makeRunner(suit);
  table.add(hero.root);
  /* his parts come in the order of the kit; each says how it is drawn as a comic, with the original's ink widths and
     rim light. The mask keeps its own colour: the eyes are drawn live in it */
  const looksOf: Record<keyof Kit['parts'], Cel> = {
      mask: {width: 0.75, rim: 0.22, rimColor: 0xff7a68, map: suit.mask, mask: true, hero: true},
      body: {width: 0.75, rim: 0.24, rimColor: 0xff6a62, map: suit.skin, hero: true},
      cloth: {width: 0.75, rim: 0, map: suit.cloth, hero: true},
      gold: {width: 0.4, rim: 0.5, rimColor: 0xfff0c0, hero: true},
      hair: {width: 0.45, rim: 0.45, rimColor: 0x6d4a5c, hero: true},
    },
    skinned = hero.body.children.filter(o => (o as THREE.SkinnedMesh).isSkinnedMesh);
  (Object.keys(suit.parts) as (keyof Kit['parts'])[]).forEach((k, i) => {
    if (skinned[i]) skinned[i].userData.cel = looksOf[k];
  });
  hero.root.updateMatrixWorld(true);
  const worn = {L: makeBangle(scene, 1), R: makeBangle(scene, 1)},
    thread = [makeLine(scene, 0xffffff), makeLine(scene, 0xffffff)];
  const roof = makeRoof();
  table.add(roof);
  scene.traverse(o => {
    const m = o as THREE.Mesh;
    if (m.isMesh && (m.material as THREE.Material).type === 'MeshToonMaterial') m.castShadow = m.receiveShadow = true;
  });

  const body = springs(),
    pose = {} as Pose,
    tip = new THREE.Quaternion(),
    e = new THREE.Euler();
  const hold = {
    L: {w: 0, dir: V(0, 1, 0), sign: 0, reach: undefined as number | undefined},
    R: {w: 0, dir: V(0, 1, 0), sign: 0, reach: undefined as number | undefined},
  };
  const cam = {turn: 0, tilt: 0, fov: 40, far: 3, look: V(), roof: 0, spin: 0};
  const palm = {L: V(), R: V()},
    q = new THREE.Quaternion(),
    a = V(),
    b = V(),
    c = V(),
    base = V();
  const looks = {x: 0, y: 0};
  /* the villains' stage draws through this, so that they are put into cel paint too */
  const inked = {
    domElement: canvas,
    setSize: (w: number, h: number, style?: boolean) => renderer.setSize(w, h, style),
    render(s: THREE.Scene, c: THREE.Camera) {
      shoot(renderer, s, c);
    },
  };
  const rivals = makeRivalStage(inked as unknown as Parameters<typeof makeRivalStage>[0]),
    crown = V();
  let last: Act | null = null,
    /* a small picture was taken in between, so he is not where the live one left him */ away = false;
  const shapes = new Map<Act, Shape>(),
    heads = new Map<Act, [number, number, number]>();

  /** dt 0 puts everything where it belongs at once. `face`: only his head. `bare`: no roof and no threads.
      `live`: the picture on the desk, which moves on from where it was */
  function render(v: View, w: number, h: number, dt = 0, {face = false, bare = false, live = false} = {}) {
    if (live && away) dt = 0;
    away = !live;
    const {act, place} = v,
      k = dt ? 1 - Math.exp(-dt * 9) : 1,
      cut = dt === 0;
    if (cut || !last) body.reset(act.pose);
    if (cut) Object.assign(pose, structuredClone(act.pose));
    else body.update(act.pose, dt, 1.25, false, pose);
    last = act;
    tip.setFromEuler(e.set(rad(act.roll[0]), rad(act.roll[1]), rad(act.roll[2])));
    hero.root.quaternion.slerp(tip, k);
    /* he turns around his waist, so a tipped or hanging body stays in the middle */
    const mid = b.set(0, act.roof ? 0 : 1, 0);
    a.copy(mid).applyQuaternion(hero.root.quaternion).negate().add(mid);
    hero.root.position.lerp(a, act.roof ? 1 : k);
    for (const s of ['L', 'R'] as const) {
      const H = hold[s],
        want = act[s];
      H.w += ((want ? 1 : 0) - H.w) * k;
      if (H.w < 0.004) H.w = 0;
      H.sign += ((want ? want.sign : act.free || 0) - H.sign) * k;
      if (want) {
        H.dir.lerp(a.fromArray(want.to).normalize(), k).normalize();
        H.reach = want.reach;
      }
    }
    hero.pose(pose, 0, looks, hold, 0, dt);
    setMood(act.rush === 'burst' ? -0.7 : act.hang ? 0.7 : 0);

    for (const n of ['fov', 'far', 'turn', 'tilt'] as const) cam[n] += (act[n] - cam[n]) * k;
    cam.look.lerp(a.fromArray(act.look), k);
    cam.roof += ((act.roof ? 0 : 1) - cam.roof) * k;
    roof.position.y = -cam.roof * 4;
    roof.visible = cam.roof < 0.97 && !face && !bare;
    table.rotation.y = rad(cam.turn + v.turn);
    /* the lens keeps him the same size on a taller sheet */
    const fov = face ? 24 : cam.fov,
      far = face ? 1.25 : cam.far,
      half = Math.tan(rad(fov / 2)) * (face ? 1 : h / w / 1.25),
      tilt = rad(cam.tilt + v.tilt),
      size = face ? 1 : v.zoom;
    camera.fov = ((2 * Math.atan(half / size)) / Math.PI) * 180;
    camera.aspect = w / h;
    table.updateMatrixWorld(true);
    if (face) hero.head.localToWorld(base.set(0, 0.1, 0.02));
    else base.copy(cam.look);
    camera.position.set(0, Math.sin(tilt) * far, Math.cos(tilt) * far).add(base);
    camera.lookAt(base);
    if (face) camera.clearViewOffset();
    else camera.setViewOffset(w, h, -v.x * w, -v.y * w - h * DROP, w, h);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    inkK.value = (4 * Math.tan(rad(camera.fov / 2))) / ((h / w) * 760);
    lens.value = (Math.tan(rad(camera.fov / 2)) / Math.tan(rad(20))) * 0.9;

    hemi.color.set(place.above);
    hemi.groundColor.set(place.below);
    hemi.intensity = place.soft;
    key.color.set(place.key);
    key.intensity = place.hard;
    NIGHT_RIM.value = place.rim;
    key.target.position.copy(base);
    key.position.set(place.side * 2.4, 4, 3.6).add(base);

    /* what he wears and what he holds */
    for (const s of ['L', 'R'] as const) hero.arms[s].hand.localToWorld(palm[s].set(0, -0.078, 0.034));
    for (const s of ['L', 'R'] as const) {
      hero.bones['fore' + s].localToWorld(a.set(0, -0.228, 0));
      hero.bones['tw' + s].getWorldQuaternion(q);
      if (act.spool && s === 'R' && !face)
        worn.R.update(
          cut ? 0.5 : dt,
          a,
          q,
          palm.R,
          palm.L,
          palm.R.distanceTo(palm.L) * 0.5,
          cut ? 99 : 2.4,
          c.set(0.12, 1, -0.42).transformDirection(table.matrixWorld),
          0.03,
        );
      else worn[s].update(dt || 0.5, a, q, palm[s], null, 0, 99, c.set(1, 0, 0), 0, cut);
    }
    thread.forEach(t => t.hide());
    if (!face && !bare) {
      if (act.spool) {
        const at = worn.R.root.position,
          o = {width: 0.011};
        thread[0].set(palm.R, at, camera.position, o);
        thread[1].set(at, palm.L, camera.position, o);
      } else if (act.hang) {
        const up = b.set(0, -1, 0).transformDirection(hero.root.matrixWorld);
        a.copy(palm.R).addScaledVector(up, 6);
        thread[0].set(palm.R, a, camera.position, {width: 0.013});
        a.copy(palm.R).addScaledVector(up, -0.34);
        thread[1].set(palm.R, a, camera.position, {width: 0.011, wave: 0.02, phase: 1});
      } else {
        const s = act.L ? 'L' : 'R',
          H = act[s];
        if (H && hold[s].w > 0.5) {
          a.fromArray(H.to).normalize().transformDirection(hero.root.matrixWorld);
          b.copy(palm[s]).addScaledVector(a, H.sign ? 3 : 8);
          thread[0].set(palm[s], b, camera.position, {width: H.sign ? 0.02 : 0.013});
        }
      }
    }
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
    shoot(renderer, scene, camera);
    return canvas;
  }
  /** the middle of his head and its radius on the last picture, in shares of its width and height */
  const head = (): [number, number, number] => {
    hero.head.localToWorld(a.set(0, 0.11, 0.02)).project(camera);
    crown.set(0.14, 0, 0).applyQuaternion(camera.quaternion);
    hero.head
      .localToWorld(b.set(0, 0.11, 0.02))
      .add(crown)
      .project(camera);
    return [(a.x + 1) / 2, (1 - a.y) / 2, Math.abs(b.x - a.x) / 2];
  };
  /** how much paper he covers in a pose. Taken from further away, so that no hand is cut off */
  const shape = (act: Act): Shape => {
    let s = shapes.get(act);
    if (s) return s;
    const w = 96,
      h = 120,
      zoom = 0.55,
      c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d', {willReadFrequently: true})!;
    render({act, place: PLACES[3], turn: 0, tilt: 0, zoom, x: 0, y: 0}, w * 4, h * 4, 0, {bare: true});
    g.drawImage(canvas, 0, 0, w, h);
    const {data} = g.getImageData(0, 0, w, h),
      cells: [number, number][] = [],
      box: [number, number, number, number] = [9, 9, -9, -9];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (data[(y * w + x) * 4 + 3] > 90) {
          const px = ((x + 0.5) / w - 0.5) / zoom,
            py = ((y + 0.5) / w - ((0.5 + DROP) * h) / w) / zoom;
          cells.push([px, py]);
          box[0] = Math.min(box[0], px);
          box[1] = Math.min(box[1], py);
          box[2] = Math.max(box[2], px);
          box[3] = Math.max(box[3], py);
        }
    s = {box, cells, cell: 1 / w / zoom};
    shapes.set(act, s);
    const [u, v, r] = head();
    heads.set(act, [(u - 0.5) / zoom, ((v - 0.5 - DROP) * h) / w / zoom, r / zoom]);
    return s;
  };
  /* all at once, before anybody looks */
  ACTS.forEach(shape);
  return {
    render,
    shape,
    /** middle and radius of his head in a pose, measured like its shape */
    headAt: (act: Act) => (shape(act), heads.get(act)!),
    head,
    rivals,
    lost: () => false,
    stop() {
      renderer.dispose();
    },
  };
}

/* the corner of an old roof, seen from the street side */
function makeRoof() {
  const g = new THREE.Group(),
    stone = toon(0x94707a),
    dark = toon(0x65454f);
  const brick = canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = '#5a2430';
    c.fillRect(0, 0, w, h);
    for (let y = 0, r = 0; y < h; y += 32, r++)
      for (let x = -64; x < w; x += 64) {
        const n = Math.abs(Math.sin(x * 12.9 + y * 78.2) * 43758.5) % 1;
        c.fillStyle = `hsl(${350 + n * 8} ${44 + n * 12}% ${27 + n * 10}%)`;
        c.fillRect(x + (r % 2) * 32 + 2, y + 2, 60, 28);
      }
  });
  brick.wrapS = brick.wrapT = THREE.RepeatWrapping;
  brick.repeat.set(2, 6);
  const wall = toon(0xffffff, {map: brick}),
    S = 1.7;
  /* he crouches near the front corner; the block runs back and down out of the picture */
  const box = (w: number, h: number, y: number, m: THREE.Material, line = 1) =>
    im(new THREE.BoxGeometry(w, h, w), m, 0, y - h / 2, 0, g, line);
  box(S, 0.11, 0, stone);
  box(S - 0.1, 0.1, -0.11, dark, 0.7);
  box(S - 0.28, 6, -0.21, wall, 0.8);
  for (const f of [0, 1, 2, 3])
    for (let i = 0; i < 7; i++) {
      const o = im(new THREE.BoxGeometry(0.1, 0.15, 0.1), stone, 0, 0, 0, g, 0.5),
        a = (f * Math.PI) / 2,
        x = -0.6 + i * 0.2,
        r = (S - 0.28) / 2 + 0.03;
      o.position.set(x * Math.cos(a) + r * Math.sin(a), -0.285, -x * Math.sin(a) + r * Math.cos(a));
      o.rotation.y = a;
    }
  g.rotation.y = rad(38);
  return g;
}

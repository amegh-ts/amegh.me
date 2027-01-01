/* the contracts between the engine and the stops. Read this file first */
import type * as THREE from 'three';
import type {StopId} from '@/content/types';
import type {Leg, Wall} from '@/engine/flight/leg';
import type {PoseName, Pose} from '@/engine/hero/poses';
import type {ActName} from '@/engine/hero/idle/acts';
import type {Light} from '@/engine/sky/light';
import type {Vec3} from '@/engine/lib/math';
import type {Aim} from '@/engine/webs/shots';
import type {Shape} from '@/engine/solids/shapes';

export type Side = 'L' | 'R';

/** [x, z, width, depth, bottom, top] in street axes: what stops a web */
export type Solid = number[];

/** where a hand is pulled to, on top of the pose */
export interface Hold {
  /** 0 to 1 */ w: number;
  dir: THREE.Vector3;
  to?: THREE.Vector3;
  reach?: number;
  /** measure from the posed shoulder instead of the resting one */ real?: boolean;
  /** 1: the web-shooting hand, 0: a fist */ sign?: number;
  /** he only points or shoots along it: the hand may leave the direction to get past his own body */ free?: boolean;
}
export type Holds = Record<Side, Hold> & {/** no foot goes lower than this, over the floor */ floor?: number};

/** points on the hero in world space, fresh every frame */
export interface HeroPoints {
  handL: THREE.Vector3;
  handR: THREE.Vector3;
  palmL: THREE.Vector3;
  palmR: THREE.Vector3;
  chest: THREE.Vector3;
  head: THREE.Vector3;
}

/** something the hero does by himself at a stop, such as moving cards on a board */
export interface Performer {
  /** he is busy with it right now */ readonly active: boolean;
  step(dt: number, free: boolean): void;
  /** a good moment for something else */ ready(): boolean;
  /** the visitor has asked for it: whatever he is doing by himself ends */ readonly asked?: boolean;
  /** writes the whole pose, returns how far the body turns, in degrees */ pose(out: Pose): number;
  /** where his hands go while active */ hold(hands: Holds): void;
  /** how much he narrows his eyes, 0 to -1 */ squint(): number;
}

export interface SceneFrame {
  time: number;
  hero: HeroPoints;
  /** the visitor prefers no motion: draw a still */ calm: boolean;
  /** he has arrived at this stop */ near: boolean;
  /** his own thickness, to be settled by whoever asks */ him?: readonly Shape[];
}

/** what a stop puts into the city. Every part is optional */
export interface StopScene {
  /** fetches and builds what would otherwise arrive later, ahead of the first picture */
  prepare?(): Promise<unknown>;
  /** runs every frame while the stop is in sight */ update?(frame: SceneFrame): void;
  /** runs every frame, wherever he is. `away` is the distance to this stop, in stops */ always?(
    away: number,
    time: number,
  ): void;
  performer?: Performer;
  solids?: Solid[];
  /** what neither cloth nor steel may pass through, more exactly than `solids`. The list may grow later */
  shapes?: Shape[];
  /** what the pointer is on, if anything */ pick?(x: number, y: number, toScreen: ToScreen): number | null;
  hover?(index: number | null): void;
  /** a click or tap while he is at the stop: on what `pick` found, or null for empty space */
  press?(index: number | null): void;
  /** he has just landed on this stop or caught its thread: how fast he was going, in world units per second, and how
      many seconds of this frame had already gone by since he touched */
  impact?(velocity: THREE.Vector3, stop: number, late: number): void;
  /** where his support has given way to, from its resting place, in world units. Asked every frame he is at the stop:
      write it into `out`, which comes in as zero. His body and feet ride it */
  support?(out: THREE.Vector3): void;
  /** where a web lands that he shoots while he clings to something here, and what that does */
  target?(ray: THREE.Ray): THREE.Vector3;
  dispose?(): void;
}
export type ToScreen = (point: THREE.Vector3) => [number, number];

export interface Roof {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
}
export interface StopContext {
  /** the stop's own frame: +z toward the camera, +x to the right of the screen, origin at the hero's feet */
  group: THREE.Group;
  scene: THREE.Scene;
  place: StopPlace;
  /** every building of the city that has a flat roof: middle, width, depth and height, in street axes */
  roofs: Roof[];
  /** a box in the stop's own frame, as a solid in street axes */
  solid(x: number, z: number, width: number, depth: number, bottom: number, top: number): Solid;
}

/** how he is held up: on his feet, sitting, hanging from a thread, or clinging to a web behind him */
export type Stance = 'stand' | 'seat' | 'hang' | 'cling';

export interface StopPlace {
  position: Vec3;
  stance: Stance;
  pose: PoseName;
  /** second resting pose he drifts into */ rest?: PoseName;
  /** what he does by himself while somebody reads, in turn */ acts?: ActName[];
  /** body turn away from the camera, in degrees */ turn: number;
  /** from where the camera looks, in degrees */ azimuth: number;
  elevation: number;
  /** half of the screen he stands on: 1 right, -1 left */ side: 1 | -1;
  /** his height as a share of the picture */ share: number;
  phoneShare: number;
  /** how far off the middle he stands: on a desktop, on a phone */ beside?: number;
  phoneShift?: number;
  /** height the camera looks at, above his feet */ middle?: number;
  /** on phones: height and width that have to stay in view, and a shift up */ span?: number;
  wide?: number;
  lift?: number;
  /** on a desktop: room he needs to the left and right */ reach?: [number, number];
  /** shift of the picture, up is negative */ drop?: number;
  /** the building under him: how far its top lies below his feet, whether it is dressed, and a ledge to stand on */
  roof?: {sink: number; dressed?: boolean; ledge?: boolean};
  /** extra height cut off the roofs behind him */ cutBehind?: number;
  /** plays with a thread between his fists */ threadPlay?: boolean;
  /** waves after landing */ waves?: boolean;
  /** strength of the backflip */ flip?: number;
  /** the flight on to the next stop runs along this wall */ wallRun?: Wall;
}

export interface StopDef {
  id: StopId;
  place: StopPlace;
  light: Light;
  build?(context: StopContext): StopScene | void;
}

/** the journey: where he is and what he is about to do */
export interface Trip {
  time: number;
  dt: number;
  /** the picture has jumped: nothing may ease from the last frame */ snap: boolean;
  /** the picture has a new size or level: the camera may not ease from the last frame, he moves on */ reframe: boolean;
  /** how far the camera is to bank with him, in flight, whatever way round he still is */ bank?: number;
  /** stop he is at, or null in the air */ at: number | null;
  goal: number;
  leg: number;
  /** seconds into the leg */ tau: number;
  rate: number;
  dir: number;
  /** seconds since he arrived */ since: number;
  /** his velocity as he last touched down or caught a thread, in world units per second */ impact?: THREE.Vector3;
  /** where that was, seen from the spot he comes to rest on */ short?: THREE.Vector3;
  /** the stop has not been told of it yet */ struck?: boolean;
  /** crouching before the jump, 0 to 1 */ charge: number;
  station: number;
  /** seconds into the entrance, or null once it is over */ intro: number | null;
  hurry: boolean;
  /** opening web and sheet transition, 0 when off */ wipe: number;
  pull: number;
  /** backflip on click, 0 when off */ trick: number;
  /** how far he is into one of his little acts, 0 to 1 */ act: number;
  /** pointer from -1 to 1, raw and eased */ pointer: {x: number; y: number; sx: number; sy: number};
}

/** what the current frame works out, handed from one system to the next */
export interface Motion {
  /** position along the trip, 0 to the last stop */ shown: number;
  center: THREE.Vector3;
  heading: THREE.Vector3;
  yaw: number;
  /** the way he faced in the frame before */ yawBefore: number;
  pitch: number;
  roll: number;
  planted: boolean;
  /** 0 at a stop, 1 in full flight */ air: number;
  speed: number;
  /** how firmly he holds on to the web behind him */ cling: number;
  /** thread pulled tight between his fists */ taut: number;
  /** he is about to do something else, the bangle goes back on first */ stow: boolean;
  /** how far his left hand has let go of that thread, and how hard the right one pulls it in */ letGo: number;
  tug: number;
  sprint: number;
  /** how close he keeps to a wall */ hug: number;
  /** shake of the landing */ hit: number;
  aim: Aim | null;
  /** his arm really points at the target */ aligned: boolean;
  /** entrance: landed, camera settling, what is left of the special camera */ landed: boolean;
  settle: number;
  introWeight: number;
  /** spider-sense, 0 to 1, and the seconds it still lasts */ sense: number;
  senseFor: number;
  /** how far the landing holds his body below its resting height */ sink?: number;
  /** how far his support has given way this frame */ support?: THREE.Vector3;
  target: Pose;
  held: Holds;
  rotation: THREE.Quaternion;
  velocity: THREE.Vector3;
}

export type Legs = Leg[];

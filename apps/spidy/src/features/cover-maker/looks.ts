/* everything a visitor can pick for a cover: what the hero does, where, how it is printed */
import {POSES, type Pose} from '@/engine/hero/poses';
import type {SceneName} from './print/scenes';
import night from '@/assets/art/city-night.webp';
import dusk from '@/assets/art/city-dusk.webp';
import dawn from '@/assets/art/city-dawn.webp';
import noon from '@/assets/art/city-noon.webp';

type V3 = [number, number, number];
export interface Hold {
  /** where the thread runs, seen from the hero */ to: V3;
  /** 1: the web-shooting hand, 0: a fist round the thread */ sign: number;
  reach?: number;
}
export interface Act {
  name: string;
  /** printed when the visitor writes no line of their own */ line: string;
  pose: Pose;
  /** how the whole body is tipped, in degrees, after the turn */ roll: V3;
  /** which way he faces, in degrees; the visitor turns him on from here */ turn: number;
  tilt: number;
  /** lens in degrees, distance, and the point it looks at */ fov: number;
  far: number;
  look: V3;
  L?: Hold;
  R?: Hold;
  /** 1: an empty hand makes the web-shooting sign */ free?: number;
  /** stands on the corner of a roof */ roof?: boolean;
  /** the bangle spins on a thread between his fists */ spool?: boolean;
  /** head down on his thread */ hang?: boolean;
  /** the way he looks: the villain stands on that side, right unless told */ aim?: -1;
  /** names of sound words that go with it */ noises?: string[];
  /** lines behind him: none, rushing past, bursting out */ rush?: 'speed' | 'burst';
}

const act = (pose: Pose, more: Partial<Pose>): Pose => ({...pose, ...more});
export const ACTS: Act[] = [
  {
    name: 'Swing',
    noises: ['Thwip!', 'Whoosh!'],
    line: 'The night shift starts now',
    pose: act(POSES.kick, {hd: [-4, -14, 4]}),
    roll: [-14, 0, 20],
    turn: 24,
    tilt: -10,
    fov: 50,
    far: 2.75,
    look: [0.02, 1.14, 0],
    R: {to: [-0.12, 1, 0.12], sign: 0},
    free: 1,
    rush: 'speed',
  },
  {
    name: 'Crouch',
    line: 'Somebody has to watch the avenue',
    pose: POSES.perch,
    roll: [0, 0, 0],
    turn: 26,
    tilt: 5,
    fov: 42,
    far: 2.95,
    look: [0.02, 0.42, 0],
    roof: true,
  },
  {
    name: 'Hang',
    line: 'Looks fine from down here',
    pose: POSES.bat,
    roll: [0, 0, 180],
    turn: -20,
    tilt: 4,
    fov: 40,
    far: 3.75,
    look: [0, 0.62, 0],
    hang: true,
  },
  {
    name: 'Thwip',
    noises: ['Thwip!'],
    line: 'You there, hold still',
    pose: act(POSES.shoot, {hd: [-4, 16, -4], hr: [8, -10, 0], ch: [0, 0, 0]}),
    roll: [0, 0, 0],
    turn: -8,
    tilt: 4,
    fov: 60,
    far: 1.95,
    look: [0.12, 0.92, 0],
    L: {to: [0.42, -0.16, 1], sign: 1},
    roof: true,
    rush: 'burst',
  },
  {
    name: 'Leap',
    noises: ['Whoosh!'],
    line: 'No stairs today',
    pose: act(POSES.sprawl, {hd: [-30, 4, 0]}),
    roll: [34, 0, -14],
    turn: 14,
    tilt: 6,
    fov: 56,
    far: 2.75,
    look: [0.08, 1.12, 0.1],
    free: 1,
    rush: 'speed',
  },
  {
    name: 'Landing',
    noises: ['Krakoom!'],
    line: 'Mind the roof',
    pose: POSES.land,
    roll: [0, 0, 0],
    turn: 16,
    tilt: 9,
    fov: 46,
    far: 2.95,
    look: [0.06, 0.46, 0],
    roof: true,
    rush: 'burst',
  },
  {
    name: 'Bangle',
    line: 'Bring backup',
    pose: POSES.string,
    roll: [0, 0, 0],
    turn: 4,
    tilt: -9,
    fov: 42,
    far: 3.1,
    look: [0, 1.04, 0],
    roof: true,
    spool: true,
  },
  {
    name: 'Lookout',
    line: 'It came from the avenue',
    pose: POSES.lookout,
    roll: [0, 0, 0],
    turn: 30,
    tilt: 3,
    fov: 40,
    far: 3.35,
    look: [-0.02, 0.74, 0],
    roof: true,
  },
  {
    name: 'Salute',
    line: 'At your service, mostly at night',
    pose: POSES.salute,
    roll: [0, 0, 0],
    turn: 18,
    tilt: -4,
    fov: 40,
    far: 3.4,
    look: [0, 1.02, 0],
    roof: true,
  },
  {
    name: 'Ledge',
    line: 'Five more minutes',
    pose: POSES.sit,
    roll: [0, 0, 0],
    turn: 28,
    tilt: 6,
    fov: 42,
    far: 2.7,
    look: [0, 0.4, 0],
    roof: true,
  },
  {
    name: 'Dive',
    noises: ['Whoosh!'],
    line: 'It gets closer very fast',
    pose: act(POSES.glide, {hd: [-48, 6, 0]}),
    roll: [58, 0, 14],
    turn: 26,
    tilt: -6,
    fov: 58,
    far: 2.6,
    look: [0, 0.95, 0.1],
    free: 1,
    rush: 'speed',
  },
  {
    name: 'Brace',
    aim: -1,
    noises: ['Snap!'],
    line: 'Hold the line',
    pose: POSES.strain,
    roll: [0, 0, 0],
    turn: -24,
    tilt: 2,
    fov: 48,
    far: 2.8,
    look: [0, 0.84, 0],
    L: {to: [-0.9, 0.35, 0.5], sign: 0},
    R: {to: [-0.9, 0.3, 0.55], sign: 0},
    roof: true,
    rush: 'burst',
  },
];

export interface Place {
  name: string;
  art: string | null;
  /** drawn on the spot instead of a picture */ scene?: SceneName;
  /** how far down the tall picture the shorter cover is cut, 0 to 1 */ cut: number;
  /** light on him: from above, from below, the lamp, and how much his edges glow */ above: number;
  below: number;
  soft: number;
  key: number;
  hard: number;
  rim: number;
  /** side the lamp stands on */ side: 1 | -1;
  /** names of the title colours that stand off it, best first */ tints: string[];
}
export const PLACES: Place[] = [
  {
    name: 'Night',
    art: night,
    cut: 0.42,
    above: 0xf0cfe0,
    below: 0x4a1430,
    soft: 1.7,
    key: 0xfff0ec,
    hard: 2.3,
    rim: 1,
    side: 1,
    tints: ['Red', 'Gold'],
  },
  {
    name: 'Dusk',
    art: dusk,
    cut: 0.3,
    above: 0xffc4b4,
    below: 0x40182e,
    soft: 1.65,
    key: 0xffd9b4,
    hard: 2.3,
    rim: 0.7,
    side: -1,
    tints: ['Gold', 'Blue'],
  },
  {
    name: 'Dawn',
    art: dawn,
    cut: 0.45,
    above: 0xffd8c0,
    below: 0x4a2c50,
    soft: 1.65,
    key: 0xffd4a8,
    hard: 2.2,
    rim: 0.3,
    side: 1,
    tints: ['Blue', 'Red'],
  },
  {
    name: 'Noon',
    art: noon,
    cut: 0.3,
    above: 0xdbe8ff,
    below: 0x35427a,
    soft: 1.8,
    key: 0xfff5de,
    hard: 2.1,
    rim: 0,
    side: -1,
    tints: ['Red', 'Gold'],
  },
  {
    name: 'Great web',
    art: null,
    scene: 'web',
    cut: 0,
    above: 0xffe2dc,
    below: 0x501020,
    soft: 1.75,
    key: 0xfff6ec,
    hard: 2.3,
    rim: 0.5,
    side: 1,
    tints: ['Gold', 'Black'],
  },
  {
    name: 'Portal',
    art: null,
    scene: 'portal',
    cut: 0,
    above: 0xffe0ff,
    below: 0x2a1c70,
    soft: 1.75,
    key: 0xffffff,
    hard: 2.2,
    rim: 1,
    side: -1,
    tints: ['Gold', 'Red'],
  },
  {
    name: 'Spray wall',
    art: null,
    scene: 'emblem',
    cut: 0,
    above: 0xffdcd8,
    below: 0x401020,
    soft: 1.7,
    key: 0xfff4ea,
    hard: 2.3,
    rim: 1,
    side: 1,
    tints: ['Red', 'Gold'],
  },
  {
    name: 'Danger',
    art: null,
    scene: 'danger',
    cut: 0,
    above: 0xfff0c8,
    below: 0x6a2a10,
    soft: 1.8,
    key: 0xfff8e0,
    hard: 2.2,
    rim: 0,
    side: -1,
    tints: ['Blue', 'Red'],
  },
];

export const PRINTS = ['Full colour', 'Noir', 'Red ink', 'Old paper', 'Misprint', 'Glitch', 'Foil'] as const;
export const TITLES = ['Arch', 'Rise', 'Swell'] as const;
export const SIZES = [
  {name: 'Cover', w: 1080, h: 1350},
  {name: 'Phone wallpaper', w: 1080, h: 1920},
] as const;

/** colours of the title: face, side of the block, shine on top, dots at the foot, threads of the web on it */
export interface Tint {
  name: string;
  fill: string;
  side: string;
  shine: string;
  dots: string;
  thread: string;
}
export const TINTS: Tint[] = [
  {
    name: 'Red',
    fill: '#d81f30',
    side: '#7d0d1e',
    shine: 'rgba(255,120,96,.75)',
    dots: 'rgba(90,4,22,.62)',
    thread: 'rgba(40,2,14,.8)',
  },
  {
    name: 'Gold',
    fill: '#ffc021',
    side: '#a3430c',
    shine: 'rgba(255,248,190,.9)',
    dots: 'rgba(226,84,10,.7)',
    thread: 'rgba(110,34,4,.8)',
  },
  {
    name: 'Blue',
    fill: '#1f8cf0',
    side: '#122f86',
    shine: 'rgba(150,226,255,.85)',
    dots: 'rgba(16,34,120,.65)',
    thread: 'rgba(8,16,66,.8)',
  },
  {
    name: 'Green',
    fill: '#57b82c',
    side: '#4a1f86',
    shine: 'rgba(214,255,140,.85)',
    dots: 'rgba(20,82,30,.65)',
    thread: 'rgba(10,46,20,.8)',
  },
  {
    name: 'Black',
    fill: '#1d1930',
    side: '#5b5488',
    shine: 'rgba(120,124,196,.8)',
    dots: 'rgba(4,3,12,.7)',
    thread: 'rgba(226,230,255,.85)',
  },
];

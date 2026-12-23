/* everything a visitor can pick for a cover: what the hero does, where, how it is printed */
import {POSES} from '../scene/poses';
import night from '../assets/art/city-night.webp';
import dusk from '../assets/art/city-dusk.webp';
import dawn from '../assets/art/city-dawn.webp';
import noon from '../assets/art/city-noon.webp';

type V3 = [number, number, number];
export interface Hold {
  /** where the thread runs, seen from the hero */ to: V3;
  /** 1: the web-shooting hand, 0: a fist round the thread */ sign: number; reach?: number;
}
export interface Act {
  name: string;
  /** printed when the visitor writes no line of their own */ line: string;
  pose: any;
  /** how the whole body is tipped, in degrees, after the turn */ roll: V3;
  /** which way he faces, in degrees; the visitor turns him on from here */ turn: number; tilt: number;
  /** lens in degrees, distance, and the point it looks at */ fov: number; far: number; look: V3;
  L?: Hold; R?: Hold;
  /** 1: an empty hand makes the web-shooting sign */ free?: number;
  /** stands on the corner of a roof */ roof?: boolean;
  /** the bangle spins on a thread between his fists */ spool?: boolean;
  /** head down on his thread */ hang?: boolean;
  /** lines behind him: none, rushing past, bursting out */ rush?: 'speed' | 'burst';
}

const act = (pose: any, more: any) => ({...pose, ...more});
export const ACTS: Act[] = [
  {name: 'Swing', line: 'The night shift starts now', pose: act(POSES.kick, {hd: [-4, -14, 4]}), roll: [-14, 0, 20], turn: 24, tilt: -10, fov: 50, far: 2.75, look: [.02, 1.14, 0], R: {to: [-.12, 1, .12], sign: 0}, free: 1, rush: 'speed'},
  {name: 'Crouch', line: 'Somebody has to watch the avenue', pose: POSES.perch, roll: [0, 0, 0], turn: 26, tilt: 5, fov: 42, far: 2.95, look: [.02, .42, 0], roof: true},
  {name: 'Hang', line: 'Looks fine from down here', pose: POSES.bat, roll: [0, 0, 180], turn: -20, tilt: 4, fov: 40, far: 3.75, look: [0, .62, 0], hang: true},
  {name: 'Thwip', line: 'You there, hold still', pose: act(POSES.shoot, {hd: [-4, 16, -4], hr: [8, -10, 0], ch: [0, 0, 0]}), roll: [0, 0, 0], turn: -8, tilt: 4, fov: 60, far: 1.95, look: [.12, .92, 0], L: {to: [.42, -.16, 1], sign: 1}, roof: true, rush: 'burst'},
  {name: 'Leap', line: 'No stairs today', pose: act(POSES.sprawl, {hd: [-30, 4, 0]}), roll: [34, 0, -14], turn: 14, tilt: 6, fov: 56, far: 2.75, look: [.08, 1.12, .1], free: 1, rush: 'speed'},
  {name: 'Landing', line: 'Mind the roof', pose: POSES.land, roll: [0, 0, 0], turn: 16, tilt: 9, fov: 46, far: 2.95, look: [.06, .46, 0], roof: true, rush: 'burst'},
  {name: 'Bangle', line: 'Bring backup', pose: POSES.string, roll: [0, 0, 0], turn: 4, tilt: -9, fov: 42, far: 3.1, look: [0, 1.04, 0], roof: true, spool: true},
  {name: 'Lookout', line: 'It came from the avenue', pose: POSES.lookout, roll: [0, 0, 0], turn: 30, tilt: 3, fov: 40, far: 3.35, look: [-.02, .74, 0], roof: true},
];

export interface Place {
  name: string; art: string | null;
  /** how far down the tall picture the shorter cover is cut, 0 to 1 */ cut: number;
  /** light on him: from above, from below, the lamp, and how much his edges glow */ above: number; below: number; soft: number; key: number; hard: number; rim: number;
  /** side the lamp stands on */ side: 1 | -1;
  /** chip shown on the button */ chip: string;
}
export const PLACES: Place[] = [
  {name: 'Night', art: night, cut: .42, above: 0xf0cfe0, below: 0x4a1430, soft: 1.7, key: 0xfff0ec, hard: 2.3, rim: 1, side: 1, chip: '#3a0a18'},
  {name: 'Dusk', art: dusk, cut: .3, above: 0xffc4b4, below: 0x40182e, soft: 1.65, key: 0xffd9b4, hard: 2.3, rim: .7, side: -1, chip: '#b3242c'},
  {name: 'Dawn', art: dawn, cut: .45, above: 0xffd8c0, below: 0x4a2c50, soft: 1.65, key: 0xffd4a8, hard: 2.2, rim: .3, side: 1, chip: '#ff8f6b'},
  {name: 'Noon', art: noon, cut: .3, above: 0xdbe8ff, below: 0x35427a, soft: 1.8, key: 0xfff5de, hard: 2.1, rim: 0, side: -1, chip: '#5a9df0'},
  {name: 'Web', art: null, cut: 0, above: 0xffe2dc, below: 0x501020, soft: 1.75, key: 0xfff6ec, hard: 2.3, rim: .5, side: 1, chip: '#d81f30'},
];

export const PRINTS = ['Full colour', 'Noir', 'Red ink', 'Old paper'] as const;
export const TITLES = ['Arch', 'Rise', 'Swell'] as const;
export const SIZES = [{name: 'Cover', w: 1080, h: 1350}, {name: 'Phone wallpaper', w: 1080, h: 1920}] as const;

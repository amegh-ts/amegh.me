/* all of him stays in the picture, above the card where the card lies under him. Looks a little way ahead along the flight, works out how far the camera would
   have to slide, or how much wider it would have to see, and eases there before it is needed */
import * as THREE from 'three';
import {reduced} from '@/app/store';
import type {Engine} from '@/engine/core/engine';
import {PERIOD, crouchTime, wayOf} from '@/engine/flight/clock';
import {clamp, deg, smoothstep, V} from '@/engine/lib/math';

/** seconds looked ahead */
const AHEAD = [0, 0.08, 0.16, 0.24, 0.32, 0.4],
  /** pixels kept free round him, on a desktop and on a phone */
  EDGE = 48,
  EDGE_NARROW = 22,
  /** pixels that hold even where the easing has not caught up */
  LAST = 10,
  /** widest it sees to fit him, as a share of the usual */
  WIDEST = 1.4,
  /** how fast the correction follows: going out, and coming back */
  OUT = 11,
  BACK = 3.5;

/** the slides that keep every mark inside: no less than `least`, no more than `most`, in world units at his distance.
    `room` is half the free picture there */
const span = () => ({least: 0, most: 0, room: 0});
type Span = ReturnType<typeof span>;
const clear = (v: Span) => void Object.assign(v, {least: -1e9, most: 1e9, room: 0});
/** one mark, `at` half-pictures off the middle, to be held between `low` and `high` */
function add(v: Span, at: number, low: number, high: number, half: number) {
  v.least = Math.max(v.least, (at - high) * half);
  v.most = Math.min(v.most, (at - low) * half);
  v.room = Math.max(v.room, ((high - low) / 2) * half);
}
/** the smallest slide that does it. Where the look ahead asks more than one slide can give, it is shared out, but never
    so far that he leaves the picture now */
function slide(all: Span, now: Span) {
  const wish = all.least > all.most ? (all.least + all.most) / 2 : clamp(0, all.least, all.most);
  return now.least > now.most ? (now.least + now.most) / 2 : clamp(wish, now.least, now.most);
}
const within = (value: number, v: Span) => (v.least > v.most ? (v.least + v.most) / 2 : clamp(value, v.least, v.most));
/** how much wider it has to see for one slide to be enough */
const wider = (v: Span) => (v.least > v.most ? 1 + (v.least - v.most) / (2 * v.room) : 1);

export function makeKeep(e: Engine) {
  const {trip: s, motion: m, view, camera, places, legs, points} = e,
    marks = [V(), V(), V(), V(), V(), V()],
    feet = [e.hero.bones.footL, e.hero.bones.footR],
    later = V(),
    now = V(),
    spot = V(),
    seen = V(),
    side = V(),
    /* how far it may slide across and up and still hold him: now, and over the whole look ahead */
    across = {now: span(), all: span()},
    upward = {now: span(), all: span()},
    last = {across: span(), upward: span()},
    /* two soft steps in a row, so it starts and stops gently: across, up, how much wider */
    first = [0, 0, 1],
    eased = [0, 0, 1],
    want = [0, 0, 1];

  /** how far he will have moved `h` seconds from now */
  function moved(h: number, out: THREE.Vector3) {
    out.set(0, 0, 0);
    if (s.at === null) {
      const l = legs[s.leg],
        way = wayOf(s);
      l.flown(s.tau, way.back, now, way.turned);
      l.flown(s.tau + s.rate * h, way.back, out, way.turned);
      out.sub(now);
    } else if (s.charge > 0 && s.goal !== s.at) {
      const way = Math.sign(s.goal - s.at),
        l = legs[way > 0 ? s.at : s.at - 1],
        start = way > 0 ? 0 : l.T,
        flying = h - (1 - s.charge) * crouchTime(places[s.at]);
      if (flying <= 0) return out;
      l.flown(start, way < 0, now);
      l.flown(start + way * PERIOD * flying, way < 0, out);
      out.sub(now);
    }
    return out;
  }

  /** how far the card of the stop ahead has come up, 0 to 1: it rises over the last stretch of the last flight */
  function coming(at: number) {
    if (s.at !== null) return 1;
    if (s.leg + (s.dir > 0 ? 1 : 0) !== at) return 0;
    return 1 - smoothstep(0.5, 1.8, s.dir > 0 ? legs[s.leg].T - s.tau : s.tau);
  }

  let busy = false;
  function measure() {
    /* hanging, he swings on long after he has arrived */
    busy =
      s.at === null || s.charge > 0 || s.trick > 0 || s.since < 1.2 || (s.since < 5 && places[s.at].stance === 'hang');
    want[0] = want[1] = 0;
    want[2] = 1;
    if (!busy) return;
    const pad = view.narrow ? EDGE_NARROW : EDGE,
      wide = 1 - (2 * pad) / view.width,
      high = 1 - (2 * pad) / view.height,
      tan = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    marks[0].copy(points.head).y += 0.3;
    marks[1].copy(points.handL);
    marks[2].copy(points.handR);
    marks[3].copy(m.center);
    feet.forEach((bone, i) => bone.getWorldPosition(marks[4 + i]));
    /* the card under him, on a phone held upright: nothing of him goes below its upper edge */
    const at = s.at ?? s.goal,
      floor = view.shots[at]?.floor,
      card = floor ? coming(at) : 0,
      below = card ? -1 + card * ((2 * floor!) / view.height) : -1;
    for (const v of [across.now, across.all, upward.now, upward.all, last.across, last.upward]) clear(v);
    const lastWide = 1 - (2 * LAST) / view.width,
      lastHigh = 1 - (2 * LAST) / view.height;
    for (const h of AHEAD) {
      if (s.at !== null && h > 0 && s.charge === 0) break;
      moved(h, later);
      for (const mark of marks) {
        spot.copy(mark).add(later);
        const far = -seen.copy(spot).applyMatrix4(camera.matrixWorldInverse).z;
        /* flying toward the camera, where he will be is almost on the lens: no slide could answer that */
        if (far < 1 || (h > 0 && far < 0.6 * -seen.copy(mark).applyMatrix4(camera.matrixWorldInverse).z)) continue;
        spot.project(camera);
        add(across.all, spot.x, -wide, wide, far * tan * camera.aspect);
        add(upward.all, spot.y, Math.max(-high, below), high, far * tan);
        if (h === 0) {
          add(across.now, spot.x, -wide, wide, far * tan * camera.aspect);
          add(upward.now, spot.y, Math.max(-high, below), high, far * tan);
          add(last.across, spot.x, -lastWide, lastWide, far * tan * camera.aspect);
          add(last.upward, spot.y, Math.max(-lastHigh, below), lastHigh, far * tan);
        }
      }
    }
    want[0] = slide(across.all, across.now);
    want[1] = slide(upward.all, upward.now);
    want[2] = clamp(Math.max(wider(across.all), wider(upward.all)), 1, WIDEST);
  }

  /** after the camera has been placed for the frame */
  return () => {
    if (reduced || m.introWeight > 0) {
      first.splice(0, 3, 0, 0, 1);
      eased.splice(0, 3, 0, 0, 1);
      return;
    }
    measure();
    for (let i = 0; i < 3; i++) {
      const rest = i === 2 ? 1 : 0,
        rate = Math.abs(want[i] - rest) > Math.abs(first[i] - rest) ? OUT : BACK,
        k = 1 - Math.exp(-s.dt * rate);
      if (s.snap || s.reframe) first[i] = eased[i] = want[i];
      else {
        first[i] += (want[i] - first[i]) * k;
        eased[i] += (first[i] - eased[i]) * (1 - Math.exp(-s.dt * Math.max(rate, 7)));
      }
    }
    /* the edge of the picture itself is never given up, only approached less smoothly */
    let [x, y, grown] = eased;
    if (busy) {
      x = within(x, last.across);
      y = within(y, last.upward);
      grown = clamp(Math.max(grown, wider(last.across), wider(last.upward)), 1, WIDEST);
    }
    if (Math.abs(x) < 1e-3 && Math.abs(y) < 1e-3 && grown < 1.001) return;
    camera.position.addScaledVector(side.setFromMatrixColumn(camera.matrixWorld, 0), x);
    camera.position.addScaledVector(side.setFromMatrixColumn(camera.matrixWorld, 1), y);
    camera.fov = deg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * grown));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  };
}

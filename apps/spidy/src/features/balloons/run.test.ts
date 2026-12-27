/* a balloon that drifts after him may never drift across his face: played through his get-up from the push-ups */
import * as THREE from 'three';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {ACTS} from '@/engine/hero/idle/acts';
import {track} from '@/engine/hero/motion';
import type {Pose} from '@/engine/hero/poses';

afterEach(() => vi.unstubAllGlobals());

/** where his head is `t` seconds into the push-ups, near enough: hips, then up the spine */
function headOf() {
  const act = ACTS.pushUps,
    play = track(act.keys.map(([at, pose]) => [at, pose])),
    pose = {} as Pose,
    turn = ([x, y, z]: readonly number[]) =>
      new THREE.Quaternion().setFromEuler(
        new THREE.Euler(...([x!, y!, z!].map(THREE.MathUtils.degToRad) as [number, number, number]), 'YXZ'),
      );
  return (t: number) => {
    play(Math.min(t, act.length), pose);
    const hips = turn(pose.hr),
      spine = hips.clone().multiply(turn(pose.sp)),
      chest = spine.clone().multiply(turn(pose.ch));
    return new THREE.Vector3(...(pose.hips as [number, number, number]))
      .add(new THREE.Vector3(0, 0.09, 0).applyQuaternion(hips))
      .add(new THREE.Vector3(0, 0.17, 0).applyQuaternion(spine))
      .add(new THREE.Vector3(0, 0.42, 0).applyQuaternion(chest));
  };
}

const element = (more: object = {}) => {
  const attributes = new Set<string>();
  return {
    attributes,
    style: {setProperty() {}} as Record<string, unknown>,
    dataset: {},
    children: [],
    setAttribute: (name: string) => void attributes.add(name),
    removeAttribute: (name: string) => void attributes.delete(name),
    contains: () => false,
    ...more,
  };
};

describe('a balloon over him as he gets up', () => {
  it('stays off his head, and is gone when the balloons are taken down', async () => {
    let clock = 100;
    const width = 1440,
      height = 900,
      /* pixels to a world unit, and his head in them, as at that stop on a desktop */
      scale = 207,
      radius = 37,
      words = {width: 176, height: 64};
    vi.stubGlobal('performance', {now: () => clock * 1000});
    vi.stubGlobal('window', {setTimeout: () => 0});
    vi.stubGlobal('localStorage', {getItem: () => null, setItem() {}});
    vi.stubGlobal('matchMedia', () => ({matches: false}));
    vi.stubGlobal('addEventListener', () => {});
    vi.stubGlobal('document', {
      hidden: false,
      addEventListener() {},
      querySelector: () => null,
      querySelectorAll: () => [],
      documentElement: {classList: {contains: () => false}},
    });
    const {run} = await import('./run');
    /* a page just opened, so that he has something to say */
    const open = () => {
      const layer = element({clientWidth: width, clientHeight: height}),
        pop = element(),
        text = element({offsetWidth: words.width, offsetHeight: words.height, scrollWidth: words.width});
      let see: (sight: object) => void = () => {};
      const stop = run(
        {layer, pop, text, body: element(), trail: element()} as never,
        {
          store: {get: () => ({shown: 0, cover: false}), subscribe: () => () => {}},
          stops: ['cover'],
          still: false,
          watchHero: (f: typeof see) => ((see = f), () => {}),
          watchDeeds: () => () => {},
        } as never,
      );
      return {layer, pop, see: (sight: object) => see(sight), stop};
    };
    const head = headOf(),
      start = head(0),
      /* the way he faces at it: what he moves along his own front goes across the picture */
      yaw = THREE.MathUtils.degToRad((ACTS.pushUps as {face?: number}).face ?? 0),
      at = (t: number): [number, number] => {
        const h = head(t);
        return [
          width * 0.6 + ((h.z - start.z) * Math.sin(yaw) + (h.x - start.x) * Math.cos(yaw)) * scale,
          height * 0.4 - (h.y - start.y) * scale,
        ];
      },
      show = (page: ReturnType<typeof open>, spot: [number, number]) =>
        page.see({head: spot, mouth: [spot[0], spot[1] + radius / 4], radius, at: 0, flipping: false, scripted: false});
    let shown = 0;
    /* a line may go up at any moment of the act */
    for (let from = 0; from < ACTS.pushUps.length; from += 0.5) {
      clock = 100;
      const page = open();
      for (let i = 0; i < 200; i++, clock += 1 / 60) show(page, at(from));
      for (let t = from; t < from + 5; t += 1 / 60, clock += 1 / 60) {
        const [x, y] = at(t);
        show(page, [x, y]);
        const moved = /translate\(([-\d.]+)px,([-\d.]+)px/.exec(String(page.pop.style.transform));
        if (!page.layer.attributes.has('data-on') || !moved) continue;
        shown++;
        /* the box its words sit in, with their margin, against his head */
        const dx = Math.max(0, Math.abs(x - Number(moved[1])) - (words.width / 2 + 12)),
          dy = Math.max(0, Math.abs(y - Number(moved[2])) - (words.height / 2 + 9));
        expect(Math.hypot(dx, dy)).toBeGreaterThan(radius - 1);
      }
      page.stop();
      expect([...page.layer.attributes]).toEqual([]);
    }
    expect(shown).toBeGreaterThan(0);
  });
});

/* puts the city, the hero and all systems together, and runs them in order every frame */
import * as THREE from 'three';
import {reduced, store} from '@/app/store';
import * as sound from '@/engine/audio/sound';
import {makeFollow} from '@/engine/camera/follow';
import {frameStops, makeView, measure} from '@/engine/camera/framing';
import {anchorArm} from '@/engine/city/anchor';
import {build} from '@/engine/city/build';
import {crane} from '@/engine/city/crane';
import {plan} from '@/engine/city/layout';
import {roof} from '@/engine/city/roof';
import {makeDust} from '@/engine/effects/dust';
import {makeCues} from '@/engine/effects/landing';
import {makeShade} from '@/engine/effects/shade';
import {makeTingle} from '@/engine/effects/tingle';
import {makeWords} from '@/engine/effects/words';
import {makeAirborne} from '@/engine/flight/airborne';
import {makeClock, type Page} from '@/engine/flight/clock';
import {makeLeg} from '@/engine/flight/leg';
import {makeBody, SCALE} from '@/engine/hero/body';
import {makeGrounded} from '@/engine/hero/grounded';
import {makeMoves} from '@/engine/hero/moves';
import {makeSense} from '@/engine/hero/sense';
import {makeIdle} from '@/engine/hero/idle';
import {makeRunner} from '@/engine/hero/skeleton';
import type {Kit} from '@/engine/hero/suit';
import {listen} from '@/engine/input/pointer';
import {lens} from '@/engine/lib/line';
import {inkK} from '@/engine/lib/materials';
import {shaded} from '@/engine/lib/shapes';
import {clamp, rad, smoothstep as ss, V} from '@/engine/lib/math';
import {setLight} from '@/engine/sky/light';
import {makeRain} from '@/engine/sky/rain';
import {makeSea} from '@/engine/sky/sea';
import {makeSky} from '@/engine/sky/sky';
import {U} from '@/engine/sky/uniforms';
import {makeShots} from '@/engine/webs/shots';
import {makeThreads} from '@/engine/webs/threads';
import type {CityExtra, Engine, Extras} from './engine';
import {endIntro, startIntro, wantsIntro} from './intro';
import {makePost} from './post';
import {makeQuality} from './quality';
import {makeStage} from './stage';
import {makeMotion, makeTrip, resetMotion} from './state';
import {installTestHook} from './testHook';
import type {HeroPoints, StopDef, ToScreen} from './types';

/** returns a cleanup */
export function createCity(canvas: HTMLCanvasElement, page: Page, kit: Kit, stops: StopDef[], extras: Extras) {
  const life = new AbortController(),
    {signal} = life,
    root = document.documentElement,
    mobile = matchMedia('(max-width:820px),(pointer:coarse)').matches;
  const {renderer, scene, fog, camera, soft, key} = makeStage(canvas, mobile);
  const places = stops.map(s => s.place),
    lights = stops.map(s => s.light),
    last = stops.length - 1,
    legs = places
      .slice(0, -1)
      .map((p, i) => makeLeg(p.position, places[i + 1].position, i, p.wallRun, p.stance === 'cling'));

  /* the city. One seeded row of random numbers runs through all of it, so the order matters */
  makeSky(scene);
  makeSea(scene, mobile);
  const lots = plan(places, legs, mobile),
    city = build(scene, lots, places, mobile);
  for (const lot of lots) {
    const p = lot.own >= 0 ? places[lot.own] : null;
    if (p?.roof?.dressed)
      shaded(roof(scene, lot, p.position[1] - (p.roof.ledge ? 0.5 : 0), p.roof.ledge ? p.position : null));
  }
  const groups = places.map(p => {
    const g = new THREE.Group();
    g.position.fromArray(p.position);
    g.rotation.y = rad(p.azimuth);
    scene.add(g);
    return g;
  });
  const roofs = lots.flatMap(({x, z, w, d, h, steps}) => (h && !steps ? [{x, z, w, d, h}] : []));
  const scenes = stops.map((stop, i) => {
    const [x0, y0, z0] = stop.place.position,
      a = rad(stop.place.azimuth);
    const made = stop.build?.({
      group: groups[i],
      scene,
      place: stop.place,
      roofs,
      solid: (x, z, w, d, bottom, top) => [
        x0 + x * Math.cos(a) + z * Math.sin(a),
        z0 - x * Math.sin(a) + z * Math.cos(a),
        w,
        d,
        y0 + bottom,
        y0 + top,
      ],
    });
    shaded(groups[i]);
    return made ?? {};
  });

  const hero = makeRunner(kit);
  hero.root.scale.setScalar(SCALE);
  scene.add(hero.root);
  const threads = makeThreads(scene);
  shaded(threads.bangles.L.root);
  shaded(threads.bangles.R.root);
  shaded(hero.root);
  const dust = makeDust(scene),
    words = makeWords(scene),
    tingle = makeTingle(scene),
    shade = makeShade(scene),
    rain = makeRain(scene, mobile);
  const cranes = legs.map(l => [0, 1].map(n => anchorArm(scene, l, n, lots, () => crane(scene, l, n))));
  const webs = makeShots(scene, [...city.boxes, ...scenes.flatMap(s => s.solids ?? [])]);

  /* what the systems share */
  const post = makePost(renderer, mobile),
    view = makeView(),
    trip = makeTrip(page.station()),
    motion = makeMotion(),
    points: HeroPoints = {handL: V(), handR: V(), palmL: V(), palmR: V(), chest: V(), head: V()},
    spot = V();
  const toScreen: ToScreen = p => {
    spot.copy(p).project(camera);
    return [((spot.x + 1) / 2) * view.width, ((1 - spot.y) / 2) * view.height];
  };
  const engine = {
    stops,
    places,
    legs,
    last,
    scenes,
    mobile,
    scene,
    camera,
    hero,
    points,
    kit,
    post,
    view,
    webs,
    threads,
    trip,
    motion,
    toScreen,
    stopYaw: i => rad(places[i].azimuth + places[i].turn),
    settled: () => trip.intro === null && trip.at !== null && trip.goal === trip.at && trip.trick === 0,
    signal,
  } as Engine;
  engine.idle = makeIdle(engine);

  const quality = makeQuality(Math.min(devicePixelRatio || 1, mobile ? 1.25 : 1.75), layout);
  function layout() {
    measure(view, canvas);
    renderer.setPixelRatio(quality.ratio);
    renderer.setSize(view.width, view.height, false);
    post.resize(view.width, view.height, quality.ratio);
    camera.aspect = view.width / view.height;
    trip.pull = 0;
    frameStops(view, places);
  }
  layout();

  const tick = makeClock(engine, page),
    grounded = makeGrounded(engine),
    airborne = makeAirborne(engine),
    moves = makeMoves(engine),
    sense = makeSense(engine),
    body = makeBody(engine),
    follow = makeFollow(engine),
    cues = makeCues(engine, {dust, shade, words});
  listen(engine);
  const living: CityExtra[] = [];

  /** which pose he takes, and where */
  function act() {
    const {at, goal, dt} = trip;
    resetMotion(motion);
    threads.clear();
    engine.idle.step();
    if (at !== null && goal !== at) webs.cancel();
    motion.aim = trip.trick === 0 ? webs.aim() : null;
    const free = !motion.aim && trip.since > 1.5 && trip.trick === 0 && trip.charge === 0 && trip.act === 0;
    scenes.forEach((s, i) => s.performer?.step(dt, at === i && free && !reduced));
    if (at !== null) grounded(at);
    else airborne();
    moves();
  }

  /** entrance: tracking shot, then a beat on the landing, then the camera settles into the page */
  function entrance() {
    const {intro, at, since} = trip,
      landed = intro !== null && at !== null;
    motion.landed = landed;
    motion.settle = landed ? ss(1.15, 1.95, since) : 0;
    motion.introWeight = intro === null ? 0 : 1 - motion.settle;
    if (intro !== null) root.classList.toggle('named', landed && since > 0.1 && since < 1.2);
  }

  function web() {
    const {aim} = motion,
      out = aim ? threads.bangles[aim.arm] : null;
    threads.draw(engine);
    threads.wear(engine);
    engine.idle.draw();
    webs.update(
      trip.dt,
      trip.at,
      aim?.arm === 'R' ? points.handR : points.handL,
      motion.aligned,
      camera,
      out && {at: out.root.position, out: out.out},
    );
  }

  function weather() {
    const {time} = trip,
      {shown} = motion,
      still = reduced ? 0 : time;
    key.position
      .copy(follow.focus)
      .add(spot.set(-0.5, 0.75, 0.65).applyQuaternion(camera.quaternion).multiplyScalar(20));
    key.target.position.copy(follow.focus);
    U.uHero.value.copy(motion.center).sub(camera.position).normalize();
    U.uTime.value = time;
    setLight(lights, shown, soft, key, fog);
    /* in a dark sky the light follows him a little */
    const lift = motion.air * U.uNight.value;
    soft.intensity *= 1 + 0.75 * lift;
    key.intensity *= 1 + 0.25 * lift;
    U.uRimUp.value *= 1 + 1.6 * lift;
    rain(U.uRain.value * (reduced ? 0 : 1), time, camera, motion.velocity);
    sound.setRain(U.uRain.value);
    scenes.forEach((s, i) => s.always?.(Math.abs(shown - i), still));
  }

  /** only what is near him is drawn */
  function surroundings() {
    const {at, since, time} = trip,
      {shown} = motion;
    groups.forEach((g, i) => (g.visible = Math.abs(i - shown) < 0.985));
    cranes.forEach((c, i) => c.forEach(g => (g.visible = Math.abs(i + 0.5 - shown) < 1.6)));
    scenes.forEach((s, i) => {
      if (groups[i].visible) s.update?.({time, hero: points, calm: reduced, near: at === i && since > 0.15});
    });
    if (!reduced) city.traffic(time);
  }

  /** the card shows once he is about to land */
  function card() {
    const {at, goal, dir, leg, tau, intro, station} = trip,
      i = Math.round(station),
      landing =
        at === null && goal === i && (dir > 0 ? leg + 1 === i && legs[leg].T - tau < 0.8 : leg === i && tau < 0.8);
    store.set({
      flight: at === null && intro === null && trip.pull === 0 && motion.air > 0.55 ? leg : null,
      shown: intro === null && Math.abs(station - i) < 0.3 && (reduced || at === i || landing) ? i : null,
    });
  }

  function draw() {
    const {uniforms: u} = post,
      {wipe, pull, since, time} = trip,
      [x, y] = toScreen(points.chest);
    u.uTime.value = reduced ? 0 : time;
    u.uWipe.value = wipe;
    u.uPull.value = pull;
    u.uSplit.value = reduced
      ? 0
      : (motion.hit ? 9 * Math.exp(-since * 6) : 0) + motion.sense * (motion.senseFor > 0 ? 1.6 : 0);
    u.uSpeed.value = reduced ? 0 : motion.air * clamp((motion.speed - 20) / 14) * 0.5;
    u.uFocus.value.set(x / view.width, 1 - y / view.height);
    if (quality.level < 2 || wipe > 0 || pull > 0) post.draw(scene, camera);
    else renderer.render(scene, camera);
  }

  let before = performance.now();
  /** `forced`: a fixed step in seconds, for tests */
  function frame(now: number, forced?: number) {
    const raw = now - before;
    before = now;
    tick(raw, forced);
    act();
    entrance();
    sense();
    body();
    follow.update();
    living.forEach(x => x.update());
    cues.ground();
    cues.speak();
    tingle(motion.sense, points.head, 0, trip.time, camera);
    const half = Math.tan(rad(camera.fov / 2));
    inkK.value = (4 * half) / view.height;
    lens.value = half / Math.tan(rad(20));
    web();
    if (motion.landed && trip.since > 1.95) endIntro(engine);
    weather();
    surroundings();
    card();
    draw();
    if (!forced && !trip.snap && !trip.pull && raw < 120) quality.measure(raw);
    trip.snap = false;
  }

  let raf = 0,
    running = false;
  const loop = (now: number) => {
    frame(now);
    raf = requestAnimationFrame(loop);
  };
  const start = () => {
    if (running) return;
    running = true;
    before = performance.now();
    raf = requestAnimationFrame(loop);
  };
  const stop = () => {
    running = false;
    cancelAnimationFrame(raf);
  };
  /* the city rests while the tab is hidden or somebody is busy at the cover desk */
  const rest = () => (document.hidden || store.get().cover ? stop() : start()),
    quiet = store.subscribe(rest);
  document.addEventListener('visibilitychange', rest, {signal});
  canvas.addEventListener(
    'webglcontextlost',
    e => {
      e.preventDefault();
      stop();
      canvas.hidden = true;
      root.classList.remove('gl');
    },
    {signal},
  );
  canvas.addEventListener('webglcontextrestored', () => location.reload(), {signal});
  addEventListener(
    'resize',
    () => {
      if (!view.narrow && canvas.clientWidth === view.width && canvas.clientHeight === view.height) return;
      layout();
      trip.snap = true;
      if (!running) frame(performance.now());
    },
    {signal},
  );

  if (location.hash === '#test') installTestHook(engine, {frame, start, stop, renderer});
  if (wantsIntro()) startIntro(engine);
  if (!reduced) trip.wipe = 1;
  frame(performance.now(), 1 / 60);
  start();
  const wake = window.setTimeout(() => {
    for (const load of extras)
      load().then(
        make => !signal.aborted && living.push(make(engine)),
        () => console.warn('An extra did not load; the city works without it.'),
      );
  }, 1200);
  return () => {
    clearTimeout(wake);
    living.forEach(x => x.dispose?.());
    stop();
    quiet();
    life.abort();
    document.body.style.cursor = '';
    scenes.forEach(s => s.dispose?.());
    post.dispose();
    renderer.dispose();
  };
}

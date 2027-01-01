/* puts the city, the hero and all systems together, and runs them in order every frame */
import * as THREE from 'three';
import {footing} from '@/engine/solids/footing';
import {himShapes} from '@/engine/solids/him';
import {topGrade} from '@/app/begin';
import {learn, picked} from '@/app/prefs';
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
import {arrival, makeLeg} from '@/engine/flight/leg';
import {makeBody, SCALE} from '@/engine/hero/body';
import {makeGrounded} from '@/engine/hero/grounded';
import {makeMoves} from '@/engine/hero/moves';
import {makeSense} from '@/engine/hero/sense';
import {makeIdle} from '@/engine/hero/idle';
import {makeRunner} from '@/engine/hero/skeleton';
import type {Kit} from '@/engine/hero/suit';
import {listen} from '@/engine/input/pointer';
import {type Ground, join, rich, sample, SUN} from '@/engine/look/sample';
import {lens} from '@/engine/lib/line';
import {inkK} from '@/engine/lib/materials';
import {FINE, restWhileHidden} from '@/engine/lib/merge';
import {shaded} from '@/engine/lib/shapes';
import {clamp, rad, smoothstep as ss, V} from '@/engine/lib/math';
import {recheckDay} from '@/engine/sky/day';
import {setLight} from '@/engine/sky/light';
import {recheckSeason} from '@/engine/sky/season';
import {makeAir} from '@/engine/sky/air';
import {makeRain} from '@/engine/sky/rain';
import {makeSea} from '@/engine/sky/sea';
import {WATER} from '@/engine/sky/water';
import {makeSky} from '@/engine/sky/sky';
import {makeWeather, skies} from '@/engine/sky/weather';
import {U} from '@/engine/sky/uniforms';
import {makeShots} from '@/engine/webs/shots';
import {makeThreads} from '@/engine/webs/threads';
import {openPort, warp} from './devPort';
import type {CityExtra, Engine, Extras} from './engine';
import {makeFar} from './far';
import {type Gentle, partOf} from './unseen';
import {endIntro, LANDED, SETTLED, startIntro, wantsIntro} from './intro';
import {makePokes} from './pokes';
import {live as shared} from './shared';
import {playingIn} from './show';
import {type Finish, makePost} from './post';
import {CINE, GRADE, PLAIN} from './grade';
import {LEVEL, makeQuality, sharpest} from './quality';
import {installSnapshot} from './snapshot';
import {makeStage} from './stage';
import {admit, compiled, compiledShown, drawnAhead, onShow, softly, warmed, warmUp} from './warm';
import {makeMotion, makeTrip, resetMotion} from './state';
import {installTestHook} from './testHook';
import {show, watched} from './watch';
import type {HeroPoints, Solid, StopDef, StopScene, ToScreen} from './types';

/** how long the first picture waits, beyond the city itself, for what is put out in it and for the weather */
const PATIENCE = 1200;
/** a light start: once so many ms have gone into making the festival's, the season's and the street's things, no more
    of them are put out before the first picture. That is the festival's on its days, and the season's on others: each
    has programs of its own to compile, and all of them held the loader up for over a second. What is not there by then
    comes in softly once the city is up */
const DRESSING = 60,
  /** ms since the page was opened: a device that has come only this far by then puts none of them out before */ PROMPT = 4500,
  /** ms the first picture waits for their programs, beyond its own */ WAIT = 400,
  /** ms such a late one takes to come in */ EASE = 1600,
  /** units from his middle that he and what he holds may reach */ ROUND_HIM = 2.8;
/** ms of work before the picture is laid out: a phone that needs more begins at the low level, whatever it says of
    its memory and cores */
const TOIL = 900,
  /** ms between two pictures of a weak device, less half a frame of a fast screen. Drawn as often as it can, the pictures
      came unevenly and he moved in jerks */
  EVEN = 1000 / 30 - 4;

/** a stop is drawn whole within so many legs of him, and further off by its copy */
const WHOLE = PLAIN ? 0.6 : 0.985;
/** a light start puts up the stops within this many of him: the haze hides what lies further off */
const REACH = 3,
  /** s of rest at one stop after which the others are put up too */ LULL = 20,
  /** ms between two stops whose extra scenes are made ready */ PREPARING = 2500;

export interface Start {
  /** gives up on it: what is under way ends at the next pause */
  signal: AbortSignal;
  /** only what the first picture shows is made before it, and the rest of the city while he rests */
  light: boolean;
  /** how far it has come, 0 to 1 */
  report(share: number): void;
}

/** how much of the work before the first picture is done after each piece, as timed on a slowed-down phone page */
const SHARE = {ground: 0.17, near: 0.25, hero: 0.27, rest: 0.34, copied: 0.37, compiled: 0.92, furnished: 0.93};

/** `ready` resolves once the first picture is drawn. `settled`: the sky has been told what it will be.
    It is made in pieces, with a pause after each: the page goes on meanwhile, and it can be given up */
export async function createCity(
  canvas: HTMLCanvasElement,
  page: Page,
  /** he may still be on his way: the ground is laid meanwhile */
  arriving: Promise<Kit>,
  stops: StopDef[],
  extras: Extras,
  begin: Start,
  settled: Promise<unknown> = Promise.resolve(),
) {
  const life = new AbortController(),
    {signal} = life,
    {light} = begin,
    root = document.documentElement,
    mobile = matchMedia('(max-width:820px),(pointer:coarse)').matches;
  shared.light = light;
  shared.whole = !light;
  const {renderer, scene, fog, camera, soft, key} = makeStage(canvas, mobile);
  /* how long the page itself has worked on it so far: this tells a weak phone better than what it says of itself */
  let worked = 0,
    from = performance.now();
  const pause = async (share: number) => {
    worked += performance.now() - from;
    begin.report(share);
    performance.mark('s' + share.toFixed(3));
    await new Promise(done => setTimeout(done));
    from = performance.now();
    if (begin.signal.aborted) giveUp();
  };
  function giveUp(): never {
    life.abort();
    renderer.dispose();
    throw new Error('The city was given up while it was being made.');
  }
  const places = stops.map(s => s.place),
    lights = stops.map(s => s.light),
    last = stops.length - 1,
    legs = places.slice(0, -1).map((p, i) => {
      const next = places[i + 1];
      return makeLeg(p.position, next.position, i, p.wallRun, p.stance === 'cling', [arrival(p), arrival(next)]);
    });

  /* the scene itself never moves, so what never moves in it is not worked out again each frame */
  scene.matrixAutoUpdate = false;

  /* the city. One seeded row of random numbers runs through all of it, so the order matters */
  makeSky(scene);
  makeSea(scene, mobile);
  await pause(SHARE.ground / 2);
  const lots = plan(places, legs, mobile),
    city = build(scene, lots, places, mobile);
  /* the roof he starts from is told apart from the others by where he is on it */
  const home = stops.find(s => s.id === 'experience')!.place.position;
  await pause(SHARE.ground);
  const groups = places.map(p => {
    const g = new THREE.Group();
    g.position.fromArray(p.position);
    g.rotation.y = rad(p.azimuth);
    g.userData.far = true;
    scene.add(g);
    return g;
  });
  const roofs = lots.flatMap(({x, z, w, d, h, steps}) => (h && !steps ? [{x, z, w, d, h}] : []));
  /* what a web can stick to, and what can stand in front of a thing: each stop adds its own */
  const walls: Solid[] = [...city.boxes];
  /** the stops, each empty until it is put up */
  const scenes: StopScene[] = stops.map(() => ({}));
  const cranes: THREE.Object3D[][] = legs.map(() => []);
  const up = {roofs: new Set<number>(), stops: new Set<number>(), cranes: new Set<number>()};
  groups.forEach(g => (g.userData.empty = true));
  function raiseRoof(i: number) {
    if (up.roofs.has(i)) return;
    up.roofs.add(i);
    const p = places[i]!;
    if (!p.roof?.dressed) return;
    for (const lot of lots)
      if (lot.own === i)
        shaded(roof(scene, lot, p.position[1] - (p.roof.ledge ? 0.5 : 0), p.roof.ledge ? p.position : null, home));
  }
  function raiseStop(i: number) {
    if (up.stops.has(i)) return;
    up.stops.add(i);
    shared.whole = up.stops.size === stops.length;
    const stop = stops[i]!,
      group = groups[i]!,
      [x0, y0, z0] = stop.place.position,
      a = rad(stop.place.azimuth);
    const made =
      stop.build?.({
        group,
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
      }) ?? {};
    shaded(group);
    restWhileHidden(group);
    group.userData.empty = false;
    scenes[i] = made;
    walls.push(...(made.solids ?? []));
    /* what his cloth may not pass through: what a stop says, or else what can be told from its place and solids */
    hero.drape?.around.push(made.shapes ?? footing(stop.place, made.solids));
  }
  function raiseCranes(i: number) {
    const l = legs[i];
    if (!l || up.cranes.has(i)) return;
    up.cranes.add(i);
    cranes[i] = [0, 1].map(n =>
      anchorArm(scene, l, n, lots, () => crane(scene, l, n, city.boxes, {stops: places, legs})),
    );
    cranes[i].forEach(g => (g.userData.far = true));
  }
  /** what is still missing of the stop at `i` as he finds it: its roof, its things, and the cranes on either side */
  const piecesOf = (i: number) => [
    ...(up.roofs.has(i) ? [] : [() => raiseRoof(i)]),
    ...(up.stops.has(i) ? [] : [() => raiseStop(i)]),
    ...[i, i - 1].filter(l => legs[l] && !up.cranes.has(l)).map(l => () => raiseCranes(l)),
  ];

  /* waiting for him is not work */
  worked += performance.now() - from;
  const kit = await arriving;
  if (begin.signal.aborted) giveUp();
  from = performance.now();
  /* asked for only now: nothing else is on its way, and they may still be ready with the first picture */
  const loads = extras.map(load => load());
  loads.forEach(load => load.catch(() => {}));
  const hero = makeRunner(kit);
  hero.root.scale.setScalar(SCALE);
  scene.add(hero.root);
  await pause(SHARE.near);
  const threads = makeThreads(scene);
  shaded(threads.bangles.L.root);
  shaded(threads.bangles.R.root);
  shaded(hero.root);
  /* what he wears is never too small to draw */
  for (const o of [hero.root, threads.bangles.L.root, threads.bangles.R.root]) o.traverse(c => (c.userData.his = true));
  const dust = makeDust(scene),
    words = makeWords(scene),
    tingle = makeTingle(scene),
    shade = makeShade(scene),
    rain = makeRain(scene, mobile),
    /* what that just added: its drops can be thinned */
    drops = scene.children[scene.children.length - 1] as THREE.LineSegments,
    air = makeAir(scene, mobile);
  await pause(SHARE.hero);
  /* the stop he starts at. The others too, unless this device is to show its first picture sooner */
  const first = Math.max(0, Math.min(last, Math.round(page.station()))),
    nearest = stops.map((_, i) => i).sort((a, b) => Math.abs(a - first) - Math.abs(b - first)),
    atOnce = (light ? [first] : nearest).flatMap(piecesOf);
  for (const [i, piece] of atOnce.entries()) {
    piece();
    await pause(SHARE.hero + ((SHARE.rest - SHARE.hero) * (i + 1)) / atOnce.length);
  }
  /* a stop takes up the pose it rests in, so that its copy for far off matches it */
  const pose = (i: number) => scenes[i]?.update?.({time: trip.time, hero: points, calm: reduced, near: false});
  /* filled in once the picture is measured */
  const seeing = {height: 0, fov: 40};
  /* filled in once there is a picture */
  const gentle: Gentle = {ready: () => false, ease() {}};
  const far = makeFar(scene, camera, mobile, root => pose(groups.indexOf(root as THREE.Group)), {
    all: mobile,
    stops: places.map(p => p.position),
    view: seeing,
    gentle,
    home: root => {
      const i = groups.indexOf(root as THREE.Group);
      /* as `surroundings` has it: a stop within one of him, a crane within its reach */
      return i < 0
        ? [cranes.findIndex(c => c.includes(root as THREE.Group)) + 0.5, 1.6, PLAIN ? 0.49 : 1]
        : [i, 0.985, WHOLE];
    },
  });
  const him = himShapes(hero.bones);
  const webs = makeShots(scene, walls);

  await pause(SHARE.rest);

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
  /* for each stop, whether a scene of its own was playing in the last frame */
  const playing = stops.map(() => false);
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
    scripted: () => trip.at !== null && playing[trip.at],
    signal,
  } as Engine;
  engine.idle = makeIdle(engine);
  engine.pokes = makePokes(engine, walls);

  /** the sharpest this screen is drawn: read again when the window moves to another */
  const sharpestHere = () => sharpest(GRADE, devicePixelRatio || 1, mobile);
  let sharp = sharpestHere();
  /** the canvas has the screen's own pixels; the scene is drawn with fewer and brought up in the finishing pass */
  const canvasRatio = () => Math.min(devicePixelRatio || 1, 2);
  const slow = mobile && worked > TOIL,
    fixed = picked() !== null;
  /* it has shown what it is before the first picture: what is made is made, but the next visit begins lower */
  if (slow && !fixed && !PLAIN) learn(GRADE, false, topGrade());
  /** the levels a weak device lives at: thirty even pictures a second, and nothing worked out in between */
  const weak = () => quality.level >= LEVEL.lazy;
  const quality = makeQuality(sharp, relayout, GRADE, {
    fixed,
    ...(slow && !fixed && {start: LEVEL.lazy}),
    patient: !mobile,
    free: () => shared.resting,
    learnt: up => learn(GRADE, up, topGrade()),
  });
  let beat = 0,
    programs = 0,
    /** time since the last picture was drawn */ owed = 0,
    /** the stop the standing picture shows, while drawing has stopped */ pictured: number | null = null,
    arrived: number | null = null;
  function thin() {
    drops.geometry.setDrawRange(0, quality.level >= LEVEL.sparse ? drops.geometry.attributes.position.count / 2 : 1e6);
    if (quality.level >= LEVEL.sparse) camera.layers.disable(FINE);
    else camera.layers.enable(FINE);
    casters();
  }
  /* he keeps his shadow at every level: on a weak machine nothing else is drawn a second time to throw one */
  const stilled = new Set<THREE.Object3D>();
  function casters() {
    if (quality.level < LEVEL.flat) {
      stilled.forEach(o => (o.castShadow = true));
      stilled.clear();
      return;
    }
    const his: THREE.Object3D[] = [hero.root, threads.bangles.L.root, threads.bangles.R.root];
    const walk = (o: THREE.Object3D) => {
      if (his.includes(o)) return;
      if (o.castShadow && 'isMesh' in o) {
        o.castShadow = false;
        stilled.add(o);
      }
      o.children.forEach(walk);
    };
    walk(scene);
  }
  /** how far, in legs, a crane may be and still be drawn */
  const reach = () => (PLAIN ? 0.49 : weak() ? 1 : 1.6);
  /* a new level, while running or resting behind a window */
  function relayout() {
    post.keepOnly(finish());
    layout();
    thin();
    trip.reframe = true;
    /* a held city is not drawing by itself */
    if (import.meta.env.DEV && warp.speed === 0) draw();
  }
  function layout() {
    measure(view, canvas);
    if (hero.drape) hero.drape.thrift.on = weak();
    Object.assign(seeing, {height: view.height, fov: view.fov});
    renderer.setPixelRatio(canvasRatio());
    renderer.setSize(view.width, view.height, false);
    post.resize(view.width, view.height, quality.ratio);
    camera.aspect = view.width / view.height;
    trip.pull = 0;
    frameStops(view, places);
  }
  layout();
  thin();

  const tick = makeClock(engine, page),
    grounded = makeGrounded(engine),
    airborne = makeAirborne(engine),
    moves = makeMoves(engine),
    sense = makeSense(engine),
    body = makeBody(engine),
    follow = makeFollow(engine),
    cues = makeCues(engine, {dust, shade, words});
  listen(engine);
  /* each stop's sun, and what the city's lighting is made from */
  const ground: Ground = {
    stops: stops.map(s => ({position: s.place.position, azimuth: s.place.azimuth, sun: s.light.sun ?? SUN})),
    tower: stops.findIndex(s => s.id === 'experience'),
    boxes: city.boxes,
    phone: mobile,
    movers: () => [
      hero.root,
      threads.bangles.L.root,
      threads.bangles.R.root,
      ...groups,
      ...cranes.flat(),
      ...scene.children.filter(o => o.name === 'traffic'),
    ],
  };
  join(ground);
  /* for trying a stop's sun from the console or a test */
  if (import.meta.env.DEV) Object.assign(window, {__suns: ground.stops.map(s => s.sun)});
  const living: CityExtra[] = [];
  /* development: what each extra added, so that it can be taken out and put back */
  const added: THREE.Object3D[] = [];
  function putOutOne(make: (e: Engine) => CityExtra) {
    const had = new Set<THREE.Object3D>();
    if (import.meta.env.DEV) scene.traverse(o => had.add(o));
    const extra = make(engine);
    living.push(extra);
    if (import.meta.env.DEV)
      scene.traverse(o => {
        if (!had.has(o) && had.has(o.parent!)) added.push(o);
      });
    return extra;
  }
  async function refresh(rebuild: boolean) {
    recheckDay();
    recheckSeason();
    if (!rebuild) return;
    const makes = await Promise.all(extras.map(load => load()));
    living.splice(0).forEach(x => x.dispose?.());
    added.splice(0).forEach(o => o.removeFromParent());
    for (const make of makes) await warmed(() => putOutOne(make), true);
    casters();
  }

  /** tells the stop how hard he came down, and lets its support give under him */
  function give(i: number) {
    const stop = scenes[i];
    if (trip.struck && trip.impact) stop.impact?.(trip.impact, i, trip.since);
    trip.struck = false;
    if (!stop.support) return;
    const under = (motion.support ||= V()).set(0, 0, 0);
    stop.support(under);
    motion.center.addScaledVector(under, 1 - trip.charge);
  }

  /** which pose he takes, and where */
  function act() {
    const {at, goal, dt} = trip;
    resetMotion(motion);
    threads.clear();
    engine.idle.step();
    if (at !== null && goal !== at) webs.cancel();
    motion.aim = trip.trick === 0 ? webs.aim() : null;
    const free = !motion.aim && trip.since > 1.5 && trip.trick === 0 && trip.charge === 0 && trip.act === 0;
    scenes.forEach((s, i) => (playing[i] = playingIn(() => s.performer?.step(dt, at === i && free && !reduced))));
    if (at !== null) {
      grounded(at);
      give(at);
    } else airborne();
    moves();
  }

  /** entrance: tracking shot, then a beat on the landing, then the camera settles into the page */
  function entrance() {
    const {intro, at, since} = trip,
      landed = intro !== null && at !== null;
    motion.landed = landed;
    motion.settle = landed ? ss(LANDED, SETTLED, since) : 0;
    motion.introWeight = intro === null ? 0 : 1 - motion.settle;
    if (intro !== null) root.classList.toggle('named', landed && since > 0.1 && since < LANDED);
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
      /* at a stop his own shots hang from his hand */
      trip.at === null || trip.since < 1.5 ? motion.center : null,
    );
  }

  const live = makeWeather(() => reduced);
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
    WATER.uSeaTime.value = still;
    sample.at = shown;
    setLight(lights, shown, soft, key, fog);
    const gale = live(trip.dt, soft, key, fog);
    /* in a dark sky the light follows him a little */
    const lift = motion.air * U.uNight.value;
    soft.intensity *= 1 + 0.75 * lift;
    key.intensity *= 1 + 0.25 * lift;
    U.uRimUp.value *= 1 + 1.6 * lift;
    rain(U.uRain.value, time, camera, motion.velocity, gale, reduced);
    air(time, camera, gale, quality.level, reduced);
    sound.setRain(U.uRain.value);
    const lazy = quality.level >= LEVEL.lazy && beat % 4 !== 0;
    scenes.forEach((s, i) => {
      const away = Math.abs(shown - i);
      /* some scenes keep their clock here */
      if ((!lazy || away < 1.5) && playingIn(() => s.always?.(away, still))) playing[i] = true;
    });
  }

  /** only what is near him is drawn */
  function surroundings() {
    const {at, goal, since, time} = trip,
      {shown} = motion;
    /* he is off to where nothing has been put up yet: it cannot wait for a quiet moment */
    /* not for his entrance: the stop he swings in from is far behind him, and making it held up the first picture for
       a second or more on a weak phone. It comes first once he rests */
    if (light && trip.intro === null && up.stops.size < stops.length)
      if (at === null || goal === at)
        for (const i of new Set([goal, Math.round(shown)])) piecesOf(i).forEach(piece => piece());
      /* sent far off, he is still crouching: one piece a frame, for where he lands and for the stop he comes in from */ else
        [goal, goal - Math.sign(goal - at)].flatMap(piecesOf).shift()?.();
    groups.forEach((g, i) => (g.visible = Math.abs(i - shown) < WHOLE));
    cranes.forEach((c, i) => c.forEach(g => (g.visible = Math.abs(i + 0.5 - shown) < reach())));
    scenes.forEach((s, i) => {
      if (groups[i].visible) s.update?.({time, hero: points, him, calm: reduced, near: at === i && since > 0.15});
    });
    far.sync(trip.snap || trip.reframe, motion.shown, quality.level >= LEVEL.lazy);
    if (!reduced && (quality.level < LEVEL.lazy || beat % 2 === 0)) city.traffic(time);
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

  /** a moment when he rests, for work that would hold up a flight. One is given at a time */
  const calls: (() => void)[] = [];
  const calm = () => new Promise<void>(done => calls.push(done));
  /** the picture as it was, laid over the city and melting away: what comes in under it comes in softly. With `fresh`
      it is laid only where that stands, so that he moves on meanwhile */
  let melting: Animation | null = null;
  function ease(fresh?: THREE.Object3D[]) {
    const part = fresh && partOf(camera, fresh);
    if (part === null) return;
    const was = document.createElement('canvas'),
      pen = was.getContext('2d');
    if (!pen) return;
    post.redraw();
    draw();
    was.width = canvas.width;
    was.height = canvas.height;
    pen.drawImage(canvas, 0, 0);
    if (part) {
      /* he goes on moving: left out of it, or he would be seen twice */
      const {elements} = camera.projectionMatrix,
        at = spot.copy(motion.center).applyMatrix4(camera.matrixWorldInverse),
        size = (ROUND_HIM * elements[5]! * was.height) / -at.z / 2;
      at.applyMatrix4(camera.projectionMatrix);
      pen.translate((at.x / 2 + 0.5) * was.width, (0.5 - at.y / 2) * was.height);
      const hole = pen.createRadialGradient(0, 0, size * 0.75, 0, 0, size);
      hole.addColorStop(0, '#000');
      hole.addColorStop(1, 'transparent');
      pen.globalCompositeOperation = 'destination-out';
      pen.fillStyle = hole;
      pen.fillRect(-size, -size, 2 * size, 2 * size);
    }
    /* and again with what comes in: a device at rest on its last picture would never show it. On the next frame, as
       the edges are smoothed only once in one */
    requestAnimationFrame(() => post.redraw());
    was.className = 'was';
    if (part) {
      const mid = (a: number, b: number) => `${(50 * (a + b)).toFixed(1)}%`,
        /* whole as far as the corners of that part, then thinning out */
        half = (a: number, b: number) => `${(50 * (b - a) * 1.9 + 2).toFixed(1)}%`;
      was.style.maskImage = `radial-gradient(${half(part.left, part.right)} ${half(part.top, part.bottom)} at ${mid(part.left, part.right)} ${mid(part.top, part.bottom)}, #000 76%, transparent)`;
    }
    was.setAttribute('aria-hidden', 'true');
    canvas.after(was);
    melting = was.animate([{opacity: 1}, {opacity: 0}], {duration: EASE, easing: 'ease-in-out', fill: 'forwards'});
    melting.onfinish = () => was.remove();
  }
  /* once he has all but stopped swinging from his landing */
  gentle.ready = () =>
    shared.resting && trip.since > 2 && (!melting || melting.playState === 'finished' || melting.playState === 'idle');
  gentle.ease = ease;
  let still = 0;
  function atRest() {
    shared.resting = engine.settled() && trip.since > 0.5 && !trip.pull;
    const wet = (i: number) => (lights[i]?.rain ?? 0) > 0.03,
      beside = trip.at !== null && (wet(trip.at - 1) || wet(trip.at + 1));
    shared.rainAhead = shared.resting && skies.rains && trip.since > (beside ? 1 : 5);
    still = shared.resting ? still + 1 : 0;
    /* he is off: what was may not hang over what is */
    if (!still && melting) melting.playbackRate = 5;
    if (!still) return;
    /* the copies of what lies behind him, a little after each frame */
    if (still % 2 || weak()) setTimeout(() => shared.resting && !signal.aborted && far.rest());
    if (still % 8 === 0) calls.shift()?.();
  }

  const atWeb = stops.findIndex(s => s.id === 'skills');
  /** the finishing pass this tier gets */
  const finish = (): Finish => (quality.level >= LEVEL.flat ? 'lite' : 'full');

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
    /* the great web leaves no depth behind, and would go soft with what is seen through it */
    u.uSoft.value = clamp(Math.abs(motion.shown - atWeb) * 2.5 - 0.5);
    let kind = finish();
    /* the two transitions live in the whole pass */
    if (kind === 'lite' && (wipe > 0 || pull > 0)) kind = 'full';
    return post.draw(scene, camera, null, kind);
  }

  const mouth = V(),
    crown = V();
  /** tells the page where his head is, only while somebody there wants to know */
  function report() {
    const head = toScreen(points.head),
      [, top] = toScreen(crown.set(0, 0.3, 0).applyQuaternion(camera.quaternion).add(points.head));
    show({
      head,
      mouth: toScreen(hero.head.localToWorld(mouth.set(0, 0.055, 0.11))),
      radius: Math.abs(head[1] - top),
      /* standing still, he is not drawn where he is: nothing may follow him */
      at:
        shared.tier !== 'still' && (engine.settled() || (trip.intro === null && trip.at === trip.goal))
          ? trip.at
          : null,
      flipping: trip.trick > 0,
      scripted: engine.scripted(),
    });
  }

  /* while the clock is held nothing else draws or tells the page */
  function redrawHeld() {
    draw();
    if (watched()) report();
  }

  let before = performance.now(),
    /* a lost device: nothing may start the loop again */
    lost = false,
    /* nothing is drawn until the shaders are ready */
    primed = false;
  /** `forced`: a fixed step in seconds, for tests */
  function frame(now: number, forced?: number) {
    if (!primed || lost) return;
    const began = performance.now(),
      raw = now - before;
    before = now;
    beat++;
    settle(raw, forced);
    atRest();
    const jumped = trip.snap || trip.reframe;
    if (admit(jumped)) far.soon(jumped);
    /* a stop may bring in something new that throws a shadow */
    if (quality.level >= LEVEL.flat && beat % 90 === 0) casters();
    card();
    /* a standing picture is drawn once more when he has arrived somewhere new */
    if (shared.tier !== 'still' || trip.at === null) pictured = trip.at;
    else if (trip.at !== pictured && trip.since > 1.5) {
      pictured = trip.at;
      post.redraw();
    }
    const drew = draw();
    if (watched()) report();
    /* a frame that had to compile a shader says nothing about the machine */
    const made = (renderer.info.memory as unknown as {programs: number}).programs;
    /* only more than ever before: programs thrown away and made again must not keep it from being judged */
    if (made > programs) {
      quality.pause(500);
      programs = made;
    }
    /* nor do the first moments at a stop, while its things are brought in */
    if (trip.at !== arrived && trip.at !== null) quality.pause(mobile ? 600 : 2000);
    arrived = trip.at;
    if (!forced && !jumped && !trip.pull && raw < 500) {
      owed += raw;
      /* standing still nothing is drawn, and the time is still counted */
      if (drew || shared.tier === 'still') {
        quality.measure(owed, performance.now() - began);
        owed = 0;
      }
    } else owed = 0;
    trip.snap = trip.reframe = false;
  }
  /** everything in its place for the next picture */
  function settle(raw: number, forced?: number) {
    tick(raw, forced);
    act();
    entrance();
    sense();
    body();
    follow.update();
    engine.pokes.update();
    living.forEach(x => x.update());
    cues.ground();
    cues.speak();
    tingle(motion.sense, points.head, 0, trip.time, camera);
    const half = Math.tan(rad(camera.fov / 2));
    inkK.value = (4 * half) / view.height;
    lens.value = half / Math.tan(rad(20));
    web();
    if (motion.landed && trip.since > SETTLED) endIntro(engine);
    weather();
    surroundings();
  }

  let raf = 0,
    running = false;
  const loop = (now: number) => {
    /* held by the developer panel: no time passes, and none is owed afterwards */
    if (import.meta.env.DEV && warp.speed === 0) before = now;
    else if (!weak() || now - before > EVEN) frame(now);
    raf = requestAnimationFrame(loop);
  };
  const start = () => {
    if (running || !primed || lost) return;
    running = true;
    /* opened, or shown again after a hidden tab or a window over it */
    quality.pause(2000);
    before = performance.now();
    raf = requestAnimationFrame(loop);
  };
  const stop = () => {
    running = false;
    cancelAnimationFrame(raf);
  };
  const forget = installSnapshot(engine);
  /* the city rests while the tab is hidden or a window lies over it: the cover desk, the photo desk, the credits,
     a comic issue */
  const busy = () => {
      const s = store.get();
      return s.cover || s.photo || s.credits || s.options || !!s.issue || s.resume;
    },
    rest = () => (document.hidden || busy() ? stop() : start()),
    quiet = store.subscribe(() => {
      rest();
    });
  document.addEventListener('visibilitychange', rest, {signal});
  canvas.addEventListener(
    'webglcontextlost',
    e => {
      e.preventDefault();
      lost = true;
      stop();
      canvas.hidden = true;
    },
    {signal},
  );
  canvas.addEventListener('webglcontextrestored', () => location.reload(), {signal});
  addEventListener(
    'resize',
    () => {
      const now = sharpestHere();
      if (
        now === sharp &&
        renderer.getPixelRatio() === canvasRatio() &&
        canvas.clientWidth === view.width &&
        canvas.clientHeight === view.height
      ) {
        /* a phone's address bar: only how the stops are framed depends on what is visible */
        if (!view.narrow) return;
        frameStops(view, places);
        if (!running) frame(performance.now());
        else if (import.meta.env.DEV && warp.speed === 0) redrawHeld();
        return;
      }
      if (now !== sharp) quality.sharpen((sharp = now));
      layout();
      quality.pause(2000);
      /* what is worth drawing from afar depends on the size of the picture */
      far.renew();
      trip.reframe = true;
      if (!running) frame(performance.now());
      else if (import.meta.env.DEV && warp.speed === 0) redrawHeld();
    },
    {signal},
  );

  if (import.meta.env.DEV && location.hash === '#test')
    installTestHook(engine, {frame, start, stop, renderer, quality});
  const closePort = import.meta.env.DEV
    ? openPort({engine, renderer, quality, step: () => frame(performance.now(), 1 / 60), refresh})
    : null;
  await pause(SHARE.rest);
  /* turned round while it was being made */
  if (canvas.clientWidth !== view.width || canvas.clientHeight !== view.height) layout();
  /* pictures stand in for a city that is late: it takes their place as it is */
  const late = root.classList.contains('pictures');
  if (wantsIntro() && !late) startIntro(engine);
  /* the portal is the opening. Only without it does the closed web tear, with the spider climbing out */
  if (!reduced && !late && !document.querySelector('#arrival, #still')) trip.wipe = 1;
  const unwarm = warmUp({renderer, scene, camera, gentle});
  /* everything that joins the city: the season's and the festival's things, and what each stop adds to itself */
  const putOut: Promise<unknown>[] = [],
    /** what has not been put out yet, and how many are out but still being made ready */
    later = new Set(loads);
  let making = 0;
  /** an extra joins the city. Before the first picture it is simply there. Later they come in together and softly, while
      he rests: they are spread over the whole city, so part of them is always in view */
  const welcome = (make: (e: Engine) => CityExtra) => {
    making++;
    putOut.push(
      warmed(
        () => putOutOne(make),
        false,
        () => shared.resting && melting?.playState !== 'running' && softly() >= making + later.size,
        () => making--,
        () => ease(),
      ).then(casters, () => {
        /* one that cannot be made must not keep the others waiting */
        making--;
        missed();
      }),
    );
  };
  const missed = () => console.warn('An extra could not be put out; the city works without it.');
  /** a light start puts out what it can beside the compiling of the city, the first in the list first, for as long as
      `left` lasts. What it does not get to stays in `later` */
  let left = DRESSING;
  async function dress() {
    for (const load of loads) {
      const make = await load.catch(missed);
      if (signal.aborted || primed || left <= 0) return;
      later.delete(load);
      if (!make) continue;
      const began = performance.now();
      welcome(make);
      left -= performance.now() - began;
      await new Promise(done => setTimeout(done));
    }
    await Promise.all(putOut);
  }
  async function furnish() {
    /* the stops that were left for later. Each comes in where it cannot be watched, or when he is on his way to it */
    const raise = async (some: number[]) => {
      for (const i of some)
        for (const piece of piecesOf(i)) {
          await calm();
          if (signal.aborted) return;
          void warmed(piece, false, () => Math.abs(motion.shown - i) < 0.985).then(casters);
        }
    };
    /* the next one before anything else: he may set off for it at any moment */
    if (light) await raise(nearest.slice(0, 2));
    for (const load of later) {
      const make = await load.catch(missed);
      if (primed) await calm();
      if (signal.aborted) return;
      later.delete(load);
      /* made in their order at once, so that one still compiling does not hold up the next */
      if (make) welcome(make);
    }
    await Promise.all(putOut);
    if (signal.aborted) return;
    if (light) {
      /* what they put out in a stop is missing from its copy */
      far.renew();
      return raiseRest(raise);
    }
    /* one stop after another, the nearest first. Once the city is up, only while he rests: put together during his
       entrance or a flight, they stopped the picture */
    for (const i of nearest) {
      if (primed) await calm();
      if (signal.aborted) return;
      await scenes[i].prepare?.();
    }
  }
  /** a light start: the rest of the city comes as he gets near it, or once he has rested for long. A device that has
      climbed to the full level gets all of it at once */
  async function raiseRest(raise: (some: number[]) => Promise<void>) {
    const ready = new Set<number>();
    while (ready.size < stops.length) {
      await calm();
      if (signal.aborted) return;
      const off = (i: number) => Math.abs(i - motion.shown),
        all = shared.tier === 'full' || trip.since > LULL,
        next = stops
          .map((_, i) => i)
          .filter(i => !ready.has(i) && (all || off(i) <= REACH))
          .sort((a, b) => off(a) - off(b)),
        missing = next.find(i => !up.stops.has(i));
      if (missing !== undefined) await raise([missing]);
      else if (next.length) {
        ready.add(next[0]!);
        /* it is done only once its things are let in, which may be when he gets there: the others do not wait for that */
        await Promise.race([scenes[next[0]!]!.prepare?.(), new Promise(done => setTimeout(done, PREPARING))]);
      }
    }
  }
  /* his pictures go to the card one at a time, the programs compile off the frame, and only then the first picture */
  async function prime() {
    for (const texture of [kit.skin, kit.cloth, kit.mask, kit.skinRelief, kit.clothRelief, kit.maskRelief, kit.hair]) {
      if (!texture) continue;
      renderer.initTexture(texture);
      await new Promise(done => setTimeout(done));
      if (signal.aborted) return;
    }
    /* only the stop he starts at is waited for */
    groups.forEach((g, i) => (g.visible = Math.abs(i - trip.station) < WHOLE));
    cranes.forEach((c, i) => c.forEach(g => (g.visible = Math.abs(i + 0.5 - trip.station) < reach())));
    /* what is away is drawn whole until he rests, where the copies would hold up the first picture */
    if (!light) await far.build(trip.station, quality.level >= LEVEL.lazy);
    if (signal.aborted) return;
    await pause(SHARE.copied);
    /* a phone gets the long shadows and the built tower at the top level only: they are a second city to draw */
    if (rich() && (!mobile || CINE)) {
      const heavy = await import('@/engine/look/kit');
      if (signal.aborted) return;
      sample.at = trip.station;
      if (shared.renderer?.hasInitialized()) heavy.makeKit(ground);
      else shared.ready.add(() => heavy.makeKit(ground));
    }
    /* he and the camera take their places first: only what the camera sees is compiled, and it stood elsewhere. What
       the first picture showed was then compiled on it, a second and more on a weak phone */
    settle(0, 1 / 60);
    trip.snap = false;
    trip.reframe = true;
    const dressed = light ? (performance.now() < PROMPT ? dress() : Promise.resolve()) : null;
    await Promise.all([
      compiledShown(renderer, scene, camera),
      post.warm(),
      /* the words are hidden until said: made now, so that the first one does not wait */
      compiled(renderer, words.sprites[0]!, camera, scene, [words.sprites[0]!]),
    ]);
    if (signal.aborted) return;
    await pause(SHARE.compiled);
    let timer = 0;
    await Promise.race([
      Promise.all([dressed ?? furnish(), settled]),
      new Promise(done => (timer = window.setTimeout(done, light ? WAIT : PATIENCE))),
    ]);
    clearTimeout(timer);
    if (signal.aborted) return;
    casters();
    await pause(SHARE.furnished);
    if (!light) {
      await far.build(trip.station, quality.level >= LEVEL.lazy);
      if (signal.aborted) return;
      await compiledShown(renderer, scene, camera);
      if (signal.aborted) return;
    }
    await drawnAhead();
    if (signal.aborted) return;
    primed = true;
    frame(performance.now(), 1 / 60);
    /* the season is laid with the first picture: what it puts out in a stop is copied again, once he rests. The
       programs of the rest of the city are made ahead then too (ahead.ts) */
    far.renew();
    /* an address may have opened a window before the city was built */
    rest();
    onShow();
    if (light) void furnish();
  }
  const dispose = () => {
    unwarm();
    closePort?.();
    living.forEach(x => x.dispose?.());
    stop();
    quiet();
    forget();
    life.abort();
    document.body.style.cursor = '';
    scenes.forEach(s => s.dispose?.());
    far.dispose();
    post.dispose();
    renderer.dispose();
  };
  return {ready: prime(), dispose};
}

import { blueprint, describe } from '../src/game/core/blueprint.js';
import { MELAM_C, SIM, applySim, TEMPLE_GROUND, rateKey, roadworkSlot, ROADWORK, activeRoadworks, ghostsAt, GRAVES, GRAVEYARD, busStopNear, BUS_REACH, shopAt, SHOPS, BUFFS, STALLS, POORAM, POORAM_CAST, pooramState, pooramAt, CHASE, ATM, chaseState, chaseActors, DEVICE_RE, memoryStorage, ROADS, BUS, BUS_STOPS, BUS_CYCLE, busState, busSchedule, busArrival, PATHS, coastX, onSand, elevation, PEAK, BRIDGES, weatherFromOpenMeteo, DEFAULT_WEATHER, zoneAt, routeBetween, rideSeconds, RoomCore, TREES, SOLIDS, blocked, ZONES, STANDS, DISTRICTS, WORLD, SPAWN, AOI, districtAt, moveWithCollision, randomWalkable } from '../src/game/core/room-core.js';
import assert from 'node:assert';
import { plan as plan3d } from '../src/game/world/plan.js';
import { createStorage } from '../worker/storage.js';
let now = 1000;
const core = new RoomCore(null, { now: () => now });
await core.load();
const inbox = { a: [], b: [] };
const a = core.connect({ send: m => inbox.a.push(m), close(){} });
const b = core.connect({ send: m => inbox.b.push(m), close(){} });
core.handle(a, { t: 'hello', name: '  Amegh\u0000 <b>', color: 3 });
core.handle(b, { t: 'hello', name: 'x'.repeat(40), color: 99 });
const wa = inbox.a.find(m => m.t === 'welcome'), wb = inbox.b.find(m => m.t === 'welcome');
assert.equal(wa.you.name, 'Amegh <b>'); assert.equal(wb.you.color, 0); assert.equal(wb.you.name.length, 16);
assert.equal(wb.players.length, 1);
assert(inbox.a.some(m => m.t === 'join'));
// legit move
const pa = core.players.get(a);
pa.x = SPAWN.x; pa.y = SPAWN.y; // the random spawn can land beside an obstacle, so start from the open middle of the plaza
now += 100; core.handle(a, { t: 'm', x: pa.x + 20, y: pa.y, d: 0 });
assert.equal(Math.round(pa.x), Math.round(SPAWN.x + 20));
// teleport rejected
now += 100; core.handle(a, { t: 'm', x: 100, y: 100, d: 0 });
assert(inbox.a.some(m => m.t === 'correct'));
core.tick();
assert(inbox.b.some(m => m.t === 's'));
// chat + rate limit
core.handle(a, { t: 'chat', text: 'hi' }); core.handle(a, { t: 'chat', text: 'spam' });
assert.equal(inbox.b.filter(m => m.t === 'chat').length, 1);
// coin spawn + grab
now += 5000; core.tick();
const coin = [...core.coins.values()][0]; assert(coin);
core.handle(b, { t: 'grab', id: coin.id }); // probably too far
const pb = core.players.get(b); pb.x = coin.x; pb.y = coin.y;
core.handle(b, { t: 'grab', id: coin.id });
assert(!core.coins.has(coin.id)); assert.equal(pb.score, coin.v);
assert.equal(core.leaderboard[0].score, coin.v);
// guestbook
core.handle(a, { t: 'sign', text: 'Nice site!' }); core.handle(a, { t: 'sign', text: 'again' });
assert.equal(core.guestbook.length, 1);
assert(core.removeGuestbookEntry(core.guestbook[0].id));
// flood → kicked
for (let i = 0; i < 70; i++) core.handle(b, { t: 'ping' });
assert(!core.players.has(b)); assert(inbox.a.some(m => m.t === 'leave'));
// world sanity
assert(!blocked(SPAWN.x, SPAWN.y));
for (const z of ZONES) assert(!blocked(z.door[0], z.door[1]), 'door blocked: ' + z.id);
// big map: every district has exactly one stand, doors are walkable, water blocks, bridge crosses
assert.equal(STANDS.length, DISTRICTS.length);
for (const d of DISTRICTS) assert(STANDS.some((z) => z.district === d.id), 'no stand in ' + d.id);
for (const z of STANDS) assert.equal(districtAt(z.door[0], z.door[1])?.id, z.district, 'stand door outside its district: ' + z.id);
// real geography: sea to the west, rivers run to the sea, bridges cross them, the Ghats are not walkable
assert(blocked(400, 2000), 'the Arabian Sea is to the west');
assert(!blocked(1200, 2000), 'Kozhikode Beach sand is walkable');
assert(coastX(2000) > 900 && coastX(2000) < 1100, 'coast sits at the western edge');
assert(blocked(2600, 1062), 'Korapuzha blocks');
assert(blocked(2300, 3280), 'Kallai blocks');
assert(blocked(3000, 3740), 'Chaliyar blocks');
const crossing = (x, y0, y1) => { let ok = true; for (let y = y0; y <= y1; y += 8) if (blocked(x, y, 14)) ok = false; return ok; };
// every road can be walked end to end, rivers included (bridges), however much it bends
const walkRoad = (id) => {
  const pts = ROADS.find((r) => r.id === id).pts;
  for (let i = 1; i < pts.length; i++) {
    const [x1, y1] = pts[i - 1], [x2, y2] = pts[i], n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 8);
    for (let k = 0; k <= n; k++) { const x = x1 + (x2 - x1) * k / n, y = y1 + (y2 - y1) * k / n; if (blocked(x, y, 14)) return `${id} blocked near ${Math.round(x)},${Math.round(y)}`; }
  }
  return null;
};
for (const r of ROADS) assert.equal(walkRoad(r.id), null, r.id + ' is not walkable');
// roads branch like real ones: no two roads run side by side (within 220 px and pointing the same way) for long
{
  const seg = (r) => r.pts.slice(1).map((p, i) => [r.pts[i][0], r.pts[i][1], p[0], p[1]]);
  const roads = ROADS.map((r) => ({ id: r.id, segs: seg(r) }));
  const nearest = (px, py, r) => { let best = { d: 1e9, dir: [1, 0] }; for (const [x1, y1, x2, y2] of r.segs) { const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (l * l))); const d = Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t)); if (d < best.d) best = { d, dir: [dx / l, dy / l] }; } return best; };
  for (const a of roads) for (const b of roads) {
    if (a.id >= b.id) continue;
    let run = 0;
    for (const [x1, y1, x2, y2] of a.segs) {
      const l = Math.hypot(x2 - x1, y2 - y1), n = Math.ceil(l / 40), dir = [(x2 - x1) / (l || 1), (y2 - y1) / (l || 1)];
      for (let k = 0; k < n; k++) { const q = nearest(x1 + (x2 - x1) * k / n, y1 + (y2 - y1) * k / n, b); if (q.d < 220 && q.d > 40 && Math.abs(dir[0] * q.dir[0] + dir[1] * q.dir[1]) > 0.92) run++; }
    }
    assert(run < 12, `${a.id} runs alongside ${b.id} for about ${run * 40} px`);
  }
}
assert(crossing(3600, 400, 3400), 'the highway crosses the Korapuzha and the Kallai on bridges');
assert(BRIDGES.length >= 5, 'bridges where roads meet rivers: ' + BRIDGES.length);
{ let peaks = 0, walk = 0; for (let x = 5000; x < 5990; x += 40) for (let y = 40; y < 3960; y += 40) { if (blocked(x, y, 10)) peaks++; else walk++; } assert(peaks > 40 && walk > 300, `hills have blocked peaks and walkable slopes (${peaks}/${walk})`); }
assert(elevation(1100, 2000) < 0.1 && elevation(4000, 2000) < elevation(5200, 2000) && elevation(5200, 2000) < PEAK, 'elevation rises east, roads stay below the peaks');
for (const s of STANDS) assert(elevation(s.door[0], s.door[1]) < 0.7, 'stand not on a peak: ' + s.id);
// every auto stand sits beside a road (not out in a field)
{
  const segDist = (px, py, [x1, y1, x2, y2]) => { const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l)); return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy)); };
  for (const s of STANDS) {
    const cx = s.x + s.w / 2, cy = s.y + s.h / 2, d = Math.min(...PATHS.map((p) => segDist(cx, cy, p)));
    assert(d >= 50 && d <= 100, `stand ${s.id} is ${Math.round(d)} px from the nearest road, expected 50 to 100`);
    assert(Math.min(...PATHS.map((p) => segDist(s.door[0], s.door[1], p))) <= 95, `stand ${s.id} door is not near a road`);
  }
}
assert(elevation(5200, 1950) < PEAK && !blocked(5200, 1950), 'the hill road end is walkable');
assert(onSand(1150, 2000) && !onSand(2200, 2000), 'sand is a strip along the coast');
for (let i = 0; i < 200; i++) { const [x, y] = randomWalkable(); assert(!blocked(x, y, 30)); }
// landmarks sit in the right order: beach west of Mananchira, Kuttichira south of it, Thali south-east, Beypore south
{
  const at = (id) => ZONES.find((z) => z.id === id);
  assert(at('lighthouse').x < at('mananchira').x, 'beach is west of Mananchira');
  assert(at('mishkal').y > at('mananchira').y && at('thali').y > at('mananchira').y && at('thali').x > at('mananchira').x, 'Kuttichira is south, Thali south-east');
  assert(at('lighthouse').y < at('beypore').y, 'the beach is north of Beypore');
}
// walking south along the beach road reaches Beypore without snagging
// (walking each road end to end is checked above)
// travel: stand to stand, cooldown, must be at a stand
{
  now += 10000;
  const inboxT = [];
  const t = core.connect({ send: (m) => inboxT.push(m), close() {} });
  core.handle(t, { t: 'hello', name: 'Tess', color: 1 });
  const pt = core.players.get(t);
  pt.x = 3000; pt.y = 1400; // an open field, away from every stand (the random spawn can land beside one)
  core.handle(t, { t: 'travel', to: 'stand-beach' });
  assert(!inboxT.some((m) => m.t === 'tp'), 'travel must need a stand');
  const sq = STANDS.find((z) => z.id === 'stand-square');
  pt.x = sq.door[0]; pt.y = sq.door[1];
  core.handle(t, { t: 'travel', to: 'stand-beach' });
  const tp = inboxT.find((m) => m.t === 'tp');
  assert(tp && tp.to === 'stand-beach' && districtAt(tp.x, tp.y)?.id === 'beach');
  core.handle(t, { t: 'travel', to: 'stand-work' });
  assert.equal(inboxT.filter((m) => m.t === 'tp').length, 1, 'cooldown');
  // area of interest: a far player gets moves only on the once-a-second catch-up
  const farInbox = [];
  const f = core.connect({ send: (m) => farInbox.push(m), close() {} });
  core.handle(f, { t: 'hello', name: 'Far', color: 2 });
  const pf = core.players.get(f);
  const w = STANDS.find((z) => z.id === 'stand-work');
  pf.x = w.door[0]; pf.y = w.door[1];
  assert(Math.abs(pf.x - pt.x) > AOI.x, 'test setup: far apart');
  farInbox.length = 0; pt.dirty = true;
  core.tickN = 0;
  core.tick();
  assert(!farInbox.some((m) => m.t === 's'), 'far player should not get per-tick moves');
  pt.dirty = true; core.tickN = 9;
  core.tick();
  assert(farInbox.some((m) => m.t === 's'), 'far player gets the catch-up');
}
// proximity: beside a building's wall counts, far away does not
const op = ZONES.find((z) => z.id === 'oppam');
assert.equal(zoneAt(op.x - 40, op.y + 100)?.id, 'oppam', 'beside the wall');
assert.equal(zoneAt(op.x + op.w / 2, op.y + op.h + 40)?.id, 'oppam', 'in front');
assert.equal(zoneAt(op.x - 200, op.y + 100), null, 'too far');
// avatar look: valid indexes kept, junk falls back to defaults
{
  const li = [];
  const l = core.connect({ send: (m) => li.push(m), close() {} });
  core.handle(l, { t: 'hello', name: 'Look', color: 1, skin: 4, hair: 2, hc: 3 });
  assert.deepEqual(li.find((m) => m.t === 'welcome').you.k, [4, 2, 3]);
  const l2 = core.connect({ send: (m) => li.push(m), close() {} });
  core.handle(l2, { t: 'hello', name: 'Bad', color: 1, skin: 99, hair: -1, hc: 'x' });
  assert.deepEqual(core.pub(core.players.get(l2)).k, [1, 0, 0]);
}
// rides follow roads: every stand pair gets a route whose road part is walkable
for (const f of STANDS) for (const g of STANDS) {
  if (f === g) continue;
  const path = routeBetween(f.door, g.door);
  assert.deepEqual(path[0], f.door.map(Math.round)); assert.deepEqual(path.at(-1), g.door.map(Math.round));
  for (let i = 1; i < path.length - 2; i++) {
    const [x1, y1] = path[i], [x2, y2] = path[i + 1], n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 25);
    for (let k = 0; k <= n; k++) assert(!blocked(x1 + (x2 - x1) * k / n, y1 + (y2 - y1) * k / n, 10), `route ${f.id}->${g.id} blocked near ${x1},${y1}`);
  }
  const d = rideSeconds(path); assert(d >= 1.8 && d <= 6);
}
// weather mapping and broadcast
assert.deepEqual(weatherFromOpenMeteo({ weather_code: 0, precipitation: 0, cloud_cover: 10, temperature_2m: 29.6 }), { kind: 'clear', rain: 0, cloud: 10, temp: 30 });
assert.equal(weatherFromOpenMeteo({ weather_code: 3, cloud_cover: 90 }).kind, 'cloudy');
assert.equal(weatherFromOpenMeteo({ weather_code: 45 }).kind, 'fog');
assert.deepEqual([weatherFromOpenMeteo({ weather_code: 61, precipitation: 0.2 }).rain, weatherFromOpenMeteo({ weather_code: 63, precipitation: 1 }).rain, weatherFromOpenMeteo({ weather_code: 65, precipitation: 5 }).rain], [1, 2, 3]);
assert.equal(weatherFromOpenMeteo({ weather_code: 95, precipitation: 3 }).kind, 'storm');
assert.deepEqual(weatherFromOpenMeteo(undefined), { kind: 'clear', rain: 0, cloud: 0, temp: null });
{
  const wi = [];
  const wc = core.connect({ send: (m) => wi.push(m), close() {} });
  core.handle(wc, { t: 'hello', name: 'Wet', color: 0 });
  assert.deepEqual(wi.find((m) => m.t === 'welcome').weather, DEFAULT_WEATHER);
  core.setWeather({ kind: 'rain', rain: 2, cloud: 80, temp: 26 });
  assert.deepEqual(wi.find((m) => m.t === 'weather').w, { kind: 'rain', rain: 2, cloud: 80, temp: 26 });
  const before = wi.length; core.setWeather({ kind: 'rain', rain: 2, cloud: 80, temp: 26 });
  assert.equal(wi.length, before, 'no broadcast when unchanged');
  core.setWeather({ kind: 'bogus', rain: 99, cloud: 500, temp: 'hot' });
  assert.deepEqual(core.weather, { kind: 'clear', rain: 0, cloud: 100, temp: null });
}
// rain gear: stored, validated, shared
{
  const gi = [];
  const g1 = core.connect({ send: (m) => gi.push(m), close() {} });
  core.handle(g1, { t: 'hello', name: 'Coat', color: 0, gear: 2 });
  assert.equal(gi.find((m) => m.t === 'welcome').you.g, 2);
  const g2 = core.connect({ send: (m) => gi.push(m), close() {} });
  core.handle(g2, { t: 'hello', name: 'Nogear', color: 0, gear: 9 });
  assert.equal(core.players.get(g2).gear, 0, 'bad gear falls back to none');
  gi.length = 0;
  core.handle(g2, { t: 'gear', g: 1 });
  assert(gi.some((m) => m.t === 'gear' && m.g === 1), 'gear change is shared');
  gi.length = 0; core.handle(g2, { t: 'gear', g: 7 }); core.handle(g2, { t: 'gear', g: 1 });
  assert(!gi.some((m) => m.t === 'gear'), 'bad or repeated gear is ignored');
}
// bus: stays on the roads, pauses at every stop, runs at an interval, boarding is checked
{
  const onRoad = (x, y) => Math.min(...PATHS.map((q) => { const dx = q[2] - q[0], dy = q[3] - q[1], l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - q[0]) * dx + (y - q[1]) * dy) / l)); return Math.hypot(x - (q[0] + t * dx), y - (q[1] + t * dy)); })) < 3;
  const seen = new Set();
  for (let b = 0; b < BUS.count; b++) for (let t = 0; t < BUS_CYCLE; t += 1) {
    const st = busState(t * 1000, b);
    assert(onRoad(st.x, st.y), `bus ${b} left the road at ${t}s: ${Math.round(st.x)},${Math.round(st.y)}`);
    if (st.state === 'dwell') seen.add(st.stop);
  }
  assert.equal(seen.size, BUS_STOPS.length, 'every stop gets a bus');
  for (let i = 0; i < BUS_STOPS.length; i++) {
    const sch = busSchedule(0, i);
    assert.equal(sch.length, BUS.count, 'a bus per bus is due at each stop');
    assert(sch[0].inMs >= 0 && sch[1].inMs <= BUS_CYCLE * 1000, 'schedule is within one cycle');
  }
  let bnow = 0;
  const bcore = new RoomCore(null, { now: () => bnow });
  const bi = [];
  const bp = bcore.connect({ send: (m) => bi.push(m), close() {} });
  bcore.handle(bp, { t: 'hello', name: 'Rider', color: 0 });
  const stopZone = (i) => ZONES.find((z) => z.id === BUS_STOPS[i].id);
  const place = (i) => { const q = bcore.players.get(bp); q.x = stopZone(i).door[0]; q.y = stopZone(i).door[1]; };
  // find a moment when a bus waits at stop 1 heading towards higher stops
  let found = null;
  for (let ms = 0; ms < BUS_CYCLE * 1000 && !found; ms += 500) for (let b = 0; b < BUS.count; b++) { const st = busState(ms, b); if (st.state === 'dwell' && st.stop === 1 && st.fwd) { found = { ms, b }; break; } }
  assert(found, 'a forward bus waits at stop 1');
  bnow = found.ms; place(1);
  bcore.handle(bp, { t: 'board', to: BUS_STOPS[0].id });
  assert(bi.some((m) => m.t === 'err' && /does not go that way/.test(m.text)), 'cannot ride backwards on a forward bus');
  bi.length = 0; bcore.handle(bp, { t: 'board', to: BUS_STOPS[3].id });
  const ride = bi.find((m) => m.t === 'bus');
  assert(ride && ride.arriveAt > found.ms && ride.bus === found.b, 'boarded');
  const arr = busState(ride.arriveAt, found.b);
  assert(arr.state === 'dwell' && arr.stop === 3, 'the bus is at the destination stop when you arrive');
  assert.deepEqual([bcore.players.get(bp).x, bcore.players.get(bp).y], stopZone(3).door, 'you end up at the destination stop');
  bi.length = 0; bcore.handle(bp, { t: 'board', to: BUS_STOPS[4].id });
  assert(bi.some((m) => m.t === 'err'), 'cannot board again mid ride');
  // no bus waiting: pick a time when nobody is at stop 5
  let empty = null;
  for (let ms = 0; ms < BUS_CYCLE * 1000 && empty === null; ms += 500) if (![0, 1].some((b) => { const st = busState(ms, b); return st.state === 'dwell' && st.stop === 5; })) empty = ms;
  bnow = ride.arriveAt + 600000 + 0; bnow = Math.floor((bnow) / 1000) * 1000; // well past the first ride
  while (busState(bnow, 0).state === 'dwell' && busState(bnow, 0).stop === 5 || busState(bnow, 1).state === 'dwell' && busState(bnow, 1).stop === 5) bnow += 500;
  place(5); bi.length = 0; bcore.handle(bp, { t: 'board', to: BUS_STOPS[4].id });
  assert(bi.some((m) => m.t === 'err' && /No bus/.test(m.text)), 'no bus at the stop');
}
// the blueprint: nothing that is placed on the map may overlap anything else, or sit on a road
{
  const bp = blueprint();
  assert.equal(bp.overlaps.length, 0, 'map overlaps:\n' + bp.overlaps.map(describe).join('\n'));
}
// a returning device is recognised: coins and look come back, a new device starts fresh, one tab per device
{
  const dev = 'a'.repeat(32), other = 'b'.repeat(32);
  assert(DEVICE_RE.test(dev) && !DEVICE_RE.test('not a device id') && !DEVICE_RE.test('A'.repeat(32)), 'device id format');
  const store = memoryStorage();
  let clock = 5_000_000;
  const room = new RoomCore(store, { now: () => clock });
  await room.load();
  const inbox = [];
  const flush = () => new Promise((r) => setTimeout(r, 0));
  const join = async (device, name = 'Ret') => {
    const out = [];
    const id = room.connect({ send: (m) => out.push(m), close() {} });
    room.handle(id, { t: 'hello', name, color: 2, skin: 3, hair: 1, hc: 2, gear: 1, device });
    await flush();
    return { id, out, p: room.players.get(id) };
  };
  const a = await join(dev);
  const w1 = a.out.find((m) => m.t === 'welcome');
  assert(w1 && w1.returning === false && w1.visits === 1, 'first visit');
  a.p.score = 7; a.p.profDirty = true; clock += 6000; room.tick(); await flush();
  room.disconnect(a.id); await flush();
  const b = await join(dev, 'Renamed');
  const w2 = b.out.find((m) => m.t === 'welcome');
  assert(w2.returning === true && w2.visits === 2 && w2.you.score === 7, 'coins come back for the same device');
  assert.equal(w2.you.name, 'Renamed', 'the name you give now wins');
  const c = await join(other);
  assert(c.out.find((m) => m.t === 'welcome').you.score === 0, 'another device starts fresh');
  // second tab for the same device replaces the first
  const d = await join(dev);
  assert(!room.players.has(b.id) && room.players.has(d.id), 'one live connection per device');
  assert(b.out.some((m) => m.t === 'err' && /another tab/.test(m.text)), 'the old tab is told');
  assert.equal(d.out.find((m) => m.t === 'welcome').you.score, 7, 'the new tab keeps the coins');
  // the stored record holds no name of a real person, only the game state, under a key that is the hash given
  const rec = await store.get('p:' + dev);
  assert(rec && rec.score === 7 && rec.v === 1 && !('device' in rec), 'saved record');
  // forget wipes it
  room.handle(d.id, { t: 'forget' });
  assert(d.out.some((m) => m.t === 'forgot') && (await store.get('p:' + dev)) === undefined, 'forget deletes the record');
  // bad or missing ids still join, just without saving
  const e = await join('nonsense');
  assert(e.out.some((m) => m.t === 'welcome') && e.p.device === null, 'bad id joins unsaved');
}
// pooram: every 15 minutes, 5 minutes long, three elephants, everyone walks the temple road
{
  assert(POORAM_CAST.filter((m) => m.kind === 'elephant').length >= 3, 'at least three elephants');
  assert(POORAM_CAST.filter((m) => m.kind === 'drummer').length >= 8, 'a melam of drummers');
  const t0 = 1_000_000 * 900 * 1000; // a moment at the start of a cycle
  assert(pooramState(t0 + 10_000).active && !pooramState(t0 + 400_000).active, 'on for 5 minutes of every 15');
  assert(pooramState(t0 + 400_000).nextInMs > 0 && pooramState(t0 + 400_000).nextInMs <= 900_000, 'the next one is announced');
  assert(pooramState(t0 + 400_000, true).active, 'a test override can force it on');
  // the cast walks in, stands well apart and walks out: nobody overlaps nobody else once everyone is in place
  for (let into = 0; into < POORAM.duration; into += 5) for (const m of POORAM_CAST) {
    const q = pooramAt(into, m);
    const rd = Math.min(...PATHS.map(([x1, y1, x2, y2]) => { const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((q.x - x1) * dx + (q.y - y1) * dy) / l)); return Math.hypot(x1 + dx * t - q.x, y1 + dy * t - q.y); }));
    const G = TEMPLE_GROUND, onGround = q.x > G.x && q.x < G.x + G.w && q.y > G.y && q.y < G.y + G.h;
    assert(rd <= 60 || onGround || (q.y < 1950 && q.x < 2500), `pooram members walk along the road or stand on the temple ground (one was ${Math.round(rd)} px from it at ${Math.round(q.x)},${Math.round(q.y)})`);
    if (into >= POORAM.enter && into <= POORAM.duration - POORAM.enter) assert(Math.abs(q.x - m.x) < 0.01 && Math.abs(q.y - POORAM.y - m.row) < 0.01, 'and stand where they are placed');
  }
  const stand = POORAM_CAST.map((m) => ({ m, q: pooramAt(150, m) }));
  for (const a of stand) { assert(!a.q.moving, 'everyone is in place in the middle of the pooram'); assert(a.q.dir === a.m.dir, 'facing as arranged'); }
  const el = stand.filter((a) => a.m.kind === 'elephant').map((a) => a.q.x).sort((x, y) => x - y);
  for (let i = 1; i < el.length; i++) assert(el[i] - el[i - 1] >= 95, 'elephants in a line stand at least 95 px apart, not on top of each other');
  assert(stand.filter((a) => a.m.kind === 'elephant' && a.m.dir === 1).length >= 2 && stand.filter((a) => a.m.kind === 'elephant' && a.m.dir === -1).length >= 2, 'two teams face each other');
  assert(pooramAt(20, POORAM_CAST[2]).moving && !pooramAt(150, POORAM_CAST[2]).moving && pooramAt(POORAM.duration - 20, POORAM_CAST[2]).moving, 'they walk in and out');
  { // in single file: elephants of one team are never closer than their final spacing while walking
    for (let into = 1; into < POORAM.enter; into += 1) { const el = POORAM_CAST.filter((c) => c.kind === 'elephant' && c.start < c.x).map((c) => pooramAt(into, c)); for (let i = 0; i < el.length; i++) for (let j = i + 1; j < el.length; j++) if ((el[i].moving || el[j].moving) && el[i].y >= 1950 && el[j].y >= 1950) assert(Math.hypot(el[i].x - el[j].x, el[i].y - el[j].y) >= 90, 'elephants walk in a line, not in a bunch (into ' + into + ')'); }
  }
  // the drummers stand between the facing elephants
  const e2 = stand.filter((a) => a.m.kind === 'elephant' && a.m.dir === 1).map((a) => a.q.x).sort((x, y) => x - y).at(-1), e3 = Math.min(...stand.filter((a) => a.m.kind === 'elephant' && a.m.dir === -1).map((a) => a.q.x));
  for (const d of stand.filter((a) => a.m.kind === 'drummer')) assert(d.q.x > e2 + 80 && d.q.x < e3 - 80, 'the melam is between the elephants');
}
// the melam is arranged in arcs round one centre, everyone facing it, nobody on top of anybody, clear of the elephants
{
  const dr = POORAM_CAST.filter((m) => m.kind === 'drummer'), el = POORAM_CAST.filter((m) => m.kind === 'elephant');
  assert.equal(dr.filter((m) => m.inst === 'kombu').length, 4, 'four horns'); assert.equal(dr.filter((m) => m.inst === 'chenda').length, 8, 'eight chenda players');
  for (let i = 0; i < dr.length; i++) {
    const d = dr[i], y = POORAM.y + d.row, toC = Math.atan2(MELAM_C.y - y, MELAM_C.x - d.x);
    assert(Math.abs(Math.atan2(Math.sin(d.face - toC), Math.cos(d.face - toC))) < 0.02, 'each player faces the centre');
    for (let j = i + 1; j < dr.length; j++) assert(Math.hypot(d.x - dr[j].x, d.row - dr[j].row) >= 34, 'players are not on top of each other');
    for (const e of el) assert(Math.hypot(d.x - e.x, y - (POORAM.y + e.row)) >= 90, 'the melam is clear of the elephants');
  }
}
// the ATM chase: one event every 5 minutes, the thief ends on the road, only the first catcher is paid
{
  const per = CHASE.period * 1000;
  const start = (n) => CHASE.offset * 1000 + n * per; // the moment event n begins
  const a0 = chaseActors(0, null);
  assert(a0.phase === 'alarm' && a0.thief.x === ATM.x && a0.thief.y === ATM.y, 'the alarm goes at the ATM');
  assert(chaseActors(CHASE.alarm + 5, null).phase === 'run' && chaseActors(200, null).phase === 'idle', 'run then idle');
  const onRoad2 = (x, y) => Math.min(...PATHS.map((q) => { const dx = q[2] - q[0], dy = q[3] - q[1], l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - q[0]) * dx + (y - q[1]) * dy) / l)); return Math.hypot(x - (q[0] + t * dx), y - (q[1] + t * dy)); })) < 8;
  for (let t = CHASE.alarm + 1; t < 24; t += 0.5) { const a = chaseActors(t, null); assert(onRoad2(a.thief.x, a.thief.y) || a.thief.y > 640 && a.thief.y < 700, `the thief left the road at ${t}s`); for (const p of a.police) assert(onRoad2(p.x, p.y), 'the police left the road'); }
  const room = new RoomCore(memoryStorage(), { now: () => clockC });
  let clockC = start(5000) + 14_000; // 14 s into an event: the thief is running
  const out = [], other = [];
  const p1 = room.connect({ send: (m) => out.push(m), close() {} }), p2 = room.connect({ send: (m) => other.push(m), close() {} });
  room.handle(p1, { t: 'hello', name: 'Runner', color: 0 }); room.handle(p2, { t: 'hello', name: 'Slow', color: 1 });
  const t14 = chaseState(clockC).t, th = chaseActors(t14, null).thief;
  const a = room.players.get(p1), b = room.players.get(p2);
  a.x = th.x; a.y = th.y; b.x = th.x + 700; b.y = th.y;
  room.handle(b.id, { t: 'catch' });
  assert(other.some((m) => m.t === 'err' && /Too far/.test(m.text)), 'too far to catch');
  room.handle(p1, { t: 'catch' });
  const caught = out.find((m) => m.t === 'caught');
  assert(caught && caught.v === CHASE.reward && a.score === CHASE.reward && caught.by === a.id, 'the catcher is paid');
  assert(other.some((m) => m.t === 'caught'), 'everyone hears about it');
  b.x = th.x; b.y = th.y; room.handle(b.id, { t: 'catch' });
  assert(b.score === 0 && other.some((m) => m.t === 'err' && /already/.test(m.text)), 'only the first catcher is paid');
  // a late joiner is told the thief was caught
  const late = []; const p3 = room.connect({ send: (m) => late.push(m), close() {} }); room.handle(p3, { t: 'hello', name: 'Late', color: 2 });
  assert(late.find((m) => m.t === 'welcome').chase?.tc > 0, 'welcome carries the caught state');
  // nothing to catch when it is quiet, and a caught thief frozen where he was caught
  clockC = start(5001) + 150_000; room.handle(p1, { t: 'catch' });
  assert(out.filter((m) => m.t === 'err').some((m) => /nobody/.test(m.text)), 'nobody to catch between events');
  const frozen = chaseActors(25, 14.0).thief, early = chaseActors(14.0, 14.0).thief;
  assert(Math.hypot(frozen.x - early.x, frozen.y - early.y) < 1, 'a caught thief stays where he was caught');
}
// you can board a bus that is standing at a stop from a few steps away
{
  let found = null;
  for (let t = 0; t < 4000 && !found; t += 1) { const st = busState(t * 1000, 0); if (st.state === 'dwell') found = st; }
  assert(found, 'the bus dwells somewhere');
  const t0 = (() => { for (let t = 0; t < 4000; t++) if (busState(t * 1000, 0).state === 'dwell') return t * 1000; })();
  assert(busStopNear(found.x + BUS_REACH - 20, found.y, t0), 'close to a standing bus offers its stop');
  assert(!busStopNear(found.x + BUS_REACH + 200, found.y, t0), 'far from it does not');
}
// shops: spend coins for a boost, server-checked
{
  let clk = 9_000_000;
  const room = new RoomCore(null, { now: () => clk, adminToken: 'open-sesame-open-1234' });
  await room.load();
  const out = [];
  const id = room.connect({ send: (m) => out.push(m), close() {} });
  room.handle(id, { t: 'hello', name: 'Buyer', color: 1 });
  const p = room.players.get(id), chai = ZONES.find((z) => z.id === 'chai');
  p.x = chai.door[0]; p.y = chai.door[1] - 20; p.wallet = 10; p.score = 10;
  const shop = shopAt(p.x, p.y);
  assert(shop && shop.id === 'chai', 'standing at the tea shop door is at the shop');
  room.handle(id, { t: 'buy', shop: 'tnt', item: 'shawaya' });
  assert(out.some((m) => m.t === 'err'), 'cannot buy from a shop you are not at');
  room.handle(id, { t: 'buy', shop: 'chai', item: 'sulaimani' });
  assert(out.find((m) => m.t === 'bought') && p.wallet === 7 && p.score === 10, 'buying spends the wallet, not the lifetime score');
  assert(p.buffs.speed > clk, 'speed boost is running');
  p.wallet = 1; room.handle(id, { t: 'buy', shop: 'chai', item: 'unnak' });
  assert(p.wallet === 1 && !p.buffs.double, 'cannot buy without enough coins');
  // double coins pays twice
  p.wallet = 10; room.handle(id, { t: 'buy', shop: 'chai', item: 'unnak' });
  const before = p.wallet; room.earn(p, 1);
  assert.equal(p.wallet, before + 2, 'double coins counts twice');
  clk += 60_000; assert.equal(room.earn(p, 1), 1, 'the boost runs out');
  // every market stall has a menu
  for (const s of STALLS) { const sh = shopAt(s.x + s.w / 2, s.y + s.h + 30); assert(sh && sh.items.length, 'stall ' + s.i + ' sells something'); }
  for (const k of Object.keys(SHOPS)) for (const i of SHOPS[k].items) assert(BUFFS[i.buff] && i.price > 0, 'item ' + i.id);
}
// admin: silence for everyone without the token, the token once, then the device is remembered
{
  let clk = 9_500_000;
  const store = memoryStorage();
  const room = new RoomCore(store, { now: () => clk, adminToken: 'open-sesame-open-1234' });
  await room.load();
  const flush = () => new Promise((r) => setTimeout(r, 0));
  const dev = 'c'.repeat(32);
  const join = async () => { const out = []; const id = room.connect({ send: (m) => out.push(m), close() {} }); room.handle(id, { t: 'hello', name: 'Op', color: 1, device: dev }); await flush(); return { id, out, p: room.players.get(id) }; };
  const x = await join();
  room.handle(x.id, { t: 'admin', a: 'weather', kind: 'storm' });
  assert(room.weather.kind !== 'storm' && !x.out.some((m) => m.t === 'admin'), 'no token, no answer, no effect');
  room.handle(x.id, { t: 'admin', a: 'auth', token: 'wrong' }); await flush();
  assert(x.out.find((m) => m.t === 'admin')?.ok === false && !x.p.admin, 'wrong token fails');
  room.handle(x.id, { t: 'admin', a: 'auth', token: 'open-sesame-open-1234' }); await flush();
  assert(x.p.admin, 'right token works');
  room.handle(x.id, { t: 'admin', a: 'weather', kind: 'storm' });
  assert.equal(room.weather.kind, 'storm'); room.setWeather({ kind: 'clear' });
  assert.equal(room.weather.kind, 'storm', 'live weather does not undo an admin choice');
  room.handle(x.id, { t: 'admin', a: 'give', to: 'me', n: 500 }); assert.equal(x.p.wallet, 500);
  room.handle(x.id, { t: 'admin', a: 'pooram', on: true }); assert(room.settings.pooram);
  assert(room.audit.length >= 3, 'actions are logged');
  room.disconnect(x.id); await flush();
  const y = await join(); room.handle(y.id, { t: 'admin', a: 'auth' }); await flush();
  assert(y.p.admin, 'the same device is remembered without the token');
  // a stranger cannot guess forever
  const z = room.connect({ send() {}, close() {} }); room.handle(z, { t: 'hello', name: 'Z', color: 0, device: 'd'.repeat(32) }); await flush();
  for (let i = 0; i < 7; i++) room.handle(z, { t: 'admin', a: 'auth', token: 'guess' + i });
  room.handle(z, { t: 'admin', a: 'auth', token: 'open-sesame-open-1234' }); await flush();
  assert(!room.players.get(z).admin, 'too many tries are refused');
  // a flood of wrong tries from many made-up devices does not stop the owner: the limit is per address, not shared by everyone
  for (let i = 0; i < 20; i++) { const f = room.connect({ send() {}, close() {} }, { ip: '9.9.9.9' }); room.handle(f, { t: 'hello', name: 'F' + i, color: 0, device: ('e' + i).padEnd(32, 'e') }); await flush(); room.handle(f, { t: 'admin', a: 'auth', token: 'nope' + i }); clk += 100; }
  const evil = room.connect({ send() {}, close() {} }, { ip: '9.9.9.9' }); room.handle(evil, { t: 'hello', name: 'Evil', color: 0, device: 'g'.repeat(32) }); await flush();
  room.handle(evil, { t: 'admin', a: 'auth', token: 'open-sesame-open-1234' }); await flush();
  assert(!room.players.get(evil).admin, 'an address that keeps guessing is slowed down, even with the right token');
  const o = room.connect({ send() {}, close() {} }, { ip: '5.5.5.5' }); room.handle(o, { t: 'hello', name: 'Owner', color: 0, device: 'f'.repeat(32) }); await flush();
  room.handle(o, { t: 'admin', a: 'auth', token: 'open-sesame-open-1234' }); await flush();
  assert(room.players.get(o).admin, 'the owner, from another address, gets in straight away');
  clk += 700_000; room.handle(evil, { t: 'admin', a: 'auth', token: 'open-sesame-open-1234' }); await flush();
  assert(room.players.get(evil).admin, 'and the wait ends (the right token works again after it)');
  // the wider operator controls: room-wide settings with limits, event clocks, per-player actions
  const gone = (n) => y.out.filter((m) => m.t === n).length;
  room.handle(y.id, { t: 'admin', a: 'set', key: 'priceMul', value: 999 }); assert.equal(room.settings.priceMul, 10, 'a setting is clamped to its limit');
  room.handle(y.id, { t: 'admin', a: 'set', key: 'coinEvery', value: 1 }); assert.equal(room.settings.coinEvery, 250);
  room.handle(y.id, { t: 'admin', a: 'set', key: 'maxCoins', value: 5 }); assert.equal(room.settings.maxCoins, 5);
  room.handle(y.id, { t: 'admin', a: 'set', key: 'hour', value: 22 }); assert.equal(room.settings.hour, 22); room.handle(y.id, { t: 'admin', a: 'set', key: 'hour', value: null }); assert.equal(room.settings.hour, null);
  room.handle(y.id, { t: 'admin', a: 'set', key: 'nonsense', value: 1 }); assert(!('nonsense' in room.settings), 'unknown settings are ignored');
  room.handle(y.id, { t: 'admin', a: 'set', key: 'priceMul', value: 1 }); room.handle(y.id, { t: 'admin', a: 'set', key: 'coinEvery', value: 1200 }); room.handle(y.id, { t: 'admin', a: 'set', key: 'maxCoins', value: 40 });
  assert(gone('admin-state') >= 3, 'every setting change is broadcast');
  room.handle(y.id, { t: 'admin', a: 'pooramNow' }); assert(pooramState(clk).active && pooramState(clk).into < 2, 'start now begins a pooram'); room.handle(y.id, { t: 'admin', a: 'pooramStop' }); assert(!pooramState(clk).active, 'stop now ends it');
  room.handle(y.id, { t: 'admin', a: 'chaseNow' }); assert(chaseState(clk).t < 1, 'start now begins the chase'); SIM.pooramShift = 0; SIM.chaseShift = 0; room.settings.pooramShift = 0; room.settings.chaseShift = 0;
  room.handle(y.id, { t: 'admin', a: 'wallet', to: 'me', n: 77 }); assert.equal(y.p.wallet, 77);
  room.handle(y.id, { t: 'admin', a: 'buff', to: 'me', buff: 'speed', secs: 60 }); assert(y.p.buffs.speed > clk, 'a boost can be granted');
  const w2out = [], w2id = room.connect({ send: (m) => w2out.push(m), close() {} }); room.handle(w2id, { t: 'hello', name: 'W2', color: 0, device: '9'.repeat(32) }); await flush();
  room.handle(y.id, { t: 'admin', a: 'mute', id: w2id, on: true }); w2out.length = 0; room.handle(w2id, { t: 'chat', text: 'hello' }); assert(w2out.some((m) => m.t === 'err' && /muted/.test(m.text)), 'a muted player cannot chat');
  room.disconnect(w2id); const w3out = [], w3id = room.connect({ send: (m) => w3out.push(m), close() {} }); room.handle(w3id, { t: 'hello', name: 'Fresh name', color: 0, device: '9'.repeat(32) }); await flush();
  room.handle(w3id, { t: 'chat', text: 'back again' }); assert(w3out.some((m) => m.t === 'err' && /muted/.test(m.text)), 'a muted device stays muted after reconnecting');
  room.handle(y.id, { t: 'admin', a: 'resetboard' }); assert.equal(room.leaderboard.length, 0, 'the scoreboard can be reset');
  // rate limits are kept per address: IPv6 by its /64, and never by something the client chose
  assert.equal(rateKey('203.0.113.7'), '203.0.113.7'); assert.equal(rateKey(''), 'noip'); assert.equal(rateKey(undefined), 'noip');
  assert.equal(rateKey('2001:db8:1:2:aaaa:bbbb:cccc:dddd'), rateKey('2001:DB8:1:2::9'), 'addresses in one /64 share a limit');
  assert.notEqual(rateKey('2001:db8:1:2::1'), rateKey('2001:db8:1:3::1'), 'another /64 has its own');
  // a secret under 12 characters is refused for the in-game panel
  const weak = new RoomCore(memoryStorage(), { now: () => clk, adminToken: 'short' }); await weak.load();
  const wid = weak.connect({ send() {}, close() {} }); weak.handle(wid, { t: 'hello', name: 'W', color: 0 }); await flush();
  weak.handle(wid, { t: 'admin', a: 'auth', token: 'short' }); await flush();
  assert(!weak.players.get(wid).admin, 'a short token is not accepted');
}
// PWD road works on the bus route: the same everywhere, buses wait for them and never jump
{
  const ws = []; for (let n = 2000; n < 2080; n++) { const w = roadworkSlot(n); if (w) ws.push(w); }
  assert(ws.length > 20, 'works turn up regularly');
  for (const w of ws) { const d = w.w1 - w.w0; assert(d >= ROADWORK.minDur - 0.01 && d <= ROADWORK.maxDur + 0.01, 'a work lasts 30-70 s'); assert.deepEqual(roadworkSlot(w.n), w, 'the same work for everyone'); }
  assert(activeRoadworks(((ws[0].w0 + 1) * 1000)).some((w) => w.n === ws[0].n), 'a work is on while its crew is there');
  assert(!activeRoadworks(((ws[0].w1 + 60) * 1000)).some((w) => w.n === ws[0].n), 'and gone afterwards');
  let held = null;
  for (const w of ws) for (let b = 0; b < BUS.count && !held; b++) for (let ms = w.w0 * 1000; ms < (w.w1 + 90) * 1000; ms += 500) { const st = busState(ms, b); if (st.state === 'hold') { held = { w, b, ms, st }; break; } }
  assert(held, 'a bus is held up by works');
  const dist = Math.hypot(held.st.x - held.w.x, held.st.y - held.w.y);
  assert(dist > ROADWORK.gap - 25 && dist < ROADWORK.gap + 25, 'it waits short of the barricade, not in the middle of the works');
  // never held for longer than the layover can take up, and never jumping about
  let maxJump = 0, holds = 0;
  for (let b = 0; b < BUS.count; b++) {
    let prev = busState(2000 * 300 * 1000, b);
    for (let t = 2000 * 300 + 1; t < 2000 * 300 + 4000; t++) {
      const st = busState(t * 1000, b);
      maxJump = Math.max(maxJump, Math.hypot(st.x - prev.x, st.y - prev.y)); if (st.state === 'hold') holds++;
      prev = st;
    }
  }
  assert(holds > 0, 'buses were held in that hour');
  assert(maxJump <= BUS.speed * 1.2, 'buses never jump: the biggest step in a second was ' + Math.round(maxJump) + ' px');
}
// the churchyard ghost: the same for everyone, comes out of a grave, rarer by day
{
  const now = 5_000_000_000; let night = 0, day = 0;
  for (let s = 0; s < 7200; s += 3) { if (ghostsAt(now + s * 1000, 1).length) night++; if (ghostsAt(now + s * 1000, 0).length) day++; }
  assert(night > day * 2 && night > 100, 'ghosts are much more likely at night');
  for (let s = 0; s < 7200; s += 7) for (const g of ghostsAt(now + s * 1000, 1)) assert(g.p >= 0 && g.p <= 1 && GRAVES.some((q) => q.x === g.x && q.y === g.y), 'a ghost rises from a grave');
  assert(GRAVES.length > 10 && GRAVES.every((q) => q.x > GRAVEYARD.x && q.x < GRAVEYARD.x + GRAVEYARD.w && q.y > GRAVEYARD.y && q.y < GRAVEYARD.y + GRAVEYARD.h), 'graves lie inside the churchyard wall');
}
// D1 storage for profiles: used when bound, falls back to the room storage, moves old profiles across
{
  const rows = new Map(); let fail = false;
  const db = { prepare: (sql) => ({ bind: (...a) => ({
    run: async () => { if (fail) throw new Error('d1 down'); if (sql.startsWith('INSERT')) rows.set(a[0], a[1]); else if (sql.startsWith('DELETE')) rows.delete(a[0]); },
    first: async () => { if (fail) throw new Error('d1 down'); return rows.has(a[0]) ? { data: rows.get(a[0]) } : null; },
  }), run: async () => {} }) };
  const room = new Map(), doStore = { get: async (k) => room.get(k), put: async (k, v) => { room.set(k, v); }, delete: async (k) => { room.delete(k); } };
  const quiet = { error() {} };
  const st = createStorage(doStore, db, quiet);
  await st.put('p:abc', { score: 5 }); await st.put('guestbook', [1]);
  assert.deepEqual(await st.get('p:abc'), { score: 5 }, 'a profile comes back from D1');
  assert(rows.has('abc') && !room.has('p:abc'), 'profiles are in D1, not the room storage');
  assert(room.has('guestbook') && !rows.has('guestbook'), 'other data stays in the room storage');
  room.set('p:old', { score: 9 });
  assert.deepEqual(await st.get('p:old'), { score: 9 }, 'a profile saved before D1 still loads');
  await new Promise((r) => setTimeout(r, 0)); assert(rows.has('old'), 'and is moved into D1');
  await st.delete('p:abc'); assert(!rows.has('abc') && (await st.get('p:abc')) === undefined, 'delete removes it');
  fail = true; await st.put('p:down', { score: 1 }); assert.deepEqual(await st.get('p:down'), { score: 1 }, 'if D1 is down, the room storage takes over');
  const plain = createStorage(doStore, undefined, quiet); await plain.put('p:x', { score: 2 });
  assert(room.has('p:x'), 'with no D1 bound everything stays in the room storage');
}
// the 3D plan: every layer (landscape, roads, bridges, structures, vegetation, props) agrees with the others
for (const l of plan3d()) assert.equal(l.issues.length, 0, l.name + ':\n' + l.issues.join('\n'));
{
  const c = chaseActors(30, null);
  assert.equal(c.police.length, 1, 'one police jeep');
  assert(Math.hypot(c.police[0].x - c.thief.x, c.police[0].y - c.thief.y) >= 150, 'the jeep keeps its distance from the bicycle');
}
console.log('trees', TREES.length, 'solids', SOLIDS.length, '— all core tests passed');

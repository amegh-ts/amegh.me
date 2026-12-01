import { blueprint, describe } from '../src/lobby/blueprint.js';
import { BUS, BUS_STOPS, BUS_CYCLE, busState, busSchedule, busArrival, PATHS, coastX, onSand, elevation, PEAK, BRIDGES, weatherFromOpenMeteo, DEFAULT_WEATHER, zoneAt, routeBetween, rideSeconds, RoomCore, TREES, SOLIDS, blocked, ZONES, STANDS, DISTRICTS, WORLD, SPAWN, AOI, districtAt, moveWithCollision, randomWalkable } from '../src/lobby/room-core.js';
import assert from 'node:assert';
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
now += 100; core.handle(a, { t: 'm', x: pa.x + 20, y: pa.y, d: 0 });
assert.equal(Math.round(pa.x), Math.round(wa.you.x + 20));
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
assert(crossing(1450, 500, 3800), 'Beach Road crosses all three rivers on bridges');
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
let [rx, ry] = [1450, 640];
for (let i = 0; i < 700; i++) [rx, ry] = moveWithCollision(rx, ry, 0, 6);
assert(ry > 3500, 'Beach Road is blocked at y=' + ry);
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
console.log('trees', TREES.length, 'solids', SOLIDS.length, '— all core tests passed');

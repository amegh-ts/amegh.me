import { zoneAt, routeBetween, rideSeconds, RoomCore, TREES, SOLIDS, blocked, ZONES, STANDS, DISTRICTS, WORLD, SPAWN, AOI, districtAt, moveWithCollision, randomWalkable } from '../src/lobby/room-core.js';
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
assert(blocked(1000, 3300), 'lake should block');
assert(!blocked(1600, 3300), 'bridge should be walkable');
assert(blocked(4000, 3900), 'sea should block');
assert(!blocked(4500, 3800), 'pier should be walkable');
for (let i = 0; i < 200; i++) { const [x, y] = randomWalkable(); assert(!blocked(x, y, 30)); }
// walking along the roads never snags: main road north-south and east-west road
let [rx, ry] = [3000, 400];
for (let i = 0; i < 400; i++) [rx, ry] = moveWithCollision(rx, ry, 0, 6);
assert(ry > 2300, 'main road is blocked at y=' + ry);
// travel: stand to stand, cooldown, must be at a stand
{
  now += 10000;
  const inboxT = [];
  const t = core.connect({ send: (m) => inboxT.push(m), close() {} });
  core.handle(t, { t: 'hello', name: 'Tess', color: 1 });
  const pt = core.players.get(t);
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
console.log('trees', TREES.length, 'solids', SOLIDS.length, '— all core tests passed');

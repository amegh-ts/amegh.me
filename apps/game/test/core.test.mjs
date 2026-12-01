import { RoomCore, TREES, SOLIDS, blocked, ZONES, SPAWN } from '../src/lobby/room-core.js';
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
console.log('trees', TREES.length, 'solids', SOLIDS.length, '— all core tests passed');

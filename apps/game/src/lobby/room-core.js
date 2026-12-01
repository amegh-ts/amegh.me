// room-core.js
// Shared between the browser client and the Cloudflare Durable Object.
// Holds the world layout (so client prediction and server checks agree)
// and the authoritative room logic (players, chat, coins, guestbook, scores).

export const WORLD = { w: 2400, h: 1500 };
export const SPAWN = { x: 1200, y: 760 };
export const PLAYER_R = 16;
export const COIN_R = 11;
export const SPEED = 230; // px per second
export const MAX_COINS = 14;
export const COLORS = ['#f97316', '#22c55e', '#3b82f6', '#e11d48', '#a855f7', '#eab308', '#14b8a6', '#f1f5f9'];
export const EMOTES = ['👋', '😂', '🔥', '❤️', '👏', '🤯'];

// Interactive places. x/y/w/h is the solid footprint, door is where you stand to interact.
export const ZONES = [
  { id: 'oppam', kind: 'project', label: 'Oppam', accent: '#8b5cf6', x: 200, y: 160, w: 340, h: 220, door: [370, 410] },
  { id: 'club-travalet', kind: 'project', label: 'Club Travalet', accent: '#0ea5e9', x: 1860, y: 160, w: 340, h: 220, door: [2030, 410] },
  { id: 'finance-app', kind: 'project', label: 'Finance App', accent: '#22c55e', x: 200, y: 820, w: 340, h: 220, door: [370, 1070] },
  { id: 'unitide', kind: 'project', label: 'UniTide', accent: '#f59e0b', x: 1860, y: 820, w: 340, h: 220, door: [2030, 1070] },
  { id: 'guestbook', kind: 'guestbook', label: 'Guestbook', accent: '#e11d48', x: 960, y: 100, w: 480, h: 74, door: [1200, 210] },
  { id: 'chai', kind: 'about', label: 'Chai Kada', accent: '#f97316', x: 1420, y: 690, w: 140, h: 80, door: [1490, 805] },
  { id: 'scores', kind: 'leaderboard', label: 'Scoreboard', accent: '#eab308', x: 840, y: 690, w: 120, h: 80, door: [900, 805] },
];
export const ZONE_RADIUS = 80;

export const LAKE = { x: 820, y: 1170, w: 760, h: 270 };
export const PLAZA_R = 150;

// Road segments [x1, y1, x2, y2]
export const PATHS = [
  [370, 440, 2030, 440],
  [370, 1100, 2030, 1100],
  [1200, 180, 1200, 1170],
  [370, 400, 370, 440],
  [2030, 400, 2030, 440],
  [370, 1060, 370, 1100],
  [2030, 1060, 2030, 1100],
];

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function distToSeg(px, py, [x1, y1, x2, y2]) {
  const dx = x2 - x1, dy = y2 - y1;
  const l = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function nearRect(x, y, r, m) {
  return x > r.x - m && x < r.x + r.w + m && y > r.y - m && y < r.y + r.h + m;
}

// Coconut palms, generated the same way on client and server.
export const TREES = (() => {
  const rng = mulberry32(20261201);
  const out = [];
  for (let i = 0; i < 900 && out.length < 46; i++) {
    const x = 50 + rng() * (WORLD.w - 100);
    const y = 90 + rng() * (WORLD.h - 130);
    if (PATHS.some((s) => distToSeg(x, y, s) < 70)) continue;
    if (ZONES.some((z) => nearRect(x, y, z, 70))) continue;
    if (nearRect(x, y, LAKE, 26)) continue;
    if (Math.hypot(x - SPAWN.x, y - SPAWN.y) < PLAZA_R + 70) continue;
    if (out.some((t) => Math.hypot(t.x - x, t.y - y) < 95)) continue;
    out.push({ x: Math.round(x), y: Math.round(y), lean: (rng() - 0.5) * 30, h: 62 + rng() * 22, seed: rng() });
  }
  return out;
})();

export const SOLIDS = [
  ...ZONES.map(({ x, y, w, h }) => ({ x, y, w, h })),
  { x: LAKE.x + 10, y: LAKE.y + 10, w: LAKE.w - 20, h: LAKE.h - 20 },
  ...TREES.map((t) => ({ x: t.x - 9, y: t.y - 7, w: 18, h: 14 })),
];

export function blocked(x, y, r = PLAYER_R) {
  if (x < r + 10 || y < r + 10 || x > WORLD.w - r - 10 || y > WORLD.h - r - 10) return true;
  for (const s of SOLIDS) {
    if (x + r > s.x && x - r < s.x + s.w && y + r > s.y && y - r < s.y + s.h) return true;
  }
  return false;
}

export function moveWithCollision(x, y, dx, dy, r = PLAYER_R) {
  let nx = x + dx;
  if (blocked(nx, y, r)) nx = x;
  let ny = y + dy;
  if (blocked(nx, ny, r)) ny = y;
  return [nx, ny];
}

export function randomWalkable(rng = Math.random, margin = 30) {
  for (let i = 0; i < 80; i++) {
    const x = 60 + rng() * (WORLD.w - 120);
    const y = 60 + rng() * (WORLD.h - 120);
    if (!blocked(x, y, margin)) return [x, y];
  }
  return [SPAWN.x, SPAWN.y];
}

export function zoneAt(x, y) {
  let best = null, bd = ZONE_RADIUS;
  for (const z of ZONES) {
    const d = Math.hypot(x - z.door[0], y - z.door[1]);
    if (d < bd) { bd = d; best = z; }
  }
  return best;
}

export function cleanText(s, max) {
  return String(s ?? '')
    .replace(/[\u0000-\u001f\u007f​-‏‪-‮]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

export function memoryStorage() {
  const m = new Map();
  return { get: async (k) => m.get(k), put: async (k, v) => { m.set(k, v); } };
}

// ---------------------------------------------------------------------------
// Authoritative room. Transport-agnostic: each connection is { send(obj), close() }.
// ---------------------------------------------------------------------------
export class RoomCore {
  constructor(storage, opts = {}) {
    this.storage = storage || memoryStorage();
    this.now = opts.now || (() => Date.now());
    this.filterText = opts.filterText || ((t) => t);
    this.players = new Map();
    this.coins = new Map();
    this.guestbook = [];
    this.leaderboard = [];
    this.seq = 0;
    this.coinSeq = 0;
    this.lastCoinAt = 0;
    this.lbDirty = false;
    this.lbSavedAt = 0;
  }

  async load() {
    this.guestbook = (await this.storage.get('guestbook')) || [];
    this.leaderboard = (await this.storage.get('leaderboard')) || [];
  }

  online() {
    let n = 0;
    for (const p of this.players.values()) if (p.joined) n++;
    return n;
  }

  connect(conn) {
    const id = 'p' + (++this.seq).toString(36) + Math.random().toString(36).slice(2, 6);
    this.players.set(id, {
      id, conn, joined: false, x: SPAWN.x, y: SPAWN.y, d: Math.PI / 2, name: '', color: 0, score: 0,
      budget: 120, lastMoveAt: 0, lastChat: -Infinity, lastEmote: -Infinity, lastSign: -Infinity, bucket: 0, bucketAt: 0, dirty: false,
    });
    return id;
  }

  disconnect(id) {
    const p = this.players.get(id);
    if (!p) return;
    this.players.delete(id);
    if (p.joined) {
      this.broadcast({ t: 'leave', id });
      this.broadcast({ t: 'sys', text: `${p.name} left` });
    }
  }

  pub(p) {
    return { id: p.id, name: p.name, color: p.color, x: Math.round(p.x), y: Math.round(p.y), d: +p.d.toFixed(2), score: p.score };
  }

  broadcast(msg, exceptId) {
    for (const p of this.players.values()) {
      if (p.joined && p.id !== exceptId) p.conn.send(msg);
    }
  }

  handle(id, msg) {
    const p = this.players.get(id);
    if (!p || !msg || typeof msg.t !== 'string') return;
    const now = this.now();
    if (now - p.bucketAt > 1000) { p.bucketAt = now; p.bucket = 0; }
    if (++p.bucket > 60) { try { p.conn.close(); } catch {} this.disconnect(id); return; }

    if (!p.joined) {
      if (msg.t === 'hello') this.join(p, msg, now);
      return;
    }
    switch (msg.t) {
      case 'm': return this.move(p, msg, now);
      case 'chat': return this.chat(p, msg, now);
      case 'emote': return this.emote(p, msg, now);
      case 'grab': return this.grab(p, msg);
      case 'sign': return this.sign(p, msg, now);
      case 'ping': return p.conn.send({ t: 'pong', ts: msg.ts });
    }
  }

  join(p, msg, now) {
    p.name = this.filterText(cleanText(msg.name, 16)) || 'Visitor';
    const c = Number(msg.color);
    p.color = Number.isInteger(c) && c >= 0 && c < COLORS.length ? c : 0;
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * Math.PI * 2, r = 20 + Math.random() * 90;
      const x = SPAWN.x + Math.cos(a) * r, y = SPAWN.y + Math.sin(a) * r;
      if (!blocked(x, y)) { p.x = x; p.y = y; break; }
    }
    p.joined = true;
    p.lastMoveAt = now;
    const others = [...this.players.values()].filter((o) => o.joined && o.id !== p.id).map((o) => this.pub(o));
    p.conn.send({
      t: 'welcome', id: p.id, you: this.pub(p), players: others,
      coins: [...this.coins.values()], guestbook: this.guestbook.slice(-40), leaderboard: this.leaderboard,
    });
    this.broadcast({ t: 'join', p: this.pub(p) }, p.id);
    this.broadcast({ t: 'sys', text: `${p.name} joined the lobby` }, p.id);
  }

  move(p, msg, now) {
    const x = Number(msg.x), y = Number(msg.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const dt = Math.min(1, Math.max(0, (now - p.lastMoveAt) / 1000));
    p.lastMoveAt = now;
    p.budget = Math.min(160, p.budget + SPEED * 1.5 * dt);
    const dist = Math.hypot(x - p.x, y - p.y);
    if (dist > p.budget || blocked(x, y, PLAYER_R - 3)) {
      p.conn.send({ t: 'correct', x: Math.round(p.x), y: Math.round(p.y) });
      return;
    }
    p.budget -= dist;
    p.x = x; p.y = y;
    const d = Number(msg.d);
    if (Number.isFinite(d)) p.d = d;
    p.dirty = true;
  }

  chat(p, msg, now) {
    if (now - p.lastChat < 700) return p.conn.send({ t: 'err', text: 'Slow down a little 🙂' });
    const text = this.filterText(cleanText(msg.text, 140));
    if (!text) return;
    p.lastChat = now;
    this.broadcast({ t: 'chat', id: p.id, text });
  }

  emote(p, msg, now) {
    if (now - p.lastEmote < 350) return;
    const e = Number(msg.e);
    if (!Number.isInteger(e) || e < 0 || e >= EMOTES.length) return;
    p.lastEmote = now;
    this.broadcast({ t: 'emote', id: p.id, e });
  }

  grab(p, msg) {
    const c = this.coins.get(msg.id);
    if (!c) return;
    if (Math.hypot(c.x - p.x, c.y - p.y) > PLAYER_R + COIN_R + 40) return;
    this.coins.delete(c.id);
    p.score += c.v;
    this.broadcast({ t: 'coin-', id: c.id, by: p.id, v: c.v, score: p.score });
    this.updateLeaderboard(p);
  }

  updateLeaderboard(p) {
    const key = p.name.toLowerCase();
    const lb = this.leaderboard;
    const i = lb.findIndex((e) => e.name.toLowerCase() === key);
    if (i >= 0) {
      if (lb[i].score >= p.score) return;
      lb.splice(i, 1);
    }
    lb.push({ name: p.name, color: p.color, score: p.score, at: this.now() });
    lb.sort((a, b) => b.score - a.score || a.at - b.at);
    const inTop = lb.slice(0, 10).some((e) => e.name.toLowerCase() === key);
    this.leaderboard = lb.slice(0, 10);
    if (inTop) {
      this.lbDirty = true;
      this.broadcast({ t: 'lb', leaderboard: this.leaderboard });
    }
  }

  sign(p, msg, now) {
    if (now - p.lastSign < 60_000) return p.conn.send({ t: 'err', text: 'You can sign again in a minute' });
    const text = this.filterText(cleanText(msg.text, 80));
    if (text.length < 2) return;
    p.lastSign = now;
    const entry = { id: 'g' + now.toString(36) + Math.random().toString(36).slice(2, 5), name: p.name, color: p.color, text, at: now };
    this.guestbook.push(entry);
    if (this.guestbook.length > 60) this.guestbook = this.guestbook.slice(-60);
    this.storage.put('guestbook', this.guestbook);
    this.broadcast({ t: 'sign', entry });
    this.broadcast({ t: 'sys', text: `${p.name} signed the guestbook ✍️` });
  }

  removeGuestbookEntry(id) {
    const before = this.guestbook.length;
    this.guestbook = this.guestbook.filter((e) => e.id !== id);
    if (this.guestbook.length === before) return false;
    this.storage.put('guestbook', this.guestbook);
    this.broadcast({ t: 'unsign', id });
    return true;
  }

  // Call every ~100 ms while anyone is connected.
  tick() {
    const now = this.now();
    const moved = [];
    for (const p of this.players.values()) {
      if (p.joined && p.dirty) {
        moved.push([p.id, Math.round(p.x), Math.round(p.y), +p.d.toFixed(2)]);
        p.dirty = false;
      }
    }
    if (moved.length) this.broadcast({ t: 's', p: moved });

    if (this.online() > 0 && this.coins.size < MAX_COINS && now - this.lastCoinAt > 2200) {
      this.lastCoinAt = now;
      const [x, y] = randomWalkable(Math.random, 26);
      const golden = Math.random() < 0.08;
      const c = { id: 'c' + (++this.coinSeq).toString(36), x: Math.round(x), y: Math.round(y), v: golden ? 5 : 1 };
      this.coins.set(c.id, c);
      this.broadcast({ t: 'coin+', c });
    }

    if (this.lbDirty && now - this.lbSavedAt > 5000) {
      this.lbDirty = false;
      this.lbSavedAt = now;
      this.storage.put('leaderboard', this.leaderboard);
    }
  }
}

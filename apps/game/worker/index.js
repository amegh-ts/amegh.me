// Cloudflare Worker + Durable Object for the amegh.me live lobby.
// One Durable Object instance ("main") holds the whole room in memory,
// so every visitor connects to the same place.
//
// Routes:
//   GET    /lobby/ws              WebSocket upgrade (the game)
//   GET    /lobby/stats           { online } for a "N people in the lobby" badge
//   DELETE /lobby/guestbook/:id   remove a guestbook note (Authorization: Bearer ADMIN_TOKEN)

import { RoomCore } from '../src/lobby/room-core.js';

const MAX_MSG_BYTES = 1024;

function allowedOrigin(req, env) {
  const origin = req.headers.get('Origin');
  // The page itself is served by this Worker, so same-origin requests are always allowed.
  if (origin && URL.canParse(origin) && new URL(req.url).host === new URL(origin).host) return origin;
  const list = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!list.length || !origin) return origin || '*';
  return list.includes(origin) ? origin : null;
}

function cors(origin) {
  return {
    'Access-Control-Allow-Origin': origin || 'null',
    'Access-Control-Allow-Methods': 'GET, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    Vary: 'Origin',
  };
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/lobby/')) return new Response('Not found', { status: 404 });
    const origin = allowedOrigin(req, env);
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors(origin) });
    if (!origin) return new Response('Forbidden origin', { status: 403 });

    const stub = env.LOBBY.get(env.LOBBY.idFromName('main'));
    const res = await stub.fetch(req);
    if (res.status === 101) return res;
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(cors(origin))) out.headers.set(k, v);
    return out;
  },
};

export class Lobby {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.core = new RoomCore({
      get: (k) => ctx.storage.get(k),
      put: (k, v) => ctx.storage.put(k, v),
    });
    this.timer = null;
    ctx.blockConcurrencyWhile(() => this.core.load());
  }

  ensureTimer() {
    if (this.timer) return;
    this.timer = setInterval(() => {
      this.core.tick();
      if (this.core.players.size === 0) { clearInterval(this.timer); this.timer = null; }
    }, 100);
  }

  async fetch(req) {
    const url = new URL(req.url);

    if (url.pathname === '/lobby/stats') {
      return Response.json({ online: this.core.online() }, { headers: { 'Cache-Control': 'no-store' } });
    }

    const del = url.pathname.match(/^\/lobby\/guestbook\/([\w-]+)$/);
    if (del && req.method === 'DELETE') {
      const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
      if (!this.env.ADMIN_TOKEN || token !== this.env.ADMIN_TOKEN) return new Response('Unauthorized', { status: 401 });
      return Response.json({ removed: this.core.removeGuestbookEntry(del[1]) });
    }

    if (url.pathname !== '/lobby/ws') return new Response('Not found', { status: 404 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected WebSocket', { status: 426 });
    if (this.core.players.size >= Number(this.env.MAX_PLAYERS || 80)) return new Response('Lobby is full', { status: 503 });

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();

    const conn = {
      send: (m) => { try { server.send(JSON.stringify(m)); } catch {} },
      close: () => { try { server.close(1008, 'Too many messages'); } catch {} },
    };
    const id = this.core.connect(conn);
    let gone = false;
    const bye = () => { if (gone) return; gone = true; this.core.disconnect(id); };

    server.addEventListener('message', (e) => {
      if (typeof e.data !== 'string' || e.data.length > MAX_MSG_BYTES) return;
      let msg;
      try { msg = JSON.parse(e.data); } catch { return; }
      this.core.handle(id, msg);
    });
    server.addEventListener('close', bye);
    server.addEventListener('error', bye);

    this.ensureTimer();
    return new Response(null, { status: 101, webSocket: client });
  }
}

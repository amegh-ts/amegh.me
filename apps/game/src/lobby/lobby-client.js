// lobby-client.js
// Framework-agnostic client for the amegh.me live lobby.
//   const game = mountLobby(element, { wsUrl: 'wss://lobby.amegh.me/lobby/ws' });
//   game.destroy();
// With no wsUrl (or demo: true) it runs a local room with simulated visitors.

import {
  WORLD, SPAWN, PLAYER_R, COIN_R, SPEED, COLORS, EMOTES, ZONES, LAKE, PLAZA_R, PATHS, TREES,
  moveWithCollision, randomWalkable, zoneAt, RoomCore,
} from './room-core.js';

const DEFAULT_INFO = {
  oppam: {
    tag: 'Work · Dec 2025 – now', role: 'Software Developer',
    text: 'Online booking and payments for counselling sessions. Built two payment gateways, a wallet, country-based pricing and the admin tools.',
    chips: ['Payments', 'Wallet', 'Admin'], href: '/work/oppam',
  },
  'club-travalet': {
    tag: 'Work · Jun 2024 – Dec 2025', role: 'Web → Software Developer',
    text: 'Travel portal for packages, memberships and holidays. Built the Next.js frontend and improved its Google visibility.',
    chips: ['Next.js', 'SEO'], href: '/work/club-travalet',
  },
  'finance-app': {
    tag: 'Personal project', role: 'Web · PWA · Android',
    text: 'Expense tracker that fills itself in from bank SMS, with an n8n workflow and a review inbox for anything it can’t match.',
    chips: ['SMS parsing', 'n8n', 'PWA'], href: '/work/finance-app',
  },
  unitide: {
    tag: 'Personal project', role: 'Live demo available',
    text: 'Team workspace for projects, tasks and chat with roles, a calendar and timesheet reports.',
    chips: ['Next.js 16', 'MongoDB'], href: '/work/unitide',
  },
};

const DEFAULT_ABOUT = {
  name: 'Amegh T S',
  line: 'I build products end-to-end, from database to interface.',
  place: 'Kozhikode, Kerala',
  email: 'hey@amegh.me',
  links: [
    ['LinkedIn', 'https://www.linkedin.com/in/amegh-ts/'],
    ['GitHub', 'https://github.com/amegh-ts'],
  ],
};

const BOT_NAMES = ['Anjali', 'Rahul', 'nikhil.dev', 'Sara', 'Kiran', 'Meera', 'Arjun', 'Fathima', 'Liam', 'Yuki', 'Devika', 'Omar'];
const BOT_LINES = [
  'hey everyone 👋', 'this portfolio is wild', 'how did you build this??', 'the SMS expense tracker is clever',
  'anyone seen a golden coin?', 'chai kada is a nice touch ☕', 'UniTide looks clean', 'racing you to the coins 🏃',
  'is this running on durable objects?', 'love the backwaters', 'hi from Bangalore', 'ok I’m signing the guestbook',
  'Kerala vibes 🌴', 'who’s top of the scoreboard?',
];
const BOT_SIGNS = ['Coolest portfolio I’ve seen this year!', 'Came for the CV, stayed for the coins', 'Greetings from Kochi 🌴', 'Hire this guy 🔥'];

// ---------------------------------------------------------------------------
// Transports
// ---------------------------------------------------------------------------
function wsTransport(url) {
  let ws, h, stopped = false, retry = 0, timer;
  const open = () => {
    ws = new WebSocket(url);
    ws.onopen = () => { retry = 0; h.open(); };
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } h.message(m); };
    ws.onclose = () => {
      h.close();
      if (!stopped) timer = setTimeout(open, Math.min(8000, 600 * 2 ** retry++));
    };
    ws.onerror = () => { try { ws.close(); } catch {} };
  };
  return {
    start(handlers) { h = handlers; open(); },
    send(m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); },
    stop() { stopped = true; clearTimeout(timer); try { ws && ws.close(); } catch {} },
  };
}

function localStore() {
  const k = (key) => 'amegh-lobby-demo:' + key;
  return {
    get: async (key) => { try { return JSON.parse(localStorage.getItem(k(key))); } catch { return null; } },
    put: async (key, v) => { try { localStorage.setItem(k(key), JSON.stringify(v)); } catch {} },
  };
}

function demoTransport() {
  const core = new RoomCore(localStore());
  let h, myId, stopped = false;
  const timers = [];
  const bots = new Map();
  const nameQueue = [...BOT_NAMES].sort(() => Math.random() - 0.5);
  const later = (fn, ms) => { const t = setTimeout(() => { if (!stopped) fn(); }, ms); timers.push(t); };

  const addBot = () => {
    const name = nameQueue.shift();
    if (!name) return;
    const id = core.connect({ send() {}, close() {} });
    core.handle(id, { t: 'hello', name, color: Math.floor(Math.random() * COLORS.length) });
    const p = core.players.get(id);
    bots.set(id, {
      id, name, x: p.x, y: p.y, tx: p.x, ty: p.y, wait: 1 + Math.random() * 2, stuck: 0,
      speed: SPEED * (0.55 + Math.random() * 0.3),
      nextChat: 4 + Math.random() * 14, nextEmote: 3 + Math.random() * 10,
    });
  };
  const removeBot = (id) => {
    const b = bots.get(id);
    if (!b) return;
    bots.delete(id);
    core.disconnect(id);
    nameQueue.push(b.name);
  };

  const pickTarget = (b) => {
    const r = Math.random();
    let best = null, bd = 650;
    for (const c of core.coins.values()) {
      const d = Math.hypot(c.x - b.x, c.y - b.y);
      if (d < bd) { bd = d; best = c; }
    }
    if (best && r < 0.55) { b.tx = best.x; b.ty = best.y; return; }
    if (r < 0.85) {
      const z = ZONES[Math.floor(Math.random() * ZONES.length)];
      b.tx = z.door[0] + (Math.random() - 0.5) * 60; b.ty = z.door[1] + 10 + Math.random() * 30; return;
    }
    [b.tx, b.ty] = randomWalkable();
  };

  const step = () => {
    const dt = 0.1;
    for (const b of bots.values()) {
      if (b.wait > 0) { b.wait -= dt; }
      else {
        const dx = b.tx - b.x, dy = b.ty - b.y, dist = Math.hypot(dx, dy);
        if (dist < 8) { b.wait = Math.random() < 0.4 ? 1 + Math.random() * 4 : 0; pickTarget(b); }
        else {
          const s = Math.min(dist, b.speed * dt);
          const [nx, ny] = moveWithCollision(b.x, b.y, (dx / dist) * s, (dy / dist) * s);
          if (Math.hypot(nx - b.x, ny - b.y) < 0.5) {
            b.stuck += dt;
            if (b.stuck > 0.6) { b.stuck = 0; [b.tx, b.ty] = randomWalkable(); }
          } else b.stuck = 0;
          b.x = nx; b.y = ny;
          core.handle(b.id, { t: 'm', x: b.x, y: b.y, d: Math.atan2(dy, dx) });
        }
      }
      for (const c of core.coins.values()) {
        if (Math.hypot(c.x - b.x, c.y - b.y) < PLAYER_R + COIN_R + 4) core.handle(b.id, { t: 'grab', id: c.id });
      }
      b.nextChat -= dt; b.nextEmote -= dt;
      if (b.nextChat <= 0) {
        b.nextChat = 14 + Math.random() * 26;
        const z = zoneAt(b.x, b.y);
        if (z && z.kind === 'guestbook' && Math.random() < 0.5) {
          core.handle(b.id, { t: 'sign', text: BOT_SIGNS[Math.floor(Math.random() * BOT_SIGNS.length)] });
        } else core.handle(b.id, { t: 'chat', text: BOT_LINES[Math.floor(Math.random() * BOT_LINES.length)] });
      }
      if (b.nextEmote <= 0) { b.nextEmote = 8 + Math.random() * 18; core.handle(b.id, { t: 'emote', e: Math.floor(Math.random() * EMOTES.length) }); }
    }
  };

  const churn = () => {
    if (Math.random() < 0.5 && bots.size > 3) removeBot([...bots.keys()][Math.floor(Math.random() * bots.size)]);
    else if (bots.size < 8) addBot();
    later(churn, 12000 + Math.random() * 20000);
  };

  return {
    start(handlers) {
      h = handlers;
      core.load().then(() => {
        if (stopped) return;
        if (!core.guestbook.length) {
          const t = Date.now();
          core.guestbook = [
            { id: 'g1', name: 'Meera', color: 4, text: 'Didn’t expect to play a game on a portfolio today 😄', at: t - 86400e3 },
            { id: 'g2', name: 'Rahul', color: 2, text: 'The chai kada got me. Great work!', at: t - 3600e3 },
          ];
        }
        myId = core.connect({ send: (m) => queueMicrotask(() => !stopped && h.message(structuredClone(m))), close() {} });
        for (let i = 0; i < 4; i++) addBot();
        timers.push(setInterval(() => core.tick(), 100));
        timers.push(setInterval(step, 100));
        later(churn, 9000);
        h.open();
      });
    },
    send(m) { if (myId) queueMicrotask(() => core.handle(myId, m)); },
    stop() { stopped = true; timers.forEach((t) => { clearTimeout(t); clearInterval(t); }); },
  };
}

// ---------------------------------------------------------------------------
// Styles + markup
// ---------------------------------------------------------------------------
const CSS = `
.lb-root{position:relative;overflow:hidden;background:#0b0b0b;color:#f5f5f5;font:14px/1.45 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Inter,Roboto,sans-serif;user-select:none;-webkit-user-select:none;touch-action:none}
.lb-root *{box-sizing:border-box}
.lb-canvas{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:crosshair}
.lb-glass{background:rgba(10,10,10,.72);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.12);border-radius:14px;box-shadow:0 8px 30px rgba(0,0,0,.35)}
.lb-top{position:absolute;left:14px;top:14px;display:flex;gap:8px;align-items:center;z-index:3}
.lb-pill{display:flex;align-items:center;gap:8px;padding:8px 12px;font-size:13px;white-space:nowrap}
.lb-pill a{color:inherit;text-decoration:none}
.lb-pill b{font-weight:650;letter-spacing:-.01em}
.lb-muted{color:rgba(255,255,255,.55)}
.lb-live{width:8px;height:8px;border-radius:50%;background:#22c55e;box-shadow:0 0 0 0 rgba(34,197,94,.7);animation:lb-pulse 2s infinite}
.lb-live.off{background:#ef4444;animation:none}
@keyframes lb-pulse{0%{box-shadow:0 0 0 0 rgba(34,197,94,.6)}70%{box-shadow:0 0 0 8px rgba(34,197,94,0)}100%{box-shadow:0 0 0 0 rgba(34,197,94,0)}}
.lb-right{position:absolute;right:14px;top:14px;display:flex;flex-direction:column;gap:8px;align-items:flex-end;z-index:3}
.lb-mini{width:190px;height:119px;padding:0;overflow:hidden;cursor:pointer}
.lb-mini canvas{width:100%;height:100%;display:block}
.lb-btn{appearance:none;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:#fff;border-radius:10px;padding:8px 12px;font:inherit;font-size:13px;cursor:pointer;transition:background .15s,border-color .15s,transform .1s}
.lb-btn:hover{background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.25)}
.lb-btn:active{transform:scale(.97)}
.lb-btn.primary{background:#fff;color:#0a0a0a;border-color:#fff;font-weight:600}
.lb-btn.primary:hover{background:#e5e5e5}
.lb-chat{position:absolute;left:14px;bottom:14px;width:min(360px,calc(100% - 28px));z-index:3;display:flex;flex-direction:column;gap:8px;pointer-events:none}
.lb-log{display:flex;flex-direction:column;gap:3px;max-height:180px;overflow:hidden;justify-content:flex-end;text-shadow:0 1px 3px rgba(0,0,0,.9)}
.lb-log div{padding:2px 0;font-size:13px;animation:lb-in .2s ease;transition:opacity 1s}
.lb-log div.old{opacity:.35}
.lb-log .sys{color:rgba(255,255,255,.6);font-style:italic}
@keyframes lb-in{from{opacity:0;transform:translateY(4px)}}
.lb-chatform{display:flex;gap:6px;pointer-events:auto}
.lb-chatform input{flex:1;min-width:0;background:rgba(10,10,10,.72);backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.14);color:#fff;border-radius:10px;padding:9px 12px;font:inherit;font-size:13px;outline:none}
.lb-chatform input:focus{border-color:rgba(255,255,255,.45)}
.lb-emotes{position:absolute;right:14px;bottom:14px;display:flex;gap:4px;padding:6px;z-index:3}
.lb-emotes button{width:38px;height:38px;border:0;border-radius:10px;background:transparent;font-size:19px;cursor:pointer;position:relative;transition:background .12s,transform .1s}
.lb-emotes button:hover{background:rgba(255,255,255,.12)}
.lb-emotes button:active{transform:scale(.9)}
.lb-emotes button span{position:absolute;right:3px;bottom:1px;font-size:9px;color:rgba(255,255,255,.45);font-family:ui-monospace,monospace}
.lb-prompt{position:absolute;left:50%;bottom:80px;transform:translateX(-50%);z-index:3;padding:9px 14px;display:flex;gap:10px;align-items:center;cursor:pointer;animation:lb-in .2s}
.lb-key{display:inline-grid;place-items:center;min-width:24px;height:24px;padding:0 6px;border-radius:6px;background:#fff;color:#000;font:600 12px ui-monospace,monospace}
.lb-overlay{position:absolute;inset:0;z-index:5;display:grid;place-items:center;padding:16px;background:rgba(0,0,0,.45)}
.lb-card{width:min(440px,100%);max-height:calc(100% - 20px);overflow:auto;padding:22px;animation:lb-pop .22s cubic-bezier(.2,.9,.3,1.2)}
@keyframes lb-pop{from{opacity:0;transform:scale(.94) translateY(8px)}}
.lb-card h2{margin:0 0 4px;font-size:22px;letter-spacing:-.02em}
.lb-card p{margin:0 0 14px;color:rgba(255,255,255,.72)}
.lb-tag{display:inline-block;font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:rgba(255,255,255,.55);margin-bottom:8px}
.lb-accent{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:8px;vertical-align:middle}
.lb-chips{display:flex;gap:6px;flex-wrap:wrap;margin:-4px 0 16px}
.lb-chips span{font-size:12px;padding:3px 9px;border-radius:999px;border:1px solid rgba(255,255,255,.16);color:rgba(255,255,255,.8)}
.lb-actions{display:flex;gap:8px;flex-wrap:wrap}
.lb-actions a{text-decoration:none}
.lb-field{width:100%;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.16);color:#fff;border-radius:10px;padding:11px 12px;font:inherit;outline:none;margin-bottom:14px}
.lb-field:focus{border-color:rgba(255,255,255,.5)}
.lb-swatches{display:flex;gap:8px;margin-bottom:18px;flex-wrap:wrap}
.lb-swatches button{width:30px;height:30px;border-radius:50%;border:2px solid transparent;cursor:pointer;outline:2px solid transparent;transition:transform .12s}
.lb-swatches button[aria-pressed=true]{outline-color:#fff;outline-offset:2px;transform:scale(1.08)}
.lb-label{font-size:12px;color:rgba(255,255,255,.55);margin-bottom:6px;display:block}
.lb-help{display:grid;grid-template-columns:auto 1fr;gap:6px 10px;font-size:12px;color:rgba(255,255,255,.6);margin-top:16px;padding-top:14px;border-top:1px solid rgba(255,255,255,.1)}
.lb-badge{display:inline-flex;gap:6px;align-items:center;font-size:12px;padding:4px 10px;border-radius:999px;background:rgba(234,179,8,.15);color:#fde68a;margin-bottom:12px}
.lb-list{display:flex;flex-direction:column;gap:8px;max-height:280px;overflow:auto;margin-bottom:14px}
.lb-entry{padding:10px 12px;border-radius:10px;background:rgba(255,255,255,.05);font-size:13px}
.lb-entry b{display:block;font-size:12px;margin-bottom:2px}
.lb-row{display:flex;justify-content:space-between;padding:7px 10px;border-radius:8px;font-size:13px}
.lb-row:nth-child(odd){background:rgba(255,255,255,.04)}
.lb-row.me{background:rgba(255,255,255,.14)}
.lb-toast{position:absolute;left:50%;top:70px;transform:translateX(-50%);z-index:6;padding:8px 14px;font-size:13px;pointer-events:none;transition:opacity .3s}
.lb-hidden{display:none!important}
.lb-x{float:right;margin:-6px -6px 0 0;width:32px;height:32px;border-radius:8px;border:0;background:transparent;color:#fff;font-size:20px;cursor:pointer}
.lb-x:hover{background:rgba(255,255,255,.1)}
@media (max-width:640px){
 .lb-mini{width:130px;height:81px}
 .lb-emotes{bottom:62px;right:10px;flex-direction:column;padding:4px}
 .lb-emotes button{width:34px;height:34px;font-size:17px}
 .lb-emotes button span{display:none}
 .lb-chat{left:10px;bottom:10px;width:calc(100% - 20px)}
 .lb-log{max-height:110px}
 .lb-prompt{bottom:118px}
 .lb-sub,.lb-hide-sm{display:none}
 .lb-top{left:10px;top:10px}.lb-right{right:10px;top:10px}
}`;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const timeAgo = (t) => {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + 'm ago';
  if (s < 86400) return Math.floor(s / 3600) + 'h ago';
  return Math.floor(s / 86400) + 'd ago';
};

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

function rr(g, x, y, w, h, r) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r);
  else g.rect(x, y, w, h);
}

// ---------------------------------------------------------------------------
// Static world painting (done once to offscreen canvases)
// ---------------------------------------------------------------------------
function mulberry(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function paintWorld() {
  const bottom = document.createElement('canvas');
  const top = document.createElement('canvas');
  bottom.width = top.width = WORLD.w;
  bottom.height = top.height = WORLD.h;
  const g = bottom.getContext('2d');
  const gt = top.getContext('2d');
  const rng = mulberry(7);

  // grass
  const grad = g.createRadialGradient(SPAWN.x, SPAWN.y, 100, SPAWN.x, SPAWN.y, 1500);
  grad.addColorStop(0, '#6fae4e'); grad.addColorStop(1, '#4f8a3a');
  g.fillStyle = grad; g.fillRect(0, 0, WORLD.w, WORLD.h);
  for (let i = 0; i < 5200; i++) {
    const x = rng() * WORLD.w, y = rng() * WORLD.h;
    g.strokeStyle = rng() < 0.5 ? 'rgba(40,90,30,.35)' : 'rgba(160,210,110,.28)';
    g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rng() - 0.5) * 3, y - 4 - rng() * 4); g.stroke();
  }
  const flowers = ['#fde047', '#f472b6', '#fff', '#fb923c'];
  for (let i = 0; i < 340; i++) {
    g.fillStyle = flowers[Math.floor(rng() * 4)];
    g.beginPath(); g.arc(rng() * WORLD.w, rng() * WORLD.h, 2 + rng() * 1.5, 0, 7); g.fill();
  }

  // lake shore + water base
  g.fillStyle = '#e3cf9c';
  rr(g, LAKE.x - 22, LAKE.y - 18, LAKE.w + 44, LAKE.h + 36, 120); g.fill();
  const wg = g.createLinearGradient(0, LAKE.y, 0, LAKE.y + LAKE.h);
  wg.addColorStop(0, '#2b8a9a'); wg.addColorStop(1, '#1d6475');
  g.fillStyle = wg; rr(g, LAKE.x, LAKE.y, LAKE.w, LAKE.h, 110); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 3;
  rr(g, LAKE.x + 6, LAKE.y + 6, LAKE.w - 12, LAKE.h - 12, 104); g.stroke();

  // roads
  const road = (w, c) => {
    g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round';
    for (const [x1, y1, x2, y2] of PATHS) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
  };
  road(70, '#c9ad76'); road(60, '#e4cf9f');
  for (let i = 0; i < 900; i++) {
    const s = PATHS[Math.floor(rng() * PATHS.length)], t = rng();
    const x = s[0] + (s[2] - s[0]) * t + (rng() - 0.5) * 50, y = s[1] + (s[3] - s[1]) * t + (rng() - 0.5) * 50;
    g.fillStyle = 'rgba(150,120,70,.18)'; g.fillRect(x, y, 2, 2);
  }

  // plaza
  g.fillStyle = '#c9ad76'; g.beginPath(); g.arc(SPAWN.x, SPAWN.y, PLAZA_R + 6, 0, 7); g.fill();
  g.fillStyle = '#eadbb5'; g.beginPath(); g.arc(SPAWN.x, SPAWN.y, PLAZA_R, 0, 7); g.fill();
  for (let r = 30; r < PLAZA_R; r += 30) {
    g.strokeStyle = 'rgba(160,130,80,.35)'; g.lineWidth = 2; g.beginPath(); g.arc(SPAWN.x, SPAWN.y, r, 0, 7); g.stroke();
  }
  for (let a = 0; a < 16; a++) {
    const an = (a / 16) * Math.PI * 2;
    g.beginPath(); g.moveTo(SPAWN.x + Math.cos(an) * 30, SPAWN.y + Math.sin(an) * 30);
    g.lineTo(SPAWN.x + Math.cos(an) * PLAZA_R, SPAWN.y + Math.sin(an) * PLAZA_R); g.stroke();
  }
  // nilavilakku-style lamp at centre
  g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(SPAWN.x + 4, SPAWN.y + 8, 22, 9, 0, 0, 7); g.fill();
  g.fillStyle = '#b8862b'; g.beginPath(); g.ellipse(SPAWN.x, SPAWN.y + 2, 20, 8, 0, 0, 7); g.fill();
  g.fillStyle = '#d4a23a'; g.fillRect(SPAWN.x - 3, SPAWN.y - 34, 6, 36);
  g.beginPath(); g.ellipse(SPAWN.x, SPAWN.y - 34, 14, 5, 0, 0, 7); g.fill();

  // buildings
  for (const z of ZONES) {
    if (z.kind === 'project') drawBuilding(g, z);
    else if (z.kind === 'guestbook') drawWall(g, z);
    else if (z.kind === 'about') drawStall(g, z);
    else if (z.kind === 'leaderboard') drawBoard(g, z);
  }

  // palms: trunk below, fronds above players
  for (const t of TREES) {
    const cx = t.x + t.lean, cy = t.y - t.h;
    g.fillStyle = 'rgba(0,0,0,.16)'; g.beginPath(); g.ellipse(t.x + 22, t.y + 2, 34, 11, 0, 0, 7); g.fill();
    g.strokeStyle = '#7a5530'; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath(); g.moveTo(t.x, t.y); g.quadraticCurveTo(t.x + t.lean * 0.2, t.y - t.h * 0.5, cx, cy); g.stroke();
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 2;
    for (let k = 1; k < 6; k++) {
      const q = k / 6, px = t.x + (cx - t.x) * q, py = t.y + (cy - t.y) * q;
      g.beginPath(); g.moveTo(px - 4, py); g.lineTo(px + 4, py - 1); g.stroke();
    }
    const n = 8;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + t.seed * 3;
      const len = 40 + ((k * 7 + t.seed * 10) % 12);
      const ex = cx + Math.cos(a) * len, ey = cy + Math.sin(a) * len * 0.62 + 10;
      gt.strokeStyle = k % 2 ? '#2f7d32' : '#3c9440'; gt.lineWidth = 9; gt.lineCap = 'round';
      gt.beginPath(); gt.moveTo(cx, cy); gt.quadraticCurveTo(cx + Math.cos(a) * len * 0.5, cy + Math.sin(a) * len * 0.3 - 12, ex, ey); gt.stroke();
      gt.strokeStyle = 'rgba(255,255,255,.12)'; gt.lineWidth = 2;
      gt.beginPath(); gt.moveTo(cx, cy); gt.quadraticCurveTo(cx + Math.cos(a) * len * 0.5, cy + Math.sin(a) * len * 0.3 - 12, ex, ey); gt.stroke();
    }
    gt.fillStyle = '#6b4a1f';
    for (let k = 0; k < 3; k++) { gt.beginPath(); gt.arc(cx - 5 + k * 5, cy + 5, 4.2, 0, 7); gt.fill(); }
  }

  // hedge border
  g.strokeStyle = '#2f5f24'; g.lineWidth = 22; g.strokeRect(0, 0, WORLD.w, WORLD.h);
  g.strokeStyle = '#3e7a2f'; g.lineWidth = 8; g.strokeRect(14, 14, WORLD.w - 28, WORLD.h - 28);
  return { bottom, top };
}

function drawBuilding(g, z) {
  const { x, y, w, h, accent, label } = z;
  const roofH = h * 0.56;
  g.fillStyle = 'rgba(0,0,0,.22)'; rr(g, x + 10, y + roofH, w + 8, h - roofH + 16, 12); g.fill();
  // walls
  g.fillStyle = '#f2e6cc'; rr(g, x, y + roofH - 12, w, h - roofH + 12, 6); g.fill();
  g.fillStyle = '#d8c59b'; g.fillRect(x, y + h - 14, w, 14);
  g.fillStyle = accent; g.fillRect(x, y + roofH - 4, w, 5);
  // windows
  for (const wx of [x + 30, x + w - 80]) {
    g.fillStyle = '#5b3b1d'; rr(g, wx, y + roofH + 16, 50, 34, 4); g.fill();
    g.fillStyle = '#ffe9a8'; rr(g, wx + 4, y + roofH + 20, 42, 26, 3); g.fill();
    g.strokeStyle = '#5b3b1d'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(wx + 25, y + roofH + 20); g.lineTo(wx + 25, y + roofH + 46); g.stroke();
  }
  // door
  const dw = 46, dh = 56;
  g.fillStyle = '#6b3f1f'; rr(g, x + w / 2 - dw / 2, y + h - dh, dw, dh, [22, 22, 0, 0]); g.fill();
  g.fillStyle = accent; g.beginPath(); g.arc(x + w / 2 + 12, y + h - 26, 3, 0, 7); g.fill();
  // Kerala sloped roof
  g.fillStyle = '#9c3b22';
  g.beginPath(); g.moveTo(x - 18, y + roofH); g.lineTo(x + w + 18, y + roofH); g.lineTo(x + w - 34, y - 6); g.lineTo(x + 34, y - 6); g.closePath(); g.fill();
  g.save(); g.clip();
  g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = 2;
  for (let yy = y; yy < y + roofH; yy += 12) { g.beginPath(); g.moveTo(x - 20, yy); g.lineTo(x + w + 20, yy); g.stroke(); }
  g.strokeStyle = 'rgba(255,255,255,.08)';
  for (let xx = x - 20; xx < x + w + 20; xx += 16) { g.beginPath(); g.moveTo(xx, y); g.lineTo(xx, y + roofH); g.stroke(); }
  g.restore();
  g.fillStyle = '#7a2c18'; g.fillRect(x + 34, y - 10, w - 68, 8);
  // gable ends (kerala style)
  g.fillStyle = '#c8572f';
  g.beginPath(); g.moveTo(x + 34, y - 6); g.lineTo(x + 14, y - 22); g.lineTo(x + 46, y - 6); g.fill();
  g.beginPath(); g.moveTo(x + w - 34, y - 6); g.lineTo(x + w - 14, y - 22); g.lineTo(x + w - 46, y - 6); g.fill();
  // sign
  g.font = '700 20px ui-sans-serif,system-ui,sans-serif';
  const tw = g.measureText(label).width + 30;
  g.fillStyle = 'rgba(0,0,0,.25)'; rr(g, x + w / 2 - tw / 2 + 3, y + roofH * 0.36 + 3, tw, 34, 8); g.fill();
  g.fillStyle = '#111'; rr(g, x + w / 2 - tw / 2, y + roofH * 0.36, tw, 34, 8); g.fill();
  g.fillStyle = accent; g.fillRect(x + w / 2 - tw / 2 + 10, y + roofH * 0.36 + 27, tw - 20, 3);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(label, x + w / 2, y + roofH * 0.36 + 15);
}

function drawWall(g, z) {
  const { x, y, w, h } = z;
  g.fillStyle = 'rgba(0,0,0,.2)'; rr(g, x + 8, y + 12, w, h, 8); g.fill();
  g.fillStyle = '#7a5532'; rr(g, x, y, w, h, 8); g.fill();
  g.fillStyle = '#9c7045'; rr(g, x + 6, y + 6, w - 12, h - 14, 5); g.fill();
  g.fillStyle = '#5c3d20';
  for (const px of [x + 20, x + w - 28]) g.fillRect(px, y + h - 6, 8, 18);
  g.fillStyle = '#111'; rr(g, x + w / 2 - 70, y - 22, 140, 26, 7); g.fill();
  g.fillStyle = '#fff'; g.font = '700 14px ui-sans-serif,system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('✍️ GUESTBOOK', x + w / 2, y - 9);
}

function drawStall(g, z) {
  const { x, y, w, h } = z;
  g.fillStyle = 'rgba(0,0,0,.2)'; rr(g, x + 8, y + 12, w, h, 8); g.fill();
  g.fillStyle = '#8a5a2b'; rr(g, x, y + 24, w, h - 24, 4); g.fill();
  g.fillStyle = '#6b4220'; g.fillRect(x, y + 24, w, 8);
  // awning stripes
  for (let i = 0; i < 7; i++) {
    g.fillStyle = i % 2 ? '#fff7ed' : '#f97316';
    g.beginPath(); const sx = x - 8 + (i * (w + 16)) / 7;
    g.moveTo(sx, y); g.lineTo(sx + (w + 16) / 7, y); g.lineTo(sx + (w + 16) / 7, y + 26);
    g.quadraticCurveTo(sx + (w + 16) / 14, y + 34, sx, y + 26); g.fill();
  }
  g.fillStyle = '#fef3c7'; g.font = '700 13px ui-sans-serif,system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('CHAI KADA ☕', x + w / 2, y + 52);
  // glasses
  for (let i = 0; i < 4; i++) {
    g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(x + 22 + i * 26, y + 66, 10, 12);
    g.fillStyle = '#c2803a'; g.fillRect(x + 23 + i * 26, y + 70, 8, 7);
  }
}

function drawBoard(g, z) {
  const { x, y, w, h } = z;
  g.fillStyle = 'rgba(0,0,0,.2)'; rr(g, x + 8, y + 12, w, h, 8); g.fill();
  g.fillStyle = '#5c3d20'; g.fillRect(x + 14, y + 40, 8, h - 40); g.fillRect(x + w - 22, y + 40, 8, h - 40);
  g.fillStyle = '#1f2937'; rr(g, x, y, w, 58, 8); g.fill();
  g.strokeStyle = '#eab308'; g.lineWidth = 3; rr(g, x + 3, y + 3, w - 6, 52, 6); g.stroke();
  g.fillStyle = '#fde68a'; g.font = '700 13px ui-sans-serif,system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('🏆 SCORES', x + w / 2, y + 29);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
export function mountLobby(root, opts = {}) {
  const o = {
    wsUrl: null, demo: undefined, siteUrl: '', exitHref: '/', info: DEFAULT_INFO, about: DEFAULT_ABOUT, ...opts,
  };
  const demo = o.demo ?? !o.wsUrl;

  if (!document.getElementById('lb-styles')) {
    const st = document.createElement('style'); st.id = 'lb-styles'; st.textContent = CSS; document.head.appendChild(st);
  }
  root.classList.add('lb-root');
  root.innerHTML = `
    <canvas class="lb-canvas" aria-label="Live multiplayer lobby"></canvas>
    <div class="lb-top">
      <div class="lb-pill lb-glass"><a href="${esc(o.exitHref)}"><b>amegh.me</b><span class="lb-muted lb-sub"> / lobby</span></a></div>
      <div class="lb-pill lb-glass"><span class="lb-live" data-live></span><span data-online>–</span><span class="lb-muted">online</span></div>
    </div>
    <div class="lb-right">
      <div class="lb-mini lb-glass" title="Click to travel"><canvas width="380" height="238"></canvas></div>
      <div style="display:flex;gap:6px">
        <button class="lb-btn lb-glass" data-act="scores">🪙 <b data-score>0</b></button>
        <a class="lb-btn lb-glass lb-hide-sm" href="${esc(o.exitHref)}" style="text-decoration:none">Exit</a>
      </div>
    </div>
    <div class="lb-chat lb-hidden">
      <div class="lb-log" aria-live="polite"></div>
      <form class="lb-chatform"><input maxlength="140" placeholder="Press Enter to chat" enterkeyhint="send" autocomplete="off"></form>
    </div>
    <div class="lb-emotes lb-glass lb-hidden">${EMOTES.map((e, i) => `<button data-emote="${i}" title="Emote ${i + 1}">${e}<span>${i + 1}</span></button>`).join('')}</div>
    <div class="lb-prompt lb-glass lb-hidden"></div>
    <div class="lb-overlay lb-hidden" data-panel></div>
    <div class="lb-overlay" data-join></div>
    <div class="lb-toast lb-glass" style="opacity:0"></div>`;

  const $ = (s) => root.querySelector(s);
  const canvas = $('.lb-canvas');
  const ctx = canvas.getContext('2d');
  const mini = $('.lb-mini canvas');
  const mctx = mini.getContext('2d');
  const logEl = $('.lb-log');
  const chatForm = $('.lb-chatform');
  const chatInput = chatForm.querySelector('input');
  const promptEl = $('.lb-prompt');
  const panelEl = $('[data-panel]');
  const joinEl = $('[data-join]');
  const toastEl = $('.lb-toast');

  const world = paintWorld();
  const S = {
    myId: null, me: null, players: new Map(), coins: new Map(), guestbook: [], leaderboard: [],
    keys: new Set(), target: null, nearZone: null, panel: null, fx: [], connected: false, joined: false,
    profile: null, lastSent: 0, sentX: 0, sentY: 0, cam: { x: SPAWN.x, y: SPAWN.y }, zoom: 1, w: 0, h: 0,
    pointerDown: false,
  };
  let raf = 0, last = performance.now(), destroyed = false, toastTimer = 0;

  // ---------- join screen ----------
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('amegh-lobby-profile')); } catch {}
  let pickColor = saved?.color ?? Math.floor(Math.random() * COLORS.length);
  joinEl.innerHTML = `
    <form class="lb-card lb-glass">
      ${demo ? '<div class="lb-badge">● Demo mode: other visitors are simulated</div>' : ''}
      <h2>Welcome to the lobby</h2>
      <p>Walk around Amegh’s work, meet whoever else is here right now, collect coins and leave a note in the guestbook.</p>
      <label class="lb-label" for="lb-name">Your name</label>
      <input id="lb-name" class="lb-field" maxlength="16" placeholder="e.g. Priya" value="${esc(saved?.name || '')}" autocomplete="nickname" required>
      <span class="lb-label">Pick a colour</span>
      <div class="lb-swatches">${COLORS.map((c, i) => `<button type="button" data-c="${i}" style="background:${c}" aria-label="Colour ${i + 1}" aria-pressed="${i === pickColor}"></button>`).join('')}</div>
      <div class="lb-actions"><button class="lb-btn primary" type="submit" style="flex:1;padding:11px">Enter lobby →</button><a class="lb-btn" href="${esc(o.exitHref)}">Back to site</a></div>
      <div class="lb-help">
        <span class="lb-key">WASD</span><span>Move (or click / tap where to go)</span>
        <span class="lb-key">E</span><span>Enter a building or interact</span>
        <span class="lb-key">↵</span><span>Chat</span>
        <span class="lb-key">1–6</span><span>Emotes</span>
      </div>
    </form>`;
  joinEl.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => {
    pickColor = +b.dataset.c;
    joinEl.querySelectorAll('[data-c]').forEach((x) => x.setAttribute('aria-pressed', String(+x.dataset.c === pickColor)));
  }));
  joinEl.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = joinEl.querySelector('#lb-name').value.trim() || 'Visitor';
    S.profile = { name, color: pickColor };
    try { localStorage.setItem('amegh-lobby-profile', JSON.stringify(S.profile)); } catch {}
    if (S.connected) transport.send({ t: 'hello', ...S.profile });
    else toast('Connecting…');
  });
  setTimeout(() => joinEl.querySelector('#lb-name')?.focus(), 50);

  // ---------- helpers ----------
  function toast(text, ms = 2200) {
    toastEl.textContent = text; toastEl.style.opacity = '1';
    clearTimeout(toastTimer); toastTimer = setTimeout(() => (toastEl.style.opacity = '0'), ms);
  }
  function addLog(html, sys = false) {
    const d = document.createElement('div');
    if (sys) d.className = 'sys';
    d.innerHTML = html;
    logEl.appendChild(d);
    while (logEl.children.length > 30) logEl.firstChild.remove();
    setTimeout(() => d.classList.add('old'), 12000);
  }
  function updateOnline() {
    $('[data-online]').textContent = S.joined ? S.players.size + 1 : S.players.size;
  }
  function addPlayer(p) {
    const ex = S.players.get(p.id);
    const obj = ex || { phase: Math.random() * 6, bubble: null, moving: false };
    Object.assign(obj, p, { tx: p.x, ty: p.y, rx: ex ? ex.rx : p.x, ry: ex ? ex.ry : p.y });
    S.players.set(p.id, obj);
    updateOnline();
  }
  const playerById = (id) => (id === S.myId ? S.me : S.players.get(id));
  const nameHtml = (p) => `<b style="color:${COLORS[p?.color ?? 7]}">${esc(p?.name ?? '?')}</b>`;

  // ---------- networking ----------
  const transport = demo ? demoTransport() : wsTransport(o.wsUrl);
  transport.start({
    open() {
      S.connected = true;
      root.querySelector('[data-live]').classList.remove('off');
      if (S.profile) transport.send({ t: 'hello', ...S.profile });
    },
    close() {
      S.connected = false;
      root.querySelector('[data-live]').classList.add('off');
      if (S.joined) toast('Connection lost. Reconnecting…', 4000);
    },
    message: onMessage,
  });

  function onMessage(m) {
    switch (m.t) {
      case 'welcome': {
        const rejoin = S.joined;
        S.myId = m.id;
        S.me = { ...m.you, rx: m.you.x, ry: m.you.y, phase: 0, bubble: null, moving: false };
        S.players.clear(); m.players.forEach(addPlayer);
        S.coins.clear(); m.coins.forEach((c) => S.coins.set(c.id, { ...c, born: performance.now() }));
        S.guestbook = m.guestbook; S.leaderboard = m.leaderboard;
        S.joined = true; S.sentX = S.me.x; S.sentY = S.me.y;
        S.cam.x = S.me.x; S.cam.y = S.me.y;
        joinEl.classList.add('lb-hidden');
        $('.lb-chat').classList.remove('lb-hidden');
        $('.lb-emotes').classList.remove('lb-hidden');
        $('[data-score]').textContent = S.me.score;
        updateOnline();
        if (!rejoin) {
          const n = S.players.size;
          addLog(`You joined. ${n ? `${n} other visitor${n > 1 ? 's' : ''} here, say hi!` : 'Nobody else is here yet.'}`, true);
          addLog('Tip: walk up to a building and press <b>E</b>.', true);
        }
        break;
      }
      case 'join': addPlayer(m.p); break;
      case 'leave': S.players.delete(m.id); updateOnline(); break;
      case 's':
        for (const [id, x, y, d] of m.p) {
          if (id === S.myId) continue;
          const p = S.players.get(id);
          if (p) { p.tx = x; p.ty = y; p.d = d; }
        }
        break;
      case 'correct': if (S.me) { S.me.x = m.x; S.me.y = m.y; S.target = null; } break;
      case 'chat': {
        const p = playerById(m.id);
        if (!p) break;
        p.bubble = { text: m.text, until: performance.now() + Math.min(9000, 3500 + m.text.length * 60) };
        addLog(`${nameHtml(p)} ${esc(m.text)}`);
        break;
      }
      case 'emote': {
        const p = playerById(m.id);
        if (p) S.fx.push({ kind: 'emote', id: m.id, text: EMOTES[m.e], t0: performance.now(), dur: 1700 });
        break;
      }
      case 'coin+': S.coins.set(m.c.id, { ...m.c, born: performance.now() }); break;
      case 'coin-': {
        const c = S.coins.get(m.id);
        S.coins.delete(m.id);
        const p = playerById(m.by);
        if (p) p.score = m.score;
        if (c) S.fx.push({ kind: 'pop', x: c.x, y: c.y, text: '+' + m.v, gold: m.v > 1, t0: performance.now(), dur: 900 });
        if (m.by === S.myId) {
          $('[data-score]').textContent = m.score;
          if (m.v > 1) toast('✨ Golden coin! +' + m.v);
        }
        if (S.panel === 'scores') openPanel('scores');
        break;
      }
      case 'lb': S.leaderboard = m.leaderboard; if (S.panel === 'scores') openPanel('scores'); break;
      case 'sign': S.guestbook.push(m.entry); if (S.panel === 'guestbook') openPanel('guestbook'); break;
      case 'unsign': S.guestbook = S.guestbook.filter((e) => e.id !== m.id); break;
      case 'sys': addLog(esc(m.text), true); break;
      case 'err': toast(m.text); break;
    }
  }

  // ---------- panels ----------
  function closePanel() { S.panel = null; panelEl.classList.add('lb-hidden'); panelEl.innerHTML = ''; canvas.focus?.(); }
  function openPanel(kind, zone) {
    S.panel = kind;
    S.keys.clear(); S.target = null;
    let html = '';
    if (kind === 'project') {
      const info = o.info[zone.id] || {};
      html = `<span class="lb-tag">${esc(info.tag || '')}</span>
        <h2><span class="lb-accent" style="background:${zone.accent}"></span>${esc(zone.label)}</h2>
        <p style="margin-bottom:6px;color:rgba(255,255,255,.55)">${esc(info.role || '')}</p>
        <p>${esc(info.text || '')}</p>
        <div class="lb-chips">${(info.chips || []).map((c) => `<span>${esc(c)}</span>`).join('')}</div>
        <div class="lb-actions">${info.href ? `<a class="lb-btn primary" href="${esc(o.siteUrl + info.href)}" target="_blank" rel="noopener">Read case study →</a>` : ''}<button class="lb-btn" data-close>Back to lobby</button></div>`;
    } else if (kind === 'about') {
      const a = o.about;
      html = `<span class="lb-tag">☕ Chai Kada · ${esc(a.place)}</span>
        <h2>${esc(a.name)}</h2>
        <p>${esc(a.line)}</p>
        <p>Have a product that needs building? Grab a chai and say hello.</p>
        <div class="lb-actions"><a class="lb-btn primary" href="mailto:${esc(a.email)}">${esc(a.email)}</a>
        ${a.links.map(([l, h]) => `<a class="lb-btn" href="${esc(h)}" target="_blank" rel="noopener">${esc(l)}</a>`).join('')}</div>`;
    } else if (kind === 'guestbook') {
      const list = [...S.guestbook].reverse();
      html = `<span class="lb-tag">✍️ ${list.length} notes</span><h2>Guestbook</h2>
        <form class="lb-actions" data-sign style="margin:12px 0 14px;flex-wrap:nowrap"><input class="lb-field" style="margin:0" maxlength="80" placeholder="Leave a note for Amegh…" required><button class="lb-btn primary">Sign</button></form>
        <div class="lb-list">${list.map((e) => `<div class="lb-entry"><b style="color:${COLORS[e.color] || '#fff'}">${esc(e.name)} <span class="lb-muted" style="font-weight:400">· ${timeAgo(e.at)}</span></b>${esc(e.text)}</div>`).join('') || '<p>No notes yet. Be the first!</p>'}</div>`;
    } else if (kind === 'scores') {
      const online = [S.me, ...S.players.values()].filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 8);
      html = `<span class="lb-tag">Collect coins around the map · golden ones are worth 5</span><h2>Scoreboard</h2>
        <span class="lb-label" style="margin-top:10px">All time</span>
        <div style="margin-bottom:14px">${S.leaderboard.map((e, i) => `<div class="lb-row ${S.me && e.name === S.me.name ? 'me' : ''}"><span>${i + 1}. <b style="color:${COLORS[e.color]}">${esc(e.name)}</b></span><span>🪙 ${e.score}</span></div>`).join('') || '<p>No scores yet.</p>'}</div>
        <span class="lb-label">Online now</span>
        <div>${online.map((p) => `<div class="lb-row ${p === S.me ? 'me' : ''}"><span><b style="color:${COLORS[p.color]}">${esc(p.name)}</b>${p === S.me ? ' (you)' : ''}</span><span>🪙 ${p.score}</span></div>`).join('')}</div>`;
    }
    panelEl.innerHTML = `<div class="lb-card lb-glass"><button class="lb-x" data-close aria-label="Close">×</button>${html}</div>`;
    panelEl.classList.remove('lb-hidden');
    panelEl.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closePanel));
    const f = panelEl.querySelector('[data-sign]');
    if (f) f.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = f.querySelector('input').value.trim();
      if (v) { transport.send({ t: 'sign', text: v }); f.querySelector('input').value = ''; }
    });
  }
  panelEl.addEventListener('pointerdown', (e) => { if (e.target === panelEl) closePanel(); });
  function interact() {
    const z = S.nearZone;
    if (!z) return;
    openPanel(z.kind, z);
  }

  // ---------- input ----------
  const KEYMAP = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
  const typing = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'); };
  function onKeyDown(e) {
    if (!S.joined) return;
    if (e.key === 'Escape') { if (S.panel) closePanel(); else if (typing()) chatInput.blur(); return; }
    if (typing() || S.panel) return;
    if (KEYMAP[e.code]) { S.keys.add(KEYMAP[e.code]); S.target = null; e.preventDefault(); return; }
    if (e.key === 'Enter' || e.key === 't' || e.key === 'T') { e.preventDefault(); chatInput.focus(); return; }
    if (e.key === 'e' || e.key === 'E') { interact(); return; }
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= EMOTES.length) transport.send({ t: 'emote', e: n - 1 });
  }
  function onKeyUp(e) { if (KEYMAP[e.code]) S.keys.delete(KEYMAP[e.code]); }
  function onBlur() { S.keys.clear(); S.pointerDown = false; }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = chatInput.value.trim();
    if (v) transport.send({ t: 'chat', text: v });
    chatInput.value = '';
    chatInput.blur();
  });
  chatInput.addEventListener('keydown', (e) => e.stopPropagation());
  root.querySelectorAll('[data-emote]').forEach((b) => b.addEventListener('click', () => transport.send({ t: 'emote', e: +b.dataset.emote })));
  root.querySelector('[data-act=scores]').addEventListener('click', () => S.joined && openPanel('scores'));
  promptEl.addEventListener('click', interact);

  const toWorld = (cx, cy) => {
    const r = canvas.getBoundingClientRect();
    return [(cx - r.left) / S.zoom + S.cam.x - S.w / 2 / S.zoom, (cy - r.top) / S.zoom + S.cam.y - S.h / 2 / S.zoom];
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (!S.joined) return;
    if (typing()) chatInput.blur();
    S.pointerDown = true;
    canvas.setPointerCapture?.(e.pointerId);
    const [x, y] = toWorld(e.clientX, e.clientY);
    // tapping a building/sign opens it if you're already close
    const z = S.nearZone;
    if (z && x > z.x - 20 && x < z.x + z.w + 20 && y > z.y - 30 && y < z.y + z.h + 20) { S.pointerDown = false; interact(); return; }
    S.target = { x, y };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!S.pointerDown) return;
    const [x, y] = toWorld(e.clientX, e.clientY);
    S.target = { x, y };
  });
  const up = () => { S.pointerDown = false; };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  mini.addEventListener('pointerdown', (e) => {
    if (!S.joined) return;
    const r = mini.getBoundingClientRect();
    S.target = { x: ((e.clientX - r.left) / r.width) * WORLD.w, y: ((e.clientY - r.top) / r.height) * WORLD.h };
  });

  // ---------- loop ----------
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = root.getBoundingClientRect();
    S.w = r.width; S.h = r.height;
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    S.dpr = dpr;
    S.zoom = Math.max(0.55, Math.min(1.15, Math.min(r.width / 1000, r.height / 680)));
  }
  const ro = new ResizeObserver(resize);
  ro.observe(root);
  resize();

  function update(dt, now) {
    const me = S.me;
    if (me) {
      let vx = 0, vy = 0;
      if (S.keys.has('l')) vx -= 1;
      if (S.keys.has('r')) vx += 1;
      if (S.keys.has('u')) vy -= 1;
      if (S.keys.has('d')) vy += 1;
      if (!vx && !vy && S.target) {
        const dx = S.target.x - me.x, dy = S.target.y - me.y, d = Math.hypot(dx, dy);
        if (d < 6) S.target = S.pointerDown ? S.target : null;
        else { vx = dx / d; vy = dy / d; }
      }
      const len = Math.hypot(vx, vy);
      me.moving = false;
      if (len > 0 && !S.panel) {
        vx /= len; vy /= len;
        const step = SPEED * dt;
        const [nx, ny] = moveWithCollision(me.x, me.y, vx * step, vy * step);
        if (nx !== me.x || ny !== me.y) me.moving = true;
        else if (S.target && !S.pointerDown) S.target = null;
        me.x = nx; me.y = ny;
        me.d = Math.atan2(vy, vx);
      }
      me.rx = me.x; me.ry = me.y;
      if (now - S.lastSent > 66 && (Math.abs(me.x - S.sentX) > 0.5 || Math.abs(me.y - S.sentY) > 0.5)) {
        S.lastSent = now; S.sentX = me.x; S.sentY = me.y;
        transport.send({ t: 'm', x: Math.round(me.x * 10) / 10, y: Math.round(me.y * 10) / 10, d: +me.d.toFixed(2) });
      }
      for (const c of S.coins.values()) {
        if (!c.pending && Math.hypot(c.x - me.x, c.y - me.y) < PLAYER_R + COIN_R + (c.v > 1 ? 4 : 0)) {
          c.pending = true; transport.send({ t: 'grab', id: c.id });
        }
      }
      const z = zoneAt(me.x, me.y);
      if (z !== S.nearZone) {
        S.nearZone = z;
        if (z) {
          const verb = z.kind === 'project' ? `Enter <b>${esc(z.label)}</b>` : z.kind === 'guestbook' ? 'Sign the <b>guestbook</b>' : z.kind === 'about' ? 'Have a chai with <b>Amegh</b>' : 'View the <b>scoreboard</b>';
          promptEl.innerHTML = `<span class="lb-key">E</span><span>${verb}</span>`;
          promptEl.classList.remove('lb-hidden');
        } else promptEl.classList.add('lb-hidden');
      }
      // camera
      const k = 1 - Math.exp(-dt * 8);
      S.cam.x += (me.x - S.cam.x) * k; S.cam.y += (me.y - S.cam.y) * k;
    }
    const hw = S.w / 2 / S.zoom, hh = S.h / 2 / S.zoom;
    S.cam.x = hw * 2 >= WORLD.w ? WORLD.w / 2 : Math.max(hw, Math.min(WORLD.w - hw, S.cam.x));
    S.cam.y = hh * 2 >= WORLD.h ? WORLD.h / 2 : Math.max(hh, Math.min(WORLD.h - hh, S.cam.y));

    const k = 1 - Math.exp(-dt * 12);
    for (const p of S.players.values()) {
      const dx = p.tx - p.rx, dy = p.ty - p.ry;
      if (Math.hypot(dx, dy) > 300) { p.rx = p.tx; p.ry = p.ty; }
      else { p.rx += dx * k; p.ry += dy * k; }
      p.moving = Math.hypot(dx, dy) > 1.2;
    }
    S.fx = S.fx.filter((f) => now - f.t0 < f.dur);
  }

  function drawAvatar(p, t, isMe) {
    const x = p.rx, y = p.ry;
    const col = COLORS[p.color] || '#fff';
    const bob = p.moving ? Math.abs(Math.sin(t * 12 + p.phase)) * -4 : Math.sin(t * 2 + p.phase) * 0.8;
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    ctx.beginPath(); ctx.ellipse(x, y + 13, 14 - bob * 0.5, 5, 0, 0, 7); ctx.fill();
    if (isMe) {
      ctx.strokeStyle = `rgba(255,255,255,${0.5 + Math.sin(t * 4) * 0.2})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, y + 13, 20, 8, 0, 0, 7); ctx.stroke();
    }
    const by = y - 4 + bob;
    // feet
    if (p.moving) {
      const s = Math.sin(t * 12 + p.phase) * 4;
      ctx.fillStyle = shade(col, -0.35);
      ctx.beginPath(); ctx.ellipse(x - 6 + s * 0.3, y + 10, 5, 3.5, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x + 6 - s * 0.3, y + 10, 5, 3.5, 0, 0, 7); ctx.fill();
    }
    // body
    const bg = ctx.createRadialGradient(x - 6, by - 8, 2, x, by, PLAYER_R + 2);
    bg.addColorStop(0, shade(col, 0.18)); bg.addColorStop(1, shade(col, -0.12));
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.ellipse(x, by, PLAYER_R, PLAYER_R + 1, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = shade(col, -0.4); ctx.lineWidth = 2; ctx.stroke();
    // eyes
    const ex = Math.cos(p.d ?? 1.57) * 5, ey = Math.sin(p.d ?? 1.57) * 3;
    const blink = (Math.floor(t * 0.6 + p.phase) % 7 === 0 && (t * 0.6 + p.phase) % 1 < 0.08) ? 0.15 : 1;
    if (Math.sin(p.d ?? 1.57) > -0.85) {
      for (const s of [-1, 1]) {
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.ellipse(x + s * 5.5 + ex, by - 3 + ey, 4, 5 * blink, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#111';
        ctx.beginPath(); ctx.ellipse(x + s * 5.5 + ex * 1.35, by - 2.5 + ey * 1.3, 2, 2.6 * blink, 0, 0, 7); ctx.fill();
      }
    }
  }

  function drawLabel(p, t, isMe) {
    const x = p.rx, y = p.ry - 30;
    ctx.font = '600 12px ui-sans-serif,system-ui,sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const label = p.name + (isMe ? ' (you)' : '');
    const w = ctx.measureText(label).width + 14;
    ctx.fillStyle = 'rgba(0,0,0,.55)'; rr(ctx, x - w / 2, y - 9, w, 18, 9); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(label, x, y + 0.5);
    if (p.bubble && performance.now() < p.bubble.until) {
      const left = p.bubble.until - performance.now();
      ctx.globalAlpha = Math.min(1, left / 400);
      ctx.font = '13px ui-sans-serif,system-ui,sans-serif';
      const lines = wrap(p.bubble.text, 190);
      const bw = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 20;
      const bh = lines.length * 17 + 12;
      const bx = x - bw / 2, byy = y - 16 - bh;
      ctx.fillStyle = '#fff'; rr(ctx, bx, byy, bw, bh, 10); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - 6, byy + bh - 1); ctx.lineTo(x, byy + bh + 7); ctx.lineTo(x + 6, byy + bh - 1); ctx.fill();
      ctx.fillStyle = '#111'; ctx.textAlign = 'center';
      lines.forEach((l, i) => ctx.fillText(l, x, byy + 14 + i * 17));
      ctx.globalAlpha = 1;
    }
  }

  function wrap(text, max) {
    const words = text.split(' '), lines = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > max && cur) { lines.push(cur); cur = w; } else cur = test;
    }
    if (cur) lines.push(cur);
    return lines.slice(0, 4);
  }

  function drawDynamic(t, view) {
    // water shimmer
    ctx.save();
    ctx.beginPath(); rr(ctx, LAKE.x, LAKE.y, LAKE.w, LAKE.h, 110); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const wx = LAKE.x + ((i * 137 + t * 18) % LAKE.w), wy = LAKE.y + 30 + ((i * 59) % (LAKE.h - 60));
      ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx + 12, wy - 4 + Math.sin(t * 2 + i) * 2, wx + 24, wy); ctx.stroke();
    }
    // houseboat
    const hx = LAKE.x + LAKE.w / 2 + Math.sin(t * 0.12) * (LAKE.w / 2 - 170), hy = LAKE.y + LAKE.h / 2 + Math.sin(t * 1.3) * 2;
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(hx + 6, hy + 24, 118, 14, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#5a3416';
    ctx.beginPath(); ctx.moveTo(hx - 120, hy + 2); ctx.quadraticCurveTo(hx - 130, hy - 16, hx - 136, hy - 22);
    ctx.lineTo(hx - 100, hy + 22); ctx.lineTo(hx + 100, hy + 22); ctx.lineTo(hx + 136, hy - 22); ctx.quadraticCurveTo(hx + 130, hy - 16, hx + 120, hy + 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c9a25e';
    ctx.beginPath(); ctx.moveTo(hx - 84, hy + 4); ctx.quadraticCurveTo(hx, hy - 52, hx + 84, hy + 4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(90,52,22,.5)'; ctx.lineWidth = 2;
    for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(hx + i * 22, hy + 3); ctx.lineTo(hx + i * 18, hy - 26 + Math.abs(i) * 4); ctx.stroke(); }
    ctx.restore();

    // lamp flame
    ctx.fillStyle = `rgba(255,190,60,${0.8 + Math.sin(t * 9) * 0.15})`;
    ctx.beginPath(); ctx.ellipse(SPAWN.x, SPAWN.y - 42, 4, 8 + Math.sin(t * 11) * 1.5, 0, 0, 7); ctx.fill();
    const glow = ctx.createRadialGradient(SPAWN.x, SPAWN.y - 40, 2, SPAWN.x, SPAWN.y - 40, 50);
    glow.addColorStop(0, 'rgba(255,200,90,.35)'); glow.addColorStop(1, 'rgba(255,200,90,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(SPAWN.x, SPAWN.y - 40, 50, 0, 7); ctx.fill();

    // chai steam
    const stall = ZONES.find((z) => z.id === 'chai');
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const sx = stall.x + 30 + i * 30, ph = (t * 0.8 + i * 0.33) % 1;
      ctx.globalAlpha = 1 - ph;
      ctx.beginPath(); ctx.moveTo(sx, stall.y + 60 - ph * 30); ctx.quadraticCurveTo(sx + 6 * Math.sin(t * 3 + i), stall.y + 50 - ph * 30, sx, stall.y + 40 - ph * 30); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // guestbook notes on the wall
    const wall = ZONES.find((z) => z.id === 'guestbook');
    const notes = S.guestbook.slice(-7);
    const noteCols = ['#fef08a', '#fbcfe8', '#bbf7d0', '#bae6fd', '#fed7aa'];
    notes.forEach((n, i) => {
      const nx = wall.x + 24 + i * 64, ny = wall.y + 12, rot = ((i * 37) % 9 - 4) * 0.02;
      ctx.save(); ctx.translate(nx + 26, ny + 22); ctx.rotate(rot);
      ctx.fillStyle = noteCols[i % noteCols.length]; ctx.fillRect(-26, -22, 52, 44);
      ctx.fillStyle = '#e11d48'; ctx.beginPath(); ctx.arc(0, -19, 3, 0, 7); ctx.fill();
      ctx.fillStyle = '#222'; ctx.font = '600 8px ui-sans-serif,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(n.name.slice(0, 10), 0, -7);
      ctx.font = '7px ui-sans-serif,system-ui,sans-serif';
      ctx.fillText(n.text.slice(0, 12), 0, 4); if (n.text.length > 12) ctx.fillText(n.text.slice(12, 22) + (n.text.length > 22 ? '…' : ''), 0, 13);
      ctx.restore();
    });

    // zone highlight
    if (S.nearZone) {
      const z = S.nearZone;
      ctx.strokeStyle = `rgba(255,255,255,${0.45 + Math.sin(t * 5) * 0.25})`; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.ellipse(z.door[0], z.door[1] + 6, 34, 14, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    }

    // move target marker
    if (S.target && S.me) {
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2;
      const r = 8 + Math.sin(t * 8) * 2;
      ctx.beginPath(); ctx.ellipse(S.target.x, S.target.y, r, r * 0.45, 0, 0, 7); ctx.stroke();
    }

    // coins
    for (const c of S.coins.values()) {
      if (c.x < view.x0 || c.x > view.x1 || c.y < view.y0 || c.y > view.y1) continue;
      const age = Math.min(1, (performance.now() - c.born) / 300);
      const big = c.v > 1 ? 1.4 : 1;
      const hover = Math.sin(t * 3 + c.x) * 3;
      const sx = Math.abs(Math.cos(t * 2.5 + c.y)) * 0.8 + 0.2;
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(c.x, c.y + 9, 8 * big, 3, 0, 0, 7); ctx.fill();
      if (c.v > 1) {
        const gl = ctx.createRadialGradient(c.x, c.y - 4, 2, c.x, c.y - 4, 34);
        gl.addColorStop(0, 'rgba(255,230,120,.55)'); gl.addColorStop(1, 'rgba(255,230,120,0)');
        ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(c.x, c.y - 4, 34, 0, 7); ctx.fill();
      }
      ctx.save(); ctx.translate(c.x, c.y - 6 + hover); ctx.scale(sx * age * big, age * big);
      ctx.fillStyle = '#b7791f'; ctx.beginPath(); ctx.arc(0, 0, COIN_R, 0, 7); ctx.fill();
      ctx.fillStyle = c.v > 1 ? '#fff3b0' : '#fcd34d'; ctx.beginPath(); ctx.arc(0, 0, COIN_R - 2.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#d69e2e'; ctx.font = '700 11px ui-sans-serif,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(c.v > 1 ? '★' : '₹', 0, 1);
      ctx.restore();
    }
  }

  function render(t) {
    const { dpr, zoom } = S;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#2f5f24'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * (S.w / 2 - S.cam.x * zoom), dpr * (S.h / 2 - S.cam.y * zoom));
    const view = { x0: S.cam.x - S.w / 2 / zoom - 60, x1: S.cam.x + S.w / 2 / zoom + 60, y0: S.cam.y - S.h / 2 / zoom - 80, y1: S.cam.y + S.h / 2 / zoom + 80 };
    const sx = Math.max(0, view.x0), sy = Math.max(0, view.y0);
    const sw = Math.min(WORLD.w, view.x1) - sx, sh = Math.min(WORLD.h, view.y1) - sy;
    if (sw > 0 && sh > 0) ctx.drawImage(world.bottom, sx, sy, sw, sh, sx, sy, sw, sh);
    drawDynamic(t, view);

    const all = [...S.players.values()];
    if (S.me) all.push(S.me);
    all.sort((a, b) => a.ry - b.ry);
    for (const p of all) if (p.rx > view.x0 && p.rx < view.x1 && p.ry > view.y0 && p.ry < view.y1) drawAvatar(p, t, p === S.me);
    if (sw > 0 && sh > 0) ctx.drawImage(world.top, sx, sy, sw, sh, sx, sy, sw, sh);
    for (const p of all) if (p.rx > view.x0 && p.rx < view.x1 && p.ry > view.y0 && p.ry < view.y1) drawLabel(p, t, p === S.me);

    const now = performance.now();
    for (const f of S.fx) {
      const q = (now - f.t0) / f.dur;
      ctx.globalAlpha = 1 - q * q;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (f.kind === 'emote') {
        const p = playerById(f.id); if (!p) continue;
        const s = q < 0.15 ? q / 0.15 * 1.3 : 1.3 - Math.min(0.3, (q - 0.15) * 2);
        ctx.font = `${Math.round(26 * s)}px system-ui,"Apple Color Emoji","Segoe UI Emoji",sans-serif`;
        ctx.fillText(f.text, p.rx + 30 + Math.sin(q * 8) * 4, p.ry - 20 - q * 46);
      } else {
        ctx.font = `800 ${f.gold ? 22 : 16}px ui-sans-serif,system-ui,sans-serif`;
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.5)';
        ctx.strokeText(f.text, f.x, f.y - 20 - q * 30);
        ctx.fillStyle = f.gold ? '#fff3b0' : '#fcd34d'; ctx.fillText(f.text, f.x, f.y - 20 - q * 30);
      }
      ctx.globalAlpha = 1;
    }
    renderMini();
  }

  function renderMini() {
    const W = mini.width, H = mini.height, sx = W / WORLD.w, sy = H / WORLD.h;
    mctx.fillStyle = '#3f7a30'; mctx.fillRect(0, 0, W, H);
    mctx.strokeStyle = '#d8c08b'; mctx.lineWidth = 5; mctx.lineCap = 'round';
    for (const [x1, y1, x2, y2] of PATHS) { mctx.beginPath(); mctx.moveTo(x1 * sx, y1 * sy); mctx.lineTo(x2 * sx, y2 * sy); mctx.stroke(); }
    mctx.fillStyle = '#2b8a9a'; rr(mctx, LAKE.x * sx, LAKE.y * sy, LAKE.w * sx, LAKE.h * sy, 18); mctx.fill();
    mctx.fillStyle = '#eadbb5'; mctx.beginPath(); mctx.arc(SPAWN.x * sx, SPAWN.y * sy, PLAZA_R * sx, 0, 7); mctx.fill();
    for (const z of ZONES) { mctx.fillStyle = z.accent; rr(mctx, z.x * sx, z.y * sy, z.w * sx, z.h * sy, 3); mctx.fill(); }
    mctx.fillStyle = '#fcd34d';
    for (const c of S.coins.values()) { mctx.beginPath(); mctx.arc(c.x * sx, c.y * sy, c.v > 1 ? 3.5 : 2.2, 0, 7); mctx.fill(); }
    for (const p of S.players.values()) {
      mctx.fillStyle = COLORS[p.color]; mctx.beginPath(); mctx.arc(p.rx * sx, p.ry * sy, 4, 0, 7); mctx.fill();
    }
    if (S.me) {
      mctx.fillStyle = '#fff'; mctx.strokeStyle = '#000'; mctx.lineWidth = 2;
      mctx.beginPath(); mctx.arc(S.me.x * sx, S.me.y * sy, 5.5, 0, 7); mctx.fill(); mctx.stroke();
      const vw = (S.w / S.zoom) * sx, vh = (S.h / S.zoom) * sy;
      mctx.strokeStyle = 'rgba(255,255,255,.6)'; mctx.lineWidth = 1.5;
      mctx.strokeRect(S.cam.x * sx - vw / 2, S.cam.y * sy - vh / 2, vw, vh);
    }
  }

  function frame(now) {
    if (destroyed) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt, now);
    render(now / 1000);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  return {
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      transport.stop();
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      root.innerHTML = '';
      root.classList.remove('lb-root');
    },
  };
}

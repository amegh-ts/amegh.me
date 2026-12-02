// lobby-client.js
// Framework-agnostic client for the amegh.me live lobby.
//   const game = mountLobby(element, { wsUrl: 'wss://lobby.amegh.me/lobby/ws' });
//   game.destroy();
// With no wsUrl (or demo: true) it runs a local room with simulated visitors.

import { createAdmin } from './admin-ui.js';
import * as ROOM from './room-core.js';
import {
  WORLD, SPAWN, PLAYER_R, COIN_R, SPEED, COLORS, SKINS, HAIR_STYLES, HAIR_COLORS, EMOTES, ZONES, STANDS, TREES, WATER, RIVERS, PITCH, coastX, elevation, PLAZA_R, PATHS, DISTRICTS, VIEWPOINT, PADDY,
  moveWithCollision, randomWalkable, zoneAt, districtAt, BUS, BUS_STOPS, busState, busSchedule, busArrival, busStopNear, activeRoadworks, GRAVEYARD, GRAVES, ghostsAt, hash01, BUFFS, SHOPS, shopAt, POORAM, POORAM_CAST, pooramState, pooramAt, CHASE, ATM, chaseState, chaseActors, RoomCore,
} from './room-core.js';
import { createWorldPainter, rr, rickshawBody, rickshawTop, drawBus, drawJcb, drawElephant, drawJeepTop, drawBikeTop, drawRoadworkGround, drawRoadworkProps, lampPositions } from './world-paint.js';
import { blueprint, drawBlueprint } from './blueprint.js';
import { istHour, partOfDay, weatherLabel, skyAt, darkness, drawTint, createNightFx, createFireflies, createFireworks, createWeatherFx } from './sky.js';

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

// Short, checked facts about Kozhikode places. Keep to what sources actually say.
const LANDMARK_INFO = {
  mananchira: { tag: 'Mananchira Square', text: 'An artificial pond that was once the Zamorins’ private bath. Today it sits at the heart of a public square, with a musical fountain.' },
  smstreet: { tag: 'SM Street · Mittayi Theruvu', text: 'Sweet Meat Street starts at Mananchira Square. The halwa shops here trace back to chefs the Zamorin invited from Gujarat for a royal feast.', more: 'Halwa was once shipped from Beypore in uru boats to the Gulf.' },
  church: { tag: 'Church and churchyard', text: 'A small parish church with a bell tower, and the churchyard beside it. Kozhikode has churches of several denominations; this one is our own drawing.', more: 'The story at the gate: on foggy or moonless nights, some say the churchyard is not empty. That is game folklore, not history.' },
  thali: { tag: 'Thali Temple', text: 'A 14th-century temple dedicated to Lord Shiva, in the middle of the city.' },
  mishkal: { tag: 'Kuttichira', text: 'Mishkal Mosque is also called the Kuttichira Mosque. It has a square tank, similar to those found at temples.' },
  lighthouse: { tag: 'Kozhikode Beach', text: 'The beach is known for its sunsets, its lighthouse and a marine aquarium.' },
  tnt: { tag: 'Shawaya', text: 'T nd T is a red-fronted shawaya restaurant on Mavoor Road, with the grill turning in the window and tables out front.' },
  foodstreet: { tag: 'Kozhikode food', text: 'The city is known for Mappila cooking, with Arab, Persian and Kerala roots.', items: [['Halwa', 'Made from flour, jaggery and coconut oil. Its story begins with chefs the Zamorin invited from Gujarat for a royal feast.'], ['Biryani', 'The Kozhikode style is cooked on dum and is often called kacchi biryani.'], ['Sulaimani', 'A spiced tea with cardamom, cinnamon and a few drops of lemon, served after a heavy meal.']] },
  beypore: { tag: 'Beypore', text: 'Beypore is known for building uru, traditional wooden boats. Uru boats once carried Kozhikode halwa to the Gulf.' },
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
  'anyone seen a golden coin?', 'the sulaimani kada is a nice touch ☕', 'UniTide looks clean', 'racing you to the coins 🏃',
  'is this running on durable objects?', 'love Beypore', 'hi from Bangalore', 'ok I’m signing the guestbook',
  'Kozhikode vibes 🌴', 'who’s top of the scoreboard?',
];
const BOT_SIGNS = ['Coolest portfolio I’ve seen this year!', 'Came for the CV, stayed for the coins', 'Greetings from Kochi 🌴', 'Hire this guy 🔥'];

// ---------------------------------------------------------------------------
// Transports
// ---------------------------------------------------------------------------
// The browser's random device ID. It is what lets the lobby recognise you next time without a password.
function deviceId() {
  try {
    let d = localStorage.getItem('amegh-lobby-device');
    if (!/^[0-9a-f]{32}$/.test(d || '')) {
      const b = new Uint8Array(16); crypto.getRandomValues(b);
      d = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
      localStorage.setItem('amegh-lobby-device', d);
    }
    return d;
  } catch { return null; }
}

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
  const core = new RoomCore(localStore(), { adminOpen: true });
  let h, myId, stopped = false;
  const timers = [];
  const bots = new Map();
  const nameQueue = [...BOT_NAMES].sort(() => Math.random() - 0.5);
  const later = (fn, ms) => { const t = setTimeout(() => { if (!stopped) fn(); }, ms); timers.push(t); };

  const addBot = () => {
    const name = nameQueue.shift();
    if (!name) return;
    const id = core.connect({ send() {}, close() {} });
    core.handle(id, { t: 'hello', name, color: Math.floor(Math.random() * COLORS.length), skin: Math.floor(Math.random() * SKINS.length), hair: Math.floor(Math.random() * HAIR_STYLES.length), hc: Math.floor(Math.random() * HAIR_COLORS.length) });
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
            { id: 'g2', name: 'Rahul', color: 2, text: 'The sulaimani kada got me. Great work!', at: t - 3600e3 },
          ];
        }
        myId = core.connect({ send: (m) => queueMicrotask(() => !stopped && h.message(structuredClone(m))), close() {} });
        for (let i = 0; i < 4; i++) addBot();
        const SIM = [{ kind: 'clear', rain: 0, cloud: 10, temp: 30 }, { kind: 'cloudy', rain: 0, cloud: 85, temp: 28 }, { kind: 'rain', rain: 2, cloud: 95, temp: 26 }, { kind: 'clear', rain: 0, cloud: 20, temp: 31 }, { kind: 'fog', rain: 0, cloud: 60, temp: 25 }, { kind: 'storm', rain: 3, cloud: 100, temp: 24 }];
        let simAt = Math.floor(Date.now() / 90000) % SIM.length;
        core.setWeather(SIM[simAt]);
        timers.push(setInterval(() => { simAt = (simAt + 1) % SIM.length; core.setWeather(SIM[simAt]); }, 90000));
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
.lb-root{--accent:#f0b04a;--line:rgba(255,255,255,.08);--text2:rgba(255,255,255,.64);--text3:rgba(255,255,255,.52);position:relative;overflow:hidden;background:#0d0d0d;color:#f2f2f0;font:14px/1.5 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Inter,Roboto,sans-serif;user-select:none;-webkit-user-select:none;touch-action:none}
.lb-root *{box-sizing:border-box}
.lb-canvas{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:crosshair}
.lb-glass{background:rgba(20,20,20,.94);border:1px solid var(--line);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.28)}
.lb-top{position:absolute;left:16px;top:16px;display:flex;gap:8px;align-items:center;z-index:3}
.lb-pill{display:flex;align-items:center;gap:8px;padding:8px 12px;font-size:13px;white-space:nowrap}
.lb-pill a{color:inherit;text-decoration:none}
.lb-pill b{font-weight:600}
.lb-muted{color:var(--text3)}
.lb-live{width:8px;height:8px;border-radius:50%;background:#4ade80}
.lb-live.off{background:#ef4444}
.lb-right{position:absolute;right:16px;top:16px;display:flex;flex-direction:column;gap:8px;align-items:flex-end;z-index:3}
.lb-mini{width:200px;height:132px;padding:0;overflow:hidden;cursor:pointer}
.lb-mini canvas{width:100%;height:100%;display:block}
.lb-btn{appearance:none;display:inline-flex;align-items:center;gap:8px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.05);color:#fff;border-radius:8px;padding:8px 12px;font:inherit;font-size:13px;cursor:pointer;transition:background-color .15s,border-color .15s,transform .1s}
.lb-btn:hover{background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.2)}
.lb-btn:active{transform:scale(.98)}
.lb-btn:focus-visible,.lb-swatches button:focus-visible,.lb-x:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.lb-btn.primary{background:#f2f2f0;color:#111;border-color:#f2f2f0;font-weight:600}
.lb-btn.primary:hover{background:#fff}
.lb-btn svg,.lb-ico{width:16px;height:16px;flex:none;stroke:currentColor;fill:none;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
.lb-coin{color:var(--accent)}
.lb-chat{position:absolute;left:16px;bottom:16px;width:min(360px,calc(100% - 32px));z-index:3;display:flex;flex-direction:column;gap:8px;pointer-events:none}
.lb-log{display:flex;flex-direction:column;gap:4px;max-height:112px;overflow:hidden;justify-content:flex-end;text-shadow:0 1px 3px rgba(0,0,0,.9)}
.lb-log div{padding:0;font-size:13px;animation:lb-in .2s ease;transition:opacity 1s}
.lb-log div.old{opacity:.35}
.lb-log .sys{color:var(--text2)}
@keyframes lb-in{from{opacity:0;transform:translateY(4px)}}
.lb-chatform{display:flex;gap:8px;pointer-events:auto}
.lb-chatform input{flex:1;min-width:0;background:rgba(20,20,20,.94);border:1px solid rgba(255,255,255,.12);color:#fff;border-radius:8px;padding:8px 12px;font:inherit;font-size:13px;outline:none}
.lb-chatform input:focus{border-color:var(--accent)}
.lb-emotes{position:absolute;right:16px;bottom:16px;display:flex;gap:4px;padding:4px;z-index:3}
.lb-emotes button{width:40px;height:40px;border:0;border-radius:8px;background:transparent;font-size:20px;cursor:pointer;position:relative;transition:background-color .12s,transform .1s}
.lb-emote-list{display:none;gap:4px}
.lb-emotes.open .lb-emote-list{display:flex}
.lb-emotes button[data-emote-toggle]{color:#fff;display:grid;place-items:center}
.lb-emotes button:hover{background:rgba(255,255,255,.1)}
.lb-emotes button:active{transform:scale(.92)}
.lb-emotes button span{position:absolute;right:4px;bottom:0;font-size:10px;color:var(--text3);font-family:ui-monospace,monospace}
.lb-gear{position:absolute;right:16px;bottom:72px;display:flex;gap:4px;padding:4px;z-index:3}
.lb-gear button{position:relative;width:40px;height:40px;border:0;border-radius:8px;background:transparent;color:#fff;cursor:pointer;display:grid;place-items:center;transition:background-color .12s}
.lb-gear button:hover{background:rgba(255,255,255,.1)}
.lb-gear button[aria-pressed=true]{background:rgba(240,176,74,.22);color:var(--accent)}
.lb-gear button span{position:absolute;right:4px;bottom:0;font-size:10px;color:var(--text3);font-family:ui-monospace,monospace}
.lb-bus{display:flex;flex-direction:column;gap:8px;margin:8px 0 16px}
.lb-bus .lb-row{background:rgba(255,255,255,.05);border-radius:8px;padding:8px 12px}
.lb-prompt{position:absolute;left:50%;bottom:80px;transform:translateX(-50%);z-index:3;padding:8px 12px;display:flex;gap:8px;align-items:center;cursor:pointer;animation:lb-in .2s}
.lb-key{display:inline-grid;place-items:center;min-width:24px;height:24px;padding:0 8px;border-radius:4px;background:#f2f2f0;color:#111;font:600 12px ui-monospace,monospace}
.lb-overlay{position:absolute;inset:0;z-index:5;display:grid;place-items:center;padding:16px;background:rgba(0,0,0,.5)}
.lb-card{width:min(440px,100%);max-height:calc(100% - 16px);overflow:auto;padding:24px;animation:lb-in .2s ease}
.lb-card h2{margin:0 0 4px;font-size:22px;font-weight:600;line-height:1.25}
.lb-card p{margin:0 0 16px;color:var(--text2)}
.lb-tag{display:block;font-size:12px;color:var(--text3);margin-bottom:8px}
.lb-accent{display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:8px;vertical-align:middle}
.lb-chips{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 16px}
.lb-chips span{font-size:12px;padding:4px 8px;border-radius:4px;border:1px solid rgba(255,255,255,.12);color:var(--text2)}
.lb-actions{display:flex;gap:8px;flex-wrap:wrap}
.lb-actions a{text-decoration:none}
.lb-field{width:100%;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.14);color:#fff;border-radius:8px;padding:12px;font:inherit;outline:none;margin-bottom:16px}
.lb-field:focus{border-color:var(--accent)}
.lb-look{display:flex;gap:16px;align-items:flex-start;margin-bottom:16px}
.lb-preview{width:72px;height:80px;flex:none;border-radius:8px;background:#1d2b19;border:1px solid var(--line)}
.lb-look-opts{flex:1;min-width:0}
.lb-swatches{display:flex;gap:8px;margin-bottom:8px;flex-wrap:wrap}
.lb-swatches button{width:24px;height:24px;border-radius:50%;border:1px solid rgba(255,255,255,.2);cursor:pointer;transition:transform .12s}
.lb-swatches button.lb-text{width:auto;height:24px;border-radius:4px;background:transparent;color:var(--text2);font:inherit;font-size:12px;padding:0 8px}
.lb-swatches button[aria-pressed=true]{outline:2px solid #f2f2f0;outline-offset:2px}
.lb-swatches button.lb-text[aria-pressed=true]{background:#f2f2f0;color:#111;outline:0}
.lb-label{font-size:12px;color:var(--text3);margin-bottom:4px;display:block}
.lb-help{display:grid;grid-template-columns:auto 1fr;gap:8px 12px;align-items:center;font-size:12px;color:var(--text2);margin-top:16px;padding-top:16px;border-top:1px solid var(--line)}
.lb-buffs{display:flex;flex-direction:column;gap:4px;align-items:flex-end;position:absolute;right:0;top:calc(100% + 6px)}
.lb-buff{font-size:12px;padding:4px 9px;border-radius:999px;background:rgba(20,16,10,.78);color:#fde68a;border:1px solid rgba(251,191,36,.35);display:flex;gap:6px}
.lb-buff small{opacity:.7}
.lb-shop{margin-top:16px;display:grid;gap:8px}
.lb-shop .lb-label{font-size:13px;color:#fff;font-weight:600}
.lb-item{appearance:none;width:100%;display:grid;grid-template-columns:1fr auto;gap:2px 14px;align-items:center;padding:12px 14px;border-radius:12px;background:rgba(255,255,255,.11);border:1px solid rgba(255,255,255,.22);color:#fff;text-align:left;font:inherit;cursor:pointer;transition:background-color .15s,border-color .15s}
.lb-item:hover:not([disabled]){background:rgba(240,176,74,.22);border-color:var(--accent)}
.lb-item b{grid-column:1;font-size:15px;font-weight:600;color:#fff}
.lb-item .lb-d{grid-column:1;font-size:13px;line-height:1.35;color:rgba(255,255,255,.82)}
.lb-item .lb-boost{grid-column:1;font-size:12px;font-weight:600;color:var(--accent)}
.lb-item .lb-price{grid-column:2;grid-row:1 / span 3;align-self:center;background:var(--accent);color:#1a1205;font-weight:700;font-size:15px;border-radius:999px;padding:6px 13px;font-variant-numeric:tabular-nums}
.lb-item[disabled]{cursor:not-allowed;background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.12)}
.lb-item[disabled] b,.lb-item[disabled] .lb-d{color:rgba(255,255,255,.6)}
.lb-item[disabled] .lb-boost{color:rgba(255,255,255,.7)}
.lb-item[disabled] .lb-price{background:rgba(255,255,255,.2);color:rgba(255,255,255,.85)}
.lb-loader{position:absolute;inset:0;z-index:40;display:grid;place-items:center;background:radial-gradient(120% 90% at 50% 40%,#16222b,#0b0e12);color:#f2f2f0;transition:opacity .5s}
.lb-loader.done{opacity:0;pointer-events:none}
.lb-loader-card{width:min(360px,86%);text-align:center}
.lb-loader-title{font-size:22px;font-weight:600;margin-bottom:6px}
.lb-loader-step{font-size:13px;color:rgba(255,255,255,.65);min-height:20px;margin-bottom:16px}
.lb-loader-bar{height:6px;border-radius:99px;background:rgba(255,255,255,.12);overflow:hidden}
.lb-loader-bar i{display:block;height:100%;width:0;border-radius:99px;background:var(--accent);transition:width .25s}
.lb-loader-pct{margin-top:10px;font-size:12px;color:rgba(255,255,255,.5);font-variant-numeric:tabular-nums}
.lb-badge{display:block;font-size:12px;color:var(--text3);margin-bottom:12px}
.lb-list{display:flex;flex-direction:column;gap:8px;max-height:280px;overflow:auto;margin-bottom:16px}
.lb-entry{padding:8px 12px;border-radius:8px;background:rgba(255,255,255,.05);font-size:13px}
.lb-entry b{display:block;font-size:12px;font-weight:600;margin-bottom:4px}
.lb-row{display:flex;justify-content:space-between;align-items:center;padding:8px;border-radius:4px;font-size:13px;font-variant-numeric:tabular-nums}
.lb-row:nth-child(odd){background:rgba(255,255,255,.04)}
.lb-row.me{background:rgba(255,255,255,.12)}
.lb-row .lb-n{display:inline-flex;align-items:center;gap:4px}
.lb-toast{position:absolute;left:50%;top:72px;transform:translateX(-50%);z-index:6;padding:8px 12px;font-size:13px;pointer-events:none;transition:opacity .3s}
.lb-hidden{display:none!important}
.lb-mapcard{width:min(1160px,96%);padding:16px}
.lb-mapcard canvas{width:100%;height:auto;display:block;border-radius:8px;cursor:pointer;margin-top:8px}
.lb-maplegend{display:flex;flex-wrap:wrap;gap:16px;font-size:12px;color:var(--text2);margin-top:12px}
.lb-maplegend i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px;vertical-align:-1px}
.lb-maplegend i.sq{border-radius:2px}
.lb-linkbtn{appearance:none;background:none;border:0;padding:0;color:var(--text2);font:inherit;text-decoration:underline;cursor:pointer}
.lb-linkbtn:hover{color:#fff}
.lb-travel{display:flex;flex-direction:column;gap:8px;margin:16px 0 0}
.lb-travel button{display:flex;justify-content:space-between;align-items:baseline;text-align:left;width:100%}
.lb-travel small{color:var(--text3);font-size:12px}
.lb-x{float:right;margin:-8px -8px 0 0;width:32px;height:32px;border-radius:8px;border:0;background:transparent;color:#fff;cursor:pointer;display:grid;place-items:center}
.lb-x:hover{background:rgba(255,255,255,.1)}
@media (max-width:640px){
 .lb-mini{width:132px;height:88px}
 .lb-emotes{bottom:64px;right:8px;flex-direction:column;padding:4px}
 .lb-emotes button{width:36px;height:36px;font-size:18px}
 .lb-emotes button span{display:none}
 .lb-gear{bottom:112px;right:8px;flex-direction:column}
 .lb-gear button{width:36px;height:36px}
 .lb-chat{left:8px;bottom:8px;width:calc(100% - 16px)}
 .lb-log{max-height:112px}
 .lb-prompt{bottom:120px}
 .lb-sub,.lb-hide-sm{display:none}
 .lb-top{left:8px;top:8px}.lb-right{right:8px;top:8px}
 .lb-look{flex-direction:column}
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

// One character, drawn the same for the world and the join-screen preview.
// look = [skin, hairStyle, hairColour]; col = shirt colour; d = facing angle.
function drawCharacter(g, x, y, look, col0, d, moving, t, phase, blinking, fx) {
  const [sk, hs, hc] = look || [1, 0, 0];
  const gear = fx?.gear || 0, wet = !!fx?.wet, coat = '#f2c230';
  const col = gear === 2 ? coat : wet ? shade(col0, -0.2) : col0;
  const skin = SKINS[sk] || SKINS[1], hair = wet ? shade(HAIR_COLORS[hc] || HAIR_COLORS[0], -0.1) : HAIR_COLORS[hc] || HAIR_COLORS[0], style = HAIR_STYLES[hs] || 'short';
  const bob = moving ? Math.abs(Math.sin(t * (wet ? 15 : 12) + phase)) * -3 : Math.sin(t * 2 + phase) * 0.7;
  const swing = moving ? Math.sin(t * 12 + phase) * 4 : 0;
  const by = y - 2 + bob;
  const back = Math.sin(d) < -0.45;
  const ex = Math.cos(d) * 3.5, ey = Math.max(0, Math.sin(d)) * 1.5;
  g.fillStyle = 'rgba(0,0,0,.34)';
  g.beginPath(); g.ellipse(x, y + 13, 14, 5, 0, 0, 7); g.fill();
  // legs
  g.fillStyle = '#2b2b33';
  rr(g, x - 7, by + 6, 5, 9 + swing * 0.5, 2); g.fill();
  rr(g, x + 2, by + 6, 5, 9 - swing * 0.5, 2); g.fill();
  // long hair falls behind the body
  if (style === 'long') { g.fillStyle = hair; rr(g, x - 11, by - 22, 22, 26, 9); g.fill(); }
  // arms
  g.fillStyle = shade(col, -0.2);
  rr(g, x - 13, by - 8 + swing * 0.4, 5, 13, 3); g.fill();
  rr(g, x + 8, by - 8 - swing * 0.4, 5, 13, 3); g.fill();
  g.fillStyle = skin;
  g.beginPath(); g.arc(x - 10.5, by + 6 + swing * 0.4, 2.6, 0, 7); g.arc(x + 10.5, by + 6 - swing * 0.4, 2.6, 0, 7); g.fill();
  // body
  g.fillStyle = col; rr(g, x - 9, by - 10, 18, 19, 6); g.fill();
  g.strokeStyle = 'rgba(10,15,10,.6)'; g.lineWidth = 1.6; g.stroke();
  g.fillStyle = 'rgba(255,255,255,.14)'; rr(g, x - 9, by - 10, 18, 6, [6, 6, 0, 0]); g.fill();
  // head
  const hy = by - 17 + (wet ? 3 : 0); // hunched against the rain
  if (style === 'bun') { g.fillStyle = hair; g.beginPath(); g.arc(x, hy - 11, 5, 0, 7); g.fill(); }
  g.fillStyle = skin; g.beginPath(); g.arc(x, hy, 10.5, 0, 7); g.fill();
  g.strokeStyle = 'rgba(10,15,10,.55)'; g.lineWidth = 1.6; g.stroke();
  g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(x - 3.5, hy - 4, 4, 0, 7); g.fill();
  // hair over the head
  g.fillStyle = hair;
  if (back) { g.beginPath(); g.arc(x, hy, 10.8, 0, 7); g.fill(); }
  else if (style === 'cap') {
    g.fillStyle = shade(col, -0.1);
    g.beginPath(); g.arc(x, hy, 10.8, Math.PI * 1.02, Math.PI * 1.98); g.closePath(); g.fill();
    g.beginPath(); g.ellipse(x + Math.cos(d) * 7, hy - 3, 8, 2.6, 0, 0, 7); g.fill();
  } else {
    g.beginPath(); g.arc(x, hy, 10.8, Math.PI * 1.04, Math.PI * 1.96); g.closePath(); g.fill();
    if (style === 'curly') for (let k = 0; k < 6; k++) { const a = Math.PI * (1.05 + k * 0.18); g.beginPath(); g.arc(x + Math.cos(a) * 9.5, hy + Math.sin(a) * 9.5, 3.6, 0, 7); g.fill(); }
    if (style === 'short' || style === 'bun') { g.fillRect(x - 10.8, hy - 2, 2.4, 4); g.fillRect(x + 8.4, hy - 2, 2.4, 4); }
  }
  if (gear === 2) {
    g.fillStyle = shade(coat, -0.08);
    if (back) { g.beginPath(); g.arc(x, hy, 11.8, 0, 7); g.fill(); }
    else { g.beginPath(); g.arc(x, hy, 11.8, Math.PI * 0.92, Math.PI * 2.08); g.closePath(); g.fill(); g.strokeStyle = 'rgba(120,80,0,.45)'; g.lineWidth = 1.4; g.beginPath(); g.arc(x, hy, 11.8, Math.PI * 0.92, Math.PI * 2.08); g.stroke(); }
  }
  if (!back) {
    g.fillStyle = '#1b1b1f';
    const h = blinking ? 0.5 : 2.4;
    g.beginPath(); g.ellipse(x - 3.6 + ex, hy + 1 + ey, 1.7, h, 0, 0, 7); g.ellipse(x + 3.6 + ex, hy + 1 + ey, 1.7, h, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.85)'; if (!blinking) { g.beginPath(); g.arc(x - 3.1 + ex, hy + ey, 0.6, 0, 7); g.arc(x + 4.1 + ex, hy + ey, 0.6, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(230,110,110,.28)'; g.beginPath(); g.arc(x - 6.5 + ex * 0.6, hy + 4.5 + ey, 2, 0, 7); g.arc(x + 6.5 + ex * 0.6, hy + 4.5 + ey, 2, 0, 7); g.fill();
  }
}

// A ride is a polyline plus a duration; position is eased along it.
function makeRide(path, dur, label) {
  const segs = [];
  let len = 0;
  for (let i = 1; i < path.length; i++) { const d = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); segs.push(d); len += d; }
  return { path, segs, len, dur: dur * 1000, t0: performance.now(), dir: 1, dust: 0, label };
}

function drawRickshaw(g, p, t, col) {
  const r = p.ride, bump = Math.sin(t * 34) * 0.8;
  g.save();
  g.translate(p.rx, p.ry + bump);
  const passenger = (face) => () => { g.save(); g.translate(face === 'side' ? -6 : 0, -3); g.scale(0.72, 0.72); drawCharacter(g, 0, 0, p.k, col, face === 'back' ? -Math.PI / 2 : face === 'front' ? Math.PI / 2 : 0, false, t, p.phase || 0, false); g.restore(); };
  // side view on a mostly horizontal road; from above, rotated to the road, when it runs up or down the screen
  if (r.top) rickshawTop(g, t, r.ang, true);
  else { g.scale(r.dir, 1); rickshawBody(g, t, passenger('side')); }
  g.restore();
}

// An umbrella held over the head.
function drawUmbrella(g, x, y, t, col, moving) {
  const sway = moving ? Math.sin(t * 6) * 1.5 : 0, cx = x + 3 + sway, cy = y - 50;
  g.strokeStyle = '#3a3a44'; g.lineWidth = 2; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x + 11, y + 2); g.lineTo(cx, cy + 2); g.stroke();
  g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(cx + 3, cy + 12, 28, 6, 0, 0, 7); g.fill();
  const gr = g.createLinearGradient(0, cy - 20, 0, cy + 6); gr.addColorStop(0, shade(col, 0.18)); gr.addColorStop(1, shade(col, -0.22));
  g.fillStyle = gr; g.beginPath(); g.moveTo(cx - 29, cy + 4); g.quadraticCurveTo(cx - 24, cy - 24, cx, cy - 24); g.quadraticCurveTo(cx + 24, cy - 24, cx + 29, cy + 4);
  for (let k = 4; k >= 0; k--) g.quadraticCurveTo(cx - 29 + (k + 0.5) * 11.6 + 5.8, cy + 9, cx - 29 + k * 11.6, cy + 4);
  g.closePath(); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 1;
  for (let k = 1; k < 5; k++) { g.beginPath(); g.moveTo(cx, cy - 24); g.lineTo(cx - 29 + k * 11.6, cy + 4); g.stroke(); }
  g.fillStyle = '#2a2a33'; g.beginPath(); g.arc(cx, cy - 25, 2, 0, 7); g.fill();
}

// Fog of war: 100px cells, remembered between visits.
const FOG = { cell: 100, cols: WORLD.w / 100, rows: WORLD.h / 100, key: 'amegh-lobby-explored-v2' };
function loadExplored() {
  try {
    const raw = localStorage.getItem(FOG.key);
    if (raw && raw.length === FOG.cols * FOG.rows) return Uint8Array.from(raw, (c) => (c === '1' ? 1 : 0));
  } catch {}
  return new Uint8Array(FOG.cols * FOG.rows);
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
      <div class="lb-pill lb-glass" title="Where you are, Kozhikode time and weather"><span class="lb-live" data-live></span><span><span data-online>–</span> online</span><span class="lb-muted lb-hide-sm">·</span><b class="lb-hide-sm" data-district>Mananchira Square</b><span class="lb-muted lb-hide-sm">·</span><span class="lb-hide-sm" data-sky>–</span></div>
    </div>
    <div class="lb-right">
      <div class="lb-buffs" data-buffs></div>
      <div class="lb-mini lb-glass" title="Open the full map (M)"><canvas width="400" height="266"></canvas></div>
      <div style="display:flex;gap:6px">
        <button class="lb-btn lb-glass" data-act="scores"><svg viewBox="0 0 24 24" class="lb-ico lb-coin"><circle cx="12" cy="12" r="9"/><path d="M9 8h6M9 11h6M10 8c4 0 4 5 0 5l4 3"/></svg><b data-score>0</b></button>
        <a class="lb-btn lb-glass lb-hide-sm" href="${esc(o.exitHref)}" style="text-decoration:none">Exit</a>
      </div>
    </div>
    <div class="lb-chat lb-hidden">
      <div class="lb-log" aria-live="polite"></div>
      <form class="lb-chatform"><input maxlength="140" placeholder="Press Enter to chat" enterkeyhint="send" autocomplete="off"></form>
    </div>
    <div class="lb-emotes lb-glass lb-hidden"><button data-emote-toggle title="Emotes (keys 1 to 6)" aria-expanded="false"><svg viewBox="0 0 24 24" class="lb-ico"><circle cx="12" cy="12" r="9"/><path d="M8.5 14c1 1.5 2.2 2.2 3.5 2.2s2.5-.7 3.5-2.2"/><path d="M9 9.5h.01M15 9.5h.01"/></svg></button><div class="lb-emote-list">${EMOTES.map((e, i) => `<button data-emote="${i}" title="Emote ${i + 1}">${e}<span>${i + 1}</span></button>`).join('')}</div></div>
    <div class="lb-gear lb-glass lb-hidden"><button data-gear="1" title="Umbrella (U)" aria-pressed="false"><svg viewBox="0 0 24 24" class="lb-ico"><path d="M3 12a9 9 0 0 1 18 0z"/><path d="M12 12v6a2 2 0 0 0 4 0"/></svg><span>U</span></button><button data-gear="2" title="Raincoat (R)" aria-pressed="false"><svg viewBox="0 0 24 24" class="lb-ico"><path d="M8 4 4 8v12h16V8l-4-4-2 3h-4z"/><path d="M12 7v13"/></svg><span>R</span></button></div>
    <div class="lb-prompt lb-glass lb-hidden"></div>
    <div class="lb-overlay lb-hidden" data-panel></div>
    <div class="lb-overlay" data-join></div>
    <div class="lb-overlay lb-hidden" data-map><div class="lb-card lb-glass lb-mapcard"><button class="lb-x" data-map-close aria-label="Close map"><svg viewBox="0 0 24 24" class="lb-ico"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      <span class="lb-tag">Map of Kozhikode. Click a place to walk there</span>
      <canvas width="1200" height="800" aria-label="Map of Kozhikode"></canvas>
      <div class="lb-maplegend"><span><i style="background:#fff;border:2px solid #111"></i>You</span><span><i style="background:#f97316"></i>Other visitors</span><span><i class="sq" style="background:#38bdf8"></i>Bus stop</span><span><i style="background:#facc15"></i>Auto stand</span><span><i class="sq" style="background:#e5e7eb"></i>City bus</span><span><i style="background:#8b5cf6"></i>Places to visit</span></div>
    </div></div>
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

  const world = createWorldPainter();
  const S = {
    myId: null, me: null, players: new Map(), coins: new Map(), guestbook: [], leaderboard: [],
    keys: new Set(), target: null, nearZone: null, panel: null, fx: [], connected: false, joined: false,
    skew: 0, chase: null, rainHinted: false, profile: null, lastSent: 0, sentX: 0, sentY: 0, cam: { x: SPAWN.x, y: SPAWN.y }, zoom: 1, w: 0, h: 0,
    pointerDown: false, district: null, zoomMul: 1, explored: loadExplored(), exploredDirty: false, exploredSaved: 0, flash: 0,
  };
  let raf = 0, last = performance.now(), destroyed = false, toastTimer = 0;

  // ---------- time of day and weather ----------
  // Kerala time. ?time=21.5 and ?weather=rain&intensity=3 force a look, for testing.
  const qs = new URLSearchParams(location.search);
  let r3 = null; // the three.js view, when ?3d is on
  let forcedTime = qs.has('time') ? Number(qs.get('time')) : null;
  const forcedWeather = qs.has('weather') ? { kind: qs.get('weather'), rain: Number(qs.get('intensity')) || 2, cloud: 80, temp: 27 } : null;
  S.weather = forcedWeather || { kind: 'clear', rain: 0, cloud: 0, temp: null };
  const bp = qs.has('blueprint') ? blueprint() : null; // ?blueprint draws the map plan over the world
  const weatherFx = createWeatherFx();
  const nightFx = createNightFx();
  const fireflies = createFireflies();
  const fireworks = createFireworks();
  // ?event=pooram and ?event=chase force the festival procession or the ATM chase on, for testing
  const urlPooram = (qs.get('event') || '').includes('pooram');
  let forcePooram = urlPooram;
  const forceChase = (qs.get('event') || '').includes('chase');
  // The pooram is held in fair weather and daylight: rain or night calls it off. If it is called off with the elephants already
  // standing, they walk out; an admin or ?event=pooram override still forces it on.
  // Room-wide settings an admin can change (and that late joiners are told on arrival): the event clocks, forced events and the time of day.
  const forced3 = { chase: false, ghost: false, work: null, collide: false };
  function applySettings(st) {
    if (!st) return;
    S.st = st; ROOM.applySim(st);
    forcePooram = urlPooram || !!st.pooram;
    forced3.ghost = qs.has('ghost') || !!st.ghosts; forced3.work = qs.get('work') || st.work || null;
  }
  function pooramNow() {
    const base = pooramState(busNow(), forcePooram);
    if (forcePooram) return base;
    const cyc = Math.floor(busNow() / 1000 / POORAM.period);
    if (S.poCyc !== cyc) { S.poCyc = cyc; S.poOff = null; }
    if (!base.active) return base;
    const h = hourNow(), wk = S.weather?.kind;
    if (S.poOff == null && (wk === 'rain' || wk === 'storm' || h < 6 || h >= 18.5)) S.poOff = base.into;
    if (S.poOff == null) return base;
    if (S.poOff < POORAM.enter) return { ...base, active: false };
    const into = Math.max(S.poOff, POORAM.duration - POORAM.enter) + (base.into - S.poOff);
    return into >= POORAM.duration ? { ...base, active: false } : { ...base, into };
  }
  const hourNow = () => (Number.isFinite(forcedTime) ? forcedTime : S.st?.hour != null ? S.st.hour : istHour());
  const lights = [
    { x: SPAWN.x, y: SPAWN.y - 40, r: 300, a: 0.6 },
    ...lampPositions().map((l) => ({ x: l.x, y: l.y - 58, r: 290, a: 0.6 })),
    ...ZONES.filter((z) => z.kind !== 'stand').map((z) => ({ x: z.door[0], y: z.door[1] - 24, r: 190, a: 0.5 })),
    ...ZONES.filter((z) => z.id === 'lighthouse').map((z) => ({ x: z.x + z.w / 2, y: z.y - 152, r: 220, a: 0.7, beam: true })),
  ];
  let skyHudAt = 0, lastRender = 0, lastFw = 0;
  function updateSkyHud(now) {
    if (now - skyHudAt < 3000) return;
    skyHudAt = now;
    const w = S.weather, h = hourNow();
    if (S.joined) syncGear();
    const ps = pooramNow();
    $('[data-sky]').textContent = `${partOfDay(h)} · ${weatherLabel(w)}${w.temp != null ? ` · ${w.temp}°` : ''}${ps.active ? ' · Pooram at Thali' : ''}`;
    if (S.joined) eventWatch(ps);
  }
  // Short announcements when the pooram starts and when the ATM chase starts or ends.
  const seen = { pooram: false, soon: false, alarm: -9, over: -9 };
  function eventWatch(ps) {
    const rawP = pooramState(busNow(), false);
    if (rawP.active && !ps.active && !seen.post) { seen.post = true; toast('The pooram is called off for now: rain or night', 4200); }
    if (!rawP.active) seen.post = false;
    if (ps.active && !seen.pooram) { seen.pooram = true; toast('The pooram has begun at Thali Temple', 4200); }
    if (!ps.active) { seen.pooram = false; if (ps.nextInMs < 60000 && !seen.soon) { seen.soon = true; toast('Pooram at Thali Temple in about a minute', 4200); } if (ps.nextInMs > 70000) seen.soon = false; }
    const a = S.chaseNow;
    if (!a) return;
    const id = S.chaseId;
    if (a.phase === 'alarm' && seen.alarm !== id) { seen.alarm = id; toast('Alarm at the Finance App ATM. A thief is running with the cash', 5200); }
    if (a.phase === 'held' && a.state === 'arrested' && seen.over !== id && !(S.chase && S.chase.id === id)) { seen.over = id; toast('The police caught the thief', 3600); }
  }

  // ---------- join screen ----------
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('amegh-lobby-profile')); } catch {}
  const rnd = (n) => Math.floor(Math.random() * n);
  const pick = { color: saved?.color ?? rnd(COLORS.length), skin: saved?.skin ?? rnd(SKINS.length), hair: saved?.hair ?? rnd(HAIR_STYLES.length), hc: saved?.hc ?? rnd(HAIR_COLORS.length) };
  // A returning visitor goes straight in as the name and look they chose before; the form is for new visitors (and for anyone who
  // used "Change name or look" in the scoreboard, which forgets the saved choice in this browser and reloads).
  const isReturning = !!(saved?.name && String(saved.name).trim());
  let sameVisit = false; try { sameVisit = sessionStorage.getItem('amegh-lobby-session') === '1'; } catch {}
  let lastSeen = null; try { lastSeen = JSON.parse(localStorage.getItem('amegh-lobby-last')); } catch {}
  const ago = (ms) => { const m = Math.round(ms / 60000); return m < 2 ? 'a moment ago' : m < 90 ? m + ' minutes ago' : m < 60 * 36 ? Math.round(m / 60) + ' hours ago' : Math.round(m / 1440) + ' days ago'; };
  // refreshing during the same visit goes straight back in; coming back later asks whether to continue or start as someone new
  if (isReturning && sameVisit) { S.profile = { name: String(saved.name).trim().slice(0, 16), ...pick, gear: saved.gear ?? 0 }; joinEl.classList.add('lb-hidden'); }
  const back = isReturning && !sameVisit;
  joinEl.innerHTML = `
    <form class="lb-card lb-glass">
      ${demo ? '<div class="lb-badge">Demo mode: other visitors are simulated</div>' : ''}
      ${back ? `<h2>Welcome back, ${esc(saved.name)}</h2>
      <p>${lastSeen ? `You have <b>${lastSeen.wallet} coins</b> to spend and ${lastSeen.score} collected in all, from ${lastSeen.visits} visit${lastSeen.visits === 1 ? '' : 's'}. Last here ${ago(Date.now() - lastSeen.at)}.` : 'Your progress on this device is saved.'} Carry on where you left off, or start as someone new.</p>`
      : `<h2>Welcome to the lobby</h2>
      <p>Walk around Kozhikode, Amegh’s home city. See his work, meet whoever else is here right now, collect coins and leave a note in the guestbook.</p>`}
      <label class="lb-label" for="lb-name">Your name</label>
      <input id="lb-name" class="lb-field" maxlength="16" placeholder="For example Priya" value="${esc(saved?.name || '')}" autocomplete="nickname" required>
      <div class="lb-look">
        <canvas class="lb-preview" width="144" height="160" aria-label="Your character"></canvas>
        <div class="lb-look-opts">
          <span class="lb-label">Outfit</span>
          <div class="lb-swatches" data-group="color">${COLORS.map((c, i) => `<button type="button" data-v="${i}" style="background:${c}" aria-label="Outfit ${i + 1}"></button>`).join('')}</div>
          <span class="lb-label">Skin</span>
          <div class="lb-swatches" data-group="skin">${SKINS.map((c, i) => `<button type="button" data-v="${i}" style="background:${c}" aria-label="Skin ${i + 1}"></button>`).join('')}</div>
          <span class="lb-label">Hair</span>
          <div class="lb-swatches" data-group="hair">${HAIR_STYLES.map((n, i) => `<button type="button" class="lb-text" data-v="${i}">${n}</button>`).join('')}</div>
          <div class="lb-swatches" data-group="hc">${HAIR_COLORS.map((c, i) => `<button type="button" data-v="${i}" style="background:${c}" aria-label="Hair colour ${i + 1}"></button>`).join('')}</div>
        </div>
      </div>
      <div class="lb-actions"><button class="lb-btn primary" type="submit" style="flex:1;justify-content:center;padding:12px">${back ? `Continue as ${esc(saved.name)}` : 'Enter lobby'}</button>${back ? '<button class="lb-btn" type="button" data-new>Start as a new player</button>' : ''}<a class="lb-btn" href="${esc(o.exitHref)}">Back to site</a></div>
      <div class="lb-help">
        <span class="lb-key">WASD</span><span>Move (or click / tap where to go)</span>
        <span class="lb-key">E</span><span>Use whatever you stand near (Enter works too)</span>
        <span class="lb-key">↵</span><span>Chat, or use a nearby place</span>
        <span class="lb-key">T</span><span>Chat from anywhere</span>
        <span class="lb-key">M</span><span>Full map (or click the minimap)</span>
        <span class="lb-key">1–6</span><span>Emotes</span>
      </div>
    </form>`;
  const previewCtx = joinEl.querySelector('.lb-preview').getContext('2d');
  function drawPreview(t = 0) {
    previewCtx.clearRect(0, 0, 144, 160);
    previewCtx.save(); previewCtx.scale(3, 3);
    drawCharacter(previewCtx, 24, 36, [pick.skin, pick.hair, pick.hc], COLORS[pick.color], Math.PI / 2, false, t, 0, false);
    previewCtx.restore();
  }
  function syncLook() {
    joinEl.querySelectorAll('[data-group]').forEach((grp) => grp.querySelectorAll('[data-v]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.v === pick[grp.dataset.group]))));
    drawPreview(performance.now() / 1000);
  }
  joinEl.querySelectorAll('[data-group] [data-v]').forEach((b) => b.addEventListener('click', () => {
    pick[b.closest('[data-group]').dataset.group] = +b.dataset.v;
    syncLook();
  }));
  syncLook();
  const previewTimer = setInterval(() => { if (S.joined) clearInterval(previewTimer); else drawPreview(performance.now() / 1000); }, 120);
  joinEl.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = joinEl.querySelector('#lb-name').value.trim() || 'Visitor';
    S.profile = { name, ...pick, gear: saved?.gear ?? 0 };
    try { localStorage.setItem('amegh-lobby-profile', JSON.stringify(S.profile)); } catch {}
    if (S.connected) transport.send({ t: 'hello', ...S.profile, device: deviceId(), at: new URLSearchParams(location.search).get('at') || undefined });
    else toast('Connecting');
  });
  joinEl.querySelector('[data-new]')?.addEventListener('click', () => {
    if (!window.confirm('Start as a new player? This browser will forget the saved name and progress. (Your old progress stays on the server, anonymous, until you use "Forget this device" from the scoreboard before you leave.)')) return;
    try { for (const k of ['amegh-lobby-profile', 'amegh-lobby-device', 'amegh-lobby-last']) localStorage.removeItem(k); sessionStorage.removeItem('amegh-lobby-session'); } catch {}
    location.reload();
  });
  if (!S.profile) setTimeout(() => joinEl.querySelector('#lb-name')?.focus(), 50);

  // what the welcome-back card shows next time: progress as of the last moment in this browser
  const saveLast = () => { if (S.joined && S.me) { try { localStorage.setItem('amegh-lobby-last', JSON.stringify({ score: S.me.score || 0, wallet: S.wallet || 0, visits: S.visits || 1, at: Date.now() })); } catch {} } };
  window.addEventListener('pagehide', saveLast); setInterval(saveLast, 15000);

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
    while (logEl.children.length > 14) logEl.firstChild.remove();
    setTimeout(() => d.classList.add('old'), 7000);
    setTimeout(() => d.remove(), 24000);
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
      if (S.profile) transport.send({ t: 'hello', ...S.profile, device: deviceId(), at: new URLSearchParams(location.search).get('at') || undefined });
    },
    close() {
      S.connected = false;
      root.querySelector('[data-live]').classList.add('off');
      if (S.joined) toast('Connection lost, reconnecting', 4000);
    },
    message: onMessage,
  });

  function onMessage(m) {
    switch (m.t) {
      case 'welcome': {
        const rejoin = S.joined;
        S.myId = m.id;
        S.me = { ...m.you, rx: m.you.x, ry: m.you.y, phase: 0, bubble: null, moving: false }; S.visits = m.visits;
        S.players.clear(); m.players.forEach(addPlayer);
        S.coins.clear(); m.coins.forEach((c) => S.coins.set(c.id, { ...c, born: performance.now() }));
        S.guestbook = m.guestbook; S.leaderboard = m.leaderboard;
        if (m.weather && !forcedWeather) { S.weather = m.weather; skyHudAt = 0; }
        if (m.now) S.skew = m.now - Date.now();
        S.chase = m.chase || null;
        S.joined = true; S.sentX = S.me.x; S.sentY = S.me.y;
        S.cam.x = S.me.x; S.cam.y = S.me.y;
        reveal(S.me.x, S.me.y);
        joinEl.classList.add('lb-hidden');
        $('.lb-chat').classList.remove('lb-hidden');
        $('.lb-emotes').classList.remove('lb-hidden');
        syncGear();
        rainHint();
        S.buffs = m.buffs || {};
        applySettings(m.st);
        try { sessionStorage.setItem('amegh-lobby-session', '1'); } catch {}
        setCoins(m.wallet ?? S.me.score);
        updateOnline();
        if (!rejoin) {
          const n = S.players.size;
          if (m.returning) addLog(`Welcome back${m.visits > 2 ? `, visit ${m.visits}` : ''}. You have ${S.wallet} ${S.wallet === 1 ? 'coin' : 'coins'}.`, true);
          addLog(`You joined. ${n ? `${n} other visitor${n > 1 ? 's' : ''} here, say hi` : 'Nobody else is here yet.'}`, true);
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
      case 'tp': {
        if (!S.me) break;
        const st = STANDS.find((z) => z.id === m.to);
        S.me.x = m.x; S.me.y = m.y; S.sentX = m.x; S.sentY = m.y; S.target = null;
        S.me.ride = makeRide(m.path, m.dur, st ? st.label : '');
        S.me.rx = m.path[0][0]; S.me.ry = m.path[0][1];
        closePanel();
        toast('On the way to ' + (st ? st.label : 'a new district'), 2400);
        break;
      }
      case 'ride': {
        const p = S.players.get(m.id);
        if (p) { p.ride = makeRide(m.path, m.dur, ''); p.rx = m.path[0][0]; p.ry = m.path[0][1]; }
        break;
      }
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
          setCoins(m.wallet);
          if (m.v > 1) toast('Golden coin, +' + m.v);
        }
        if (S.panel === 'scores') openPanel('scores', undefined, true);
        break;
      }
      case 'lb': S.leaderboard = m.leaderboard; if (S.panel === 'scores') openPanel('scores', undefined, true); break;
      case 'sign': S.guestbook.push(m.entry); if (S.panel === 'guestbook') openPanel('guestbook', undefined, true); break;
      case 'unsign': S.guestbook = S.guestbook.filter((e) => e.id !== m.id); break;
      case 'weather': if (!forcedWeather) { S.weather = m.w; skyHudAt = 0; rainHint(); syncGear(); } break;
      case 'forgot': {
        try { localStorage.removeItem('amegh-lobby-device'); localStorage.removeItem('amegh-lobby-profile'); } catch {}
        if (S.me) S.me.score = 0;
        setCoins(0); S.buffs = {};
        toast('This device is forgotten. Your coins are reset', 3600);
        break;
      }
      case 'caught': {
        S.chase = { id: m.id, tc: m.tc };
        const p = playerById(m.by); if (p) p.score = m.score;
        if (m.by === S.myId) { setCoins(m.wallet); toast(`You caught the thief, +${m.v} coins`, 3600); } else toast(`${m.name} caught the thief`, 3000);
        break;
      }
      case 'admin': admin.handle(m); break;
      case 'admin-state': applySettings(m.st); admin.state(m.st); break;
      case 'wallet': setCoins(m.wallet); break;
      case 'bought': {
        S.buffs = m.buffs; setCoins(m.wallet);
        toast(`${m.name}: ${BUFFS[m.buff].label}`, 2600);
        if (S.panel) openPanel(S.panel, S.panelZone, true);
        break;
      }
      case 'buffs': { const p = playerById(m.id); if (p) p.bf = m.bf; break; }
      case 'gear': { const p = playerById(m.id); if (p) p.g = m.g; break; }
      case 'bus': {
        if (!S.me) break;
        const st = BUS_STOPS.find((b) => b.id === m.to);
        S.me.x = m.x; S.me.y = m.y; S.sentX = m.x; S.sentY = m.y; S.target = null;
        S.me.busRide = { bus: m.bus, arriveAt: m.arriveAt, label: st ? st.name : 'your stop' };
        closePanel();
        toast('Riding the bus to ' + (st ? st.name : 'your stop'), 3000);
        break;
      }
      case 'busboard': { const p = S.players.get(m.id); if (p) p.onBus = { bus: m.bus, arriveAt: m.arriveAt }; break; }
      case 'sys': addLog(esc(m.text), true); break;
      case 'err': toast(m.text); break;
    }
  }

  // ---------- panels ----------
  // ---------- rain gear ----------
  function syncGear() {
    const g = S.me?.g ?? 0;
    root.querySelectorAll('[data-gear]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.gear === g)));
    // the buttons are only there when they are useful: in rain, or while you are wearing something (U and R always work)
    $('.lb-gear').classList.toggle('lb-hidden', !(S.joined && (isRaining() || g !== 0)));
  }
  function toggleGear(g) {
    if (!S.me) return;
    const next = S.me.g === g ? 0 : g;
    S.me.g = next;
    transport.send({ t: 'gear', g: next });
    if (S.profile) { S.profile.gear = next; try { localStorage.setItem('amegh-lobby-profile', JSON.stringify(S.profile)); } catch {} }
    syncGear();
    toast(next === 1 ? 'You open your umbrella' : next === 2 ? 'You put on a raincoat' : 'You put it away');
  }
  const isRaining = () => S.weather.kind === 'rain' || S.weather.kind === 'storm';
  function rainHint() {
    if (!S.joined || !S.me) return;
    if (isRaining() && (S.me.g ?? 0) === 0 && !S.rainHinted) { S.rainHinted = true; toast('It is raining. Press U for an umbrella or R for a raincoat', 4200); }
    if (!isRaining()) S.rainHinted = false;
  }
  root.querySelectorAll('[data-gear]').forEach((b) => b.addEventListener('click', () => S.joined && toggleGear(+b.dataset.gear)));

  // ---------- public bus ----------
  const busNow = () => Date.now() + S.skew;
  const mmss = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  let busTimer = 0;
  // The changing part of a bus stop panel. key changes only when the set of rows or boarding options changes.
  function busBody(idx) {
    const now = busNow(), sch = busSchedule(now, idx), etas = [];
    let waiting = -1;
    for (let b = 0; b < BUS.count; b++) { const st = busState(now, b); if (st.state === 'dwell' && st.stop === idx) waiting = b; }
    const dests = waiting >= 0 ? BUS_STOPS.map((st, i) => ({ st, at: busArrival(now, waiting, i) })).filter((d) => d.at) : [];
    const rows = sch.map((x) => { etas.push(x.dwelling ? 'At the stop now' : 'in ' + mmss(x.inMs)); return `<div class="lb-row"><span>Towards ${esc(x.towards)}</span><b data-eta>${esc(etas[etas.length - 1])}</b></div>`; }).join('');
    const boards = dests.map((d) => { etas.push(mmss(d.at - now)); return `<button class="lb-btn" data-board="${esc(d.st.id)}"><span>${esc(d.st.name)}</span><small data-eta>${esc(etas[etas.length - 1])}</small></button>`; }).join('');
    const html = `<div class="lb-bus">${rows}</div>${dests.length ? `<span class="lb-label">Board and ride to</span><div class="lb-travel">${boards}</div>` : '<p>No bus is waiting right now. This page updates as it arrives.</p>'}`;
    return { key: sch.map((x) => x.bus + (x.dwelling ? 'd' : 'w') + x.towards).join('|') + '#' + dests.map((d) => d.st.id).join(','), html, etas };
  }
  function closePanel() { S.panel = null; clearInterval(busTimer); panelEl.classList.add('lb-hidden'); panelEl.innerHTML = ''; canvas.focus?.(); }
  const admin = createAdmin({
    root, send: (m) => transport.send(m),
    zones: ZONES.filter((z) => z.door && z.kind !== 'busstop').map((z) => ({ id: z.id, label: z.label })),
    getTime: () => (Number.isFinite(forcedTime) ? forcedTime : null), is3d: () => !!r3,
    setTime: (h) => { forcedTime = h === null ? null : h; },
  });
  const SHOP_ZONES = ['chai', 'tnt', 'foodstreet'];
  const stallZones = new Map();
  function stallZone(x, y) {
    const sh = shopAt(x, y);
    if (!sh || !sh.id.startsWith('stall')) return null;
    if (!stallZones.has(sh.id)) stallZones.set(sh.id, { id: sh.id, kind: 'shop', label: sh.label, shop: sh, accent: '#f97316' });
    return stallZones.get(sh.id);
  }
  function setCoins(n) { S.wallet = n || 0; $('[data-score]').textContent = S.wallet; }
  const buffLeft = (k) => Math.max(0, ((S.buffs?.[k] || 0) - busNow()) / 1000);
  const priceOf = (i) => Math.max(1, Math.ceil(i.price * (S.st?.priceMul || 1)));
  function shopHtml(zone) {
    const sh = SHOP_ZONES.includes(zone.id) || zone.kind === 'shop' ? (zone.shop || SHOPS[zone.id]) : null;
    if (!sh) return '';
    const miss = (i) => priceOf(i) - S.wallet;
    return `<div class="lb-shop"><span class="lb-label">Menu · you have ${S.wallet} ${S.wallet === 1 ? 'coin' : 'coins'}</span>${sh.items.map((i) => `<button class="lb-item" data-buy="${i.id}" ${S.wallet < priceOf(i) ? 'disabled' : ''}><b>${esc(i.name)}</b><span class="lb-d">${esc(i.text)}</span><span class="lb-boost">${S.wallet < priceOf(i) ? `Need ${miss(i)} more ${miss(i) === 1 ? 'coin' : 'coins'}` : `${esc(BUFFS[i.buff].hint)} for ${i.secs}s`}</span><span class="lb-price">${priceOf(i)}</span></button>`).join('')}</div>`;
  }
  function buffHud() {
    const host = $('[data-buffs]'); if (!host) return;
    const html = Object.keys(BUFFS).filter((k) => buffLeft(k) > 0).map((k) => `<span class="lb-buff">${BUFFS[k].label}<small>${Math.ceil(buffLeft(k))}s</small></span>`).join('');
    if (host.dataset.h !== html) { host.dataset.h = html; host.innerHTML = html; }
  }
  setInterval(buffHud, 500);
  // quiet: the panel is already showing and its data changed, so redraw it in place: no fade-in again, same scroll position
  function openPanel(kind, zone, quiet = false) {
    const prevScroll = quiet ? panelEl.querySelector('.lb-card')?.scrollTop || 0 : 0;
    S.panel = kind; S.panelZone = zone;
    S.keys.clear(); S.target = null;
    let html = '';
    if (kind === 'project') {
      const info = o.info[zone.id] || {};
      html = `<span class="lb-tag">${esc(info.tag || '')}</span>
        <h2><span class="lb-accent" style="background:${zone.accent}"></span>${esc(zone.label)}</h2>
        <p style="margin-bottom:6px;color:rgba(255,255,255,.55)">${esc(info.role || '')}</p>
        <p>${esc(info.text || '')}</p>
        <div class="lb-chips">${(info.chips || []).map((c) => `<span>${esc(c)}</span>`).join('')}</div>
        <div class="lb-actions">${info.href ? `<a class="lb-btn primary" href="${esc(o.siteUrl + info.href)}" target="_blank" rel="noopener">Read case study</a>` : ''}<button class="lb-btn" data-close>Back to lobby</button></div>`;
    } else if (kind === 'stand') {
      const dests = STANDS.filter((z) => z !== zone);
      html = `<span class="lb-tag">Auto-rickshaw stand</span><h2>Where to</h2>
        <p style="margin-bottom:4px">Hop in and the driver takes you straight to another part of the town.</p>
        <div class="lb-travel">${dests.map((z) => {
          const d = DISTRICTS.find((x) => x.id === z.district);
          const seen = isExplored(z.door[0], z.door[1]);
          return `<button class="lb-btn" data-to="${esc(z.id)}"><span>${esc(d.name)}</span><small>${esc(seen ? d.blurb : 'Not visited yet')}</small></button>`;
        }).join('')}</div>`;
    } else if (kind === 'landmark') {
      const L = LANDMARK_INFO[zone.id] || {};
      html = `<span class="lb-tag">${esc(L.tag || 'Kozhikode')}</span>
        <h2><span class="lb-accent" style="background:${zone.accent}"></span>${esc(zone.label)}</h2>
        <p>${esc(L.text || '')}</p>${L.items ? `<div class="lb-list" style="max-height:none">${L.items.map(([t, x]) => `<div class="lb-entry"><b>${esc(t)}</b>${esc(x)}</div>`).join('')}</div>` : ''}${L.more ? `<p>${esc(L.more)}</p>` : ''}
        <div class="lb-actions"><button class="lb-btn" data-close>Back to the city</button></div>`;
    } else if (kind === 'busstop') {
      const idx = BUS_STOPS.findIndex((x) => x.id === zone.id), body = busBody(idx);
      S.busKey = body.key;
      html = `<span class="lb-tag">Bus stop</span><h2><span class="lb-accent" style="background:${zone.accent}"></span>${esc(BUS_STOPS[idx].name)}</h2>
        <p style="margin-bottom:8px">A city bus runs along Beach Road, Mananchira Square, SM Street and Work street, stopping at each for a short while.</p>
        <div data-bus-body>${body.html}</div>`;
      clearInterval(busTimer);
      // Only the countdown numbers change each second. The panel is rebuilt only when a bus arrives or leaves.
      busTimer = setInterval(() => {
        const host = panelEl.querySelector('[data-bus-body]');
        if (S.panel !== 'busstop' || !host) { clearInterval(busTimer); return; }
        const nb = busBody(idx);
        if (nb.key !== S.busKey) { S.busKey = nb.key; host.innerHTML = nb.html; return; }
        host.querySelectorAll('[data-eta]').forEach((el, i) => { if (el.textContent !== nb.etas[i]) el.textContent = nb.etas[i]; });
      }, 1000);
    } else if (kind === 'about') {
      const a = o.about;
      html = `<span class="lb-tag">Sulaimani Kada · ${esc(a.place)}</span>
        <h2>${esc(a.name)}</h2>
        <p>${esc(a.line)}</p>
        <p>Have a product that needs building? Have a Sulaimani and say hello.</p>
        <div class="lb-actions"><a class="lb-btn primary" href="mailto:${esc(a.email)}">${esc(a.email)}</a>
        ${a.links.map(([l, h]) => `<a class="lb-btn" href="${esc(h)}" target="_blank" rel="noopener">${esc(l)}</a>`).join('')}</div>`;
    } else if (kind === 'guestbook') {
      const list = [...S.guestbook].reverse();
      html = `<span class="lb-tag">${list.length} ${list.length === 1 ? 'note' : 'notes'}</span><h2>Guestbook</h2>
        <form class="lb-actions" data-sign style="margin:12px 0 16px;flex-wrap:nowrap"><input class="lb-field" style="margin:0" maxlength="80" placeholder="Leave a note for Amegh" required><button class="lb-btn primary">Sign</button></form>
        <div class="lb-list">${list.map((e) => `<div class="lb-entry"><b style="color:${COLORS[e.color] || '#fff'}">${esc(e.name)} <span class="lb-muted" style="font-weight:400">· ${timeAgo(e.at)}</span></b>${esc(e.text)}</div>`).join('') || '<p>No notes yet</p>'}</div>`;
    } else if (kind === 'scores') {
      const online = [S.me, ...S.players.values()].filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 8);
      html = `<span class="lb-tag">Collect coins around the map. Golden ones are worth 5</span><h2>Scoreboard</h2>
        <span class="lb-label" style="margin-top:8px">All time</span>
        <div style="margin-bottom:16px">${S.leaderboard.map((e, i) => `<div class="lb-row ${S.me && e.name === S.me.name ? 'me' : ''}"><span>${i + 1}. <b style="color:${COLORS[e.color]}">${esc(e.name)}</b></span><span class="lb-n"><svg viewBox="0 0 24 24" class="lb-ico lb-coin"><circle cx="12" cy="12" r="9"/><path d="M9 8h6M9 11h6M10 8c4 0 4 5 0 5l4 3"/></svg>${e.score}</span></div>`).join('') || '<p>No scores yet.</p>'}</div>
        <span class="lb-label">Online now</span>
        <div>${online.map((p) => `<div class="lb-row ${p === S.me ? 'me' : ''}"><span><b style="color:${COLORS[p.color]}">${esc(p.name)}</b>${p === S.me ? ' (you)' : ''}</span><span class="lb-n"><svg viewBox="0 0 24 24" class="lb-ico lb-coin"><circle cx="12" cy="12" r="9"/><path d="M9 8h6M9 11h6M10 8c4 0 4 5 0 5l4 3"/></svg>${p.score}</span></div>`).join('')}</div>
        <p class="lb-muted" style="font-size:12px;margin:16px 0 0">Your coins are saved to this browser, so you can pick up where you left off. No account or password. <button type="button" class="lb-linkbtn" data-change>Change name or look</button> · <button type="button" class="lb-linkbtn" data-forget>Forget this device</button></p>`;
    }
    if (kind === 'shop') {
      html = `<span class="lb-tag">Market</span><h2><span class="lb-accent" style="background:${zone.accent || '#f97316'}"></span>${esc(zone.label)}</h2><p>Spend the coins you collect. Everything here gives a short boost.</p><div class="lb-actions"><button class="lb-btn" data-close>Back to the city</button></div>`;
    }
    if (kind === 'landmark' || kind === 'about' || kind === 'shop') html = html.replace(/<div class="lb-actions">/, shopHtml(zone) + '<div class="lb-actions">');
    panelEl.innerHTML = `<div class="lb-card lb-glass"><button class="lb-x" data-close aria-label="Close"><svg viewBox="0 0 24 24" class="lb-ico"><path d="M6 6l12 12M18 6L6 18"/></svg></button>${html}</div>`;
    panelEl.classList.remove('lb-hidden');
    if (quiet) { const c = panelEl.querySelector('.lb-card'); if (c) { c.style.animation = 'none'; c.scrollTop = prevScroll; } }
    panelEl.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closePanel));
    panelEl.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => transport.send({ t: 'buy', shop: zone.id, item: b.dataset.buy })));
    panelEl.querySelectorAll('[data-to]').forEach((b) => b.addEventListener('click', () => transport.send({ t: 'travel', to: b.dataset.to })));
    const f = panelEl.querySelector('[data-sign]');
    if (f) f.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = f.querySelector('input').value.trim();
      if (v) { transport.send({ t: 'sign', text: v }); f.querySelector('input').value = ''; }
    });
  }
  panelEl.addEventListener('pointerdown', (e) => { if (e.target === panelEl) closePanel(); });
  panelEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-board]'); if (b) transport.send({ t: 'board', to: b.dataset.board });
    if (e.target.closest('[data-change]')) { try { localStorage.removeItem('amegh-lobby-profile'); } catch {} location.reload(); return; }
    if (e.target.closest('[data-forget]')) { transport.send({ t: 'forget' }); closePanel(); }
  });
  function interact() {
    if (S.nearThief) { transport.send({ t: 'catch' }); return; }
    const z = S.nearZone;
    if (!z || S.me?.ride || S.me?.busRide) return;
    openPanel(z.kind, z);
  }

  // ---------- input ----------
  const KEYMAP = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
  const typing = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'); };
  function onKeyDown(e) {
    if (!S.joined) return;
    if (e.key === 'Escape') { if (S.mapOpen) toggleMap(false); else if (S.panel) closePanel(); else if (typing()) chatInput.blur(); return; }
    if (typing()) return;
    if (e.key === 'm' || e.key === 'M') { e.preventDefault(); toggleMap(); return; }
    if (S.panel || S.mapOpen) return;
    if (KEYMAP[e.code]) { S.keys.add(KEYMAP[e.code]); S.target = null; e.preventDefault(); return; }
    if (e.key === 'Enter' && S.nearZone) { e.preventDefault(); interact(); return; }
    if (e.key === 'Enter' || e.key === 't' || e.key === 'T') { e.preventDefault(); chatInput.focus(); return; }
    if (e.key === 'e' || e.key === 'E') { interact(); return; }
    if (e.key === 'u' || e.key === 'U') { toggleGear(1); return; }
    if (e.key === 'r' || e.key === 'R') { toggleGear(2); return; }
    if (e.key === '+' || e.key === '=' || e.key === '-' || e.key === '_') {
      S.zoomMul = Math.max(0.55, Math.min(1.6, S.zoomMul * (e.key === '-' || e.key === '_' ? 0.9 : 1.1)));
      resize(); return;
    }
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
    const cmd = v.match(/^\/pointbreak(?:\s+(\S+))?$/i);
    if (cmd) admin.command(cmd[1]);
    else if (v) transport.send({ t: 'chat', text: v });
    chatInput.value = '';
    chatInput.blur();
  });
  chatInput.addEventListener('keydown', (e) => e.stopPropagation());
  const emotesEl = $('.lb-emotes');
  let emoteTimer = 0;
  root.querySelector('[data-emote-toggle]').addEventListener('click', () => { emotesEl.classList.toggle('open'); clearTimeout(emoteTimer); if (emotesEl.classList.contains('open')) emoteTimer = setTimeout(() => emotesEl.classList.remove('open'), 6000); });
  root.querySelectorAll('[data-emote]').forEach((b) => b.addEventListener('click', () => { transport.send({ t: 'emote', e: +b.dataset.emote }); emotesEl.classList.remove('open'); }));
  root.querySelector('[data-act=scores]').addEventListener('click', () => S.joined && openPanel('scores'));
  promptEl.addEventListener('click', interact);

  const toWorld = (cx, cy) => {
    if (r3) { const q = r3.pick(cx, cy); if (q) return q; }
    const r = canvas.getBoundingClientRect();
    return [(cx - r.left) / S.zoom + S.cam.x - S.w / 2 / S.zoom, (cy - r.top) / S.zoom + S.cam.y - S.h / 2 / S.zoom];
  };
  canvas.addEventListener('contextmenu', (e) => { if (r3) e.preventDefault(); });
  canvas.addEventListener('pointerdown', (e) => {
    if (!S.joined) return;
    if (r3 && (e.button === 2 || e.shiftKey)) { S.orbit = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture?.(e.pointerId); return; } // right-drag (or shift-drag) turns the camera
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
    if (S.orbit) { r3?.orbit(e.clientX - S.orbit.x, e.clientY - S.orbit.y); S.orbit = { x: e.clientX, y: e.clientY }; return; }
    if (!S.pointerDown) return;
    const [x, y] = toWorld(e.clientX, e.clientY);
    S.target = { x, y };
  });
  const up = () => { S.pointerDown = false; S.orbit = null; };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  mini.addEventListener('pointerdown', () => { if (S.joined) toggleMap(true); });

  // ---------- full map ----------
  const mapEl = $('[data-map]'), mapCv = mapEl.querySelector('canvas'), mapCtx = mapCv.getContext('2d');
  let mapBase = null, mapTimer = 0, mapPlaces = [];
  const PLACE_KINDS = ['project', 'landmark', 'about', 'guestbook', 'leaderboard'];
  function drawMap() {
    const W = mapCv.width, H = mapCv.height, sx = W / WORLD.w, sy = H / WORLD.h, g = mapCtx;
    if (!mapBase) mapBase = buildMiniBase(W, H);
    g.drawImage(mapBase, 0, 0);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    // districts, quietly
    g.font = '600 15px ui-sans-serif,system-ui,sans-serif';
    for (const d of DISTRICTS) {
      const x = (d.x + d.w / 2) * sx, y = (d.y + d.h / 2) * sy;
      if (d.id === 'hills') { g.fillStyle = 'rgba(255,255,255,.55)'; g.fillText('Western Ghats', 1090, 120); continue; }
      g.fillStyle = 'rgba(255,255,255,.34)'; g.fillText(d.name, Math.max(70, Math.min(W - 70, x)), y);
    }
    g.fillStyle = 'rgba(255,255,255,.5)'; g.font = '600 18px ui-sans-serif,system-ui,sans-serif'; g.fillText('Arabian Sea', 105, 100);
    // bus stops and auto stands
    for (const z of ZONES) {
      const cx = (z.x + z.w / 2) * sx, cy = (z.y + z.h / 2) * sy;
      if (z.kind === 'busstop') { g.fillStyle = '#38bdf8'; g.strokeStyle = '#0b2a3c'; g.lineWidth = 1.5; g.fillRect(cx - 5, cy - 5, 10, 10); g.strokeRect(cx - 5, cy - 5, 10, 10); }
      else if (z.kind === 'stand') { g.fillStyle = '#facc15'; g.strokeStyle = '#3a2f00'; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, 6, 0, 7); g.fill(); g.stroke(); }
    }
    // places to visit, labelled without overlapping
    const placed = [];
    mapPlaces = [];
    const places = ZONES.filter((z) => PLACE_KINDS.includes(z.kind)).sort((a, b) => (a.small ? 1 : 0) - (b.small ? 1 : 0));
    g.font = '600 12px ui-sans-serif,system-ui,sans-serif';
    for (const z of places) {
      const cx = (z.x + z.w / 2) * sx, cy = (z.y + z.h / 2) * sy, label = z.label;
      g.fillStyle = z.accent; g.strokeStyle = '#111'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, z.small ? 5 : 7, 0, 7); g.fill(); g.stroke();
      const tw = g.measureText(label).width + 8, box = { x: cx - tw / 2, y: cy - 24, w: tw, h: 14 };
      mapPlaces.push({ z, cx, cy });
      if (placed.some((b) => box.x < b.x + b.w && box.x + box.w > b.x && box.y < b.y + b.h && box.y + box.h > b.y)) continue;
      placed.push(box);
      g.strokeStyle = 'rgba(10,12,20,.85)'; g.lineWidth = 4; g.strokeText(label, cx, cy - 17);
      g.fillStyle = '#fff'; g.fillText(label, cx, cy - 17);
    }
    // buses and people
    for (let i = 0; i < BUS.count; i++) { const st = busState(busNow(), i); g.fillStyle = '#e5e7eb'; g.strokeStyle = '#1d4ed8'; g.lineWidth = 2; g.fillRect(st.x * sx - 7, st.y * sy - 4, 14, 8); g.strokeRect(st.x * sx - 7, st.y * sy - 4, 14, 8); }
    for (const p of S.players.values()) { g.fillStyle = COLORS[p.color] || '#f97316'; g.strokeStyle = '#111'; g.lineWidth = 1.5; g.beginPath(); g.arc(p.rx * sx, p.ry * sy, 4.5, 0, 7); g.fill(); g.stroke(); }
    if (S.me) {
      const x = S.me.rx * sx, y = S.me.ry * sy;
      g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 13 + Math.sin(performance.now() / 300) * 2, 0, 7); g.stroke();
      g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); g.stroke();
      g.font = '700 12px ui-sans-serif,system-ui,sans-serif'; g.strokeStyle = 'rgba(10,12,20,.9)'; g.lineWidth = 4; g.strokeText('You', x, y + 24); g.fillStyle = '#fff'; g.fillText('You', x, y + 24);
    }
  }
  function toggleMap(open = !S.mapOpen) {
    S.mapOpen = open;
    mapEl.classList.toggle('lb-hidden', !open);
    clearInterval(mapTimer);
    if (open) { S.keys.clear(); S.target = null; closePanel(); drawMap(); mapTimer = setInterval(drawMap, 400); }
  }
  mapEl.querySelector('[data-map-close]').addEventListener('click', () => toggleMap(false));
  mapEl.addEventListener('pointerdown', (e) => { if (e.target === mapEl) toggleMap(false); });
  mapCv.addEventListener('click', (e) => {
    const r = mapCv.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * mapCv.width, py = ((e.clientY - r.top) / r.height) * mapCv.height;
    let best = null, bd = 26;
    for (const m of mapPlaces) { const d = Math.hypot(m.cx - px, m.cy - py); if (d < bd) { bd = d; best = m; } }
    if (!best) return;
    S.target = { x: best.z.door[0], y: best.z.door[1] };
    toggleMap(false);
    toast('Walking to ' + best.z.label);
  });

  // ---------- fog of war ----------
  const fogCanvas = document.createElement('canvas');
  fogCanvas.width = FOG.cols; fogCanvas.height = FOG.rows;
  const fogCtx = fogCanvas.getContext('2d');
  const fogImg = fogCtx.createImageData(FOG.cols, FOG.rows);
  let fogDirty = true;
  const cellAt = (x, y) => Math.floor(x / FOG.cell) + Math.floor(y / FOG.cell) * FOG.cols;
  function isExplored(x, y) { return S.explored[cellAt(x, y)] === 1; }
  function reveal(x, y) {
    const R = 5, cx = Math.floor(x / FOG.cell), cy = Math.floor(y / FOG.cell);
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      if (i * i + j * j > R * R) continue;
      const gx = cx + i, gy = cy + j;
      if (gx < 0 || gy < 0 || gx >= FOG.cols || gy >= FOG.rows) continue;
      const k = gx + gy * FOG.cols;
      if (!S.explored[k]) { S.explored[k] = 1; fogDirty = true; S.exploredDirty = true; }
    }
  }
  function saveFog(now) {
    if (!S.exploredDirty || now - S.exploredSaved < 4000) return;
    S.exploredDirty = false; S.exploredSaved = now;
    try { localStorage.setItem(FOG.key, Array.from(S.explored).join('')); } catch {}
  }
  function paintFog() {
    if (!fogDirty) return;
    fogDirty = false;
    for (let i = 0; i < S.explored.length; i++) {
      fogImg.data[i * 4] = 11; fogImg.data[i * 4 + 1] = 14; fogImg.data[i * 4 + 2] = 12;
      fogImg.data[i * 4 + 3] = S.explored[i] ? 0 : 225;
    }
    fogCtx.putImageData(fogImg, 0, 0);
  }

  canvas.addEventListener('wheel', (e) => {
    if (!S.joined || S.panel) return;
    e.preventDefault();
    S.zoomMul = Math.max(0.55, Math.min(1.6, S.zoomMul * (e.deltaY > 0 ? 0.92 : 1.08)));
    resize();
  }, { passive: false });

  // ---------- loop ----------
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = root.getBoundingClientRect();
    S.w = r.width; S.h = r.height;
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    S.dpr = dpr;
    S.baseZoom = Math.max(0.55, Math.min(1.15, Math.min(r.width / 1000, r.height / 680)));
    S.zoom = Math.max(0.4, Math.min(1.8, S.baseZoom * S.zoomMul));
    r3?.resize();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(root);
  resize();

  // Moves p along its ride. Returns true on the frame the ride ends.
  function stepRide(p, now) {
    const r = p.ride, q = Math.min(1, (now - r.t0) / r.dur);
    const e = 0.5 - 0.5 * Math.cos(Math.PI * q);
    let d = e * r.len, i = 0;
    while (i < r.segs.length - 1 && d > r.segs[i]) { d -= r.segs[i]; i++; }
    const [ax, ay] = r.path[i], [bx, by] = r.path[i + 1] || r.path[i];
    const f = r.segs[i] ? Math.min(1, d / r.segs[i]) : 1;
    p.rx = ax + (bx - ax) * f; p.ry = ay + (by - ay) * f;
    p.moving = false;
    if (Math.abs(bx - ax) > 0.5) r.dir = bx > ax ? 1 : -1;
    r.top = Math.abs(by - ay) > Math.abs(bx - ax) * 0.8;
    r.ang = Math.atan2(by - ay, bx - ax);
    if (q < 1 && now - r.dust > 60) { r.dust = now; S.fx.push({ kind: 'dust', x: p.rx - r.dir * 40, y: p.ry + 16, t0: now, dur: 650 }); }
    if (q >= 1) { p.rideLabel = r.label; p.ride = null; return true; }
    return false;
  }

  function update(dt, now) {
    const me = S.me;
    if (me && me.busRide) {
      S.keys.clear(); S.target = null;
      const br = me.busRide, st = busState(busNow(), br.bus);
      me.rx = st.x; me.ry = st.y;
      reveal(me.rx, me.ry);
      S.cam.x = me.rx; S.cam.y = me.ry;
      if (busNow() >= br.arriveAt) { me.busRide = null; me.rx = me.x; me.ry = me.y; toast('Arrived at ' + br.label); }
    } else if (me && me.ride) {
      S.keys.clear(); S.target = null;
      if (stepRide(me, now)) { me.rx = me.x; me.ry = me.y; toast('Arrived at ' + (me.rideLabel || 'your stop')); }
      reveal(me.rx, me.ry);
      S.cam.x = me.rx; S.cam.y = me.ry;
    } else if (me) {
      let vx = 0, vy = 0;
      if (S.keys.has('l')) vx -= 1;
      if (S.keys.has('r')) vx += 1;
      if (S.keys.has('u')) vy -= 1;
      if (S.keys.has('d')) vy += 1;
      if ((vx || vy) && r3) { const c = Math.cos(r3.yaw), sn = Math.sin(r3.yaw); [vx, vy] = [vx * c + vy * sn, vy * c - vx * sn]; } // keys are relative to the 3D camera
      if (!vx && !vy && S.target) {
        const dx = S.target.x - me.x, dy = S.target.y - me.y, d = Math.hypot(dx, dy);
        if (d < 6) S.target = S.pointerDown ? S.target : null;
        else { vx = dx / d; vy = dy / d; }
      }
      const len = Math.hypot(vx, vy);
      me.moving = false;
      if (len > 0 && !S.panel && !(me.hitUntil > performance.now())) {
        vx /= len; vy /= len;
        const step = SPEED * dt * (1 - 0.4 * elevation(me.x, me.y)) * (buffLeft('speed') > 0 ? BUFFS.speed.mul : 1);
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
        if (!c.pending && Math.hypot(c.x - me.x, c.y - me.y) < PLAYER_R + COIN_R + (c.v > 1 ? 4 : 0) + (buffLeft('magnet') > 0 ? BUFFS.magnet.reach - 10 : 0)) {
          c.pending = true; transport.send({ t: 'grab', id: c.id });
        }
      }
      const z = busStopNear(me.x, me.y, busNow()) || zoneAt(me.x, me.y) || stallZone(me.x, me.y);
      if (z !== S.nearZone) {
        S.nearZone = z;
        if (z) {
          const verb = z.kind === 'busstop' ? `Check the <b>bus</b> at ${esc(z.label.replace(' bus stop', ''))}` : z.kind === 'landmark' ? `Read about <b>${esc(z.label)}</b>` : z.kind === 'shop' ? `Shop at <b>${esc(z.label)}</b>` : z.kind === 'stand' ? 'Take an <b>auto</b> to another district' : z.kind === 'project' ? `Enter <b>${esc(z.label)}</b>` : z.kind === 'guestbook' ? 'Sign the <b>guestbook</b>' : z.kind === 'about' ? 'Have a Sulaimani with <b>Amegh</b>' : 'View the <b>scoreboard</b>';
          promptEl.innerHTML = `<span class="lb-key">E</span><span>${verb}</span>`;
          promptEl.classList.remove('lb-hidden');
        } else promptEl.classList.add('lb-hidden');
      }
      const dist = districtAt(me.x, me.y);
      if (dist?.id !== S.district?.id) {
        S.district = dist;
        if (dist) { $('[data-district]').textContent = dist.name; if (S.joined && S.districtSeen) toast(dist.name + ' · ' + dist.blurb, 2600); S.districtSeen = true; }
      }
      reveal(me.x, me.y);
      thiefPrompt();
      // camera
      const k = 1 - Math.exp(-dt * 8);
      S.cam.x += (me.x - S.cam.x) * k; S.cam.y += (me.y - S.cam.y) * k;
    }
    const hw = S.w / 2 / S.zoom, hh = S.h / 2 / S.zoom;
    S.cam.x = hw * 2 >= WORLD.w ? WORLD.w / 2 : Math.max(hw, Math.min(WORLD.w - hw, S.cam.x));
    S.cam.y = hh * 2 >= WORLD.h ? WORLD.h / 2 : Math.max(hh, Math.min(WORLD.h - hh, S.cam.y));

    const k = 1 - Math.exp(-dt * 12);
    for (const p of S.players.values()) {
      if (p.onBus) { const st = busState(busNow(), p.onBus.bus); p.rx = st.x; p.ry = st.y; if (busNow() >= p.onBus.arriveAt) { p.onBus = null; p.rx = p.tx; p.ry = p.ty; } continue; }
      if (p.ride) { if (stepRide(p, now)) { p.rx = p.tx; p.ry = p.ty; } continue; }
      const dx = p.tx - p.rx, dy = p.ty - p.ry;
      if (Math.hypot(dx, dy) > 300) { p.rx = p.tx; p.ry = p.ty; }
      else { p.rx += dx * k; p.ry += dy * k; }
      p.moving = Math.hypot(dx, dy) > 1.2;
    }
    S.fx = S.fx.filter((f) => now - f.t0 < f.dur);
    if (S.flash > 0) S.flash = Math.max(0, S.flash - dt * 2.2);
    if (r3 && S.joined) busHits();
  }
  // A moving city bus knocks over anyone it runs into (3D view): they are thrown aside, lie stunned for a moment and get up.
  // The throw is a real (short) step for you, within what the server allows; for everyone else it is only the picture.
  function busHits() {
    const nowB = busNow(), pn = performance.now();
    for (let i = 0; i < BUS.count; i++) {
      const st = busState(nowB, i);
      if (st.state !== 'move') continue;
      const c = Math.cos(st.ang), sn = Math.sin(st.ang);
      const test = (p, px, py) => {
        if (!p || p.hitUntil > pn || p.onBus || p.busRide || p.ride) return null;
        const dx = px - st.x, dy = py - st.y, lx = dx * c + dy * sn, ly = -dx * sn + dy * c;
        return Math.abs(lx) < 92 && Math.abs(ly) < 40 ? { ly } : null;
      };
      const me = S.me, h = me && test(me, me.x, me.y);
      if (h) {
        const side = h.ly >= 0 ? 1 : -1; let ux = c * 0.55 - sn * side, uy = sn * 0.55 + c * side; const ul = Math.hypot(ux, uy); ux /= ul; uy /= ul;
        const ox = me.x, oy = me.y;
        for (let k = 0; k < 4; k++) { const [nx, ny] = moveWithCollision(me.x, me.y, ux * 22, uy * 22); me.x = nx; me.y = ny; }
        me.rx = me.x; me.ry = me.y; S.target = null; S.keys.clear();
        me.fly = { t0: pn, dx: ox - me.x, dy: oy - me.y }; me.hitUntil = pn + 2600;
        S.flash = 0.35; toast('Knocked over by the bus!', 2400);
      }
      for (const p of S.players.values()) {
        const hp = test(p, p.rx, p.ry);
        if (hp) { p.fly = { t0: pn, dx: 0, dy: 0 }; p.hitUntil = pn + 2600; }
      }
    }
  }

  // ---------- town life: kids playing football on the beach ----------
  const KID_LOOKS = [[2, 4, 1], [1, 0, 3], [3, 2, 0], [0, 3, 2], [2, 1, 4], [1, 4, 0]];
  const KID_BASE = [[-100, -42], [-62, 8], [-112, 44], [100, 40], [64, -8], [112, -44]];
  const PASS = 1.5;
  function kidAt(i, t) {
    const [bx, by] = KID_BASE[i], cx = PITCH.x + PITCH.w / 2, cy = PITCH.y + PITCH.h / 2;
    return [cx + bx + Math.cos(t * 0.9 + i * 1.3) * 24, cy + by + Math.sin(t * 1.1 + i * 1.7) * 18];
  }
  function footballBall(t) {
    const k = Math.floor(t / PASS), f = (t / PASS) % 1, a = k % 6, b = (k * 5 + 1) % 6 === a ? (a + 3) % 6 : (k * 5 + 1) % 6;
    const [ax, ay] = kidAt(a, k * PASS), [bx, by] = kidAt(b, (k + 1) * PASS);
    const goal = k % 9 === 8, gx = (b >= 3 ? PITCH.x + 12 : PITCH.x + PITCH.w - 12), gy = PITCH.y + PITCH.h / 2;
    const tx = goal ? gx : bx, ty = goal ? gy : by;
    return { x: ax + (tx - ax) * f, y: ay + (ty - ay) * f, z: Math.sin(f * Math.PI) * (goal ? 22 : 14), goalAt: goal ? (k + 1) * PASS : -1 };
  }
  function pushNpcs(all, t, view) {
    pushEvents(all, t, view);
    // kids on the beach pitch: two teams of three and one ball
    const cx = PITCH.x + PITCH.w / 2, cy = PITCH.y + PITCH.h / 2;
    if (cx > view.x0 - 220 && cx < view.x1 + 220 && cy > view.y0 - 160 && cy < view.y1 + 160) {
      const ball = footballBall(t), cheering = ball.goalAt > 0 && (t - 0) % (PASS * 9) > PASS * 8.0;
      for (let i = 0; i < 6; i++) {
        const [x, y] = kidAt(i, t), d = Math.atan2(ball.y - y, ball.x - x), hop = cheering ? Math.abs(Math.sin(t * 9 + i)) * 7 : 0;
        all.push({ draw: (tt) => { ctx.save(); ctx.translate(x, y - hop); ctx.scale(0.74, 0.74); drawCharacter(ctx, 0, 0, KID_LOOKS[i], i < 3 ? '#ef4444' : '#3b82f6', d, !cheering, tt, i * 1.7, false); ctx.restore(); }, rx: x, ry: y });
      }
      all.push({ draw: () => {
        ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(ball.x + 2, ball.y + 3, 6, 2.4, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ball.x, ball.y - ball.z - 4, 5, 0, 7); ctx.fill();
        ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(ball.x + 1, ball.y - ball.z - 4, 2, 0, 7); ctx.fill();
      }, rx: ball.x, ry: ball.y + 2 });
    }
  }
  // ---------- timed events: the pooram at Thali Temple and the ATM robbery chase ----------
  const DRUM_LOOKS = [[2, 0, 0], [3, 3, 1], [1, 1, 3], [4, 4, 2], [2, 2, 0], [3, 0, 4], [1, 3, 1], [2, 4, 3]];
  function drawDrummer(dir, i, t, moving, inst) {
    ctx.scale(0.9, 0.9);
    drawCharacter(ctx, 0, 0, DRUM_LOOKS[i % 8], '#f4f4ee', dir > 0 ? 0 : Math.PI, moving, t, i * 1.3, false);
    ctx.fillStyle = '#d92d20'; ctx.beginPath(); ctx.moveTo(-8, -26); ctx.lineTo(-2, -26); ctx.lineTo(8, -6); ctx.lineTo(2, -6); ctx.closePath(); ctx.fill();
    ctx.scale(dir, 1);
    if (inst === 'kombu') {
      // a curved brass horn, raised and blown in phrases
      const up = Math.max(0, Math.sin(t * 0.9 + i)) * 6;
      ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(6, -22); ctx.quadraticCurveTo(30, -26 - up, 32, -46 - up); ctx.stroke();
      ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(32, -47 - up, 5, 0, 7); ctx.fill();
      return;
    }
    const hit = Math.sin(t * 18 + i * 1.7) * 0.5 + 0.5; // the sticks keep the beat
    ctx.fillStyle = '#7a4a24'; rr(ctx, 6, -12, 22, 12, 4); ctx.fill(); ctx.fillStyle = '#f1e2c4'; ctx.beginPath(); ctx.ellipse(28, -6, 3, 6, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#e8c070'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(4, -22); ctx.lineTo(26, -14 - hit * 8); ctx.stroke();
  }
  function drawFlagBearer(dir, k, t) {
    ctx.save(); ctx.scale(0.9, 0.9);
    drawCharacter(ctx, 0, 0, [2, 1, k], '#f4f4ee', dir > 0 ? 0 : Math.PI, false, t, k * 2.1, false);
    ctx.restore();
    ctx.strokeStyle = '#6a4a1a'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(10, -6); ctx.lineTo(10, -120); ctx.stroke();
    const wave = Math.sin(t * 5 + k);
    ctx.fillStyle = k ? '#16a34a' : '#d92d20'; ctx.beginPath(); ctx.moveTo(10, -118); ctx.quadraticCurveTo(26, -112 + wave * 4, 44 * dir, -108 + wave * 6); ctx.lineTo(10 + 30 * dir, -88 + wave * 3); ctx.lineTo(10, -92); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f5c542'; ctx.beginPath(); ctx.arc(10, -122, 3, 0, 7); ctx.fill();
  }
  function pushEvents(all, t, view) {
    const inView = (x, y, m = 220) => x > view.x0 - m && x < view.x1 + m && y > view.y0 - m && y < view.y1 + m * 0.6;
    const ps = pooramNow();
    if (ps.active) {
      for (const m of POORAM_CAST) {
        const pos = pooramAt(ps.into, m);
        if (!inView(pos.x, pos.y)) continue;
        all.push({ rx: pos.x, ry: pos.y + (m.kind === 'elephant' ? 2 : 0), draw: (tt) => {
          ctx.save(); ctx.translate(pos.x, pos.y);
          if (m.kind === 'elephant') { ctx.scale(pos.dir, 1); const bt = busNow() / 1000; drawElephant(ctx, tt, { k: m.k, moving: pos.moving, kuda: bt % 20 >= 12 && !pos.moving, kt: bt }); }
          else if (m.kind === 'drummer') drawDrummer(pos.dir, m.k, tt, pos.moving, m.inst);
          else drawFlagBearer(pos.dir, m.k, tt);
          ctx.restore();
        } });
      }
    }
    // PWD road works on the bus route: the crew comes, digs or patches, and goes; buses wait for them to finish
    const wkForce = qs.get('work') || S.st?.work, works = wkForce ? [{ x: 3600, y: 2027, ang: Math.PI / 2, kind: ['patch', 'leak'].includes(wkForce) ? wkForce : 'dig', w0: -1e9, w1: 1e12 }] : activeRoadworks(busNow()); // ?work=dig|patch|leak (or the admin) shows one
    for (const w of works) {
      if (!inView(w.x, w.y, 260)) continue;
      const tn = busNow() / 1000, fade = Math.max(0, Math.min(1, (tn - (w.w0 - 8)) / 5, (w.w1 + 8 - tn) / 5));
      all.push({ rx: w.x, ry: view.y0 + 0.5, draw: (tt) => drawRoadworkGround(ctx, tt, w, fade) }); // on the road, so under everything else
      all.push({ rx: w.x, ry: w.y + 20, draw: (tt) => drawRoadworkProps(ctx, tt, w, fade) });
    }
    // the ATM chase
    const cs = chaseState(busNow()), ct = forceChase ? (busNow() / 1000) % 45 : cs.t;
    S.chaseId = forceChase ? -2 : cs.id;
    const known = !forceChase && S.chase && S.chase.id === cs.id ? S.chase.tc : null;
    const a = chaseActors(ct, known);
    S.chaseNow = a.phase === 'idle' ? null : a;
    if (a.phase === 'idle') return;
    const flash = Math.floor(t * 4) % 2;
    const angs = (S.angs ||= new Map());
    // vehicles turn toward where the road goes, easing round the corners
    const turn = (key, target) => {
      const prev = angs.get(key);
      if (!prev) { angs.set(key, { a: target, t }); return target; }
      let d = target - prev.a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      prev.a += d * Math.min(1, (t - prev.t) * 7); prev.t = t; return prev.a;
    };
    const person = (pos, look, col, moving, extra) => {
      if (!inView(pos.x, pos.y)) return;
      all.push({ rx: pos.x, ry: pos.y, draw: (tt) => { ctx.save(); ctx.translate(pos.x, pos.y); ctx.scale(0.92, 0.92); drawCharacter(ctx, 0, 0, look, col, pos.dir > 0 ? 0 : Math.PI, moving, tt, 3.1, false); if (extra) extra(); ctx.restore(); } });
    };
    const th = a.thief, riding = a.state === 'run' || a.phase === 'alarm';
    if (inView(th.x, th.y)) {
      if (riding) {
        all.push({ rx: th.x, ry: th.y, draw: (tt) => { ctx.save(); ctx.translate(th.x, th.y - 6); drawBikeTop(ctx, tt, { ang: turn('thief', th.ang ?? 0), moving: a.phase === 'run', bag: true }); ctx.restore(); } });
      } else {
        // caught: off the bike, which lies where he left it, with the bag in his hand
        all.push({ rx: th.x - 30, ry: th.y - 4, draw: (tt) => { ctx.save(); ctx.translate(th.x - 30, th.y - 4); drawBikeTop(ctx, tt, { ang: turn('thief', th.ang ?? 0) + 0.5, rider: false }); ctx.restore(); } });
        person(th, [2, 0, 3], '#2b2b33', false, () => {
          ctx.fillStyle = '#8a5a2a'; rr(ctx, 8, -8, 14, 14, 4); ctx.fill(); ctx.fillStyle = '#f5c542'; ctx.font = '700 10px ui-sans-serif,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('\u20b9', 15, -1);
        });
      }
    }
    a.police.forEach((p, i) => {
      if (!inView(p.x, p.y)) return;
      all.push({ rx: p.x, ry: p.y, draw: (tt) => { ctx.save(); ctx.translate(p.x, p.y - 4); drawJeepTop(ctx, tt, { ang: turn('jeep' + i, p.ang ?? 0), moving: a.phase !== 'held', flash: (flash + i) % 2 === 0 }); ctx.restore(); } });
    });
  }
  // ---------- the churchyard: drifting mist, candle flames and now and then a ghost ----------
  const GHOST_LINES = ['A cold breeze moves through the graves', 'Something pale drifts between the stones', 'A faint bell, from a church with no bell-ringer', 'The candle flames all lean the same way'];
  function drawGhost(g, t) {
    const x = g.x + Math.sin(g.p * 4 + g.seed * 6) * 26, y = g.y - 8 - g.p * 64 + Math.sin(t * 1.6 + g.seed * 6) * 4;
    const bias = S.ghostBias || 0, fade = Math.pow(Math.sin(Math.PI * g.p), 0.8), flick = Math.sin(t * 13 + g.seed * 40) > 0.88 ? 0.3 : 1;
    const a = Math.min(0.85, (0.3 + 0.55 * bias) * fade * flick);
    ctx.save(); ctx.translate(x, y); ctx.globalAlpha = a;
    const halo = ctx.createRadialGradient(0, -20, 2, 0, -20, 30); halo.addColorStop(0, 'rgba(190,220,255,.4)'); halo.addColorStop(1, 'rgba(190,220,255,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, -20, 30, 0, 7); ctx.fill();
    // the classic ghost: a rounded head, a sheet that flares and ends in a wavy hem, two black oval eyes and an "oooh" mouth.
    // three variants: plain, a small one with its arms up, and a tall wobbly one with a wide-open mouth.
    const sc = g.kind === 1 ? 0.62 : g.kind === 2 ? 0.88 : 0.76, /* about the size of the characters */ tilt = Math.sin(t * 1.3 + g.seed * 9) * 0.07;
    ctx.scale(sc, sc * (g.kind === 2 ? 1.08 : 1)); ctx.rotate(tilt);
    const hw = 17, top = -52, hem = 4, wave = (k) => Math.sin(t * 4 + k * 1.7 + g.seed * 6) * 2.2;
    const body = () => {
      ctx.beginPath(); ctx.moveTo(-hw, hem);
      ctx.bezierCurveTo(-hw - 3, top + 14, -hw + 2, top, 0, top); ctx.bezierCurveTo(hw - 2, top, hw + 3, top + 14, hw, hem);
      const n = 5, w = (2 * hw) / n;
      for (let k = 0; k < n; k++) { const x1 = hw - (k + 1) * w, xm = hw - (k + 0.5) * w; ctx.quadraticCurveTo(xm, hem + 9 + wave(k), x1, hem + (k % 2 ? 1 : -1) * 1.5); }
      ctx.closePath();
    };
    // arms: stubby rounded sleeves of the sheet, hanging, or raised for a "boo"
    const arm = (side) => {
      ctx.save(); ctx.translate(side * (hw - 2), top + 26); ctx.rotate(side * (g.kind === 1 ? -2.3 : -0.55 + Math.sin(t * 2 + side) * 0.25));
      ctx.beginPath(); ctx.ellipse(0, 9, 6, 13, 0, 0, 7); ctx.fill(); ctx.restore();
    };
    ctx.fillStyle = 'rgba(244,250,255,.96)'; arm(-1); arm(1); body(); ctx.fill();
    const sh = ctx.createLinearGradient(-hw, 0, hw, 0); sh.addColorStop(0, 'rgba(255,255,255,.35)'); sh.addColorStop(1, 'rgba(120,160,210,.35)');
    ctx.fillStyle = sh; body(); ctx.fill();
    ctx.strokeStyle = 'rgba(190,220,255,.8)'; ctx.lineWidth = 1.4; body(); ctx.stroke();
    // face
    ctx.fillStyle = 'rgba(12,14,28,.92)';
    ctx.beginPath(); ctx.ellipse(-6.5, top + 20, 3.4, 5.4, 0, 0, 7); ctx.ellipse(6.5, top + 20, 3.4, 5.4, 0, 0, 7); ctx.fill();
    const mo = g.kind === 2 ? 8.5 : 5.5 + Math.sin(t * 3 + g.seed * 5) * 1.2;
    ctx.beginPath(); ctx.ellipse(0, top + 33, 4.2, mo, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(-7.4, top + 18, 1, 1.6, 0, 0, 7); ctx.ellipse(5.6, top + 18, 1, 1.6, 0, 0, 7); ctx.fill();
    ctx.restore();
  }
  function drawGraveyardLife(t, view) {
    const G = GRAVEYARD;
    if (G.x > view.x1 + 260 || G.x + G.w < view.x0 - 260 || G.y > view.y1 + 260 || G.y + G.h < view.y0 - 260) return;
    const wk = S.weather?.kind, dk = S.dark || 0;
    const bias = (qs.has('ghost') || S.st?.ghosts) ? 1 : Math.min(1, dk + (wk === 'fog' ? 0.35 : 0) + (wk === 'rain' || wk === 'storm' ? 0.15 : 0));
    S.ghostBias = bias;
    ctx.save();
    // mist lying low over the graves
    const mist = 0.07 + 0.3 * bias;
    for (let k = 0; k < 9; k++) {
      const px = G.x - 50 + ((k * 83 + t * (5 + (k % 3) * 3)) % (G.w + 100)), py = G.y + 30 + ((k * 37) % (G.h - 40)) + Math.sin(t * 0.4 + k) * 6;
      ctx.save(); ctx.translate(px, py); ctx.scale(1, 0.26);
      const m = ctx.createRadialGradient(0, 0, 4, 0, 0, 74); const q = mist * (0.55 + 0.45 * Math.sin(t * 0.3 + k * 1.7));
      m.addColorStop(0, `rgba(225,238,248,${q})`); m.addColorStop(1, 'rgba(225,238,248,0)');
      ctx.fillStyle = m; ctx.beginPath(); ctx.arc(0, 0, 74, 0, 7); ctx.fill(); ctx.restore();
    }
    // candles left on a few graves
    for (let i = 0; i < GRAVES.length; i += 5) {
      const gr = GRAVES[i], fl = 0.7 + 0.3 * Math.sin(t * 9 + i * 3) + (Math.sin(t * 23 + i) > 0.9 ? -0.3 : 0);
      ctx.fillStyle = '#f1e7c9'; ctx.fillRect(gr.x + 9, gr.y - 1, 3, 6);
      ctx.fillStyle = `rgba(255,190,80,${0.55 + 0.35 * fl})`; ctx.beginPath(); ctx.ellipse(gr.x + 10.5, gr.y - 4, 2, 3.4 * fl, 0, 0, 7); ctx.fill();
      const gl = ctx.createRadialGradient(gr.x + 10, gr.y - 3, 1, gr.x + 10, gr.y - 3, 22 + 14 * bias); gl.addColorStop(0, `rgba(255,190,90,${0.22 + 0.3 * bias})`); gl.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(gr.x + 10, gr.y - 3, 22 + 14 * bias, 0, 7); ctx.fill();
    }
    // the ghosts, if any are about
    const me = S.me;
    for (const gh of ghostsAt(busNow(), bias)) {
      drawGhost(gh, t);
      if (me && !S.ghostSeen?.has(gh.id) && Math.hypot(me.x - gh.x, me.y - gh.y) < 420) {
        (S.ghostSeen ||= new Set()).add(gh.id);
        toast(GHOST_LINES[Math.floor(hash01(gh.id, 31) * GHOST_LINES.length)], 3400);
      }
    }
    // a faint chill over the whole yard when someone walks in at night
    if (me && bias > 0.5 && me.x > G.x && me.x < G.x + G.w && me.y > G.y && me.y < G.y + G.h + 30) {
      ctx.fillStyle = `rgba(120,160,230,${0.07 * bias})`; ctx.fillRect(G.x - 40, G.y - 40, G.w + 80, G.h + 100);
    }
    ctx.restore();
  }
  // bunting over the temple road while the pooram is on, and the ATM alarm light
  function drawFestival(t, view) {
    if (pooramNow().active && view.x1 > 2540 && view.x0 < 3380 && view.y1 > 2600 && view.y0 < 2900) {
      const cols = ['#d92d20', '#f5c542', '#16a34a', '#2563eb', '#f97316'];
      for (const gy of [2644]) {
        ctx.strokeStyle = 'rgba(60,40,20,.7)'; ctx.lineWidth = 1.4;
        for (let x = 2574; x < 3344; x += 110) {
          const mx = x + 55;
          ctx.beginPath(); ctx.moveTo(x, gy); ctx.quadraticCurveTo(mx, gy + 26, x + 110, gy); ctx.stroke();
          for (let k = 1; k < 8; k++) { const q = k / 8, px = x + 110 * q, py = gy + 26 * 2 * q * (1 - q) + 0; ctx.fillStyle = cols[(k + (x / 110 | 0)) % 5]; ctx.beginPath(); ctx.moveTo(px - 5, py); ctx.lineTo(px + 5, py); ctx.lineTo(px, py + 13); ctx.closePath(); ctx.fill(); }
        }
        ctx.fillStyle = '#6a4a1a'; for (const px of [2574, 3344]) ctx.fillRect(px - 2, gy - 6, 4, 30);
      }
    }
    const a = S.chaseNow;
    if (a && (a.phase === 'alarm' || (a.phase === 'run' && a.thief.x > ATM.x - 400)) && view.x1 > ATM.x - 200 && view.x0 < ATM.x + 200 && view.y1 > ATM.y - 200 && view.y0 < ATM.y + 200) {
      const p = Math.floor(t * 4) % 2;
      const gr = ctx.createRadialGradient(ATM.x, ATM.y - 36, 4, ATM.x, ATM.y - 36, 90); gr.addColorStop(0, p ? 'rgba(255,60,50,.55)' : 'rgba(255,60,50,.2)'); gr.addColorStop(1, 'rgba(255,60,50,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(ATM.x, ATM.y - 36, 90, 0, 7); ctx.fill();
    }
  }
  // you can catch the thief by getting close to him and pressing E
  function thiefPrompt() {
    const a = S.chaseNow, me = S.me;
    const near = !!(a && me && !me.ride && !me.busRide && a.phase === 'run' && a.state === 'run' && Math.hypot(me.x - a.thief.x, me.y - a.thief.y) < CHASE.catchRange);
    if (near === !!S.nearThief) return;
    S.nearThief = near;
    if (near) { promptEl.innerHTML = '<span class="lb-key">E</span><span>Catch the <b>thief</b></span>'; promptEl.classList.remove('lb-hidden'); }
    else { S.nearZone = undefined; promptEl.classList.add('lb-hidden'); }
  }

  const busDir = [1, 1];
  function drawBusEntity(e, t) {
    let riders = 0;
    for (const p of S.players.values()) if (p.onBus && p.onBus.bus === e.bus) riders++;
    if (S.me?.busRide?.bus === e.bus) riders++;
    // side view on a mostly horizontal road; from above, rotated to the road, when it runs up or down the screen
    const dx = Math.cos(e.st.ang), dy = Math.sin(e.st.ang);
    const view = Math.abs(dy) > Math.abs(dx) * 0.8 ? 'top' : 'side';
    ctx.save(); ctx.translate(e.st.x, e.st.y + (view === 'top' ? 0 : 6));
    if (view === 'side') ctx.scale(busDir[e.bus], 1);
    drawBus(ctx, t, { moving: e.st.state === 'move', riders: Math.min(5, riders), view, ang: e.st.ang });
    ctx.restore();
  }

  function drawAvatar(p, t, isMe) {
    const col = COLORS[p.color] || '#fff';
    if (p.onBus || p.busRide) return; // inside the bus
    if (p.ride) { drawRickshaw(ctx, p, t, col); return; }
    if (isMe) {
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(p.rx, p.ry + 13, 19, 7, 0, 0, 7); ctx.stroke();
    }
    const blink = Math.floor(t * 0.6 + p.phase) % 7 === 0 && (t * 0.6 + p.phase) % 1 < 0.08;
    const raining = S.weather.kind === 'rain' || S.weather.kind === 'storm', gear = p.g || 0;
    drawCharacter(ctx, p.rx, p.ry, p.k, col, p.d ?? 1.57, p.moving, t, p.phase, blink, { gear, wet: raining && gear === 0 });
    if (gear === 1) drawUmbrella(ctx, p.rx, p.ry, t, col, p.moving);
    else if (raining && gear === 0) {
      // rain drips off a soaked character
      ctx.fillStyle = 'rgba(190,220,245,.8)';
      for (let k = 0; k < 2; k++) { const q = ((t * 1.6 + k * 0.5 + p.phase) % 1); ctx.beginPath(); ctx.arc(p.rx - 4 + k * 8, p.ry - 24 + q * 22, 1.3, 0, 7); ctx.fill(); }
    }
  }

  function drawLabel(p, t, isMe, at) {
    const x = at ? at[0] : p.rx, y = at ? at[1] : p.ry - 46;
    ctx.font = '600 11px ui-sans-serif,system-ui,sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const talking = p.bubble && performance.now() < p.bubble.until;
    // names only for you and for people within about half a screen; everyone else is just a character
    if (isMe || talking || Math.hypot(p.rx - S.cam.x, p.ry - S.cam.y) < 420) {
      const label = isMe ? 'You' : p.name, w = ctx.measureText(label).width + 12;
      ctx.fillStyle = 'rgba(0,0,0,.5)'; rr(ctx, x - w / 2, y - 8, w, 16, 8); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(label, x, y + 0.5);
    }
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
    // sea swell, running toward the shore
    if (view.x0 < 1250) {
      const y0 = Math.max(0, view.y0 - 40), y1 = Math.min(WORLD.h, view.y1 + 40);
      ctx.save();
      ctx.beginPath(); ctx.moveTo(-300, y0);
      for (let y = y0; y <= y1; y += 40) ctx.lineTo(coastX(y) - 14, y);
      ctx.lineTo(-300, y1); ctx.closePath(); ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,.24)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (let i = 0; i < 70; i++) {
        const wy = y0 + ((i * 83) % Math.max(1, y1 - y0)), reach = coastX(wy) + 100;
        const wx = ((i * 251 + t * 16) % reach) - 100;
        ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx + 22, wy - 8 + Math.sin(t + i) * 3, wx + 44, wy); ctx.stroke();
      }
      ctx.restore();
    }
    // river glints drifting downstream
    ctx.save(); ctx.strokeStyle = 'rgba(235,252,255,.38)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (const rv of RIVERS) {
      for (let i = 1; i < rv.pts.length; i++) {
        const [x1, y1] = rv.pts[i - 1], [x2, y2] = rv.pts[i];
        if (Math.max(x1, x2) < view.x0 || Math.min(x1, x2) > view.x1 || Math.max(y1, y2) < view.y0 - 100 || Math.min(y1, y2) > view.y1 + 100) continue;
        const len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len;
        for (let d = 0; d < len; d += 120) {
          const pos = (d + t * 20) % len, lat = (((d * 7 + i * 13) % 9) - 4) / 9 * rv.w * 0.5;
          const px = x1 + ux * pos - uy * lat, py = y1 + uy * pos + ux * lat;
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + ux * 18, py + uy * 18); ctx.stroke();
        }
      }
    }
    ctx.restore();
    // Mananchira Tank: ripples and the fountain
    for (const w of WATER) {
      if (w.id !== 'tank' || w.x > view.x1 || w.x + w.w < view.x0 || w.y > view.y1 || w.y + w.h < view.y0) continue;
      const fx = w.x + w.w / 2, fy = w.y + w.h / 2;
      ctx.save(); rr(ctx, w.x, w.y, w.w, w.h, w.r); ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5;
      for (let k = 0; k < 3; k++) { const q = ((t * 0.6 + k / 3) % 1); ctx.globalAlpha = 1 - q; ctx.beginPath(); ctx.ellipse(fx, fy, 30 + q * 90, 14 + q * 42, 0, 0, 7); ctx.stroke(); }
      ctx.restore();
      ctx.strokeStyle = 'rgba(235,252,255,.8)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * Math.PI * 2, hgt = 34 + Math.sin(t * 3 + k) * 6, sp = 22;
        ctx.beginPath(); ctx.moveTo(fx, fy - 14); ctx.quadraticCurveTo(fx + Math.cos(a) * sp * 0.5, fy - 14 - hgt, fx + Math.cos(a) * sp, fy - 6 + Math.sin(a) * 6); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(fx, fy - 14); ctx.lineTo(fx, fy - 40 - Math.sin(t * 4) * 4); ctx.stroke();
    }
    // houseboat drifting along the Chaliyar
    {
      const rv = RIVERS.find((r) => r.id === 'chaliyar'), pts = rv.pts;
      let total = 0; const segs = [];
      for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(l); total += l; }
      const span = total * 0.5, ph = (Math.sin(t * 0.045) * 0.5 + 0.5) * span + total * 0.2;
      let d = ph, i = 0; while (i < segs.length - 1 && d > segs[i]) { d -= segs[i]; i++; }
      const f = d / segs[i], hx = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, hy = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f + Math.sin(t * 1.3) * 2;
      if (hx > view.x0 - 160 && hx < view.x1 + 160 && hy > view.y0 - 120 && hy < view.y1 + 120) {
        const dir = Math.cos(t * 0.045) > 0 ? -1 : 1; // moving east (upstream) when the phase rises
        ctx.save(); ctx.translate(hx, hy); ctx.scale(dir, 1);
        ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(6, 24, 118, 14, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#5a3416';
        ctx.beginPath(); ctx.moveTo(-120, 2); ctx.quadraticCurveTo(-130, -16, -136, -22);
        ctx.lineTo(-100, 22); ctx.lineTo(100, 22); ctx.lineTo(136, -22); ctx.quadraticCurveTo(130, -16, 120, 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#c9a25e';
        ctx.beginPath(); ctx.moveTo(-84, 4); ctx.quadraticCurveTo(0, -52, 84, 4); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(90,52,22,.5)'; ctx.lineWidth = 2;
        for (let k = -3; k <= 3; k++) { ctx.beginPath(); ctx.moveTo(k * 22, 3); ctx.lineTo(k * 18, -26 + Math.abs(k) * 4); ctx.stroke(); }
        ctx.restore();
      }
    }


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
      rr(ctx, z.x - 10, z.y - 10, z.w + 20, z.h + 20, 14); ctx.stroke(); ctx.setLineDash([]);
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
    world.bottom(ctx, view);
    drawDynamic(t, view);

    const sky = skyAt(hourNow(), S.weather);
    S.dark = darkness(sky);
    const all = [...S.players.values()];
    if (S.me) all.push(S.me);
    // the two city buses are drawn in the same depth order as the people
    const nowBus = busNow();
    pushNpcs(all, t, view);
    for (let i = 0; i < BUS.count; i++) {
      const st = busState(nowBus, i);
      const dirx = Math.cos(st.ang);
      if (Math.abs(dirx) > 0.3) busDir[i] = dirx > 0 ? 1 : -1;
      all.push({ isBus: true, bus: i, st, rx: st.x, ry: st.y + 6 });
    }
    all.sort((a, b) => a.ry - b.ry);
    for (const p of all) if (p.rx > view.x0 - 100 && p.rx < view.x1 + 100 && p.ry > view.y0 && p.ry < view.y1) { if (p.isBus) drawBusEntity(p, t); else if (p.draw) p.draw(t); else drawAvatar(p, t, p === S.me); }
    drawFestival(t, view);
    drawGraveyardLife(t, view);
    world.top(ctx, view);
    // time of day: one moonlit tint over everything (lifted a little so the night is always readable)
    const dark = S.dark;
    drawTint(ctx, canvas, { rgb: sky.rgb.map((v) => Math.round(v + (255 - v) * 0.3)) });
    nightFx(ctx, dark, t, view, lights);
    fireflies(ctx, t, dark, view, TREES, S.weather);
    fireworks(ctx, Math.min(0.05, t - lastFw || 0.016), t, view, pooramNow().active, dark, 2860, 2600);
    lastFw = t;
    if (bp) drawBlueprint(ctx, view, bp);
    weatherFx(ctx, canvas, S.weather, Math.min(0.1, t - lastRender || 0.016), S.dpr);
    lastRender = t;
    updateSkyHud(performance.now());
    for (const p of all) if (!p.isBus && !p.draw && !p.onBus && !p.busRide && p.rx > view.x0 && p.rx < view.x1 && p.ry > view.y0 && p.ry < view.y1) drawLabel(p, t, p === S.me);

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
      } else if (f.kind === 'dust') {
        ctx.globalAlpha = (1 - q) * 0.45;
        ctx.fillStyle = '#e9dcb8';
        ctx.beginPath(); ctx.arc(f.x, f.y - q * 10, 5 + q * 12, 0, 7); ctx.fill();
      } else {
        ctx.font = `600 ${f.gold ? 22 : 16}px ui-sans-serif,system-ui,sans-serif`;
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.5)';
        ctx.strokeText(f.text, f.x, f.y - 20 - q * 30);
        ctx.fillStyle = f.gold ? '#fff3b0' : '#fcd34d'; ctx.fillText(f.text, f.x, f.y - 20 - q * 30);
      }
      ctx.globalAlpha = 1;
    }
    if (S.flash > 0) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = `rgba(0,0,0,${S.flash})`; ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    renderMini(performance.now());
  }

  let miniBase = null;
  function buildMiniBase(W, H) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    const sx = W / WORLD.w, sy = H / WORLD.h;
    // land coloured by elevation, with a little hillshade
    const img = g.createImageData(W, H), d = img.data;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const wx = (i + 0.5) / sx, wy = (j + 0.5) / sy, e = elevation(wx, wy);
      const lit = (elevation(wx - 40, wy - 40) - elevation(wx + 40, wy + 40)) * 3;
      let r, gg, b;
      if (wx < coastX(wy)) { r = 24; gg = 92; b = 140; }
      else if (e < 0.1) { r = 96; gg = 150; b = 70; }
      else if (e < 0.5) { const q = (e - 0.1) / 0.4; r = 96 - q * 52; gg = 150 - q * 62; b = 70 - q * 24; }
      else { const q = Math.min(1, (e - 0.5) / 0.4); r = 44 + q * 100; gg = 88 + q * 52; b = 46 + q * 80; }
      const o = (j * W + i) * 4;
      d[o] = Math.max(0, Math.min(255, r + lit * 60)); d[o + 1] = Math.max(0, Math.min(255, gg + lit * 60)); d[o + 2] = Math.max(0, Math.min(255, b + lit * 60)); d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    g.fillStyle = '#6aa844';
    for (const p of PADDY) g.fillRect(p.x * sx, p.y * sy, p.w * sx, p.h * sy);
    g.strokeStyle = '#2b7f8e'; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const rv of RIVERS) { g.lineWidth = Math.max(2, rv.w * sx * 1.6); g.beginPath(); rv.pts.forEach(([x, y], i) => (i ? g.lineTo(x * sx, y * sy) : g.moveTo(x * sx, y * sy))); g.stroke(); }
    g.strokeStyle = '#d8c08b'; g.lineWidth = 3;
    for (const [x1, y1, x2, y2] of PATHS) { g.beginPath(); g.moveTo(x1 * sx, y1 * sy); g.lineTo(x2 * sx, y2 * sy); g.stroke(); }
    g.fillStyle = '#2b8a9a';
    for (const w of WATER) rr(g, w.x * sx, w.y * sy, Math.max(4, w.w * sx), Math.max(3, w.h * sy), 2), g.fill();
    g.fillStyle = '#eadbb5'; g.beginPath(); g.arc(SPAWN.x * sx, SPAWN.y * sy, PLAZA_R * sx, 0, 7); g.fill();
    for (const z of ZONES) {
      g.fillStyle = z.kind === 'stand' ? '#facc15' : z.accent;
      if (z.kind === 'stand') { g.beginPath(); g.arc((z.x + z.w / 2) * sx, (z.y + z.h / 2) * sy, 3, 0, 7); g.fill(); }
      else { rr(g, z.x * sx, z.y * sy, Math.max(4, z.w * sx), Math.max(4, z.h * sy), 2); g.fill(); }
    }
    return c;
  }

  function renderMini(now) {
    const W = mini.width, H = mini.height, sx = W / WORLD.w, sy = H / WORLD.h;
    if (!miniBase) miniBase = buildMiniBase(W, H);
    mctx.drawImage(miniBase, 0, 0);
    paintFog();
    mctx.imageSmoothingEnabled = true;
    mctx.drawImage(fogCanvas, 0, 0, W, H);
    mctx.fillStyle = '#fcd34d';
    for (const c of S.coins.values()) {
      if (!isExplored(c.x, c.y)) continue;
      mctx.beginPath(); mctx.arc(c.x * sx, c.y * sy, c.v > 1 ? 3.5 : 2.2, 0, 7); mctx.fill();
    }
    for (const p of S.players.values()) {
      mctx.fillStyle = COLORS[p.color]; mctx.beginPath(); mctx.arc(p.rx * sx, p.ry * sy, 4, 0, 7); mctx.fill();
    }
    for (let i = 0; i < BUS.count; i++) { const st = busState(busNow(), i); mctx.fillStyle = '#38bdf8'; mctx.strokeStyle = '#fff'; mctx.lineWidth = 1.5; mctx.beginPath(); mctx.rect(st.x * sx - 4, st.y * sy - 3, 8, 6); mctx.fill(); mctx.stroke(); }
    if (S.me) {
      mctx.fillStyle = '#fff'; mctx.strokeStyle = '#000'; mctx.lineWidth = 2;
      mctx.beginPath(); mctx.arc(S.me.x * sx, S.me.y * sy, 5.5, 0, 7); mctx.fill(); mctx.stroke();
      const vw = (S.w / S.zoom) * sx, vh = (S.h / S.zoom) * sy;
      mctx.strokeStyle = 'rgba(255,255,255,.6)'; mctx.lineWidth = 1.5;
      mctx.strokeRect(S.cam.x * sx - vw / 2, S.cam.y * sy - vh / 2, vw, vh);
    }
    saveFog(now);
  }

  // ---------- the 3D view (?3d): three.js draws the world, this canvas becomes the overlay for names, bubbles and floating text ----------
  if (qs.has('3d') || qs.get('view') === '3d') {
    // a loading screen over everything until the 3D world is built (it is all made in code, so this is only the build time)
    const loader = document.createElement('div'); loader.className = 'lb-loader';
    loader.innerHTML = '<div class="lb-loader-card"><div class="lb-loader-title">Building Kozhikode</div><div class="lb-loader-step">Starting</div><div class="lb-loader-bar"><i></i></div><div class="lb-loader-pct">0%</div></div>';
    root.appendChild(loader);
    const stepEl = loader.querySelector('.lb-loader-step'), barEl = loader.querySelector('i'), pctEl = loader.querySelector('.lb-loader-pct');
    const onProgress = (p, label) => { barEl.style.width = Math.round(p * 100) + '%'; pctEl.textContent = Math.round(p * 100) + '%'; stepEl.textContent = label; };
    const closeLoader = () => { loader.classList.add('done'); setTimeout(() => loader.remove(), 600); };
    import('../lobby3d/index.js').then((m) => m.create3d({ root, S, data: ROOM, hourNow, pooramNow, onProgress, forced: Object.assign(forced3, { chase: forceChase, ghost: qs.has('ghost') || !!S.st?.ghosts, work: qs.get('work') || S.st?.work || null, collide: qs.has('collide') }) }))
      .then((r) => { r3 = r; if (qs.has('debug')) window.__lobby = { r3, S, ROOM }; root.classList.add('lb-3d'); resize(); requestAnimationFrame(() => requestAnimationFrame(closeLoader)); })
      .catch((e) => { console.warn('3D view failed, staying in 2D', e); stepEl.textContent = '3D is not available here, using the 2D view'; setTimeout(closeLoader, 1200); });
  }
  function render3d(t, dt) {
    const sky = skyAt(hourNow(), S.weather); S.dark = darkness(sky);
    r3.render(t, dt, busNow());
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    const all = [...S.players.values()]; if (S.me) all.push(S.me);
    for (const p of all) {
      if (p.onBus || p.busRide) continue;
      const [sx, sy, ok] = r3.project(p.rx, p.ry, 7.4);
      if (ok && sx > -80 && sx < S.w + 80 && sy > -80 && sy < S.h + 80) drawLabel(p, t, p === S.me, [sx, sy]);
    }
    const now = performance.now();
    for (const f of S.fx) {
      const q = (now - f.t0) / f.dur;
      ctx.globalAlpha = 1 - q * q; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (f.kind === 'emote') {
        const p = playerById(f.id); if (!p) continue;
        const [sx, sy] = r3.project(p.rx, p.ry, 7), s = q < 0.15 ? q / 0.15 * 1.3 : 1.3 - Math.min(0.3, (q - 0.15) * 2);
        ctx.font = `${Math.round(26 * s)}px system-ui,"Apple Color Emoji","Segoe UI Emoji",sans-serif`; ctx.fillText(f.text, sx + 30 + Math.sin(q * 8) * 4, sy - 20 - q * 46);
      } else if (f.kind === 'pop') {
        const [sx, sy] = r3.project(f.x, f.y, 2);
        ctx.font = `600 ${f.gold ? 22 : 16}px ui-sans-serif,system-ui,sans-serif`; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.5)';
        ctx.strokeText(f.text, sx, sy - 20 - q * 30); ctx.fillStyle = f.gold ? '#fff3b0' : '#fcd34d'; ctx.fillText(f.text, sx, sy - 20 - q * 30);
      }
      ctx.globalAlpha = 1;
    }
    updateSkyHud(performance.now());
    if (S.flash > 0) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(0,0,0,${S.flash})`; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    renderMini(performance.now());
  }
  function frame(now) {
    if (destroyed) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt, now);
    if (r3) render3d(now / 1000, dt); else render(now / 1000);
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

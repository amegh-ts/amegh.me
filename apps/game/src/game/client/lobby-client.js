// lobby-client.js
// Framework-agnostic client for the live Kozhikode lobby.
//   const game = mountLobby(element, { wsUrl: 'wss://lobby.amegh.me/lobby/ws' });
//   game.destroy();
// With no wsUrl (or demo: true) it runs a local room with simulated visitors.

import { createAdmin } from './admin-ui.js';
import * as ROOM from '../core/room-core.js';
import {
  WORLD, SPAWN, PLAYER_R, COIN_R, SPEED, COLORS, SKINS, HAIR_STYLES, HAIR_COLORS, EMOTES, ZONES, STANDS, WATER, PITCH, PLAZA_R, DISTRICTS, VIEWPOINT,
  moveWithCollision, randomWalkable, zoneAt, districtAt, BUS, BUS_STOPS, busState, busSchedule, busArrival, busStopNear, activeRoadworks, GRAVEYARD, GRAVES, ghostsAt, hash01, BUFFS, SHOPS, shopAt, POORAM, POORAM_CAST, pooramState, pooramAt, CHASE, ATM, chaseState, chaseActors, RoomCore,
} from '../core/room-core.js';
import { istHour, partOfDay, weatherLabel, skyAt, darkness } from '../core/sky.js';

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
  chai: { tag: 'Sulaimani Kada', text: 'A tea stall in the old Kozhikode style: sulaimani, lemon, mint and a pinch of salt, with something hot to go with it.' },
  bank: { tag: 'City Bank', text: 'A branch with an ATM out front. Keep an eye on the cash machine: now and then someone runs off with it.' },
  beypore: { tag: 'Beypore', text: 'Beypore is known for building uru, traditional wooden boats. Uru boats once carried Kozhikode halwa to the Gulf.' },
};

const BOT_NAMES = ['Anjali', 'Rahul', 'nikhil.dev', 'Sara', 'Kiran', 'Meera', 'Arjun', 'Fathima', 'Liam', 'Yuki', 'Devika', 'Omar'];
const BOT_LINES = [
  'hey everyone 👋', 'this map is wild', 'how did you build this??', 'the pooram is loud 🥁',
  'anyone seen a golden coin?', 'the sulaimani kada is a nice touch ☕', 'the beach at sunset though', 'racing you to the coins 🏃',
  'is this running on durable objects?', 'love Beypore', 'hi from Bangalore', 'ok I’m signing the guestbook',
  'Kozhikode vibes 🌴', 'who’s top of the scoreboard?',
];
const BOT_SIGNS = ['Greetings from Kochi 🌴', 'Came for the coins, stayed for the pooram', 'Best halwa on the map', 'Lovely little Kozhikode'];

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
            { id: 'g1', name: 'Meera', color: 4, text: 'Didn’t expect to find a whole city in a browser tab 😄', at: t - 86400e3 },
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
.lb-preview{width:96px;height:116px;flex:none}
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
.lb-cam{position:absolute;left:12px;bottom:84px;z-index:5;display:flex;gap:8px}
.lb-cam button{width:44px;height:44px;border-radius:50%;border:1px solid rgba(255,255,255,.2);background:rgba(20,20,20,.7);color:#fff;display:grid;place-items:center;padding:0}
.lb-enter{position:absolute;inset:0;z-index:80;display:grid;place-content:center;justify-items:center;gap:10px;padding-top:26vh;background:#101a24;overflow:hidden;transition:opacity .6s ease .15s}
.lb-enter.lb-hidden{display:none}
.lb-enter>.lb-enter-scene{position:absolute;inset:0;width:100%;height:100%;display:block}
.lb-enter>*:not(.lb-enter-scene){position:relative}
.lb-enter canvas.lb-enter-me{width:96px;height:116px;transition:transform .8s cubic-bezier(.3,.7,.2,1),opacity .6s ease}
.lb-enter-cap{font-size:14px;color:#f4ece0;min-height:20px;text-shadow:0 1px 8px rgba(0,0,0,.5);transition:opacity .25s}
.lb-enter-row{display:flex;align-items:center;gap:12px}
.lb-enter-bar{width:180px;height:3px;border-radius:2px;background:rgba(255,255,255,.2);overflow:hidden}
.lb-enter-bar i{display:block;height:100%;width:0;background:#ffc27a;transition:width .3s ease-out}
.lb-enter-pct{font-size:12px;color:rgba(244,236,224,.8);font-variant-numeric:tabular-nums;min-width:32px;text-align:right}
.lb-enter.go{opacity:0;pointer-events:none}
.lb-enter.go canvas.lb-enter-me{transform:translateY(-32px) scale(.82);opacity:0}
.lb-enter.go .lb-enter-cap,.lb-enter.go .lb-enter-row{opacity:0;transition:opacity .2s}
.lb-enter.go .lb-enter-scene{transform:scale(1.08);transition:transform .9s ease-out}
#lb-join-card{transition:opacity .25s ease,transform .25s ease}
.lb-overlay.lb-fade{pointer-events:none;background:transparent;transition:background-color .3s}
.lb-overlay.lb-fade .lb-card{opacity:0;transform:translateY(8px) scale(.98);transition:opacity .25s ease,transform .25s ease}
.lb-build{height:2px;border-radius:1px;background:rgba(255,255,255,.12);overflow:hidden;margin:-8px 0 16px}
.lb-build i{display:block;height:100%;width:0;background:var(--accent);transition:width .25s ease-out}
.lb-build.done{display:none}
@media (prefers-reduced-motion:reduce){.lb-enter canvas.lb-enter-me,.lb-enter,.lb-overlay.lb-fade .lb-card{transition-duration:.01s;transition-delay:0s}}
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

function rr(g, x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }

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



// Fog of war: 100px cells, remembered between visits.
const FOG = { cell: 150, cols: Math.ceil(WORLD.w / 150), rows: Math.ceil(WORLD.h / 150), key: 'amegh-lobby-explored-v3' };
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
    wsUrl: null, demo: undefined, siteUrl: '', exitHref: '/', ...opts,
  };
  const demo = o.demo ?? !o.wsUrl;

  if (!document.getElementById('lb-styles')) {
    const st = document.createElement('style'); st.id = 'lb-styles'; st.textContent = CSS; document.head.appendChild(st);
  }
  root.classList.add('lb-root');
  root.innerHTML = `
    <canvas class="lb-canvas" aria-label="Live multiplayer lobby"></canvas>
    <div class="lb-top">
      <div class="lb-pill lb-glass"><a href="${esc(o.exitHref)}"><b>Kozhikode</b><span class="lb-muted lb-sub"> / lobby</span></a></div>
      <div class="lb-pill lb-glass" title="Where you are, Kozhikode time and weather"><span class="lb-live" data-live></span><span><span data-online>–</span> online</span><span class="lb-muted lb-hide-sm">·</span><b class="lb-hide-sm" data-district>Mananchira Square</b><span class="lb-muted lb-hide-sm">·</span><span class="lb-hide-sm" data-sky>–</span></div>
    </div>
    <div class="lb-right">
      <div class="lb-buffs" data-buffs></div>
      <div class="lb-mini lb-glass" title="Open the full map (M)"><canvas width="400" height="266"></canvas></div>
      <div style="display:flex;gap:6px">
        <button class="lb-btn lb-glass" data-act="mute" title="Mute/unmute sound (M)"><svg viewBox="0 0 24 24" class="lb-ico" data-mute-ico><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg></button>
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
    if (forcePooram || (S.st?.pooramHold || 0) > busNow()) return base; // forced on, or just started by an admin: rain and night do not call it off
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
  let skyHudAt = 0;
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
    if (a.phase === 'alarm' && seen.alarm !== id) { seen.alarm = id; toast('Alarm at the bank ATM. A thief is running with the cash', 5200); }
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
  let autoEnter = false;
  if (isReturning && sameVisit) { S.profile = { name: String(saved.name).trim().slice(0, 16), ...pick, gear: saved.gear ?? 0 }; joinEl.classList.add('lb-hidden'); autoEnter = true; }
  const back = isReturning && !sameVisit;
  joinEl.innerHTML = `
    <form class="lb-card lb-glass">
      ${demo ? '<div class="lb-badge">Demo mode: other visitors are simulated</div>' : ''}
      ${back ? `<h2>Back in Kozhikode</h2>
      <p>${lastSeen ? `You have <b>${lastSeen.wallet} coins</b> to spend and ${lastSeen.score} collected in all, from ${lastSeen.visits} visit${lastSeen.visits === 1 ? '' : 's'}. Last here ${ago(Date.now() - lastSeen.at)}.` : 'Your progress on this device is saved.'} Carry on where you left off, or start as someone new.</p>`
      : `<h2>Walk around Kozhikode</h2>
      <p>Meet whoever else is here right now, collect coins, ride the bus and leave a note in the guestbook.</p>`}
      <label class="lb-label" for="lb-name">Your name</label>
      <input id="lb-name" class="lb-field" maxlength="16" placeholder="For example Priya" value="${esc(saved?.name || '')}" autocomplete="nickname" required>
      <div class="lb-look">
        <canvas class="lb-preview" width="192" height="232" aria-label="Your character"></canvas>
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
      <div class="lb-build" data-build><i></i></div>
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
  // The character is the one thing that stays on screen from the form to the world: it breathes and blinks while you choose, then walks in
  // place, turning its back to you, while the world finishes building, and fades out as the world appears.
  const entryEl = document.createElement('div'); entryEl.className = 'lb-enter lb-hidden'; entryEl.setAttribute('aria-live', 'polite');
  entryEl.innerHTML = '<canvas class="lb-enter-scene" aria-hidden="true"></canvas><canvas class="lb-enter-me" width="192" height="232" aria-hidden="true"></canvas><div class="lb-enter-cap">Building Kozhikode</div><div class="lb-enter-row"><div class="lb-enter-bar"><i></i></div><span class="lb-enter-pct">0%</span></div>';
  root.appendChild(entryEl);
  const entryCtx = entryEl.querySelector('.lb-enter-me').getContext('2d'), sceneEl = entryEl.querySelector('.lb-enter-scene'), pctEl = entryEl.querySelector('.lb-enter-pct'), capEl = entryEl.querySelector('.lb-enter-cap'), entryBar = entryEl.querySelector('.lb-enter-bar i'), buildBar = joinEl.querySelector('[data-build] i');
  const ENTRY = { active: false, built: false, joined: false, turn: Math.PI / 2, since: 0 };
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function drawPreview(t = 0) {
    if (ENTRY.active) drawScene(t);
    const g = ENTRY.active ? entryCtx : previewCtx, blink = (t % 3.6) < 0.12;
    g.clearRect(0, 0, 192, 232);
    // turn from facing you to walking away, eased
    ENTRY.turn += ((ENTRY.active && !calm ? -Math.PI / 2 : Math.PI / 2) - ENTRY.turn) * 0.06;
    g.save(); g.scale(4, 4);
    drawCharacter(g, 24, 38, [pick.skin, pick.hair, pick.hc], COLORS[pick.color], ENTRY.turn, ENTRY.active && !calm, t, 0, blink);
    g.restore();
  }

  // The backdrop of the entry stage: a dusk road out of Kozhikode, palms sliding past as the character walks toward the sea.
  function drawScene(t) {
    const W = sceneEl.clientWidth, H = sceneEl.clientHeight, dp = Math.min(window.devicePixelRatio || 1, 1.5);
    if (!W || !H) return;
    if (sceneEl.width !== Math.round(W * dp)) { sceneEl.width = Math.round(W * dp); sceneEl.height = Math.round(H * dp); }
    const g = sceneEl.getContext('2d'); g.setTransform(dp, 0, 0, dp, 0, 0);
    const hz = H * 0.42, cx = W / 2, sp = calm ? 0 : t;
    const sky = g.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, '#1b2740'); sky.addColorStop(0.55, '#7a4a62'); sky.addColorStop(1, '#f0a35e'); g.fillStyle = sky; g.fillRect(0, 0, W, hz + 1);
    const sun = g.createRadialGradient(cx, hz, 0, cx, hz, Math.min(W, H) * 0.42); sun.addColorStop(0, 'rgba(255,226,170,.95)'); sun.addColorStop(0.18, 'rgba(255,190,120,.55)'); sun.addColorStop(1, 'rgba(255,150,90,0)'); g.fillStyle = sun; g.fillRect(0, 0, W, hz + 1);
    // the sea at the horizon, with a glitter path under the sun
    const sea = g.createLinearGradient(0, hz, 0, hz + H * 0.1); sea.addColorStop(0, '#c9806a'); sea.addColorStop(1, '#2d4057'); g.fillStyle = sea; g.fillRect(0, hz, W, H * 0.1);
    g.fillStyle = 'rgba(255,226,170,.7)'; for (let i = 0; i < 14; i++) { const y = hz + 3 + i * (H * 0.1 - 6) / 14, w = (10 + i * 5) * (0.6 + 0.4 * Math.sin(sp * 2 + i * 1.7)); g.fillRect(cx - w / 2, y, w, 1.5); }
    // ground either side of the road
    const gr = g.createLinearGradient(0, hz + H * 0.1, 0, H); gr.addColorStop(0, '#26382f'); gr.addColorStop(1, '#10181a'); g.fillStyle = gr; g.fillRect(0, hz + H * 0.1, W, H);
    // the road: a trapezoid toward the vanishing point, with dashes streaming toward you
    const y0 = hz + H * 0.1, rw0 = 14, rw1 = W * 0.42;
    g.fillStyle = '#2a2d33'; g.beginPath(); g.moveTo(cx - rw0, y0); g.lineTo(cx + rw0, y0); g.lineTo(cx + rw1, H); g.lineTo(cx - rw1, H); g.closePath(); g.fill();
    for (let k = 0; k < 9; k++) {
      const z0 = ((k + sp * 0.9) % 9) / 9, z1 = z0 + 0.045, f = (z) => z * z, ya = y0 + (H - y0) * f(z0), yb = y0 + (H - y0) * f(z1), wa = 0.5 + 5 * f(z0), wb = 0.5 + 5 * f(z1);
      g.fillStyle = 'rgba(240,226,190,' + (0.15 + 0.6 * z0).toFixed(2) + ')'; g.beginPath(); g.moveTo(cx - wa, ya); g.lineTo(cx + wa, ya); g.lineTo(cx + wb, yb); g.lineTo(cx - wb, yb); g.closePath(); g.fill();
    }
    // palms along both verges, nearer ones bigger, wrapping so the road seems endless
    for (let side = -1; side <= 1; side += 2) for (let k = 0; k < 7; k++) {
      const z = ((k + sp * 0.9 + (side > 0 ? 0.5 : 0)) % 7) / 7, f = z * z, y = y0 + (H - y0) * f, x = cx + side * (rw0 + (rw1 - rw0) * f + 24 + 120 * f), sc = 0.12 + 1.5 * f;
      if (z < 0.04) continue; g.globalAlpha = Math.min(1, z * 6);
      g.strokeStyle = '#0b1114'; g.lineWidth = Math.max(1, 5 * sc); g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + side * 8 * sc, y - 60 * sc, x + side * 3 * sc, y - 120 * sc); g.stroke();
      const tx = x + side * 3 * sc, ty = y - 120 * sc; g.lineWidth = Math.max(1, 3 * sc);
      for (let l = 0; l < 6; l++) { const a = -Math.PI / 2 + (l - 2.5) * 0.62 + Math.sin(sp * 1.4 + k + l) * 0.04; g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx + Math.cos(a) * 30 * sc, ty + Math.sin(a) * 30 * sc - 10 * sc, tx + Math.cos(a) * 52 * sc, ty + Math.sin(a) * 52 * sc + 16 * sc); g.stroke(); }
      g.globalAlpha = 1;
    }
    // vignette keeps the eye on the centre
    const v = g.createRadialGradient(cx, H * 0.55, Math.min(W, H) * 0.35, cx, H * 0.55, Math.max(W, H) * 0.8); v.addColorStop(0, 'rgba(8,12,18,0)'); v.addColorStop(1, 'rgba(8,12,18,.55)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  }
  (function previewLoop() { if (S.joined && !ENTRY.active) return; drawPreview(performance.now() / 1000); requestAnimationFrame(previewLoop); })();
  function setBuild(p, label) {
    const pct = Math.round(p * 100) + '%'; entryBar.style.width = pct; buildBar.style.width = pct; pctEl.textContent = pct;
    if (label && !ENTRY.joined) capEl.textContent = ENTRY.built ? 'Joining the lobby' : label;
  }
  function startEntry() {
    if (ENTRY.active) return; ENTRY.active = true; ENTRY.since = performance.now();
    joinEl.classList.add('lb-fade'); entryEl.classList.remove('lb-hidden'); capEl.textContent = ENTRY.built ? 'Joining the lobby' : 'Building Kozhikode';
  }
  function finishEntry() {
    // wait for both: the world is built and the server has let you in; keep the character on screen at least a moment so it never flashes
    if (!ENTRY.active || !ENTRY.built || !ENTRY.joined) return;
    setTimeout(() => { entryEl.classList.add('go'); joinEl.classList.add('lb-hidden'); setTimeout(() => { entryEl.remove(); ENTRY.active = false; }, 900); }, Math.max(0, 700 - (performance.now() - ENTRY.since)));
  }
  window.__entry = { ENTRY, startEntry, finishEntry, setBuild };
  function syncLook() {
    joinEl.querySelectorAll('[data-group]').forEach((grp) => grp.querySelectorAll('[data-v]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.v === pick[grp.dataset.group]))));
  }
  joinEl.querySelectorAll('[data-group] [data-v]').forEach((b) => b.addEventListener('click', () => {
    pick[b.closest('[data-group]').dataset.group] = +b.dataset.v;
    syncLook();
  }));
  syncLook();
  joinEl.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = joinEl.querySelector('#lb-name').value.trim() || 'Visitor';
    S.profile = { name, ...pick, gear: saved?.gear ?? 0 };
    startEntry();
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
        ENTRY.joined = true; if (ENTRY.active) finishEntry(); else joinEl.classList.add('lb-hidden');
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
    getTime: () => (Number.isFinite(forcedTime) ? forcedTime : null),
    setTime: (h) => { forcedTime = h === null ? null : h; },
    isCollide: () => !!r3?.collide, toggleCollide: () => r3?.toggleCollide(),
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
  const muteBtn = root.querySelector('[data-act="mute"]');
  const muteIco = root.querySelector('[data-mute-ico]');
  function syncMuteBtn() { const on = !!r3?.muted; if (muteBtn) muteBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); if (muteIco) muteIco.innerHTML = on ? '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M22 9l-6 6"/><path d="M16 9l6 6"/>' : '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>'; }
  muteBtn?.addEventListener('click', () => { r3?.toggleMute?.(); syncMuteBtn(); });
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
    if (kind === 'stand') {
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
    } else if (kind === 'guestbook') {
      const list = [...S.guestbook].reverse();
      html = `<span class="lb-tag">${list.length} ${list.length === 1 ? 'note' : 'notes'}</span><h2>Guestbook</h2>
        <form class="lb-actions" data-sign style="margin:12px 0 16px;flex-wrap:nowrap"><input class="lb-field" style="margin:0" maxlength="80" placeholder="Leave a note" required><button class="lb-btn primary">Sign</button></form>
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
    if (kind === 'landmark' || kind === 'shop') html = html.replace(/<div class="lb-actions">/, shopHtml(zone) + '<div class="lb-actions">');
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
    if (r3 && (e.key === '[' || e.key === ']')) { r3.orbit(e.key === '[' ? 45 : -45); return; }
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
  const PLACE_KINDS = ['landmark', 'guestbook', 'leaderboard'];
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
    const R = 4, cx = Math.floor(x / FOG.cell), cy = Math.floor(y / FOG.cell);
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
        const step = SPEED * dt * (1 - 0.4 * ROOM.GEO.elevation(me.x, me.y)) * (buffLeft('speed') > 0 ? BUFFS.speed.mul : 1);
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
          const verb = z.kind === 'busstop' ? `Check the <b>bus</b> at ${esc(z.label.replace(' bus stop', ''))}` : z.kind === 'landmark' ? `Read about <b>${esc(z.label)}</b>` : z.kind === 'shop' ? `Shop at <b>${esc(z.label)}</b>` : z.kind === 'stand' ? 'Take an <b>auto</b> to another district' : z.kind === 'guestbook' ? 'Sign the <b>guestbook</b>' : 'View the <b>scoreboard</b>';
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

  // ---------- the churchyard: a ghost nearby gives a shiver ----------
  const GHOST_LINES = ['A cold breeze moves through the graves', 'Something pale drifts between the stones', 'A faint bell, from a church with no bell-ringer', 'The candle flames all lean the same way'];
  // you can catch the thief by getting close to him and pressing E
  function thiefPrompt() {
    const a = S.chaseNow, me = S.me;
    const near = !!(a && me && !me.ride && !me.busRide && a.phase === 'run' && a.state === 'run' && Math.hypot(me.x - a.thief.x, me.y - a.thief.y) < CHASE.catchRange);
    if (near === !!S.nearThief) return;
    S.nearThief = near;
    if (near) { promptEl.innerHTML = '<span class="lb-key">E</span><span>Catch the <b>thief</b></span>'; promptEl.classList.remove('lb-hidden'); }
    else { S.nearZone = undefined; promptEl.classList.add('lb-hidden'); }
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



  let miniBase = null; const elevation = (x, y) => ROOM.GEO.elevation(x, y);
  function buildMiniBase(W, H) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    const sx = W / WORLD.w, sy = H / WORLD.h;
    // the real land, sea and rivers, sampled on a coarse grid (the map is huge) and scaled up: land shaded by height, with a little hillshade
    const SW = Math.min(W, 320), SH = Math.round(SW * H / W), c0 = document.createElement('canvas'); c0.width = SW; c0.height = SH;
    const g0 = c0.getContext('2d'), img = g0.createImageData(SW, SH), d = img.data, G = ROOM.GEO, kx = WORLD.w / SW, ky = WORLD.h / SH;
    for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) {
      const wx = (i + 0.5) * kx, wy = (j + 0.5) * ky, e = elevation(wx, wy), o = (j * SW + i) * 4;
      let r, gg, b;
      if (G.seaDist(wx, wy) < 0) { r = 24; gg = 92; b = 140; }
      else if (G.riverDist(wx, wy) < 0) { r = 43; gg = 127; b = 142; }
      else {
        const lit = (elevation(wx - 120, wy - 120) - elevation(wx + 120, wy + 120)) * 3;
        if (e < 0.1) { r = 96; gg = 150; b = 70; } else if (e < 0.5) { const q = (e - 0.1) / 0.4; r = 96 - q * 52; gg = 150 - q * 62; b = 70 - q * 24; } else { const q = Math.min(1, (e - 0.5) / 0.4); r = 44 + q * 100; gg = 88 + q * 52; b = 46 + q * 80; }
        r += lit * 60; gg += lit * 60; b += lit * 60;
      }
      d[o] = Math.max(0, Math.min(255, r)); d[o + 1] = Math.max(0, Math.min(255, gg)); d[o + 2] = Math.max(0, Math.min(255, b)); d[o + 3] = 255;
    }
    g0.putImageData(img, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(c0, 0, 0, W, H);
    g.strokeStyle = '#d8c08b'; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const r of ROOM.ROADS) {
      if (!['motorway', 'trunk', 'primary', 'secondary'].includes(r.cls)) continue;
      g.lineWidth = r.cls === 'secondary' ? 1.2 : 2.2; g.beginPath(); r.pts.forEach(([x, y], i) => (i ? g.lineTo(x * sx, y * sy) : g.moveTo(x * sx, y * sy))); g.stroke();
    }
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
  // The game is 3D only. Without WebGL it cannot run, and says so.
  const webgl = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } })();
  const lowEnd = (navigator.hardwareConcurrency || 8) <= 4 || Math.min(screen.width, screen.height) < 700 || /Mobi|Android/i.test(navigator.userAgent);
  const quality = qs.get('quality') || (lowEnd ? 'low' : 'high');
  if (!webgl) {
    const msg = document.createElement('div'); msg.className = 'lb-loader'; msg.innerHTML = '<div class="lb-loader-card"><div class="lb-loader-title">This game needs WebGL</div><div class="lb-loader-step">Your browser or device has it turned off or does not support it. Try another browser, or turn on hardware acceleration.</div></div>'; root.appendChild(msg);
  } else {
    // no separate loading screen: the join form (or, when you are already in, the character) is what you look at while the world builds
    const stepEl = { set textContent(v) { capEl.textContent = v; } };
    const onProgress = (p, label) => setBuild(p, label);
    const closeLoader = () => { ENTRY.built = true; setBuild(1, 'Joining the lobby'); finishEntry(); };
    if (autoEnter) startEntry();
    import('../world/index.js').then((m) => m.create3d({ root, S, data: ROOM, hourNow, pooramNow, onProgress, quality, forced: Object.assign(forced3, { chase: forceChase, ghost: qs.has('ghost') || !!S.st?.ghosts, work: qs.get('work') || S.st?.work || null, collide: qs.has('collide') }) }))
            .then((r) => {
        r3 = r; try { syncMuteBtn(); } catch {} if (qs.has('debug')) window.__lobby = { r3, S, ROOM }; root.classList.add('lb-3d'); resize();
        // on a touch screen there is no right-drag: two small buttons turn the camera
        if (window.matchMedia?.('(pointer: coarse)').matches) {
          const cam = document.createElement('div'); cam.className = 'lb-cam';
          cam.innerHTML = '<button type="button" data-turn="-1" aria-label="Turn the camera left"><svg viewBox="0 0 24 24" class="lb-ico"><path d="M15 6l-6 6 6 6"/></svg></button><button type="button" data-turn="1" aria-label="Turn the camera right"><svg viewBox="0 0 24 24" class="lb-ico"><path d="M9 6l6 6-6 6"/></svg></button>';
          cam.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-turn]'); if (b) { e.stopPropagation(); r3.orbit(+b.dataset.turn * -45); } });
          root.appendChild(cam);
        } requestAnimationFrame(() => requestAnimationFrame(closeLoader)); })
      .catch((e) => { console.warn('3D view failed', e); stepEl.textContent = 'The 3D world could not start in this browser. Try another browser or reload.'; });
  }
  // the ATM chase as the game sees it (the 3D view draws the thief and the jeep; this keeps the catch prompt and the toasts in step)
  function chaseTick() {
    const cs = chaseState(busNow()), ct = forceChase ? (busNow() / 1000) % 45 : cs.t;
    S.chaseId = forceChase ? -2 : cs.id;
    const known = !forceChase && S.chase && S.chase.id === cs.id ? S.chase.tc : null;
    const a = chaseActors(ct, known);
    S.chaseNow = a.phase === 'idle' ? null : a;
    thiefPrompt();
  }
  // a ghost within sight gives a short shiver of a message, once each
  function ghostShiver() {
    const me = S.me; if (!me) return;
    const wk = S.weather?.kind, bias = (qs.has('ghost') || S.st?.ghosts) ? 1 : Math.min(1, (S.dark || 0) + (wk === 'fog' ? 0.35 : 0) + (wk === 'rain' || wk === 'storm' ? 0.15 : 0));
    for (const gh of ghostsAt(busNow(), bias)) {
      if (!S.ghostSeen?.has(gh.id) && Math.hypot(me.x - gh.x, me.y - gh.y) < 420) { (S.ghostSeen ||= new Set()).add(gh.id); toast(GHOST_LINES[Math.floor(hash01(gh.id, 31) * GHOST_LINES.length)], 3400); }
    }
  }
  function render3d(t, dt) {
    chaseTick(); ghostShiver();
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
    if (r3) render3d(now / 1000, dt);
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

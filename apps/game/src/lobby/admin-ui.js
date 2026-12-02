// admin-ui.js
// The hidden operator panel. Nothing in the page, the docs or the controls points at it: it only exists after the chat command
// is typed, and the server decides what is allowed (a client that fakes this gets silence).
//
// A small floating window with tabs: drag it by its header, collapse it to a pill so it never gets in the way of playing.
//   World     weather, time of day, where you are, how the game is drawn
//   Events    the pooram, the ATM chase, ghosts, road works
//   Economy   coins, boosts, prices, how often coins appear
//   Players   everyone in the room: bring, go to, give, mute, remove
//   Server    announcements, the guestbook and scoreboard, the audit log

const POS_KEY = 'amegh-lobby-admin-ui';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const CSS = `
.lb-adm{position:absolute;z-index:9;width:300px;max-height:min(80vh,600px);display:flex;flex-direction:column;font:12px/1.4 ui-sans-serif,system-ui,sans-serif;color:#e8e4da;background:rgba(18,17,15,.95);border:1px solid rgba(255,255,255,.14);border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.45);backdrop-filter:blur(6px)}
.lb-adm *{box-sizing:border-box}
.lb-adm-h{display:flex;align-items:center;gap:8px;padding:8px 10px;cursor:grab;user-select:none;touch-action:none}
.lb-adm-h b{flex:1;font-weight:600;letter-spacing:.01em}
.lb-adm-h button{all:unset;cursor:pointer;padding:2px 8px;border-radius:6px;color:#bdb8aa}
.lb-adm-h button:hover{background:rgba(255,255,255,.1);color:#fff}
.lb-adm-tabs{display:flex;gap:2px;padding:0 8px 6px;border-bottom:1px solid rgba(255,255,255,.08)}
.lb-adm-tabs button{all:unset;cursor:pointer;flex:1;text-align:center;padding:5px 2px;border-radius:7px;color:#a9a496;font-size:11px}
.lb-adm-tabs button:hover{background:rgba(255,255,255,.07);color:#fff}
.lb-adm-tabs button.on{background:rgba(217,164,65,.18);color:#f3d38a}
.lb-adm-b{overflow:auto;padding:10px;display:grid;gap:12px}
.lb-adm.min{width:auto}.lb-adm.min .lb-adm-b,.lb-adm.min .lb-adm-tabs{display:none}
.lb-adm h4{margin:0 0 5px;font-size:10px;font-weight:600;color:#9d988a;letter-spacing:.04em}
.lb-adm .row{display:flex;flex-wrap:wrap;gap:5px;align-items:center}
.lb-adm button.b,.lb-adm select,.lb-adm input{font:inherit;color:inherit;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);border-radius:7px;padding:4px 8px}
.lb-adm button.b{cursor:pointer}.lb-adm button.b:hover{background:rgba(255,255,255,.14)}
.lb-adm button.on{background:#d9a441;color:#1a1408;border-color:#d9a441}
.lb-adm button.danger{border-color:rgba(239,68,68,.5);color:#fca5a5}
.lb-adm input[type=text],.lb-adm input[type=password],.lb-adm input[type=number]{flex:1;min-width:0}
.lb-adm input[type=number]{width:70px;flex:none}
.lb-adm input[type=range]{padding:0;width:100%}
.lb-adm .rng{display:grid;gap:2px}.lb-adm .rng span{display:flex;justify-content:space-between;color:#c9c4b6}
.lb-adm .pl{display:flex;align-items:center;gap:5px;padding:4px 0;border-top:1px solid rgba(255,255,255,.07);flex-wrap:wrap}
.lb-adm .pl span{flex:1;min-width:90px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lb-adm .pl.muted span{color:#fca5a5}
.lb-adm .log{max-height:140px;overflow:auto;color:#a9a496;font-size:11px}
.lb-adm .hint{color:#9d988a;font-size:11px}
`;

const WEATHER = ['clear', 'cloudy', 'rain', 'storm', 'fog'];
const BUFFS = [['speed', 'Quick feet'], ['magnet', 'Coin magnet'], ['double', 'Double coins']];

export function createAdmin({ root, send, zones, getTime, setTime, is3d = () => false }) {
  let opening = false, el = null, st = { pooram: false, double: false }, data = { players: [], audit: [] }, authed = false, note = '', tab = 'world', sel = 'me';
  const saved = (() => { try { return JSON.parse(localStorage.getItem(POS_KEY)) || {}; } catch { return {}; } })();
  const pos = { x: saved.x ?? 12, y: saved.y ?? 150, min: !!saved.min };
  tab = saved.tab || 'world';
  const persist = () => { try { localStorage.setItem(POS_KEY, JSON.stringify({ ...pos, tab })); } catch {} };
  const a = (o) => send({ t: 'admin', ...o });
  const on = (v) => (v ? 'on' : '');

  function ensure() {
    if (el) return;
    const style = document.createElement('style'); style.textContent = CSS; root.appendChild(style);
    el = document.createElement('div'); el.className = 'lb-adm'; root.appendChild(el);
    for (const ev of ['keydown', 'keyup', 'pointerdown']) el.addEventListener(ev, (e) => e.stopPropagation());
    place();
  }
  function place() {
    const r = root.getBoundingClientRect();
    pos.x = Math.max(0, Math.min(pos.x, r.width - 60)); pos.y = Math.max(0, Math.min(pos.y, r.height - 40));
    el.style.left = pos.x + 'px'; el.style.top = pos.y + 'px'; el.classList.toggle('min', pos.min);
  }

  // ---- the tabs ----
  const tabs = {
    world() {
      const t = getTime(), hr = st.hour != null ? st.hour : null, cur = hr ?? t ?? 12;
      return `
      <div><h4>Weather (everyone)</h4><div class="row">${WEATHER.map((k) => `<button class="b" data-a="weather" data-kind="${k}">${k}</button>`).join('')}<button class="b" data-a="weather" data-kind="live">live</button></div></div>
      <div><h4>Time of day: ${hr != null ? 'set for everyone, ' + Math.floor(hr) + ':00' : t != null ? 'this screen only, ' + t + ':00' : 'live'}</h4>
        <input type="range" min="0" max="23" value="${Math.floor(cur)}" data-hour>
        <div class="row" style="margin-top:5px"><button class="b" data-a="hour-all">Set for everyone</button><button class="b" data-a="hour-me">This screen only</button><button class="b" data-a="hour-live">Live time</button></div></div>
      <div><h4>Go to</h4><div class="row"><select data-go style="flex:1">${zones.map((z) => `<option value="${esc(z.id)}">${esc(z.label)}</option>`).join('')}</select><button class="b" data-a="go">Go</button></div>
        <div class="row" style="margin-top:5px"><input type="number" data-x placeholder="x"><input type="number" data-y placeholder="y"><button class="b" data-a="tpxy">Go to x, y</button></div></div>
      <div><h4>How the game is drawn</h4><div class="row"><button class="b ${on(is3d())}" data-a="view" data-v="3d">3D</button><button class="b ${on(!is3d())}" data-a="view" data-v="2d">2D</button><button class="b" data-a="view" data-v="collide">Show collision boxes</button><button class="b" data-a="view" data-v="plan">Blueprint overlay</button></div><div class="hint">These reload the page for you only.</div></div>`;
    },
    events() {
      return `
      <div><h4>Pooram at Thali Temple</h4><div class="row"><button class="b" data-a="pooramNow">Start now</button><button class="b" data-a="pooramStop">Stop now</button><button class="b ${on(st.pooram)}" data-a="toggle" data-key="pooram">Keep it on</button></div></div>
      <div><h4>ATM robbery chase</h4><div class="row"><button class="b" data-a="chaseNow">Start now</button></div><div class="hint">A thief on a bicycle, a police jeep behind. Players can catch him for coins.</div></div>
      <div><h4>Churchyard ghosts</h4><div class="row"><button class="b ${on(st.ghosts)}" data-a="toggle" data-key="ghosts">Always haunted</button></div></div>
      <div><h4>Road works on the bus route</h4><div class="row">${[['', 'Off (random)'], ['dig', 'Dig'], ['patch', 'Patch'], ['leak', 'Burst pipe']].map(([k, l]) => `<button class="b ${on((st.work || '') === k)}" data-a="work" data-v="${k}">${l}</button>`).join('')}</div><div class="hint">Forces one at a fixed spot for everyone.</div></div>`;
    },
    economy() {
      const sec = (st.coinEvery || 1200) / 1000;
      return `
      <div><h4>Your coins</h4><div class="row"><button class="b" data-a="give" data-n="500">+500</button><button class="b" data-a="give" data-n="-500">-500</button><input type="number" data-wallet min="0" placeholder="set to"><button class="b" data-a="wallet">Set</button></div></div>
      <div><h4>Boosts (to ${sel === 'me' ? 'you' : 'the selected player'})</h4><div class="row">${BUFFS.map(([k, l]) => `<button class="b" data-a="buff" data-buff="${k}">${l} 2 min</button>`).join('')}</div></div>
      <div><h4>Coins on the map</h4><div class="row"><button class="b" data-a="spawn" data-n="10">Drop 10</button><button class="b" data-a="spawn" data-n="5" data-gold="1">Drop 5 gold</button><button class="b danger" data-a="clearcoins">Clear all</button></div></div>
      <div><h4>Rules for everyone</h4>
        <div class="row" style="margin-bottom:6px"><button class="b ${on(st.double)}" data-a="toggle" data-key="double">Coins x2</button></div>
        <label class="rng"><span>Shop prices <b>x${(st.priceMul || 1).toFixed(2)}</b></span><input type="range" min="0.25" max="4" step="0.25" value="${st.priceMul || 1}" data-set="priceMul"></label>
        <label class="rng"><span>A coin appears every <b>${sec.toFixed(1)} s</b></span><input type="range" min="0.3" max="10" step="0.1" value="${sec}" data-set="coinEvery" data-scale="1000"></label>
        <label class="rng"><span>Most coins at once <b>${st.maxCoins ?? 40}</b></span><input type="range" min="0" max="150" step="5" value="${st.maxCoins ?? 40}" data-set="maxCoins"></label>
        <label class="rng"><span>Chance a coin is gold <b>${Math.round((st.goldChance ?? 0.08) * 100)}%</b></span><input type="range" min="0" max="100" step="1" value="${Math.round((st.goldChance ?? 0.08) * 100)}" data-set="goldChance" data-scale="0.01"></label>
        <div class="row" style="margin-top:6px"><button class="b" data-a="defaults">Back to defaults</button></div></div>`;
    },
    players() {
      const row = (p) => `<div class="pl ${p.muted ? 'muted' : ''}"><span title="${esc(p.id)}">${esc(p.name)} · ${p.wallet} ${p.muted ? '(muted)' : ''}</span>
        <button class="b ${on(sel === p.id)}" data-a="select" data-id="${esc(p.id)}">Pick</button><button class="b" data-a="bring" data-id="${esc(p.id)}">Bring</button><button class="b" data-a="goto" data-id="${esc(p.id)}">Go to</button>
        <button class="b" data-a="give" data-to="${esc(p.id)}" data-n="100">+100</button><button class="b" data-a="mute" data-id="${esc(p.id)}" data-on="${p.muted ? 0 : 1}">${p.muted ? 'Unmute' : 'Mute'}</button><button class="b danger" data-a="kick" data-id="${esc(p.id)}">Kick</button></div>`;
      return `<div><h4>Players in the room <button class="b" data-a="list" style="padding:0 6px;margin-left:6px">Refresh</button></h4>${data.players.filter((p) => !p.me).map(row).join('') || '<span class="hint">Press refresh</span>'}</div>`;
    },
    server() {
      return `
      <div><h4>Announce to everyone</h4><div class="row"><input type="text" data-say maxlength="140" placeholder="Message"><button class="b" data-a="announce">Send</button></div></div>
      <div><h4>Guestbook and scoreboard</h4><div class="row"><button class="b danger" data-a="clearguestbook" data-confirm="Clear the whole guestbook?">Clear guestbook</button><button class="b danger" data-a="resetboard" data-confirm="Reset the all-time scoreboard?">Reset scoreboard</button></div></div>
      <div><h4>Audit log</h4><div class="log">${data.audit.slice().reverse().map((x) => `${new Date(x.at).toLocaleTimeString()} ${esc(x.who)} ${esc(x.action)}`).join('<br>') || 'Empty'}</div></div>
      <div class="row"><button class="b danger" data-a="revoke">Remove admin from this device</button></div>`;
    },
  };
  const TAB_NAMES = [['world', 'World'], ['events', 'Events'], ['economy', 'Economy'], ['players', 'Players'], ['server', 'Server']];

  function render() {
    ensure();
    const head = `<div class="lb-adm-h" data-drag><b>${authed ? 'Operator' : 'Sign in'}</b>${authed ? `<button data-min title="Collapse">${pos.min ? 'Open' : 'Hide'}</button>` : ''}<button data-x title="Close">Close</button></div>`;
    if (!authed) {
      el.innerHTML = head + `<div class="lb-adm-b"><div class="row"><input type="password" data-token placeholder="Token" autocomplete="off"><button class="b" data-signin>Go</button></div>${note ? `<div>${esc(note)}</div>` : ''}</div>`;
      bind(); return;
    }
    const keepScroll = el.querySelector('.lb-adm-b')?.scrollTop || 0;
    el.innerHTML = head + `<div class="lb-adm-tabs">${TAB_NAMES.map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('')}</div><div class="lb-adm-b">${tabs[tab]()}${note ? `<div class="hint">${esc(note)}</div>` : ''}</div>`;
    const b = el.querySelector('.lb-adm-b'); if (b) b.scrollTop = keepScroll;
    bind();
  }

  function bind() {
    const q = (s) => el.querySelector(s);
    q('[data-x]').onclick = () => { el.remove(); el = null; };
    const mb = q('[data-min]'); if (mb) mb.onclick = () => { pos.min = !pos.min; persist(); place(); render(); };
    const sg = q('[data-signin]'), tk = q('[data-token]');
    if (sg) { sg.onclick = () => a({ a: 'auth', token: tk.value }); tk.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') sg.onclick(); }; tk.focus(); }
    el.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; persist(); if (tab === 'players' || tab === 'server') a({ a: 'list' }); render(); }));
    // sliders that set one room-wide setting
    el.querySelectorAll('[data-set]').forEach((r) => {
      r.oninput = () => { const lab = r.closest('label')?.querySelector('b'); if (lab) lab.textContent = r.value; };
      r.onchange = () => a({ a: 'set', key: r.dataset.set, value: Number(r.value) * Number(r.dataset.scale || 1) });
    });
    const hr = q('[data-hour]'); if (hr) hr.oninput = () => { if (getTime() !== null) setTime(+hr.value); };
    const say = q('[data-say]'); if (say) say.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') q('[data-a=announce]').click(); };
    el.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => act(b)));
    const h = q('[data-drag]');
    h.onpointerdown = (e) => {
      if (e.target.closest('button')) return;
      const sx = e.clientX - pos.x, sy = e.clientY - pos.y;
      h.setPointerCapture(e.pointerId); h.style.cursor = 'grabbing';
      h.onpointermove = (m) => { pos.x = m.clientX - sx; pos.y = m.clientY - sy; place(); };
      h.onpointerup = () => { h.onpointermove = h.onpointerup = null; h.style.cursor = ''; persist(); };
    };
  }

  function act(b) {
    const d = b.dataset, q = (s) => el.querySelector(s), to = d.to || sel;
    if (d.confirm && !window.confirm(d.confirm)) return;
    switch (d.a) {
      case 'weather': a({ a: 'weather', kind: d.kind }); break;
      case 'hour-all': a({ a: 'set', key: 'hour', value: +q('[data-hour]').value }); setTime(null); break;
      case 'hour-me': setTime(+q('[data-hour]').value); a({ a: 'set', key: 'hour', value: null }); render(); break;
      case 'hour-live': setTime(null); a({ a: 'set', key: 'hour', value: null }); break;
      case 'go': a({ a: 'go', to: q('[data-go]').value }); break;
      case 'tpxy': a({ a: 'tpxy', x: q('[data-x]').value, y: q('[data-y]').value }); break;
      case 'view': {
        const u = new URL(location.href); for (const k of ['3d', 'collide', 'blueprint']) u.searchParams.delete(k); u.searchParams.delete('view');
        if (d.v === '3d') u.searchParams.set('3d', ''); else if (d.v === 'collide') { u.searchParams.set('3d', ''); u.searchParams.set('collide', ''); } else if (d.v === 'plan') u.searchParams.set('blueprint', '');
        location.href = u.toString(); break;
      }
      case 'toggle': a({ a: 'set', key: d.key, value: !st[d.key] }); break;
      case 'work': a({ a: 'set', key: 'work', value: d.v || null }); break;
      case 'pooramNow': case 'pooramStop': case 'chaseNow': case 'clearcoins': case 'clearguestbook': case 'resetboard': case 'revoke': case 'list': a({ a: d.a }); break;
      case 'give': a({ a: 'give', to: to === 'me' ? 'me' : to, n: +d.n }); break;
      case 'wallet': a({ a: 'wallet', to: sel, n: q('[data-wallet]').value }); break;
      case 'buff': a({ a: 'buff', to: sel, buff: d.buff, secs: 120 }); break;
      case 'spawn': a({ a: 'coins', n: +d.n, gold: !!d.gold }); break;
      case 'defaults': for (const [k, v] of [['priceMul', 1], ['coinEvery', 1200], ['maxCoins', 40], ['goldChance', 0.08], ['double', false]]) a({ a: 'set', key: k, value: v }); break;
      case 'select': sel = sel === d.id ? 'me' : d.id; render(); break;
      case 'bring': case 'goto': case 'kick': a({ a: d.a, id: d.id }); if (d.a === 'kick') setTimeout(() => a({ a: 'list' }), 300); break;
      case 'mute': a({ a: 'mute', id: d.id, on: d.on === '1' }); setTimeout(() => a({ a: 'list' }), 200); break;
      case 'announce': { const i = q('[data-say]'); if (i.value.trim()) { a({ a: 'announce', text: i.value }); i.value = ''; } break; }
    }
  }

  return {
    // chat command: "/pointbreak" or "/pointbreak <token>"
    command(token) { opening = true; send({ t: 'admin', a: 'auth', token: token || undefined }); },
    handle(m) {
      if (m.st) st = m.st;
      if (m.ok === true) { authed = true; note = ''; if (opening) { pos.min = false; persist(); } opening = false; a({ a: 'list' }); render(); if (el) place(); return; }
      if (m.ok === false) { opening = false; authed = false; note = m.note || (m.wait ? 'Too many tries. Wait a little' : m.need ? 'Enter the token' : ''); render(); return; }
      if (m.players) data = { players: m.players, audit: m.audit || [] };
      if (m.note) note = m.note;
      if (authed && el && !el.querySelector('input:focus')) render();
    },
    state(s) { st = s; if (authed && el && !el.querySelector('input:focus')) render(); },
  };
}

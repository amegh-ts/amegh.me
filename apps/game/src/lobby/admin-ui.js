// admin-ui.js
// The hidden operator panel. Nothing in the page, the docs or the controls points at it: it only exists after the
// chat command is typed, and the server decides what is allowed (a client that fakes this gets silence).
//
// A small floating window: drag it by its header, collapse it to a pill so it never gets in the way of playing.

const POS_KEY = 'amegh-lobby-admin-ui';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const CSS = `
.lb-adm{position:absolute;z-index:9;width:272px;max-height:min(78vh,560px);display:flex;flex-direction:column;font:12px/1.4 ui-sans-serif,system-ui,sans-serif;color:#e8e4da;background:rgba(18,17,15,.94);border:1px solid rgba(255,255,255,.14);border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.45);backdrop-filter:blur(6px)}
.lb-adm *{box-sizing:border-box}
.lb-adm-h{display:flex;align-items:center;gap:8px;padding:8px 10px;cursor:grab;user-select:none;touch-action:none}
.lb-adm-h b{flex:1;font-weight:600;letter-spacing:.01em}
.lb-adm-h button{all:unset;cursor:pointer;padding:2px 8px;border-radius:6px;color:#bdb8aa}
.lb-adm-h button:hover{background:rgba(255,255,255,.1);color:#fff}
.lb-adm-b{overflow:auto;padding:0 10px 10px;display:grid;gap:10px}
.lb-adm.min{width:auto}.lb-adm.min .lb-adm-b{display:none}
.lb-adm h4{margin:0 0 5px;font-size:10px;font-weight:600;color:#9d988a;text-transform:none;letter-spacing:.04em}
.lb-adm .row{display:flex;flex-wrap:wrap;gap:5px}
.lb-adm button.b,.lb-adm select,.lb-adm input{font:inherit;color:inherit;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);border-radius:7px;padding:4px 8px}
.lb-adm button.b{cursor:pointer}.lb-adm button.b:hover{background:rgba(255,255,255,.14)}
.lb-adm button.on{background:#d9a441;color:#1a1408;border-color:#d9a441}
.lb-adm input[type=text],.lb-adm input[type=password]{flex:1;min-width:0}
.lb-adm input[type=range]{padding:0;width:100%}
.lb-adm .pl{display:flex;align-items:center;gap:5px;padding:3px 0;border-top:1px solid rgba(255,255,255,.07)}
.lb-adm .pl span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lb-adm .log{max-height:90px;overflow:auto;color:#a9a496;font-size:11px}
`;

export function createAdmin({ root, send, zones, getTime, setTime }) {
  let opening = false, el = null, st = { pooram: false, double: false }, data = { players: [], audit: [] }, authed = false, note = '';
  const saved = (() => { try { return JSON.parse(localStorage.getItem(POS_KEY)) || {}; } catch { return {}; } })();
  const pos = { x: saved.x ?? 12, y: saved.y ?? 150, min: !!saved.min };
  const persist = () => { try { localStorage.setItem(POS_KEY, JSON.stringify(pos)); } catch {} };

  function ensure() {
    if (el) return;
    const style = document.createElement('style'); style.textContent = CSS; root.appendChild(style);
    el = document.createElement('div'); el.className = 'lb-adm'; root.appendChild(el);
    el.addEventListener('keydown', (e) => e.stopPropagation());
    el.addEventListener('keyup', (e) => e.stopPropagation());
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    place();
  }
  function place() {
    const r = root.getBoundingClientRect();
    pos.x = Math.max(0, Math.min(pos.x, r.width - 60)); pos.y = Math.max(0, Math.min(pos.y, r.height - 40));
    el.style.left = pos.x + 'px'; el.style.top = pos.y + 'px'; el.classList.toggle('min', pos.min);
  }

  function render() {
    ensure();
    const head = `<div class="lb-adm-h" data-drag><b>${authed ? 'Operator' : 'Sign in'}</b>${authed ? '<button data-min title="Collapse">' + (pos.min ? 'Open' : 'Hide') + '</button>' : ''}<button data-x title="Close">Close</button></div>`;
    if (!authed) {
      el.innerHTML = head + `<div class="lb-adm-b"><div class="row"><input type="password" data-token placeholder="Token" autocomplete="off"><button class="b" data-signin>Go</button></div>${note ? `<div>${esc(note)}</div>` : ''}</div>`;
      bind(); return;
    }
    const w = ['clear', 'cloudy', 'rain', 'storm', 'fog', 'live'];
    const spots = zones.map((z) => `<option value="${esc(z.id)}">${esc(z.label)}</option>`).join('');
    const t = getTime();
    el.innerHTML = head + `<div class="lb-adm-b">
      <div><h4>Weather (everyone)</h4><div class="row">${w.map((k) => `<button class="b" data-w="${k}">${k}</button>`).join('')}</div></div>
      <div><h4>Events and rules (everyone)</h4><div class="row"><button class="b ${st.pooram ? 'on' : ''}" data-tog="pooram">Pooram always on</button><button class="b ${st.double ? 'on' : ''}" data-tog="double">Coins x2</button></div></div>
      <div><h4>Time of day (this screen only): ${t === null ? 'live' : t + ':00'}</h4><input type="range" min="0" max="23" value="${t ?? 12}" data-time><div class="row" style="margin-top:5px"><button class="b" data-time-live>Live time</button></div></div>
      <div><h4>Coins</h4><div class="row"><button class="b" data-give="500">+500 me</button><button class="b" data-give="-500">-500 me</button><button class="b" data-spawn="10">Drop 10</button><button class="b" data-spawn="5g">Drop 5 gold</button><button class="b" data-clear>Clear</button></div></div>
      <div><h4>Go to</h4><div class="row"><select data-go style="flex:1">${spots}</select><button class="b" data-gobtn>Go</button></div></div>
      <div><h4>Announce</h4><div class="row"><input type="text" data-say maxlength="140" placeholder="Message to everyone"><button class="b" data-sayb>Send</button></div></div>
      <div><h4>Players <button class="b" data-list style="padding:0 6px;margin-left:6px">Refresh</button></h4>${data.players.map((p) => `<div class="pl"><span>${esc(p.name)} · ${p.wallet}</span><button class="b" data-bring="${esc(p.id)}">Bring</button><button class="b" data-gp="${esc(p.id)}">+100</button><button class="b" data-kick="${esc(p.id)}">Kick</button></div>`).join('') || '<span style="color:#9d988a">Press refresh</span>'}</div>
      <div><h4>Audit log</h4><div class="log">${data.audit.slice().reverse().map((a) => `${new Date(a.at).toLocaleTimeString()} ${esc(a.who)} ${esc(a.action)}`).join('<br>') || 'Empty'}</div></div>
      <div class="row"><button class="b" data-revoke>Remove admin from this device</button></div>
      ${note ? `<div>${esc(note)}</div>` : ''}</div>`;
    bind();
  }

  function bind() {
    const q = (s) => el.querySelector(s), all = (s, f) => el.querySelectorAll(s).forEach(f);
    const a = (o) => send({ t: 'admin', ...o });
    q('[data-x]').onclick = () => { el.remove(); el = null; };
    const mb = q('[data-min]'); if (mb) mb.onclick = () => { pos.min = !pos.min; persist(); place(); render(); };
    const sg = q('[data-signin]'), tk = q('[data-token]');
    if (sg) { sg.onclick = () => a({ a: 'auth', token: tk.value }); tk.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') sg.onclick(); }; tk.focus(); }
    all('[data-w]', (b) => (b.onclick = () => a({ a: 'weather', kind: b.dataset.w })));
    all('[data-tog]', (b) => (b.onclick = () => a({ a: b.dataset.tog, on: !st[b.dataset.tog] })));
    all('[data-give]', (b) => (b.onclick = () => a({ a: 'give', to: 'me', n: +b.dataset.give })));
    all('[data-spawn]', (b) => (b.onclick = () => a({ a: 'coins', n: parseInt(b.dataset.spawn, 10), gold: b.dataset.spawn.endsWith('g') })));
    const cl = q('[data-clear]'); if (cl) cl.onclick = () => a({ a: 'clearcoins' });
    const gb = q('[data-gobtn]'); if (gb) gb.onclick = () => a({ a: 'go', to: q('[data-go]').value });
    const sb = q('[data-sayb]'), si = q('[data-say]'); if (sb) { sb.onclick = () => { if (si.value.trim()) { a({ a: 'announce', text: si.value }); si.value = ''; } }; si.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') sb.onclick(); }; }
    const ls = q('[data-list]'); if (ls) ls.onclick = () => a({ a: 'list' });
    all('[data-bring]', (b) => (b.onclick = () => a({ a: 'bring', id: b.dataset.bring })));
    all('[data-gp]', (b) => (b.onclick = () => { a({ a: 'give', to: b.dataset.gp, n: 100 }); }));
    all('[data-kick]', (b) => (b.onclick = () => { a({ a: 'kick', id: b.dataset.kick }); setTimeout(() => a({ a: 'list' }), 300); }));
    const rv = q('[data-revoke]'); if (rv) rv.onclick = () => a({ a: 'revoke' });
    const tm = q('[data-time]'); if (tm) tm.oninput = () => setTime(+tm.value);
    if (tm) tm.onchange = () => render();
    const tl = q('[data-time-live]'); if (tl) tl.onclick = () => { setTime(null); render(); };
    // drag by the header
    const h = q('[data-drag]');
    h.onpointerdown = (e) => {
      if (e.target.closest('button')) return;
      const sx = e.clientX - pos.x, sy = e.clientY - pos.y;
      h.setPointerCapture(e.pointerId); h.style.cursor = 'grabbing';
      h.onpointermove = (m) => { pos.x = m.clientX - sx; pos.y = m.clientY - sy; place(); };
      h.onpointerup = () => { h.onpointermove = h.onpointerup = null; h.style.cursor = ''; persist(); };
    };
  }

  return {
    // chat command: "/pointbreak" or "/pointbreak <token>"
    command(token) { opening = true; send({ t: 'admin', a: 'auth', token: token || undefined }); },
    handle(m) {
      if (m.st) st = m.st;
      if (m.ok === true) { authed = true; note = ''; if (opening) { pos.min = false; persist(); } opening = false; render(); if (el) place(); return; }
      if (m.ok === false) { opening = false; authed = false; note = m.note || (m.wait ? 'Too many tries. Wait a minute' : m.need ? 'Enter the token' : ''); render(); return; }
      if (m.players) data = { players: m.players, audit: m.audit || [] };
      if (m.note) note = m.note;
      if (authed && el) render();
    },
    state(s) { st = s; if (authed && el) render(); },
  };
}

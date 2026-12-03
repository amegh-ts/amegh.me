import * as THREE from 'three';
// audio.js: positional pooram melam audio. Real CC-BY-SA audio file, WebAudio panner follows listener/camera.
// Heard only near the temple ground: full volume within about 15 units (1 unit = 10 px), fading linearly to silence by 90 units,
// duller with distance. Elsewhere on the map you hear nothing.

const POORAM_SRC = '/assets/audio/chenda-melam.ogg';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createLobbyAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, master = null, panner = null, gain = null, filter = null, buf = null, src = null;
  let muted = false, wanted = false, loading = null;

  try { muted = localStorage.getItem('amegh-lobby-muted') === '1'; } catch {}

  function ensure() {
    if (ctx || !AC) return ctx;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 1.6; master.connect(ctx.destination);
    // distance lowpass: far = muffled, near = bright
    filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 12000; filter.Q.value = 0.7;
    gain = ctx.createGain(); gain.gain.value = 0;
    panner = ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'linear';
    panner.refDistance = 25;      // full volume this close (the ground is about 78 units wide)
    panner.maxDistance = 110;     // silent from here on
    panner.rolloffFactor = 1;
    panner.coneInnerAngle = 360;
    gain.connect(filter); filter.connect(panner); panner.connect(master);
    return ctx;
  }

  async function load() {
    if (buf || loading || !AC) return loading;
    loading = (async () => {
      const c = ensure(); if (!c) return;
      const res = await fetch(POORAM_SRC);
      if (!res.ok) throw new Error('audio ' + res.status);
      const arr = await res.arrayBuffer();
      buf = await c.decodeAudioData(arr.slice(0));
    })().catch((e) => { console.warn('[audio] load failed', e); loading = null; });
    return loading;
  }

  function start() {
    if (!ctx || !buf || src) return;
    try {
      src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      src.connect(gain);
      src.start(0);
    } catch (e) { console.warn('[audio] start failed', e); src = null; }
  }

  function stop() {
    if (!src) return;
    try { src.stop(); } catch {}
    try { src.disconnect(); } catch {}
    src = null;
  }

  function resume() { try { ensure()?.resume?.(); } catch {} }

  function setMuted(v) {
    muted = !!v;
    try { localStorage.setItem('amegh-lobby-muted', muted ? '1' : '0'); } catch {}
    if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 1.6, ctx.currentTime, 0.05);
  }

  const unlock = () => { resume(); if (wanted) load().then(() => { if (wanted) start(); }); window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock); };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);

  return {
    get muted() { return muted; },
    toggle() { ensure(); setMuted(!muted); resume(); if (!muted && wanted) load().then(() => { if (wanted) start(); }); return muted; },
    resume,
    update(f) {
      const c = ensure(); if (!c) return;
      const cam = f.camera;
      if (cam) {
        const p = cam.position, d = new THREE.Vector3();
        cam.getWorldDirection(d);
        if (c.listener.positionX) {
          c.listener.positionX.value = p.x; c.listener.positionY.value = p.y; c.listener.positionZ.value = p.z;
          c.listener.forwardX.value = d.x; c.listener.forwardY.value = d.y; c.listener.forwardZ.value = d.z;
          c.listener.upX.value = 0; c.listener.upY.value = 1; c.listener.upZ.value = 0;
        } else if (c.listener.setPosition) {
          c.listener.setPosition(p.x, p.y, p.z);
          c.listener.setOrientation?.(d.x, d.y, d.z, 0, 1, 0);
        }
      }
      const active = !!f.pooram?.active;
      wanted = active;
      if (active) {
        load().then(() => { if (wanted) start(); });
        // the sound comes from the chenda players: the middle of those who are out of the temple, wherever they are walking or standing
        let wx = 2975, wy = 2795, n = 0, sx = 0, sy = 0;
        for (const m of f.data?.POORAM_CAST || []) {
          if (m.kind !== 'drummer' || m.inst !== 'chenda') continue;
          const q = f.data.pooramAt(f.pooram.into, m); if (q.hidden) continue; sx += q.x; sy += q.y; n++;
        }
        if (n) { wx = sx / n; wy = sy / n; }
        wanted = n > 0; // no chenda out yet: silence
        const cx = wx * 0.1, cz = wy * 0.1, cy = (f.terrain?.heightAt ? f.terrain.heightAt(wx, wy) : 0) + 2.5;
        if (panner.positionX) { panner.positionX.value = cx; panner.positionY.value = cy; panner.positionZ.value = cz; }
        else panner.setPosition?.(cx, cy, cz);
        // acoustic feel: distance-based lowpass (farther = duller)
        if (cam) {
          const dx = cam.position.x - cx, dz = cam.position.z - cz;
          const dist = Math.sqrt(dx * dx + dz * dz);
          const t = clamp(dist / 110, 0, 1); // 0 at the melam, 1 where it fades out
          const cutoff = 12000 - t * 9500; // 12kHz near -> 2.5kHz at the edge
          filter.frequency.setTargetAtTime(cutoff, c.currentTime, 0.2);
        }
        if (c.state === 'suspended') { /* wait for gesture */ }
        gain.gain.setTargetAtTime(muted || !n ? 0 : 1.0, c.currentTime, 0.25);
      } else {
        if (gain) gain.gain.setTargetAtTime(0, c.currentTime, 0.3);
        if (src && gain && gain.gain.value < 0.01) stop();
      }
    },
    destroy() {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      stop();
      try { ctx?.close(); } catch {}
      ctx = null;
    },
  };
}

// lobby3d/index.js: the three.js renderer for the lobby. The game (state, rules, input, network, HUD) stays in lobby-client.js and
// room-core.js; this module only draws it: terrain, sky, buildings, people, vehicles and events, from the same data.
//
//   const r3 = await create3d({ root, S, data, hourNow, pooramNow, forced });
//   r3.render(t, dt, nowMs)     once per frame, after the game state has been updated
//   r3.project(xPx, yPx, h)     screen position (css px) of a point, for name tags and bubbles
//   r3.pick(sx, sy)             the world pixel under a screen point (click to walk)
import * as THREE from 'three';
import { K, clamp } from './util.js';
import { createLobbyAudio } from './audio.js';

export async function create3d({ root, S, data, hourNow, pooramNow, forced = {}, onProgress = () => {}, quality = 'high' }) {
  const low = quality === 'low'; // phones and weaker machines: a lower pixel ratio, no antialiasing, smaller shadow map, fewer leaves
  const dpr = Math.min(window.devicePixelRatio || 1, low ? 1.25 : 2);
  const renderer = new THREE.WebGLRenderer({ antialias: !low, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dpr);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const el = renderer.domElement; el.className = 'lb-canvas3d'; el.setAttribute('aria-hidden', 'true');
  el.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  root.insertBefore(el, root.firstChild);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 1.5, 1800);
  const audio = createLobbyAudio();
  const ctx = { THREE, scene, data, terrain: null, quality, audio };

  // ---- modules: each builds a group and updates it every frame. A module that fails to load is skipped, not fatal. ----
  const mods = [];
  // Each module is loaded, built and reported to the loader screen. We yield to the browser between them so the progress bar moves.
  const STEPS = [
    ['terrain', 'Shaping the land, the sea and the rivers', () => import('./terrain.js'), 14],
    ['bridges', 'Building the bridges', () => import('./bridges.js'), 4],
    ['nature', 'Growing trees and painting the sky', () => import('./nature.js'), 10],
    ['buildings', 'Raising temples, mosques, shops and the church', () => import('./buildings.js'), 30],
    ['characters', 'Dressing everyone', () => import('./characters.js'), 12],
    ['vehicles', 'Starting the buses and autos', () => import('./vehicles.js'), 10],
    ['events', 'Rehearsing the pooram', () => import('./events.js'), 12],
    ['physics', 'Switching on physics', () => import('./physics.js'), 12],
  ];
  let done = 0; const total = STEPS.reduce((a, s) => a + s[3], 0);
  const tick = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  for (const [name, label, importer, weight] of STEPS) {
    onProgress(done / total, label); await tick();
    try {
      const m = await importer(); const r = m.build(ctx); scene.add(r.group); mods.push({ name, ...r });
      if (r.ready) await Promise.race([r.ready, new Promise((res) => setTimeout(res, 15000))]); // e.g. the physics engine's wasm
    } catch (e) { console.warn('[lobby3d] ' + name + ' failed:', e); }
    done += weight;
  }
  onProgress(1, 'Ready');

  // The collision overlay (a dev tool): everything the game treats as solid, in red. Boxes are the solid objects (buildings, stalls, gate
  // pillars, trees, tank edges); flat red tiles are ground you cannot walk on (sea, rivers, steep hills, the map edge). Built the first
  // time it is switched on, then just shown and hidden.
  let collideG = null, collideOn = false;
  function setCollide(on) {
    collideOn = !!on;
    if (collideOn && !collideG) {
      collideG = new THREE.Group();
      const boxM = new THREE.MeshBasicMaterial({ color: '#ff2a2a', transparent: true, opacity: 0.4, depthWrite: false }), edgeM = new THREE.LineBasicMaterial({ color: '#ffb0b0' });
      for (const so of data.SOLIDS) {
        const g = new THREE.BoxGeometry(so.w * K, 3.2, so.h * K), b = new THREE.Mesh(g, boxM), cx = so.x + so.w / 2, cy = so.y + so.h / 2;
        b.position.set(cx * K, ctx.terrain.heightAt(cx, cy) + 1.6, cy * K); b.renderOrder = 30; b.userData.owner = so.owner; // each box is named for the object that owns it
        const e = new THREE.LineSegments(new THREE.EdgesGeometry(g), edgeM); e.position.copy(b.position); e.renderOrder = 31; collideG.add(b, e);
      }
      const CELL = 40, tiles = []; // ground that blocks walking
      for (let x = CELL / 2; x < data.WORLD.w; x += CELL) for (let y = CELL / 2; y < data.WORLD.h; y += CELL) if (data.blocked(x, y, data.PLAYER_R)) tiles.push([x, y]);
      const tg = new THREE.PlaneGeometry(CELL * K * 0.96, CELL * K * 0.96); tg.rotateX(-Math.PI / 2);
      const im = new THREE.InstancedMesh(tg, new THREE.MeshBasicMaterial({ color: '#ff5a2a', transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }), Math.max(1, tiles.length));
      const m4 = new THREE.Matrix4(); tiles.forEach(([x, y], i) => { m4.setPosition(x * K, Math.max(0.3, ctx.terrain.heightAt(x, y)) + 0.25, y * K); im.setMatrixAt(i, m4); });
      im.count = tiles.length; im.renderOrder = 29; im.frustumCulled = false; collideG.add(im);
      scene.add(collideG);
    }
    if (collideG) collideG.visible = collideOn;
    return collideOn;
  }
  if (forced.collide) setCollide(true);

  // ---- the camera: behind and above whoever you are, orbiting with the mouse or Q / E ----
  const cam = { yaw: 0, pitch: 0.78, dist: 68, fx: 0, fy: 0, fz: 0 };
  let w = 1, h = 1;
  function resize() {
    const r = root.getBoundingClientRect(); w = Math.max(2, r.width); h = Math.max(2, r.height);
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  resize();

  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), v3 = new THREE.Vector3();
  function pick(sx, sy) {
    const r = el.getBoundingClientRect();
    v2.set(((sx - r.left) / r.width) * 2 - 1, -((sy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v2, camera);
    // walk along the ray to where it meets the ground (the ground is not flat, so refine against its height)
    let y = cam.fy; const o = ray.ray.origin, d = ray.ray.direction;
    for (let i = 0; i < 4; i++) {
      if (Math.abs(d.y) < 1e-4) return null;
      const t = (y - o.y) / d.y; if (t < 0) return null;
      v3.copy(o).addScaledVector(d, t); y = ctx.terrain.heightAt(v3.x / K, v3.z / K);
    }
    return [v3.x / K, v3.z / K];
  }
  function project(x, y, hu = 0) {
    v3.set(x * K, ctx.terrain.heightAt(x, y) + hu, y * K).project(camera);
    return [(v3.x * 0.5 + 0.5) * w, (-v3.y * 0.5 + 0.5) * h, v3.z < 1];
  }

  let last = 0;
  function render(t, dt, nowMs) {
    const me = S.me;
    // focus follows the player smoothly, at the ground
    const tx = S.cam.x * K, tz = S.cam.y * K, ty = ctx.terrain.heightAt(S.cam.x, S.cam.y) + 2.4;
    const k = 1 - Math.pow(0.0005, dt);
    cam.fx += (tx - cam.fx) * k; cam.fz += (tz - cam.fz) * k; cam.fy += (ty - cam.fy) * k;
    if (Math.abs(tx - cam.fx) > 80 || Math.abs(tz - cam.fz) > 80) { cam.fx = tx; cam.fz = tz; cam.fy = ty; }
    const dist = cam.dist / clamp(S.zoomMul, 0.55, 1.8);
    const cp = Math.cos(cam.pitch), cx = cam.fx + Math.sin(cam.yaw) * dist * cp, cz = cam.fz + Math.cos(cam.yaw) * dist * cp;
    const groundUnderCam = ctx.terrain.heightAt(cx / K, cz / K) + 3;
    camera.position.set(cx, Math.max(cam.fy + Math.sin(cam.pitch) * dist, groundUnderCam), cz);
    camera.lookAt(cam.fx, cam.fy, cam.fz);
    camera.updateMatrixWorld();
    const f = {
      t, dt, nowMs, S, dark: S.dark || 0, weather: S.weather, pooram: pooramNow(), camera, hour: hourNow(), forced,
      focus: { x: cam.fx, y: cam.fy, z: cam.fz }, view: { x0: S.cam.x - 1400, x1: S.cam.x + 1400, y0: S.cam.y - 1100, y1: S.cam.y + 1100 }, yaw: cam.yaw,
    };
    for (const m of mods) { try { m.update?.(f); } catch (e) { if (!m.warned) { m.warned = true; console.warn('[lobby3d] ' + m.name + ' update:', e); } } }
    try { audio.update({ ...f, terrain: ctx.terrain, data }); } catch {}
    renderer.render(scene, camera);
    last = t;
  }

  return {
    el, render, resize, project, pick, camera, scene, ctx, audio,
    get collide() { return collideOn; },
    toggleCollide() { return setCollide(!collideOn); },
    setCollide,
    get muted() { return audio.muted; },
    toggleMute() { return audio.toggle(); },
    get yaw() { return cam.yaw; },
    orbit(dx, dy = 0) { cam.yaw -= dx * 0.006; cam.pitch = clamp(cam.pitch + dy * 0.004, 0.45, 1.35); },
    setYaw(v) { cam.yaw = v; },
    destroy() { try { audio.destroy(); } catch {} renderer.dispose(); el.remove(); },
  };
}

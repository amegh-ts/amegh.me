// physics.js: a small Rapier physics world beside the game. The game's movement rules stay in room-core (the server checks them);
// this layer is client-side play: a football you can kick, traffic cones, crates and coconuts you can knock about. People are
// kinematic bodies that push them; the ground is a heightfield, around the plaza, made from the same terrain as the picture.
import * as THREE from 'three';
import { K, mat, textTexture } from './util.js';

export function build(ctx) {
  const group = new THREE.Group(), D = ctx.data;
  let R = null, world = null, ready = false, acc = 0;
  const toys = [], people = new Map(); // people: id -> kinematic body
  const meshOf = new Map();

  const ballTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#f6f6f2'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#23252b'; for (const [x, y] of [[32, 32], [96, 32], [64, 64], [32, 96], [96, 96]]) { g.beginPath(); for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283 - 1.57; g.lineTo(x + Math.cos(a) * 15, y + Math.sin(a) * 15); } g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();

  function addToy(kind, xPx, yPx) {
    const x = xPx * K, z = yPx * K, y = ctx.terrain.heightAt(xPx, yPx);
    let m, desc, col;
    if (kind === 'ball') { m = new THREE.Mesh(new THREE.SphereGeometry(1.0, 20, 14), new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.6 })); desc = R.ColliderDesc.ball(1.0).setRestitution(0.62).setDensity(0.5).setFriction(0.6); }
    else if (kind === 'cone') {
      m = new THREE.Group(); const body = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.8, 12), mat('#f2641c')), band = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.46, 0.3, 12), mat('#fafafa')), base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 1.4), mat('#2b2b30'));
      body.position.y = 1.0; band.position.y = 0.85; base.position.y = 0.08; m.add(body, band, base);
      desc = R.ColliderDesc.cylinder(0.95, 0.5).setTranslation(0, 0.95, 0).setRestitution(0.3).setDensity(0.3).setFriction(0.7);
    } else if (kind === 'crate') { m = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 1.6), mat('#a77a3f')); desc = R.ColliderDesc.cuboid(0.8, 0.8, 0.8).setRestitution(0.15).setDensity(0.6).setFriction(0.8); }
    else { m = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 9), mat('#6b4a1a')); desc = R.ColliderDesc.ball(0.55).setRestitution(0.4).setDensity(0.5).setFriction(0.7); } // coconut
    m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const lift = kind === 'cone' ? 0 : kind === 'crate' ? 0.8 : kind === 'ball' ? 1.0 : 0.55;
    const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, y + lift + 0.05, z).setLinearDamping(kind === 'ball' ? 0.25 : 0.5).setAngularDamping(kind === 'ball' ? 0.3 : 0.8).setCcdEnabled(kind === 'ball'));
    world.createCollider(desc, body);
    m.position.set(x, y + lift, z); group.add(m);
    toys.push({ kind, body, m, home: { x, y: y + lift + 0.05, z }, away: 0, off: kind === 'cone' ? 0 : lift - (kind === 'cone' ? 0 : 0) });
  }

  async function init() {
    const mod = await import('@dimforge/rapier3d-compat'); R = mod.default || mod; await R.init();
    world = new R.World({ x: 0, y: -24, z: 0 });
    // ground: a heightfield over the play area around the plaza (40 px cells), from the same height function as the picture. The map is
    // far bigger than anything the toys reach, so only this window has a physics floor.
    const cell = 40, span = 4800, ox = Math.max(0, Math.round((D.SPAWN.x - span / 2) / cell) * cell), oy = Math.max(0, Math.round((D.SPAWN.y - span / 2) / cell) * cell);
    const nc = Math.floor(span / cell) + 1, nr = nc, hs = new Float32Array(nc * nr);
    for (let i = 0; i < nc; i++) for (let j = 0; j < nr; j++) hs[i * nr + j] = ctx.terrain.heightAt(ox + i * cell, oy + j * cell);
    const gb = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation((ox + (nc - 1) * cell / 2) * K, 0, (oy + (nr - 1) * cell / 2) * K));
    world.createCollider(R.ColliderDesc.heightfield(nr - 1, nc - 1, hs, { x: (nc - 1) * cell * K, y: 1, z: (nr - 1) * cell * K }).setFriction(0.9), gb);
    // toys: a football on the beach pitch, cones and crates at the plaza and the market, coconuts under the palms
    const P = D.PITCH; addToy('ball', P.x + P.w / 2, P.y + P.h / 2);
    for (let k = 0; k < 8; k++) addToy('cone', D.SPAWN.x - 230 + k * 18, D.SPAWN.y + 260);
    for (let k = 0; k < 5; k++) addToy('crate', D.SPAWN.x + 300 + (k % 3) * 20, D.SPAWN.y + 250 + Math.floor(k / 3) * 22);
    for (const t of D.treesNear(D.SPAWN.x - 1200, D.SPAWN.y - 900, D.SPAWN.x + 1200, D.SPAWN.y + 900).filter((q) => q.kind === 'palm').slice(0, 12)) addToy('coconut', t.x + 30, t.y + 20);
    ready = true;
  }
  const readyP = init().catch((e) => console.warn('[lobby3d] physics unavailable:', e));

  const q = new THREE.Quaternion();
  const update = (f) => {
    if (!ready) return;
    // people are kinematic bodies: me, and anyone within reach of a toy-sized area around me
    const me = f.S.me, near = (p) => me && Math.hypot(p.rx - me.rx, p.ry - me.ry) < 700;
    const list = []; if (me) list.push(['me', me]); for (const [id, p] of f.S.players) if (near(p) && !p.ride && !p.onBus) list.push([id, p]);
    const live = new Set(list.map((l) => l[0]));
    for (const [id, b] of people) if (!live.has(id)) { world.removeRigidBody(b); people.delete(id); }
    for (const [id, p] of list) {
      let b = people.get(id);
      if (!b) { b = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(p.rx * K, ctx.terrain.heightAt(p.rx, p.ry) + 2.8, p.ry * K)); world.createCollider(R.ColliderDesc.capsule(1.8, 1.0).setFriction(0.4), b); people.set(id, b); }
      b.setNextKinematicTranslation({ x: p.rx * K, y: ctx.terrain.heightAt(p.rx, p.ry) + 2.8, z: p.ry * K });
    }
    // step at a fixed rate
    acc = Math.min(acc + f.dt, 0.1);
    while (acc >= 1 / 60) { world.timestep = 1 / 60; world.step(); acc -= 1 / 60; }
    for (const t of toys) {
      const p = t.body.translation(), r = t.body.rotation();
      t.m.position.set(p.x, p.y - (t.kind === 'cone' ? 0.95 : 0), p.z); q.set(r.x, r.y, r.z, r.w); t.m.quaternion.copy(q);
      // anything that rolls into the sea or off the map goes back where it started a few seconds later
      if (p.y < -1.2 || p.x < 0 || p.z < 0 || p.x > D.WORLD.w * K || p.z > D.WORLD.h * K) { t.away += f.dt; if (t.away > 3) { t.body.setTranslation(t.home, true); t.body.setLinvel({ x: 0, y: 0, z: 0 }, true); t.body.setAngvel({ x: 0, y: 0, z: 0 }, true); t.away = 0; } } else t.away = 0;
    }
  };
  return { group, update, ready: readyP };
}

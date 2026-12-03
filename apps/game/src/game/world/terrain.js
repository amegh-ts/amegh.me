// terrain.js: the ground of the real Kozhikode map, streamed in chunks around the camera (see geo-stream.js): the land, sea and rivers,
// the roads laid on top, and the far sea. Also provides ctx.terrain, the height of the ground anywhere, for everything else that stands on it.
import * as THREE from 'three';
import { createStreamer } from './geo-stream.js';
import { K } from './util.js';

export function build(ctx) {
  const D = ctx.data, G = D.GEO;
  const low = ctx.quality === 'low';
  const streamer = createStreamer({ scene: new THREE.Scene(), world: G, radius: low ? 3 : 4, perFrame: 1 });
  const group = streamer.group; group.parent?.remove(group);
  // the ground height anywhere (a road over water rides its deck), and the height of a road surface just above it
  ctx.terrain = { heightAt: G.heightAt, landAt: G.landH, bridgeY: G.DECK, roadY: (x, y) => G.heightAt(x, y) + 0.07 };
  // fill the chunks around the start before the first frame, so the loader hides the pop-in
  streamer.update(D.SPAWN.x, D.SPAWN.y, 0, 40);
  // the stone tanks: a flat sheet of the same water, a hand's width below the coping
  const tankMat = streamer.water;
  for (const b of G.basins) {
    const r = Math.min(b.r || 14, b.w / 2, b.h / 2) * K, w = b.w * K, h = b.h * K, sh = new THREE.Shape();
    sh.moveTo(r, 0); sh.lineTo(w - r, 0); sh.quadraticCurveTo(w, 0, w, r); sh.lineTo(w, h - r); sh.quadraticCurveTo(w, h, w - r, h); sh.lineTo(r, h); sh.quadraticCurveTo(0, h, 0, h - r); sh.lineTo(0, r); sh.quadraticCurveTo(0, 0, r, 0);
    const wg = new THREE.ShapeGeometry(sh, 8); wg.rotateX(-Math.PI / 2); wg.translate(b.x * K, b.level - 0.12, b.y * K + h); // face up (the shape's y runs to -z, so move it back by its height)
    const n = wg.attributes.position.count; wg.setAttribute('depth', new THREE.BufferAttribute(new Float32Array(n).fill(0.7), 1)); wg.setAttribute('river', new THREE.BufferAttribute(new Float32Array(n), 1)); wg.setAttribute('flow', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    const m = new THREE.Mesh(wg, tankMat); m.renderOrder = 2; m.frustumCulled = false; group.add(m);
  }
  ctx.terrain.basinLevel = G.basinLevel;
  const u = streamer.water.uniforms;
  const update = (f) => {
    streamer.update(f.S.cam.x, f.S.cam.y, f.t);
    u.uNight.value = f.dark;
    const si = ctx.skyInfo;
    if (si) { u.uSunDir.value.copy(si.sunDir); u.uSun.value.copy(si.sunColor); u.uSunI.value = si.sunI; u.uSky.value.copy(si.top); u.uHorizon.value.copy(si.horizon); }
  };
  return { group, update };
}

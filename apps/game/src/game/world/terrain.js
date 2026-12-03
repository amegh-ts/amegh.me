// terrain.js: the ground of the real Kozhikode map, streamed in chunks around the camera (see geo-stream.js): the land, sea and rivers,
// the roads laid on top, and the far sea. Also provides ctx.terrain, the height of the ground anywhere, for everything else that stands on it.
import * as THREE from 'three';
import { createStreamer } from './geo-stream.js';

export function build(ctx) {
  const D = ctx.data, G = D.GEO;
  const low = ctx.quality === 'low';
  const streamer = createStreamer({ scene: new THREE.Scene(), world: G, radius: low ? 3 : 4, perFrame: 1 });
  const group = streamer.group; group.parent?.remove(group);
  // the ground height anywhere (a road over water rides its deck), and the height of a road surface just above it
  ctx.terrain = { heightAt: G.heightAt, landAt: G.landH, bridgeY: G.DECK, roadY: (x, y) => G.heightAt(x, y) + 0.07 };
  // fill the chunks around the start before the first frame, so the loader hides the pop-in
  streamer.update(D.SPAWN.x, D.SPAWN.y, 0, 40);
  const u = streamer.water.uniforms;
  const update = (f) => {
    streamer.update(f.S.cam.x, f.S.cam.y, f.t);
    u.uNight.value = f.dark;
    const si = ctx.skyInfo;
    if (si) { u.uSunDir.value.copy(si.sunDir); u.uSun.value.copy(si.sunColor); u.uSunI.value = si.sunI; u.uSky.value.copy(si.top); u.uHorizon.value.copy(si.horizon); }
  };
  return { group, update };
}

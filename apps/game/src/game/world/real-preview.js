// real-preview.js: a stand-alone look at the real Kozhikode map, streamed in chunks (dev only: /real.html). It is not the game: there are no
// buildings or people, just the ground, sea, rivers, roads and trees, so the real geography and the streaming can be judged on their own.
import * as THREE from 'three';
import geo from '../core/geo.json';
import { createGeoWorld } from './geo-world.js';
import { createStreamer } from './geo-stream.js';
import { K } from './util.js';

const world = createGeoWorld(geo);
const root = document.getElementById('app'), info = document.getElementById('info'), goEl = document.getElementById('go');
const renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace; root.appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color('#cfe6f7'); scene.fog = new THREE.Fog('#cfe6f7', 200, 520);
const camera = new THREE.PerspectiveCamera(48, 1, 0.5, 3000);
scene.add(new THREE.HemisphereLight('#cfe6ff', '#6b7a4a', 1.0));
const sun = new THREE.DirectionalLight('#fff4d6', 1.6); sun.position.set(-120, 200, 80); scene.add(sun);
const streamer = createStreamer({ scene, world, radius: 5, perFrame: 1 });
streamer.water.uniforms.uSunDir.value.copy(sun.position).normalize();

// where the player stands (px) and how the camera looks
const me = { x: geo.landmarks.beach.pos[0] + 150, y: geo.landmarks.beach.pos[1] }, cam = { yaw: 0.4, pitch: 0.75, dist: 80 };
const keys = new Set();
addEventListener('keydown', (e) => keys.add(e.code)); addEventListener('keyup', (e) => keys.delete(e.code));
let drag = null;
renderer.domElement.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; renderer.domElement.setPointerCapture(e.pointerId); });
renderer.domElement.addEventListener('pointermove', (e) => { if (!drag) return; cam.yaw -= (e.clientX - drag.x) * 0.006; cam.pitch = Math.max(0.2, Math.min(1.4, cam.pitch + (e.clientY - drag.y) * 0.004)); drag = { x: e.clientX, y: e.clientY }; });
renderer.domElement.addEventListener('pointerup', () => { drag = null; });
renderer.domElement.addEventListener('wheel', (e) => { cam.dist = Math.max(15, Math.min(400, cam.dist * (e.deltaY > 0 ? 1.1 : 0.9))); e.preventDefault(); }, { passive: false });
function resize() { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const LL = (lat, lon) => [Math.round((lon - geo.bbox[1]) * 111320 * Math.cos((geo.origin.lat * Math.PI) / 180) / geo.metresPerPx), Math.round(-(lat - geo.bbox[2]) * 110574 / geo.metresPerPx)];
const toLL = (x, y) => [geo.bbox[2] - (y * geo.metresPerPx) / 110574, geo.bbox[1] + (x * geo.metresPerPx) / (111320 * Math.cos((geo.origin.lat * Math.PI) / 180))];
const places = [['Beach', geo.landmarks.beach.pos], ['Railway station', geo.landmarks.station.pos], ['S M Street', geo.landmarks.smstreet.pos], ['Thali temple', geo.landmarks.thali.pos], ['Elathur', geo.landmarks.elathur.pos], ['Beypore', LL(11.1717, 75.8063)], ['Medical College', LL(11.2693, 75.8337)], ['Karipur airport', LL(11.1368, 75.9553)], ['Western Ghats', LL(11.30, 75.96)]];
for (const [n, p] of places) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { me.x = p[0]; me.y = p[1]; }; goEl.appendChild(b); }

let last = performance.now(), fps = 60, frames = 0, fpsAt = last;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const sp = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 2400 : 500) * dt, c = Math.cos(cam.yaw), s = Math.sin(cam.yaw);
  let vx = 0, vy = 0; if (keys.has('KeyW') || keys.has('ArrowUp')) vy -= 1; if (keys.has('KeyS') || keys.has('ArrowDown')) vy += 1; if (keys.has('KeyA') || keys.has('ArrowLeft')) vx -= 1; if (keys.has('KeyD') || keys.has('ArrowRight')) vx += 1;
  me.x = Math.max(0, Math.min(world.W, me.x + (vx * c + vy * s) * sp)); me.y = Math.max(0, Math.min(world.H, me.y + (vy * c - vx * s) * sp));
  const h = world.heightAt(me.x, me.y), tx = me.x * K, tz = me.y * K, ty = Math.max(0, h) + 2.4, cp = Math.cos(cam.pitch);
  camera.position.set(tx + Math.sin(cam.yaw) * cam.dist * cp, ty + Math.sin(cam.pitch) * cam.dist, tz + Math.cos(cam.yaw) * cam.dist * cp); camera.lookAt(tx, ty, tz);
  streamer.update(me.x, me.y, now / 1000);
  renderer.render(scene, camera);
  frames++; if (now - fpsAt > 500) { fps = (frames * 1000) / (now - fpsAt); frames = 0; fpsAt = now;
    const [lat, lon] = toLL(me.x, me.y), road = world.roadIndex.nearest(me.x, me.y, 90);
    info.innerHTML = `${lat.toFixed(4)}, ${lon.toFixed(4)}<br>${road && road.data.name ? road.data.name : road ? road.data.cls + ' road' : 'off the roads'}<br>${world.seaDist(me.x, me.y) < 0 ? 'sea' : world.riverDist(me.x, me.y) < 0 ? 'river' : 'land'} · ${streamer.loaded()} chunks loaded, ${streamer.queued()} waiting · ${fps.toFixed(0)} fps`; }
  requestAnimationFrame(frame);
}
document.getElementById('load').style.opacity = '0'; setTimeout(() => document.getElementById('load').remove(), 500);
requestAnimationFrame(frame);

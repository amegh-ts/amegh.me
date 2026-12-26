/* a second way of looking around, beside the pointer: two numbers from whoever holds a sensor */

/** the furthest the camera turns, in radians */
const MOST = (2.5 * Math.PI) / 180;
/** seconds the camera lags behind */
const TAU = 0.15;

let wantX = 0,
  wantY = 0,
  x = 0,
  y = 0;

/** -1 to 1 each: camera to the right, camera higher. Zero lets it come back to the middle */
export function setTilt(right: number, up: number) {
  wantX = Math.max(-1, Math.min(1, right || 0));
  wantY = Math.max(-1, Math.min(1, up || 0));
}

/** once a frame: how far to turn now, the same at any frame rate */
export function tilt(dt: number) {
  const k = 1 - Math.exp(-dt / TAU);
  x += (wantX - x) * k;
  y += (wantY - y) * k;
  return {yaw: x * MOST, pitch: y * MOST};
}

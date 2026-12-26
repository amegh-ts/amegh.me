/* one wind over the whole city. The weather sets it each frame; whatever hangs, flies or floats reads it.
   `x` and `z` say which way it goes, in street axes (-z is north, -x the sea) */

/** real gravity in city units: 1 m is 1.7 units */
export const GRAVITY = 16.7;
/** units a second at strength 1: a 40 km/h wind */
export const FULL = 19;
/** an ordinary day: a light breeze in from the sea */
export const BREEZE = {from: 270, base: 0.2, gust: 0.2};

export const wind = {x: 1, z: 0, /** 0 to 1, gusts and all */ strength: BREEZE.base};
/** the same for shaders that sway, as one uniform: the way it goes (x, y for z), its strength, and the clock */
export const air = {x: 1, y: 0, z: BREEZE.base, w: 0};

/** 0 to 1, rising and falling smoothly and never twice alike for a long while */
export const gustAt = (time: number) => ((Math.sin(time * 0.7) + 0.6 * Math.sin(time * 1.9 + 1.3) + 1.6) / 3.2) ** 2;

let bearing: number | null = null;
/** `from`: degrees it blows from. The direction comes round gently */
export function blow(dt: number, time: number, from: number, base: number, gust: number) {
  const to = ((from + 180) * Math.PI) / 180;
  bearing =
    bearing === null
      ? to
      : bearing + Math.atan2(Math.sin(to - bearing), Math.cos(to - bearing)) * (1 - Math.exp(-dt * 0.8));
  wind.x = Math.sin(bearing);
  wind.z = -Math.cos(bearing);
  wind.strength = Math.min(1, base + gust * 0.5 * gustAt(time));
  air.x = wind.x;
  air.y = wind.z;
  air.z = wind.strength;
  air.w = time;
}

/** the direction as something turned by `yaw` sees it: along its own x and z */
export const windIn = (yaw: number) => ({
  x: wind.x * Math.cos(yaw) - wind.z * Math.sin(yaw),
  z: wind.x * Math.sin(yaw) + wind.z * Math.cos(yaw),
});

/** radians a second of a thing hung `length` units below where it is tied */
export const swayRate = (length: number) => Math.sqrt(GRAVITY / length);

/** its tilt: held over by the wind (`along`: how much of the wind goes that way, -1 to 1), swinging at its own rate */
export const hung = (length: number, time: number, phase: number, along: number, lean = 0.1, swing = 0.08) =>
  wind.strength * (along * lean + swing * Math.sin(swayRate(length) * time + phase));

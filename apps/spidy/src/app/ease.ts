/** share of the way to go in `dt` seconds, the same on any screen rate. `k` is how quick: the higher, the sooner */
export const toward = (dt: number, k: number) => 1 - Math.exp(-dt * k);
